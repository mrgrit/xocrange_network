// [zpf] IOS Zone-Based Policy Firewall (Cisco "Zone-Based Policy Firewall" configuration guide behaviour).
// Interfaces join security zones; traffic between two zones passes only when a zone-pair policy
// (policy-map type inspect) lets it through. "inspect" keeps session state so the return traffic of that
// flow passes in the opposite direction; "pass" lets one direction through without state; "drop" (and the
// implicit class-default) discards. Rules decided here:
//   - both interfaces in the same zone: pass (unless an intrazone zone-pair exists),
//   - a zone member and a non-member: drop,
//   - two non-members: not the firewall's business,
//   - two different zones: zone-pair policy or matching session, otherwise drop,
//   - the router itself is the "self" zone: traffic to/from it passes unless a zone-pair with self exists
//     for that direction.
// The check runs after the input ACL and NAT outside->inside and before NAT inside->outside and the output
// ACL, so policies and sessions see inside-local (real) addresses in both directions.
import { fmtIPv4 } from '../util/ip.js';
import { aclMatch, getAcl } from './acl.js';

export const SELF = 'self';

// ---------------- configuration model ----------------
export function newZpf() {
  return { zones: {}, pairs: {}, classMaps: {}, policyMaps: {} };
}
export function zpfCfg(d) {
  return d.cfg.zpf || (d.cfg.zpf = newZpf());
}
// policy-map type inspect: classes in order, class-default always last with action drop unless changed
export function newInspectPolicy() {
  return { classes: [{ name: 'class-default', action: 'drop', log: false }], description: null };
}

// "match protocol X": base protocol or a well-known application port (initiator's destination port)
export const ZPF_PROTOCOLS = {
  icmp: { proto: ['icmp'] },
  tcp: { proto: ['tcp'] },
  udp: { proto: ['udp'] },
  http: { proto: ['tcp'], port: 80 },
  https: { proto: ['tcp'], port: 443 },
  dns: { proto: ['udp', 'tcp'], port: 53 },
  ssh: { proto: ['tcp'], port: 22 },
  telnet: { proto: ['tcp'], port: 23 },
  ftp: { proto: ['tcp'], port: 21 },
  tftp: { proto: ['udp'], port: 69 },
  smtp: { proto: ['tcp'], port: 25 },
  pop3: { proto: ['tcp'], port: 110 },
  imap: { proto: ['tcp'], port: 143 },
  ntp: { proto: ['udp'], port: 123 },
  snmp: { proto: ['udp'], port: 161 },
  syslog: { proto: ['udp'], port: 514 },
  bootps: { proto: ['udp'], port: 67 },
  bootpc: { proto: ['udp'], port: 68 },
  isakmp: { proto: ['udp'], port: 500 },
  ldap: { proto: ['tcp'], port: 389 },
  sip: { proto: ['udp', 'tcp'], port: 5060 },
  h323: { proto: ['tcp'], port: 1720 },
  skinny: { proto: ['tcp'], port: 2000 },
};
const APP_BY_PORT = Object.fromEntries(Object.entries(ZPF_PROTOCOLS).filter(([, v]) => v.port).map(([k, v]) => [v.port, k]));

export const zoneOf = (i) => (i && i.zone) || null;

// zone-pair for source/destination zone names (self included)
export function pairFor(d, zs, zd) {
  const c = d.cfg.zpf;
  if (!c) return null;
  for (const [name, p] of Object.entries(c.pairs)) if (p.src === zs && p.dst === zd) return { name, ...p };
  return null;
}

function rt(d) {
  return d.rt.zpf || (d.rt.zpf = { sessions: [], stats: {}, seq: 0x2a3b1000 });
}

// ---------------- class-map matching ----------------
function matchOne(d, m, p, depth) {
  if (m.kind === 'protocol') {
    const def = ZPF_PROTOCOLS[m.p];
    if (!def || !def.proto.includes(p.proto)) return false;
    return def.port == null || p.dport === def.port;
  }
  if (m.kind === 'acl') {
    const acl = getAcl(d, m.acl);
    return !!acl && aclMatch(acl, p, false) === 'permit';
  }
  if (m.kind === 'class') return depth < 4 && classMatch(d, m.name, p, depth + 1);
  return false;
}

export function classMatch(d, name, p, depth = 0) {
  if (name === 'class-default') return true;
  const cm = d.cfg.zpf?.classMaps[name];
  if (!cm || !cm.matches.length) return false;
  return cm.type === 'match-any' ? cm.matches.some((m) => matchOne(d, m, p, depth)) : cm.matches.every((m) => matchOne(d, m, p, depth));
}

// the "match protocol" line that classified the packet (session label)
function appOf(d, cls, p) {
  const cm = d.cfg.zpf?.classMaps[cls];
  const m = cm?.matches.find((x) => x.kind === 'protocol' && matchOne(d, x, p, 0));
  if (m) return m.p;
  return (p.proto === 'tcp' || p.proto === 'udp') && APP_BY_PORT[p.dport] ? APP_BY_PORT[p.dport] : p.proto;
}

// ---------------- sessions ----------------
const sameFlow = (s, p) => s.proto === p.proto && s.src === p.src && s.dst === p.dst
  && (p.proto === 'icmp' ? s.id === p.id : s.sport === p.sport && s.dport === p.dport);
const replyFlow = (s, p) => s.proto === p.proto && s.src === p.dst && s.dst === p.src
  && (p.proto === 'icmp' ? s.id === p.id : s.sport === p.dport && s.dport === p.sport);
const ICMP_ERR = new Set(['unreachable', 'time-exceeded']);

function liveSession(d, s) {
  const pr = d.cfg.zpf?.pairs[s.zp];
  return !!pr && pr.policy === s.policy;
}

function sessionFor(d, zs, zd, p) {
  const st = d.rt.zpf;
  if (!st) return null;
  for (const s of st.sessions) {
    if (!liveSession(d, s)) continue;
    if (s.zs === zs && s.zd === zd && sameFlow(s, p)) return s;
    if (s.zs === zd && s.zd === zs) {
      if (replyFlow(s, p)) return s;
      // ICMP errors about an inspected flow travel back to its initiator
      if (p.proto === 'icmp' && ICMP_ERR.has(p.icmpType) && p.dst === s.src) return s;
    }
  }
  return null;
}

function addSession(d, pair, cls, p) {
  const st = rt(d);
  const s = {
    sid: (st.seq += 0x60) >>> 0, zp: pair.name, policy: pair.policy, cls, zs: pair.src, zd: pair.dst,
    proto: p.proto, src: p.src, dst: p.dst, sport: p.sport ?? 0, dport: p.dport ?? 0, id: p.id ?? 0,
    app: appOf(d, cls, p), pkts: 1,
  };
  st.sessions.push(s);
  if (st.sessions.length > 256) st.sessions.shift();
  return s;
}

function count(d, zp, cls, key) {
  const st = rt(d);
  const z = (st.stats[zp] ||= {});
  const c = (z[cls] ||= { pkts: 0, created: 0 });
  c[key] += 1;
}

function fmtFlow(p) {
  const port = (x) => (p.proto === 'icmp' ? '' : `:${x ?? 0}`);
  return `${fmtIPv4(p.src)}${port(p.sport)} ${fmtIPv4(p.dst)}${port(p.dport)}`;
}

// ---------------- decision ----------------
// policy for one packet on a zone-pair: {ok} | {ok:false, why}
function applyPolicy(net, d, pair, p) {
  const pm = d.cfg.zpf.policyMaps[pair.policy];
  if (!pair.policy || !pm) return { ok: false, why: `zone-pair ${pair.name}: no service-policy` };
  for (const cl of pm.classes) {
    if (!classMatch(d, cl.name, p)) continue;
    count(d, pair.name, cl.name, 'pkts');
    const act = cl.action || 'drop';
    if (act === 'inspect') {
      addSession(d, pair, cl.name, p);
      count(d, pair.name, cl.name, 'created');
      return { ok: true };
    }
    if (act === 'pass') {
      if (cl.log) net.log(d, `%FW-6-PASS_PKT: (target:class)-(${pair.name}:${cl.name}) Passing ${p.proto} pkt ${fmtFlow(p).replace(' ', ' => ')} with ip ident ${p.id ?? 0}`);
      return { ok: true };
    }
    if (cl.log) net.log(d, `%FW-6-DROP_PKT: Dropping ${p.proto} session ${fmtFlow(p)} on zone-pair ${pair.name} class ${cl.name} with ip ident ${p.id ?? 0}`);
    return { ok: false, why: `zone-pair ${pair.name} class ${cl.name}: drop` };
  }
  return { ok: false, why: `zone-pair ${pair.name} class class-default: drop` };
}

// inIf null = from the router itself, outIf null = to the router itself.
// Returns null when the packet may continue, or {fail:'zpf', zpf:'reason'}.
export function zpfFilter(net, d, inIf, outIf, p) {
  const c = d.cfg.zpf;
  if (!c || d.isHost || (!inIf && !outIf)) return null;
  const zs = inIf ? zoneOf(inIf) : SELF;
  const zd = outIf ? zoneOf(outIf) : SELF;
  if (zs == null && zd == null) return null;
  const drop = (why) => ({ fail: 'zpf', zpf: why });
  // a zone member and an interface outside every zone never talk
  if (zs == null || zd == null) {
    if (zs === SELF || zd === SELF) return null; // non-member <-> router: no firewall
    return drop(`${zs ?? 'no zone'} -> ${zd ?? 'no zone'}: one interface is not a zone member`);
  }
  const s = sessionFor(d, zs, zd, p);
  if (s) { s.pkts += 1; return null; }
  const pair = pairFor(d, zs, zd);
  if (!pair) {
    if (zs === zd) return null; // same zone: allowed without a zone-pair
    if (zs === SELF || zd === SELF) return null; // self zone: allowed until a zone-pair with self exists
    return drop(`${zs} -> ${zd}: no zone-pair`);
  }
  const r = applyPolicy(net, d, pair, p);
  return r.ok ? null : drop(r.why);
}

// ---------------- show helpers ----------------
export function zpfSessions(d, zp) {
  return (d.rt.zpf?.sessions || []).filter((s) => liveSession(d, s) && (zp == null || s.zp === zp));
}
export function zpfStats(d, zp, cls) {
  return d.rt.zpf?.stats?.[zp]?.[cls] || { pkts: 0, created: 0 };
}
export function clearZpfSessions(d, zp) {
  if (!d.rt.zpf) return;
  d.rt.zpf.sessions = d.rt.zpf.sessions.filter((s) => zp != null && s.zp !== zp);
}

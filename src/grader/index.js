// Lab grader: checks a network against a list of task criteria.
// Separate module: the simulator core never imports it (scoring belongs to the
// assessor add-on, not xOC Range Core).
import { createNetwork, runCommands, pingIp, tcpConnect } from '../index.js';
import { parseIPv4, fmtIPv4, inSubnet, networkOf } from '../util/ip.js';
import { runningConfig } from '../ios/runconfig.js';
import { phoneStatus, callCheck, placeCall, CALL_RESULTS } from '../engine/voice.js'; // [voip]
import { ipsecStats } from '../engine/ipsec.js'; // [ipsec]
import { OPS_CHECKS } from './ops-checks.js'; // [ops]
import { wirelessCheck } from './wireless.js'; // [wifi]
import { runThreat } from '../host/threat-sim.js'; // [threat]

function re(s, flags = 'im') {
  return s instanceof RegExp ? s : new RegExp(s, flags);
}

function parsePrefix(p) {
  const [a, l] = String(p).split('/');
  return { net: parseIPv4(a), len: Number(l) };
}

// [labs-a] interface by full or short name ('GigabitEthernet0/1', 'Gi0/1', 'Se0/1/0')
function findIface(d, port) {
  if (!d || d.isHost) return null;
  const short = (n) => String(n).toLowerCase().replace(/^([a-z])[a-z-]*?(\d)/, '$1$2');
  return d.cfg.interfaces.get(port) || [...d.cfg.interfaces.values()].find((x) => short(x.name) === short(port)) || null;
}

// [labs-a] address of a router interface {device, port} -> {addr, prefix} | null
function ifAddr(net, ref) {
  return findIface(net.devices.get(ref.device), ref.port)?.ip || null;
}

// [labs-a] smallest subnet that holds n host addresses (network and broadcast excluded)
function prefixFor(n) {
  let len = 30;
  while (len > 0 && 2 ** (32 - len) - 2 < n) len--;
  return len;
}

const subnetStr = (a) => `${fmtIPv4(networkOf(a.addr, a.prefix))}/${a.prefix}`;

const CHECKS = {
  // reachability: {from, to (ip), expect=true}
  // [labs-a] toHost: a PC/server id instead of a fixed address (labs where students pick the addresses)
  ping(net, c) {
    let to = c.to;
    if (c.toHost) {
      const h = net.devices.get(c.toHost)?.host;
      if (!h || h.ip == null) return { ok: c.expect === false, detail: `${c.toHost} has no address` };
      to = fmtIPv4(h.ip);
    }
    const r = pingIp(net, c.from, to, c.count || 3);
    const ok = r.includes('!') === (c.expect !== false);
    return { ok, detail: `${c.from} -> ${to}: ${r.join('')}` };
  },
  // [labs-a] student-designed subnet on a router interface: {device, port, hosts, block, first}
  // ok when the prefix is the smallest that holds `hosts` addresses, the subnet lies inside
  // `block`, and (first) the router holds the first usable address.
  subnet(net, c) {
    const a = ifAddr(net, c);
    if (!a) return { ok: false, detail: 'no address' };
    const nw = networkOf(a.addr, a.prefix);
    const need = prefixFor(c.hosts);
    if (a.prefix !== need) return { ok: false, detail: `${subnetStr(a)}: ${c.hosts} hosts need /${need}` };
    if (c.block) {
      const b = parsePrefix(c.block);
      if (a.prefix < b.len || !inSubnet(nw, b.net, b.len)) return { ok: false, detail: `${subnetStr(a)} is outside ${c.block}` };
    }
    if (c.first && a.addr !== nw + 1) return { ok: false, detail: `${fmtIPv4(a.addr)} is not the first usable address of ${subnetStr(a)}` };
    return { ok: true, detail: subnetStr(a) };
  },
  // [labs-a] the subnets of the listed interfaces (one end per link) do not overlap: {ifaces:[{device, port}]}
  noOverlap(net, c) {
    const list = c.ifaces.map((r) => ({ r, a: ifAddr(net, r) }));
    const miss = list.find((x) => !x.a);
    if (miss) return { ok: false, detail: `${miss.r.device} ${miss.r.port} has no address` };
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const x = list[i].a, y = list[j].a;
        const len = Math.min(x.prefix, y.prefix);
        if (networkOf(x.addr, len) === networkOf(y.addr, len)) return { ok: false, detail: `${subnetStr(x)} (${list[i].r.device} ${list[i].r.port}) overlaps ${subnetStr(y)} (${list[j].r.device} ${list[j].r.port})` };
      }
    }
    return { ok: true, detail: `${list.length} subnets, no overlap` };
  },
  // regex on running-config: {device, match, absent}
  config(net, c) {
    const d = net.devices.get(c.device);
    if (!d || d.isHost) return { ok: false, detail: 'no such network device' };
    const hit = re(c.match).test(runningConfig(net, d));
    return { ok: c.absent ? !hit : hit, detail: hit ? 'found' : 'not found' };
  },
  // regex on any command output: {device, command, match, absent}
  show(net, c) {
    const out = runCommands(net, c.device, [c.command]);
    const hit = re(c.match).test(out);
    return { ok: c.absent ? !hit : hit, detail: out.split('\n').slice(0, 6).join(' | ') };
  },
  // routing table entry: {device, prefix:'10.1.0.0/16', code:'O'|'D'|'S'...}
  route(net, c) {
    const d = net.devices.get(c.device);
    const p = parsePrefix(c.prefix);
    const r = d?.rt.rib.find((x) => x.net === p.net && x.len === p.len);
    const norm = (x) => String(x).replace(/[*\s]/g, '');
    const has = !!r && (!c.code || norm(r.code).startsWith(norm(c.code)));
    const ok = c.expect === false ? !has : has;
    return { ok, detail: r ? `${r.code} ${c.prefix} [${r.ad}/${r.metric}]` : 'no route' };
  },
  // OSPF neighbours fully adjacent: {device, count}
  ospfNeighbors(net, c) {
    const d = net.devices.get(c.device);
    let n = 0;
    for (const p of Object.values(d?.cfg.ospf || {})) for (const o of p.rt?.inst?.ois || []) n += o.nbrs.length;
    return { ok: n >= (c.count ?? 1), detail: `${n} neighbours` };
  },
  eigrpNeighbors(net, c) {
    const d = net.devices.get(c.device);
    let n = 0;
    for (const e of Object.values(d?.cfg.eigrp || {})) for (const f of e.rt?.inst?.ifs || []) n += f.nbrs.length;
    return { ok: n >= (c.count ?? 1), detail: `${n} neighbours` };
  },
  // VLAN exists (optionally with name and access ports): {device, id, name, ports:['Fa0/1']}
  // [labs-a] the VLAN number may also be given as `vlan`, so that `id` stays the check id
  vlan(net, c) {
    const vid = c.vlan ?? c.id;
    const d = net.devices.get(c.device);
    const v = d?.cfg.vlans.get(vid);
    if (!v) return { ok: false, detail: `VLAN ${vid} missing` };
    if (c.name && v.name.toLowerCase() !== String(c.name).toLowerCase()) return { ok: false, detail: `name is ${v.name}` };
    for (const p of c.ports || []) {
      const i = d.physicalPorts().find((x) => x.name.replace('FastEthernet', 'Fa').replace('GigabitEthernet', 'Gi') === p || x.name === p);
      if (!i || i.accessVlan !== vid || i.rt.op === 'trunk') return { ok: false, detail: `${p} not in VLAN ${vid}` };
    }
    return { ok: true, detail: 'ok' };
  },
  // operational trunk on a port: {device, port}
  trunk(net, c) {
    const d = net.devices.get(c.device);
    const i = d?.physicalPorts().find((x) => x.name === c.port || x.name.replace('FastEthernet', 'Fa').replace('GigabitEthernet', 'Gi') === c.port);
    const po = i?.rt.bundled ? d.iface(`Port-channel${i.channel.group}`) : i;
    return { ok: po?.rt.op === 'trunk', detail: po?.rt.op || 'down' };
  },
  // STP root bridge: {device, vlan}
  stpRoot(net, c) {
    const s = net.devices.get(c.device)?.rt.stp?.[c.vlan];
    return { ok: !!s?.isRoot, detail: s ? (s.isRoot ? 'root' : 'not root') : 'no STP' };
  },
  // host address: {device, dhcp:true, subnet:'192.168.10.0/24'}
  hostIp(net, c) {
    const h = net.devices.get(c.device)?.host;
    if (!h) return { ok: false, detail: 'not a host' };
    if (c.dhcp && (h.ipMode !== 'dhcp' || h.lease?.apipa || h.ip == null)) return { ok: false, detail: 'no DHCP lease' };
    if (c.subnet) {
      const p = parsePrefix(c.subnet);
      if (h.ip == null || !inSubnet(h.ip, p.net, p.len)) return { ok: false, detail: `ip ${h.ip != null ? fmtIPv4(h.ip) : 'none'}` };
    }
    // [labs-a] gwIface:{device, port}: a host address of that interface's subnet (same mask), gateway = its address
    if (c.gwIface) {
      const a = ifAddr(net, c.gwIface);
      if (!a) return { ok: false, detail: `${c.gwIface.device} ${c.gwIface.port} has no address` };
      const nw = networkOf(a.addr, a.prefix);
      const bc = (nw + 2 ** (32 - a.prefix) - 1) >>> 0;
      if (h.ip == null || h.prefix !== a.prefix || !inSubnet(h.ip, nw, a.prefix) || h.ip === nw || h.ip === bc || h.ip === a.addr) return { ok: false, detail: `${h.ip != null ? fmtIPv4(h.ip) + '/' + h.prefix : 'none'} is not a host address of ${subnetStr(a)}` };
      if (h.gateway !== a.addr) return { ok: false, detail: `gateway ${h.gateway != null ? fmtIPv4(h.gateway) : 'none'}` };
    }
    return { ok: true, detail: h.ip != null ? fmtIPv4(h.ip) : '' };
  },
  // remote login works (or is refused): {from, to, proto:'telnet'|'ssh', expect=true}
  remote(net, c) {
    const d = net.devices.get(c.from);
    const r = tcpConnect(net, d, parseIPv4(c.to), c.proto === 'ssh' ? 22 : 23);
    // telnet to a vty with "login" but no password opens and is closed at once: not a usable login
    let usable = r.ok;
    const line = r.svc?.line;
    if (r.ok && c.proto !== 'ssh' && line && line.login === 'line' && !line.password) usable = false;
    return { ok: usable === (c.expect !== false), detail: usable ? 'open' : r.ok ? 'no vty password' : r.reason };
  },
  // interface state: {device, port, status:'up'}
  iface(net, c) {
    const d = net.devices.get(c.device);
    const i = d?.cfg.interfaces.get(c.port) || [...(d?.cfg.interfaces.values() || [])].find((x) => x.name.toLowerCase().startsWith(String(c.port).toLowerCase().slice(0, 2)) && x.name.endsWith(String(c.port).replace(/^[A-Za-z-]+/, '')));
    const st = i ? `${i.rt.status}/${i.rt.proto}` : 'missing';
    return { ok: st === (c.status === 'down' ? 'down/down' : 'up/up'), detail: st };
  },
  // [voip] IP phone / soft phone registered to CUCME: {device, number?: '1001' | ['1001','1002'] (any of), cme?}
  phone(net, c) {
    const st = phoneStatus(net, c.device);
    if (!st) return { ok: false, detail: 'no such device' };
    if (!st.registered) return { ok: false, detail: `unregistered: ${st.reasonText || '-'}` };
    if (c.cme && st.cme !== c.cme) return { ok: false, detail: `registered to ${st.cme}` };
    const nums = st.lines.map((l) => l.number).filter(Boolean);
    const want = c.number == null ? null : [].concat(c.number).map(String);
    if (want && !nums.some((n) => want.includes(n))) return { ok: false, detail: `numbers: ${nums.join(',') || 'none'}` };
    return { ok: true, detail: `${st.cme} ephone-${st.ephone} ${nums.join(',')}` };
  },
  // [voip] a call from a phone: {from, number | to: device (its first line number), expect='connected', busyWith?: {from, to | number}}
  call(net, c) {
    let number = c.number;
    if (number == null && c.to) {
      number = phoneStatus(net, c.to)?.number;
      if (!number) return { ok: false, detail: `${c.to} has no registered number` };
    }
    // busyWith {from, to | number}: that call is set up first and stays up during the check
    // (e.g. a call to a phone already in a call is busy); the network's calls are restored afterwards
    let r;
    if (c.busyWith) {
      const bw = c.busyWith;
      const bwNum = bw.number ?? (bw.to ? phoneStatus(net, bw.to)?.number : null);
      const st = (net.rt.voip ||= { calls: [] });
      const saved = st.calls.slice();
      st.calls = [];
      const up = bwNum ? placeCall(net, bw.from, bwNum) : { result: 'notfound' };
      r = up.result === 'connected' ? callCheck(net, c.from, number) : null;
      st.calls = saved;
      if (!r) return { ok: false, detail: `${bw.from} -> ${bwNum ?? bw.to}: ${CALL_RESULTS[up.result] || up.result} (busyWith call not connected)` };
    } else r = callCheck(net, c.from, number, { ignoreCalls: true });
    const want = c.expect || 'connected';
    return { ok: r.result === want, detail: `${c.from} -> ${number}: ${CALL_RESULTS[r.result] || r.result}${r.detail ? ` (${r.detail})` : ''}` };
  },
  // [ipsec] IPsec SAs toward a peer carry traffic: {device, peer?, minEncaps=1, minDecaps=0}
  ipsecSa(net, c) {
    const d = net.devices.get(c.device);
    if (!d || d.isHost) return { ok: false, detail: 'no such network device' };
    const st = ipsecStats(d, c.peer != null ? parseIPv4(c.peer) : null);
    const ok = st.sas > 0 && st.encaps >= (c.minEncaps ?? 1) && st.decaps >= (c.minDecaps ?? 0);
    return { ok, detail: `${st.sas} SAs, encaps ${st.encaps}, decaps ${st.decaps}` };
  },
  ...OPS_CHECKS, // [ops] tftpFile, flashFile, cli
  wireless: wirelessCheck, // [wifi] association, LAP join, SSID settings (grader/wireless.js)
  // [labs-b] TCP service reachable (or not) end to end, e.g. HTTP through NAT/ACLs: {from, to, port, expect=true}
  tcp(net, c) {
    const d = net.devices.get(c.from);
    if (!d) return { ok: false, detail: 'no such device' };
    const r = tcpConnect(net, d, parseIPv4(c.to), Number(c.port));
    return { ok: r.ok === (c.expect !== false), detail: r.ok ? `${c.to}:${c.port} open` : `${c.to}:${c.port} ${r.reason}` };
  },
  // [labs-b] the device's syslog messages reach a syslog server: {device, server, sev=5}
  // A test message of severity `sev` is generated on the device (as "end" after configuring would),
  // then the server's received list is searched for it.
  syslog(net, c) {
    const d = net.devices.get(c.device);
    const S = net.devices.get(c.server);
    if (!d || d.isHost || !S?.isHost) return { ok: false, detail: 'no such device/server' };
    const box = () => S.rt.syslog || [];
    const before = box().length;
    const msg = `%SYS-${c.sev ?? 5}-CONFIG_I: Configured from console by console`;
    net.log(d, msg);
    const got = box().slice(before).some((e) => e.host === d.hostname && e.msg.includes(msg));
    return { ok: got, detail: got ? `received from ${d.hostname}` : 'not received' };
  },
  // [labs-b] configuration saved: startup-config exists and matches running-config: {device}
  saved(net, c) {
    const d = net.devices.get(c.device);
    if (!d || d.isHost) return { ok: false, detail: 'no such network device' };
    if (d.startup == null) return { ok: false, detail: 'startup-config is not present' };
    const norm = (t) => String(t).split('\n').map((x) => x.trimEnd()).filter((x) => x && !/^(!|Building configuration|Current configuration)/.test(x)).join('\n');
    const same = norm(d.startup) === norm(runningConfig(net, d));
    return { ok: same, detail: same ? 'saved' : 'running-config differs from startup-config' };
  },
};

// [failover] Fault tolerance without touching the learner's network: copy the network, apply the
// faults to the copy, then run nested checks on it.
// {type:'failover', fault:[{device, config:`lines`} | {device, exec:[...]}], checks:[...nested checks]}
CHECKS.failover = (net, c) => {
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  for (const f of c.fault || []) {
    if (f.config != null) {
      const lines = String(f.config).split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith('!'));
      runCommands(copy, f.device, ['configure terminal', ...lines, 'end']);
    } else if (f.exec) runCommands(copy, f.device, f.exec);
  }
  copy.changed?.();
  const sub = grade(copy, c.checks || []);
  const bad = sub.results.filter((r) => !r.ok);
  return { ok: bad.length === 0, detail: bad.length ? 'after fault: ' + bad.map((r) => `${r.id || r.title} (${r.detail})`).join('; ') : 'all checks pass after the fault' };
};

// [threat] A test host scenario (src/host/threat-sim.js) run on a copy of the network, so the learner's
// network is not changed and runtime leftovers (err-disabled ports, filled tables) do not count:
// {type:'threatSim', from:'TH1', scenario:'dhcp-server'|'dhcp-exhaust'|'arp-claim'|'ip-claim'|'mac-table-fill'|
//  'stp-priority'|'trunk-request'|'double-tag', args?:[...], victim?: host id (its address becomes the first
//  argument, for arp-claim / ip-claim), expect:'blocked'(default)|'effect'}
CHECKS.threatSim = (net, c) => {
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  let args = (c.args || []).map(String);
  if (c.victim) {
    const v = copy.devices.get(c.victim);
    if (!v?.isHost || v.host.ip == null) return { ok: false, detail: `${c.victim} has no address` };
    args = [fmtIPv4(v.host.ip), ...args];
  }
  const r = runThreat(copy, c.from, c.scenario, args);
  if (r.error) return { ok: false, detail: r.error };
  const want = c.expect || 'blocked';
  return { ok: (want === 'blocked') === !r.effect, detail: `${c.scenario}: ${r.effect ? 'effect' : 'blocked'} | ${r.lines.slice(1).join(' ').slice(0, 300)}` };
};

export const CHECK_TYPES = Object.keys(CHECKS);

// checks: [{id, title, points, type, ...params}]
export function grade(net, checks) {
  const results = [];
  let score = 0, total = 0;
  for (const c of checks) {
    const pts = c.points ?? 1;
    total += pts;
    let r;
    try {
      const fn = CHECKS[c.type];
      r = fn ? fn(net, c) : { ok: false, detail: `unknown check type ${c.type}` };
    } catch (e) {
      r = { ok: false, detail: `error: ${e.message}` };
    }
    if (r.ok) score += pts;
    results.push({ id: c.id, title: c.title || c.type, ok: r.ok, points: r.ok ? pts : 0, max: pts, detail: r.detail });
  }
  return { score, total, percent: total ? Math.round((score * 1000) / total) / 10 : 0, results };
}

export { networkOf };

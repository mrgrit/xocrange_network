// [zpf] Zone-Based Policy Firewall configuration, show and clear commands.
// registerZpf(G) adds the commands and returns the prompts of its submodes.
import { HELP } from './help.js';
import { zpfCfg, newInspectPolicy, ZPF_PROTOCOLS, SELF, clearZpfSessions } from '../engine/zpf.js';
import * as SZ from './show-zpf.js';

const C = 'config';
const SH = ['user', 'exec'];
const PRIV = ['exec'];

export const ZPF_PROMPTS = {
  'zpf-zone': '(config-sec-zone)#',
  'zpf-pair': '(config-sec-zone-pair)#',
  'zpf-cmap': '(config-cmap)#',
  'zpf-pmap': '(config-pmap)#',
  'zpf-pmap-c': '(config-pmap-c)#',
};

const MORE_HELP = {
  zone: 'FW with zoning',
  'zone-pair': 'Zone pair command',
  'zone-member': 'Apply zone name',
  inspect: 'Configure Firewall policy',
  type: 'Configure type',
  source: 'Source zone',
  destination: 'Destination zone',
  self: 'System defined zone',
  'class-default': 'System default class matching otherwise unclassified packets',
  pass: 'Pass the packet',
  drop: 'Drop the packet',
  sessions: 'Inspect sessions',
};

const ifs = (s) => s.ctx.ifaces.map((n) => s.dev.iface(n)).filter(Boolean);
const routerOnly = (s) => s.dev.type !== 'router';

export function registerZpf(G) {
  for (const [k, v] of Object.entries(MORE_HELP)) if (!(k in HELP)) HELP[k] = v;
  for (const k of Object.keys(ZPF_PROTOCOLS)) if (!(k in HELP)) HELP[k] = `${k.toUpperCase()} protocol`;
  const Z = (s) => zpfCfg(s.dev);

  // ---------------- zones ----------------
  G.add(C, 'zone security <n:WORD>', (s, a, neg) => {
    if (routerOnly(s)) return { invalidAt: 0 };
    if (a.n.toLowerCase() === SELF) return { invalidAt: 2 };
    const c = Z(s);
    if (neg) {
      // removing a zone takes it off its member interfaces and drops the zone-pairs that use it
      delete c.zones[a.n];
      for (const i of s.dev.cfg.interfaces.values()) if (i.zone === a.n) i.zone = null;
      for (const [k, p] of Object.entries(c.pairs)) if (p.src === a.n || p.dst === a.n) delete c.pairs[k];
      return;
    }
    c.zones[a.n] ||= { description: null };
    s.setMode('zpf-zone', { zone: a.n });
  });
  G.add('zpf-zone', 'description <t:LINE>', (s, a, neg) => { Z(s).zones[s.ctx.zone].description = neg ? null : a.t; });

  const zoneOk = (s, n) => n === SELF || !!Z(s).zones[n];
  G.add(C, 'zone-pair security <n:WORD> source <src:WORD> destination <dst:WORD>', (s, a, neg) => {
    if (routerOnly(s)) return { invalidAt: 0 };
    const c = Z(s);
    if (neg) { delete c.pairs[a.n]; return; }
    const src = a.src.toLowerCase() === SELF ? SELF : a.src;
    const dst = a.dst.toLowerCase() === SELF ? SELF : a.dst;
    if (!zoneOk(s, src)) return `% Zone ${src} does not exist`;
    if (!zoneOk(s, dst)) return `% Zone ${dst} does not exist`;
    if (src === SELF && dst === SELF) return '% Source and destination zone cannot both be self';
    const ex = c.pairs[a.n];
    if (ex && (ex.src !== src || ex.dst !== dst)) return `% Zone-pair ${a.n} already exists with different zones`;
    const dup = Object.entries(c.pairs).find(([k, p]) => k !== a.n && p.src === src && p.dst === dst);
    if (dup) return `% Zone-pair ${dup[0]} already uses source ${src} destination ${dst}`;
    c.pairs[a.n] ||= { src, dst, policy: null, description: null };
    s.setMode('zpf-pair', { pair: a.n });
  });
  G.add(C, 'zone-pair security <n:WORD>', (s, a, neg) => { if (neg) delete Z(s).pairs[a.n]; }, { noOnly: true });
  const pair = (s) => Z(s).pairs[s.ctx.pair];
  G.add('zpf-pair', 'service-policy type inspect <n:WORD>', (s, a, neg) => {
    if (neg) { pair(s).policy = null; return; }
    if (!Z(s).policyMaps[a.n]) return `% Policy map ${a.n} not configured`;
    pair(s).policy = a.n;
  });
  G.add('zpf-pair', 'service-policy type inspect', (s, a, neg) => { if (neg) pair(s).policy = null; }, { noOnly: true });
  G.add('zpf-pair', 'description <t:LINE>', (s, a, neg) => { pair(s).description = neg ? null : a.t; });

  // ---------------- class-map type inspect ----------------
  G.add(C, 'class-map type inspect [(match-any|match-all)] <n:WORD>', (s, a, neg) => {
    if (routerOnly(s)) return { invalidAt: 0 };
    const c = Z(s);
    if (neg) {
      for (const [pn, pm] of Object.entries(c.policyMaps)) if (pm.classes.some((x) => x.name === a.n)) return `% Class-map ${a.n} is being used by policy-map ${pn}`;
      delete c.classMaps[a.n];
      return;
    }
    if (a.n === 'class-default') return { invalidAt: 3 };
    const cm = (c.classMaps[a.n] ||= { type: 'match-all', matches: [], description: null });
    if (a.has('match-any')) cm.type = 'match-any';
    else cm.type = 'match-all';
    s.setMode('zpf-cmap', { cmap: a.n });
  });
  const cmap = (s) => Z(s).classMaps[s.ctx.cmap];
  const addMatch = (s, m, neg) => {
    const cm = cmap(s);
    const key = JSON.stringify(m);
    cm.matches = cm.matches.filter((x) => JSON.stringify(x) !== key);
    if (!neg) cm.matches.push(m);
  };
  G.add('zpf-cmap', `match protocol (${Object.keys(ZPF_PROTOCOLS).join('|')})`, (s, a, neg) => addMatch(s, { kind: 'protocol', p: a.$kw[2] }, neg));
  G.add('zpf-cmap', 'match access-group (<n:1-2799>|name <name:WORD>)', (s, a, neg) => addMatch(s, { kind: 'acl', acl: String(a.name ?? a.n), named: a.name != null }, neg));
  G.add('zpf-cmap', 'match class-map <n:WORD>', (s, a, neg) => {
    if (!neg && !Z(s).classMaps[a.n]) return `% Class-map ${a.n} not configured`;
    if (a.n === s.ctx.cmap) return { invalidAt: 2 };
    addMatch(s, { kind: 'class', name: a.n }, neg);
  });
  G.add('zpf-cmap', 'description <t:LINE>', (s, a, neg) => { cmap(s).description = neg ? null : a.t; });

  // ---------------- policy-map type inspect ----------------
  G.add(C, 'policy-map type inspect <n:WORD>', (s, a, neg) => {
    if (routerOnly(s)) return { invalidAt: 0 };
    const c = Z(s);
    if (neg) {
      const used = Object.entries(c.pairs).find(([, p]) => p.policy === a.n);
      if (used) return `% Policy-map ${a.n} is being used by zone-pair ${used[0]}`;
      delete c.policyMaps[a.n];
      return;
    }
    c.policyMaps[a.n] ||= newInspectPolicy();
    s.setMode('zpf-pmap', { pmap: a.n });
  });
  const pmap = (s) => Z(s).policyMaps[s.ctx.pmap];
  const enterClass = (s, name) => s.setMode('zpf-pmap-c', { pmap: s.ctx.pmap, cls: name, parent: { mode: 'zpf-pmap', ctx: { pmap: s.ctx.pmap } } });
  G.add(['zpf-pmap', 'zpf-pmap-c'], 'class type inspect <n:WORD>', (s, a, neg) => {
    const pm = pmap(s);
    if (neg) {
      pm.classes = pm.classes.filter((x) => x.name !== a.n);
      if (s.mode === 'zpf-pmap-c') s.setMode('zpf-pmap', { pmap: s.ctx.pmap });
      return;
    }
    if (!Z(s).classMaps[a.n]) return `% Class Map ${a.n} not configured`;
    if (!pm.classes.some((x) => x.name === a.n)) pm.classes.splice(pm.classes.length - 1, 0, { name: a.n, action: null, log: false, param: null });
    enterClass(s, a.n);
  });
  G.add(['zpf-pmap', 'zpf-pmap-c'], 'class class-default', (s, a, neg) => {
    const cd = pmap(s).classes.find((x) => x.name === 'class-default');
    if (neg) { Object.assign(cd, { action: 'drop', log: false, param: null }); return; }
    enterClass(s, 'class-default');
  });
  G.add('zpf-pmap', 'description <t:LINE>', (s, a, neg) => { pmap(s).description = neg ? null : a.t; });
  const cls = (s) => pmap(s).classes.find((x) => x.name === s.ctx.cls);
  const setAct = (s, action, log, param, neg) => {
    const cl = cls(s);
    if (neg) { if (cl.action === action) Object.assign(cl, { action: cl.name === 'class-default' ? 'drop' : null, log: false, param: null }); return; }
    Object.assign(cl, { action, log: !!log, param: param ?? null });
  };
  G.add('zpf-pmap-c', 'inspect [<pm:WORD>]', (s, a, neg) => setAct(s, 'inspect', false, a.pm, neg));
  G.add('zpf-pmap-c', 'pass [log]', (s, a, neg) => setAct(s, 'pass', a.has('log'), null, neg));
  G.add('zpf-pmap-c', 'drop [log]', (s, a, neg) => setAct(s, 'drop', a.has('log'), null, neg));

  // ---------------- interface ----------------
  G.add('if', 'zone-member security <n:WORD>', (s, a, neg) => {
    if (routerOnly(s)) return { invalidAt: 0 };
    if (!neg && !Z(s).zones[a.n]) return `% Zone ${a.n} does not exist`;
    for (const i of ifs(s)) {
      if (i.switchport) return { invalidAt: 0 };
      if (neg) { if (i.zone === a.n) i.zone = null; continue; }
      i.zone = a.n;
    }
  });
  G.add('if', 'zone-member security', (s, a, neg) => { if (neg) for (const i of ifs(s)) i.zone = null; }, { noOnly: true });

  // ---------------- show / clear ----------------
  const sh = (pat, fn) => G.add(SH, `show ${pat}`, (s, a) => fn(s, a) ?? '');
  sh('zone security [<n:WORD>]', (s, a) => SZ.showZones(s.dev, a.n));
  sh('zone-pair security [(source <src:WORD> [destination <dst:WORD>]|zone-pair <zp:WORD>)]', (s, a) => SZ.showZonePairs(s.dev, { src: a.src, dst: a.dst, zp: a.zp }));
  sh('class-map type inspect [<n:WORD>]', (s, a) => SZ.showInspectClassMaps(s.dev, a.n));
  sh('policy-map type inspect [<n:WORD>]', (s, a) => SZ.showInspectPolicyMaps(s.dev, a.n));
  sh('policy-map type inspect zone-pair [<zp:WORD>] [sessions]', (s, a) => SZ.showZonePairPolicy(s.dev, a.zp, a.has('sessions')));
  G.add(PRIV, 'clear zone-pair [<zp:WORD>] inspect sessions', (s, a) => { clearZpfSessions(s.dev, a.zp ?? null); });

  return ZPF_PROMPTS;
}

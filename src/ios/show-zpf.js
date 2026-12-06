// [zpf] show zone security, show zone-pair security, show class-map/policy-map type inspect,
// show policy-map type inspect zone-pair [sessions].
import { fmtIPv4 } from '../util/ip.js';
import { SELF, zpfSessions, zpfStats } from '../engine/zpf.js';

const matchText = (m) => (m.kind === 'protocol' ? `protocol ${m.p}` : m.kind === 'class' ? `class-map ${m.name}` : m.named ? `access-group name ${m.acl}` : `access-group ${m.acl}`);
const actText = (cl) => {
  const a = cl.action || 'drop';
  return `${a[0].toUpperCase()}${a.slice(1)}${cl.log ? ' log' : ''}`;
};

export function showZones(d, name) {
  const c = d.cfg.zpf;
  const out = [];
  const zone = (n, desc, members) => {
    out.push(`zone ${n}`);
    if (desc) out.push(`  Description: ${desc}`);
    if (members.length) out.push('  Member Interfaces:', ...members.map((m) => `    ${m}`));
    out.push('');
  };
  if (name == null || name === SELF) zone(SELF, 'System defined zone', []);
  for (const [n, z] of Object.entries(c?.zones || {})) {
    if (name != null && n !== name) continue;
    zone(n, z.description, [...d.cfg.interfaces.values()].filter((i) => i.zone === n).map((i) => i.name));
  }
  if (name != null && name !== SELF && !c?.zones[name]) return `% Zone ${name} does not exist`;
  return out.join('\n').trimEnd();
}

export function showZonePairs(d, f = {}) {
  const out = [];
  for (const [n, p] of Object.entries(d.cfg.zpf?.pairs || {})) {
    if (f.zp != null && n !== f.zp) continue;
    if (f.src != null && p.src !== f.src) continue;
    if (f.dst != null && p.dst !== f.dst) continue;
    out.push(`Zone-pair name ${n}`);
    if (p.description) out.push(`    Description: ${p.description}`);
    out.push(`    Source-Zone ${p.src}  Destination-Zone ${p.dst} `);
    out.push(p.policy ? `    service-policy ${p.policy}` : '    service-policy not configured');
    out.push('');
  }
  return out.join('\n').trimEnd();
}

export function showInspectClassMaps(d, name) {
  const out = [];
  for (const [n, cm] of Object.entries(d.cfg.zpf?.classMaps || {})) {
    if (name != null && n !== name) continue;
    out.push(` Class Map type inspect ${cm.type} ${n} (id ${out.length + 1})`);
    if (cm.description) out.push(`   Description: ${cm.description}`);
    for (const m of cm.matches) out.push(`   Match ${matchText(m)}`);
    out.push('');
  }
  if (name != null && !out.length) return `% Class map ${name} not configured`;
  return out.join('\n').trimEnd();
}

export function showInspectPolicyMaps(d, name) {
  const out = [];
  for (const [n, pm] of Object.entries(d.cfg.zpf?.policyMaps || {})) {
    if (name != null && n !== name) continue;
    out.push(`  Policy Map type inspect ${n}`);
    for (const cl of pm.classes) {
      out.push(`    Class ${cl.name}`);
      out.push(`      ${actText(cl)}${cl.param ? ' ' + cl.param : ''}`);
    }
    out.push('');
  }
  if (name != null && !out.length) return `% Policy map ${name} not configured`;
  return out.join('\n').trimEnd();
}

function sessLine(s) {
  const port = (x) => (s.proto === 'icmp' ? 0 : x);
  return `Session ${s.sid.toString(16).toUpperCase()} (${fmtIPv4(s.src)}:${port(s.sport)})=>(${fmtIPv4(s.dst)}:${port(s.dport)}) ${s.app}${s.app !== s.proto ? ':' + s.proto : ''} SIS_OPEN`;
}

export function showZonePairPolicy(d, zp, sessions) {
  const c = d.cfg.zpf;
  const out = [];
  for (const [n, p] of Object.entries(c?.pairs || {})) {
    if (zp != null && n !== zp) continue;
    const pm = p.policy && c.policyMaps[p.policy];
    if (!pm) continue;
    out.push(`policy exists on zp ${n}`, `  Zone-pair: ${n}`, '', `  Service-policy inspect : ${p.policy}`, '');
    for (const cl of pm.classes) {
      const cm = c.classMaps[cl.name];
      const st = zpfStats(d, n, cl.name);
      out.push(`    Class-map: ${cl.name} (${cl.name === 'class-default' ? 'match-any' : cm?.type || 'match-all'})`);
      if (cl.name === 'class-default') out.push('      Match: any ');
      else for (const m of cm?.matches || []) out.push(`      Match: ${matchText(m)}`);
      const act = cl.action || 'drop';
      if (act === 'inspect') {
        const ss = zpfSessions(d, n).filter((s) => s.cls === cl.name);
        out.push('      Inspect');
        if (sessions) {
          out.push(`        Number of Established Sessions = ${ss.length}`);
          if (ss.length) out.push('        Established Sessions');
          for (const s of ss) out.push(`         ${sessLine(s)}`, `          Packets (initiator+responder) ${s.pkts}`);
        } else {
          out.push(`        Session creations since subsystem startup or last reset ${st.created}`);
          out.push(`        Current session counts (estab/half-open/terminating) [${ss.length}:0:0]`);
        }
      } else {
        out.push(`      ${actText(cl)}`, `        ${st.pkts} packets, ${st.pkts * 64} bytes`);
      }
      out.push('');
    }
  }
  return out.join('\n').trimEnd();
}

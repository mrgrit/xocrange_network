// [zpf] running-config lines: class-map type inspect, policy-map type inspect, zone security and
// zone-pair security (before the interfaces, in IOS order) and the interface zone-member line.

export function zpfGlobalLines(d) {
  const c = d.cfg.zpf;
  if (!c) return [];
  const L = [];
  for (const [n, cm] of Object.entries(c.classMaps)) {
    L.push(`class-map type inspect ${cm.type} ${n}`);
    if (cm.description) L.push(` description ${cm.description}`);
    for (const m of cm.matches) {
      if (m.kind === 'protocol') L.push(` match protocol ${m.p}`);
      else if (m.kind === 'class') L.push(` match class-map ${m.name}`);
      else L.push(` match access-group ${m.named ? 'name ' : ''}${m.acl}`);
    }
    L.push('!');
  }
  for (const [n, pm] of Object.entries(c.policyMaps)) {
    L.push(`policy-map type inspect ${n}`);
    if (pm.description) L.push(` description ${pm.description}`);
    for (const cl of pm.classes) {
      L.push(cl.name === 'class-default' ? ' class class-default' : ` class type inspect ${cl.name}`);
      if (cl.action) L.push(`  ${cl.action}${cl.action === 'inspect' && cl.param ? ' ' + cl.param : ''}${cl.log ? ' log' : ''}`);
    }
    L.push('!');
  }
  for (const [n, z] of Object.entries(c.zones)) {
    L.push(`zone security ${n}`);
    if (z.description) L.push(` description ${z.description}`);
  }
  for (const [n, p] of Object.entries(c.pairs)) {
    L.push(`zone-pair security ${n} source ${p.src} destination ${p.dst}`);
    if (p.description) L.push(` description ${p.description}`);
    if (p.policy) L.push(` service-policy type inspect ${p.policy}`);
  }
  if (Object.keys(c.zones).length || Object.keys(c.pairs).length) L.push('!');
  return L;
}

export function zpfIfaceLines(i) {
  return i.zone ? [` zone-member security ${i.zone}`] : [];
}

// Helpers for writing labs as code (labs/src/*.mjs) and for applying their reference solutions.
//
// A lab module default-exports:
// {
//   id, title, track: 'CCNA'|'CCNP'|'기능경기', level: 1-3, minutes, topics: [..],
//   task: `한글 과제 지문`,
//   build(L)  -> creates the starting topology (L = kit below)
//   checks: [...]   grader checks (src/grader/index.js)
//   solution: { config: { R1: `ios lines`, ... }, hosts: { PC1: {...} }, servers: { SRV: {...} },
//               steps: [ ...ordered actions, see runStep ],
//             wireless: { WR1: {...}, Laptop1: {...} }  // [wifi] configureWireless patches
// }
import { createNetwork, runCommands, parseIPv4, openTerminal, powerCycle, sendBreak } from '../src/index.js'; // [ops]
import { parseIPv6 } from '../src/util/ip.js';
import { tftpStore, ftpStore, storePut, textFile, imageFile } from '../src/engine/storage.js'; // [ops]
import { configureWireless } from '../src/wireless/config.js'; // [wifi]

export function configure(net, id, text) {
  const lines = String(text).split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('!'));
  return runCommands(net, id, ['configure terminal', ...lines, 'end']);
}

const v4 = (s) => (s == null || s === '' ? null : parseIPv4(String(s)));

// o: { dhcp:true } | { ip:'10.0.0.10/24', gw:'10.0.0.1', dns:'8.8.8.8' } ; optional ipv6:'auto' | '2001:db8::10/64', gw6
export function setHost(net, id, o) {
  const d = net.devices.get(id);
  if (!d?.isHost) throw new Error(`${id} is not a PC/server`);
  const h = d.host;
  if (o.dhcp) Object.assign(h, { ipMode: 'dhcp', ip: null, gateway: null, dns: null, lease: null });
  else if (o.ip) {
    const [a, len] = o.ip.split('/');
    Object.assign(h, { ipMode: 'static', ip: v4(a), prefix: Number(len || 24), gateway: v4(o.gw), dns: v4(o.dns), lease: null });
  }
  if (o.phone) h.services.phone = { ...(h.services.phone || {}), ...o.phone }; // [voip] { adapter, tftp }
  if (o.cipc) h.services.cipc = { enabled: true, ...(typeof o.cipc === 'object' ? o.cipc : {}) }; // [voip] PC soft phone
  if (o.ipv6 === 'auto') h.ipv6Mode = 'auto';
  else if (o.ipv6) {
    const [a, len] = o.ipv6.split('/');
    Object.assign(h, { ipv6Mode: 'static', ipv6: parseIPv6(a), ipv6Len: Number(len || 64), ipv6Gateway: o.gw6 ? parseIPv6(o.gw6) : null });
  }
  net.changed();
}

// o: { http, https, dns:[{name,type?,value}], dhcp:[{name,gateway,dns,start,mask,max,wlc?}], ntp:{key?,keyId?}|true, syslog:true,
//      aaa:{ clients:[{ip,key,proto}], users:[{username,password,privilege}] } }
export function setServer(net, id, o) {
  const s = net.devices.get(id)?.host?.services;
  if (!s) throw new Error(`${id} is not a server`);
  if (o.http != null) s.http = { ...(s.http || {}), enabled: !!o.http };
  if (o.https != null) s.https = { ...(s.https || {}), enabled: !!o.https };
  if (o.dns) s.dns = { enabled: true, records: o.dns.map((r) => ({ name: r.name, type: r.type || 'A', addr: (r.type || 'A') === 'A' ? v4(r.value) : r.value })) };
  if (o.dhcp) {
    s.dhcp = {
      enabled: true,
      pools: o.dhcp.map((p) => {
        const m = v4(p.mask || '255.255.255.0');
        let len = 0;
        while (len < 32 && (m & (0x80000000 >>> len))) len++;
        // wlc: WLC management address handed out as DHCP option 43 (src/engine/wireless.js leaseControllers)
        return { name: p.name, gateway: v4(p.gateway), dns: v4(p.dns), start: v4(p.start), prefix: len, max: p.max ?? 50, ...(p.wlc ? { wlc: String(p.wlc) } : {}) };
      }),
    };
  }
  if (o.ntp) s.ntp = { enabled: true, ...(typeof o.ntp === 'object' ? o.ntp : {}) };
  if (o.syslog) s.syslog = { enabled: true };
  if (o.aaa) s.aaa = { enabled: true, clients: o.aaa.clients || [], users: o.aaa.users || [] };
  // [ops] tftp/ftp: { enabled?, files:[{name, content} | {name, size, image:true}], users:[{username,password}] (ftp) }
  for (const k of ['tftp', 'ftp']) {
    if (!o[k]) continue;
    const st = k === 'tftp' ? tftpStore(net.devices.get(id)) : ftpStore(net.devices.get(id));
    if (o[k].enabled != null) st.enabled = !!o[k].enabled;
    if (o[k].users) st.users = o[k].users.map((u) => ({ ...u }));
    for (const f of o[k].files || []) storePut(st, f.image ? imageFile(f.name, f.size) : textFile(f.name, f.content));
  }
  net.changed();
}

// [ops] One ordered solution step:
//   { device, config: `lines` }      configure terminal ... end
//   { device, exec: [...] }          privileged commands (prompts answered by the next lines)
//   { device, input: [...] }         console from the login prompt on (no shortcut to enable)
//   { device, action: 'power-cycle' | 'break' }
//   { host: id, ...setHost options } / { server: id, ...setServer options }
export function runStep(net, st) {
  if (st.host) return setHost(net, st.host, st);
  if (st.server) return setServer(net, st.server, st);
  if (st.config != null) return configure(net, st.device, st.config);
  if (st.exec) return runCommands(net, st.device, st.exec);
  if (st.input) {
    const t = openTerminal(net, st.device);
    const out = [t.start?.() || ''];
    for (const l of st.input) out.push(t.input(l));
    return out.join('\n');
  }
  if (st.action === 'power-cycle') return powerCycle(net, st.device);
  if (st.action === 'break') return sendBreak(net, st.device);
  throw new Error(`unknown solution step ${JSON.stringify(st)}`);
}

export function kit(net) {
  return {
    net,
    dev: (type, id, x, y, opts = {}) => net.addDevice(type, id, { x, y, ...opts }),
    link: (a, ai, b, bi, opts) => net.connect(a, ai, b, bi, opts),
    cfg: (id, text) => configure(net, id, text),
    host: (id, o) => setHost(net, id, o),
    server: (id, o) => setServer(net, id, o),
    exec: (id, cmds) => runCommands(net, id, cmds), // [ops] e.g. save the startup-config while building
    // [wifi] wireless router / AP / WLC / LAP: partial GUI settings; PC/laptop: {ssid, security, psk, user, password, nic}
    wifi: (id, o) => configureWireless(net, id, o),
  };
}

// lab module -> { json, solution }
export function buildLab(lab) {
  const net = createNetwork();
  net.batch(() => lab.build(kit(net)));
  net.changed();
  net.meta = { name: lab.title, notes: lab.task.trim(), id: lab.id, track: lab.track, level: lab.level, minutes: lab.minutes, topics: lab.topics };
  const json = net.toJSON();
  json.checks = lab.checks;
  return { json, solution: lab.solution };
}

// [drill] A troubleshooting drill built on a solved lab: start = base lab + base solution + extra(L) + inject steps.
// drill(base, { id, title, track, level, minutes, topics, task, extra?(L), inject:[runStep steps], fix:{solution}, checks? })
export function drill(base, d) {
  return {
    track: base.track, level: base.level, minutes: 30, topics: base.topics, ...d,
    checks: d.checks || base.checks,
    build(L) {
      base.build(L);
      applySolution(L.net, base.solution);
      if (d.extra) d.extra(L);
      for (const st of d.inject || []) runStep(L.net, st);
    },
    solution: d.fix,
  };
}

export function applySolution(net, sol) {
  for (const [id, text] of Object.entries(sol.config || {})) configure(net, id, text);
  for (const [id, o] of Object.entries(sol.wireless || {})) configureWireless(net, id, o); // [wifi]
  for (const [id, o] of Object.entries(sol.hosts || {})) setHost(net, id, o);
  for (const [id, o] of Object.entries(sol.servers || {})) setServer(net, id, o);
  for (const st of sol.steps || []) runStep(net, st); // [ops] ordered steps (reload, Break, copy ...)
  // second pass: some answers depend on others (DHCP after relays, BGP after IGP...)
  net.changed();
}

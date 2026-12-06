// Helpers for writing labs as code (labs/src/*.mjs) and for applying their reference solutions.
//
// A lab module default-exports:
// {
//   id, title, track: 'CCNA'|'CCNP'|'기능경기', level: 1-3, minutes, topics: [..],
//   task: `한글 과제 지문`,
//   build(L)  -> creates the starting topology (L = kit below)
//   checks: [...]   grader checks (src/grader/index.js)
//   solution: { config: { R1: `ios lines`, ... }, hosts: { PC1: {...} }, servers: { SRV: {...} } }
//             wireless: { WR1: {...}, Laptop1: {...} }  // [wifi] configureWireless patches
// }
import { createNetwork, runCommands, parseIPv4 } from '../src/index.js';
import { parseIPv6 } from '../src/util/ip.js';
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
  if (o.ipv6 === 'auto') h.ipv6Mode = 'auto';
  else if (o.ipv6) {
    const [a, len] = o.ipv6.split('/');
    Object.assign(h, { ipv6Mode: 'static', ipv6: parseIPv6(a), ipv6Len: Number(len || 64), ipv6Gateway: o.gw6 ? parseIPv6(o.gw6) : null });
  }
  net.changed();
}

// o: { http, dns:[{name,type?,value}], dhcp:[{name,gateway,dns,start,mask,max}], ntp:{key?,keyId?}|true, syslog:true,
//      aaa:{ clients:[{ip,key,proto}], users:[{username,password,privilege}] } }
export function setServer(net, id, o) {
  const s = net.devices.get(id)?.host?.services;
  if (!s) throw new Error(`${id} is not a server`);
  if (o.http != null) s.http = { ...(s.http || {}), enabled: !!o.http };
  if (o.dns) s.dns = { enabled: true, records: o.dns.map((r) => ({ name: r.name, type: r.type || 'A', addr: (r.type || 'A') === 'A' ? v4(r.value) : r.value })) };
  if (o.dhcp) {
    s.dhcp = {
      enabled: true,
      pools: o.dhcp.map((p) => {
        const m = v4(p.mask || '255.255.255.0');
        let len = 0;
        while (len < 32 && (m & (0x80000000 >>> len))) len++;
        return { name: p.name, gateway: v4(p.gateway), dns: v4(p.dns), start: v4(p.start), prefix: len, max: p.max ?? 50 };
      }),
    };
  }
  if (o.ntp) s.ntp = { enabled: true, ...(typeof o.ntp === 'object' ? o.ntp : {}) };
  if (o.syslog) s.syslog = { enabled: true };
  if (o.aaa) s.aaa = { enabled: true, clients: o.aaa.clients || [], users: o.aaa.users || [] };
  net.changed();
}

export function kit(net) {
  return {
    net,
    dev: (type, id, x, y, opts = {}) => net.addDevice(type, id, { x, y, ...opts }),
    link: (a, ai, b, bi, opts) => net.connect(a, ai, b, bi, opts),
    cfg: (id, text) => configure(net, id, text),
    host: (id, o) => setHost(net, id, o),
    server: (id, o) => setServer(net, id, o),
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

export function applySolution(net, sol) {
  for (const [id, text] of Object.entries(sol.config || {})) configure(net, id, text);
  for (const [id, o] of Object.entries(sol.wireless || {})) configureWireless(net, id, o); // [wifi]
  for (const [id, o] of Object.entries(sol.hosts || {})) setHost(net, id, o);
  for (const [id, o] of Object.entries(sol.servers || {})) setServer(net, id, o);
  // second pass: some answers depend on others (DHCP after relays, BGP after IGP...)
  net.changed();
}

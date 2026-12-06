// Lab grader: checks a network against a list of task criteria.
// Separate module: the simulator core never imports it (scoring belongs to the
// assessor add-on, not xOC Range Core).
import { runCommands, pingIp, tcpConnect } from '../index.js';
import { parseIPv4, fmtIPv4, inSubnet, networkOf } from '../util/ip.js';
import { runningConfig } from '../ios/runconfig.js';

function re(s, flags = 'im') {
  return s instanceof RegExp ? s : new RegExp(s, flags);
}

function parsePrefix(p) {
  const [a, l] = String(p).split('/');
  return { net: parseIPv4(a), len: Number(l) };
}

const CHECKS = {
  // reachability: {from, to (ip), expect=true}
  ping(net, c) {
    const r = pingIp(net, c.from, c.to, c.count || 3);
    const ok = r.includes('!') === (c.expect !== false);
    return { ok, detail: `${c.from} -> ${c.to}: ${r.join('')}` };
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
  // VLAN exists (optionally with name and access ports): {device, vlan (or id), name, ports:['Fa0/1']}
  vlan(net, c) {
    const d = net.devices.get(c.device);
    // [labs-b] the VLAN number may be given as `vlan` so that `id` stays the check id; `id` kept for older labs
    const vid = c.vlan ?? c.id;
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

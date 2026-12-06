// Tools the AI agent can call. Each tool works on a Network through the same
// public API the UI uses, so everything the agent does is visible on the canvas.
import { runCommands, pingIp } from '../index.js';
import { parseIPv4, fmtIPv4, maskToPrefix, prefixToMask } from '../util/ip.js';
import { addrOf, l3Ifaces } from '../engine/l3.js';
import { shortIf } from '../model.js';

const S = (props, required = []) => ({ type: 'object', properties: props, required, additionalProperties: false });
const str = (description) => ({ type: 'string', description });

export const TOOL_DEFS = [
  {
    name: 'get_topology',
    description: 'Return the current lab: devices (type, hostname, interfaces with IP/status), host IP settings and cabling. Call this first before changing anything.',
    input_schema: S({}),
  },
  {
    name: 'run_cli',
    description: 'Type commands on a device as if at its console in privileged EXEC mode. Routers/switches take IOS-style commands (use "configure terminal" ... "end" to configure, "show ..." to inspect). PCs/servers take command-prompt commands (ipconfig, ping, tracert, nslookup). Returns the full transcript.',
    input_schema: S({ device: str('device id, e.g. R1'), commands: { type: 'array', items: { type: 'string' }, description: 'commands in order' } }, ['device', 'commands']),
  },
  {
    name: 'add_device',
    description: 'Add a device to the canvas.',
    input_schema: S({ type: { type: 'string', enum: ['router', 'switch', 'l3switch', 'pc', 'server', 'phone'] } /* [voip] */, name: str('optional id; auto-named if omitted'), x: { type: 'number' }, y: { type: 'number' } }, ['type']),
  },
  {
    name: 'connect_devices',
    description: 'Cable two devices. Ports are optional (first free compatible port is used). Port names like Gi0/0, Fa0/1, Se0/1/0, Fa0.',
    input_schema: S({ a: str('device id'), b: str('device id'), a_port: str('optional port on a'), b_port: str('optional port on b') }, ['a', 'b']),
  },
  {
    name: 'disconnect',
    description: 'Remove the cable plugged into a device port.',
    input_schema: S({ device: str('device id'), port: str('port name') }, ['device', 'port']),
  },
  {
    name: 'remove_device',
    description: 'Delete a device and its cables.',
    input_schema: S({ device: str('device id') }, ['device']),
  },
  {
    name: 'set_host_ip',
    description: 'Set a PC/server NIC to DHCP or a static IPv4 address.',
    input_schema: S({ device: str('PC or server id'), mode: { type: 'string', enum: ['static', 'dhcp'] }, ip: str('static IPv4'), mask: str('dotted mask, e.g. 255.255.255.0'), gateway: str('default gateway'), dns: str('DNS server') }, ['device', 'mode']),
  },
  {
    name: 'set_server_services',
    description: 'Configure services on a server: HTTP on/off, DNS records, DHCP pools.',
    input_schema: S({
      device: str('server id'),
      http: { type: 'boolean' },
      dns_enabled: { type: 'boolean' },
      dns_records: { type: 'array', items: S({ name: str('host name'), type: { type: 'string', enum: ['A', 'CNAME'] }, value: str('IPv4 for A, name for CNAME') }, ['name', 'type', 'value']) },
      dhcp_enabled: { type: 'boolean' },
      dhcp_pools: { type: 'array', items: S({ name: str('pool name'), gateway: str('default gateway'), dns: str('DNS server'), start: str('first IP'), mask: str('subnet mask'), max: { type: 'number' } }, ['name', 'start', 'mask']) },
    }, ['device']),
  },
  {
    name: 'ping',
    description: 'Ping an IPv4 address from a device and return per-probe results (! success, . timeout, U unreachable).',
    input_schema: S({ from: str('device id'), to: str('IPv4 address'), count: { type: 'number' } }, ['from', 'to']),
  },
  {
    name: 'connectivity_matrix',
    description: 'Ping between every pair of hosts (PCs/servers), or the listed devices, and return a reachability matrix. Use it to verify a whole lab.',
    input_schema: S({ devices: { type: 'array', items: { type: 'string' } } }),
  },
];

function ipOrNull(v) {
  if (v == null || v === '') return null;
  const n = parseIPv4(String(v));
  if (n == null) throw new Error(`invalid IPv4 address: ${v}`);
  return n;
}

export function topologySummary(net) {
  const out = { devices: [], links: [] };
  for (const d of net.devices.values()) {
    const o = { id: d.id, type: d.type };
    if (d.isHost) {
      const h = d.host;
      o.ip = { mode: h.ipMode, address: h.ip != null ? `${fmtIPv4(h.ip)}/${h.prefix}` : null, gateway: h.gateway != null ? fmtIPv4(h.gateway) : null, dns: h.dns != null ? fmtIPv4(h.dns) : null };
      if (d.type === 'server') o.services = { http: !!h.services.http?.enabled, dns: !!h.services.dns?.enabled, dhcp: !!h.services.dhcp?.enabled };
    } else {
      o.hostname = d.cfg.hostname;
      o.interfaces = [];
      for (const i of d.cfg.interfaces.values()) {
        const a = l3Ifaces(d).includes(i) ? addrOf(d, i) : null;
        const cabled = !!net.linkOf(d.id, i.name);
        if (!cabled && !a && i.kind === 'eth' && !i.sub) continue; // skip unused ports to keep it short
        const x = { name: shortIf(i.name), status: `${i.rt.status}/${i.rt.proto}` };
        if (a) x.ip = `${fmtIPv4(a.addr)}/${a.prefix}`;
        if (i.switchport) { x.mode = i.rt.op || i.mode; if (x.mode !== 'trunk') x.vlan = i.accessVlan; }
        o.interfaces.push(x);
      }
      if (d.type !== 'router') o.vlans = [...d.cfg.vlans.keys()].filter((v) => v < 1002);
    }
    out.devices.push(o);
  }
  for (const l of net.links) out.links.push(`${l.a.dev} ${shortIf(l.a.if)} <-> ${l.b.dev} ${shortIf(l.b.if)}`);
  out.freePorts = Object.fromEntries([...net.devices.keys()].map((id) => [id, net.freePorts(id).map(shortIf)]));
  return out;
}

function autoPlace(net, type) {
  const n = net.devices.size;
  const col = { router: 0, l3switch: 1, switch: 2, pc: 3, server: 3 }[type] ?? 3;
  const same = [...net.devices.values()].filter((d) => ({ router: 0, l3switch: 1, switch: 2, pc: 3, server: 3 }[d.type] ?? 3) === col).length;
  return { x: 140 + same * 150, y: 90 + col * 130 + (n % 2) * 10 };
}

// Execute one tool call; returns a string (JSON or transcript) for the model.
export function executeTool(net, name, input = {}) {
  switch (name) {
    case 'get_topology':
      return JSON.stringify(topologySummary(net));
    case 'run_cli': {
      if (!net.devices.has(input.device)) throw new Error(`no device ${input.device}`);
      const cmds = Array.isArray(input.commands) ? input.commands : String(input.commands || '').split('\n');
      return runCommands(net, input.device, cmds.slice(0, 200));
    }
    case 'add_device': {
      const pos = input.x != null && input.y != null ? { x: input.x, y: input.y } : autoPlace(net, input.type);
      const d = net.addDevice(input.type, input.name || undefined, pos);
      return `added ${d.id} (${d.type}); ports: ${d.ports.map(shortIf).join(', ')}`;
    }
    case 'connect_devices': {
      const { a, b } = input;
      let l;
      if (input.a_port || input.b_port) {
        const pa = input.a_port || net.freePorts(a).find((p) => !p.startsWith('Serial'));
        const pb = input.b_port || net.freePorts(b).find((p) => !p.startsWith('Serial'));
        l = net.connect(a, pa, b, pb);
      } else l = net.autoConnect(a, b);
      return `connected ${l.a.dev} ${shortIf(l.a.if)} <-> ${l.b.dev} ${shortIf(l.b.if)}`;
    }
    case 'disconnect': {
      const d = net.devices.get(input.device);
      if (!d) throw new Error(`no device ${input.device}`);
      const port = d.ports.find((p) => p === input.port || shortIf(p).toLowerCase() === String(input.port).toLowerCase().replace(/\s/g, ''));
      const l = port && net.linkOf(d.id, port);
      if (!l) throw new Error('no cable on that port');
      net.disconnect(l.id);
      return 'disconnected';
    }
    case 'remove_device':
      if (!net.devices.has(input.device)) throw new Error(`no device ${input.device}`);
      net.removeDevice(input.device);
      return `removed ${input.device}`;
    case 'set_host_ip': {
      const d = net.devices.get(input.device);
      if (!d?.isHost) throw new Error(`${input.device} is not a PC/server`);
      const h = d.host;
      if (input.mode === 'dhcp') { h.ipMode = 'dhcp'; h.lease = null; }
      else {
        const mask = ipOrNull(input.mask) ?? prefixToMask(24);
        const p = maskToPrefix(mask);
        if (p < 0) throw new Error('invalid mask');
        Object.assign(h, { ipMode: 'static', ip: ipOrNull(input.ip), prefix: p, gateway: ipOrNull(input.gateway), dns: ipOrNull(input.dns), lease: null });
      }
      net.changed();
      return `${d.id}: ${h.ipMode} ${h.ip != null ? fmtIPv4(h.ip) + '/' + h.prefix : '(no address yet)'} gw ${h.gateway != null ? fmtIPv4(h.gateway) : '-'}`;
    }
    case 'set_server_services': {
      const d = net.devices.get(input.device);
      if (d?.type !== 'server') throw new Error(`${input.device} is not a server`);
      const s = d.host.services;
      if (input.http != null) s.http.enabled = input.http;
      if (input.dns_enabled != null) s.dns.enabled = input.dns_enabled;
      if (input.dns_records) s.dns.records = input.dns_records.map((r) => ({ name: r.name, type: r.type, addr: r.type === 'A' ? ipOrNull(r.value) : r.value }));
      if (input.dhcp_enabled != null) s.dhcp.enabled = input.dhcp_enabled;
      if (input.dhcp_pools) s.dhcp.pools = input.dhcp_pools.map((p) => ({ name: p.name, gateway: ipOrNull(p.gateway), dns: ipOrNull(p.dns), start: ipOrNull(p.start), prefix: maskToPrefix(ipOrNull(p.mask)), max: p.max ?? 100 }));
      net.changed();
      return 'services updated';
    }
    case 'ping': {
      if (!net.devices.has(input.from)) throw new Error(`no device ${input.from}`);
      if (parseIPv4(input.to) == null) throw new Error('target must be an IPv4 address');
      const r = pingIp(net, input.from, input.to, Math.min(input.count || 4, 20));
      return `${input.from} -> ${input.to}: ${r.join('')} (${r.filter((x) => x === '!').length}/${r.length})`;
    }
    case 'connectivity_matrix': {
      const hosts = (input.devices?.length ? input.devices : [...net.devices.values()].filter((d) => d.isHost).map((d) => d.id)).map((id) => net.devices.get(id)).filter(Boolean);
      const rows = [];
      for (const a of hosts) {
        for (const b of hosts) {
          if (a === b) continue;
          const ip = b.isHost ? b.host.ip : null;
          if (ip == null || (a.isHost && a.host.ip == null)) { rows.push(`${a.id} -> ${b.id}: no IP`); continue; }
          const r = pingIp(net, a.id, ip, 2);
          rows.push(`${a.id} -> ${b.id} (${fmtIPv4(ip)}): ${r.includes('!') ? 'OK' : 'FAIL ' + r.join('')}`);
        }
      }
      return rows.join('\n') || 'no hosts';
    }
    default:
      throw new Error(`unknown tool ${name}`);
  }
}

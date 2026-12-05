import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, parseIPv4, fmtIPv4, runningConfig } from '../src/index.js';
import { advanceClock } from '../src/engine/l2sec.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const host = (net, id, ip, gw, prefix = 24) => {
  const h = net.devices.get(id).host;
  h.ipMode = 'static';
  h.ip = parseIPv4(ip);
  h.prefix = prefix;
  h.gateway = gw ? parseIPv4(gw) : null;
  net.changed();
};
const dhcpHost = (net, id) => { net.devices.get(id).host.ipMode = 'dhcp'; net.devices.get(id).host.lease = null; net.changed(); };
const ipOf = (net, id) => { const ip = net.devices.get(id).host.ip; return ip == null ? null : fmtIPv4(ip); };
const dhcpServer = (net, id, ip, start, gw) => {
  host(net, id, ip, gw);
  net.devices.get(id).host.services.dhcp = { enabled: true, pools: [{ name: 'P', start: parseIPv4(start), prefix: 24, gateway: parseIPv4(gw), dns: null, max: 50 }] };
  net.changed();
};
const blocked = (net, names, v) => {
  const out = [];
  for (const s of names) for (const p of net.devices.get(s).rt.l2) if (p.cfg.rt.stp[v]?.state === 'BLK') out.push(`${s}:${p.name}`);
  return out.sort();
};

// SW1 with a router on Gi0/1 and hosts on Fa0/1..3
function lan(withRouterPool = true) {
  const net = createNetwork();
  net.addDevice('switch', 'SW1');
  net.addDevice('router', 'R1');
  for (const p of ['PC1', 'PC2']) net.addDevice('pc', p);
  net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
  net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
  net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2');
  cfg(net, 'R1', 'interface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown');
  if (withRouterPool) cfg(net, 'R1', 'ip dhcp excluded-address 192.168.1.1 192.168.1.99\nip dhcp pool LAN\nnetwork 192.168.1.0 255.255.255.0\ndefault-router 192.168.1.1');
  return net;
}

test('DHCP snooping drops a rogue server on an untrusted port; the trusted server still serves', () => {
  const net = createNetwork();
  net.addDevice('switch', 'SW1');
  net.addDevice('pc', 'PC1');
  net.addDevice('server', 'Rogue');
  net.addDevice('server', 'Legit');
  net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
  net.connect('Rogue', 'Fa0', 'SW1', 'Fa0/2');
  net.connect('Legit', 'Fa0', 'SW1', 'Gi0/1');
  dhcpServer(net, 'Rogue', '192.168.1.66', '192.168.1.200', '192.168.1.66');
  dhcpServer(net, 'Legit', '192.168.1.10', '192.168.1.100', '192.168.1.1');
  // without snooping the rogue (seen first) wins
  dhcpHost(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.200');
  cfg(net, 'SW1', 'ip dhcp snooping\nip dhcp snooping vlan 1\ninterface g0/1\nip dhcp snooping trust');
  dhcpHost(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.100');
  const bind = runCommands(net, 'SW1', ['show ip dhcp snooping binding']);
  assert.match(bind, /192\.168\.1\.100\s+86400\s+dhcp-snooping\s+1\s+FastEthernet0\/1/);
  assert.match(bind, /Total number of bindings: 1/);
  const snoop = runCommands(net, 'SW1', ['show ip dhcp snooping']);
  assert.match(snoop, /Switch DHCP snooping is enabled/);
  assert.match(snoop, /GigabitEthernet0\/1\s+yes\s+unlimited/);
  assert.match(runCommands(net, 'SW1', ['show logging']), /untrusted port Fa0\/2/);
  // nothing trusted: no lease at all (APIPA)
  cfg(net, 'SW1', 'interface g0/1\nno ip dhcp snooping trust');
  dhcpHost(net, 'PC1');
  assert.match(ipOf(net, 'PC1'), /^169\.254\./);
});

test('option 82 from snooping breaks an IOS DHCP server until it trusts relay info or the switch stops inserting it', () => {
  const net = lan();
  cfg(net, 'SW1', 'ip dhcp snooping\nip dhcp snooping vlan 1\ninterface g0/1\nip dhcp snooping trust');
  dhcpHost(net, 'PC1');
  assert.match(ipOf(net, 'PC1'), /^169\.254\./, 'option 82 with giaddr 0 is dropped by the router');
  assert.match(runCommands(net, 'R1', ['show logging']), /option 82/);
  // fix 1: trust relay information on the router interface
  cfg(net, 'R1', 'interface g0/0\nip dhcp relay information trusted');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.100');
  assert.match(runCommands(net, 'R1', ['show running-config']), /interface GigabitEthernet0\/0[\s\S]*ip dhcp relay information trusted/);
  // global variant
  cfg(net, 'R1', 'interface g0/0\nno ip dhcp relay information trusted\nexit\nip dhcp relay information trust-all');
  dhcpHost(net, 'PC2');
  assert.equal(ipOf(net, 'PC2'), '192.168.1.101');
  // fix 2: the switch stops inserting option 82
  cfg(net, 'R1', 'no ip dhcp relay information trust-all');
  dhcpHost(net, 'PC1');
  assert.match(ipOf(net, 'PC1'), /^169\.254\./);
  cfg(net, 'SW1', 'no ip dhcp snooping information option');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.100');
  assert.match(runCommands(net, 'SW1', ['show ip dhcp snooping']), /Insertion of option 82 is disabled/);
});

test('option 82 also hits an IOS relay agent (ip helper-address)', () => {
  const net = lan(false);
  net.addDevice('server', 'DHCP');
  net.connect('DHCP', 'Fa0', 'R1', 'Gi0/1');
  cfg(net, 'R1', 'interface g0/0\nip helper-address 10.0.0.10\ninterface g0/1\nip address 10.0.0.1 255.255.255.0\nno shutdown');
  dhcpServer(net, 'DHCP', '10.0.0.10', '192.168.1.150', '192.168.1.1');
  net.devices.get('DHCP').host.gateway = parseIPv4('10.0.0.1');
  cfg(net, 'SW1', 'ip dhcp snooping\nip dhcp snooping vlan 1\ninterface g0/1\nip dhcp snooping trust');
  dhcpHost(net, 'PC1');
  assert.match(ipOf(net, 'PC1'), /^169\.254\./);
  cfg(net, 'R1', 'interface g0/0\nip dhcp relay information trusted');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.150');
});

test('DAI drops a statically addressed host until an ARP ACL covers it', () => {
  const net = lan();
  cfg(net, 'SW1', `ip dhcp snooping
    ip dhcp snooping vlan 1
    no ip dhcp snooping information option
    ip arp inspection vlan 1
    interface g0/1
    ip dhcp snooping trust
    ip arp inspection trust`);
  dhcpHost(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '192.168.1.100');
  host(net, 'PC2', '192.168.1.50', '192.168.1.1');
  assert.deepEqual(pingIp(net, 'PC1', '192.168.1.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['.', '.', '.', '.']);
  const dai = runCommands(net, 'SW1', ['show ip arp inspection vlan 1']);
  assert.match(dai, /\s+1\s+Enabled\s+Active/);
  const row = /\n\s+1\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/.exec(dai.split('Forwarded')[1]);
  assert.ok(Number(row[1]) > 0 && Number(row[2]) > 0 && Number(row[3]) === Number(row[2]), dai);
  assert.match(runCommands(net, 'SW1', ['show logging']), /%SW_DAI-4-DHCP_SNOOPING_DENY: .*192\.168\.1\.50 on Fa0\/2 vlan 1/);
  // an ARP ACL for the static host fixes it
  const mac = net.devices.get('PC2').cfg.interfaces.get('FastEthernet0').mac;
  cfg(net, 'SW1', `arp access-list STATIC\npermit ip host 192.168.1.50 mac host ${mac}\nexit\nip arp inspection filter STATIC vlan 1`);
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'SW1', ['show ip arp inspection']), /\s+1\s+Enabled\s+Active\s+STATIC\s+No/);
  // trusting the port is the other way out
  cfg(net, 'SW1', 'no ip arp inspection filter STATIC vlan 1');
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['.', '.', '.', '.']);
  cfg(net, 'SW1', 'interface fa0/2\nip arp inspection trust');
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['!', '!', '!', '!']);
});

test('IP Source Guard and protected ports', () => {
  const net = lan();
  cfg(net, 'SW1', 'ip dhcp snooping\nip dhcp snooping vlan 1\nno ip dhcp snooping information option\ninterface g0/1\nip dhcp snooping trust\ninterface range fa0/1 - 2\nip verify source');
  dhcpHost(net, 'PC1');
  host(net, 'PC2', '192.168.1.50', '192.168.1.1');
  assert.deepEqual(pingIp(net, 'PC1', '192.168.1.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['.', '.', '.', '.']);
  assert.match(runCommands(net, 'SW1', ['show ip verify source']), /Fa0\/2\s+ip\s+active\s+deny-all/);
  const mac = net.devices.get('PC2').cfg.interfaces.get('FastEthernet0').mac;
  cfg(net, 'SW1', `ip source binding ${mac} vlan 1 192.168.1.50 interface fa0/2`);
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'PC2', ipOf(net, 'PC1')), ['!', '!', '!', '!']);
  // protected ports cannot reach each other but still reach the uplink
  cfg(net, 'SW1', 'interface range fa0/1 - 2\nswitchport protected');
  assert.deepEqual(pingIp(net, 'PC2', ipOf(net, 'PC1')), ['.', '.', '.', '.']);
  assert.deepEqual(pingIp(net, 'PC2', '192.168.1.1'), ['!', '!', '!', '!']);
});

function triangle(names = ['SW1', 'SW2', 'SW3']) {
  const net = createNetwork();
  for (const s of names) net.addDevice('switch', s);
  net.connect(names[0], 'Gi0/1', names[1], 'Gi0/1');
  net.connect(names[1], 'Gi0/2', names[2], 'Gi0/2');
  net.connect(names[2], 'Gi0/1', names[0], 'Gi0/2');
  for (const s of names) cfg(net, s, 'vlan 10\nvlan 20\ninterface range g0/1 - 2\nswitchport mode trunk\nexit\nspanning-tree mode mst');
  return net;
}

test('MST: two instances block different links', () => {
  const net = triangle();
  for (const s of ['SW1', 'SW2', 'SW3']) cfg(net, s, 'spanning-tree mst configuration\nname CAMPUS\nrevision 1\ninstance 1 vlan 10\ninstance 2 vlan 20');
  cfg(net, 'SW1', 'spanning-tree mst 0-1 root primary');
  cfg(net, 'SW2', 'spanning-tree mst 2 root primary');
  const b10 = blocked(net, ['SW1', 'SW2', 'SW3'], 10);
  const b20 = blocked(net, ['SW1', 'SW2', 'SW3'], 20);
  assert.equal(b10.length, 1);
  assert.equal(b20.length, 1);
  assert.notDeepEqual(b10, b20);
  // the instance 1 root is SW1, so the SW2-SW3 link blocks; for instance 2 it is the SW1-SW3 link
  assert.match(b10[0], /^(SW2:GigabitEthernet0\/2|SW3:GigabitEthernet0\/2)$/);
  assert.match(b20[0], /^(SW1:GigabitEthernet0\/2|SW3:GigabitEthernet0\/1)$/);
  // VLAN 1 follows the IST (instance 0), rooted at SW1 too
  assert.deepEqual(blocked(net, ['SW1', 'SW2', 'SW3'], 1), b10);
  assert.match(runCommands(net, 'SW1', ['show spanning-tree mst 1']), /Root\s+this switch for MST1/);
  assert.match(runCommands(net, 'SW2', ['show spanning-tree mst 2']), /Root\s+this switch for MST2/);
  assert.match(runCommands(net, 'SW1', ['show spanning-tree mst']), /##### MST0[\s\S]*Root\s+this switch for the CIST[\s\S]*##### MST1\s+vlans mapped:\s+10[\s\S]*##### MST2\s+vlans mapped:\s+20/);
  const v20 = runCommands(net, 'SW2', ['show spanning-tree vlan 20']);
  assert.match(v20, /protocol mstp/);
  assert.match(v20, /This bridge is the root/);
  assert.match(v20, /priority 24576 sys-id-ext 2/);
  const conf = runCommands(net, 'SW3', ['show spanning-tree mst configuration']);
  assert.match(conf, /Name\s+\[CAMPUS\]/);
  assert.match(conf, /\n1\s+10\n2\s+20/);
  // per-instance port cost moves the block for that instance only
  const before20 = blocked(net, ['SW1', 'SW2', 'SW3'], 20);
  const sw = b10[0].split(':')[0];
  const rp = net.devices.get(sw).rt.stp[10].rootPort;
  cfg(net, sw, `interface ${rp}\nspanning-tree mst 1 cost 100000`);
  assert.equal(blocked(net, ['SW1', 'SW2', 'SW3'], 10).length, 1);
  assert.notDeepEqual(blocked(net, ['SW1', 'SW2', 'SW3'], 10), b10);
  assert.deepEqual(blocked(net, ['SW1', 'SW2', 'SW3'], 20), before20);
});

test('MST configuration submode: show current/pending and abort', () => {
  const net = triangle();
  const out = runCommands(net, 'SW1', ['conf t', 'spanning-tree mst configuration', 'name A', 'instance 1 vlan 10-20', 'show pending', 'show current', 'abort', 'do show spanning-tree mst configuration']);
  assert.match(out, /SW1\(config-mst\)#/);
  assert.match(out, /Pending MST configuration\nName\s+\[A\][\s\S]*\n1\s+10-20/);
  assert.match(out, /Current MST configuration\nName\s+\[\]/);
  assert.match(out.split('abort')[1], /Name\s+\[\]/);
});

test('MST region mismatch: boundary follows the CIST and nothing crashes', () => {
  const net = triangle();
  for (const s of ['SW1', 'SW2']) cfg(net, s, 'spanning-tree mst configuration\nname A\nrevision 1\ninstance 1 vlan 10');
  cfg(net, 'SW3', 'spanning-tree mst configuration\nname B\nrevision 1\ninstance 1 vlan 10');
  cfg(net, 'SW3', 'spanning-tree mst 0 priority 4096');
  for (const v of [1, 10, 20]) assert.equal(blocked(net, ['SW1', 'SW2', 'SW3'], v).length, 1, `vlan ${v}`);
  // the SW1-SW2 link sits inside region A and must not be the one cut
  for (const v of [1, 10, 20]) for (const b of blocked(net, ['SW1', 'SW2', 'SW3'], v)) assert.ok(!/^SW1:GigabitEthernet0\/1$|^SW2:GigabitEthernet0\/1$/.test(b), b);
  const mst = runCommands(net, 'SW1', ['show spanning-tree mst']);
  assert.match(mst, /Bound/);
  assert.doesNotMatch(mst, /Internal simulator error/);
  assert.doesNotMatch(runCommands(net, 'SW3', ['show spanning-tree vlan 10', 'show spanning-tree mst 1']), /Internal simulator error/);
  // a PVST neighbour does not crash either
  cfg(net, 'SW3', 'spanning-tree mode pvst');
  assert.doesNotMatch(runCommands(net, 'SW1', ['show spanning-tree mst', 'show spanning-tree']), /Internal simulator error/);
});

test('errdisable recovery re-enables a BPDU-guard port after the interval', () => {
  const net = createNetwork();
  net.addDevice('switch', 'SW1'); net.addDevice('switch', 'SW2');
  net.connect('SW1', 'Fa0/1', 'SW2', 'Fa0/1');
  cfg(net, 'SW1', 'interface fa0/1\nswitchport mode access\nspanning-tree portfast\nspanning-tree bpduguard enable');
  const fa = net.devices.get('SW1').iface('FastEthernet0/1');
  assert.equal(fa.st.err, 'bpduguard');
  cfg(net, 'SW1', 'errdisable recovery cause bpduguard\nerrdisable recovery interval 30');
  const rec = runCommands(net, 'SW1', ['show errdisable recovery']);
  assert.match(rec, /bpduguard\s+Enabled/);
  assert.match(rec, /psecure-violation\s+Disabled/);
  assert.match(rec, /Timer interval: 30 seconds/);
  assert.match(rec, /Fa0\/1\s+bpduguard\s+\d+/);
  // remove the cause, then wait: still down before the timer, up after it
  cfg(net, 'SW1', 'interface fa0/1\nno spanning-tree bpduguard enable');
  advanceClock(net, 10);
  assert.equal(fa.st.err, 'bpduguard');
  advanceClock(net, 25);
  assert.equal(fa.st.err, null);
  assert.equal(fa.rt.proto, 'up');
  assert.match(runCommands(net, 'SW1', ['show logging']), /ERR_RECOVER/);
  // a cause without recovery stays err-disabled
  cfg(net, 'SW1', 'no errdisable recovery cause bpduguard\ninterface fa0/1\nspanning-tree bpduguard enable');
  assert.equal(fa.st.err, 'bpduguard');
  advanceClock(net, 3600);
  assert.equal(fa.st.err, 'bpduguard');
});

test('L2 security and MST config survive a save/load round trip', () => {
  const net = lan();
  net.addDevice('switch', 'SW2');
  net.connect('SW1', 'Gi0/2', 'SW2', 'Gi0/2');
  cfg(net, 'SW1', `vlan 10
    ip dhcp snooping vlan 1,10
    no ip dhcp snooping information option
    ip dhcp snooping
    ip arp inspection vlan 1
    ip arp inspection validate src-mac ip
    arp access-list STATIC
    permit ip host 192.168.1.50 mac host 0011.2233.4455
    deny ip any mac any log
    exit
    ip arp inspection filter STATIC vlan 1 static
    ip source binding 0011.2233.4455 vlan 1 192.168.1.50 interface fa0/2
    errdisable recovery cause psecure-violation
    errdisable recovery cause bpduguard
    errdisable recovery interval 60
    spanning-tree mode mst
    spanning-tree mst configuration
    name LAB
    revision 3
    instance 1 vlan 10
    exit
    spanning-tree mst 1 priority 4096
    interface g0/1
    ip dhcp snooping trust
    ip arp inspection trust
    interface g0/2
    switchport mode trunk
    spanning-tree mst 1 cost 500
    spanning-tree mst 1 port-priority 64
    interface fa0/1
    switchport mode access
    ip dhcp snooping limit rate 10
    ip verify source
    storm-control broadcast level 20
    storm-control action shutdown
    switchport protected`);
  cfg(net, 'R1', 'ip dhcp relay information trust-all\ninterface g0/0\nip dhcp relay information trusted');
  const before = { SW1: runningConfig(net, net.devices.get('SW1')), R1: runningConfig(net, net.devices.get('R1')) };
  assert.match(before.SW1, /storm-control broadcast level 20\.00/);
  assert.match(before.SW1, /spanning-tree mst configuration\n name LAB\n revision 3\n instance 1 vlan 10\n!/);
  assert.match(before.SW1, /errdisable recovery cause psecure-violation/);
  assert.doesNotMatch(before.SW1, /^errdisable recovery.*\n[\s\S]*^errdisable recovery cause psecure-violation\n[\s\S]*^errdisable recovery cause psecure-violation/m);
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(copy, copy.devices.get('SW1')), before.SW1);
  assert.equal(runningConfig(copy, copy.devices.get('R1')), before.R1);
  assert.match(runCommands(copy, 'SW1', ['show storm-control']), /Fa0\/1\s+Forwarding\s+20\.00%/);
});

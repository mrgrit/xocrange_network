import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp } from '../src/index.js';
import { grade } from '../src/grader/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const host = (net, id, ip, gw, prefix = 24) => {
  const [a, b, c, e] = ip.split('.').map(Number);
  const h = net.devices.get(id).host;
  h.ip = ((a << 24) >>> 0) + (b << 16) + (c << 8) + e;
  h.prefix = prefix;
  if (gw) { const g = gw.split('.').map(Number); h.gateway = ((g[0] << 24) >>> 0) + (g[1] << 16) + (g[2] << 8) + g[3]; }
  net.changed();
};

test('STP blocks one port in a switch triangle and picks the configured root', () => {
  const net = createNetwork();
  for (const s of ['SW1', 'SW2', 'SW3']) net.addDevice('switch', s);
  net.connect('SW1', 'Gi0/1', 'SW2', 'Gi0/1');
  net.connect('SW2', 'Gi0/2', 'SW3', 'Gi0/2');
  net.connect('SW3', 'Gi0/1', 'SW1', 'Gi0/2');
  for (const s of ['SW1', 'SW2', 'SW3']) cfg(net, s, 'interface range g0/1 - 2\nswitchport mode trunk');
  cfg(net, 'SW3', 'spanning-tree vlan 1 root primary');
  const blk = [];
  for (const s of ['SW1', 'SW2', 'SW3']) for (const p of net.devices.get(s).rt.l2) if (p.cfg.rt.stp[1]?.state === 'BLK') blk.push(`${s}:${p.name}`);
  assert.equal(blk.length, 1);
  assert.ok(net.devices.get('SW3').rt.stp[1].isRoot);
  assert.match(runCommands(net, 'SW3', ['show spanning-tree vlan 1']), /This bridge is the root/);
});

test('LACP EtherChannel bundles and carries a trunk; mismatch stays individual', () => {
  const net = createNetwork();
  net.addDevice('switch', 'SW1'); net.addDevice('switch', 'SW2');
  net.connect('SW1', 'Fa0/1', 'SW2', 'Fa0/1');
  net.connect('SW1', 'Fa0/2', 'SW2', 'Fa0/2');
  cfg(net, 'SW1', 'interface range fa0/1 - 2\nchannel-group 1 mode active\ninterface port-channel 1\nswitchport mode trunk');
  cfg(net, 'SW2', 'interface range fa0/1 - 2\nchannel-group 1 mode passive\ninterface port-channel 1\nswitchport mode trunk');
  const out = runCommands(net, 'SW1', ['show etherchannel summary']);
  assert.match(out, /Po1\(SU\)\s+LACP\s+Fa0\/1\(P\) Fa0\/2\(P\)/);
  assert.match(runCommands(net, 'SW1', ['show interfaces trunk']), /Po1\s+on\s+802\.1q\s+trunking/);
  cfg(net, 'SW2', 'interface range fa0/1 - 2\nchannel-group 1 mode passive\nno channel-group\nchannel-group 1 mode auto');
  assert.match(runCommands(net, 'SW1', ['show etherchannel summary']), /Fa0\/1\(I\)/);
});

test('L3 switch SVIs route between VLANs; HSRP active/standby', () => {
  const net = createNetwork();
  net.addDevice('l3switch', 'MLS1'); net.addDevice('l3switch', 'MLS2'); net.addDevice('switch', 'SW1');
  net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2');
  net.connect('MLS1', 'Gi0/1', 'SW1', 'Gi0/1');
  net.connect('MLS2', 'Gi0/1', 'SW1', 'Gi0/2');
  net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
  net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2');
  cfg(net, 'SW1', 'vlan 10\nvlan 20\ninterface fa0/1\nswitchport mode access\nswitchport access vlan 10\ninterface fa0/2\nswitchport mode access\nswitchport access vlan 20\ninterface range g0/1 - 2\nswitchport mode trunk');
  // trunk on a 3560-style port needs the encapsulation first
  assert.match(runCommands(net, 'MLS1', ['conf t', 'int g0/1', 'switchport mode trunk']), /Command rejected/);
  for (const [m, last, prio] of [['MLS1', 2, 110], ['MLS2', 3, 100]]) {
    cfg(net, m, `ip routing\nvlan 10\nvlan 20\ninterface g0/1\nswitchport trunk encapsulation dot1q\nswitchport mode trunk
      interface vlan 10\nip address 192.168.10.${last} 255.255.255.0\nstandby 10 ip 192.168.10.1\nstandby 10 priority ${prio}\nstandby 10 preempt
      interface vlan 20\nip address 192.168.20.${last} 255.255.255.0\nstandby 20 ip 192.168.20.1`);
  }
  host(net, 'PC1', '192.168.10.10', '192.168.10.1');
  host(net, 'PC2', '192.168.20.10', '192.168.20.1');
  assert.deepEqual(pingIp(net, 'PC1', '192.168.20.10'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'MLS1', ['show standby brief']), /Vl10\s+10\s+110 P Active\s+local\s+192\.168\.10\.3\s+192\.168\.10\.1/);
  // fail the active router's uplink -> standby takes over, traffic still flows
  cfg(net, 'MLS1', 'interface g0/1\nshutdown');
  assert.match(runCommands(net, 'MLS2', ['show standby brief']), /Vl10\s+10\s+100 P Active\s+local/);
  assert.deepEqual(pingIp(net, 'PC1', '192.168.20.10'), ['!', '!', '!', '!']);
});

test('EIGRP, RIPv2 and redistribution into OSPF', () => {
  const net = createNetwork();
  for (const r of ['R1', 'R2', 'R3']) net.addDevice('router', r);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'R3', 'Gi0/0');
  cfg(net, 'R1', 'interface g0/0\nip address 10.0.12.1 255.255.255.0\nno shut\ninterface lo0\nip address 1.1.1.1 255.255.255.0\nrouter eigrp 100\nnetwork 10.0.12.0 0.0.0.255\nnetwork 1.1.1.0 0.0.0.255\nno auto-summary');
  cfg(net, 'R2', 'interface g0/0\nip address 10.0.12.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.23.2 255.255.255.0\nno shut\nrouter eigrp 100\nnetwork 10.0.12.0 0.0.0.255\nrouter ospf 1\nnetwork 10.0.23.0 0.0.0.255 area 0\nredistribute eigrp 100 subnets');
  cfg(net, 'R3', 'interface g0/0\nip address 10.0.23.3 255.255.255.0\nno shut\nrouter ospf 1\nnetwork 10.0.23.0 0.0.0.255 area 0');
  assert.match(runCommands(net, 'R2', ['show ip route eigrp']), /D\s+1\.1\.1\.0\/24 \[90\/130816\] via 10\.0\.12\.1/);
  assert.match(runCommands(net, 'R3', ['show ip route']), /O E2\s+1\.1\.1\.0\/24 \[110\/20\] via 10\.0\.23\.2/);
  const g = grade(net, [
    { type: 'eigrpNeighbors', device: 'R1', count: 1 },
    { type: 'route', device: 'R3', prefix: '1.1.1.0/24', code: 'O E2' },
    { type: 'ping', from: 'R3', to: '1.1.1.1', expect: false },
  ]);
  // R1 has no route back to 10.0.23.0 -> ping from R3 fails; grader sees it
  assert.equal(g.score, 3);
  // RIP
  const n2 = createNetwork();
  n2.addDevice('router', 'A'); n2.addDevice('router', 'B');
  n2.connect('A', 'Gi0/0', 'B', 'Gi0/0');
  cfg(n2, 'A', 'interface g0/0\nip address 172.16.1.1 255.255.255.0\nno shut\ninterface lo1\nip address 192.168.100.1 255.255.255.0\nrouter rip\nversion 2\nno auto-summary\nnetwork 172.16.0.0\nnetwork 192.168.100.0');
  cfg(n2, 'B', 'interface g0/0\nip address 172.16.1.2 255.255.255.0\nno shut\nrouter rip\nversion 2\nnetwork 172.16.0.0');
  assert.match(runCommands(n2, 'B', ['show ip route rip']), /R\s+192\.168\.100\.0\/24 \[120\/1\] via 172\.16\.1\.1/);
  assert.deepEqual(pingIp(n2, 'B', '192.168.100.1'), ['!', '!', '!', '!']);
});

test('multi-area OSPF, stub area, eBGP and PPP CHAP', () => {
  const net = createNetwork();
  for (const r of ['R1', 'R2', 'R3', 'ISP']) net.addDevice('router', r);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'R3', 'Gi0/0');
  net.connect('R3', 'Se0/1/0', 'ISP', 'Se0/1/0');
  cfg(net, 'R1', 'interface g0/0\nip address 10.1.12.1 255.255.255.0\nno shut\ninterface lo0\nip address 172.16.1.1 255.255.255.0\nip ospf network point-to-point\nrouter ospf 1\nnetwork 10.1.12.0 0.0.0.255 area 1\nnetwork 172.16.1.0 0.0.0.255 area 1\narea 1 stub');
  cfg(net, 'R2', 'interface g0/0\nip address 10.1.12.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.23.2 255.255.255.0\nno shut\nrouter ospf 1\nnetwork 10.1.12.0 0.0.0.255 area 1\nnetwork 10.0.23.0 0.0.0.255 area 0\narea 1 stub');
  cfg(net, 'R3', 'username ISP password chap123\ninterface g0/0\nip address 10.0.23.3 255.255.255.0\nno shut\ninterface s0/1/0\nip address 100.64.0.1 255.255.255.252\nencapsulation ppp\nppp authentication chap\nno shut\nrouter ospf 1\nnetwork 10.0.23.0 0.0.0.255 area 0\ndefault-information originate\nrouter bgp 65001\nneighbor 100.64.0.2 remote-as 65000\nip route 0.0.0.0 0.0.0.0 100.64.0.2');
  cfg(net, 'ISP', 'username R3 password wrong\ninterface s0/1/0\nip address 100.64.0.2 255.255.255.252\nencapsulation ppp\nppp authentication chap\nno shut\ninterface lo0\nip address 8.8.8.8 255.255.255.255\nrouter bgp 65000\nneighbor 100.64.0.1 remote-as 65001\nnetwork 8.8.8.8 mask 255.255.255.255');
  assert.match(runCommands(net, 'R3', ['show ip int brief']), /Serial0\/1\/0\s+100\.64\.0\.1\s+YES manual up\s+down/);
  cfg(net, 'ISP', 'username R3 password chap123');
  assert.match(runCommands(net, 'R3', ['show ip int brief']), /Serial0\/1\/0\s+100\.64\.0\.1\s+YES manual up\s+up/);
  assert.match(runCommands(net, 'R1', ['show ip route']), /O IA\s+10\.0\.23\.0\/24 \[110\/2\]/);
  assert.match(runCommands(net, 'R1', ['show ip route']), /O\*IA\s+0\.0\.0\.0\/0 \[110\/2\]/);
  assert.doesNotMatch(runCommands(net, 'R1', ['show ip route']), /^O\*?\s?E2/m);
  assert.match(runCommands(net, 'R2', ['show ip route']), /O\s+172\.16\.1\.0\/24 \[110\/2\]/);
  assert.match(runCommands(net, 'R3', ['show ip route']), /O IA\s+172\.16\.1\.0\/24 \[110\/3\]/);
  assert.match(runCommands(net, 'R3', ['show ip bgp summary']), /100\.64\.0\.2\s+4\s+65000.*\s1$/m);
  assert.match(runCommands(net, 'R3', ['show ip route bgp']), /B\s+8\.8\.8\.8\/32 \[20\/0\] via 100\.64\.0\.2/);
});

test('port security shuts the port on a second MAC; floating static route', () => {
  const net = createNetwork();
  net.addDevice('switch', 'SW1'); net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2'); net.addDevice('pc', 'PC9');
  net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
  net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2');
  cfg(net, 'SW1', 'interface fa0/1\nswitchport mode access\nswitchport port-security\nswitchport port-security mac-address sticky');
  host(net, 'PC1', '10.0.0.1'); host(net, 'PC2', '10.0.0.2'); host(net, 'PC9', '10.0.0.1');
  assert.deepEqual(pingIp(net, 'PC1', '10.0.0.2'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'SW1', ['show run interface fa0/1']), /switchport port-security mac-address sticky [0-9A-F.]+/);
  // swap in another PC on the same port
  net.disconnect(net.linkOf('PC1', 'FastEthernet0').id);
  net.connect('PC9', 'Fa0', 'SW1', 'Fa0/1');
  pingIp(net, 'PC9', '10.0.0.2');
  assert.match(runCommands(net, 'SW1', ['show interfaces status']), /Fa0\/1\s+err-disabled/);
  // floating static
  const n2 = createNetwork();
  n2.addDevice('router', 'R1'); n2.addDevice('router', 'R2');
  n2.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  n2.connect('R1', 'Gi0/1', 'R2', 'Gi0/1');
  cfg(n2, 'R2', 'interface g0/0\nip address 10.0.0.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.1.0.2 255.255.255.0\nno shut\ninterface lo0\nip address 9.9.9.9 255.255.255.255');
  cfg(n2, 'R1', 'interface g0/0\nip address 10.0.0.1 255.255.255.0\nno shut\ninterface g0/1\nip address 10.1.0.1 255.255.255.0\nno shut\nip route 9.9.9.9 255.255.255.255 10.0.0.2\nip route 9.9.9.9 255.255.255.255 10.1.0.2 5');
  assert.match(runCommands(n2, 'R1', ['show ip route static']), /S\s+9\.9\.9\.9\/32 \[1\/0\] via 10\.0\.0\.2/);
  cfg(n2, 'R1', 'interface g0/0\nshutdown');
  assert.match(runCommands(n2, 'R1', ['show ip route static']), /S\s+9\.9\.9\.9\/32 \[5\/0\] via 10\.1\.0\.2/);
});

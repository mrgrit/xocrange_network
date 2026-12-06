// Wireless: SOHO router, autonomous AP (SSID-VLAN), WLC + lightweight AP, association, RADIUS, labs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, parseIPv4 } from '../src/index.js';
import { configureWireless } from '../src/wireless/config.js';
import { parseOption43, assocOf, joinOf, clientsOf, scan } from '../src/engine/wireless.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution, kit } from '../tools/lab-kit.mjs';
import soho from '../labs/src/na-08a-wireless-soho.mjs';
import ent from '../labs/src/na-08b-wlc-enterprise.mjs';

const cfg = (net, id, text) => runCommands(net, id, ['configure terminal', ...text.split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const clone = (o) => JSON.parse(JSON.stringify(o));

// ISP router + wireless router + laptops
function sohoNet() {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'ISP', 100, 100);
  L.dev('wrouter', 'WR1', 300, 100);
  L.dev('laptop', 'L1', 320, 250);
  L.dev('laptop', 'L2', 420, 250);
  L.dev('pc', 'PC1', 200, 250);
  L.link('ISP', 'Gi0/0', 'WR1', 'Internet0');
  L.link('PC1', 'Fa0', 'WR1', 'Ethernet2');
  cfg(net, 'ISP', `interface g0/0
    ip address 203.0.113.1 255.255.255.248
    no shutdown
    interface lo0
    ip address 198.18.0.1 255.255.255.255
    ip dhcp pool WAN
    network 203.0.113.0 255.255.255.248
    default-router 203.0.113.1`);
  L.wifi('WR1', { radio: { ssid: 'HOME', security: 'wpa2-psk', psk: 'homepass1' } });
  for (const id of ['L1', 'L2', 'PC1']) L.host(id, { dhcp: true });
  return { net, L };
}

test('device types, ports and the uncabled wireless NIC', () => {
  const net = createNetwork();
  const lt = net.addDevice('laptop', 'L1');
  assert.deepEqual(lt.ports, ['FastEthernet0', 'Wireless0']);
  assert.deepEqual(net.addDevice('wrouter', 'WR1').ports, ['Internet0', 'Ethernet1', 'Ethernet2', 'Ethernet3', 'Ethernet4']);
  assert.deepEqual(net.addDevice('wlc', 'W').ports, ['GigabitEthernet0/1']);
  assert.deepEqual(net.addDevice('lap', 'LAP1').ports, ['GigabitEthernet0']);
  assert.deepEqual(net.addDevice('ap', 'AP1').ports, ['GigabitEthernet0']);
  net.addDevice('switch', 'SW1');
  assert.throws(() => net.connect('L1', 'Wireless0', 'SW1', 'Fa0/1'), /wireless/);
  assert.deepEqual(net.freePorts('L1'), ['FastEthernet0']);
  assert.equal(net.devices.get('WR1').wl.radio.ssid, 'Default');
});

test('SOHO router: WPA2-PSK association, DHCP, NAT to the Internet side, wired LAN port', () => {
  const { net, L } = sohoNet();
  assert.equal(assocOf(net, 'L1'), null); // no profile yet
  L.wifi('L1', { ssid: 'HOME', security: 'wpa2-psk', psk: 'homepass1' });
  L.wifi('L2', { ssid: 'HOME', security: 'wpa2-psk', psk: 'wrongpass' });
  assert.equal(assocOf(net, 'L1').ap, 'WR1');
  assert.equal(assocOf(net, 'L2'), null);
  assert.equal(net.wl.fail.get('L2').reason, 'psk');
  const h = net.devices.get('L1').host;
  assert.equal(h.ip >>> 8, parseIPv4('192.168.0.0') >>> 8);
  assert.deepEqual(pingIp(net, 'L1', '198.18.0.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'PC1', '198.18.0.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'L1', net.devices.get('PC1').host.ip), ['!', '!', '!', '!']);
  // WAN address from the ISP's DHCP pool and the default route it brings
  const wr = net.devices.get('WR1');
  assert.ok(wr.rt.rib.some((r) => r.net === 0 && r.len === 0 && r.ad === 254));
  assert.match(runCommands(net, 'WR1', ['show ip nat translations']), /203\.0\.113\.\d+:\d+\s+192\.168\.0\.\d+/);
  // fixing the key associates; the laptop list on the router shows both
  L.wifi('L2', { psk: 'homepass1' });
  assert.deepEqual(clientsOf(net, wr).map((c) => c.client), ['L1', 'L2']);
  // security type must match as well
  L.wifi('L2', { security: 'open' });
  assert.equal(net.wl.fail.get('L2').reason, 'security');
});

test('SOHO router: static WAN, NAT off, LAN change, DHCP range and DNS option', () => {
  const { net, L } = sohoNet();
  L.wifi('L1', { ssid: 'HOME', security: 'wpa2-psk', psk: 'homepass1' });
  L.wifi('WR1', { wan: { mode: 'static', ip: '203.0.113.6/29', gateway: '203.0.113.1', dns: '198.18.0.53' }, lan: { ip: '10.9.0.1/24' }, dhcp: { start: '10.9.0.50', count: 10 } });
  const h = net.devices.get('L1').host;
  assert.equal(h.ip, parseIPv4('10.9.0.50'));
  assert.equal(h.dns, parseIPv4('198.18.0.53')); // WAN DNS is handed out when the DHCP DNS field is empty
  assert.deepEqual(pingIp(net, 'L1', '198.18.0.1'), ['!', '!', '!', '!']);
  L.wifi('WR1', { nat: false });
  assert.equal(pingIp(net, 'L1', '198.18.0.1').includes('!'), false); // ISP has no route back to 10.9.0.0/24
});

test('association: nearest AP, range, hidden SSID, MAC filter', () => {
  const net = createNetwork();
  const L = kit(net);
  L.dev('switch', 'SW1', 300, 100);
  L.dev('router', 'R1', 300, 0);
  L.dev('ap', 'AP1', 100, 200);
  L.dev('ap', 'AP2', 550, 200);
  L.dev('laptop', 'L1', 150, 300);
  L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
  L.link('AP1', 'Gi0', 'SW1', 'Fa0/1');
  L.link('AP2', 'Gi0', 'SW1', 'Fa0/2');
  cfg(net, 'R1', `interface g0/0
    ip address 10.0.0.1 255.255.255.0
    no shutdown
    ip dhcp pool LAN
    network 10.0.0.0 255.255.255.0
    default-router 10.0.0.1`);
  for (const ap of ['AP1', 'AP2']) L.wifi(ap, { ssids: [{ ssid: 'OFFICE', security: 'wpa2-psk', psk: 'office123' }] });
  L.wifi('L1', { ssid: 'OFFICE', security: 'wpa2-psk', psk: 'office123' });
  L.host('L1', { dhcp: true });
  assert.equal(assocOf(net, 'L1').ap, 'AP1');
  assert.deepEqual(pingIp(net, 'L1', '10.0.0.1'), ['!', '!', '!', '!']);
  const lt = net.devices.get('L1');
  lt.x = 560; net.changed();
  assert.equal(assocOf(net, 'L1').ap, 'AP2');
  assert.deepEqual(pingIp(net, 'L1', '10.0.0.1'), ['!', '!', '!', '!']);
  lt.x = 2000; net.changed();
  assert.equal(assocOf(net, 'L1'), null);
  assert.equal(net.wl.fail.get('L1').reason, 'nossid');
  lt.x = 150; net.changed();
  // hidden SSIDs are not listed by a scan but a configured profile still connects
  L.wifi('AP1', { ssids: [{ ssid: 'OFFICE', security: 'wpa2-psk', psk: 'office123', hidden: true }] });
  assert.equal(assocOf(net, 'L1').ap, 'AP1');
  assert.ok(!scan(net, lt).some((n) => n.ap === 'AP1'));
  assert.match(runCommands(net, 'L1', ['netsh wlan show networks']), /SSID 1 : OFFICE/); // AP2 still broadcasts
  // MAC filter on a wireless router
  L.dev('wrouter', 'WR1', 150, 350);
  L.wifi('WR1', { radio: { ssid: 'HOMENET', security: 'open', macFilter: 'allow', macs: [] } });
  L.wifi('L1', { ssid: 'HOMENET', security: 'open' });
  assert.equal(net.wl.fail.get('L1').reason, 'macfilter');
  L.wifi('WR1', { radio: { macs: [lt.iface('Wireless0').mac.toUpperCase()] } });
  assert.equal(assocOf(net, 'L1').ap, 'WR1');
  L.wifi('WR1', { radio: { macFilter: 'deny' } });
  assert.equal(assocOf(net, 'L1'), null);
});

test('autonomous AP: two SSIDs on two VLANs over an 802.1Q trunk, WPA2-Enterprise with RADIUS', () => {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R1', 300, 0);
  L.dev('switch', 'SW1', 300, 120);
  L.dev('server', 'RAD', 500, 120);
  L.dev('ap', 'AP1', 300, 260);
  L.dev('laptop', 'E1', 250, 380);
  L.dev('laptop', 'G1', 350, 380);
  L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
  L.link('RAD', 'Fa0', 'SW1', 'Fa0/2');
  L.link('AP1', 'Gi0', 'SW1', 'Fa0/1');
  cfg(net, 'SW1', `vlan 10
    vlan 20
    interface g0/1
    switchport mode trunk
    interface fa0/1
    switchport mode trunk
    interface fa0/2
    switchport mode access`);
  cfg(net, 'R1', `interface g0/0
    no shutdown
    ip address 10.1.1.1 255.255.255.0
    interface g0/0.10
    encapsulation dot1Q 10
    ip address 10.10.0.1 255.255.255.0
    interface g0/0.20
    encapsulation dot1Q 20
    ip address 10.20.0.1 255.255.255.0
    ip dhcp excluded-address 10.10.0.1 10.10.0.9
    ip dhcp pool V10
    network 10.10.0.0 255.255.255.0
    default-router 10.10.0.1
    ip dhcp pool V20
    network 10.20.0.0 255.255.255.0
    default-router 10.20.0.1`);
  L.host('RAD', { ip: '10.1.1.10/24', gw: '10.1.1.1' });
  L.server('RAD', { aaa: { clients: [{ ip: '10.1.1.5', key: 'k3y', proto: 'radius' }], users: [{ username: 'ann', password: 'pw1' }] } });
  L.wifi('AP1', {
    mgmt: { mode: 'static', ip: '10.1.1.5/24', gateway: '10.1.1.1' },
    ssids: [{ ssid: 'EMP', security: 'wpa2-ent', vlan: 10 }, { ssid: 'VISIT', security: 'wpa2-psk', psk: 'visitor1', vlan: 20 }],
    radius: { ip: '10.1.1.10', secret: 'k3y' },
  });
  L.wifi('E1', { ssid: 'EMP', security: 'wpa2-ent', user: 'ann', password: 'pw1' });
  L.wifi('G1', { ssid: 'VISIT', security: 'wpa2-psk', psk: 'visitor1' });
  L.host('E1', { dhcp: true });
  L.host('G1', { dhcp: true });
  assert.equal(assocOf(net, 'E1')?.ssid, 'EMP');
  assert.equal(assocOf(net, 'G1')?.ssid, 'VISIT');
  assert.equal(net.devices.get('E1').host.ip >>> 8, parseIPv4('10.10.0.0') >>> 8);
  assert.equal(net.devices.get('G1').host.ip >>> 8, parseIPv4('10.20.0.0') >>> 8);
  assert.deepEqual(pingIp(net, 'E1', '10.20.0.1'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'AP1', '10.1.1.10'), ['!', '!', '!', '!']);
  // wrong password: RADIUS rejects; wrong shared secret: the server stays silent
  L.wifi('E1', { password: 'bad' });
  assert.equal(net.wl.fail.get('E1').reason, 'reject');
  L.wifi('E1', { password: 'pw1' });
  L.wifi('AP1', { radius: { secret: 'other' } });
  assert.equal(net.wl.fail.get('E1').reason, 'radius');
  L.wifi('AP1', { radius: { secret: 'k3y' } });
  assert.equal(assocOf(net, 'E1')?.ssid, 'EMP');
  // VLAN 20 removed from the trunk: the visitor SSID loses its DHCP server
  cfg(net, 'SW1', `interface fa0/1
    switchport trunk allowed vlan 1,10`);
  assert.equal(pingIp(net, 'G1', '10.20.0.1').includes('!'), false);
  assert.deepEqual(pingIp(net, 'E1', '10.10.0.1'), ['!', '!', '!', '!']);
});

function wlcNet() {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R1', 300, 0);
  L.dev('switch', 'SW1', 300, 120);
  L.dev('wlc', 'WLC1', 100, 120);
  L.dev('lap', 'LAP1', 300, 260);
  L.dev('laptop', 'L1', 300, 380);
  L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
  L.link('WLC1', 'Gi0/1', 'SW1', 'Fa0/1');
  L.link('LAP1', 'Gi0', 'SW1', 'Fa0/2');
  cfg(net, 'SW1', `vlan 10
    vlan 20
    vlan 30
    interface g0/1
    switchport mode trunk
    interface fa0/1
    switchport mode trunk
    interface fa0/2
    switchport mode access
    switchport access vlan 20`);
  cfg(net, 'R1', `interface g0/0
    no shutdown
    interface g0/0.10
    encapsulation dot1Q 10
    ip address 10.10.0.1 255.255.255.0
    interface g0/0.20
    encapsulation dot1Q 20
    ip address 10.20.0.1 255.255.255.0
    interface g0/0.30
    encapsulation dot1Q 30
    ip address 10.30.0.1 255.255.255.0
    ip dhcp excluded-address 10.30.0.1 10.30.0.9
    ip dhcp pool CL
    network 10.30.0.0 255.255.255.0
    default-router 10.30.0.1
    ip dhcp pool APS
    network 10.20.0.0 255.255.255.0
    default-router 10.20.0.1`);
  L.wifi('WLC1', {
    mgmt: { ip: '10.10.0.5/24', gateway: '10.10.0.1', vlan: 10 },
    ifaces: [{ name: 'users', vlan: 30, ip: '10.30.0.5/24', gateway: '10.30.0.1' }],
    wlans: [{ id: 1, profile: 'U', ssid: 'CORP', security: 'wpa2-psk', psk: 'corp1234', iface: 'users' }],
  });
  L.wifi('L1', { ssid: 'CORP', security: 'wpa2-psk', psk: 'corp1234' });
  L.host('L1', { dhcp: true });
  return { net, L };
}

test('lightweight AP: discovery by option 43, static controller, broadcast; CAPWAP blocked by an ACL', () => {
  const { net, L } = wlcNet();
  assert.equal(joinOf(net, 'LAP1'), null); // no controller address known yet
  assert.equal(net.wl.fail.get('LAP1').fail, 'nocontroller');
  cfg(net, 'R1', `ip dhcp pool APS
    option 43 hex f104.0a0a.0005`);
  assert.match(runCommands(net, 'R1', ['show running-config']), /ip dhcp pool APS\n(?: .*\n)*? option 43 hex f104\.0a0a\.0005/);
  assert.deepEqual(joinOf(net, 'LAP1'), { wlc: 'WLC1', ip: parseIPv4('10.10.0.5'), via: 'dhcp' });
  assert.equal(assocOf(net, 'L1')?.bridge, 'WLC1');
  assert.equal(net.devices.get('L1').host.ip >>> 8, parseIPv4('10.30.0.0') >>> 8);
  assert.deepEqual(pingIp(net, 'L1', '10.10.0.5'), ['!', '!', '!', '!']);
  // the controller sees its AP and the client
  assert.deepEqual(clientsOf(net, net.devices.get('WLC1')).map((c) => [c.client, c.ap]), [['L1', 'LAP1']]);
  // UDP 5246 filtered on the AP VLAN: no join, the WLAN goes off the air
  cfg(net, 'R1', `access-list 101 deny udp any any eq 5246
    access-list 101 permit ip any any
    interface g0/0.20
    ip access-group 101 in`);
  assert.equal(joinOf(net, 'LAP1'), null);
  assert.equal(net.wl.fail.get('LAP1').fail, 'unreachable');
  assert.equal(assocOf(net, 'L1'), null);
  cfg(net, 'R1', `interface g0/0.20
    no ip access-group 101 in
    ip dhcp pool APS
    no option 43`);
  assert.equal(joinOf(net, 'LAP1'), null);
  // manual controller address on the AP
  L.wifi('LAP1', { wlcIp: '10.10.0.5' });
  assert.equal(joinOf(net, 'LAP1')?.via, 'static');
  // same subnet: broadcast discovery
  L.wifi('LAP1', { wlcIp: '' });
  cfg(net, 'SW1', `interface fa0/2
    switchport access vlan 10`);
  cfg(net, 'R1', `ip dhcp pool MG
    network 10.10.0.0 255.255.255.0
    default-router 10.10.0.1`);
  assert.equal(joinOf(net, 'LAP1')?.via, 'broadcast');
});

test('option 43 parsing and the save/load round trip of wireless settings', () => {
  assert.deepEqual(parseOption43({ type: 'hex', value: 'f108.0a0a.0005.0a0a.0006' }), [parseIPv4('10.10.0.5'), parseIPv4('10.10.0.6')]);
  assert.deepEqual(parseOption43({ type: 'hex', value: 'f1040a0a0005' }), [parseIPv4('10.10.0.5')]);
  assert.deepEqual(parseOption43({ type: 'ip', value: '10.1.1.1' }), [parseIPv4('10.1.1.1')]);
  assert.deepEqual(parseOption43({ type: 'hex', value: 'zz' }), []);
  const { net, L } = wlcNet();
  L.dev('pc', 'PC9', 320, 380);
  L.wifi('PC9', { nic: true, ssid: 'CORP', security: 'wpa2-psk', psk: 'corp1234' });
  L.wifi('LAP1', { wlcIp: '10.10.0.5' });
  L.host('PC9', { dhcp: true });
  assert.equal(assocOf(net, 'PC9')?.ssid, 'CORP');
  const j = net.toJSON();
  const wj = j.devices.find((d) => d.id === 'WLC1');
  assert.equal(wj.config, undefined);
  assert.equal(wj.wireless.wlans[0].ssid, 'CORP');
  assert.deepEqual(j.devices.find((d) => d.id === 'PC9').ports, ['FastEthernet0', 'Wireless0']);
  const n2 = createNetwork(JSON.parse(JSON.stringify(j)));
  assert.equal(assocOf(n2, 'PC9')?.ssid, 'CORP');
  assert.equal(assocOf(n2, 'L1')?.ap, 'LAP1');
  assert.deepEqual(pingIp(n2, 'PC9', '10.30.0.1'), ['!', '!', '!', '!']);
  // removing the PC's wireless NIC drops the association
  configureWireless(n2, 'PC9', { nic: false });
  assert.equal(n2.devices.get('PC9').ports.includes('Wireless0'), false);
  assert.equal(assocOf(n2, 'PC9'), null);
});

test('host prompt: netsh wlan and ipconfig with two adapters', () => {
  const { net, L } = sohoNet();
  assert.match(runCommands(net, 'L1', ['netsh wlan show interfaces']), /State\s+: disconnected/);
  L.wifi('L1', { ssid: 'HOME', security: 'wpa2-psk', psk: 'homepass1' });
  const out = runCommands(net, 'L1', ['netsh wlan show interfaces', 'ipconfig /all']);
  assert.match(out, /State\s+: connected/);
  assert.match(out, /SSID\s+: HOME/);
  assert.match(out, /Authentication\s+: WPA2-Personal/);
  assert.match(out, /Wireless0 Connection:\(default port\)/);
  assert.match(out, /FastEthernet0 Connection:\n\n\s+Media State[. ]+: Media disconnected/);
  assert.match(runCommands(net, 'PC1', ['netsh wlan show interfaces']), /no wireless interface/);
  // a cable on the laptop's wired port takes over from the wireless NIC
  net.connect('L1', 'Fa0', 'WR1', 'Ethernet3');
  assert.equal(assocOf(net, 'L1'), null);
  assert.match(runCommands(net, 'L1', ['ipconfig']), /FastEthernet0 Connection:\(default port\)/);
  assert.deepEqual(pingIp(net, 'L1', '198.18.0.1'), ['!', '!', '!', '!']);
});

test('router "ip address dhcp" installs a default route to the offered gateway', () => {
  const net = createNetwork();
  net.addDevice('router', 'A');
  net.addDevice('router', 'B');
  net.connect('A', 'Gi0/0', 'B', 'Gi0/0');
  cfg(net, 'A', `interface g0/0
    ip address 10.0.0.1 255.255.255.0
    no shutdown
    interface lo0
    ip address 1.1.1.1 255.255.255.255
    ip dhcp pool P
    network 10.0.0.0 255.255.255.0`);
  cfg(net, 'B', `interface g0/0
    ip address dhcp
    no shutdown`);
  // the pool had no default router when B took its lease; adding one renews it
  assert.equal(net.devices.get('B').rt.rib.some((r) => r.len === 0), false);
  cfg(net, 'A', `ip dhcp pool P
    default-router 10.0.0.1`);
  assert.match(runCommands(net, 'B', ['show ip route']), /S\*\s+0\.0\.0\.0\/0 \[254\/0\] via 10\.0\.0\.1/);
  assert.deepEqual(pingIp(net, 'B', '1.1.1.1'), ['!', '!', '!', '!']);
});

test('grader: wireless check forms', () => {
  const { net, L } = wlcNet();
  L.wifi('LAP1', { wlcIp: '10.10.0.5' });
  const r = grade(net, [
    { id: 'a', type: 'wireless', device: 'L1', ssid: 'CORP', ap: 'LAP1', security: 'wpa2-psk' },
    { id: 'b', type: 'wireless', device: 'L1', security: 'wpa2-ent' },
    { id: 'c', type: 'wireless', device: 'LAP1', wlc: 'WLC1' },
    { id: 'd', type: 'wireless', device: 'WLC1', ssid: 'CORP', vlan: 30, clients: 1, aps: 1 },
    { id: 'e', type: 'wireless', device: 'WLC1', ssid: 'CORP', vlan: 10 },
    { id: 'f', type: 'wireless', device: 'WLC1', ssid: 'NOPE', expect: false },
  ]);
  assert.deepEqual(r.results.map((x) => x.ok), [true, false, true, true, false, true]);
});

// ---- labs: other correct answers, and each key setting matters ----
function solve(lab, mutate) {
  const { json, solution } = buildLab(lab);
  const net = createNetwork(clone(json));
  const sol = clone(solution);
  mutate?.(sol);
  applySolution(net, sol);
  const g = grade(net, lab.checks);
  return { net, failed: g.results.filter((x) => !x.ok).map((x) => x.id), percent: g.percent };
}
const failsExactly = (r, ids) => assert.deepEqual([...r.failed].sort(), [...ids].sort());

test('lab na-08a: an alternative answer scores 100%', () => {
  const r = solve(soho, (s) => {
    s.wireless.WR1.dhcp = { enabled: true, start: '10.20.10.100', count: 25, dns: '203.0.113.80' };
    delete s.wireless.WR1.wan; // WAN left at its DHCP default
    s.wireless.Laptop2 = { ssid: 'NURIMARKET-OFFICE', security: 'wpa2-psk', psk: 'NuriOffice2026!' };
  });
  assert.equal(r.percent, 100, r.failed.join());
  assert.equal(createNetwork(r.net.toJSON()) && grade(createNetwork(r.net.toJSON()), soho.checks).percent, 100);
});

test('lab na-08a: leaving out each key setting fails its check', () => {
  failsExactly(solve(soho, (s) => { s.wireless.WR1.radio.channel = 6; }), ['ssid']);
  failsExactly(solve(soho, (s) => { s.wireless.Laptop1.psk = 'nurioffice2026!'; }), ['l1-assoc', 'l1-ip', 'range', 'dns']);
  const open = solve(soho, (s) => { s.wireless.WR1.radio.security = 'open'; delete s.wireless.WR1.radio.psk; });
  for (const id of ['ssid', 'l1-assoc', 'l2-assoc', 'neighbor']) assert.ok(open.failed.includes(id), id);
  failsExactly(solve(soho, (s) => { s.wireless.WR1.nat = false; }), ['dns', 'l2-web', 'pc1-web']);
  failsExactly(solve(soho, (s) => { s.wireless.WR1.dhcp.dns = ''; }), ['dns']);
  failsExactly(solve(soho, (s) => { s.wireless.WR1.dhcp.start = '10.20.10.20'; }), ['range']);
  failsExactly(solve(soho, (s) => { delete s.hosts.PC1; }), ['pc1-ip', 'pc1-web']);
});

test('lab na-08b: an alternative answer (untagged management on native VLAN 100, other WLAN IDs) scores 100%', () => {
  const r = solve(ent, (s) => {
    s.config.SW1 = `interface FastEthernet0/1
      switchport mode trunk
      switchport trunk native vlan 100`;
    s.config.R1 = s.config.R1.replace('option 43 hex f104.0a14.6405', 'option 43 hex f1040a146405');
    s.wireless.WLC1.mgmt.vlan = 0;
    s.wireless.WLC1.wlans = s.wireless.WLC1.wlans.map((w, k) => ({ ...w, id: 7 + k, profile: `P${k}` })).reverse();
  });
  assert.equal(r.percent, 100, r.failed.join());
  assert.equal(grade(createNetwork(r.net.toJSON()), ent.checks).percent, 100);
});

test('lab na-08b: leaving out each key setting fails its check', () => {
  failsExactly(solve(ent, (s) => { s.config.R1 = s.config.R1.replace(/option 43.*/, ''); }), ['lap1', 'lap2', 'opt43', 's1', 's2', 'g1', 's1-ip', 'g1-ip', 's2-srv', 'g1-web']);
  failsExactly(solve(ent, (s) => { s.config.SW1 = ''; }), ['lap1', 'lap2', 's1', 's2', 'g1', 's1-ip', 'g1-ip', 's2-srv', 'g1-web']);
  failsExactly(solve(ent, (s) => { s.wireless.WLC1.radius[0].secret = 'Radius#Key2'; }), ['s1', 's2', 's1-ip', 's2-srv']);
  failsExactly(solve(ent, (s) => { s.servers.SRV.aaa.users = s.servers.SRV.aaa.users.filter((u) => u.username !== 'kim'); }), ['s1', 's1-ip']);
  failsExactly(solve(ent, (s) => { s.wireless.WLC1.wlans[0].iface = 'management'; }), ['wlan-staff', 's1-ip', 's2-srv']);
  failsExactly(solve(ent, (s) => { s.wireless['GUEST-1'].psk = 'nuriguest2026'; }), ['g1', 'g1-ip', 'g1-web']);
  failsExactly(solve(ent, (s) => { s.config.SW1 = s.config.SW1.replace('10,40,100', '40,100'); }), ['s1-ip', 's2-srv']);
});

// [engine] data-plane fixes: DHCP leases per pool and renew, ACLs on DHCP, ARP flooding,
// vty line selection, lab-kit server fields, grader call while another call is up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, openTerminal, tcpConnect, parseIPv4, fmtIPv4, activeCalls } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { setServer } from '../tools/lab-kit.mjs';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const ipOf = (net, id) => { const v = net.devices.get(id).host.ip; return v == null ? null : fmtIPv4(v); };
const gwOf = (net, id) => { const v = net.devices.get(id).host.gateway; return v == null ? null : fmtIPv4(v); };
const dhcp = (net, id) => { const h = net.devices.get(id).host; h.ipMode = 'dhcp'; h.lease = null; net.changed(); };
const renew = (net, id) => runCommands(net, id, ['ipconfig /renew']);
const check = (net, c) => grade(net, [{ id: 'x', title: 'x', points: 1, ...c }]).results[0];

// SW1 VLAN 10/20 access ports, R1 router on a stick relaying to SRV on Gi0/1
function relayLan() {
  const net = createNetwork();
  net.batch(() => {
    net.addDevice('router', 'R1'); net.addDevice('switch', 'SW1'); net.addDevice('server', 'SRV'); net.addDevice('pc', 'PC1');
    net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    net.connect('R1', 'Gi0/1', 'SRV', 'Fa0');
    net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
  });
  cfg(net, 'SW1', 'vlan 10\nvlan 20\ninterface g0/1\nswitchport mode trunk\ninterface f0/1\nswitchport mode access\nswitchport access vlan 10');
  cfg(net, 'R1', `interface g0/0
no shutdown
interface g0/0.10
encapsulation dot1Q 10
ip address 10.1.10.1 255.255.255.0
ip helper-address 10.1.99.10
interface g0/0.20
encapsulation dot1Q 20
ip address 10.1.20.1 255.255.255.0
ip helper-address 10.1.99.10
interface g0/1
ip address 10.1.99.1 255.255.255.0
no shutdown`);
  setServer(net, 'SRV', { dhcp: [
    { name: 'V10', gateway: '10.1.10.1', dns: '10.1.99.10', start: '10.1.10.100', max: 50 },
    { name: 'V20', gateway: '10.1.20.1', dns: '10.1.99.10', start: '10.1.20.100', max: 50 },
  ] });
  const h = net.devices.get('SRV').host;
  h.ipMode = 'static'; h.ip = parseIPv4('10.1.99.10'); h.prefix = 24; h.gateway = parseIPv4('10.1.99.1');
  net.changed();
  return net;
}

test('server DHCP: a client that moves to another VLAN gets a lease from the pool of the new subnet', () => {
  const net = relayLan();
  dhcp(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '10.1.10.100');
  cfg(net, 'SW1', 'interface f0/1\nswitchport access vlan 20');
  assert.equal(ipOf(net, 'PC1'), '10.1.20.100');
  assert.equal(gwOf(net, 'PC1'), '10.1.20.1');
  // moving back reuses the client's lease in the first pool
  cfg(net, 'SW1', 'interface f0/1\nswitchport access vlan 10');
  assert.equal(ipOf(net, 'PC1'), '10.1.10.100');
});

test('DHCP renew returns the pool options as they are now (server pool and IOS pool)', () => {
  const net = relayLan();
  dhcp(net, 'PC1');
  assert.equal(gwOf(net, 'PC1'), '10.1.10.1');
  net.devices.get('SRV').host.services.dhcp.pools[0].gateway = parseIPv4('10.1.10.254');
  net.changed();
  assert.equal(gwOf(net, 'PC1'), '10.1.10.1', 'a held lease keeps its options until it is renewed');
  renew(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '10.1.10.100');
  assert.equal(gwOf(net, 'PC1'), '10.1.10.254');

  // IOS pool taken while it had no default-router, then completed
  const n2 = createNetwork();
  n2.batch(() => { n2.addDevice('router', 'R1'); n2.addDevice('switch', 'SW1'); n2.addDevice('pc', 'PC1'); n2.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1'); n2.connect('PC1', 'Fa0', 'SW1', 'Fa0/1'); });
  cfg(n2, 'R1', 'interface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown\nip dhcp excluded-address 192.168.1.1 192.168.1.10\nip dhcp pool LAN\nnetwork 192.168.1.0 255.255.255.0');
  dhcp(n2, 'PC1');
  assert.equal(ipOf(n2, 'PC1'), '192.168.1.11');
  assert.equal(gwOf(n2, 'PC1'), null);
  cfg(n2, 'R1', 'ip dhcp pool LAN\ndefault-router 192.168.1.1\ndns-server 192.168.1.53');
  renew(n2, 'PC1');
  assert.equal(ipOf(n2, 'PC1'), '192.168.1.11');
  assert.equal(gwOf(n2, 'PC1'), '192.168.1.1');
  assert.equal(fmtIPv4(n2.devices.get('PC1').host.dns), '192.168.1.53');
  // the pool's network changes: the old binding no longer fits and a new address is handed out
  cfg(n2, 'R1', 'interface g0/0\nip address 192.168.2.1 255.255.255.0\nip dhcp pool LAN\nnetwork 192.168.2.0 255.255.255.0\ndefault-router 192.168.2.1');
  renew(n2, 'PC1');
  assert.match(ipOf(n2, 'PC1'), /^192\.168\.2\./);
  assert.equal(n2.devices.get('R1').rt.dhcpBindings.length, 1);
});

test('DHCP: an inbound ACL on the client-facing interface filters DISCOVER (local pool and relay)', () => {
  // relay: extended ACL without bootps drops the request at the relay
  const net = relayLan();
  cfg(net, 'R1', 'ip access-list extended V10-IN\npermit tcp any any eq 80\ninterface g0/0.10\nip access-group V10-IN in');
  dhcp(net, 'PC1');
  assert.match(ipOf(net, 'PC1'), /^169\.254\./);
  cfg(net, 'R1', 'ip access-list extended V10-IN\npermit udp any any eq bootps');
  renew(net, 'PC1');
  assert.equal(ipOf(net, 'PC1'), '10.1.10.100');
  assert.match(runCommands(net, 'R1', ['show access-lists V10-IN']), /permit udp any any eq bootps \(\d+ match/);

  // local IOS pool: a standard ACL must permit the 0.0.0.0 source of DISCOVER
  const n2 = createNetwork();
  n2.batch(() => { n2.addDevice('router', 'R1'); n2.addDevice('switch', 'SW1'); n2.addDevice('pc', 'PC1'); n2.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1'); n2.connect('PC1', 'Fa0', 'SW1', 'Fa0/1'); });
  cfg(n2, 'R1', 'interface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown\nip dhcp excluded-address 192.168.1.1 192.168.1.10\nip dhcp pool LAN\nnetwork 192.168.1.0 255.255.255.0\ndefault-router 192.168.1.1');
  cfg(n2, 'R1', 'access-list 1 permit 192.168.1.0 0.0.0.255\ninterface g0/0\nip access-group 1 in');
  dhcp(n2, 'PC1');
  assert.match(ipOf(n2, 'PC1'), /^169\.254\./);
  cfg(n2, 'R1', 'access-list 1 permit host 0.0.0.0');
  renew(n2, 'PC1');
  assert.equal(ipOf(n2, 'PC1'), '192.168.1.11');
});

test('ARP: the broadcast request is learnt by every switch in the VLAN, not only on the path to the target', () => {
  const net = createNetwork();
  net.batch(() => {
    for (const s of ['SW1', 'SW2']) net.addDevice('switch', s);
    net.addDevice('router', 'R1'); net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2');
    net.connect('R1', 'Gi0/0', 'SW1', 'Fa0/24');
    net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
    net.connect('SW1', 'Gi0/1', 'SW2', 'Gi0/1');
    net.connect('PC2', 'Fa0', 'SW2', 'Fa0/1');
  });
  cfg(net, 'R1', 'interface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown');
  for (const [id, ip] of [['PC1', '192.168.1.11'], ['PC2', '192.168.1.12']]) {
    const h = net.devices.get(id).host; h.ipMode = 'static'; h.ip = parseIPv4(ip); h.prefix = 24; h.gateway = parseIPv4('192.168.1.1');
  }
  net.changed();
  runCommands(net, 'PC1', ['ping 192.168.1.1']);
  const mac = net.devices.get('PC1').cfg.interfaces.get('FastEthernet0').mac;
  assert.equal(net.devices.get('SW1').rt.mac.get(`1|${mac}`)?.port, 'FastEthernet0/1');
  assert.equal(net.devices.get('SW2').rt.mac.get(`1|${mac}`)?.port, 'GigabitEthernet0/1', 'SW2 sees the flooded ARP request');
  const rmac = net.devices.get('R1').cfg.interfaces.get('GigabitEthernet0/0').mac;
  assert.equal(net.devices.get('SW2').rt.mac.get(`1|${rmac}`), undefined, 'the unicast reply does not reach SW2');
});

// R1 with vty 0 4 / 5 15 configured differently, PC1 (admin) and PC2 on one LAN
function vtyLan(lines) {
  const net = createNetwork();
  net.batch(() => { net.addDevice('router', 'R1'); net.addDevice('switch', 'SW1'); net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2'); net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1'); net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1'); net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2'); });
  cfg(net, 'R1', `hostname R1\nip domain-name lab.example\ncrypto key generate rsa modulus 1024\nusername admin secret cisco\ninterface g0/0\nip address 10.0.0.1 255.255.255.0\nno shutdown\naccess-list 10 permit host 10.0.0.11\n${lines}`);
  for (const [id, ip] of [['PC1', '10.0.0.11'], ['PC2', '10.0.0.12']]) {
    const h = net.devices.get(id).host; h.ipMode = 'static'; h.ip = parseIPv4(ip); h.prefix = 24; h.gateway = parseIPv4('10.0.0.1');
  }
  net.changed();
  return net;
}

test('vty: a session takes the first free line whose transport accepts it; that line decides', () => {
  // 0 4 ssh only, 5 15 telnet with a password: telnet lands on line 5
  let net = vtyLan('line vty 0 4\ntransport input ssh\nlogin local\nline vty 5 15\ntransport input telnet\npassword cisco\nlogin');
  assert.equal(check(net, { type: 'remote', from: 'PC2', to: '10.0.0.1', proto: 'telnet' }).ok, true);
  assert.equal(check(net, { type: 'remote', from: 'PC2', to: '10.0.0.1', proto: 'ssh' }).ok, true);
  // 5 15 left at their defaults (login, no password): telnet opens and is closed at once
  net = vtyLan('line vty 0 4\ntransport input ssh\nlogin local');
  assert.equal(check(net, { type: 'remote', from: 'PC2', to: '10.0.0.1', proto: 'telnet' }).ok, false);

  // access-class only on 0 4: refused while line 0 is free, but once 0-4 are held by
  // sessions the next connection lands on line 5, which has no access-class
  net = vtyLan('line vty 0 15\npassword cisco\nlogin\nline vty 0 4\naccess-class 10 in');
  const conn = () => tcpConnect(net, net.devices.get('PC2'), parseIPv4('10.0.0.1'), 23);
  assert.equal(conn().ok, false);
  const held = [];
  for (let k = 0; k < 5; k++) {
    const t = openTerminal(net, 'PC1');
    assert.match(t.input('telnet 10.0.0.1'), /Open/);
    held.push(t);
  }
  const c = conn();
  assert.equal(c.ok, true);
  assert.equal(c.svc.line, net.devices.get('R1').cfg.lines.vty[5]);
  held[0].remote.closed = true; // line 0 is free again
  assert.equal(conn().ok, false);
});

test('lab-kit setServer passes DHCP option 43 (wlc) and HTTPS through to the server', () => {
  const net = createNetwork();
  net.batch(() => { net.addDevice('server', 'SRV'); net.addDevice('pc', 'PC1'); net.addDevice('switch', 'SW1'); net.connect('SRV', 'Fa0', 'SW1', 'Fa0/1'); net.connect('PC1', 'Fa0', 'SW1', 'Fa0/2'); });
  for (const [id, ip] of [['SRV', '10.0.0.10'], ['PC1', '10.0.0.11']]) {
    const h = net.devices.get(id).host; h.ipMode = 'static'; h.ip = parseIPv4(ip); h.prefix = 24; h.gateway = null;
  }
  setServer(net, 'SRV', { https: false, dhcp: [{ name: 'AP', gateway: '10.0.99.1', start: '10.0.99.100', wlc: '10.0.100.5' }] });
  const s = net.devices.get('SRV').host.services;
  assert.equal(s.dhcp.pools[0].wlc, '10.0.100.5');
  assert.equal(s.https.enabled, false);
  assert.equal(tcpConnect(net, net.devices.get('PC1'), parseIPv4('10.0.0.10'), 443).ok, false);
  setServer(net, 'SRV', { https: true });
  assert.equal(tcpConnect(net, net.devices.get('PC1'), parseIPv4('10.0.0.10'), 443).ok, true);
  // survives save/load
  const again = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(again.devices.get('SRV').host.services.dhcp.pools[0].wlc, '10.0.100.5');
});

test('grader call: busyWith keeps another call up during the check, then restores the calls', () => {
  const net = createNetwork();
  net.batch(() => {
    net.addDevice('router', 'R1'); net.addDevice('switch', 'SW1');
    for (const p of ['P1', 'P2', 'P3']) net.addDevice('phone', p);
    net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    ['P1', 'P2', 'P3'].forEach((p, k) => net.connect(p, 'Switch', 'SW1', `Fa0/${k + 1}`));
  });
  cfg(net, 'SW1', 'vlan 100\ninterface range f0/1 - 3\nswitchport mode access\nswitchport voice vlan 100\ninterface g0/1\nswitchport mode trunk');
  cfg(net, 'R1', `interface g0/0
no shutdown
interface g0/0.100
encapsulation dot1Q 100
ip address 10.1.100.1 255.255.255.0
ip dhcp excluded-address 10.1.100.1 10.1.100.9
ip dhcp pool VOICE
network 10.1.100.0 255.255.255.0
default-router 10.1.100.1
option 150 ip 10.1.100.1
telephony-service
max-ephones 5
max-dn 5
ip source-address 10.1.100.1 port 2000
auto assign 1 to 5
ephone-dn 1
number 1001
ephone-dn 2
number 1002
ephone-dn 3
number 1003`);
  net.changed();
  assert.equal(check(net, { type: 'call', from: 'P1', to: 'P2' }).ok, true);
  const busy = check(net, { type: 'call', from: 'P1', to: 'P2', expect: 'busy', busyWith: { from: 'P3', to: 'P2' } });
  assert.equal(busy.ok, true, busy.detail);
  assert.equal(check(net, { type: 'call', from: 'P1', to: 'P2', busyWith: { from: 'P3', to: 'P2' } }).ok, false);
  assert.deepEqual(activeCalls(net), []);
  // the busyWith call itself must connect
  assert.equal(check(net, { type: 'call', from: 'P1', to: 'P2', expect: 'busy', busyWith: { from: 'P3', number: '1999' } }).ok, false);
});

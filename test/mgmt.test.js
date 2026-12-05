import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, openTerminal, runningConfig, parseIPv4 } from '../src/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);

// R1 g0/0 -- g0/0 R2 g0/1 -- Server1 (10.0.2.10)
function lab() {
  const net = createNetwork();
  net.addDevice('router', 'R1'); net.addDevice('router', 'R2'); net.addDevice('server', 'Server1');
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'Server1', 'Fa0');
  cfg(net, 'R1', 'hostname R1\ninterface g0/0\nip address 10.0.12.1 255.255.255.0\nno shutdown\nip route 10.0.2.0 255.255.255.0 10.0.12.2');
  cfg(net, 'R2', 'hostname R2\ninterface g0/0\nip address 10.0.12.2 255.255.255.0\nno shutdown\ninterface g0/1\nip address 10.0.2.1 255.255.255.0\nno shutdown');
  const h = net.devices.get('Server1').host;
  h.ip = parseIPv4('10.0.2.10'); h.prefix = 24; h.gateway = parseIPv4('10.0.2.1');
  net.changed();
  return { net, srv: net.devices.get('Server1') };
}

test('NTP: syncs to a server through the network, not when an ACL drops UDP 123', () => {
  const { net, srv } = lab();
  srv.host.services.ntp = { enabled: true };
  net.changed();
  assert.match(runCommands(net, 'R1', ['show clock']), /R1#show clock\n\*\d\d:/);
  cfg(net, 'R1', 'ntp server 10.0.2.10');
  assert.match(runCommands(net, 'R1', ['show ntp status']), /Clock is synchronized, stratum 2, reference is 10\.0\.2\.10/);
  assert.match(runCommands(net, 'R1', ['show ntp associations']), /\*~10\.0\.2\.10\s+\.LOCL\.\s+1/);
  assert.match(runCommands(net, 'R1', ['show clock']), /show clock\n\d\d:\d\d:\d\d\.\d{3} UTC /);

  cfg(net, 'R2', 'access-list 101 deny udp any any eq ntp\naccess-list 101 permit ip any any\ninterface g0/1\nip access-group 101 out');
  assert.match(runCommands(net, 'R1', ['show ntp status']), /Clock is unsynchronized, stratum 16/);
  assert.match(runCommands(net, 'R1', ['show ntp associations']), / ~10\.0\.2\.10\s+\.INIT\.\s+16/);
  assert.match(runCommands(net, 'R1', ['show clock']), /show clock\n\*/);
  cfg(net, 'R2', 'interface g0/1\nno ip access-group 101 out');

  // authentication: keys must match on both ends
  cfg(net, 'R1', 'ntp authenticate\nntp authentication-key 1 md5 TimeKey\nntp trusted-key 1\nno ntp server 10.0.2.10\nntp server 10.0.2.10 key 1');
  assert.match(runCommands(net, 'R1', ['show ntp status']), /unsynchronized/);
  srv.host.services.ntp = { enabled: true, keyId: 1, key: 'TimeKey' };
  net.changed();
  assert.match(runCommands(net, 'R1', ['show ntp status']), /synchronized, stratum 2/);

  // a router as NTP master, R1 one stratum below it
  cfg(net, 'R2', 'ntp master 3\nntp authentication-key 1 md5 TimeKey');
  cfg(net, 'R1', 'no ntp server 10.0.2.10\nntp server 10.0.12.2 key 1');
  assert.match(runCommands(net, 'R2', ['show ntp status']), /synchronized, stratum 3, reference is 127\.127\.1\.1/);
  assert.match(runCommands(net, 'R1', ['show ntp status']), /synchronized, stratum 4, reference is 10\.0\.12\.2/);
  cfg(net, 'R2', 'ntp authentication-key 1 md5 Other');
  assert.match(runCommands(net, 'R1', ['show ntp status']), /unsynchronized/);
});

test('syslog: messages reach the server and the trap level filters them', () => {
  const { net, srv } = lab();
  srv.host.services.syslog = { enabled: true };
  net.changed();
  cfg(net, 'R1', 'service timestamps log datetime msec\nlogging host 10.0.2.10');
  const box = () => srv.rt.syslog || [];
  assert.equal(box().length, 1);
  assert.match(box()[0].msg, /^\*\w{3} [ \d]\d \d\d:\d\d:\d\d\.\d{3}: %SYS-6-LOGGINGHOST_STARTSTOP: Logging to host 10\.0\.2\.10/);
  assert.equal(box()[0].from, '10.0.12.1');

  cfg(net, 'R1', 'logging trap warnings');
  cfg(net, 'R1', 'interface g0/2\nno shutdown'); // unconnected: LINK-3 down
  cfg(net, 'R1', 'interface g0/2\nshutdown'); // LINK-5 admin down
  const msgs = box().map((e) => e.msg);
  assert.ok(msgs.some((m) => /%LINK-3-UPDOWN: Interface GigabitEthernet0\/2, changed state to down/.test(m)));
  assert.ok(!msgs.some((m) => /%LINK-5-CHANGED/.test(m)));

  cfg(net, 'R1', 'logging trap debugging\ninterface g0/2\nno shutdown');
  assert.ok(box().some((e) => /%LINK-3-UPDOWN/.test(e.msg)));
  cfg(net, 'R1', 'interface g0/2\nshutdown');
  assert.ok(box().some((e) => /%LINK-5-CHANGED: Interface GigabitEthernet0\/2, changed state to administratively down/.test(e.msg)));

  // service off: nothing stored; show logging lists host and buffer
  const before = box().length;
  srv.host.services.syslog.enabled = false;
  cfg(net, 'R1', 'interface g0/2\nno shutdown');
  assert.equal(box().length, before);
  const out = runCommands(net, 'R1', ['show logging']);
  assert.match(out, /Trap logging: level debugging/);
  assert.match(out, /Logging to 10\.0\.2\.10\s+\(udp port 514\)/);
  assert.match(out, /%LINK-3-UPDOWN/);
});

function radiusLab() {
  const { net, srv } = lab();
  srv.host.services.aaa = { enabled: true, clients: [{ name: 'R1', ip: '10.0.12.1', key: 'RadKey', proto: 'radius' }], users: [{ username: 'radmin', password: 'rpass', privilege: 15 }] };
  net.changed();
  cfg(net, 'R1', `username local1 privilege 15 secret lpass
    aaa new-model
    radius server RAD
     address ipv4 10.0.2.10 auth-port 1812 acct-port 1813
     key RadKey
    aaa authentication login default group radius local`);
  return { net, srv };
}

function login(net, dev, user, pass) {
  const t = openTerminal(net, dev);
  const banner = t.start();
  assert.match(banner, /User Access Verification/);
  assert.equal(t.prompt(), 'Username: ');
  t.input(user);
  assert.equal(t.prompt(), 'Password: ');
  const out = t.input(pass);
  return { t, out };
}

test('AAA: RADIUS login, wrong key and dead server fall back to local', () => {
  const { net, srv } = radiusLab();
  let r = login(net, 'R1', 'radmin', 'rpass');
  assert.equal(r.t.prompt(), 'R1#');
  assert.match(r.t.input('show privilege'), /Current privilege level is 15/);
  // server answers: a user it does not know is rejected, no fallback
  r = login(net, 'R1', 'local1', 'lpass');
  assert.match(r.out, /% Authentication failed/);
  assert.equal(r.t.prompt(), 'Username: ');
  assert.match(runCommands(net, 'R1', ['test aaa group radius radmin rpass legacy']), /successfully authenticated/);

  // wrong shared secret: server stays silent, local database is used
  srv.host.services.aaa.clients[0].key = 'Wrong';
  net.changed();
  r = login(net, 'R1', 'radmin', 'rpass');
  assert.match(r.out, /% Authentication failed/);
  r = login(net, 'R1', 'local1', 'lpass');
  assert.equal(r.t.prompt(), 'R1#');

  // server unreachable: local again
  srv.host.services.aaa.clients[0].key = 'RadKey';
  cfg(net, 'R2', 'interface g0/1\nshutdown');
  r = login(net, 'R1', 'local1', 'lpass');
  assert.equal(r.t.prompt(), 'R1#');
  cfg(net, 'R2', 'interface g0/1\nno shutdown');

  // telnet from R2 uses the same list on the vty lines
  const out = runCommands(net, 'R2', ['telnet 10.0.12.1', 'radmin', 'rpass', 'show privilege', 'show users']);
  assert.match(out, /Current privilege level is 15/);
  assert.match(out, /\*\s+2 vty 0\s+radmin\s+idle\s+00:00:00 10\.0\.12\.2/);
  assert.match(runCommands(net, 'R1', ['show aaa servers']), /RADIUS: id 1, priority 1, host 10\.0\.2\.10, auth-port 1812/);

  // named method list on the console only; without aaa new-model the old line login is back
  cfg(net, 'R1', 'aaa authentication login CON local\nline console 0\nlogin authentication CON');
  r = login(net, 'R1', 'radmin', 'rpass');
  assert.match(r.out, /% Authentication failed/);
  cfg(net, 'R1', 'no aaa new-model');
  assert.equal(openTerminal(net, 'R1').start(), '');
});

test('AAA: TACACS+ server and ssh login', () => {
  const { net, srv } = lab();
  srv.host.services.aaa = { enabled: true, clients: [{ ip: '10.0.12.1', key: 'TacKey', proto: 'tacacs' }], users: [{ username: 'tuser', password: 'tpass' }] };
  net.changed();
  cfg(net, 'R1', `ip domain-name lab.local
    crypto key generate rsa modulus 1024
    aaa new-model
    tacacs-server host 10.0.2.10 key TacKey
    aaa authentication login default group tacacs+ local
    line vty 0 4
    transport input ssh`);
  const out = runCommands(net, 'R2', ['ssh -l tuser 10.0.12.1', 'tpass', 'show privilege']);
  assert.match(out, /Current privilege level is 1/);
  assert.match(out, /R1>/);
});

test('LLDP neighbours (off by default, per-interface transmit)', () => {
  const { net } = lab();
  assert.match(runCommands(net, 'R1', ['show lldp neighbors']), /% LLDP is not enabled/);
  cfg(net, 'R1', 'lldp run');
  cfg(net, 'R2', 'lldp run\ninterface g0/0\ndescription to-R1');
  const out = runCommands(net, 'R1', ['show lldp neighbors']);
  assert.match(out, /R2\s+Gi0\/0\s+120\s+R\s+Gi0\/0/);
  assert.match(out, /Total entries displayed: 1/);
  const det = runCommands(net, 'R1', ['show lldp neighbors detail']);
  assert.match(det, /System Name: R2/);
  assert.match(det, /Port Description: to-R1/);
  assert.match(det, /IP: 10\.0\.12\.2/);
  cfg(net, 'R2', 'interface g0/0\nno lldp transmit');
  assert.match(runCommands(net, 'R1', ['show lldp neighbors']), /Total entries displayed: 0/);
  assert.match(runningConfig(net, net.devices.get('R2')), /interface GigabitEthernet0\/0\n description to-R1\n ip address .*\n no lldp transmit/);
});

test('extended ping dialog', () => {
  const { net } = lab();
  const out = runCommands(net, 'R1', ['ping', '', '10.0.2.1', '3', '200', '1', 'y', '10.0.12.1', '', 'y', '', '', '', '']);
  assert.match(out, /Protocol \[ip\]: /);
  assert.match(out, /Target IP address: 10\.0\.2\.1/);
  assert.match(out, /Sending 3, 200-byte ICMP Echos to 10\.0\.2\.1, timeout is 1 seconds:/);
  assert.match(out, /Packet sent with a source address of 10\.0\.12\.1/);
  assert.match(out, /Packet sent with the DF bit set/);
  assert.match(out, /Success rate is \d+ percent \(\d\/3\)/);
  assert.match(out, /!!/);
  assert.match(runCommands(net, 'R1', ['ping', 'ipx']), /Unknown protocol/);
  assert.match(runCommands(net, 'R1', ['ping', '', '10.0.2.1', '', '', '', 'y', '1.2.3.4']), /Invalid source address/);
  assert.match(runCommands(net, 'R1', ['disable', 'ping']), /% Incomplete command/);
});

test('QoS, SNMP, logging, AAA, NTP and line settings survive save and load', () => {
  const { net } = radiusLab();
  cfg(net, 'R1', `class-map match-any VOICE
     match dscp ef
     match access-group 101
    class-map WEB
     match protocol http
    policy-map EDGE
     class VOICE
      priority 512
      set dscp ef
     class WEB
      bandwidth percent 20
      police 64000 conform-action transmit exceed-action drop
     class class-default
      fair-queue
    interface g0/0
     service-policy output EDGE
     no ip proxy-arp
    snmp-server community public RO
    snmp-server community private RW 10
    snmp-server location Seoul
    snmp-server contact noc@lab
    snmp-server host 10.0.2.10 version 2c public
    logging host 10.0.2.10
    logging trap notifications
    logging buffered 16384 informational
    no logging console
    service timestamps log datetime msec
    clock timezone KST 9
    ntp authentication-key 1 md5 TimeKey
    ntp authenticate
    ntp trusted-key 1
    ntp server 10.0.2.10 key 1 prefer
    tacacs server TAC
     address ipv4 10.0.2.10
     key TacKey
    aaa authorization exec default group radius local
    enable secret level 5 Lvl5
    privilege exec level 5 show running-config
    lldp run
    line vty 0 4
     login authentication default
     privilege level 15`);
  const r1 = net.devices.get('R1');
  const run = runningConfig(net, r1);
  for (const re of [/^class-map match-any VOICE\n match dscp ef\n match access-group 101$/m, /^policy-map EDGE\n class VOICE\n  priority 512\n  set dscp ef\n class WEB\n  bandwidth percent 20\n  police 64000 conform-action transmit exceed-action drop\n class class-default\n  fair-queue$/m,
    / service-policy output EDGE/, /^service timestamps log datetime msec$/m, /^snmp-server community private RW 10$/m, /^logging trap notifications$/m, /^ntp server 10\.0\.2\.10 key 1 prefer$/m,
    /^radius server RAD\n address ipv4 10\.0\.2\.10 auth-port 1812 acct-port 1813\n key RadKey$/m, /^aaa authentication login default group radius local$/m, /^lldp run$/m, / privilege level 15\n login authentication default/]) assert.match(run, re);
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(net2, net2.devices.get('R1')), run);
  // the reloaded router still talks to the server
  assert.equal(net2.devices.get('Server1').host.services.aaa.users[0].username, 'radmin');

  assert.match(runCommands(net, 'R1', ['show class-map VOICE']), /Class Map match-any VOICE \(id 1\)\n   Match dscp ef \(46\)\n   Match access-group 101/);
  assert.match(runCommands(net, 'R1', ['show policy-map EDGE']), /Policy Map EDGE\n    Class VOICE\n      priority 512 \(kbps\)/);
  assert.match(runCommands(net, 'R1', ['show policy-map interface g0/0']), /Service-policy output: EDGE[\s\S]*Class-map: VOICE \(match-any\)[\s\S]*Class-map: class-default \(match-any\)/);
  assert.match(runCommands(net, 'R1', ['conf t', 'policy-map EDGE', 'class VOICE', 'bandwidth 100']), /Remove "priority"/);
  assert.match(runCommands(net, 'R1', ['conf t', 'interface g0/1', 'service-policy input NOPE']), /policy-map NOPE is not configured/);
  assert.match(runCommands(net, 'R1', ['conf t', 'policy-map EDGE', 'class GHOST']), /class-map GHOST is not configured/);
  const prompts = runCommands(net, 'R1', ['conf t', 'policy-map EDGE', 'class WEB', 'exit', 'exit', 'end']);
  assert.match(prompts, /R1\(config-pmap-c\)#exit\nR1\(config-pmap\)#exit\nR1\(config\)#end/);
});

test('SNMP show commands', () => {
  const { net } = lab();
  assert.match(runCommands(net, 'R1', ['show snmp']), /%SNMP agent not enabled/);
  cfg(net, 'R1', 'snmp-server community public ro\nsnmp-server community secret rw 10\nsnmp-server location Seoul\nsnmp-server contact admin\nsnmp-server host 10.0.2.10 version 2c public');
  const c = runCommands(net, 'R1', ['show snmp community']);
  assert.match(c, /Community name: public[\s\S]*access: read-only/);
  assert.match(c, /Community name: secret[\s\S]*access-list: 10\taccess: read-write/);
  const s = runCommands(net, 'R1', ['show snmp']);
  assert.match(s, /Contact: admin\nLocation: Seoul/);
  assert.match(s, /Logging to 10\.0\.2\.10\.162/);
  assert.match(runCommands(net, 'R1', ['show snmp host']), /Notification host: 10\.0\.2\.10[\s\S]*security model: v2c/);
  cfg(net, 'R1', 'no snmp-server');
  assert.match(runCommands(net, 'R1', ['show snmp']), /not enabled/);
});

test('SPAN sessions are validated and shown', () => {
  const net = createNetwork();
  net.addDevice('switch', 'SW1');
  cfg(net, 'SW1', 'monitor session 1 source interface fa0/1\nmonitor session 1 source interface fa0/2 rx\nmonitor session 1 destination interface fa0/24');
  const out = runCommands(net, 'SW1', ['show monitor session 1']);
  assert.match(out, /Session 1\n---------\nType\s+: Local Session/);
  assert.match(out, /RX Only\s+: Fa0\/2/);
  assert.match(out, /Both\s+: Fa0\/1/);
  assert.match(out, /Destination Ports\s+: Fa0\/24/);
  assert.match(runCommands(net, 'SW1', ['conf t', 'monitor session 2 source interface fa0/24']), /destination of session 1/);
  assert.match(runCommands(net, 'SW1', ['conf t', 'monitor session 1 destination interface fa0/1']), /source of session 1/);
  assert.match(runningConfig(net, net.devices.get('SW1')), /monitor session 1 source interface Fa0\/1\nmonitor session 1 source interface Fa0\/2 rx\nmonitor session 1 destination interface Fa0\/24/);
  const r = createNetwork(); r.addDevice('router', 'R1');
  assert.match(runCommands(r, 'R1', ['conf t', 'monitor session 1 source interface g0/0']), /Invalid input/);
});

test('CLI extras: show ip interface, interfaces description, privilege levels', () => {
  const { net } = lab();
  cfg(net, 'R2', 'access-list 10 permit any\ninterface g0/1\ndescription LAN\nip helper-address 10.0.2.10\nip access-group 10 in\nno ip proxy-arp');
  const out = runCommands(net, 'R2', ['show ip interface g0/1']);
  assert.match(out, /GigabitEthernet0\/1 is up, line protocol is up\n  Internet address is 10\.0\.2\.1\/24/);
  assert.match(out, /Helper address is 10\.0\.2\.10/);
  assert.match(out, /Inbound  access list is 10/);
  assert.match(out, /Outgoing access list is not set/);
  assert.match(out, /Proxy ARP is disabled/);
  assert.match(runCommands(net, 'R2', ['show ip interface brief']), /GigabitEthernet0\/1\s+10\.0\.2\.1\s+YES manual up\s+up/);
  assert.match(runCommands(net, 'R2', ['show interfaces description']), /Gi0\/1\s+up\s+up\s+LAN/);
  assert.match(runCommands(net, 'R2', ['show interfaces description']), /Gi0\/2\s+admin down\s+down/);

  cfg(net, 'R2', 'enable secret Top\nenable secret level 5 Mid');
  const t = openTerminal(net, 'R2');
  t.start();
  assert.match(t.input('show privilege'), /level is 1$/);
  t.input('enable 5'); t.input('Mid');
  assert.match(t.input('show privilege'), /level is 5$/);
  t.input('enable'); assert.equal(t.prompt(), 'Password: '); t.input('Top');
  assert.match(t.input('show privilege'), /level is 15$/);
  assert.match(t.input('show sessions'), /No connections open/);
  assert.match(t.input('show users'), /\*  0 con 0/);
  // line privilege level takes the console straight to level 15
  cfg(net, 'R2', 'line console 0\nprivilege level 15');
  const t2 = openTerminal(net, 'R2');
  t2.start();
  assert.equal(t2.prompt(), 'R2#');
});

test('clock set, timezone and timestamps', () => {
  const { net } = lab();
  runCommands(net, 'R1', ['clock set 10:20:30 5 Dec 2026']);
  assert.match(runCommands(net, 'R1', ['show clock']), /show clock\n10:20:3\d\.\d{3} UTC Sat Dec 5 2026/);
  cfg(net, 'R1', 'clock timezone KST 9');
  assert.match(runCommands(net, 'R1', ['show clock']), /19:20:3\d\.\d{3} KST Sat Dec 5 2026/);
  // R2 follows R1 over NTP
  cfg(net, 'R1', 'ntp master');
  cfg(net, 'R2', 'ntp server 10.0.12.1');
  assert.match(runCommands(net, 'R2', ['show clock']), /show clock\n10:20:3\d\.\d{3} UTC Sat Dec 5 2026/);
  assert.match(runCommands(net, 'R2', ['show clock detail']), /Time source is NTP/);
});

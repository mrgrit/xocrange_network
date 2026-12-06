// [zpf2] Zone-Based Policy Firewall, second part: parameter-map type inspect (timeouts, sessions maximum,
// max-incomplete, audit-trail, alert, global map, log dropped-packets), session ageing on the network clock
// (net.advanceTime), half-open sessions, HTTP application inspection (parameter-map type regex,
// class-map/policy-map type inspect http, service-policy http, reset/log) and IPv6 through the firewall
// (ICMPv6, TCP, IPv6 ACL in a class-map, self zone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, tcpConnect, parseIPv4, parseIPv6 } from '../src/index.js';
import { runningConfig } from '../src/ios/runconfig.js';
import { dnsResolve, sendPacket } from '../src/engine/forward.js';
import { tcpConnect6 } from '../src/engine/forward6.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const sh = (net, d, c) => runCommands(net, d, [c]);
const host = (net, id, ip, gw, dns) => {
  Object.assign(net.devices.get(id).host, { ip: parseIPv4(ip.split('/')[0]), prefix: Number(ip.split('/')[1] || 24), gateway: parseIPv4(gw), dns: dns ? parseIPv4(dns) : null });
  net.changed();
};
const host6 = (net, id, ip, gw) => {
  Object.assign(net.devices.get(id).host, { ipv6Mode: 'static', ipv6: parseIPv6(ip), ipv6Len: 64, ipv6Gateway: parseIPv6(gw) });
  net.changed();
};
const ok = (net, from, to, n = 3) => pingIp(net, from, to, n).includes('!');
const tcp = (net, from, to, port) => tcpConnect(net, net.devices.get(from), parseIPv4(to), port).ok;
const tcp6 = (net, from, to, port) => tcpConnect6(net, net.devices.get(from), parseIPv6(to), port).ok;
const logs = (net, id) => net.devices.get(id).rt.logs.map((e) => e.msg);
const sessions = (net) => net.devices.get('R1').rt.zpf?.sessions || [];

// PC (INSIDE 10.20.10.10, 2001:db8:10::10) -- R1 Gi0/0
// SRV (DMZ 10.20.100.10, static NAT 192.0.2.10) -- R1 Gi0/2
// R1 Gi0/1 (OUTSIDE 203.0.113.2/30, 2001:db8:f::2) -- ISP1 -- INET 203.0.113.200/26, 2001:db8:200::200
function topo() {
  const net = createNetwork();
  net.addDevice('router', 'R1', { ports: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2'] });
  net.addDevice('router', 'ISP1');
  net.addDevice('pc', 'PC');
  for (const n of ['SRV', 'INET']) net.addDevice('server', n);
  net.connect('PC', 'FastEthernet0', 'R1', 'GigabitEthernet0/0');
  net.connect('R1', 'GigabitEthernet0/1', 'ISP1', 'GigabitEthernet0/0');
  net.connect('R1', 'GigabitEthernet0/2', 'SRV', 'FastEthernet0');
  net.connect('ISP1', 'GigabitEthernet0/1', 'INET', 'FastEthernet0');
  cfg(net, 'ISP1', `ipv6 unicast-routing
    int g0/0
    ip address 203.0.113.1 255.255.255.252
    ipv6 address 2001:db8:f::1/64
    no shut
    int g0/1
    ip address 203.0.113.193 255.255.255.192
    ipv6 address 2001:db8:200::1/64
    no shut
    ip route 192.0.2.0 255.255.255.0 203.0.113.2
    ip route 10.20.0.0 255.255.0.0 203.0.113.2
    ipv6 route 2001:db8:10::/64 2001:db8:f::2`);
  cfg(net, 'R1', `ipv6 unicast-routing
    int g0/0
    ip address 10.20.10.1 255.255.255.0
    ipv6 address 2001:db8:10::1/64
    ip nat inside
    no shut
    int g0/2
    ip address 10.20.100.1 255.255.255.0
    ip nat inside
    no shut
    int g0/1
    ip address 203.0.113.2 255.255.255.252
    ipv6 address 2001:db8:f::2/64
    ip nat outside
    no shut
    ip route 0.0.0.0 0.0.0.0 203.0.113.1
    ipv6 route ::/0 2001:db8:f::1
    access-list 1 permit 10.20.10.0 0.0.0.255
    ip nat inside source list 1 interface GigabitEthernet0/1 overload
    ip nat inside source static 10.20.100.10 192.0.2.10
    line vty 0 4
    password x
    login`);
  host(net, 'PC', '10.20.10.10/24', '10.20.10.1', '203.0.113.200');
  host(net, 'SRV', '10.20.100.10/24', '10.20.100.1');
  host(net, 'INET', '203.0.113.200/26', '203.0.113.193');
  host6(net, 'PC', '2001:db8:10::10', '2001:db8:10::1');
  host6(net, 'INET', '2001:db8:200::200', '2001:db8:200::1');
  net.devices.get('SRV').host.services.http = { enabled: true };
  const i = net.devices.get('INET').host.services;
  i.http = { enabled: true };
  i.ftp = { enabled: true };
  i.dns = { enabled: true, records: [{ name: 'www.partner.example', type: 'A', addr: parseIPv4('203.0.113.200') }] };
  net.changed();
  // neighbor caches warm (first IPv6 probe of a router waits for ND)
  pingIp(net, 'PC', '2001:db8:200::200', 2);
  return net;
}

const ZONES = `zone security INSIDE
  zone security OUTSIDE
  zone security DMZ
  interface g0/0
  zone-member security INSIDE
  interface g0/1
  zone-member security OUTSIDE
  interface g0/2
  zone-member security DMZ`;

const policy = (inspect = 'inspect') => `class-map type inspect match-any IN-OUT-CM
  match protocol http
  match protocol dns
  match protocol icmp
  class-map type inspect match-all OUT-DMZ-CM
  match protocol http
  policy-map type inspect IN-OUT-PM
  class type inspect IN-OUT-CM
  ${inspect}
  class class-default
  drop
  policy-map type inspect OUT-DMZ-PM
  class type inspect OUT-DMZ-CM
  ${inspect}
  zone-pair security IN-OUT source INSIDE destination OUTSIDE
  service-policy type inspect IN-OUT-PM
  zone-pair security OUT-DMZ source OUTSIDE destination DMZ
  service-policy type inspect OUT-DMZ-PM`;

test('zpf2: parameter-map type inspect configuration, show and running-config', () => {
  const net = topo();
  assert.match(cfg(net, 'R1', `${ZONES}\n${policy('inspect NOPE')}`), /% Parameter-map NOPE not configured/);
  cfg(net, 'R1', `parameter-map type inspect INSP
    audit-trail on
    tcp idle-time 1800
    udp idle-time 20
    icmp idle-time 5
    dns-timeout 3
    tcp synwait-time 15
    max-incomplete low 200
    max-incomplete high 300
    sessions maximum 100
    alert off
    parameter-map type inspect global
    log dropped-packets enable
    udp idle-time 40
    ${policy('inspect INSP')}`);
  const prompts = runCommands(net, 'R1', ['conf t', 'parameter-map type inspect X', 'parameter-map type regex R', 'end']);
  assert.match(prompts, /R1\(config-profile\)#parameter-map type regex R\nR1\(config-profile\)#end/);
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.match(rc, /parameter-map type inspect global\n udp idle-time 40\n log dropped-packets enable\n!/);
  assert.match(rc, /parameter-map type inspect INSP\n audit-trail on\n alert off\n max-incomplete low 200\n max-incomplete high 300\n udp idle-time 20\n icmp idle-time 5\n dns-timeout 3\n tcp idle-time 1800\n tcp synwait-time 15\n sessions maximum 100\n!/);
  assert.match(rc, /policy-map type inspect IN-OUT-PM\n class type inspect IN-OUT-CM\n  inspect INSP\n/);
  assert.ok(rc.indexOf('parameter-map type inspect INSP') < rc.indexOf('policy-map type inspect IN-OUT-PM'), 'parameter-maps before the policy-maps that use them');
  const show = sh(net, 'R1', 'show parameter-map type inspect INSP');
  assert.match(show, /parameter-map type inspect INSP\n audit-trail on\n alert off\n max-incomplete low 200\n max-incomplete high 300\n one-minute low 2147483647\n one-minute high 2147483647\n udp idle-time 20\n icmp idle-time 5\n dns-timeout 3\n tcp idle-time 1800\n tcp finwait-time 1\n tcp synwait-time 15\n sessions maximum 100/);
  assert.match(sh(net, 'R1', 'show parameter-map type inspect default'), /parameter-map type inspect default values\n audit-trail off\n alert on\n(?:.*\n)* udp idle-time 30\n icmp idle-time 10\n dns-timeout 5\n tcp idle-time 3600\n/);
  assert.match(sh(net, 'R1', 'show parameter-map type inspect global'), /udp idle-time 40\n(?:.*\n)* log dropped-packets enable/);
  assert.match(sh(net, 'R1', 'show policy-map type inspect IN-OUT-PM'), /Class IN-OUT-CM\n      Inspect INSP/);
  assert.match(cfg(net, 'R1', 'no parameter-map type inspect INSP'), /being used by policy-map IN-OUT-PM/);
  assert.match(cfg(net, 'R1', 'parameter-map type inspect INSP\nlog dropped-packets enable'), /Invalid input/, 'log dropped-packets lives in the global map');
  assert.match(cfg(net, 'R1', 'parameter-map type inspect INSP\ntcp idle-time 0'), /Invalid input/);
  // round trip through save/load
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(net2, net2.devices.get('R1')), rc);
  // "no" removes one setting
  cfg(net, 'R1', 'parameter-map type inspect INSP\nno tcp idle-time\nno audit-trail');
  assert.doesNotMatch(runningConfig(net, net.devices.get('R1')), / tcp idle-time 1800| audit-trail on/);
});

test('zpf2: sessions age out after the idle timeout (default ICMP 10 s, UDP DNS 5 s, TCP 3600 s)', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${policy()}`);
  assert.ok(ok(net, 'PC', '203.0.113.200', 1));
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  assert.equal(dnsResolve(net, net.devices.get('PC'), 'www.partner.example').ip, parseIPv4('203.0.113.200'));
  const byApp = () => sessions(net).map((s) => s.app).sort();
  assert.deepEqual(byApp(), ['dns', 'http', 'icmp']);
  net.advanceTime(4);
  let out = sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions');
  assert.match(out, /Session [0-9A-F]+ \(10\.20\.10\.10:\d+\)=>\(203\.0\.113\.200:80\) http:tcp SIS_OPEN\n {10}Created 00:00:04, Last heard 00:00:04\n {10}Bytes sent \(initiator:responder\) \[0:0\]/);
  assert.deepEqual(byApp(), ['dns', 'http', 'icmp']);
  net.advanceTime(2); // 6 s: the DNS session (dns-timeout 5) is gone
  sh(net, 'R1', 'show policy-map type inspect zone-pair sessions');
  assert.deepEqual(byApp(), ['http', 'icmp']);
  net.advanceTime(5); // 11 s: ICMP (10 s) gone
  out = sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions');
  assert.doesNotMatch(out, /icmp SIS_OPEN/);
  assert.match(out, /Number of Established Sessions = 1\n/);
  net.advanceTime(3600);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions'), /Number of Established Sessions = 0/);
  // the session's last-heard time moves with traffic; a late reply after expiry is dropped
  assert.ok(tcp(net, 'INET', '192.0.2.10', 80));
  const s = sessions(net).find((x) => x.zp === 'OUT-DMZ');
  const reply = () => sendPacket(net, net.devices.get('SRV'), { src: parseIPv4('10.20.100.10'), dst: parseIPv4('203.0.113.200'), proto: 'tcp', sport: 80, dport: s.sport, ttl: 128, ack: true, id: 0 }, { ignoreArpMiss: true });
  net.advanceTime(3000);
  assert.ok(reply().delivered, 'reply within the idle time passes and refreshes the session');
  net.advanceTime(3000);
  assert.ok(reply().delivered, '6000 s after creation but only 3000 s idle');
  net.advanceTime(3601);
  const late = reply();
  assert.equal(late.fail, 'zpf', 'idle past tcp idle-time: the session is gone, the reply is a new DMZ -> OUTSIDE flow');
});

test('zpf2: named parameter-map timeouts, half-open sessions and tcp synwait-time', () => {
  const net = topo();
  cfg(net, 'R1', `parameter-map type inspect SHORT
    icmp idle-time 2
    tcp idle-time 60
    ${ZONES}\n${policy('inspect SHORT')}`);
  assert.ok(ok(net, 'PC', '203.0.113.200', 1));
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  // a SYN to an address nobody answers stays half-open (SIS_OPENING)
  assert.ok(!tcp(net, 'PC', '203.0.113.250', 80));
  let out = sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions');
  assert.match(out, /Number of Half-open Sessions = 1\n {8}Half-open Sessions\n {9}Session [0-9A-F]+ \(10\.20\.10\.10:\d+\)=>\(203\.0\.113\.250:80\) http:tcp SIS_OPENING/);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /Current session counts \(estab\/half-open\/terminating\) \[2:1:0\]/);
  net.advanceTime(3);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /\[1:1:0\]/, 'ICMP gone after icmp idle-time 2');
  net.advanceTime(28); // 31 s: half-open TCP passes tcp synwait-time 30 (default kept)
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /\[1:0:0\]/);
  net.advanceTime(30); // 61 s: tcp idle-time 60
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /\[0:0:0\]/);
});

test('zpf2: audit-trail logs session start and stop', () => {
  const net = topo();
  cfg(net, 'R1', `parameter-map type inspect AUDIT
    audit-trail on
    ${ZONES}\n${policy('inspect AUDIT')}`);
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  assert.ok(logs(net, 'R1').some((m) => /^%FW-6-SESS_AUDIT_TRAIL_START: \(target:class\)-\(IN-OUT:IN-OUT-CM\):Start http session: initiator \(10\.20\.10\.10:\d+\) -- responder \(203\.0\.113\.200:80\)$/.test(m)));
  assert.ok(ok(net, 'PC', '203.0.113.200', 1));
  net.advanceTime(11);
  sh(net, 'R1', 'show policy-map type inspect zone-pair sessions');
  assert.ok(logs(net, 'R1').some((m) => /^%FW-6-SESS_AUDIT_TRAIL: \(target:class\)-\(IN-OUT:IN-OUT-CM\):Stop icmp session: initiator \(10\.20\.10\.10:0\) sent \d+ bytes -- responder \(203\.0\.113\.200:0\) sent \d+ bytes$/.test(m)), 'idle timeout ends the ICMP session');
  runCommands(net, 'R1', ['clear zone-pair inspect sessions']);
  assert.ok(logs(net, 'R1').some((m) => /Stop http session: initiator \(10\.20\.10\.10:\d+\) sent 0 bytes -- responder \(203\.0\.113\.200:80\) sent 0 bytes/.test(m)), 'clear ends the TCP session');
  // without audit-trail (default off) nothing is logged
  const before = logs(net, 'R1').length;
  cfg(net, 'R1', 'policy-map type inspect IN-OUT-PM\nclass type inspect IN-OUT-CM\ninspect');
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  assert.equal(logs(net, 'R1').slice(before).filter((m) => /SESS_AUDIT_TRAIL/.test(m)).length, 0);
});

test('zpf2: sessions maximum and max-incomplete with alert', () => {
  const net = topo();
  cfg(net, 'R1', `parameter-map type inspect LIMIT
    sessions maximum 2
    ${ZONES}\n${policy('inspect LIMIT')}`);
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 80), 'third session over sessions maximum 2');
  assert.ok(tcp(net, 'INET', '192.0.2.10', 80), 'the limit is per class on its zone-pair (OUT-DMZ class counts apart)');
  runCommands(net, 'R1', ['clear zone-pair IN-OUT inspect sessions']);
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
  // max-incomplete: the third half-open session makes the router aggressive, the oldest half-open goes
  cfg(net, 'R1', `parameter-map type inspect LIMIT
    no sessions maximum
    max-incomplete high 2
    max-incomplete low 1`);
  runCommands(net, 'R1', ['clear zone-pair inspect sessions']);
  const first = tcpConnect(net, net.devices.get('PC'), parseIPv4('203.0.113.250'), 80);
  assert.ok(!first.ok);
  tcp(net, 'PC', '203.0.113.251', 80);
  assert.equal(sessions(net).filter((s) => s.state === 'SIS_OPENING').length, 2);
  tcp(net, 'PC', '203.0.113.252', 80);
  const half = sessions(net).filter((s) => s.state === 'SIS_OPENING').map((s) => s.dst);
  assert.deepEqual(half, [parseIPv4('203.0.113.252')], 'deleted down to max-incomplete low 1 (the new one)');
  assert.ok(logs(net, 'R1').some((m) => /^%FW-4-ALERT_ON: getting aggressive, count \(3\/2\) current 1-min rate: \d+$/.test(m)));
  // alert off: same deletion, no message
  cfg(net, 'R1', 'parameter-map type inspect LIMIT\nalert off');
  const n = logs(net, 'R1').length;
  tcp(net, 'PC', '203.0.113.253', 80);
  tcp(net, 'PC', '203.0.113.254', 80);
  assert.equal(logs(net, 'R1').slice(n).filter((m) => /ALERT_ON/.test(m)).length, 0);
});

test('zpf2: global parameter-map applies to a bare inspect; log dropped-packets', () => {
  const net = topo();
  cfg(net, 'R1', `parameter-map type inspect global
    icmp idle-time 3
    log dropped-packets enable
    ${ZONES}\n${policy()}`);
  assert.ok(ok(net, 'PC', '203.0.113.200', 1));
  net.advanceTime(4);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /\[0:0:0\]/, 'global icmp idle-time 3');
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 21), 'class-default drop (without "log")');
  assert.ok(logs(net, 'R1').some((m) => /%FW-6-DROP_PKT: Dropping tcp session 10\.20\.10\.10:\d+ 203\.0\.113\.200:21 on zone-pair IN-OUT class class-default/.test(m)));
  cfg(net, 'R1', 'no parameter-map type inspect global');
  assert.doesNotMatch(runningConfig(net, net.devices.get('R1')), /parameter-map type inspect global/);
});

const HTTP_POLICY = `parameter-map type regex BAD-URI
  pattern ".*cmd\\.exe"
  pattern /admin
  class-map type inspect http match-any BAD-HTTP
  match request uri regex BAD-URI
  match request method put
  match request method delete
  policy-map type inspect http HTTP-PM
  class type inspect http BAD-HTTP
  reset
  log
  policy-map type inspect IN-OUT-PM
  class type inspect IN-OUT-CM
  inspect
  service-policy http HTTP-PM`;

test('zpf2: HTTP application inspection resets requests by URI regex and method', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${policy()}\n${HTTP_POLICY}`);
  const curl = (c) => runCommands(net, 'PC', [c]);
  assert.match(curl('curl http://203.0.113.200/index.html'), /HTTP\/1\.1 200 OK/);
  assert.match(curl('curl http://www.partner.example/'), /HTTP\/1\.1 200 OK/, 'DNS then HTTP');
  assert.match(curl('curl http://203.0.113.200/scripts/cmd.exe?/c+dir'), /curl: \(56\) Recv failure: Connection reset by peer/);
  assert.ok(logs(net, 'R1').some((m) => /^%APPFW-4-HTTP_URI_REGEX_MATCHED: URI regex \(\.\*cmd\\\.exe\) matched - resetting session 10\.20\.10\.10:\d+ 203\.0\.113\.200:80 on zone-pair IN-OUT class IN-OUT-CM appl-class BAD-HTTP$/.test(m)));
  assert.match(curl('curl http://203.0.113.200/admin/login'), /reset by peer/);
  assert.match(curl('curl -X PUT http://203.0.113.200/upload'), /reset by peer/);
  assert.ok(logs(net, 'R1').some((m) => /^%APPFW-4-HTTP_REQ_METHOD_RFC: Method type PUT detected - resetting session/.test(m)));
  assert.match(curl('curl -X POST http://203.0.113.200/form'), /200 OK/, 'POST is not in the class');
  // the reset session is removed from the table
  const live = sessions(net).filter((s) => s.app === 'http');
  assert.equal(live.length, 3, 'index.html, partner /, POST /form');
  // log only (no reset): allowed and logged
  cfg(net, 'R1', 'policy-map type inspect http HTTP-PM\nclass type inspect http BAD-HTTP\nno reset\nallow');
  assert.match(curl('curl http://203.0.113.200/admin'), /200 OK/);
  assert.ok(logs(net, 'R1').some((m) => /URI regex \(\/admin\) matched - allowing session/.test(m)));
  // the same HTTP policy does not touch a class that does not carry it (OUTSIDE -> DMZ)
  assert.match(runCommands(net, 'INET', ['curl http://192.0.2.10/admin']), /200 OK/);
});

test('zpf2: HTTP inspection show, running-config, checks and save/load', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${policy()}\n${HTTP_POLICY}`);
  assert.match(sh(net, 'R1', 'show class-map type inspect http'), /Class Map type inspect http match-any BAD-HTTP \(id \d+\)\n   Match request uri regex BAD-URI\n   Match request method put\n   Match request method delete/);
  assert.match(sh(net, 'R1', 'show class-map type inspect'), /Class Map type inspect match-any IN-OUT-CM[\s\S]*Class Map type inspect http match-any BAD-HTTP/);
  assert.match(sh(net, 'R1', 'show policy-map type inspect http HTTP-PM'), /Policy Map type inspect http HTTP-PM\n    Class BAD-HTTP\n      Reset\n      Log\n    Class class-default\n      Allow/);
  assert.match(sh(net, 'R1', 'show policy-map type inspect IN-OUT-PM'), /Class IN-OUT-CM\n      Inspect\n      Service-policy inspect http HTTP-PM/);
  assert.match(sh(net, 'R1', 'show parameter-map type regex'), /parameter-map type regex BAD-URI\n pattern \.\*cmd\\\.exe\n pattern \/admin/);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT'), /Service-policy inspect http : HTTP-PM/);
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.match(rc, /parameter-map type regex BAD-URI\n pattern \.\*cmd\\\.exe\n pattern \/admin\n!/);
  assert.match(rc, /class-map type inspect http match-any BAD-HTTP\n match request uri regex BAD-URI\n match request method put\n match request method delete\n!/);
  assert.match(rc, /policy-map type inspect http HTTP-PM\n class type inspect http BAD-HTTP\n  reset\n  log\n!/);
  assert.match(rc, /policy-map type inspect IN-OUT-PM\n class type inspect IN-OUT-CM\n  inspect\n  service-policy http HTTP-PM\n class class-default\n  drop\n!/);
  assert.ok(rc.indexOf('parameter-map type regex') < rc.indexOf('class-map type inspect http'));
  assert.ok(rc.indexOf('policy-map type inspect http') < rc.indexOf('policy-map type inspect IN-OUT-PM'));
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(net2, net2.devices.get('R1')), rc);
  assert.match(runCommands(net2, 'PC', ['curl http://203.0.113.200/cmd.exe']), /reset by peer/);
  // checks
  assert.match(cfg(net, 'R1', 'class-map type inspect http X\nmatch request uri regex NOPE'), /% Parameter-map NOPE not configured/);
  assert.match(cfg(net, 'R1', 'class-map type inspect http X\nmatch request method fetch'), /Invalid input/);
  assert.match(cfg(net, 'R1', 'policy-map type inspect OUT-DMZ-PM\nclass class-default\nservice-policy http HTTP-PM'), /needs the inspect action/);
  assert.match(cfg(net, 'R1', 'policy-map type inspect IN-OUT-PM\nclass type inspect IN-OUT-CM\nservice-policy http NOPE'), /% Policy map NOPE not configured/);
  assert.match(cfg(net, 'R1', 'no policy-map type inspect http HTTP-PM'), /being used by policy-map IN-OUT-PM/);
  assert.match(cfg(net, 'R1', 'no class-map type inspect http BAD-HTTP'), /being used by policy-map HTTP-PM/);
  assert.match(cfg(net, 'R1', 'no parameter-map type regex BAD-URI'), /being used by class-map BAD-HTTP/);
  // a class-map type inspect named "http" (L4) is still possible
  assert.doesNotMatch(cfg(net, 'R1', 'class-map type inspect http\nmatch protocol http'), /Invalid|Incomplete/);
  assert.match(sh(net, 'R1', 'show class-map type inspect'), /Class Map type inspect match-all http \(id \d+\)\n   Match protocol http/);
});

test('zpf2: IPv6 traffic goes through the zone-based firewall', () => {
  const net = topo();
  // baseline: no zones
  assert.ok(ok(net, 'PC', '2001:db8:200::200'));
  assert.ok(ok(net, 'INET', '2001:db8:10::10'));
  assert.ok(tcp6(net, 'INET', '2001:db8:10::1', 23), 'telnet over IPv6 to the router');
  cfg(net, 'R1', ZONES);
  assert.ok(!ok(net, 'PC', '2001:db8:200::200'), 'INSIDE -> OUTSIDE without a zone-pair drops IPv6 too');
  assert.ok(ok(net, 'PC', '2001:db8:10::1'), 'self zone reachable');
  cfg(net, 'R1', policy());
  assert.ok(ok(net, 'PC', '2001:db8:200::200'), 'ICMPv6 echo inspected, echo reply back through the session');
  assert.ok(tcp6(net, 'PC', '2001:db8:200::200', 80), 'HTTP over IPv6 inspected');
  assert.ok(!tcp6(net, 'PC', '2001:db8:200::200', 21), 'FTP not in the class: class-default drop');
  assert.ok(!ok(net, 'INET', '2001:db8:10::10'), 'OUTSIDE -> INSIDE dropped');
  const out = sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions');
  assert.match(out, /Session [0-9A-F]+ \(2001:DB8:10::10:0\)=>\(2001:DB8:200::200:0\) icmp SIS_OPEN/);
  assert.match(out, /Session [0-9A-F]+ \(2001:DB8:10::10:\d+\)=>\(2001:DB8:200::200:80\) http:tcp SIS_OPEN/);
  // the v6 session ages out like a v4 one
  net.advanceTime(11);
  assert.doesNotMatch(sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions'), /icmp SIS_OPEN/);
  // IPv6 ACL in a class-map; an IPv4 ACL of the same role does not match IPv6 packets
  cfg(net, 'R1', `ipv6 access-list V6-FTP
    permit tcp any host 2001:db8:200::200 eq ftp
    ip access-list extended V4-FTP
    permit tcp any any eq ftp
    class-map type inspect match-any FTP6-CM
    match access-group name V6-FTP
    class-map type inspect match-any FTP4-CM
    match access-group name V4-FTP
    policy-map type inspect IN-OUT-PM
    class type inspect FTP4-CM
    inspect`);
  assert.ok(tcp(net, 'PC', '203.0.113.200', 21), 'IPv4 FTP matches the IPv4 ACL');
  assert.ok(!tcp6(net, 'PC', '2001:db8:200::200', 21), 'IPv4 ACL never matches IPv6');
  cfg(net, 'R1', `policy-map type inspect IN-OUT-PM
    class type inspect FTP6-CM
    inspect`);
  assert.ok(tcp6(net, 'PC', '2001:db8:200::200', 21), 'IPv6 ACL in the class-map');
  assert.equal(net.devices.get('R1').cfg.acls6['V6-FTP'].entries[0].hits || 0, 0, 'class-map matching does not count ACL hits');
  // self zone over IPv6
  cfg(net, 'R1', `class-map type inspect match-any MGMT-CM
    match protocol icmp
    policy-map type inspect OUT-SELF-PM
    class type inspect MGMT-CM
    inspect
    zone-pair security OUT-SELF source OUTSIDE destination self
    service-policy type inspect OUT-SELF-PM`);
  assert.ok(ok(net, 'INET', '2001:db8:f::2'), 'ICMPv6 to the router allowed');
  assert.ok(!tcp6(net, 'INET', '2001:db8:f::2', 23), 'telnet over IPv6 to the router dropped');
  assert.ok(!tcp(net, 'INET', '203.0.113.2', 23), 'and over IPv4');
  // interface IPv6 filter still runs before the firewall
  cfg(net, 'R1', `ipv6 access-list NO-ECHO
    deny icmp any any echo-request
    permit ipv6 any any
    interface g0/0
    ipv6 traffic-filter NO-ECHO in`);
  assert.ok(!ok(net, 'PC', '2001:db8:200::200'));
});

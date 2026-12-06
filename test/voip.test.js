// [voip] IP phones, voice VLAN, PoE, CUCME registration, dial-peers, calls, grading and labs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, runningConfig, openTerminal, fmtIPv4, placeCall, hangUp, phoneStatus, callCheck } from '../src/index.js';
import { patternRe } from '../src/engine/voice.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution, configure } from '../tools/lab-kit.mjs';
import { loadLabs } from '../tools/build-labs.mjs';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const ipOf = (net, d) => { const v = net.devices.get(d).host.ip; return v == null ? null : fmtIPv4(v); };

const SW = `vlan 10
name DATA
vlan 100
name VOICE
interface GigabitEthernet0/1
switchport mode trunk
interface range FastEthernet0/1 - 3
switchport mode access
switchport access vlan 10
switchport voice vlan 100`;

const CME = `interface GigabitEthernet0/0
no shutdown
interface GigabitEthernet0/0.10
encapsulation dot1Q 10
ip address 10.1.10.1 255.255.255.0
interface GigabitEthernet0/0.100
encapsulation dot1Q 100
ip address 10.1.100.1 255.255.255.0
ip dhcp excluded-address 10.1.10.1 10.1.10.9
ip dhcp excluded-address 10.1.100.1 10.1.100.9
ip dhcp pool DATA
network 10.1.10.0 255.255.255.0
default-router 10.1.10.1
ip dhcp pool VOICE
network 10.1.100.0 255.255.255.0
default-router 10.1.100.1
option 150 ip 10.1.100.1
telephony-service
max-ephones 5
max-dn 5
ip source-address 10.1.100.1 port 2000
auto assign 1 to 5
create cnf-files
ephone-dn 1
number 1001
name Lobby
ephone-dn 2
number 1002
ephone-dn 3
number 1003`;

// R1 (CME) -- SW1 -- P1 (PC1 behind), P2, P3
function site({ cme = CME, sw = SW } = {}) {
  const net = createNetwork();
  net.batch(() => {
    net.addDevice('router', 'R1'); net.addDevice('switch', 'SW1');
    for (const p of ['P1', 'P2', 'P3']) net.addDevice('phone', p);
    net.addDevice('pc', 'PC1');
    net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    net.connect('P1', 'Switch', 'SW1', 'Fa0/1');
    net.connect('P2', 'Switch', 'SW1', 'Fa0/2');
    net.connect('P3', 'Switch', 'SW1', 'Fa0/3');
    net.connect('PC1', 'FastEthernet0', 'P1', 'PC');
  });
  if (sw) cfg(net, 'SW1', sw);
  if (cme) cfg(net, 'R1', cme);
  net.devices.get('PC1').host.ipMode = 'dhcp';
  net.changed();
  return net;
}

test('phone: voice VLAN from CDP, tagged DHCP in the voice VLAN, PC behind the phone in the data VLAN', () => {
  const net = site();
  assert.match(ipOf(net, 'P1'), /^10\.1\.100\./);
  assert.match(ipOf(net, 'PC1'), /^10\.1\.10\./);
  assert.equal(phoneStatus(net, 'P1').voiceVlan, 100);
  // the switch learns the phone MAC in VLAN 100 and the PC MAC in VLAN 10 on the same port
  runCommands(net, 'PC1', ['ping 10.1.10.1']);
  runCommands(net, 'P1', ['ping 10.1.100.1']);
  const mac = runCommands(net, 'SW1', ['show mac address-table']);
  assert.match(mac, new RegExp(` 100    ${net.devices.get('P1').iface('Switch').mac}\\s+DYNAMIC\\s+Fa0/1`));
  assert.match(mac, new RegExp(`  10    ${net.devices.get('PC1').iface('FastEthernet0').mac}\\s+DYNAMIC\\s+Fa0/1`));
  // no voice VLAN announced (CDP off on the port): the phone shares the data VLAN
  cfg(net, 'SW1', 'interface fa0/1\nno cdp enable');
  assert.match(ipOf(net, 'P1'), /^10\.1\.10\./);
  assert.equal(phoneStatus(net, 'P1').voiceVlan, null);
  assert.equal(phoneStatus(net, 'P1').reason, 'notftp'); // the data pool has no option 150
  cfg(net, 'SW1', 'interface fa0/1\ncdp enable');
  assert.match(ipOf(net, 'P1'), /^10\.1\.100\./);
});

test('PoE: "power inline never" leaves the phone (and the PC behind it) dark; the power adapter fixes it', () => {
  const net = site();
  assert.match(runCommands(net, 'SW1', ['show power inline']), /Fa0\/1\s+auto\s+on\s+6\.3\s+IP Phone 7960/);
  cfg(net, 'SW1', 'interface fa0/1\npower inline never');
  assert.equal(net.devices.get('SW1').iface('FastEthernet0/1').rt.status, 'down');
  assert.equal(phoneStatus(net, 'P1').reason, 'power');
  assert.equal(net.devices.get('PC1').iface('FastEthernet0').rt.status, 'down');
  assert.match(runCommands(net, 'SW1', ['show power inline fa0/1']), /Fa0\/1\s+never\s+off\s+0\.0/);
  net.devices.get('P1').host.services.phone.adapter = true;
  net.changed();
  assert.equal(phoneStatus(net, 'P1').registered, true);
  assert.match(runningConfig(net, net.devices.get('SW1')), /^interface FastEthernet0\/1\n(?: .*\n)*? power inline never$/m);
});

test('CUCME: auto assign gives dns in order and writes ephone blocks; numbers survive save/load', () => {
  const net = site();
  const nums = ['P1', 'P2', 'P3'].map((p) => phoneStatus(net, p).number);
  assert.deepEqual(nums, ['1001', '1002', '1003']);
  const run = runningConfig(net, net.devices.get('R1'));
  assert.match(run, /^telephony-service\n max-ephones 5\n max-dn 5\n ip source-address 10\.1\.100\.1 port 2000\n auto assign 1 to 5\n create cnf-files version-stamp/m);
  assert.match(run, /^ephone-dn  1\n number 1001\n name Lobby$/m);
  const mac = net.devices.get('P2').iface('Switch').mac.toUpperCase();
  assert.match(run, new RegExp(`^ephone  2\\n mac-address ${mac.replace(/\./g, '\\.')}\\n type 7960\\n button  1:2$`, 'm'));
  assert.match(run, /^ip dhcp pool VOICE\n network 10\.1\.100\.0 255\.255\.255\.0\n default-router 10\.1\.100\.1\n option 150 ip 10\.1\.100\.1$/m);
  assert.ok(net.devices.get('R1').rt.logs.some((l) => /%IPPHONE-6-REGISTER: ephone-1:SEP[0-9A-F]{12} IP:10\.1\.100\.\d+ Socket:1 DeviceType:Phone has registered\./.test(l.msg)));
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.deepEqual(['P1', 'P2', 'P3'].map((p) => phoneStatus(net2, p).number), ['1001', '1002', '1003']);
  assert.equal(runningConfig(net2, net2.devices.get('R1')), run);
});

test('CUCME: registration failure reasons', () => {
  const net = site();
  const reason = () => phoneStatus(net, 'P3').reason;
  cfg(net, 'R1', 'ip dhcp pool VOICE\nno option 150');
  assert.equal(reason(), 'notftp');
  cfg(net, 'R1', 'ip dhcp pool VOICE\noption 150 ip 10.1.10.1'); // another address of the same CME also serves TFTP
  assert.equal(phoneStatus(net, 'P3').registered, true);
  cfg(net, 'R1', 'ip dhcp pool VOICE\noption 150 ip 10.9.9.9');
  assert.equal(reason(), 'tftp');
  cfg(net, 'R1', 'ip dhcp pool VOICE\noption 150 ip 10.1.100.1\ntelephony-service\nno ip source-address');
  assert.equal(reason(), 'nocme');
  cfg(net, 'R1', 'telephony-service\nip source-address 10.1.100.1 port 2000');
  // SCCP blocked by an ACL on the voice gateway
  cfg(net, 'R1', 'access-list 120 deny tcp any any eq 2000\naccess-list 120 permit ip any any\ninterface g0/0.100\nip access-group 120 in');
  assert.equal(reason(), 'sccp');
  assert.match(runCommands(net, 'R1', ['show ephone']), /UNREGISTERED/);
  cfg(net, 'R1', 'interface g0/0.100\nno ip access-group 120 in');
  assert.equal(phoneStatus(net, 'P3').registered, true);
  // max-ephones: only two phones fit in a fresh CME
  const n2 = site({ cme: CME.replace('max-ephones 5', 'max-ephones 2') });
  assert.deepEqual(['P1', 'P2', 'P3'].map((p) => phoneStatus(n2, p).reason), [null, null, 'maxephones']);
  // auto-reg-ephone off (before the CME can take phones): only phones with a configured ephone register
  const n3 = site({ cme: CME.replace('max-ephones 5', 'no auto-reg-ephone\nmax-ephones 5') });
  assert.equal(phoneStatus(n3, 'P1').reason, 'noephone');
  const mac = n3.devices.get('P1').iface('Switch').mac;
  cfg(n3, 'R1', `ephone 4\nmac-address ${mac}\ntype 7960\nbutton 1:3`);
  assert.equal(phoneStatus(n3, 'P1').number, '1003');
  assert.equal(phoneStatus(n3, 'P1').ephone, 4);
  assert.equal(phoneStatus(n3, 'P2').registered, false);
});

test('CUCME CLI: limits, errors, show commands', () => {
  const net = site();
  const out = cfg(net, 'R1', 'ephone-dn 9\nephone 8\nephone 5\nbutton 1:7');
  assert.match(out, /% ephone-dn 9 exceeds max-dn \(5\) configured under telephony-service/);
  assert.match(out, /% ephone 8 exceeds max-ephones \(5\) configured under telephony-service/);
  assert.match(out, /% ephone-dn 7 is not configured/);
  assert.match(cfg(net, 'R1', 'ephone-dn 4\nnumber 1001'), /% Number 1001 is already assigned to ephone-dn 1/);
  assert.match(runCommands(net, 'SW1', ['conf t', 'telephony-service']), /% Invalid input/);
  const t = openTerminal(net, 'R1');
  for (const [line, prompt] of [['enable', 'R1#'], ['conf t', 'R1(config)#'], ['telephony-service', 'R1(config-telephony)#'], ['ephone-dn 1', 'R1(config-ephone-dn)#'], ['ephone 1', 'R1(config-ephone)#'], ['dial-peer voice 1 voip', 'R1(config-dial-peer)#'], ['exit', 'R1(config)#']]) {
    t.input(line);
    assert.equal(t.prompt(), prompt, line);
  }
  assert.match(runCommands(net, 'R1', ['show ephone registered']), /ephone-1\[0\] Mac:[0-9A-F.]{14} TCP socket:\[1\] activeLine:0 whisperLine:0 REGISTERED in SCCP ver 12\/12[\s\S]*IP:10\.1\.100\.\d+ \* 7960[\s\S]*dn 1  number 1001 CH1   IDLE/);
  assert.match(runCommands(net, 'R1', ['show telephony-service']), /ip source-address 10\.1\.100\.1 port 2000\nmax-ephones 5\nmax-dn 5/);
  assert.match(runCommands(net, 'R1', ['show telephony-service ephone-dn']), /ephone-dn 1\nnumber 1001\nname Lobby/);
  assert.match(runCommands(net, 'R1', ['show ephone summary']), /Max 5, Registered 3, Unregistered 1, Deceased 0/);
  assert.match(runCommands(net, 'R1', ['show dial-peer voice summary']), /20001  pots  up   up\s+1001\$/);
  const sw = runCommands(net, 'SW1', ['show interfaces fa0/1 switchport', 'show cdp neighbors', 'show cdp neighbors detail']);
  assert.match(sw, /Voice VLAN: 100 \(VOICE\)/);
  assert.match(sw, /SEP[0-9A-F]{12}\s+Fa0\/1\s+163\s+H P M\s+IP Phone\s+Port 1/);
  assert.match(sw, /Platform: Cisco IP Phone 7960,  Capabilities: Host Phone Two-port Mac Relay[\s\S]*Voice VLAN: 100/);
  // QoS trust: with "trust device cisco-phone" the port trusts only while a phone is attached
  cfg(net, 'SW1', 'mls qos\ninterface range fa0/1 - 4\nmls qos trust cos\nmls qos trust device cisco-phone');
  assert.match(runCommands(net, 'SW1', ['show mls qos interface fa0/1']), /trust state: trust cos\ntrust mode: trust cos[\s\S]*Trust device: cisco-phone/);
  assert.match(runCommands(net, 'SW1', ['show mls qos interface fa0/4']), /trust state: not trusted\ntrust mode: trust cos/);
  assert.match(runningConfig(net, net.devices.get('SW1')), /^mls qos$[\s\S]*^interface FastEthernet0\/1\n(?: .*\n)*? mls qos trust cos\n mls qos trust device cisco-phone$/m);
  assert.match(runCommands(net, 'SW1', ['show mls qos']), /QoS is enabled/);
});

test('calls: connected, busy, missing number, unregistered caller, no media path; hang up', () => {
  const net = site();
  assert.equal(placeCall(net, 'P1', '1002').result, 'connected');
  assert.equal(phoneStatus(net, 'P2').call.peer, 'P1');
  assert.equal(phoneStatus(net, 'P2').call.direction, 'in');
  assert.match(runCommands(net, 'R1', ['show ephone registered']), /dn 2  number 1002 CH1   CONNECTED/);
  const busy = placeCall(net, 'P3', '1002');
  assert.equal(busy.result, 'busy');
  assert.equal(busy.text, '통화 중');
  assert.equal(placeCall(net, 'P3', '1001').result, 'busy');
  assert.equal(placeCall(net, 'P3', '1003').result, 'busy'); // own number
  assert.equal(placeCall(net, 'P3', '1099').result, 'notfound');
  hangUp(net, 'P2');
  assert.equal(phoneStatus(net, 'P1').call, null);
  assert.equal(placeCall(net, 'P3', '1002').result, 'connected');
  // a dn without a registered phone, and an unregistered caller
  cfg(net, 'R1', 'ephone-dn 5\nnumber 1005');
  assert.equal(callCheck(net, 'P1', '1005').result, 'unreachable');
  cfg(net, 'R1', 'ip dhcp pool VOICE\nno option 150');
  assert.equal(callCheck(net, 'P1', '1002').result, 'unregistered');
  assert.equal(phoneStatus(net, 'P3').call, null, 'calls end when a phone unregisters');
});

// HQ (R1, 1xxx) -- WAN -- BR (R2, 2xxx); one phone per site
function twoSites({ routing = true, codecBr = 'codec g711ulaw' } = {}) {
  const net = createNetwork();
  net.batch(() => {
    net.addDevice('router', 'R1'); net.addDevice('router', 'R2');
    net.addDevice('switch', 'S1'); net.addDevice('switch', 'S2');
    net.addDevice('phone', 'H1'); net.addDevice('phone', 'B1');
    net.connect('R1', 'Gi0/1', 'R2', 'Gi0/1');
    net.connect('R1', 'Gi0/0', 'S1', 'Gi0/1');
    net.connect('R2', 'Gi0/0', 'S2', 'Gi0/1');
    net.connect('H1', 'Switch', 'S1', 'Fa0/1');
    net.connect('B1', 'Switch', 'S2', 'Fa0/1');
  });
  for (const [s, v] of [['S1', 110], ['S2', 120]]) cfg(net, s, `vlan ${v}\ninterface fa0/1\nswitchport mode access\nswitchport voice vlan ${v}`);
  const side = (n, v, wan, num, peerPat, peerIp, codec) => `interface g0/0
    ip address 172.16.${v}.1 255.255.255.0
    no shutdown
    interface g0/1
    ip address ${wan} 255.255.255.252
    no shutdown
    ip dhcp pool V
    network 172.16.${v}.0 255.255.255.0
    default-router 172.16.${v}.1
    option 150 ip 172.16.${v}.1
    telephony-service
    max-ephones 2
    max-dn 2
    ip source-address 172.16.${v}.1 port 2000
    auto assign 1 to 2
    ephone-dn 1
    number ${num}
    dial-peer voice 1 voip
    destination-pattern ${peerPat}
    session target ipv4:${peerIp}
    ${codec}`;
  // the switches carry the voice VLAN untagged to the router's access-facing port
  for (const s of ['S1', 'S2']) cfg(net, s, 'interface g0/1\nswitchport mode access');
  cfg(net, 'S1', 'interface g0/1\nswitchport access vlan 110');
  cfg(net, 'S2', 'interface g0/1\nswitchport access vlan 120');
  cfg(net, 'R1', side('R1', 110, '10.0.12.1', '1001', '2...', '10.0.12.2', 'codec g711ulaw'));
  cfg(net, 'R2', side('R2', 120, '10.0.12.2', '2001', '1...', '10.0.12.1', codecBr));
  if (routing) {
    cfg(net, 'R1', 'ip route 172.16.120.0 255.255.255.0 10.0.12.2');
    cfg(net, 'R2', 'ip route 172.16.110.0 255.255.255.0 10.0.12.1');
  }
  return net;
}

test('dial-peer: inter-site calls, media path needs routes, codec mismatch, patterns', () => {
  let net = twoSites();
  assert.equal(phoneStatus(net, 'H1').number, '1001');
  assert.equal(phoneStatus(net, 'B1').number, '2001');
  const r = placeCall(net, 'H1', '2001');
  assert.equal(r.result, 'connected');
  assert.equal(r.via, 1);
  assert.equal(callCheck(net, 'B1', '1001', { ignoreCalls: true }).result, 'connected');
  assert.equal(callCheck(net, 'H1', '2999').result, 'notfound'); // R2 has no 2999
  assert.equal(callCheck(net, 'H1', '3001').result, 'notfound'); // no dial-peer
  assert.match(runCommands(net, 'R1', ['show dial-peer voice summary']), /^1\s+voip\s+up\s+up\s+2\.\.\.\s+0\s+syst ipv4:10\.0\.12\.2/m);
  assert.match(runCommands(net, 'R1', ['show dial-peer voice 1']), /destination-pattern = `2\.\.\.'[\s\S]*session-target = `ipv4:10\.0\.12\.2'[\s\S]*codec = g711ulaw/);
  assert.match(runningConfig(net, net.devices.get('R1')), /^dial-peer voice 1 voip\n destination-pattern 2\.\.\.\n session target ipv4:10\.0\.12\.2\n codec g711ulaw\n!/m);
  // signalling works over the WAN subnet, but RTP between the phones needs routes
  net = twoSites({ routing: false });
  const u = callCheck(net, 'H1', '2001');
  assert.equal(u.result, 'unreachable');
  assert.match(u.detail, /RTP/);
  // codec: BR's inbound dial-peer (matched by the calling number) keeps the default g729r8
  net = twoSites({ codecBr: '' });
  const c = callCheck(net, 'H1', '2001');
  assert.equal(c.result, 'unreachable');
  assert.match(c.detail, /코덱 불일치/);
  // shutdown dial-peer: no route for the number
  net = twoSites();
  cfg(net, 'R1', 'dial-peer voice 1 voip\nshutdown');
  assert.equal(callCheck(net, 'H1', '2001').result, 'notfound');
  cfg(net, 'R1', 'dial-peer voice 1 voip\nno shutdown\nsession target ipv4:10.0.12.99');
  assert.equal(callCheck(net, 'H1', '2001').result, 'unreachable');
  // destination-pattern syntax
  assert.ok(patternRe('2...').test('2001'));
  assert.ok(!patternRe('2...').test('20011'));
  assert.ok(patternRe('9T').test('9123456'));
  assert.ok(patternRe('[1-3]00.').test('2005'));
  assert.ok(!patternRe('[1-3]00.').test('4005'));
});

test('soft phone (CIPC) on a PC registers with its own address and calls a desk phone', () => {
  const net = site();
  const pc = net.devices.get('PC1');
  pc.host.services.cipc = { enabled: true, tftp: null };
  net.changed();
  assert.equal(phoneStatus(net, 'PC1').reason, 'notftp'); // data pool has no option 150
  pc.host.services.cipc.tftp = '10.1.100.1';
  net.changed();
  const st = phoneStatus(net, 'PC1');
  assert.equal(st.registered, true);
  assert.equal(st.number, null); // dns 1-3 are taken, 4 does not exist yet
  cfg(net, 'R1', 'ephone-dn 4\nnumber 1004');
  assert.equal(phoneStatus(net, 'PC1').number, '1004');
  assert.match(runningConfig(net, net.devices.get('R1')), /^ephone  4\n mac-address [0-9A-F.]+\n type CIPC\n button  1:4$/m);
  assert.equal(placeCall(net, 'PC1', '1002').result, 'connected');
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(phoneStatus(net2, 'PC1').number, '1004');
});

test('grader: phone and call items', () => {
  const net = site();
  const r = grade(net, [
    { id: 'a', type: 'phone', device: 'P1', number: '1001' },
    { id: 'b', type: 'phone', device: 'P2', number: ['1001', '1002'], cme: 'R1' },
    { id: 'c', type: 'phone', device: 'P3', number: '1009' },
    { id: 'd', type: 'call', from: 'P1', number: '1003' },
    { id: 'e', type: 'call', from: 'P1', to: 'P2' },
    { id: 'f', type: 'call', from: 'P1', number: '1099', expect: 'notfound' },
    { id: 'g', type: 'call', from: 'P1', number: '1099' },
  ]);
  assert.deepEqual(r.results.map((x) => x.ok), [true, true, false, true, true, true, false]);
  // a call in progress does not make the grader fail the callee
  placeCall(net, 'P2', '1003');
  assert.equal(grade(net, [{ id: 'x', type: 'call', from: 'P1', to: 'P3' }]).percent, 100);
});

// ---------------------------------------------------------------- labs ----
const labs = await loadLabs();
const lab = (id) => labs.find((l) => l.id === id);
const fresh = (l) => createNetwork(JSON.parse(JSON.stringify(buildLab(l).json)));
const solved = (l) => { const net = fresh(l); applySolution(net, l.solution); return net; };
const failedIds = (net, l) => grade(net, l.checks).results.filter((r) => !r.ok).map((r) => r.id);

test('lab ccna-24: another correct answer scores 100% (auto qos, larger CME, other pool names)', () => {
  const l = lab('ccna-24-voip-cucme');
  const net = fresh(l);
  configure(net, 'SW1', `vlan 100
    name VOICE
    vlan 10
    name DATA
    interface GigabitEthernet0/1
    switchport trunk encapsulation dot1q
    switchport mode trunk
    switchport nonegotiate
    interface FastEthernet0/1
    switchport mode access
    switchport access vlan 10
    switchport voice vlan 100
    auto qos voip cisco-phone
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 10
    switchport voice vlan 100
    interface FastEthernet0/3
    switchport mode access
    switchport voice vlan 100
    switchport access vlan 10`);
  configure(net, 'CME', `telephony-service
    max-ephones 10
    max-dn 20
    ip source-address 10.24.100.1 port 2000
    auto assign 1 to 10 type 7960
    system message Mulberry Office
    ephone-dn 1 dual-line
    number 1001
    name Reception
    ephone-dn 2
    number 1002
    ephone-dn 3
    number 1003
    ip dhcp excluded-address 10.24.100.1 10.24.100.9
    ip dhcp excluded-address 10.24.10.1 10.24.10.9
    ip dhcp pool VLAN100-PHONES
    network 10.24.100.0 255.255.255.0
    option 150 ip 10.24.100.1
    default-router 10.24.100.1
    ip dhcp pool VLAN10-PCS
    network 10.24.10.0 255.255.255.0
    default-router 10.24.10.1
    dns-server 10.24.10.1`);
  assert.deepEqual(failedIds(net, l), []);
  assert.deepEqual(failedIds(createNetwork(net.toJSON()), l), []);
});

test('lab ccna-24: removing each key setting fails its check', () => {
  const l = lab('ccna-24-voip-cucme');
  const cases = [
    ['SW1', 'interface fa0/3\nno switchport voice vlan', ['voice-vlan', 'ph3', 'call23', 'call31']],
    ['SW1', 'interface fa0/1\nno mls qos trust device cisco-phone', ['qos-trust']],
    ['SW1', 'interface g0/1\nswitchport mode access', ['trunk', 'ph1', 'ph2', 'ph3', 'pc1-ip', 'pc2-ip', 'call12', 'call23', 'call31', 'pc1-ping', 'ph1-ip']],
    ['CME', 'ip dhcp pool VOICE\nno option 150', ['opt150', 'ph1', 'ph2', 'ph3', 'call12', 'call23', 'call31']],
    ['CME', 'telephony-service\nno ip source-address', ['src', 'ph1', 'ph2', 'ph3', 'call12', 'call23', 'call31']],
    ['CME', 'telephony-service\nno auto assign 1 to 3', ['auto']], // ephones keep the buttons auto assign wrote
    ['CME', 'ephone-dn 2\nno number', ['ph2', 'call12', 'call23']],
    ['SW1', 'interface range fa0/1 - 2\nno switchport access vlan', ['pc1-ip', 'pc2-ip', 'pc1-ping']],
  ];
  for (const [dev, text, expected] of cases) {
    const net = solved(l);
    configure(net, dev, text);
    assert.deepEqual(failedIds(net, l).sort(), [...expected].sort(), `${dev}: ${text}`);
  }
});

test('lab ccnp-16: static routes instead of OSPF, other dial-peer tags and patterns score 100%', () => {
  const l = lab('ccnp-16-voip-two-sites');
  const net = fresh(l);
  const side = (lo, v, num, pat, peer) => `ip dhcp pool PH
    network 172.16.${v}.0 255.255.255.0
    default-router 172.16.${v}.1
    option 150 ip 172.16.${v}.1
    ip dhcp excluded-address 172.16.${v}.1 172.16.${v}.9
    telephony-service
    max-ephones 5
    max-dn 5
    ip source-address 172.16.${v}.1 port 2000
    auto assign 1 to 5
    ephone-dn 1
    number ${num}1
    ephone-dn 2
    number ${num}2
    dial-peer voice 2000 voip
    description to the other site
    destination-pattern ${pat}
    session target ipv4:${peer}
    codec g711ulaw
    dtmf-relay h245-alphanumeric`;
  configure(net, 'HQ', side('10.255.0.1', 110, '100', '200.', '10.255.0.2') + `
    ip route 10.255.0.2 255.255.255.255 10.0.12.2
    ip route 172.16.120.0 255.255.255.0 10.0.12.2`);
  configure(net, 'BR', side('10.255.0.2', 120, '200', '100.', '10.255.0.1') + `
    ip route 10.255.0.1 255.255.255.255 10.0.12.1
    ip route 172.16.110.0 255.255.255.0 10.0.12.1`);
  assert.deepEqual(failedIds(net, l), []);
  assert.deepEqual(failedIds(createNetwork(net.toJSON()), l), []);
});

test('lab ccnp-16: removing each key setting fails its check', () => {
  const l = lab('ccnp-16-voip-two-sites');
  const cases = [
    ['HQ', 'no dial-peer voice 10 voip', ['hq-dp', 'hq-codec', 'h1-b1']],
    ['BR', 'dial-peer voice 10 voip\nno codec', ['br-codec', 'h1-b1', 'b2-h2']],
    ['HQ', 'router ospf 1\nno network 172.16.110.0 0.0.0.255 area 0', ['h1-b1', 'b2-h2']],
    ['BR', 'router ospf 1\nno network 172.16.120.0 0.0.0.255 area 0', ['voice-route', 'h1-b1', 'b2-h2']],
    ['HQ', 'router ospf 1\nno network 10.255.0.1 0.0.0.0 area 0', ['b2-h2']], // BR cannot reach HQ Lo0; HQ still reaches BR Lo0
    ['BR', 'ip dhcp pool VOICE-BR\nno option 150', ['br-opt150', 'b1', 'b2', 'h1-b1', 'b2-h2']],
    ['HQ', 'telephony-service\nno ip source-address', ['h1', 'h2', 'local', 'h1-b1', 'b2-h2']],
  ];
  for (const [dev, text, expected] of cases) {
    const net = solved(l);
    configure(net, dev, text);
    assert.deepEqual(failedIds(net, l).sort(), [...expected].sort(), `${dev}: ${text}`);
  }
});

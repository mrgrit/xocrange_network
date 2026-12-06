// [ipsec] IPsec site-to-site VPN: IKE negotiation outcomes, ESP data plane, NAT exemption,
// outside ACLs, GRE over IPsec, VTI, show/clear output, running-config round trip, labs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, openTerminal, parseIPv4 } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';
import { runningConfig } from '../src/ios/runconfig.js';
import lab14 from '../labs/src/ccnp-14-ipsec-site-to-site.mjs';
import lab15 from '../labs/src/ccnp-15-gre-over-ipsec.mjs';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const sh = (net, d, c) => runCommands(net, d, [c]);
const host = (net, id, ip, gw) => {
  Object.assign(net.devices.get(id).host, { ip: parseIPv4(ip), prefix: 24, gateway: parseIPv4(gw) });
  net.changed();
};

// PC-A -- R1 ==(203.0.113.0/30)== ISP ==(198.51.100.0/30)== R2 -- PC-B ; ISP also has SRV 8.8.8.8
function topo() {
  const net = createNetwork();
  for (const n of ['R1', 'ISP', 'R2']) net.addDevice('router', n);
  for (const n of ['PCA', 'PCB']) net.addDevice('pc', n);
  net.addDevice('server', 'SRV');
  net.connect('PCA', 'FastEthernet0', 'R1', 'GigabitEthernet0/0');
  net.connect('R1', 'GigabitEthernet0/1', 'ISP', 'GigabitEthernet0/0');
  net.connect('ISP', 'GigabitEthernet0/1', 'R2', 'GigabitEthernet0/1');
  net.connect('R2', 'GigabitEthernet0/0', 'PCB', 'FastEthernet0');
  net.connect('ISP', 'GigabitEthernet0/2', 'SRV', 'FastEthernet0');
  cfg(net, 'ISP', `int g0/0
    ip address 203.0.113.2 255.255.255.252
    no shut
    int g0/1
    ip address 198.51.100.2 255.255.255.252
    no shut
    int g0/2
    ip address 8.8.8.1 255.255.255.0
    no shut`);
  cfg(net, 'R1', `int g0/0
    ip address 192.168.1.1 255.255.255.0
    ip nat inside
    no shut
    int g0/1
    ip address 203.0.113.1 255.255.255.252
    ip nat outside
    no shut
    ip route 0.0.0.0 0.0.0.0 203.0.113.2`);
  cfg(net, 'R2', `int g0/0
    ip address 192.168.2.1 255.255.255.0
    no shut
    int g0/1
    ip address 198.51.100.1 255.255.255.252
    no shut
    ip route 0.0.0.0 0.0.0.0 198.51.100.2`);
  host(net, 'PCA', '192.168.1.10', '192.168.1.1');
  host(net, 'PCB', '192.168.2.10', '192.168.2.1');
  host(net, 'SRV', '8.8.8.8', '8.8.8.1');
  return net;
}

const vpn = (o = {}) => ({
  R1: `crypto isakmp policy 10
    encryption aes 256
    hash sha256
    authentication pre-share
    group 14
    crypto isakmp key ${o.key1 ?? 'vpnkey123'} address 198.51.100.1
    crypto ipsec transform-set TS ${o.ts1 ?? 'esp-aes 256 esp-sha-hmac'}
    access-list 110 permit ip 192.168.1.0 0.0.0.255 192.168.2.0 0.0.0.255
    ip access-list extended NAT
    ${o.noExempt ? '' : 'deny ip 192.168.1.0 0.0.0.255 192.168.2.0 0.0.0.255'}
    permit ip 192.168.1.0 0.0.0.255 any
    ip nat inside source list NAT interface g0/1 overload
    crypto map CMAP 10 ipsec-isakmp
    set peer 198.51.100.1
    set transform-set TS
    match address 110
    int g0/1
    crypto map CMAP`,
  R2: `crypto isakmp policy 20
    encr aes 256
    hash sha256
    authentication pre-share
    group ${o.group2 ?? 14}
    crypto isakmp key ${o.key2 ?? 'vpnkey123'} address 203.0.113.1
    crypto ipsec transform-set T2 ${o.ts2 ?? 'esp-aes 256 esp-sha-hmac'}
    ip access-list extended VPN
    permit ip 192.168.2.0 0.0.0.255 ${o.acl2 ?? '192.168.1.0 0.0.0.255'}
    crypto map M2 10 ipsec-isakmp
    set peer 203.0.113.1
    set transform-set T2
    match address VPN
    int g0/1
    crypto map M2`,
});

function built(o = {}) {
  const net = topo();
  const v = vpn(o);
  cfg(net, 'R1', v.R1);
  cfg(net, 'R2', v.R2);
  return net;
}

const sas = (net, d) => net.devices.get(d).rt.ipsec?.sas || [];

test('ipsec: crypto map tunnel comes up on first interesting packet; first packet is dropped', () => {
  const net = built();
  assert.match(sh(net, 'R1', 'show crypto isakmp sa'), /dst\s+src\s+state\s+conn-id status\n\nIPv6/);
  const first = runCommands(net, 'R1', ['ping 192.168.2.10 source g0/0']);
  assert.match(first, /\n\.[.!]*!/, 'first echo dropped while IKE runs, later ones answered');
  assert.match(runCommands(net, 'R1', ['ping 192.168.2.10 source g0/0']), /!!!!!/);
  assert.match(sh(net, 'R1', 'show crypto isakmp sa'), /198\.51\.100\.1\s+203\.0\.113\.1\s+QM_IDLE\s+\d+ ACTIVE/);
  assert.match(sh(net, 'R2', 'show crypto isakmp sa'), /198\.51\.100\.1\s+203\.0\.113\.1\s+QM_IDLE\s+\d+ ACTIVE/);
  const s1 = sh(net, 'R1', 'show crypto ipsec sa');
  assert.match(s1, /interface: GigabitEthernet0\/1\n    Crypto map tag: CMAP, local addr 203\.0\.113\.1/);
  assert.match(s1, /local  ident \(addr\/mask\/prot\/port\): \(192\.168\.1\.0\/255\.255\.255\.0\/0\/0\)/);
  assert.match(s1, /remote ident \(addr\/mask\/prot\/port\): \(192\.168\.2\.0\/255\.255\.255\.0\/0\/0\)/);
  assert.match(s1, /#pkts encaps: [1-9]\d*, #pkts encrypt: [1-9]\d*, #pkts digest: [1-9]\d*/);
  assert.match(s1, /#pkts decaps: [1-9]\d*, #pkts decrypt: [1-9]\d*, #pkts verify: [1-9]\d*/);
  assert.match(s1, /#send errors 1,/);
  assert.match(s1, /local crypto endpt\.: 203\.0\.113\.1, remote crypto endpt\.: 198\.51\.100\.1/);
  assert.match(s1, /inbound esp sas:\n      spi: 0x[0-9A-F]+\(\d+\)\n        transform: esp-aes 256 esp-sha-hmac ,\n        in use settings =\{Tunnel, \}/);
  assert.match(s1, /outbound esp sas:\n      spi: 0x/);
  // the SPIs pair up: R1 outbound = R2 inbound
  const [a] = sas(net, 'R1'), [b] = sas(net, 'R2');
  assert.equal(a.outSpi, b.inSpi);
  assert.equal(a.inSpi, b.outSpi);
  // crypto ACL counts matches
  assert.match(sh(net, 'R1', 'show access-lists 110'), /permit ip 192\.168\.1\.0 0\.0\.0\.255 192\.168\.2\.0 0\.0\.0\.255 \(\d+ match\(es\)\)/);
});

test('ipsec: PC traffic crosses the ISP only inside ESP; NAT exemption keeps it out of PAT; internet still uses PAT', () => {
  const net = built();
  assert.equal(net.devices.get('ISP').rt.rib.some((r) => r.net === parseIPv4('192.168.1.0')), false);
  const r = pingIp(net, 'PCA', '192.168.2.10', 4);
  assert.equal(r[0], '.');
  assert.ok(r.slice(1).every((x) => x === '!'), r.join(''));
  assert.ok(pingIp(net, 'PCB', '192.168.1.10', 3).every((x) => x === '!'), 'reverse direction uses the same SAs');
  assert.ok(pingIp(net, 'PCA', '8.8.8.8', 3).includes('!'));
  const nat = sh(net, 'R1', 'show ip nat translations');
  assert.match(nat, /203\.0\.113\.1:\d+\s+192\.168\.1\.10:\d+\s+8\.8\.8\.8/);
  assert.doesNotMatch(nat, /192\.168\.2\.10/);
  // ISP sees only the outer header: an ESP flow between the two public addresses
  const esp = net.devices.get('ISP');
  assert.equal(esp.rt.rib.some((x) => x.net === parseIPv4('192.168.2.0')), false);
});

test('ipsec: without NAT exemption the traffic is translated first and never matches the crypto ACL', () => {
  const net = built({ noExempt: true });
  const r = pingIp(net, 'PCA', '192.168.2.10', 4);
  assert.ok(!r.includes('!'), r.join(''));
  assert.equal(sas(net, 'R1').length, 0);
  assert.doesNotMatch(sh(net, 'R1', 'show crypto isakmp sa'), /QM_IDLE/);
  assert.match(sh(net, 'R1', 'show ip nat translations'), /192\.168\.1\.10:\d+\s+192\.168\.2\.10/);
  // adding the deny line fixes it
  cfg(net, 'R1', `ip access-list extended NAT
    no permit ip 192.168.1.0 0.0.0.255 any
    deny ip 192.168.1.0 0.0.0.255 192.168.2.0 0.0.0.255
    permit ip 192.168.1.0 0.0.0.255 any`);
  runCommands(net, 'R1', ['clear ip nat translation *']);
  assert.ok(pingIp(net, 'PCA', '192.168.2.10', 4).includes('!'));
});

test('ipsec: phase 1 failures leave no SA and show the main-mode state', () => {
  const pol = built({ group2: 5 });
  assert.ok(!pingIp(pol, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(pol, 'R1', 'show crypto isakmp sa'), /198\.51\.100\.1\s+203\.0\.113\.1\s+MM_NO_STATE\s+\d+ ACTIVE \(deleted\)/);
  assert.equal(sas(pol, 'R1').length, 0);

  const key = built({ key2: 'wrongkey' });
  assert.ok(!pingIp(key, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(key, 'R1', 'show crypto isakmp sa'), /MM_KEY_EXCH/);

  const nokey = built();
  cfg(nokey, 'R2', 'no crypto isakmp key vpnkey123 address 203.0.113.1');
  assert.ok(!pingIp(nokey, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(nokey, 'R1', 'show crypto isakmp sa'), /MM_NO_STATE/);

  // peer unreachable for UDP 500: the responder filters ISAKMP on its outside interface
  const acl = built();
  cfg(acl, 'R2', `ip access-list extended OUT-IN
    permit esp any any
    permit icmp any any
    int g0/1
    ip access-group OUT-IN in`);
  assert.ok(!pingIp(acl, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(acl, 'R1', 'show crypto isakmp sa'), /MM_NO_STATE/);
  cfg(acl, 'R2', `ip access-list extended OUT-IN
    permit udp host 203.0.113.1 host 198.51.100.1 eq isakmp`);
  assert.ok(pingIp(acl, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(acl, 'R2', 'show access-lists OUT-IN'), /permit udp host 203\.0\.113\.1 host 198\.51\.100\.1 eq isakmp \(\d+ match/);
});

test('ipsec: phase 2 failures (transform-set, non-mirrored ACL) keep QM_IDLE but build no IPsec SA', () => {
  const ts = built({ ts2: 'esp-3des esp-md5-hmac' });
  assert.ok(!pingIp(ts, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.match(sh(ts, 'R1', 'show crypto isakmp sa'), /QM_IDLE/);
  assert.equal(sas(ts, 'R1').length, 0);
  assert.match(sh(ts, 'R1', 'show crypto ipsec sa'), /#pkts encaps: 0,[\s\S]*current outbound spi: 0x0\(0\)/);

  const acl = built({ acl2: '192.168.3.0 0.0.0.255' });
  assert.ok(!pingIp(acl, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.equal(sas(acl, 'R1').length, 0);

  // ESP blocked by the responder's outside ACL: SAs exist, packets are encrypted but never decrypted
  const esp = built();
  cfg(esp, 'R2', `ip access-list extended OUT-IN
    permit udp any any eq isakmp
    permit icmp any any
    int g0/1
    ip access-group OUT-IN in`);
  assert.ok(!pingIp(esp, 'PCA', '192.168.2.10', 4).includes('!'));
  const [s] = sas(esp, 'R1');
  assert.ok(s && s.encaps > 0);
  assert.equal(sas(esp, 'R2')[0].decaps, 0);
});

test('ipsec: decrypted packets outside the SA proxy are dropped at the receiver', () => {
  const net = built();
  assert.ok(pingIp(net, 'PCA', '192.168.2.10', 3).includes('!'));
  // narrow R2's inbound selector to another subnet: the next decrypted packets no longer fit it
  const [rsa] = sas(net, 'R2');
  rsa.lid = { ip: parseIPv4('192.168.99.0'), wc: 0xff };
  assert.ok(!pingIp(net, 'PCA', '192.168.2.10', 3).includes('!'));
  assert.ok(rsa.recvErr >= 3);
  assert.match(sh(net, 'R2', 'show crypto ipsec sa'), /#recv errors [1-9]/);
});

test('ipsec: config changes re-check SAs; clear crypto sa / isakmp remove them', () => {
  const net = built();
  pingIp(net, 'PCA', '192.168.2.10', 3);
  assert.equal(sas(net, 'R1').length, 1);
  cfg(net, 'R2', 'crypto isakmp key otherkey address 203.0.113.1');
  assert.equal(sas(net, 'R1').length, 0, 'key change tears the SA down');
  assert.doesNotMatch(sh(net, 'R1', 'show crypto isakmp sa'), /QM_IDLE/);
  cfg(net, 'R2', 'crypto isakmp key vpnkey123 address 203.0.113.1');
  assert.ok(pingIp(net, 'PCA', '192.168.2.10', 3).includes('!'));
  cfg(net, 'R1', 'int g0/1\nno crypto map CMAP');
  assert.equal(sas(net, 'R2').length, 0, 'removing the map on one side removes both halves');
  cfg(net, 'R1', 'int g0/1\ncrypto map CMAP');
  pingIp(net, 'PCA', '192.168.2.10', 3);
  runCommands(net, 'R1', ['clear crypto sa']);
  assert.equal(sas(net, 'R1').length, 0);
  assert.equal(sas(net, 'R2').length, 0);
  assert.match(sh(net, 'R1', 'show crypto isakmp sa'), /QM_IDLE/, 'IKE SA survives clear crypto sa');
  runCommands(net, 'R1', ['clear crypto isakmp']);
  assert.doesNotMatch(sh(net, 'R1', 'show crypto isakmp sa'), /QM_IDLE/);
  assert.doesNotMatch(sh(net, 'R2', 'show crypto isakmp sa'), /QM_IDLE/);
  const r = pingIp(net, 'PCA', '192.168.2.10', 3);
  assert.equal(r[0], '.');
  assert.ok(r.includes('!'));
});

test('ipsec: traceroute shows the tunnel as one hop, ISP addresses stay hidden', () => {
  const net = built();
  pingIp(net, 'PCA', '192.168.2.10', 3);
  const t = openTerminal(net, 'PCA');
  const out = t.input('tracert 192.168.2.10');
  assert.match(out, /1 .*192\.168\.1\.1/);
  assert.match(out, /192\.168\.2\.10\n/);
  assert.doesNotMatch(out, /203\.0\.113\.2|198\.51\.100\.2/);
  assert.match(out, /\n  3 .*192\.168\.2\.10/);
});

test('ipsec: running-config order and round trip', () => {
  const net = built();
  cfg(net, 'R1', `crypto isakmp policy 10
    lifetime 3600
    crypto map CMAP 10
    set pfs group14
    set security-association lifetime seconds 1800
    license boot module c2900 technology-package securityk9`);
  cfg(net, 'R2', `crypto map M2 10
    set pfs group14`);
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.match(rc, /license boot module c2900 technology-package securityk9\n!\ncrypto isakmp policy 10\n encr aes 256\n hash sha256\n authentication pre-share\n group 14\n lifetime 3600\ncrypto isakmp key vpnkey123 address 198\.51\.100\.1\n!\ncrypto ipsec transform-set TS esp-aes 256 esp-sha-hmac\n mode tunnel\n!\ncrypto map CMAP 10 ipsec-isakmp\n set peer 198\.51\.100\.1\n set security-association lifetime seconds 1800\n set transform-set TS\n set pfs group14\n match address 110\n!/);
  assert.ok(rc.indexOf('crypto map CMAP 10') < rc.indexOf('interface GigabitEthernet0/0'));
  assert.match(rc, /interface GigabitEthernet0\/1\n(?: .*\n)*? crypto map CMAP\n/);
  const net2 = createNetwork(net.toJSON());
  for (const d of ['R1', 'R2']) assert.equal(runningConfig(net2, net2.devices.get(d)), runningConfig(net, net.devices.get(d)));
  const r = pingIp(net2, 'PCA', '192.168.2.10', 4);
  assert.ok(r.includes('!'), r.join(''));
  assert.match(sh(net2, 'R1', 'show crypto ipsec sa'), /PFS \(Y\/N\): Y, DH group: group14[\s\S]*remaining key lifetime \(k\/sec\): \(4608000\/1800\)/);
});

test('ipsec: pfs mismatch (responder requires pfs) fails phase 2', () => {
  const net = built();
  cfg(net, 'R2', 'crypto map M2 10\nset pfs group5');
  assert.ok(!pingIp(net, 'PCA', '192.168.2.10', 4).includes('!'));
  assert.equal(sas(net, 'R1').length, 0);
  cfg(net, 'R1', 'crypto map CMAP 10\nset pfs group5');
  assert.ok(pingIp(net, 'PCA', '192.168.2.10', 4).includes('!'));
});

test('ipsec: show crypto isakmp policy / transform-set / map / session, license', () => {
  const net = built();
  pingIp(net, 'PCA', '192.168.2.10', 3);
  const pol = sh(net, 'R1', 'show crypto isakmp policy');
  assert.match(pol, /Protection suite of priority 10\n\tencryption algorithm:\tAES - Advanced Encryption Standard \(256 bit keys\)\.\n\thash algorithm:\t\tSecure Hash Standard 2 \(256 bit\)\n\tauthentication method:\tPre-Shared Key\n\tDiffie-Hellman group:\t#14 \(2048 bit\)\n\tlifetime:\t\t86400 seconds, no volume limit/);
  assert.match(pol, /Default protection suite/);
  assert.match(sh(net, 'R1', 'show crypto ipsec transform-set'), /Transform set TS: \{ esp-aes 256 esp-sha-hmac  \} \n   will negotiate = \{ Tunnel,  \},/);
  const map = sh(net, 'R1', 'show crypto map');
  assert.match(map, /Crypto Map IPv4 "CMAP" 10 ipsec-isakmp\n\tPeer = 198\.51\.100\.1\n\tExtended IP access list 110\n\t    access-list 110 permit ip 192\.168\.1\.0 0\.0\.0\.255 192\.168\.2\.0 0\.0\.0\.255/);
  assert.match(map, /Interfaces using crypto map CMAP:\n\t\tGigabitEthernet0\/1/);
  assert.match(sh(net, 'R1', 'show crypto session'), /Session status: UP-ACTIVE[\s\S]*IPSEC FLOW: permit ip 192\.168\.1\.0\/255\.255\.255\.0 192\.168\.2\.0\/255\.255\.255\.0/);
  // new crypto map entry note, prompts
  const t = openTerminal(net, 'R1');
  t.input('enable');
  t.input('conf t');
  assert.match(t.input('crypto map NEW 10 ipsec-isakmp'), /% NOTE: This new crypto map will remain disabled until a peer/);
  assert.equal(t.prompt(), 'R1(config-crypto-map)#');
  t.input('exit');
  t.input('crypto isakmp policy 20');
  assert.equal(t.prompt(), 'R1(config-isakmp)#');
  t.input('exit');
  t.input('crypto ipsec transform-set X esp-3des esp-md5-hmac');
  assert.equal(t.prompt(), 'R1(cfg-crypto-trans)#');
  t.input('exit');
  t.input('crypto ipsec profile P');
  assert.equal(t.prompt(), 'R1(ipsec-profile)#');
  t.input('exit');
  assert.match(t.input('crypto ipsec transform-set Y esp-aes esp-bogus'), /Invalid input/);
  // license
  assert.match(sh(net, 'R1', 'show version'), /^security\s+None/m);
  cfg(net, 'R1', 'license boot module c2900 technology-package securityk9');
  assert.match(sh(net, 'R1', 'show version'), /^security\s+securityk9\s+EvalRightToUse\s+securityk9/m);
  assert.match(sh(net, 'R1', 'show license'), /Feature: securityk9\n(?:.*\n)*?\s+License State: Active, In Use/);
});

test('ipsec: GRE tunnel carries OSPF (fix), and tunnel protection secures it', () => {
  const mk = (protect, opts = {}) => {
    const net = createNetwork();
    for (const n of ['R1', 'ISP', 'R2']) net.addDevice('router', n);
    net.connect('R1', 'GigabitEthernet0/0', 'ISP', 'GigabitEthernet0/0');
    net.connect('R2', 'GigabitEthernet0/0', 'ISP', 'GigabitEthernet0/1');
    cfg(net, 'ISP', 'int g0/0\nip address 10.1.1.2 255.255.255.252\nno shut\nint g0/1\nip address 10.2.2.2 255.255.255.252\nno shut');
    const side = (me, peer, tun, lo, ts) => `int g0/0
      ip address ${me} 255.255.255.252
      no shut
      int lo0
      ip address ${lo} 255.255.255.255
      ip route 0.0.0.0 0.0.0.0 ${me.replace(/\.1$/, '.2')}
      int tun0
      ip address ${tun} 255.255.255.252
      tunnel source g0/0
      tunnel destination ${peer}
      router ospf 1
      network 172.16.0.0 0.0.0.3 area 0
      network ${lo} 0.0.0.0 area 0
      ${protect ? `crypto isakmp policy 10
      encr aes
      authentication pre-share
      group 14
      crypto isakmp key k3y address ${peer}
      crypto ipsec transform-set TS ${ts}
      mode transport
      crypto ipsec profile PROF
      set transform-set TS
      int tun0
      ${opts.vti ? 'tunnel mode ipsec ipv4' : ''}
      tunnel protection ipsec profile PROF` : ''}`;
    cfg(net, 'R1', side('10.1.1.1', '10.2.2.1', '172.16.0.1', '1.1.1.1', 'esp-aes esp-sha-hmac'));
    cfg(net, 'R2', side('10.2.2.1', '10.1.1.1', '172.16.0.2', '2.2.2.2', opts.ts2 || 'esp-aes esp-sha-hmac'));
    return net;
  };
  const plain = mk(false);
  assert.match(sh(plain, 'R1', 'show ip ospf neighbor'), /2\.2\.2\.2\s+\d+\s+FULL\/\s*-\s+\S+\s+172\.16\.0\.2\s+Tunnel0/);
  assert.ok(pingIp(plain, 'R1', '2.2.2.2', 3).includes('!'));

  const prot = mk(true);
  assert.match(sh(prot, 'R1', 'show ip ospf neighbor'), /FULL/);
  assert.match(sh(prot, 'R1', 'show crypto isakmp sa'), /10\.2\.2\.1\s+10\.1\.1\.1\s+QM_IDLE/, 'protected tunnel brings IKE up with the interface');
  assert.ok(pingIp(prot, 'R1', '2.2.2.2', 3).includes('!'));
  const s = sh(prot, 'R1', 'show crypto ipsec sa');
  assert.match(s, /interface: Tunnel0\n    Crypto map tag: Tunnel0-head-0, local addr 10\.1\.1\.1/);
  assert.match(s, /local  ident \(addr\/mask\/prot\/port\): \(10\.1\.1\.1\/255\.255\.255\.255\/47\/0\)/);
  assert.match(s, /in use settings =\{Transport, \}/);
  assert.match(s, /#pkts encaps: [1-9]/);
  assert.match(runningConfig(prot, prot.devices.get('R1')), /interface Tunnel0\n(?: .*\n)*? tunnel destination 10\.2\.2\.1\n tunnel protection ipsec profile PROF\n/);

  const bad = mk(true, { ts2: 'esp-3des esp-sha-hmac' });
  assert.doesNotMatch(sh(bad, 'R1', 'show ip ospf neighbor'), /FULL/, 'transform-set mismatch: hellos never decrypt');
  assert.ok(!pingIp(bad, 'R1', '172.16.0.2', 3).includes('!'));

  // one side protected, other plain GRE: no adjacency
  const half = mk(false);
  cfg(half, 'R1', `crypto isakmp policy 10
    authentication pre-share
    crypto isakmp key k3y address 10.2.2.1
    crypto ipsec profile PROF
    int tun0
    tunnel protection ipsec profile PROF`);
  assert.doesNotMatch(sh(half, 'R1', 'show ip ospf neighbor'), /FULL/);

  const vti = mk(true, { vti: true });
  assert.match(sh(vti, 'R1', 'show ip ospf neighbor'), /FULL/);
  assert.ok(pingIp(vti, 'R1', '2.2.2.2', 3).includes('!'));
  const v = sh(vti, 'R1', 'show crypto ipsec sa');
  assert.match(v, /local  ident \(addr\/mask\/prot\/port\): \(0\.0\.0\.0\/0\.0\.0\.0\/0\/0\)/);
  assert.match(v, /in use settings =\{Tunnel, \}/);
  assert.match(sh(vti, 'R1', 'show run interface tun0'), / tunnel mode ipsec ipv4\n tunnel protection ipsec profile PROF/);
  // VTI on one side only: modes differ, no adjacency
  cfg(vti, 'R2', 'int tun0\ntunnel mode gre ip');
  assert.doesNotMatch(sh(vti, 'R1', 'show ip ospf neighbor'), /FULL/);
  // round trip of the protected tunnel
  const again = createNetwork(prot.toJSON());
  assert.match(sh(again, 'R1', 'show ip ospf neighbor'), /FULL/);
  assert.ok(pingIp(again, 'R1', '2.2.2.2', 3).includes('!'));
});

test('ipsec: grader ipsecSa check', () => {
  const net = built();
  const checks = [{ id: 's', type: 'ipsecSa', device: 'R1', peer: '198.51.100.1', minEncaps: 2, minDecaps: 1 }];
  assert.equal(grade(net, checks).percent, 0);
  pingIp(net, 'PCA', '192.168.2.10', 4);
  assert.equal(grade(net, checks).percent, 100);
  assert.equal(grade(net, [{ ...checks[0], peer: '9.9.9.9' }]).percent, 0);
});

// ---------------- labs: alternative answers and one-setting-removed ----------------
function solved(lab, overrides = {}) {
  const { json, solution } = buildLab(lab);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  applySolution(net, { ...solution, config: { ...solution.config, ...overrides } });
  return net;
}
const failedIds = (net, lab) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id);

test('lab ccnp-14: an alternative correct answer also scores 100%', () => {
  const alt = {
    HQ: `license boot module c2900 technology-package securityk9
      crypto isakmp policy 5
      encr aes 256
      hash sha256
      authentication pre-share
      group 14
      crypto isakmp key XocVpn2026 address 198.51.100.2
      crypto ipsec transform-set SITE esp-sha256-hmac esp-aes 256
      ip access-list extended TO-BRANCH
      permit ip 192.168.10.0 0.0.0.255 192.168.20.0 0.0.0.255
      crypto map VPN 100 ipsec-isakmp
      description to branch
      set peer 198.51.100.2
      set transform-set SITE
      match address TO-BRANCH
      interface GigabitEthernet0/1
      crypto map VPN
      ip access-list extended PAT
      deny ip 192.168.10.0 0.0.0.255 192.168.20.0 0.0.0.255
      permit ip 192.168.10.0 0.0.0.255 any
      no ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip nat inside source list PAT interface GigabitEthernet0/1 overload`,
    BRANCH: `license boot module c2900 technology-package securityk9
      crypto isakmp policy 200
      encryption aes 256
      hash sha256
      authentication pre-share
      group 14
      crypto isakmp key XocVpn2026 address 203.0.113.2
      crypto ipsec transform-set X esp-aes 256 esp-sha256-hmac
      ip access-list extended TO-HQ
      permit ip 192.168.20.0 0.0.0.255 192.168.10.0 0.0.0.255
      crypto map VPN 100 ipsec-isakmp
      set peer 203.0.113.2
      set transform-set X
      match address TO-HQ
      interface GigabitEthernet0/1
      crypto map VPN
      ip access-list extended PAT
      deny ip 192.168.20.0 0.0.0.255 192.168.10.0 0.0.0.255
      permit ip 192.168.20.0 0.0.0.255 any
      no ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip nat inside source list PAT interface GigabitEthernet0/1 overload
      ip access-list extended OUTSIDE-IN
      permit udp any any eq isakmp
      permit esp any any`,
  };
  const net = solved(lab14, alt);
  assert.deepEqual(failedIds(net, lab14), []);
  // the VPN may also be brought up from the branch side first
  const net2 = solved(lab14);
  pingIp(net2, 'PC-BR', '192.168.10.10', 3);
  assert.deepEqual(failedIds(net2, lab14), []);
});

test('lab ccnp-14: removing one key setting fails the matching checks', () => {
  const sol = lab14.solution.config;
  const without = (dev, re, extra = '') => ({ [dev]: sol[dev].split('\n').filter((l) => !re.test(l.trim())).join('\n') + (extra ? `\n${extra}` : '') });
  // no NAT exemption: VPN traffic is translated and never encrypted
  let f = failedIds(solved(lab14, without('HQ', /^access-list 120 deny/)), lab14);
  for (const id of ['vpn-hq-br', 'sa-hq']) assert.ok(f.includes(id), `no exemption: ${f}`);
  assert.ok(!f.includes('web-hq'));
  // ESP not allowed in OUTSIDE-IN
  f = failedIds(solved(lab14, without('BRANCH', /^permit esp/)), lab14);
  for (const id of ['vpn-hq-br', 'vpn-br-hq', 'sa-br']) assert.ok(f.includes(id), `no esp: ${f}`);
  // ISAKMP not allowed in OUTSIDE-IN
  f = failedIds(solved(lab14, without('BRANCH', /^permit udp/)), lab14);
  for (const id of ['vpn-hq-br', 'ike-hq']) assert.ok(f.includes(id), `no isakmp: ${f}`);
  // crypto map not applied on HQ
  f = failedIds(solved(lab14, without('HQ', /^crypto map HQ-MAP$/)), lab14);
  for (const id of ['vpn-hq-br', 'map-hq', 'sa-hq']) assert.ok(f.includes(id), `no map: ${f}`);
  // DH group differs on BRANCH
  f = failedIds(solved(lab14, without('BRANCH', /^group 14$/, 'crypto isakmp policy 10\ngroup 5')), lab14);
  for (const id of ['vpn-hq-br', 'ike-hq', 'p1-br']) assert.ok(f.includes(id), `group: ${f}`);
  // wrong transform on BRANCH
  f = failedIds(solved(lab14, without('BRANCH', /^crypto ipsec transform-set/, 'crypto ipsec transform-set BR-TS esp-aes 256 esp-sha-hmac')), lab14);
  for (const id of ['vpn-hq-br', 'sa-hq', 'p2']) assert.ok(f.includes(id), `transform: ${f}`);
  // license
  f = failedIds(solved(lab14, without('HQ', /^license/)), lab14);
  assert.deepEqual(f, ['lic-hq']);
  // OUTSIDE-IN removed instead of extended
  f = failedIds(solved(lab14, { BRANCH: sol.BRANCH + '\ninterface GigabitEthernet0/1\nno ip access-group OUTSIDE-IN in' }), lab14);
  assert.ok(f.includes('acl-kept'));
});

test('lab ccnp-15: an alternative correct answer also scores 100%', () => {
  const side = (me, peer, tunIp, lan) => `crypto isakmp policy 1
    authentication pre-share
    encryption aes 256
    group 14
    crypto isakmp key Gre0verIpsec address ${peer}
    crypto ipsec transform-set T esp-aes 256 esp-sha-hmac
    mode transport
    crypto ipsec profile VPN
    set transform-set T
    interface Tunnel0
    ip address ${tunIp} 255.255.255.252
    tunnel source ${me}
    tunnel destination ${peer}
    tunnel protection ipsec profile VPN
    ip ospf 1 area 0
    interface GigabitEthernet0/0
    ip ospf 1 area 0
    router ospf 1
    passive-interface GigabitEthernet0/0`;
  const net = solved(lab15, {
    HQ: side('203.0.113.2', '198.51.100.2', '172.16.12.1'),
    BRANCH: side('198.51.100.2', '203.0.113.2', '172.16.12.2'),
  });
  assert.deepEqual(failedIds(net, lab15), []);
});

test('lab ccnp-15: removing one key setting fails the matching checks', () => {
  const sol = lab15.solution.config;
  const without = (dev, re, extra = '') => ({ [dev]: sol[dev].split('\n').filter((l) => !re.test(l.trim())).join('\n') + (extra ? `\n${extra}` : '') });
  let f = failedIds(solved(lab15, without('BRANCH', /^tunnel protection/)), lab15);
  for (const id of ['ping', 'ospf-hq', 'route-hq', 'prot-br']) assert.ok(f.includes(id), `no protection: ${f}`);
  f = failedIds(solved(lab15, without('BRANCH', /^mode transport$/)), lab15);
  for (const id of ['ping', 'ospf-hq', 'sa']) assert.ok(f.includes(id), `mode mismatch: ${f}`);
  f = failedIds(solved(lab15, without('HQ', /^network 10\.1\.10\.0/)), lab15);
  assert.ok(f.includes('route-br') && f.includes('ping'), `no LAN in OSPF: ${f}`);
  f = failedIds(solved(lab15, without('HQ', /^crypto isakmp key/, 'crypto isakmp key wrong address 198.51.100.2')), lab15);
  for (const id of ['ping', 'ospf-hq', 'ike']) assert.ok(f.includes(id), `key: ${f}`);
  f = failedIds(solved(lab15, { HQ: sol.HQ + '\nrouter ospf 1\nnetwork 203.0.113.0 0.0.0.3 area 0', BRANCH: sol.BRANCH + '\nrouter ospf 1\nnetwork 198.51.100.0 0.0.0.3 area 0' }), lab15);
  assert.ok(f.includes('no-recursion') || f.includes('ospf-hq'), `underlay in OSPF: ${f}`);
});


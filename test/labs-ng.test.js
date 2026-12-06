// [labs-ng] NG troubleshooting drills ng-d01 … ng-d20 (content-pack/ng-drills/chapters/D-*.md).
// Every drill starts from a solved base lab with one injected fault (tools/lab-kit.mjs drill()).
// For each drill:
//   (0) the saved start state (after save/load) fails exactly the checks listed in the drill file,
//   (a) a fix written differently from the reference fix scores 100% and survives save/load,
//   (b) wrong or partial fixes leave exactly the expected checks failing.
// The start state is graded once before any fix, like a learner reproducing the symptom
// (this matters for D-19: the first frame from PC-ACC2 after loading puts Fa0/2 back into err-disabled).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, configure, setHost } from '../tools/lab-kit.mjs';

const dir = new URL('../labs/src/', import.meta.url);
const LABS = {};
for (const f of readdirSync(dir).filter((x) => /^ng-d\d\d-.*\.mjs$/.test(x))) {
  const lab = (await import(new URL(f, dir).href)).default;
  LABS[lab.id] = lab;
}

const failed = (net, id) => grade(net, LABS[id].checks).results.filter((r) => !r.ok).map((r) => r.id).sort();

// the drill as the learner gets it: lab file saved, loaded, symptom reproduced once by grading
function start(id) {
  const { json } = buildLab(LABS[id]);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  return { net, fails: failed(net, id) };
}

// steps: ['DEV', 'config lines'] | ['DEV', ['exec', 'commands']] | { host: 'PC', o: {...setHost} }
function play(net, steps) {
  for (const st of steps) {
    if (st.host) setHost(net, st.host, st.o);
    else if (Array.isArray(st[1])) runCommands(net, st[0], st[1]);
    else configure(net, st[0], st[1]);
  }
  return net;
}

function checkDrill(id, { fails, alt, wrong }) {
  test(`${id}: saved start state fails ${fails.join(', ')}`, () => {
    assert.ok(LABS[id], `lab ${id} not found`);
    assert.equal(LABS[id].track, 'NG 장애 처리');
    assert.match(LABS[id].title, /^NG D-\d\d — /);
    assert.deepEqual(start(id).fails, [...fails].sort());
  });
  test(`${id}: alternative fix scores 100% and survives reload`, () => {
    const net = play(start(id).net, alt);
    assert.deepEqual(failed(net, id), [], 'alternative fix');
    assert.deepEqual(failed(createNetwork(JSON.parse(JSON.stringify(net.toJSON()))), id), [], 'after reload');
  });
  for (const w of wrong) {
    test(`${id}: wrong fix "${w.name}" leaves ${w.fails.join(', ') || 'nothing'} failing`, () => {
      assert.deepEqual(failed(play(start(id).net, w.steps), id), [...w.fails].sort());
    });
  }
}

// ---------------------------------------------------------------- D-01 access VLAN
checkDrill('ng-d01-access-vlan', {
  fails: ['vlan-as2', 'ping-account'],
  alt: [['AS2', 'interface range fa0/12\n switchport mode access\n switchport access vlan 30']],
  wrong: [
    { name: 'voice VLAN 50 instead of 30', steps: [['AS2', 'interface fa0/12\n switchport access vlan 50']], fails: ['vlan-as2', 'ping-account'] },
    { name: 'moves PC-W2 (AS1 Fa0/12) into VLAN 20 to match', steps: [['AS1', 'interface fa0/12\n switchport access vlan 20']], fails: ['vlan-as2'] },
  ],
});

// ---------------------------------------------------------------- D-02 trunk allowed list
checkDrill('ng-d02-trunk-allowed', {
  fails: ['p-guest', 'p-guest-lab'],
  alt: [['SW-A', 'interface g0/2\n switchport trunk allowed vlan add 40']],
  wrong: [
    { name: 'adds VLAN 40 on SW-B (the side that already allows all)', steps: [['SW-B', 'interface g0/2\n switchport trunk allowed vlan add 40']], fails: ['p-guest', 'p-guest-lab'] },
    { name: 'rewrites the list as 20,30,40 (drops native 99)', steps: [['SW-A', 'interface g0/2\n switchport trunk allowed vlan 20,30,40']], fails: ['p-mgmt'] },
  ],
});

// ---------------------------------------------------------------- D-03 native VLAN
checkDrill('ng-d03-native-vlan', {
  fails: ['p-mgmt', 'native-b'],
  alt: [['SW-B', 'interface range g0/2\n switchport mode trunk\n switchport trunk native vlan 99']],
  wrong: [
    { name: 'native VLAN 30 on SW-B', steps: [['SW-B', 'interface g0/2\n switchport trunk native vlan 30']], fails: ['p-mgmt', 'native-b'] }, // frames leaking into VLAN 30 reach the router, which proxy-ARPs and routes them (IOS default)
    { name: 'SW-A side changed to native 1 to match', steps: [['SW-A', 'interface g0/2\n no switchport trunk native vlan 99']], fails: ['native-a2', 'native-b'] },
  ],
});

// ---------------------------------------------------------------- D-04 EtherChannel mode
checkDrill('ng-d04-etherchannel-mode', {
  fails: ['po1-hub', 'po1-lib', 'trunk-po1', 'p-t', 'p-s'],
  alt: [['HUB', 'interface fa0/21\n channel-group 1 mode active\ninterface fa0/22\n channel-group 1 mode active']],
  wrong: [
    { name: 'LIB-SW changed to active instead (design says passive)', steps: [['LIB-SW', 'interface range fa0/21 - 22\n channel-group 1 mode active']], fails: ['mode-lacp'] },
    { name: 'only Fa0/21 back to active', steps: [['HUB', 'interface fa0/21\n channel-group 1 mode active']], fails: ['po1-hub', 'po1-lib'] },
  ],
});

// ---------------------------------------------------------------- D-05 STP root
checkDrill('ng-d05-stp-root', {
  fails: ['root200', 'root201', 'blk200', 'blk201', 'core-link'],
  alt: [['LINE-1', 'spanning-tree vlan 200 priority 32768\nspanning-tree vlan 201 priority 32768']],
  wrong: [
    { name: 'priority removed for VLAN 200 only', steps: [['LINE-1', 'no spanning-tree vlan 200 priority']], fails: ['root201', 'blk201'] },
    { name: 'LINE-1 priority 28672 (same as the backup roots: roots right, wrong ports blocked)', steps: [['LINE-1', 'spanning-tree vlan 200,201 priority 28672']], fails: ['blk200', 'blk201'] },
  ],
});

// ---------------------------------------------------------------- D-06 default gateway
checkDrill('ng-d06-default-gateway', {
  fails: ['p-inter', 'p-out', 'gw-sales'],
  alt: [{ host: 'PC-SALES', o: { ip: '10.20.10.20/24', gw: '10.20.10.1', dns: '10.20.100.53' } }],
  wrong: [
    { name: 'gateway of another VLAN (10.20.20.1)', steps: [{ host: 'PC-SALES', o: { ip: '10.20.10.20/24', gw: '10.20.20.1' } }], fails: ['gw-sales'] }, // the router proxy-ARPs for 10.20.20.1 (IOS default): traffic flows, the gateway check fails
    { name: 'CORE1 Vlan10 moved to .254 to match the PC', steps: [['CORE1', 'interface vlan 10\n ip address 10.20.10.254 255.255.255.0']], fails: ['gw-sales'] },
  ],
});

// ---------------------------------------------------------------- D-07 static next hop
checkDrill('ng-d07-static-next-hop', {
  fails: ['hr-staff', 'route-hr'],
  alt: [['CORE', 'ip route 10.20.30.0 255.255.255.0 GigabitEthernet0/2 10.255.0.2\nno ip route 10.20.30.0 255.255.255.0 10.255.0.6']],
  wrong: [
    { name: 'wrong route removed, nothing added', steps: [['CORE', 'no ip route 10.20.30.0 255.255.255.0 10.255.0.6']], fails: ['hr-staff', 'route-hr'] },
    { name: 'next hop = CORE own address 10.255.0.1', steps: [['CORE', 'no ip route 10.20.30.0 255.255.255.0 10.255.0.6\nip route 10.20.30.0 255.255.255.0 10.255.0.1']], fails: ['hr-staff', 'route-hr'] },
  ],
});

// ---------------------------------------------------------------- D-08 OSPF area
checkDrill('ng-d08-ospf-area', {
  fails: ['nbr-north', 'nbr-edge', 'bdr', 'cost', 'default', 'ping-n-s', 'ping-s-inet'],
  alt: [['SOUTH', 'router ospf 20\n no network 10.255.0.0 0.0.0.15 area 1\n network 10.255.0.2 0.0.0.0 area 0']],
  wrong: [
    { name: 'area 1 statement removed, area 0 not added', steps: [['SOUTH', 'router ospf 20\n no network 10.255.0.0 0.0.0.15 area 1']], fails: ['nbr-north', 'nbr-edge', 'bdr', 'cost', 'default', 'ping-n-s', 'ping-s-inet'] },
    { name: 'SOUTH LAN statement put into area 0 instead', steps: [['SOUTH', 'router ospf 20\n network 10.20.20.0 0.0.0.255 area 0']], fails: ['nbr-north', 'nbr-edge', 'bdr', 'cost', 'default', 'ping-n-s', 'ping-s-inet'] },
  ],
});

// ---------------------------------------------------------------- D-09 OSPF timers
checkDrill('ng-d09-ospf-timers', {
  fails: ['nbr-north', 'nbr-edge', 'dr', 'bdr', 'edge-drother', 'default', 'ping-s-inet'],
  alt: [['EDGE', 'interface g0/0\n ip ospf hello-interval 10']],
  wrong: [
    { name: 'dead interval set back to 40, hello still 5', steps: [['EDGE', 'interface g0/0\n ip ospf dead-interval 40']], fails: ['nbr-north', 'nbr-edge', 'dr', 'bdr', 'edge-drother', 'default', 'ping-s-inet'] },
    { name: 'hello 5 on NORTH only', steps: [['NORTH', 'interface g0/0\n ip ospf hello-interval 5']], fails: ['nbr-north', 'nbr-edge', 'bdr', 'cost', 'default', 'ping-n-s', 'ping-s-inet'] },
  ],
});

// ---------------------------------------------------------------- D-10 passive-interface
checkDrill('ng-d10-ospf-passive', {
  fails: ['nbr-north', 'nbr-edge', 'dr', 'bdr', 'edge-drother', 'cost', 'ping-n-s'],
  alt: [['NORTH', 'router ospf 20\n no passive-interface default\n passive-interface GigabitEthernet0/1']],
  wrong: [
    { name: 'passive-interface default removed (LAN no longer passive)', steps: [['NORTH', 'router ospf 20\n no passive-interface default']], fails: ['passive'] },
    { name: 'exception made for the LAN interface instead', steps: [['NORTH', 'router ospf 20\n no passive-interface GigabitEthernet0/1']], fails: ['nbr-north', 'nbr-edge', 'dr', 'bdr', 'edge-drother', 'passive', 'cost', 'ping-n-s'] },
  ],
});

// ---------------------------------------------------------------- D-11 HSRP preempt
{
  const flap = [['GW-A', 'interface g0/1\n shutdown'], ['GW-A', 'interface g0/1\n no shutdown']];
  checkDrill('ng-d11-hsrp-preempt', {
    fails: ['a-active', 'a-reclaim'],
    // reproduce first (GW-B becomes Active and stays), then fix: GW-A takes Active back at once
    alt: [...flap, ['GW-A', 'interface g0/0\n standby 10 preempt']],
    wrong: [
      { name: 'priority raised to 200 without preempt', steps: [...flap, ['GW-A', 'interface g0/0\n standby 10 priority 200']], fails: ['a-active', 'b-standby', 'a-reclaim'] },
      { name: 'preempt added on GW-B only', steps: [['GW-B', 'interface g0/0\n standby 10 preempt']], fails: ['a-active', 'a-reclaim'] },
    ],
  });
}

test('ng-d11-hsrp-preempt: after reproducing, GW-B is Active and the learner network keeps it until preempt is set', () => {
  const { net } = start('ng-d11-hsrp-preempt');
  play(net, [['GW-A', 'interface g0/1\n shutdown'], ['GW-A', 'interface g0/1\n no shutdown']]);
  assert.match(runCommands(net, 'GW-B', ['show standby brief']), /Gi0\/0\s+10\s+120 P Active/);
  assert.match(runCommands(net, 'GW-A', ['show standby brief']), /Gi0\/0\s+10\s+150\s+Standby/);
});

// ---------------------------------------------------------------- D-12 DHCP relay
checkDrill('ng-d12-dhcp-relay', {
  fails: ['helper', 'b1', 'b2', 'b1-range', 'dns'],
  alt: [['GW', 'interface g0/1\n ip helper-address 10.20.100.5'], ['PC-B2', ['ipconfig /renew']], ['PC-B1', ['ipconfig /renew']]],
  wrong: [
    { name: 'helper points at the GW server-side address', steps: [['GW', 'interface g0/1\n ip helper-address 10.20.100.1'], ['PC-B1', ['ipconfig /renew']], ['PC-B2', ['ipconfig /renew']]], fails: ['helper', 'b1', 'b2', 'b1-range', 'dns'] },
    { name: 'helper put on the LAN-A interface', steps: [['GW', 'interface g0/0\n ip helper-address 10.20.100.5'], ['PC-B1', ['ipconfig /renew']], ['PC-B2', ['ipconfig /renew']]], fails: ['helper', 'b1', 'b2', 'b1-range', 'dns'] },
  ],
});

// ---------------------------------------------------------------- D-13 DHCP excluded range
checkDrill('ng-d13-dhcp-excluded', {
  fails: ['excl', 'binding', 'prn-web'],
  alt: [
    ['PC-A2', ['ipconfig /release']],
    ['PC-A1', ['ipconfig /release']],
    ['GW', 'ip dhcp excluded-address 10.20.10.1 10.20.10.20'],
    ['GW', ['clear ip dhcp binding 10.20.10.2', 'clear ip dhcp binding 10.20.10.3']],
    ['PC-A1', ['ipconfig /renew']],
    ['PC-A2', ['ipconfig /renew']],
  ],
  wrong: [
    { name: 'excluded range restored, leases left as they are', steps: [['GW', 'ip dhcp excluded-address 10.20.10.1 10.20.10.20'], ['PC-A1', ['ipconfig /renew']], ['PC-A2', ['ipconfig /renew']]], fails: ['binding', 'prn-web'] },
    { name: 'excluded range 1-10 only', steps: [['GW', 'ip dhcp excluded-address 10.20.10.1 10.20.10.10'], ['GW', ['clear ip dhcp binding *']], ['PC-A1', ['ipconfig /release', 'ipconfig /renew']], ['PC-A2', ['ipconfig /release', 'ipconfig /renew']]], fails: ['excl', 'binding'] },
  ],
});

// ---------------------------------------------------------------- D-14 NAT inside/outside
checkDrill('ng-d14-nat-inside-outside', {
  fails: ['inside', 'outside', 'ping-pc1', 'ping-pc2', 'pat-xlate', 'inbound'],
  alt: [['BORDER', 'interface g0/1\n no ip nat inside\n ip nat outside'], ['BORDER', 'interface g0/0\n no ip nat outside\n ip nat inside']],
  wrong: [
    { name: 'only Gi0/0 put back to inside', steps: [['BORDER', 'interface g0/0\n no ip nat outside\n ip nat inside']], fails: ['outside', 'ping-pc1', 'ping-pc2', 'pat-xlate', 'inbound'] },
    { name: 'NAT removed from Gi0/1 altogether', steps: [['BORDER', 'interface g0/0\n no ip nat outside\n ip nat inside\ninterface g0/1\n no ip nat inside']], fails: ['outside', 'ping-pc1', 'ping-pc2', 'pat-xlate', 'inbound'] },
  ],
});

// ---------------------------------------------------------------- D-15 DNS server option
checkDrill('ng-d15-dns-server', {
  fails: ['a1-dns', 'a1-name'],
  alt: [['GW', 'ip dhcp pool FLOOR1\n no dns-server\n dns-server 10.20.100.5'], ['PC-A1', ['ipconfig /release', 'ipconfig /renew']], ['PC-A2', ['ipconfig /release', 'ipconfig /renew']]],
  wrong: [
    { name: 'pool fixed but PCs not renewed', steps: [['GW', 'ip dhcp pool FLOOR1\n no dns-server 10.20.100.6\n dns-server 10.20.100.5']], fails: ['a1-dns', 'a1-name'] },
    { name: 'typo 10.20.100.50', steps: [['GW', 'ip dhcp pool FLOOR1\n no dns-server 10.20.100.6\n dns-server 10.20.100.50'], ['PC-A1', ['ipconfig /renew']], ['PC-A2', ['ipconfig /renew']]], fails: ['a1-dns', 'a1-name'] },
  ],
});

// ---------------------------------------------------------------- D-16 GRE destination
checkDrill('ng-d16-gre-tunnel', {
  fails: ['tunnel-ping', 'pc-pc', 'pc-pc2'],
  alt: [['BR', 'interface Tunnel0\n no tunnel destination\n tunnel destination 203.0.113.2']],
  wrong: [
    { name: 'destination = ISP side of HQ link (203.0.113.1)', steps: [['BR', 'interface Tunnel0\n tunnel destination 203.0.113.1']], fails: ['tunnel-ping', 'pc-pc', 'pc-pc2'] },
    { name: 'HQ changed to point at the wrong address too', steps: [['HQ', 'interface Tunnel0\n tunnel destination 203.0.113.20']], fails: ['tunnel-ping', 'pc-pc', 'pc-pc2'] },
  ],
});

// ---------------------------------------------------------------- D-17 ACL order
const SRV_POLICY = `no ip access-list extended SRV-POLICY
ip access-list extended SRV-POLICY
 permit tcp any 10.20.100.0 0.0.0.255 eq 80
 permit tcp any 10.20.100.0 0.0.0.255 eq 443
 permit udp any host 10.20.100.53 eq 53
 deny icmp any 10.20.100.0 0.0.0.255
 deny ip any 10.20.100.0 0.0.0.255
 permit ip any any`;
checkDrill('ng-d17-acl-order', {
  fails: ['dns-ok', 'staff-web', 'guest-web'],
  alt: [['CORE', SRV_POLICY]],
  wrong: [
    { name: '"no deny ip any 10.20.100.0 …" removes both deny lines', steps: [['CORE', 'ip access-list extended SRV-POLICY\n no deny ip any 10.20.100.0 0.0.0.255']], fails: ['srv-icmp-staff', 'srv-icmp-guest'] },
    { name: 'the original deny (seq 50) removed, new line kept', steps: [['CORE', 'ip access-list extended SRV-POLICY\n no 50']], fails: ['dns-ok', 'staff-web', 'guest-web'] },
  ],
});

test('ng-d17-acl-order: the injected line shows up as sequence 10 after loading (no sequence numbers in running-config)', () => {
  const { net } = start('ng-d17-acl-order');
  assert.match(runCommands(net, 'CORE', ['show access-lists SRV-POLICY']), /^\s+10 deny ip any 10\.20\.100\.0 0\.0\.0\.255/m);
});

// ---------------------------------------------------------------- D-18 ACL direction
checkDrill('ng-d18-acl-direction', {
  fails: ['std-applied', 'hr-guest', 'no-in'],
  alt: [['SRVGW', 'interface g0/1\n ip access-group 15 out'], ['SRVGW', 'interface g0/1\n no ip access-group 15 in']],
  wrong: [
    { name: 'out added, in left in place', steps: [['SRVGW', 'interface g0/1\n ip access-group 15 out']], fails: ['no-in'] },
    { name: 'in removed, out not added', steps: [['SRVGW', 'interface g0/1\n no ip access-group 15 in']], fails: ['std-applied', 'hr-guest'] },
  ],
});

// ---------------------------------------------------------------- D-19 port security
checkDrill('ng-d19-port-security', {
  fails: ['p-acc2', 'st-acc2', 'old-acc2'],
  alt: [['OFFICE-SW', ['clear port-security sticky interface fa0/2']], ['OFFICE-SW', 'interface fa0/2\n shutdown'], ['OFFICE-SW', 'interface fa0/2\n no shutdown']],
  wrong: [
    { name: 'port bounced, wrong sticky MAC kept', steps: [['OFFICE-SW', 'interface fa0/2\n shutdown\n no shutdown']], fails: ['p-acc2', 'st-acc2', 'old-acc2'] },
    { name: 'sticky MAC removed, port left err-disabled', steps: [['OFFICE-SW', 'interface fa0/2\n no switchport port-security mac-address sticky 0019.e8a7.3c42']], fails: ['p-acc2', 'st-acc2'] },
  ],
});

// ---------------------------------------------------------------- D-20 DHCP snooping trust
checkDrill('ng-d20-dhcp-snooping-trust', {
  fails: ['trust', 'ip-pc01', 'ip-pc02', 'ip-pc03', 'binding', 'p-pc01', 'p-pc03'],
  alt: [['CLASS-SW', 'interface g0/1\n ip dhcp snooping trust'], ['PC-03', ['ipconfig /release', 'ipconfig /renew']], ['PC-02', ['ipconfig /release', 'ipconfig /renew']], ['PC-01', ['ipconfig /release', 'ipconfig /renew']]],
  wrong: [
    { name: 'ROGUE port Fa0/7 trusted instead', steps: [['CLASS-SW', 'interface fa0/7\n ip dhcp snooping trust'], ['PC-01', ['ipconfig /renew']], ['PC-02', ['ipconfig /renew']], ['PC-03', ['ipconfig /renew']]], fails: ['trust', 'untrusted-rogue', 'ip-pc01', 'ip-pc02', 'ip-pc03', 'p-pc01', 'p-pc03'] },
    { name: 'trust restored without a manual renew (PCs on APIPA retry by themselves, so this is not wrong)', steps: [['CLASS-SW', 'interface g0/1\n ip dhcp snooping trust']], fails: [] },
  ],
});

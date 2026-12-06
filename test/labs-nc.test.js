// [labs-nc] Content-pack checks for the new NC labs (nc-01b … nc-12b, nc-final-a/b):
//  (a) an independent solution written from the task text (other command forms, order or values the task allows)
//      must score 100% and survive save/load;
//  (b) wrong answers that leave out or change one key setting must fail exactly the checks tied to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, configure, setHost } from '../tools/lab-kit.mjs';

const IDS = ['nc-01b-areas', 'nc-02b-busan-nssa', 'nc-03b-acquired-eigrp-ts', 'nc-04b-redist-feedback', 'nc-05b-dual-isp', 'nc-05c-bgp-neighbor-ts',
  'nc-06b-med-notransit', 'nc-07b-rr-ts', 'nc-08b-sla-default', 'nc-09b-partner-vrf', 'nc-10c-mst-region-ts', 'nc-11b-ipv6-exit',
  'nc-12b-three-site-voice', 'nc-final-a-igp', 'nc-final-b-edge'];
const LABS = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, (await import(`../labs/src/${id}.mjs`)).default])));

// steps: ['DEV', 'config lines'] | ['DEV', ['exec', 'commands']] | { host: 'PC', o: {...} }
function play(net, steps) {
  for (const st of steps) {
    if (st.host) setHost(net, st.host, st.o);
    else if (Array.isArray(st[1])) runCommands(net, st[0], st[1]);
    else configure(net, st[0], st[1]);
  }
}
function solve(id, steps) {
  const { json } = buildLab(LABS[id]);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  play(net, steps);
  return net;
}
const failed = (net, id) => grade(net, LABS[id].checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
// the reference solution as steps
const ref = (id) => Object.entries(LABS[id].solution.config).map(([d, t]) => [d, t]);
function edit(steps, dev, from, to) {
  let hit = false;
  const out = steps.map((st) => {
    if (st.host || st[0] !== dev || Array.isArray(st[1]) || !st[1].includes(from)) return st;
    hit = true;
    return [st[0], st[1].replace(from, to)];
  });
  if (!hit) throw new Error(`edit: "${from}" not found for ${dev}`);
  return out;
}
const drop = (steps, dev, text) => edit(steps, dev, text, '');
const without = (steps, dev) => steps.filter((st) => st.host || st[0] !== dev);

function checkLab(id, alt, broken) {
  test(`${id}: independent solution scores 100% and survives reload`, () => {
    const net = solve(id, alt);
    assert.deepEqual(failed(net, id), [], 'independent solution');
    assert.deepEqual(failed(createNetwork(net.toJSON()), id), [], 'after reload');
  });
  for (const b of broken) {
    test(`${id}: wrong answer "${b.name}" fails only ${b.fails.join(', ')}`, () => {
      assert.deepEqual(failed(solve(id, b.steps), id), [...b.fails].sort());
    });
  }
}

// ---------------------------------------------------------------- nc-01b 영역 나누기
// ---------------------------------------------------------------- nc-01b 영역 나누기
{
  const id = 'nc-01b-areas';
  const alt = [
    ['DJ-R1', `no router ospf 1
      router ospf 1
      router-id 10.0.60.1
      area 60 stub
      network 0.0.0.0 255.255.255.255 area 60
      passive-interface GigabitEthernet0/1`],
    ['HQ-R1', `router ospf 1
      area 60 default-cost 50
      area 60 stub no-summary
      no network 10.255.0.4 0.0.0.3 area 0
      network 10.255.0.5 0.0.0.0 area 60`],
    ['DC-R1', `no router ospf 1
      router ospf 1
      router-id 10.0.40.1
      network 0.0.0.0 255.255.255.255 area 40`],
    ['HQ-D1', `router ospf 1
      area 40 range 10.40.0.0 255.255.0.0
      no network 10.255.0.8 0.0.0.3 area 0
      network 10.255.0.9 0.0.0.0 area 40`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: '영역 60을 stub로만(no-summary 없음)', steps: edit(r, 'HQ-R1', 'area 60 stub no-summary', 'area 60 stub'), fails: ['dj-only'] },
    { name: 'default-cost 없음', steps: drop(r, 'HQ-R1', 'area 60 default-cost 50'), fails: ['dj-cost'] },
    { name: 'area 40 range 없음', steps: drop(r, 'HQ-D1', 'area 40 range 10.40.0.0 255.255.0.0'), fails: ['summary', 'no-specific'] },
    { name: 'DJ-R1만 stub(ABR는 stub 아님)', steps: drop(r, 'HQ-R1', 'area 60 stub no-summary'), fails: ['nbr-dj', 'dj-default', 'dj-only', 'dj-cost', 'ping-dj', 'ping-srv'] },
  ]);
}

// ---------------------------------------------------------------- nc-02b 부산 NSSA
{
  const id = 'nc-02b-busan-nssa';
  const alt = [
    ['BS-R2', `router ospf 1
      no area 30 stub
      area 30 nssa no-summary
      summary-address 10.30.200.0 255.255.254.0
      redistribute static subnets
      exit
      ip route 10.30.201.0 255.255.255.0 GigabitEthernet0/1 10.255.0.22
      ip route 10.30.200.0 255.255.255.0 GigabitEthernet0/1 10.255.0.22`],
    ['BS-R1', `router ospf 1
      no area 30 stub
      area 30 nssa no-summary`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    // a router inside a stub area originates no type-5, so the facility networks never reach area 0
    { name: 'stub 영역 그대로 재분배', steps: edit(edit(r, 'BS-R1', 'area 30 nssa no-summary', 'area 30 stub no-summary'), 'BS-R2', 'area 30 nssa', 'area 30 stub'), fails: ['nssa-cfg', 'n2', 'e2', 'ping-200', 'ping-201'] },
    { name: 'ABR에 no-summary 없음', steps: edit(r, 'BS-R1', 'area 30 nssa no-summary', 'area 30 nssa'), fails: ['nssa-cfg', 'bs2-default', 'bs2-only'] },
    { name: 'summary-address 없음', steps: drop(r, 'BS-R2', 'summary-address 10.30.200.0 255.255.254.0'), fails: ['n2', 'e2', 'no-24', 'bs1-no-24'] },
  ]);
}

// ---------------------------------------------------------------- nc-03b 인수 회사 EIGRP 진단
{
  const id = 'nc-03b-acquired-eigrp-ts';
  const alt = [
    ['AQ-R4', `router eigrp 50
      network 10.50.23.1 0.0.0.0
      no passive-interface GigabitEthernet0/0`],
    ['AQ-R3', `key chain AQ-KEY
      no key 1
      key 1
      key-string Aq50-Link`],
    ['AQ-R2', `router eigrp 50
      network 10.0.0.0 0.255.255.255
      passive-interface GigabitEthernet0/1
      exit
      no router eigrp 55`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: '양쪽 인증을 지워서 해결', steps: [...without(r, 'AQ-R3'), ['AQ-R1', 'interface g0/1\nno ip authentication mode eigrp 50 md5'], ['AQ-R3', 'interface g0/0\nno ip authentication mode eigrp 50 md5']], fails: ['auth-r1', 'auth-r3'] },
    { name: 'AQ-R4 지점 LAN network 누락', steps: drop(r, 'AQ-R4', 'network 10.50.23.0 0.0.0.255'), fails: ['rt-23', 'ping-4', 'ping-24'] },
    { name: 'AQ-R2에 AS 55를 남겨 둠', steps: drop(r, 'AQ-R2', 'no router eigrp 55'), fails: ['as50'] },
  ]);
}

// ---------------------------------------------------------------- nc-04b 되먹임과 거리
{
  const id = 'nc-04b-redist-feedback';
  const alt = [
    ['AQ-B2', 'router ospf 1\ndistance ospf intra-area 110 inter-area 110 external 180'],
    ['AQ-B1', 'router ospf 1\ndistance ospf external 175'],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'AQ-B1에만 적용', steps: without(r, 'AQ-B2'), fails: ['b2-ad', 'b2-dex', 'b2-trace'] },
    { name: 'AQ-B2에만 적용(먼저 배운 AQ-B1이 나중에 AQ-B2의 E2를 고름)', steps: without(r, 'AQ-B1'), fails: ['b1-dex'] },
    { name: 'EIGRP 외부 거리를 105로 낮춤', steps: [['AQ-B1', 'router eigrp 50\ndistance eigrp 90 105'], ['AQ-B2', 'router eigrp 50\ndistance eigrp 90 105']], fails: ['b2-ad'] },
    { name: 'OSPF 전체 거리를 171로', steps: [['AQ-B1', 'router ospf 1\ndistance ospf intra-area 171 inter-area 171 external 171'], ['AQ-B2', 'router ospf 1\ndistance ospf intra-area 171 inter-area 171 external 171']], fails: ['ospf-int'] },
  ]);
}

// ---------------------------------------------------------------- nc-05b 두 ISP
{
  const id = 'nc-05b-dual-isp';
  const alt = [
    ['HQ-R2', `router bgp 64500
      bgp router-id 10.0.20.4
      network 192.0.2.0 mask 255.255.255.240
      neighbor 10.0.20.1 remote-as 64500
      neighbor 10.0.20.1 next-hop-self
      neighbor 10.0.20.1 update-source lo0
      neighbor 198.51.100.9 remote-as 64502`],
    ['HQ-R1', `router bgp 64500
      bgp router-id 10.0.20.1
      network 192.0.2.0 mask 255.255.255.240
      neighbor 10.0.20.4 remote-as 64500
      neighbor 10.0.20.4 update-source Loopback0
      neighbor 10.0.20.4 next-hop-self
      neighbor 203.0.113.1 remote-as 64501`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'next-hop-self 없음', steps: drop(drop(r, 'HQ-R1', 'neighbor 10.0.20.4 next-hop-self'), 'HQ-R2', 'neighbor 10.0.20.1 next-hop-self'), fails: ['nhs-r1', 'nhs-r2'] },
    // one side with update-source opens the TCP session from its loopback and the peer accepts it (as on IOS)
    { name: 'HQ-R2 update-source 없음(세션은 HQ-R1이 열어 수립)', steps: drop(r, 'HQ-R2', 'neighbor 10.0.20.1 update-source Loopback0'), fails: ['upd-src-r2'] },
    { name: '두 쪽 모두 update-source 없음', steps: drop(drop(r, 'HQ-R2', 'neighbor 10.0.20.1 update-source Loopback0'), 'HQ-R1', 'neighbor 10.0.20.4 update-source Loopback0'), fails: ['ibgp', 'upd-src', 'upd-src-r2', 'nhs-r1', 'nhs-r2', 'r1-b'] },
    { name: 'network에 mask 없음(클래스풀 /24)', steps: edit(edit(r, 'HQ-R1', 'network 192.0.2.0 mask 255.255.255.240', 'network 192.0.2.0'), 'HQ-R2', 'network 192.0.2.0 mask 255.255.255.240', 'network 192.0.2.0'), fails: ['isp1-pub', 'isp2-pub', 'ping-inet'] },
  ]);
}

// ---------------------------------------------------------------- nc-05c BGP 이웃 진단
{
  const id = 'nc-05c-bgp-neighbor-ts';
  const alt = [
    ['HQ-R2', `router bgp 64500
      no neighbor 198.51.100.9
      neighbor 198.51.100.9 remote-as 64502
      neighbor 198.51.100.9 password 0 NuriIsp2Key
      neighbor 10.0.20.1 update-source lo0`],
    ['HQ-R1', `router bgp 64500
      neighbor 10.0.20.4 update-source Loopback0`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'remote-as만 고침(shutdown 남음)', steps: drop(r, 'HQ-R2', 'no neighbor 198.51.100.9 shutdown'), fails: ['r2-ebgp', 'r1-ibgp', 'no-shut', 'isp2-pub', 'r1-isp2'] },
    { name: '비밀번호 빠뜨림(ISP2 쪽에만 MD5)', steps: drop(r, 'HQ-R2', 'neighbor 198.51.100.9 password NuriIsp2Key'), fails: ['r2-ebgp', 'r1-ibgp', 'isp2-pub', 'r1-isp2'] },
    { name: '비밀번호 오타', steps: edit(r, 'HQ-R2', 'password NuriIsp2Key', 'password NuriIsp2key'), fails: ['r2-ebgp', 'r1-ibgp', 'isp2-pub', 'r1-isp2'] },
    // one side with update-source is enough for the session (as on IOS); only the company-standard check fails
    { name: 'HQ-R2 update-source만 그대로', steps: drop(r, 'HQ-R2', 'neighbor 10.0.20.1 update-source Loopback0'), fails: ['upd-src'] },
    { name: 'update-source 두 쪽 다 그대로', steps: drop(without(r, 'HQ-R1'), 'HQ-R2', 'neighbor 10.0.20.1 update-source Loopback0'), fails: ['r2-ibgp', 'r1-ibgp', 'upd-src', 'upd-src-r1', 'r1-isp2'] },
  ]);
}

// ---------------------------------------------------------------- nc-06b MED와 중계 차단
{
  const id = 'nc-06b-med-notransit';
  const pl = `ip prefix-list PUB-ONLY seq 10 permit 192.0.2.0/27 le 28
      ip prefix-list HQ28 permit 192.0.2.0/28
      ip prefix-list DC28 permit 192.0.2.16/28`;
  const alt = [
    ['HQ-R2', `${pl}
      router bgp 64500
      neighbor 198.51.100.9 prefix-list PUB-ONLY out`],
    ['DC-R1', `${pl}
      route-map ISP1-OUT permit 10
      match ip address prefix-list DC28
      set metric 10
      route-map ISP1-OUT permit 20
      match ip address prefix-list HQ28
      set metric 50
      router bgp 64500
      neighbor 203.0.113.17 prefix-list PUB-ONLY out`],
    ['HQ-R1', `${pl}
      route-map ISP1-OUT permit 10
      match ip address prefix-list HQ28
      set metric 10
      route-map ISP1-OUT permit 20
      match ip address prefix-list DC28
      set metric 50
      router bgp 64500
      neighbor 203.0.113.1 prefix-list PUB-ONLY out`],
  ];
  const r = ref(id);
  const swapped = edit(edit(r, 'DC-R1', 'match ip address prefix-list DC-BLOCK\n        set metric 10', 'match ip address prefix-list DC-BLOCK\n        set metric 50'), 'DC-R1', 'match ip address prefix-list HQ-BLOCK\n        set metric 50', 'match ip address prefix-list HQ-BLOCK\n        set metric 10');
  const appended = drop(r, 'DC-R1', 'no route-map ISP1-OUT').map((st) => (st[0] === 'DC-R1' ? [st[0], st[1].replace('route-map ISP1-OUT permit 10', 'route-map ISP1-OUT permit 30').replace('route-map ISP1-OUT permit 20', 'route-map ISP1-OUT permit 40')] : st));
  checkLab(id, alt, [
    { name: 'DC-R1의 MED를 HQ-R1과 같게(뒤바뀜)', steps: swapped, fails: ['isp1-dc', 'isp1b-hq', 'trace-dc'] },
    { name: 'HQ-R2에 prefix-list out 없음', steps: drop(r, 'HQ-R2', 'neighbor 198.51.100.9 prefix-list NURI-PUBLIC out'), fails: ['isp2-no-transit', 'pl-r2'] },
    { name: '기존 route-map(MED 0)을 그대로 두고 뒤에 덧붙임', steps: appended, fails: ['isp1-dc', 'isp1-hq', 'isp1b-hq', 'trace-hq'] },
  ]);
}

// ---------------------------------------------------------------- nc-07b RR 진단과 집약
{
  const id = 'nc-07b-rr-ts';
  const alt = [
    ['HQ-R2', `no ip prefix-list NURI-PUBLIC
      ip prefix-list NURI-PUBLIC seq 5 permit 192.0.2.0/27
      router bgp 64500
      aggregate-address 192.0.2.0 255.255.255.224 summary-only`],
    ['DC-R2', `router bgp 64500
      neighbor 10.0.20.4 route-reflector-client
      neighbor 10.0.20.1 route-reflector-client`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'HQ-R1만 클라이언트로', steps: drop(r, 'DC-R2', 'neighbor 10.0.20.4 route-reflector-client'), fails: ['rr-hq2'] },
    { name: 'summary-only 없음', steps: edit(r, 'HQ-R2', 'aggregate-address 192.0.2.0 255.255.255.224 summary-only', 'aggregate-address 192.0.2.0 255.255.255.224'), fails: ['isp2-no28'] },
    { name: 'prefix-list에 /27 허용 줄 없음', steps: drop(r, 'HQ-R2', 'ip prefix-list NURI-PUBLIC seq 15 permit 192.0.2.0/27'), fails: ['isp2-agg'] },
  ]);
}

// ---------------------------------------------------------------- nc-08b SLA 기본 경로 전환
{
  const id = 'nc-08b-sla-default';
  const alt = [
    ['HQ-R2', 'router ospf 1\ndefault-information originate metric 50'],
    ['HQ-R1', `track 1 ip sla 1 reachability
      ip sla 1
      icmp-echo 203.0.113.200 source-interface GigabitEthernet0/0
      exit
      ip sla schedule 1 life forever start-time now
      ip route 203.0.113.200 255.255.255.255 GigabitEthernet0/0 203.0.113.1
      no ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/0 203.0.113.1 track 1
      router ospf 1
      default-information originate metric 10 metric-type 2`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'SLA 대상이 ISP1 바로 앞(203.0.113.1)', steps: drop(edit(r, 'HQ-R1', 'icmp-echo 203.0.113.200', 'icmp-echo 203.0.113.1'), 'HQ-R1', 'ip route 203.0.113.200 255.255.255.255 203.0.113.1'), fails: ['sla', 'pin', 'failover'] },
    { name: '기본 경로에 track 없음', steps: drop(r, 'HQ-R1', 'no ip route 0.0.0.0 0.0.0.0 203.0.113.1\n        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 1'), fails: ['track-route', 'failover'] },
    { name: 'HQ-R2 메트릭 50 없음', steps: without(r, 'HQ-R2'), fails: ['r2-metric', 'normal-exit', 'failover'] },
  ]);
}

// ---------------------------------------------------------------- nc-09b 협력사 VRF
{
  const id = 'nc-09b-partner-vrf';
  const alt = [
    ['HQ-R1', `ip vrf PT-B
      rd 64500:12
      vrf definition PT-A
      rd 64500:11
      address-family ipv4
      exit-address-family
      interface GigabitEthernet0/1
      ip vrf forwarding PT-B
      ip address 10.255.10.1 255.255.255.252
      interface GigabitEthernet0/0
      vrf forwarding PT-A
      ip address 10.255.10.1 255.255.255.252
      ip sla 5
      icmp-echo 10.255.10.2 source-interface GigabitEthernet0/1
      vrf PT-B
      exit
      ip sla schedule 5 life forever start-time now
      track 5 ip sla 5
      ip route vrf PT-B 172.16.10.0 255.255.255.0 GigabitEthernet0/1 10.255.10.2 track 5
      router eigrp NURI
      address-family ipv4 unicast vrf PT-A autonomous-system 10
      network 10.255.10.0 0.0.0.3`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'PT-B 경로에 track 없음', steps: edit(r, 'HQ-R1', '10.255.10.2 track 5', '10.255.10.2'), fails: ['track-cfg', 'failover'] },
    { name: 'IP SLA에 vrf 없음', steps: drop(r, 'HQ-R1', 'vrf PT-B\n        frequency 5'), fails: ['track-up', 'static-b', 'ping-b'] },
    { name: 'EIGRP AS 번호가 다름(100)', steps: edit(r, 'HQ-R1', 'vrf PT-A autonomous-system 10', 'vrf PT-A autonomous-system 100'), fails: ['eigrp-a', 'ping-a', 'failover'] },
  ]);
}

// ---------------------------------------------------------------- nc-10c MST 리전과 HSRP 정렬
{
  const id = 'nc-10c-mst-region-ts';
  const alt = [
    ['HQ-D1', 'interface vlan 30\nstandby 30 priority 90\ninterface vlan 40\nstandby 40 priority 90'],
    ['HQ-A2', `spanning-tree mst configuration
      name NURI
      revision 3
      instance 1 vlan 10,20
      instance 2 vlan 30,40`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: 'HSRP만 고침', steps: without(r, 'HQ-A2'), fails: ['region', 'no-bound', 'a2-not-root', 'a2-mst1', 'a2-mst2'] },
    { name: '리비전만 고침', steps: without(r, 'HQ-D2'), fails: ['hsrp-30', 'hsrp-40', 'trace-30'] },
    { name: 'VLAN 40 HSRP를 빠뜨림', steps: drop(r, 'HQ-D2', 'interface vlan 40\n        standby 40 priority 120'), fails: ['hsrp-40'] },
  ]);
}

// ---------------------------------------------------------------- nc-11b IPv6 이중 출구
{
  const id = 'nc-11b-ipv6-exit';
  const alt = [
    ['HQ-R2', 'ipv6 router ospf 1\ndefault-information originate metric 50 metric-type 2'],
    ['HQ-R1', `ipv6 router ospf 1
      default-information originate metric 10
      exit
      ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e1::1
      no ipv6 route ::/0 2001:db8:e1::1`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: '메트릭만 넣고 정적 경로 형태는 그대로', steps: drop(r, 'HQ-R1', 'no ipv6 route ::/0 2001:db8:e1::1\n        ipv6 route ::/0 GigabitEthernet0/0 2001:db8:e1::1'), fails: ['static-form', 'no-nh-only', 'failover'] },
    { name: '정적 경로만 고치고 메트릭 없음', steps: edit(without(r, 'HQ-R2'), 'HQ-R1', 'default-information originate metric 10', 'default-information originate'), fails: ['normal-exit', 'r2-metric', 'failover'] },
    { name: '새 형태를 더하고 옛 경로를 지우지 않음', steps: drop(r, 'HQ-R1', 'no ipv6 route ::/0 2001:db8:e1::1'), fails: ['no-nh-only', 'failover'] },
  ]);
}

// ---------------------------------------------------------------- nc-12b 세 사이트 음성
{
  const id = 'nc-12b-three-site-voice';
  const alt = [
    ['DJ-R1', 'router ospf 1\nnetwork 10.60.50.1 0.0.0.0 area 0'],
    ['BS-R1', 'dial-peer voice 10 voip\ncodec g711ulaw'],
    ['HQ-V1', `no dial-peer voice 30 voip
      dial-peer voice 30 voip
      destination-pattern 3...
      session target ipv4:10.0.60.1
      codec g711ulaw`],
  ];
  const r = ref(id);
  checkLab(id, alt, [
    { name: '부산 코덱을 g711alaw로', steps: edit(r, 'BS-R1', 'codec g711ulaw', 'codec g711alaw'), fails: ['bs-codec', 'h-b', 'b-h', 'notfound'] },
    { name: '대전 음성 대역 광고 누락', steps: without(r, 'DJ-R1'), fails: ['route-dj', 'h-d', 'd-h', 'b-d', 'd-b'] },
    { name: 'HQ-V1 dial-peer shutdown 그대로', steps: without(r, 'HQ-V1'), fails: ['dp-up', 'h-d'] },
  ]);
}

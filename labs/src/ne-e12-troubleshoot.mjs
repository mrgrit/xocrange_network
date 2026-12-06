// NE E-12: 고장 난 망 복구 (4시간 종합 과제)
// 시작 상태 = 이 파일 안의 기준 망(BASE, 설계대로 다 된 망) + 고장 12개 주입(drill).
// 고장 목록(학습자에게는 보이지 않음, 아래 INJECT 주석):
//  1 SW2 Fa0/2 액세스 VLAN 오배정        7 BR-R 직렬 링크 OSPF 영역 불일치
//  2 SW1 Gi0/2 트렁크 허용 VLAN 20 누락   8 MLS2 업링크에 passive-interface
//  3 SW2 Gi0/1 native VLAN 불일치         9 MLS1 VLAN 10 HSRP preempt 누락
//  4 MLS1 Po1 LACP 모드 불일치(passive)   10 VLAN 20 DHCP 릴레이 누락(MLS1·MLS2)
//  5 SW1이 VLAN 10 루트 브리지             11 EDGE NAT inside·outside 뒤바뀜
//  6 SRV1 기본 게이트웨이 오류            12 BR-R BR-IN ACL 항목 순서 오류
import { drill } from '../../tools/lab-kit.mjs';
import { ifLine, scoreTable } from '../lib/util.mjs';

const TRUNK = '10,20,99,100,999';

// ---------------------------------------------------------------- 기준 망(설계대로 완성된 상태)
const BASE = {
  track: 'NE 기능경기',
  level: 3,
  topics: [],
  build(L) {
    L.dev('server', 'INET', 120, 50);
    L.dev('router', 'ISP', 320, 50);
    L.dev('router', 'EDGE', 520, 50);
    L.dev('router', 'BR-R', 860, 50);
    L.dev('switch', 'BR-SW', 860, 200);
    L.dev('pc', 'BR-PC', 860, 340);
    L.dev('l3switch', 'MLS1', 380, 220);
    L.dev('l3switch', 'MLS2', 660, 220);
    L.dev('switch', 'SW1', 380, 400);
    L.dev('switch', 'SW2', 660, 400);
    L.dev('pc', 'PC1', 300, 560);
    L.dev('pc', 'PC2', 460, 560);
    L.dev('pc', 'PC3', 600, 560);
    L.dev('pc', 'PC4', 720, 560);
    L.dev('server', 'SRV1', 820, 520);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/1');
    L.link('ISP', 'Gi0/0', 'EDGE', 'Gi0/1');
    L.link('EDGE', 'Gi0/0', 'MLS1', 'Gi0/1');
    L.link('EDGE', 'Gi0/2', 'MLS2', 'Gi0/1');
    L.link('EDGE', 'Se0/1/0', 'BR-R', 'Se0/1/0');
    L.link('BR-R', 'Gi0/0', 'BR-SW', 'Gi0/1');
    L.link('BR-PC', 'Fa0', 'BR-SW', 'Fa0/1');
    L.link('MLS1', 'Fa0/23', 'MLS2', 'Fa0/23');
    L.link('MLS1', 'Fa0/24', 'MLS2', 'Fa0/24');
    L.link('MLS1', 'Fa0/1', 'SW1', 'Gi0/1');
    L.link('MLS1', 'Fa0/2', 'SW2', 'Gi0/1');
    L.link('MLS2', 'Fa0/1', 'SW1', 'Gi0/2');
    L.link('MLS2', 'Fa0/2', 'SW2', 'Gi0/2');
    L.link('PC1', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'SW1', 'Fa0/2');
    L.link('PC3', 'Fa0', 'SW2', 'Fa0/1');
    L.link('PC4', 'Fa0', 'SW2', 'Fa0/2');
    L.link('SRV1', 'Fa0', 'SW2', 'Fa0/20');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.0
      no shutdown`);
    L.cfg('BR-SW', 'hostname BR-SW');
    L.host('INET', { ip: '198.51.100.100/24', gw: '198.51.100.1' });
    L.server('INET', { http: true });
    L.host('BR-PC', { ip: '192.168.50.10/24', gw: '192.168.50.1', dns: '172.16.100.10' });
    for (const p of ['PC1', 'PC2', 'PC3', 'PC4']) L.host(p, { dhcp: true });
  },
  solution: {
    config: {
      SW1: `hostname SW1
        vtp mode transparent
        vlan 10
        name SALES
        vlan 20
        name ENG
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        vlan 999
        name NATIVE
        interface range GigabitEthernet0/1 - 2
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan 10
        spanning-tree portfast
        interface FastEthernet0/2
        switchport mode access
        switchport access vlan 20
        spanning-tree portfast`,
      SW2: `hostname SW2
        vtp mode transparent
        vlan 10
        name SALES
        vlan 20
        name ENG
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        vlan 999
        name NATIVE
        interface range GigabitEthernet0/1 - 2
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan 10
        spanning-tree portfast
        interface FastEthernet0/2
        switchport mode access
        switchport access vlan 20
        spanning-tree portfast
        interface FastEthernet0/20
        switchport mode access
        switchport access vlan 100
        spanning-tree portfast`,
      MLS1: `hostname MLS1
        ip routing
        vtp mode transparent
        vlan 10
        name SALES
        vlan 20
        name ENG
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        vlan 999
        name NATIVE
        spanning-tree vlan 10,99,100 root primary
        spanning-tree vlan 20 root secondary
        interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Port-channel1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface range FastEthernet0/1 - 2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface GigabitEthernet0/1
        no switchport
        ip address 10.1.1.2 255.255.255.252
        interface Vlan10
        ip address 172.16.10.2 255.255.255.0
        ip helper-address 172.16.100.10
        standby 10 ip 172.16.10.1
        standby 10 priority 110
        standby 10 preempt
        interface Vlan20
        ip address 172.16.20.2 255.255.255.0
        ip helper-address 172.16.100.10
        standby 20 ip 172.16.20.1
        standby 20 preempt
        interface Vlan99
        ip address 172.16.99.2 255.255.255.0
        standby 99 ip 172.16.99.1
        standby 99 priority 110
        standby 99 preempt
        interface Vlan100
        ip address 172.16.100.2 255.255.255.0
        standby 100 ip 172.16.100.1
        standby 100 priority 110
        standby 100 preempt
        router ospf 1
        router-id 2.2.2.2
        network 10.1.1.0 0.0.0.3 area 0
        network 172.16.0.0 0.0.255.255 area 0
        passive-interface Vlan10
        passive-interface Vlan20
        passive-interface Vlan99
        passive-interface Vlan100`,
      MLS2: `hostname MLS2
        ip routing
        vtp mode transparent
        vlan 10
        name SALES
        vlan 20
        name ENG
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        vlan 999
        name NATIVE
        spanning-tree vlan 20 root primary
        spanning-tree vlan 10,99,100 root secondary
        interface range FastEthernet0/23 - 24
        channel-group 1 mode passive
        interface Port-channel1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface range FastEthernet0/1 - 2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk native vlan 999
        switchport trunk allowed vlan ${TRUNK}
        interface GigabitEthernet0/1
        no switchport
        ip address 10.1.1.6 255.255.255.252
        interface Vlan10
        ip address 172.16.10.3 255.255.255.0
        ip helper-address 172.16.100.10
        standby 10 ip 172.16.10.1
        standby 10 preempt
        interface Vlan20
        ip address 172.16.20.3 255.255.255.0
        ip helper-address 172.16.100.10
        standby 20 ip 172.16.20.1
        standby 20 priority 110
        standby 20 preempt
        interface Vlan99
        ip address 172.16.99.3 255.255.255.0
        standby 99 ip 172.16.99.1
        standby 99 preempt
        interface Vlan100
        ip address 172.16.100.3 255.255.255.0
        standby 100 ip 172.16.100.1
        standby 100 preempt
        router ospf 1
        router-id 3.3.3.3
        network 10.1.1.4 0.0.0.3 area 0
        network 172.16.0.0 0.0.255.255 area 0
        passive-interface Vlan10
        passive-interface Vlan20
        passive-interface Vlan99
        passive-interface Vlan100`,
      EDGE: `hostname EDGE
        interface GigabitEthernet0/0
        ip address 10.1.1.1 255.255.255.252
        ip nat inside
        no shutdown
        interface GigabitEthernet0/2
        ip address 10.1.1.5 255.255.255.252
        ip nat inside
        no shutdown
        interface Serial0/1/0
        ip address 10.1.1.9 255.255.255.252
        clock rate 128000
        ip nat inside
        no shutdown
        interface GigabitEthernet0/1
        ip address 203.0.113.2 255.255.255.252
        ip nat outside
        no shutdown
        ip route 0.0.0.0 0.0.0.0 203.0.113.1
        ip access-list standard NAT-SRC
        permit 172.16.0.0 0.0.255.255
        permit 192.168.50.0 0.0.0.255
        ip nat inside source list NAT-SRC interface GigabitEthernet0/1 overload
        router ospf 1
        router-id 1.1.1.1
        network 10.1.1.0 0.0.0.3 area 0
        network 10.1.1.4 0.0.0.3 area 0
        network 10.1.1.8 0.0.0.3 area 0
        default-information originate`,
      'BR-R': `hostname BR-R
        interface Serial0/1/0
        ip address 10.1.1.10 255.255.255.252
        no shutdown
        interface GigabitEthernet0/0
        ip address 192.168.50.1 255.255.255.0
        no shutdown
        ip access-list extended BR-IN
        10 deny ip 192.168.50.0 0.0.0.255 172.16.99.0 0.0.0.255
        20 permit tcp 192.168.50.0 0.0.0.255 host 172.16.100.10 eq 80
        30 deny ip 192.168.50.0 0.0.0.255 172.16.100.0 0.0.0.255
        40 permit ip any any
        interface GigabitEthernet0/0
        ip access-group BR-IN in
        router ospf 1
        router-id 4.4.4.4
        network 10.1.1.8 0.0.0.3 area 0
        network 192.168.50.0 0.0.0.255 area 0
        passive-interface GigabitEthernet0/0`,
    },
    hosts: { SRV1: { ip: '172.16.100.10/24', gw: '172.16.100.1', dns: '172.16.100.10' } },
    servers: {
      SRV1: {
        http: true,
        dns: [{ name: 'www.ws.example', value: '198.51.100.100' }, { name: 'srv1.ws.example', value: '172.16.100.10' }],
        dhcp: [
          { name: 'V10', gateway: '172.16.10.1', dns: '172.16.100.10', start: '172.16.10.11', mask: '255.255.255.0', max: 100 },
          { name: 'V20', gateway: '172.16.20.1', dns: '172.16.100.10', start: '172.16.20.11', mask: '255.255.255.0', max: 100 },
        ],
      },
    },
  },
};

// ---------------------------------------------------------------- 고장 주입(순서대로)
const INJECT = [
  // 1: VLAN 99에는 DHCP 중계가 없어 PC4가 엉뚱한 풀의 임대를 받지 않는다(서버 DHCP는 MAC으로 기존 임대를
  //    풀과 상관없이 다시 내주므로, 다른 사용자 VLAN에 두면 고친 뒤에도 옛 대역 주소가 남는다: src/engine/forward.js:446-447)
  { device: 'SW2', config: 'interface FastEthernet0/2\n switchport access vlan 99' },
  { device: 'SW1', config: 'interface GigabitEthernet0/2\n switchport trunk allowed vlan 10,99,100,999' }, // 2
  { device: 'SW2', config: 'interface GigabitEthernet0/1\n no switchport trunk native vlan 999' }, // 3
  { device: 'MLS1', config: 'interface range FastEthernet0/23 - 24\n channel-group 1 mode passive' }, // 4
  { device: 'SW1', config: 'spanning-tree vlan 10 priority 0' }, // 5
  { host: 'SRV1', ip: '172.16.100.10/24', gw: '172.16.100.254', dns: '172.16.100.10' }, // 6
  { device: 'BR-R', config: 'router ospf 1\n no network 10.1.1.8 0.0.0.3 area 0\n network 10.1.1.8 0.0.0.3 area 1' }, // 7
  { device: 'MLS2', config: 'router ospf 1\n passive-interface GigabitEthernet0/1' }, // 8
  { device: 'MLS1', config: 'interface Vlan10\n no standby 10 preempt' }, // 9
  { device: 'MLS1', config: 'interface Vlan20\n no ip helper-address 172.16.100.10' }, // 10
  { device: 'MLS2', config: 'interface Vlan20\n no ip helper-address 172.16.100.10' },
  { device: 'EDGE', config: `interface GigabitEthernet0/1
    no ip nat outside
    ip nat inside
    interface GigabitEthernet0/0
    no ip nat inside
    ip nat outside
    interface GigabitEthernet0/2
    no ip nat inside
    ip nat outside
    interface Serial0/1/0
    no ip nat inside
    ip nat outside` }, // 11
  { device: 'BR-R', config: 'ip access-list extended BR-IN\n no 20\n 35 permit tcp 192.168.50.0 0.0.0.255 host 172.16.100.10 eq 80' }, // 12
];

// ---------------------------------------------------------------- 채점
const PARTS = [
  ['l2', '1. L2 스위칭'],
  ['l3', '2. L3 라우팅·게이트웨이'],
  ['svc', '3. 주소 배정·인터넷'],
  ['sec', '4. 지사 접근 정책'],
  ['keep', '5. 우회 금지·저장'],
];

const trunkRow = (port, col) => `^${port}\\s+${col}`;
const checks = [
  // 1. L2
  { id: 'acc-pc4', part: 'l2', title: 'SW2 Fa0/2가 VLAN 20 액세스 포트', points: 3, type: 'vlan', device: 'SW2', vlan: 20, ports: ['Fa0/2'] },
  { id: 'allowed-sw1', part: 'l2', title: 'SW1 Gi0/2 허용 VLAN 10,20,99,100,999', points: 3, type: 'show', device: 'SW1', command: 'show interfaces trunk', match: trunkRow('Gi0/2', '10,20,99,100,999\\s*$') },
  { id: 'native-sw2', part: 'l2', title: 'SW2 Gi0/1 native VLAN 999', points: 3, type: 'show', device: 'SW2', command: 'show interfaces trunk', match: trunkRow('Gi0/1', 'on\\s+802\\.1q\\s+trunking\\s+999\\b') },
  { id: 'po1', part: 'l2', title: 'MLS1–MLS2 Po1 LACP 묶음(SU)', points: 4, type: 'show', device: 'MLS1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\)\\s+Fa0/24\\(P\\)' },
  { id: 'root10', part: 'l2', title: 'MLS1이 VLAN 10 루트 브리지', points: 3, type: 'stpRoot', device: 'MLS1', vlan: 10 },
  { id: 'root20', part: 'l2', title: 'MLS2가 VLAN 20 루트 브리지', points: 1, type: 'stpRoot', device: 'MLS2', vlan: 20 },
  { id: 'trunk-sw2', part: 'l2', title: 'SW2 Gi0/1 트렁크', points: 1, type: 'trunk', device: 'SW2', port: 'Gi0/1' },
  // 2. L3
  { id: 'ospf-edge', part: 'l3', title: 'EDGE OSPF 이웃 3개', points: 4, type: 'ospfNeighbors', device: 'EDGE', count: 3 },
  { id: 'ospf-mls2', part: 'l3', title: 'MLS2 OSPF 이웃(EDGE)', points: 2, type: 'ospfNeighbors', device: 'MLS2', count: 1 },
  { id: 'def-br', part: 'l3', title: 'BR-R 기본 경로 O*E2', points: 3, type: 'route', device: 'BR-R', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'def-mls2', part: 'l3', title: 'MLS2 기본 경로 O*E2', points: 2, type: 'route', device: 'MLS2', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'edge-br', part: 'l3', title: 'EDGE에 지사 LAN 경로(O)', points: 2, type: 'route', device: 'EDGE', prefix: '192.168.50.0/24', code: 'O' },
  { id: 'hsrp10', part: 'l3', title: 'MLS1 VLAN 10 Active, 우선순위 110, preempt', points: 3, type: 'show', device: 'MLS1', command: 'show standby brief', match: '^Vl10\\s+10\\s+110\\s+P\\s+Active' },
  { id: 'hsrp20', part: 'l3', title: 'MLS2 VLAN 20 Active, 우선순위 110, preempt', points: 2, type: 'show', device: 'MLS2', command: 'show standby brief', match: '^Vl20\\s+20\\s+110\\s+P\\s+Active' },
  { id: 'srv-gw', part: 'l3', title: 'SRV1 기본 게이트웨이 172.16.100.1', points: 2, type: 'show', device: 'SRV1', command: 'ipconfig', match: 'Default Gateway\\.+: 172\\.16\\.100\\.1\\s*$' },
  { id: 'srv-inet', part: 'l3', title: 'SRV1 → INET', points: 2, type: 'ping', from: 'SRV1', to: '198.51.100.100' },
  // 3. 서비스
  { id: 'dhcp-pc1', part: 'svc', title: 'PC1 DHCP 172.16.10.0/24', points: 3, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'dhcp-pc2', part: 'svc', title: 'PC2 DHCP 172.16.20.0/24', points: 3, type: 'hostIp', device: 'PC2', dhcp: true, subnet: '172.16.20.0/24' },
  { id: 'dhcp-pc3', part: 'svc', title: 'PC3 DHCP 172.16.10.0/24', points: 3, type: 'hostIp', device: 'PC3', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'dhcp-pc4', part: 'svc', title: 'PC4 DHCP 172.16.20.0/24', points: 3, type: 'hostIp', device: 'PC4', dhcp: true, subnet: '172.16.20.0/24' },
  { id: 'relay-mls1', part: 'svc', title: 'MLS1 VLAN 20 DHCP 중계', points: 1, type: 'config', device: 'MLS1', match: ifLine('Vlan20', 'ip helper-address 172\\.16\\.100\\.10') },
  { id: 'relay-mls2', part: 'svc', title: 'MLS2 VLAN 20 DHCP 중계', points: 1, type: 'config', device: 'MLS2', match: ifLine('Vlan20', 'ip helper-address 172\\.16\\.100\\.10') },
  { id: 'gw-pc1', part: 'svc', title: 'PC1 게이트웨이 172.16.10.1(HSRP 가상 주소)', points: 2, type: 'show', device: 'PC1', command: 'ipconfig', match: 'Default Gateway\\.+: 172\\.16\\.10\\.1\\s*$' },
  { id: 'name-pc4', part: 'svc', title: 'PC4 → srv1.ws.example', points: 2, type: 'show', device: 'PC4', command: 'ping srv1.ws.example', match: 'Reply from 172\\.16\\.100\\.10' },
  { id: 'name-pc2', part: 'svc', title: 'PC2 → www.ws.example (이름 해석과 인터넷)', points: 4, type: 'show', device: 'PC2', command: 'ping www.ws.example', match: 'Reply from 198\\.51\\.100\\.100' },
  { id: 'web-pc3', part: 'svc', title: 'PC3 → INET 웹(TCP 80)', points: 3, type: 'tcp', from: 'PC3', to: '198.51.100.100', port: 80 },
  { id: 'inet-pc1', part: 'svc', title: 'PC1 → INET', points: 1, type: 'ping', from: 'PC1', to: '198.51.100.100' },
  { id: 'inet-br', part: 'svc', title: 'BR-PC → INET', points: 3, type: 'ping', from: 'BR-PC', to: '198.51.100.100' },
  { id: 'nat', part: 'svc', title: 'EDGE PAT 변환 항목(203.0.113.2)', points: 3, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: '203\\.0\\.113\\.2:\\d+\\s+(172\\.16|192\\.168\\.50)\\.' },
  // 4. 지사 접근 정책
  { id: 'br-web', part: 'sec', title: 'BR-PC → SRV1 웹(TCP 80) 허용', points: 3, type: 'tcp', from: 'BR-PC', to: '172.16.100.10', port: 80 },
  { id: 'br-srv-ping', part: 'sec', title: 'BR-PC → SRV1 ping 차단', points: 2, type: 'ping', from: 'BR-PC', to: '172.16.100.10', expect: false },
  { id: 'br-mgmt', part: 'sec', title: 'BR-PC → 관리 VLAN(172.16.99.2) 차단', points: 2, type: 'ping', from: 'BR-PC', to: '172.16.99.2', expect: false },
  { id: 'br-mgmt-ssh', part: 'sec', title: 'BR-PC → MLS1 관리 주소 SSH(TCP 22) 차단', points: 2, type: 'tcp', from: 'BR-PC', to: '172.16.99.2', port: 22, expect: false },
  { id: 'br-pc1', part: 'sec', title: 'BR-PC → PC1 허용', points: 2, type: 'ping', from: 'BR-PC', toHost: 'PC1' },
  // 5. 우회 금지·저장
  { id: 'keep-acl', part: 'keep', title: 'BR-IN의 거부 항목 두 개가 남아 있고 Gi0/0 in에 적용', points: 3, type: 'config', device: 'BR-R', match: '^(?=[\\s\\S]*^ deny ip 192\\.168\\.50\\.0 0\\.0\\.0\\.255 172\\.16\\.99\\.0 0\\.0\\.0\\.255$)(?=[\\s\\S]*^ deny ip 192\\.168\\.50\\.0 0\\.0\\.0\\.255 172\\.16\\.100\\.0 0\\.0\\.0\\.255$)(?=[\\s\\S]*^interface GigabitEthernet0/0\\n(?: .*\\n)*? ip access-group BR-IN in$)' },
  { id: 'keep-web', part: 'keep', title: 'BR-IN의 SRV1 웹 허용 항목 유지', points: 1, type: 'config', device: 'BR-R', match: '^ permit tcp 192\\.168\\.50\\.0 0\\.0\\.0\\.255 host 172\\.16\\.100\\.10 eq (www|80)$' },
  { id: 'area0-br', part: 'keep', title: 'BR-R 직렬 링크를 영역 0에 넣음', points: 1, type: 'config', device: 'BR-R', match: '^ network 10\\.1\\.1\\.(8 0\\.0\\.0\\.3|10 0\\.0\\.0\\.0) area 0$' },
  { id: 'area0-edge', part: 'keep', title: 'EDGE를 다른 영역으로 바꿔 맞추지 않음', points: 1, type: 'config', device: 'EDGE', match: '^ network .* area [1-9]', absent: true },
  { id: 'keep-nat', part: 'keep', title: 'EDGE PAT 규칙(NAT-SRC, Gi0/1 overload) 유지', points: 2, type: 'config', device: 'EDGE', match: '^ip nat inside source list NAT-SRC interface GigabitEthernet0/1 overload$' },
  { id: 'keep-nat-out', part: 'keep', title: 'EDGE Gi0/1 NAT outside', points: 1, type: 'config', device: 'EDGE', match: ifLine('GigabitEthernet0/1', 'ip nat outside') },
  { id: 'no-static-br', part: 'keep', title: 'BR-R에 정적 경로로 우회하지 않음', points: 1, type: 'config', device: 'BR-R', match: '^ip route ', absent: true },
  { id: 'no-static-mls2', part: 'keep', title: 'MLS2에 정적 경로로 우회하지 않음', points: 1, type: 'config', device: 'MLS2', match: '^ip route ', absent: true },
  { id: 'saved-sw1', part: 'keep', title: 'SW1 저장', points: 1, type: 'saved', device: 'SW1' },
  { id: 'saved-sw2', part: 'keep', title: 'SW2 저장', points: 1, type: 'saved', device: 'SW2' },
  { id: 'saved-mls1', part: 'keep', title: 'MLS1 저장', points: 1, type: 'saved', device: 'MLS1' },
  { id: 'saved-mls2', part: 'keep', title: 'MLS2 저장', points: 1, type: 'saved', device: 'MLS2' },
  { id: 'saved-edge', part: 'keep', title: 'EDGE 저장', points: 1, type: 'saved', device: 'EDGE' },
  { id: 'saved-br', part: 'keep', title: 'BR-R 저장', points: 1, type: 'saved', device: 'BR-R' },
];

export default drill(BASE, {
  id: 'ne-e12-troubleshoot',
  title: 'NE E-12 — 고장 난 망 복구',
  level: 3,
  minutes: 240,
  topics: ['장애 처리', '액세스 VLAN', '트렁크 허용 VLAN', 'native VLAN', 'EtherChannel LACP', 'STP 루트 브리지', '기본 게이트웨이', 'OSPF 영역', 'passive-interface', 'HSRP preempt', 'DHCP 릴레이', 'NAT inside/outside', 'ACL 항목 순서', '장애 보고서'],
  task: `[과제 안내] 제한 시간 4시간. 아래 설계대로 구축되어 운영되던 사내망에 작업자 여러 명이 설정을 바꾼 뒤 장애가 이어지고 있다. 장비에는 설계와 다른 곳이 모두 12군데 있다. 신고된 증상과 설계를 대조해 원인을 찾아 설계대로 되돌리고, 고장마다 장애 보고서를 쓴다. ISP와 INET은 통신사 장비이므로 수정하지 않는다. 배점은 맨 아래 표와 같고, 장애 보고서는 따로 사람이 채점한다.

[설계 — 주소]
| 장비 | 인터페이스 | 주소 | 연결·비고 |
|---|---|---|---|
| EDGE | Gi0/0 | 10.1.1.1/30 | MLS1 Gi0/1, NAT inside |
| EDGE | Gi0/2 | 10.1.1.5/30 | MLS2 Gi0/1, NAT inside |
| EDGE | Se0/1/0 (DCE) | 10.1.1.9/30 | BR-R Se0/1/0, NAT inside |
| EDGE | Gi0/1 | 203.0.113.2/30 | ISP(203.0.113.1), NAT outside |
| MLS1 | Gi0/1 (라우티드) | 10.1.1.2/30 | EDGE |
| MLS2 | Gi0/1 (라우티드) | 10.1.1.6/30 | EDGE |
| MLS1 / MLS2 | VLAN 10, 20, 99, 100 SVI | 172.16.v.2 / 172.16.v.3 (/24) | HSRP 가상 주소 172.16.v.1, 그룹 번호 = VLAN 번호 |
| BR-R | Se0/1/0 | 10.1.1.10/30 | EDGE |
| BR-R | Gi0/0 | 192.168.50.1/24 | 지사 LAN (BR-SW, BR-PC 192.168.50.10) |
| SRV1 | NIC | 172.16.100.10/24 | VLAN 100, DNS·DHCP·웹 서버 |
| INET | NIC | 198.51.100.100 | 인터넷 웹 서버 www.ws.example |

[설계 — L2]
| VLAN | 이름 | 서브넷 | 게이트웨이 담당(HSRP Active) | STP 루트 |
|---|---|---|---|---|
| 10 | SALES | 172.16.10.0/24 | MLS1 (우선순위 110) | MLS1 |
| 20 | ENG | 172.16.20.0/24 | MLS2 (우선순위 110) | MLS2 |
| 99 | MGMT | 172.16.99.0/24 | MLS1 (우선순위 110) | MLS1 |
| 100 | SERVER | 172.16.100.0/24 | MLS1 (우선순위 110) | MLS1 |
| 999 | NATIVE | — | — | — |

- 모든 스위치는 VTP transparent이고 위 VLAN을 각자 가진다.
- 트렁크(SW1·SW2의 Gi0/1·Gi0/2, MLS의 Fa0/1·Fa0/2와 Po1)는 모두 802.1Q, native VLAN 999, 허용 VLAN ${TRUNK}이다.
- MLS1–MLS2 Fa0/23·24는 LACP 묶음 Port-channel 1이다(MLS1 active, MLS2 passive).
- 액세스 포트: SW1 Fa0/1 PC1(VLAN 10), Fa0/2 PC2(VLAN 20) / SW2 Fa0/1 PC3(VLAN 10), Fa0/2 PC4(VLAN 20), Fa0/20 SRV1(VLAN 100).
- 각 VLAN의 게이트웨이 담당 장비가 장애에서 돌아오면 다시 Active를 가져온다.

[설계 — L3·서비스·정책]
- OSPF 프로세스 1, 모든 링크 영역 0. router-id는 EDGE 1.1.1.1, MLS1 2.2.2.2, MLS2 3.3.3.3, BR-R 4.4.4.4. SVI와 BR-R Gi0/0은 passive. EDGE는 ISP로 가는 정적 기본 경로를 OSPF로 전파한다.
- PC1~PC4는 DHCP로 주소를 받는다. DHCP 서버는 SRV1(풀 V10, V20)이고 VLAN 10·20 SVI가 중계한다. SRV1은 고정 주소이고 게이트웨이는 HSRP 가상 주소다.
- EDGE는 표준 ACL NAT-SRC(172.16.0.0/16, 192.168.50.0/24)를 Gi0/1 주소로 PAT 변환한다.
- BR-R은 지사 LAN에서 들어오는 트래픽에 확장 이름 ACL BR-IN을 건다: 관리 VLAN(172.16.99.0/24)은 막고, 서버 VLAN(172.16.100.0/24)은 SRV1 웹(TCP 80)만 허용하며, 그 밖은 모두 허용한다.

[신고된 증상]
1. 본사 PC 네 대 모두 ipconfig에 169.254.x.x 주소가 보인다. SRV1의 DHCP 서비스와 풀은 켜져 있고, SRV1에서 같은 VLAN의 MLS1 SVI(172.16.100.2)로 ping은 된다. 2층(SW2) 개발 PC4는 어제 자리를 옮긴 뒤부터 안 된다고 한다.
2. EDGE에서 ISP(203.0.113.1)와 INET(198.51.100.100)으로 ping은 되지만 show ip nat translations에 항목이 하나도 없다.
3. 지사 PC는 본사 어디에도 닿지 않는다. 지사 직원은 "예전에는 SRV1 웹 페이지가 열렸다"고 한다.
4. 망 감시 화면에 코어 사이 묶음 링크(Po1)가 묶이지 않았다는 경보가 떠 있다. SW2 콘솔에는 트렁크 관련 경고가 반복된다.
5. 영업 VLAN 트래픽이 접근 스위치를 거쳐 돌아간다. 지난주 MLS1을 재부팅했을 때 영업 VLAN 게이트웨이가 MLS2로 넘어갔고, MLS1이 돌아온 뒤에도 되돌아오지 않았다고 한다.
6. MLS2의 show ip route에 OSPF 경로가 하나도 없다. 개발 VLAN은 MLS2가 게이트웨이를 맡는다.

[과제]
1. 증상과 설계를 대조해 설계와 다른 곳 12군데를 모두 찾아 설계대로 고친다. 한 증상에 원인이 둘 이상일 수 있고, 하나를 고쳐야 다음 원인이 드러나기도 한다.
2. 우회 금지: ACL 항목을 지우거나 ACL 적용을 풀어서, 정적 경로를 넣어서, PC에 고정 주소를 넣어서 증상을 없애지 않는다. NAT 규칙은 설계의 것을 그대로 쓴다.
3. DHCP·NAT 관련 설정을 고친 뒤에는 PC에서 ipconfig /renew로 주소를 다시 받는다.
4. 고친 장비는 모두 설정을 저장한다.
5. 장애 보고서(고장마다 한 건, 12건): 증상, 원인 장비와 설정, 조치 명령, 조치 뒤 확인 결과.

[확인]
- show interfaces trunk, show etherchannel summary, show spanning-tree vlan 10, show vlan brief
- show ip ospf neighbor, show ip route, show standby brief, show ip protocols
- PC에서 ipconfig, ping www.ws.example, 지사 PC에서 SRV1 웹 접속(TCP 80)과 ping
- show ip nat translations, show ip nat statistics, show access-lists

[배점]
${scoreTable(PARTS, checks)}`,
  inject: INJECT,
  checks,
  fix: {
    config: {
      SW1: `interface GigabitEthernet0/2
        switchport trunk allowed vlan ${TRUNK}
        no spanning-tree vlan 10 priority 0
        do write memory`,
      SW2: `interface FastEthernet0/2
        switchport access vlan 20
        interface GigabitEthernet0/1
        switchport trunk native vlan 999
        do write memory`,
      MLS1: `interface range FastEthernet0/23 - 24
        channel-group 1 mode active
        interface Vlan10
        standby 10 preempt
        interface Vlan20
        ip helper-address 172.16.100.10
        do write memory`,
      MLS2: `interface Vlan20
        ip helper-address 172.16.100.10
        router ospf 1
        no passive-interface GigabitEthernet0/1
        do write memory`,
      EDGE: `interface GigabitEthernet0/0
        no ip nat outside
        ip nat inside
        interface GigabitEthernet0/2
        no ip nat outside
        ip nat inside
        interface Serial0/1/0
        no ip nat outside
        ip nat inside
        interface GigabitEthernet0/1
        no ip nat inside
        ip nat outside
        do write memory`,
      'BR-R': `router ospf 1
        no network 10.1.1.8 0.0.0.3 area 1
        network 10.1.1.8 0.0.0.3 area 0
        ip access-list extended BR-IN
        no 30
        15 permit tcp 192.168.50.0 0.0.0.255 host 172.16.100.10 eq 80
        do write memory`,
    },
    hosts: { SRV1: { ip: '172.16.100.10/24', gw: '172.16.100.1', dns: '172.16.100.10' } },
  },
});

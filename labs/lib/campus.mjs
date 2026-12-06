// Campus network build series (nd-02a-layer2 .. nd-05a-security): one topology, four stages.
// Each stage starts from the previous stages' reference solutions applied in order.
// This file lives outside labs/src so tools/build-labs.mjs does not read it as a lab.
// Addressing: 누리마켓 물류 캠퍼스(site 80) — VLAN v → 10.80.v.0/24, campus links 10.80.0.0/24,
// loopback-style router IDs 10.0.80.n, ISP1 203.0.113.0/24.

export const TOPOLOGY_TEXT = `[토폴로지]
- 코어: CORE1, CORE2 (L3 스위치). CORE1 Fa0/23-24 ↔ CORE2 Fa0/23-24.
- 액세스: ACC1, ACC2, ACC3 (L2 스위치). 각 액세스 스위치의 Gi0/1은 CORE1, Gi0/2는 CORE2에 연결된다.
  - ACC1 Gi0/1 ↔ CORE1 Fa0/1, ACC1 Gi0/2 ↔ CORE2 Fa0/1
  - ACC2 Gi0/1 ↔ CORE1 Fa0/2, ACC2 Gi0/2 ↔ CORE2 Fa0/2
  - ACC3 Gi0/1 ↔ CORE1 Fa0/3, ACC3 Gi0/2 ↔ CORE2 Fa0/3
- 경계: CORE1 Gi0/1 ↔ EDGE Gi0/0, CORE2 Gi0/1 ↔ EDGE Gi0/1, EDGE Gi0/2 ↔ ISP Gi0/0, ISP Gi0/1 ↔ INET
- 단말: PC-ST1 (ACC1 Fa0/1), PC-SU1 (ACC1 Fa0/11), PC-ST2 (ACC2 Fa0/2), PC-SU2 (ACC2 Fa0/12),
  SRV1 (ACC3 Fa0/1), WEB (ACC3 Fa0/2), ADMIN (ACC3 Fa0/24)
  - PC-ST1·PC-ST2는 사무동 PC(OFFICE), PC-SU1·PC-SU2는 창고 작업장 단말(WAREHOUSE)이다.

[VLAN과 주소 계획] 물류 캠퍼스는 누리마켓 주소 계획의 사이트 80이다(VLAN v → 10.80.v.0/24).
| VLAN | 이름 | 서브넷 | 가상 게이트웨이 | CORE1 | CORE2 |
|---|---|---|---|---|---|
| 10 | OFFICE | 10.80.10.0/24 | 10.80.10.1 | .2 | .3 |
| 20 | WAREHOUSE | 10.80.20.0/24 | 10.80.20.1 | .2 | .3 |
| 99 | MGMT | 10.80.99.0/24 | 10.80.99.1 | .2 | .3 |
| 100 | SERVER | 10.80.100.0/24 | 10.80.100.1 | .2 | .3 |
| 999 | NATIVE | 없음 (트렁크 native 전용) | | | |

| 장비 | 인터페이스 | 주소 |
|---|---|---|
| ACC1 / ACC2 / ACC3 | VLAN 99 | 10.80.99.11 / .12 / .13 (/24) |
| SRV1 | NIC | 10.80.100.10/24, GW 10.80.100.1 |
| WEB | NIC | 10.80.100.20/24, GW 10.80.100.1 |
| ADMIN | NIC | 10.80.99.100/24, GW 10.80.99.1 |
| ISP | Gi0/0 / Gi0/1 | 203.0.113.1/30 / 203.0.113.129/25 (통신사 장비, 수정 금지) |
| INET | NIC | 203.0.113.200/25 (인터넷 웹 서버) |`;

export function buildTopology(L) {
  L.dev('server', 'INET', 900, 50);
  L.dev('router', 'ISP', 700, 50);
  L.dev('router', 'EDGE', 480, 70);
  L.dev('l3switch', 'CORE1', 300, 210);
  L.dev('l3switch', 'CORE2', 660, 210);
  L.dev('switch', 'ACC1', 150, 380);
  L.dev('switch', 'ACC2', 480, 380);
  L.dev('switch', 'ACC3', 810, 380);
  L.dev('pc', 'PC-ST1', 60, 540);
  L.dev('pc', 'PC-SU1', 220, 560);
  L.dev('pc', 'PC-ST2', 400, 560);
  L.dev('pc', 'PC-SU2', 560, 560);
  L.dev('server', 'SRV1', 720, 560);
  L.dev('server', 'WEB', 850, 580);
  L.dev('pc', 'ADMIN', 980, 540);
  L.link('INET', 'Fa0', 'ISP', 'Gi0/1');
  L.link('ISP', 'Gi0/0', 'EDGE', 'Gi0/2');
  L.link('CORE1', 'Gi0/1', 'EDGE', 'Gi0/0');
  L.link('CORE2', 'Gi0/1', 'EDGE', 'Gi0/1');
  L.link('CORE1', 'Fa0/23', 'CORE2', 'Fa0/23');
  L.link('CORE1', 'Fa0/24', 'CORE2', 'Fa0/24');
  L.link('ACC1', 'Gi0/1', 'CORE1', 'Fa0/1');
  L.link('ACC1', 'Gi0/2', 'CORE2', 'Fa0/1');
  L.link('ACC2', 'Gi0/1', 'CORE1', 'Fa0/2');
  L.link('ACC2', 'Gi0/2', 'CORE2', 'Fa0/2');
  L.link('ACC3', 'Gi0/1', 'CORE1', 'Fa0/3');
  L.link('ACC3', 'Gi0/2', 'CORE2', 'Fa0/3');
  L.link('PC-ST1', 'Fa0', 'ACC1', 'Fa0/1');
  L.link('PC-SU1', 'Fa0', 'ACC1', 'Fa0/11');
  L.link('PC-ST2', 'Fa0', 'ACC2', 'Fa0/2');
  L.link('PC-SU2', 'Fa0', 'ACC2', 'Fa0/12');
  L.link('SRV1', 'Fa0', 'ACC3', 'Fa0/1');
  L.link('WEB', 'Fa0', 'ACC3', 'Fa0/2');
  L.link('ADMIN', 'Fa0', 'ACC3', 'Fa0/24');
  L.cfg('ISP', `hostname ISP
    interface GigabitEthernet0/0
    ip address 203.0.113.1 255.255.255.252
    no shutdown
    interface GigabitEthernet0/1
    ip address 203.0.113.129 255.255.255.128
    no shutdown`);
  for (const id of ['EDGE', 'CORE1', 'CORE2', 'ACC1', 'ACC2', 'ACC3']) L.cfg(id, `hostname ${id}`);
  L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
  L.server('INET', { http: true });
  L.host('SRV1', { ip: '10.80.100.10/24', gw: '10.80.100.1' });
  L.host('WEB', { ip: '10.80.100.20/24', gw: '10.80.100.1' });
  L.server('WEB', { http: true });
  L.host('ADMIN', { ip: '10.80.99.100/24', gw: '10.80.99.1' });
  L.host('PC-ST1', { ip: '10.80.10.51/24', gw: '10.80.10.1' });
  L.host('PC-ST2', { ip: '10.80.10.52/24', gw: '10.80.10.1' });
  L.host('PC-SU1', { ip: '10.80.20.51/24', gw: '10.80.20.1' });
  L.host('PC-SU2', { ip: '10.80.20.52/24', gw: '10.80.20.1' });
}

// ---------------------------------------------------------------- stage solutions
const VLANS = `vlan 10
  name OFFICE
  vlan 20
  name WAREHOUSE
  vlan 99
  name MGMT
  vlan 100
  name SERVER
  vlan 999
  name NATIVE`;
const TRUNK = `switchport mode trunk
  switchport trunk native vlan 999
  switchport trunk allowed vlan 10,20,99,100,999`;
const core1 = (sw) => `vtp mode transparent
  spanning-tree mode rapid-pvst
  ${VLANS}
  interface range fa0/23 - 24
  channel-group 1 mode active
  interface port-channel 1
  switchport trunk encapsulation dot1q
  ${TRUNK}
  interface range fa0/1 - 3
  switchport trunk encapsulation dot1q
  ${TRUNK}
  ${sw}`;
const access = (rest) => `vtp mode transparent
  spanning-tree mode rapid-pvst
  ${VLANS}
  interface range gi0/1 - 2
  ${TRUNK}
  ${rest}`;

export const STAGE1 = {
  config: {
    CORE1: core1('spanning-tree vlan 10,99 root primary\n  spanning-tree vlan 20,100 root secondary'),
    CORE2: core1('spanning-tree vlan 20,100 root primary\n  spanning-tree vlan 10,99 root secondary'),
    ACC1: access(`interface range fa0/1 - 10
      switchport mode access
      switchport access vlan 10
      spanning-tree portfast
      interface range fa0/11 - 20
      switchport mode access
      switchport access vlan 20
      spanning-tree portfast
      interface vlan 99
      ip address 10.80.99.11 255.255.255.0
      no shutdown
      ip default-gateway 10.80.99.1`),
    ACC2: access(`interface range fa0/1 - 10
      switchport mode access
      switchport access vlan 10
      spanning-tree portfast
      interface range fa0/11 - 20
      switchport mode access
      switchport access vlan 20
      spanning-tree portfast
      interface vlan 99
      ip address 10.80.99.12 255.255.255.0
      no shutdown
      ip default-gateway 10.80.99.1`),
    ACC3: access(`interface range fa0/1 - 10
      switchport mode access
      switchport access vlan 100
      spanning-tree portfast
      interface fa0/24
      switchport mode access
      switchport access vlan 99
      spanning-tree portfast
      interface vlan 99
      ip address 10.80.99.13 255.255.255.0
      no shutdown
      ip default-gateway 10.80.99.1`),
  },
};

const svis = (me, active) => [10, 20, 99, 100].map((v) => `interface vlan ${v}
  ip address 10.80.${v}.${me} 255.255.255.0
  standby ${v} ip 10.80.${v}.1
  ${active.includes(v) ? `standby ${v} priority 110\n  ` : ''}standby ${v} preempt
  no shutdown`).join('\n  ');
const coreL3 = (me, active, transit, uplink, rid) => `ip routing
  vlan 900
  name TRANSIT
  interface port-channel 1
  switchport trunk allowed vlan add 900
  ${svis(me, active)}
  interface vlan 900
  ip address ${transit} 255.255.255.252
  no shutdown
  interface gi0/1
  no switchport
  ip address ${uplink} 255.255.255.252
  no shutdown
  router ospf 1
  router-id ${rid}
  network 10.80.0.0 0.0.255.255 area 0
  passive-interface vlan 10
  passive-interface vlan 20
  passive-interface vlan 99
  passive-interface vlan 100`;

export const STAGE2 = {
  config: {
    CORE1: coreL3(2, [10, 99], '10.80.0.9', '10.80.0.2', '10.0.80.2'),
    CORE2: coreL3(3, [20, 100], '10.80.0.10', '10.80.0.6', '10.0.80.3'),
    EDGE: `interface gi0/0
      ip address 10.80.0.1 255.255.255.252
      no shutdown
      interface gi0/1
      ip address 10.80.0.5 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.80.1
      network 10.80.0.0 0.0.0.7 area 0`,
  },
};

const mgmtPlane = `ntp server 10.80.100.10
  service timestamps log datetime msec
  logging host 10.80.100.10
  logging trap notifications`;
const helpers = `interface vlan 10
  ip helper-address 10.80.100.10
  interface vlan 20
  ip helper-address 10.80.100.10`;

export const STAGE3 = {
  config: {
    CORE1: `${helpers}\n  ${mgmtPlane}`,
    CORE2: `${helpers}\n  ${mgmtPlane}`,
    ACC1: mgmtPlane,
    ACC2: mgmtPlane,
    ACC3: mgmtPlane,
    EDGE: `interface gi0/0
      ip nat inside
      interface gi0/1
      ip nat inside
      interface gi0/2
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      router ospf 1
      default-information originate
      ip access-list standard NAT-INSIDE
      permit 10.80.0.0 0.0.255.255
      ip nat inside source list NAT-INSIDE interface gi0/2 overload
      ip nat inside source static tcp 10.80.100.20 80 interface gi0/2 80
      ${mgmtPlane}`,
  },
  hosts: { 'PC-ST1': { dhcp: true }, 'PC-ST2': { dhcp: true }, 'PC-SU1': { dhcp: true }, 'PC-SU2': { dhcp: true } },
  servers: {
    SRV1: {
      dhcp: [
        { name: 'OFFICE', gateway: '10.80.10.1', dns: '10.80.100.10', start: '10.80.10.101', mask: '255.255.255.0', max: 100 },
        { name: 'WAREHOUSE', gateway: '10.80.20.1', dns: '10.80.100.10', start: '10.80.20.101', mask: '255.255.255.0', max: 100 },
      ],
      dns: [{ name: 'www.campus.nurimarket.example', value: '10.80.100.20' }, { name: 'srv1.campus.nurimarket.example', value: '10.80.100.10' }],
      ntp: true,
      syslog: true,
    },
  },
};

const ssh = `ip domain-name campus.nurimarket.example
  username netadmin secret Campus2026
  crypto key generate rsa modulus 1024
  ip ssh version 2
  ip access-list standard MGMT-ONLY
  permit 10.80.99.0 0.0.0.255
  line vty 0 15
  login local
  transport input ssh
  access-class MGMT-ONLY in`;
const policy = `ip dhcp relay information trust-all
  ip access-list extended WAREHOUSE-POLICY
  deny ip 10.80.20.0 0.0.0.255 10.80.10.0 0.0.0.255
  deny ip 10.80.20.0 0.0.0.255 10.80.99.0 0.0.0.255
  permit ip any any
  interface vlan 20
  ip access-group WAREHOUSE-POLICY in`;
const userAccess = `ip dhcp snooping
  ip dhcp snooping vlan 10,20
  ip arp inspection vlan 10,20
  interface range fa0/1 - 20
  switchport port-security
  switchport port-security maximum 2
  switchport port-security mac-address sticky
  switchport port-security violation restrict
  spanning-tree bpduguard enable
  interface range gi0/1 - 2
  ip dhcp snooping trust
  ip arp inspection trust`;

export const STAGE4 = {
  config: {
    CORE1: `${policy}\n  ${ssh}`,
    CORE2: `${policy}\n  ${ssh}`,
    ACC1: `${userAccess}\n  ${ssh}`,
    ACC2: `${userAccess}\n  ${ssh}`,
    ACC3: `interface range fa0/1 - 10 , fa0/24
      spanning-tree bpduguard enable
      ${ssh}`,
  },
  // ipconfig /renew after snooping is on
  hosts: { 'PC-ST1': { dhcp: true }, 'PC-ST2': { dhcp: true }, 'PC-SU1': { dhcp: true }, 'PC-SU2': { dhcp: true } },
};

export const STAGES = [STAGE1, STAGE2, STAGE3, STAGE4];

// topology + stages 1..n-1 applied (the starting state of stage n)
export function buildStage(L, n) {
  buildTopology(L);
  for (const s of STAGES.slice(0, n - 1)) {
    for (const [id, text] of Object.entries(s.config || {})) L.cfg(id, text);
    for (const [id, o] of Object.entries(s.hosts || {})) L.host(id, o);
    for (const [id, o] of Object.entries(s.servers || {})) L.server(id, o);
  }
}

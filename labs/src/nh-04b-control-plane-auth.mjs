// NH 4-2: 제어·관리 평면 보호 — OSPF MD5 인증으로 키 없는 라우터(ROGUE-R)의 경로 주입 막기, NTP 인증
// 엔진 메모: OSPF MD5는 키 값을 비교해 일치 여부만 판정한다(실제 해시 없음). show ip ospf interface에 인증 줄이 없어
// (src/ios/show.js) 인증 설정은 running-config로 채점한다. NTP 서버(SRV)의 키는 서버 설정 창에서 넣는다.
import { ifLine } from '../lib/util.mjs';

const DEV = ['HQ-R1', 'HQ-D1', 'HQ-D2'];
const OSPF_IF = { 'HQ-R1': 'GigabitEthernet0/0', 'HQ-D1': 'Vlan99', 'HQ-D2': 'Vlan99' };
const ntpCfg = (d) => ({ id: `ntp-cfg-${d}`, title: `${d} NTP 인증 설정(authenticate, trusted-key, server key)`, points: 1, type: 'config', device: d, match: '^(?=[\\s\\S]*^ntp authenticate$)(?=[\\s\\S]*^ntp trusted-key 1$)(?=[\\s\\S]*^ntp server 10\\.20\\.100\\.10 key 1$)' });

export default {
  id: 'nh-04b-control-plane-auth',
  title: 'NH 4-2 — 라우팅과 시간의 위조 막기',
  track: 'NH 보안',
  level: 3,
  minutes: 40,
  topics: ['제어 평면 보호', 'OSPF MD5 인증', 'ip ospf message-digest-key', '경로 주입', '관리 평면 보호', 'NTP 인증', 'ntp trusted-key'],
  task: `[상황] 보안 감사 보고서의 지적 12·13번을 조치한다.
- 지적 12: 본사 OSPF(프로세스 1, 영역 0)에 인증이 없다. 관리 VLAN 99에 누군가 꽂아 둔 라우터 ROGUE-R가 OSPF 이웃이 되어, 데이터센터 서버 대역이라며 10.40.100.0/24를 광고하고 있다.
- 지적 13: HQ-R1, HQ-D1, HQ-D2가 인증 없는 NTP를 따른다. 로그 시각이 증거가 되려면 시간 출처를 확인할 수 있어야 한다.
OSPF는 HQ-R1 Gi0/0과 HQ-D1·HQ-D2의 Vlan99 사이(관리 VLAN 99)에서 돈다. ROGUE-R는 건드리지 말고(포트도 그대로 둔다) 인증으로만 떼어 낸다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.20.99.1/24 | HQ-D1 Fa0/24 (VLAN 99), OSPF |
| HQ-R1 | Gi0/1 | 10.20.100.1/24 | 서버 대역, OSPF |
| HQ-D1 | Vlan99 / Vlan10 | 10.20.99.2/24, 10.20.10.1/24 | 분배 1 |
| HQ-D2 | Vlan99 / Vlan20 | 10.20.99.3/24, 10.20.20.1/24 | 분배 2 (HQ-D1 Gi0/1과 트렁크) |
| ROGUE-R | Gi0/0 | 10.20.99.66/24 | HQ-D1 Fa0/23 (VLAN 99), 허가하지 않은 라우터 |
| SRV | | 10.20.100.10/24 | NTP 서버 |
| SALES-PC / DEV-PC | | 10.20.10.10, 10.20.20.10 | HQ-D1 Fa0/1, HQ-D2 Fa0/1 |

[키]
| 항목 | 값 |
|---|---|
| OSPF MD5 키 | 번호 1, Nuri#Ospf26 |
| NTP 인증 키 | 번호 1, MD5, Nuri#Time26 |

[과제]
1. HQ-R1에서 show ip ospf neighbor와 show ip route ospf로 ROGUE-R가 이웃이 되어 경로를 넣고 있는지 확인한다.
2. HQ-R1 Gi0/0, HQ-D1·HQ-D2 Vlan99에 OSPF MD5 인증을 건다(인터페이스 단위든 영역 단위든 된다). 한 장비만 먼저 걸면 정상 이웃까지 끊긴다는 것을 확인하고 나머지 장비를 맞춘다.
3. ROGUE-R가 이웃 목록과 라우팅 표에서 사라졌는지, 정상 이웃은 FULL로 돌아왔는지 확인한다.
4. SRV의 NTP 서비스에 인증 키(번호 1, Nuri#Time26)를 넣는다.
5. HQ-R1, HQ-D1, HQ-D2에서 NTP 인증을 켜고, 같은 키를 만들어 신뢰 키로 지정한 뒤 그 키로 SRV(10.20.100.10)를 NTP 서버로 지정한다.

[확인]
- show ip ospf neighbor, show ip route ospf, show running-config | section interface (인증 설정)
- show ntp status, show ntp associations
- SALES-PC → DEV-PC ping`,
  build(L) {
    L.dev('server', 'SRV', 160, 80);
    L.dev('router', 'HQ-R1', 420, 80);
    L.dev('l3switch', 'HQ-D1', 260, 280);
    L.dev('l3switch', 'HQ-D2', 600, 280);
    L.dev('router', 'ROGUE-R', 80, 300);
    L.dev('pc', 'SALES-PC', 260, 480);
    L.dev('pc', 'DEV-PC', 600, 480);
    L.link('HQ-R1', 'Gi0/1', 'SRV', 'Fa0');
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Fa0/24');
    L.link('ROGUE-R', 'Gi0/0', 'HQ-D1', 'Fa0/23');
    L.link('HQ-D1', 'Gi0/1', 'HQ-D2', 'Gi0/1');
    L.link('SALES-PC', 'Fa0', 'HQ-D1', 'Fa0/1');
    L.link('DEV-PC', 'Fa0', 'HQ-D2', 'Fa0/1');
    L.cfg('HQ-R1', `hostname HQ-R1
      interface GigabitEthernet0/0
      ip address 10.20.99.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.20.99.0 0.0.0.255 area 0
      network 10.20.100.0 0.0.0.255 area 0
      exit
      ntp server 10.20.100.10`);
    for (const [d, n, v, rid] of [['HQ-D1', 2, 10, '10.0.20.2'], ['HQ-D2', 3, 20, '10.0.20.3']]) {
      L.cfg(d, `hostname ${d}
        ip routing
        vlan 99
        name MGMT
        vlan 10
        name SALES
        vlan 20
        name DEV
        interface GigabitEthernet0/1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan ${v}
        interface range FastEthernet0/23 - 24
        switchport mode access
        switchport access vlan 99
        interface vlan 99
        ip address 10.20.99.${n} 255.255.255.0
        no shutdown
        interface vlan ${v}
        ip address 10.20.${v}.1 255.255.255.0
        no shutdown
        router ospf 1
        router-id ${rid}
        network 10.20.0.0 0.0.255.255 area 0
        passive-interface vlan ${v}
        exit
        ntp server 10.20.100.10`);
    }
    L.cfg('ROGUE-R', `hostname ROGUE-R
      interface GigabitEthernet0/0
      ip address 10.20.99.66 255.255.255.0
      no shutdown
      interface Loopback1
      ip address 10.40.100.1 255.255.255.0
      ip ospf network point-to-point
      router ospf 1
      router-id 10.40.100.1
      network 0.0.0.0 255.255.255.255 area 0`);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.server('SRV', { ntp: true });
    L.host('SALES-PC', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('DEV-PC', { ip: '10.20.20.10/24', gw: '10.20.20.1' });
  },
  checks: [
    { id: 'nbr-r1', title: 'HQ-R1 정상 OSPF 이웃 2개', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip ospf neighbor', match: '^(?=[\\s\\S]*^10\\.0\\.20\\.2\\s+\\d+\\s+FULL)(?=[\\s\\S]*^10\\.0\\.20\\.3\\s+\\d+\\s+FULL)' },
    { id: 'nbr-d2', title: 'HQ-D2 OSPF 이웃 2개 이상', points: 1, type: 'ospfNeighbors', device: 'HQ-D2', count: 2 },
    { id: 'rogue-r1', title: 'HQ-R1 이웃에 ROGUE-R 없음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip ospf neighbor', match: '^10\\.40\\.100\\.1\\s', absent: true },
    { id: 'rogue-d1', title: 'HQ-D1 이웃에 ROGUE-R 없음', points: 1, type: 'show', device: 'HQ-D1', command: 'show ip ospf neighbor', match: '^10\\.40\\.100\\.1\\s', absent: true },
    { id: 'route-r1', title: 'HQ-R1에 주입 경로 10.40.100.0/24 없음', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.40.100.0/24', expect: false },
    { id: 'route-d2', title: 'HQ-D2에 주입 경로 없음', points: 1, type: 'route', device: 'HQ-D2', prefix: '10.40.100.0/24', expect: false },
    { id: 'md5-d1', title: 'HQ-D1 Vlan99 MD5 인증(키 1, 인터페이스 또는 영역 단위)', points: 1, type: 'config', device: 'HQ-D1', match: String.raw`^(?=[\s\S]*^interface Vlan99\n(?: .*\n)*? ip ospf message-digest-key 1 md5 \S+$)(?=[\s\S]*(?:^interface Vlan99\n(?: .*\n)*? ip ospf authentication message-digest$|^ area 0 authentication message-digest$))` },
    { id: 'md5-r1', title: 'HQ-R1 Gi0/0 MD5 키 1', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/0', 'ip ospf message-digest-key 1 md5 \\S+') },
    { id: 'route-ok', title: 'HQ-R1에 정상 경로 10.20.20.0/24 (O)', points: 1, type: 'route', device: 'HQ-R1', prefix: '10.20.20.0/24', code: 'O' },
    { id: 'p-pcs', title: 'SALES-PC → DEV-PC', points: 1, type: 'ping', from: 'SALES-PC', to: '10.20.20.10' },
    ...DEV.map(ntpCfg),
    ...DEV.map((d) => ({ id: `ntp-sync-${d}`, title: `${d} NTP 동기화`, points: 1, type: 'show', device: d, command: 'show ntp status', match: 'Clock is synchronized, stratum 2, reference is 10\\.20\\.100\\.10' })),
    { id: 'ntp-enforced', title: '키가 틀리면 동기화하지 않음(HQ-D2 키를 바꿔 시험)', points: 1, type: 'failover', fault: [{ device: 'HQ-D2', config: 'ntp authentication-key 1 md5 WrongKey' }], checks: [{ id: 'unsync', type: 'show', device: 'HQ-D2', command: 'show ntp status', match: 'Clock is unsynchronized' }] },
  ],
  solution: {
    config: Object.fromEntries(DEV.map((d) => [d, `interface ${OSPF_IF[d]}
      ip ospf authentication message-digest
      ip ospf message-digest-key 1 md5 Nuri#Ospf26
      exit
      ntp authentication-key 1 md5 Nuri#Time26
      ntp trusted-key 1
      ntp authenticate
      no ntp server 10.20.100.10
      ntp server 10.20.100.10 key 1`])),
    servers: { SRV: { ntp: { keyId: 1, key: 'Nuri#Time26' } } },
  },
};

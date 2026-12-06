// 실기 평가형 2: 스위칭 종합 (NetAcad SRWE PTSA 형식 참고, 무선 제외, 지문·주소는 새로 작성)
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['vlan', '1. VLAN·access 포트·미사용 포트'],
  ['trunk', '2. 트렁크'],
  ['ec', '3. EtherChannel'],
  ['route', '4. VLAN 간 라우팅·관리 주소'],
  ['dhcp', '5. DHCPv4'],
  ['psec', '6. 포트 보안'],
  ['stp', '7. STP'],
];

const vlansRe = '^20\\s+ACCT\\s[\\s\\S]*^30\\s+ENG\\s[\\s\\S]*^50\\s+MGMT\\s[\\s\\S]*^99\\s+NATIVE\\s[\\s\\S]*^999\\s+PARKING\\s';
const allowedRe = (port) => `^Port\\s+Vlans allowed on trunk\\n(?:.*\\n)*?${port}\\s+20,30,50,99$`;
const nativeRe = (port) => `^${port}\\s+on\\s+802\\.1q\\s+trunking\\s+99$`;
const pfRe = (port) => `(?:^spanning-tree portfast default$|${ifLine(port, 'spanning-tree portfast')})`;
const bgRe = (port) => `(?:^spanning-tree portfast bpduguard default$|${ifLine(port, 'spanning-tree bpduguard enable')})`;
const edgeRe = (port) => `^(?=[\\s\\S]*${pfRe(port)})(?=[\\s\\S]*${bgRe(port)})`;
const psecRe = 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Restrict\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n';

const checks = [
  // 1. VLAN
  { id: 's1-vlans', part: 'vlan', title: 'S1 VLAN 20·30·50·99·999 이름', points: 3, type: 'show', device: 'S1', command: 'show vlan brief', match: vlansRe },
  { id: 's2-vlans', part: 'vlan', title: 'S2 VLAN 이름', points: 2, type: 'show', device: 'S2', command: 'show vlan brief', match: vlansRe },
  { id: 's3-vlans', part: 'vlan', title: 'S3 VLAN 이름', points: 2, type: 'show', device: 'S3', command: 'show vlan brief', match: vlansRe },
  { id: 's2-v20', part: 'vlan', title: 'S2 Fa0/5-10 → VLAN 20', points: 2, type: 'vlan', device: 'S2', vlan: 20, ports: ['Fa0/5', 'Fa0/6', 'Fa0/10'] },
  { id: 's2-v50', part: 'vlan', title: 'S2 Fa0/24 → VLAN 50', points: 1, type: 'vlan', device: 'S2', vlan: 50, ports: ['Fa0/24'] },
  { id: 's3-v30', part: 'vlan', title: 'S3 Fa0/11-15 → VLAN 30', points: 2, type: 'vlan', device: 'S3', vlan: 30, ports: ['Fa0/11', 'Fa0/15'] },
  { id: 's3-v20', part: 'vlan', title: 'S3 Fa0/5-10 → VLAN 20', points: 1, type: 'vlan', device: 'S3', vlan: 20, ports: ['Fa0/5', 'Fa0/6'] },
  { id: 's2-park', part: 'vlan', title: 'S2 미사용 포트 VLAN 999', points: 1, type: 'vlan', device: 'S2', vlan: 999, ports: ['Fa0/16', 'Fa0/23'] },
  { id: 's3-park', part: 'vlan', title: 'S3 미사용 포트 VLAN 999', points: 1, type: 'vlan', device: 'S3', vlan: 999, ports: ['Fa0/16', 'Fa0/23'] },
  { id: 's2-shut', part: 'vlan', title: 'S2 미사용 포트 shutdown', points: 1, type: 'show', device: 'S2', command: 'show interfaces status', match: '^Fa0/16\\s+disabled[\\s\\S]*^Fa0/23\\s+disabled' },
  { id: 's3-shut', part: 'vlan', title: 'S3 미사용 포트 shutdown', points: 2, type: 'show', device: 'S3', command: 'show interfaces status', match: '^Fa0/16\\s+disabled[\\s\\S]*^Fa0/20\\s+disabled[\\s\\S]*^Fa0/23\\s+disabled' },
  // 2. 트렁크
  { id: 'tr-s1-r1', part: 'trunk', title: 'S1 Gi0/1 (R1 쪽) 트렁크', points: 2, type: 'trunk', device: 'S1', port: 'Gi0/1' },
  { id: 'tr-s1-s3', part: 'trunk', title: 'S1–S3 트렁크', points: 2, type: 'trunk', device: 'S1', port: 'Fa0/3' },
  { id: 'tr-s2-s3', part: 'trunk', title: 'S2–S3 트렁크', points: 2, type: 'trunk', device: 'S2', port: 'Fa0/4' },
  { id: 'native-s3', part: 'trunk', title: 'S3 트렁크 native VLAN 99', points: 2, type: 'show', device: 'S3', command: 'show interfaces trunk', match: `${nativeRe('Fa0/3')}\\n${nativeRe('Fa0/4')}` },
  { id: 'allowed-s3', part: 'trunk', title: 'S3 트렁크 허용 VLAN', points: 2, type: 'show', device: 'S3', command: 'show interfaces trunk', match: allowedRe('Fa0/3') },
  { id: 'nonego-s3', part: 'trunk', title: 'S3 트렁크 DTP 끔', points: 2, type: 'config', device: 'S3', match: `${ifLine('FastEthernet0/3', 'switchport nonegotiate')}[\\s\\S]*${ifLine('FastEthernet0/4', 'switchport nonegotiate')}` },
  { id: 'allowed-s1', part: 'trunk', title: 'S1 Gi0/1 허용 VLAN·native 99', points: 2, type: 'show', device: 'S1', command: 'show interfaces trunk', match: `${nativeRe('Gi0/1')}[\\s\\S]*${allowedRe('Gi0/1')}` },
  // 3. EtherChannel
  { id: 'po1-s1', part: 'ec', title: 'S1 Po1 LACP 묶음', points: 4, type: 'show', device: 'S1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/1\\(P\\) Fa0/2\\(P\\)' },
  { id: 'po1-s2', part: 'ec', title: 'S2 Po1 LACP 묶음', points: 2, type: 'show', device: 'S2', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/1\\(P\\) Fa0/2\\(P\\)' },
  { id: 'po1-trunk', part: 'ec', title: 'Po1 트렁크(native 99, 허용 VLAN)', points: 2, type: 'show', device: 'S2', command: 'show interfaces trunk', match: `${nativeRe('Po1')}[\\s\\S]*${allowedRe('Po1')}` },
  // 4. 라우팅·관리
  { id: 'sub30', part: 'route', title: 'R1 Gi0/0.30 dot1Q 30', points: 2, type: 'config', device: 'R1', match: ifLine('GigabitEthernet0/0.30', 'encapsulation dot1Q 30') },
  { id: 'p-admin-gw20', part: 'route', title: 'ADMIN → VLAN 20 게이트웨이', points: 2, type: 'ping', from: 'ADMIN', to: '10.62.20.1' },
  { id: 'p-admin-s3', part: 'route', title: 'ADMIN → S3 관리 주소', points: 3, type: 'ping', from: 'ADMIN', to: '10.62.50.13' },
  { id: 'p-admin-srv', part: 'route', title: 'ADMIN → SRV', points: 2, type: 'ping', from: 'ADMIN', to: '172.31.62.10' },
  { id: 'p-s3-srv', part: 'route', title: 'S3 → SRV (S3 기본 게이트웨이)', points: 3, type: 'ping', from: 'S3', to: '172.31.62.10' },
  { id: 's2-gw', part: 'route', title: 'S2 기본 게이트웨이', points: 2, type: 'config', device: 'S2', match: '^ip default-gateway 10\\.62\\.50\\.1$' },
  // 5. DHCP
  { id: 'dhcp-a1', part: 'dhcp', title: 'PC-A1 DHCP(VLAN 20)', points: 3, type: 'hostIp', device: 'PC-A1', dhcp: true, subnet: '10.62.20.0/24' },
  { id: 'dhcp-a2', part: 'dhcp', title: 'PC-A2 DHCP(VLAN 20, S3 경유)', points: 3, type: 'hostIp', device: 'PC-A2', dhcp: true, subnet: '10.62.20.0/24' },
  { id: 'dhcp-e1', part: 'dhcp', title: 'PC-E1 DHCP(VLAN 30)', points: 3, type: 'hostIp', device: 'PC-E1', dhcp: true, subnet: '10.62.30.0/24' },
  { id: 'dhcp-excl', part: 'dhcp', title: '제외 범위(첫 임대 .51)', points: 2, type: 'show', device: 'R1', command: 'show ip dhcp binding', match: '^10\\.62\\.(20|30)\\.51\\s' },
  { id: 'dhcp-dns', part: 'dhcp', title: 'PC-E1 → www.corp.ptsa.lab (DNS 옵션)', points: 3, type: 'show', device: 'PC-E1', command: 'ping www.corp.ptsa.lab', match: 'Reply from 172\\.31\\.62\\.10' },
  { id: 'dhcp-domain', part: 'dhcp', title: 'PC-A1 도메인 이름 옵션', points: 2, type: 'show', device: 'PC-A1', command: 'ipconfig', match: 'DNS Suffix[.]+: corp\\.ptsa\\.lab$' },
  // 6. 포트 보안
  { id: 'psec-s2', part: 'psec', title: 'S2 Fa0/6 포트 보안(최대 2, restrict)', points: 4, type: 'show', device: 'S2', command: 'show port-security interface fa0/6', match: psecRe },
  { id: 'sticky-s2', part: 'psec', title: 'S2 Fa0/6 sticky 주소 학습', points: 3, type: 'config', device: 'S2', match: ifLine('FastEthernet0/6', 'switchport port-security mac-address sticky [0-9A-F]{4}\\.[0-9A-F]{4}\\.[0-9A-F]{4}') },
  { id: 'psec-s3e', part: 'psec', title: 'S3 Fa0/11 포트 보안', points: 3, type: 'show', device: 'S3', command: 'show port-security interface fa0/11', match: psecRe },
  { id: 'psec-s3a', part: 'psec', title: 'S3 Fa0/9 포트 보안(빈 포트)', points: 2, type: 'show', device: 'S3', command: 'show port-security interface fa0/9', match: psecRe },
  // 7. STP
  { id: 'rstp-s1', part: 'stp', title: 'S1 Rapid PVST+', points: 2, type: 'show', device: 'S1', command: 'show spanning-tree vlan 20', match: 'Spanning tree enabled protocol rstp' },
  { id: 'rstp-s3', part: 'stp', title: 'S3 Rapid PVST+', points: 2, type: 'show', device: 'S3', command: 'show spanning-tree vlan 30', match: 'Spanning tree enabled protocol rstp' },
  { id: 'root20', part: 'stp', title: 'S1 VLAN 20 루트', points: 2, type: 'stpRoot', device: 'S1', vlan: 20 },
  { id: 'root30', part: 'stp', title: 'S1 VLAN 30 루트', points: 2, type: 'stpRoot', device: 'S1', vlan: 30 },
  { id: 'root50', part: 'stp', title: 'S1 VLAN 50 루트', points: 2, type: 'stpRoot', device: 'S1', vlan: 50 },
  { id: 's2-prio', part: 'stp', title: 'S2 VLAN 30 우선순위 28672', points: 2, type: 'show', device: 'S2', command: 'show spanning-tree vlan 30', match: 'Bridge ID\\s+Priority\\s+28702\\s' },
  { id: 's3-altn', part: 'stp', title: 'S3 Fa0/4 대체 포트(VLAN 20)', points: 2, type: 'show', device: 'S3', command: 'show spanning-tree vlan 20', match: '^Fa0/4\\s+Altn BLK' },
  { id: 'edge-s2', part: 'stp', title: 'S2 Fa0/6 PortFast·BPDU Guard', points: 2, type: 'config', device: 'S2', match: edgeRe('FastEthernet0/6') },
  { id: 'bpdug-s3', part: 'stp', title: 'S3 Fa0/11 PortFast·BPDU Guard', points: 2, type: 'config', device: 'S3', match: edgeRe('FastEthernet0/11') },
];

export default {
  id: 'ptsa-2-switching',
  title: '실기 평가 2 — 스위칭 종합(VLAN, 트렁크, EtherChannel, DHCPv4, 포트 보안, STP)',
  track: 'CCNA',
  level: 2,
  minutes: 90,
  topics: ['VLAN', '트렁크', 'native VLAN', 'DTP', 'EtherChannel LACP', 'Router-on-a-stick', 'DHCPv4', '포트 보안', 'Rapid PVST+', 'PortFast', 'BPDU Guard'],
  task: `[평가 안내] 제한 시간 90분. 호스트 이름과 SRV·ADMIN 주소는 설정되어 있고, 나머지 설정은 비어 있다. SRV 는 수정하지 않는다. 배점은 맨 아래 표와 같다.

[연결]
- R1 Gi0/0 ↔ S1 Gi0/1, R1 Gi0/1 ↔ SRV
- S1 Fa0/1, Fa0/2 ↔ S2 Fa0/1, Fa0/2 (EtherChannel)
- S1 Fa0/3 ↔ S3 Fa0/3, S2 Fa0/4 ↔ S3 Fa0/4
- PC-A1: S2 Fa0/6, ADMIN: S2 Fa0/24, PC-A2: S3 Fa0/6, PC-E1: S3 Fa0/11

[VLAN 과 주소]
| VLAN | 이름 | 서브넷 | 게이트웨이(R1) |
|---|---|---|---|
| 20 | ACCT | 10.62.20.0/24 | 10.62.20.1 (Gi0/0.20) |
| 30 | ENG | 10.62.30.0/24 | 10.62.30.1 (Gi0/0.30) |
| 50 | MGMT | 10.62.50.0/24 | 10.62.50.1 (Gi0/0.50) |
| 99 | NATIVE | 없음 | 없음 |
| 999 | PARKING | 없음 | 없음 |

| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/1 | 172.31.62.1/24 |
| S1 / S2 / S3 | VLAN 50 | 10.62.50.11 / .12 / .13 (/24), 게이트웨이 10.62.50.1 |
| SRV | NIC | 172.31.62.10/24 (DNS·웹 서버, 설정됨) |
| ADMIN | NIC | 10.62.50.100/24 (설정됨) |
| PC-A1, PC-A2, PC-E1 | NIC | DHCP (설정됨) |

[요구사항]
1. VLAN·access 포트
   - S1, S2, S3 모두에 위 표의 VLAN 다섯 개를 이름과 함께 만든다.
   - S2: Fa0/5-10 은 VLAN 20, Fa0/11-15 는 VLAN 30, Fa0/24 는 VLAN 50 access 포트.
   - S3: Fa0/5-10 은 VLAN 20, Fa0/11-15 는 VLAN 30 access 포트.
   - S2·S3 의 Fa0/16-23 은 VLAN 999 access 포트로 두고 shutdown 한다.
2. 트렁크: 스위치 사이 링크와 S1 Gi0/1 을 802.1Q 트렁크로 고정한다.
   - native VLAN 99, 허용 VLAN 은 20,30,50,99 만.
   - S1 Fa0/3, S3 Fa0/3, S2 Fa0/4, S3 Fa0/4 는 DTP 협상을 끈다(S1 Gi0/1 과 Port-channel 1 의 DTP 설정은 요구하지 않는다).
3. EtherChannel: S1–S2 의 Fa0/1-2 를 LACP 로 묶어 Port-channel 1 을 만들고, native VLAN 99, 허용 VLAN 20,30,50,99 인 트렁크로 쓴다.
4. VLAN 간 라우팅·관리 주소
   - R1 Gi0/0 에 VLAN 20, 30, 50 서브인터페이스(Gi0/0.20, .30, .50)를 만들어 라우팅한다. Gi0/1 주소를 넣는다.
   - S1, S2, S3 에 VLAN 50 관리 주소와 기본 게이트웨이를 넣는다.
5. DHCPv4 (R1)
   - 풀 ACCT-POOL: 10.62.20.0/24, 풀 ENG-POOL: 10.62.30.0/24.
   - 기본 게이트웨이는 각 VLAN 게이트웨이, DNS 서버 172.31.62.10, 도메인 이름 corp.ptsa.lab.
   - 각 서브넷의 .1 ~ .50 은 임대하지 않는다.
6. 포트 보안: S2 와 S3 의 Fa0/5-15 에 포트 보안을 켠다. 최대 MAC 주소 2개, sticky 학습, 위반 시 restrict.
7. STP
   - S1, S2, S3 모두 Rapid PVST+ 를 쓴다.
   - S1 은 VLAN 20, 30, 50 의 루트 브리지가 된다(root primary 또는 우선순위 24576).
   - S2 는 VLAN 20, 30, 50 의 우선순위를 28672 로 한다.
   - S2·S3 의 Fa0/5-15 와 S2 Fa0/24 는 PortFast 와 BPDU Guard 를 켠다(인터페이스별 또는 전역 기본값).

[확인]
- PC-A1, PC-A2, PC-E1 이 DHCP 주소(.51 부터)를 받고 www.corp.ptsa.lab 에 ping 된다.
- ADMIN 에서 S1~S3 관리 주소와 SRV 에 ping 된다.
- S3 의 VLAN 20 에서 Fa0/4 가 대체(Alternate) 포트로 차단된다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'SRV', 140, 70);
    L.dev('router', 'R1', 420, 70);
    L.dev('switch', 'S1', 420, 220);
    L.dev('switch', 'S2', 240, 380);
    L.dev('switch', 'S3', 600, 380);
    L.dev('pc', 'PC-A1', 120, 540);
    L.dev('pc', 'ADMIN', 300, 560);
    L.dev('pc', 'PC-A2', 520, 560);
    L.dev('pc', 'PC-E1', 700, 540);
    L.link('R1', 'Gi0/1', 'SRV', 'Fa0');
    L.link('R1', 'Gi0/0', 'S1', 'Gi0/1');
    L.link('S1', 'Fa0/1', 'S2', 'Fa0/1');
    L.link('S1', 'Fa0/2', 'S2', 'Fa0/2');
    L.link('S1', 'Fa0/3', 'S3', 'Fa0/3');
    L.link('S2', 'Fa0/4', 'S3', 'Fa0/4');
    L.link('PC-A1', 'Fa0', 'S2', 'Fa0/6');
    L.link('ADMIN', 'Fa0', 'S2', 'Fa0/24');
    L.link('PC-A2', 'Fa0', 'S3', 'Fa0/6');
    L.link('PC-E1', 'Fa0', 'S3', 'Fa0/11');
    L.cfg('R1', 'hostname R1');
    L.cfg('S1', 'hostname S1');
    L.cfg('S2', 'hostname S2');
    L.cfg('S3', 'hostname S3');
    L.host('SRV', { ip: '172.31.62.10/24', gw: '172.31.62.1' });
    L.server('SRV', { http: true, dns: [{ name: 'www.corp.ptsa.lab', value: '172.31.62.10' }] });
    L.host('ADMIN', { ip: '10.62.50.100/24', gw: '10.62.50.1' });
    for (const p of ['PC-A1', 'PC-A2', 'PC-E1']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      S1: `spanning-tree mode rapid-pvst
        vlan 20
        name ACCT
        vlan 30
        name ENG
        vlan 50
        name MGMT
        vlan 99
        name NATIVE
        vlan 999
        name PARKING
        interface range fa0/1 - 2
        channel-group 1 mode active
        interface port-channel 1
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 20,30,50,99
        interface range fa0/3 , g0/1
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 20,30,50,99
        interface fa0/3
        switchport nonegotiate
        spanning-tree vlan 20,30,50 root primary
        interface vlan 50
        ip address 10.62.50.11 255.255.255.0
        no shutdown
        ip default-gateway 10.62.50.1`,
      S2: `spanning-tree mode rapid-pvst
        vlan 20
        name ACCT
        vlan 30
        name ENG
        vlan 50
        name MGMT
        vlan 99
        name NATIVE
        vlan 999
        name PARKING
        interface range fa0/1 - 2
        channel-group 1 mode active
        interface port-channel 1
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 20,30,50,99
        interface fa0/4
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 20,30,50,99
        switchport nonegotiate
        interface range fa0/5 - 10
        switchport mode access
        switchport access vlan 20
        interface range fa0/11 - 15
        switchport mode access
        switchport access vlan 30
        interface range fa0/5 - 15
        switchport port-security
        switchport port-security maximum 2
        switchport port-security mac-address sticky
        switchport port-security violation restrict
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface fa0/24
        switchport mode access
        switchport access vlan 50
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface range fa0/16 - 23
        switchport mode access
        switchport access vlan 999
        shutdown
        spanning-tree vlan 20,30,50 priority 28672
        interface vlan 50
        ip address 10.62.50.12 255.255.255.0
        no shutdown
        ip default-gateway 10.62.50.1`,
      S3: `spanning-tree mode rapid-pvst
        vlan 20
        name ACCT
        vlan 30
        name ENG
        vlan 50
        name MGMT
        vlan 99
        name NATIVE
        vlan 999
        name PARKING
        interface range fa0/3 - 4
        switchport mode trunk
        switchport trunk native vlan 99
        switchport trunk allowed vlan 20,30,50,99
        switchport nonegotiate
        interface range fa0/5 - 10
        switchport mode access
        switchport access vlan 20
        interface range fa0/11 - 15
        switchport mode access
        switchport access vlan 30
        interface range fa0/5 - 15
        switchport port-security
        switchport port-security maximum 2
        switchport port-security mac-address sticky
        switchport port-security violation restrict
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface range fa0/16 - 23
        switchport mode access
        switchport access vlan 999
        shutdown
        interface vlan 50
        ip address 10.62.50.13 255.255.255.0
        no shutdown
        ip default-gateway 10.62.50.1`,
      R1: `ip dhcp excluded-address 10.62.20.1 10.62.20.50
        ip dhcp excluded-address 10.62.30.1 10.62.30.50
        ip dhcp pool ACCT-POOL
        network 10.62.20.0 255.255.255.0
        default-router 10.62.20.1
        dns-server 172.31.62.10
        domain-name corp.ptsa.lab
        ip dhcp pool ENG-POOL
        network 10.62.30.0 255.255.255.0
        default-router 10.62.30.1
        dns-server 172.31.62.10
        domain-name corp.ptsa.lab
        interface g0/0
        no shutdown
        interface g0/0.20
        encapsulation dot1Q 20
        ip address 10.62.20.1 255.255.255.0
        interface g0/0.30
        encapsulation dot1Q 30
        ip address 10.62.30.1 255.255.255.0
        interface g0/0.50
        encapsulation dot1Q 50
        ip address 10.62.50.1 255.255.255.0
        interface g0/1
        ip address 172.31.62.1 255.255.255.0
        no shutdown`,
    },
    hosts: { 'PC-A1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-E1': { dhcp: true } },
  },
};

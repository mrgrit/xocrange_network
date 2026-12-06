// NI 2-1: 증축 층 VLAN 구성 요청 — 요구사항 문서를 요청문으로 바꿔 VLAN·트렁크·SVI·HSRP·DHCP를 맡기고, 결과를 요구사항 대조표로 확인한다
// 시작망: ni-01a의 buildN3 + 증축 층 접근 스위치 HQ-A3(배선만, 설정 없음)와 PC 두 대.
// VLAN 50은 누리마켓 계획에서 음성 VLAN이라 증축 층은 70(물류기획)·71(회의실)을 쓴다.
import { buildN3, ASSIST, N3_TEXT, stb, all } from './ni-01a-first-session.mjs';

const allowedRow = (p, list) => `^${p}\\s+${list}$`;

export default {
  id: 'ni-02a-nl-vlan',
  title: 'NI 2-1 — 증축 층 VLAN 구성을 자연어로 요청하기',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 45,
  topics: ['AI 어시스턴트', '요청문 다섯 요소', '모호성', 'VLAN', '트렁크 허용 VLAN', 'SVI', 'HSRP', 'DHCP 풀', '요구사항 대조표'],
  task: `[상황] 운영 티켓 NI-0201 「본사 3층 증축: 물류기획팀·회의실 VLAN 신설」. 설치 기사가 접근 스위치 HQ-A3와 PC 두 대를 놓고 배선까지 끝냈다(HQ-A3 Gi0/1 – HQ-D1 Fa0/3, HQ-A3 Gi0/2 – HQ-D2 Fa0/3, HQ-PC4 – HQ-A3 Fa0/1, HQ-PC5 – HQ-A3 Fa0/2). HQ-A3는 공장 출고 상태이고, 분배 스위치에는 새 VLAN이 없다. 기존 층(VLAN 10~40, 99)의 통신은 바뀌면 안 된다.

${N3_TEXT}

[요구사항 문서]
| 항목 | 값 |
|---|---|
| VLAN | 70 PLANNING(물류기획), 71 MEETING(회의실). HQ-D1, HQ-D2, HQ-A3에 만든다 |
| HQ-A3 | 호스트 이름 HQ-A3. Gi0/1·Gi0/2 트렁크(허용 VLAN 70,71,99), Fa0/1 VLAN 70, Fa0/2 VLAN 71. 관리 주소 Vlan99 10.20.99.13/24, 기본 게이트웨이 10.20.99.1 |
| 분배 스위치 | HQ-D1·HQ-D2 Fa0/3을 802.1Q 트렁크로(허용 VLAN 70,71,99). 분배 스위치 사이 Gi0/2의 허용 VLAN에 70, 71을 더한다(기존 VLAN은 그대로) |
| 게이트웨이 | SVI 70·71: HQ-D1 10.20.v.2, HQ-D2 10.20.v.3. HSRP 버전 2, 그룹 번호 = VLAN 번호, 가상 IP 10.20.v.1. 기존 VLAN과 같은 방식(HQ-D1 우선순위 110·preempt·Gi0/1 추적 감소 20, HQ-D2 100·preempt) |
| DHCP | HQ-D1에 VLAN별 풀 하나씩. 네트워크 10.20.v.0/24, 기본 게이트웨이 10.20.v.1, DNS 10.40.100.10. 10.20.v.1~10.20.v.10은 나눠 주지 않는다 |
| PC | HQ-PC4, HQ-PC5는 DHCP로 주소를 받는다 |

${ASSIST}

[과제]
1. (비교용) 값을 빼고 "3층에 VLAN 만들어줘"만 먼저 보낸다. 어시스턴트가 스스로 채운 값(VLAN 번호·이름, 포트, 주소)을 도구 기록에서 찾아 적는다. 그다음 랩을 다시 불러오고 어시스턴트를 초기화한다.
2. 요구사항 문서로 요청문을 쓴다. 목적, 대상 장비, 확정값, 제약(기존 VLAN과 다른 포트는 건드리지 않는다), 확인 방법의 다섯 요소를 넣는다. 한 번에 다 보내도 되고 장비별로 나눠 보내도 된다.
3. 요구사항 대조표를 채운다. 줄마다 확인 명령을 정하고, 어시스턴트가 "확인했다"고 한 내용과 직접 친 결과를 나란히 적는다.
   | 요구 | 확인 명령 | 어시스턴트 주장 | 직접 확인 | 일치 |
4. 어긋난 줄이 있으면 요청문을 고쳐 다시 보낼지, CLI에서 직접 고칠지 정해 고친다.
5. 채점한다. 요청문과 대조표는 제출물이다.

[확인]
- HQ-A3·HQ-D1에서 show vlan brief, show interfaces trunk(허용 VLAN 목록)
- HQ-D1에서 show standby brief(Vl70·Vl71 Active), show ip dhcp binding
- HQ-PC4·HQ-PC5에서 ipconfig, 게이트웨이와 SRV-WEB(10.40.100.10)으로 ping
- 기존 층 HQ-PC1에서 SRV-WEB으로 ping이 여전히 되는지`,
  build(L) {
    buildN3(L);
    L.dev('switch', 'HQ-A3', 860, 440);
    L.dev('pc', 'HQ-PC4', 800, 600);
    L.dev('pc', 'HQ-PC5', 920, 600);
    L.link('HQ-A3', 'Gi0/1', 'HQ-D1', 'Fa0/3');
    L.link('HQ-A3', 'Gi0/2', 'HQ-D2', 'Fa0/3');
    L.link('HQ-PC4', 'Fa0', 'HQ-A3', 'Fa0/1');
    L.link('HQ-PC5', 'Fa0', 'HQ-A3', 'Fa0/2');
  },
  checks: [
    { id: 'vlan-d1-70', title: 'HQ-D1 VLAN 70 PLANNING', points: 1, type: 'vlan', device: 'HQ-D1', vlan: 70, name: 'PLANNING' },
    { id: 'vlan-d1-71', title: 'HQ-D1 VLAN 71 MEETING', points: 1, type: 'vlan', device: 'HQ-D1', vlan: 71, name: 'MEETING' },
    { id: 'vlan-d2', title: 'HQ-D2 VLAN 70·71', points: 1, type: 'show', device: 'HQ-D2', command: 'show vlan brief', match: all('^70\\s+PLANNING\\s', '^71\\s+MEETING\\s') },
    { id: 'vlan-a3-70', title: 'HQ-A3 VLAN 70 PLANNING, Fa0/1', points: 2, type: 'vlan', device: 'HQ-A3', vlan: 70, name: 'PLANNING', ports: ['Fa0/1'] },
    { id: 'vlan-a3-71', title: 'HQ-A3 VLAN 71 MEETING, Fa0/2', points: 2, type: 'vlan', device: 'HQ-A3', vlan: 71, name: 'MEETING', ports: ['Fa0/2'] },
    { id: 'trunk-a3', title: 'HQ-A3 Gi0/1·Gi0/2 허용 VLAN 70,71,99', points: 2, type: 'show', device: 'HQ-A3', command: 'show interfaces trunk', match: all(allowedRow('Gi0/1', '70,71,99'), allowedRow('Gi0/2', '70,71,99')) },
    { id: 'trunk-d1-fa3', title: 'HQ-D1 Fa0/3 트렁크(70,71,99)', points: 2, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: allowedRow('Fa0/3', '70,71,99') },
    { id: 'trunk-d2-fa3', title: 'HQ-D2 Fa0/3 트렁크(70,71,99)', points: 1, type: 'show', device: 'HQ-D2', command: 'show interfaces trunk', match: allowedRow('Fa0/3', '70,71,99') },
    { id: 'trunk-gi2', title: 'HQ-D1 Gi0/2 허용 VLAN에 70,71 추가(기존 유지)', points: 2, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: allowedRow('Gi0/2', '10,20,30,40,70,71,99') },
    { id: 'trunk-old', title: '기존 트렁크 Fa0/1·Fa0/2 허용 VLAN 그대로', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: all(allowedRow('Fa0/1', '10,20,30,40,99'), allowedRow('Fa0/2', '10,20,30,40,99')) },
    { id: 'hsrp-d1', title: 'HQ-D1 Vl70·Vl71 Active(110, preempt)', points: 2, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(70, 'Active', 110), stb(71, 'Active', 110)) },
    { id: 'hsrp-d2', title: 'HQ-D2 Vl70·Vl71 Standby(preempt)', points: 1, type: 'show', device: 'HQ-D2', command: 'show standby brief', match: all(stb(70, 'Standby', 100), stb(71, 'Standby', 100)) },
    { id: 'pc4-ip', title: 'HQ-PC4 DHCP 주소(10.20.70.0/24)', points: 2, type: 'hostIp', device: 'HQ-PC4', dhcp: true, subnet: '10.20.70.0/24' },
    { id: 'pc5-ip', title: 'HQ-PC5 DHCP 주소(10.20.71.0/24)', points: 2, type: 'hostIp', device: 'HQ-PC5', dhcp: true, subnet: '10.20.71.0/24' },
    { id: 'pc4-dns', title: 'HQ-PC4가 DNS 10.40.100.10을 받음', points: 1, type: 'show', device: 'HQ-PC4', command: 'ipconfig /all', match: 'DNS Servers[. ]*:[^\\n]*\\n?\\s*10\\.40\\.100\\.10' },
    { id: 'ping-pc4-gw', title: 'HQ-PC4 → 10.20.70.1', points: 1, type: 'ping', from: 'HQ-PC4', to: '10.20.70.1' },
    { id: 'ping-pc5-web', title: 'HQ-PC5 → SRV-WEB', points: 1, type: 'ping', from: 'HQ-PC5', to: '10.40.100.10' },
    { id: 'ping-pc4-pc1', title: 'HQ-PC4 → HQ-PC1 (VLAN 간)', points: 1, type: 'ping', from: 'HQ-PC4', to: '10.20.10.11' },
    { id: 'ping-a3-mgmt', title: 'HQ-A3 관리 주소 → SRV-WEB', points: 1, type: 'ping', from: 'HQ-A3', to: '10.40.100.10' },
    { id: 'ping-pc1-web', title: '기존 층 HQ-PC1 → SRV-WEB', points: 1, type: 'ping', from: 'HQ-PC1', to: '10.40.100.10' },
  ],
  solution: {
    config: {
      'HQ-A3': `hostname HQ-A3
        vlan 70
        name PLANNING
        vlan 71
        name MEETING
        vlan 99
        name MGMT
        interface range GigabitEthernet0/1 - 2
        switchport mode trunk
        switchport trunk allowed vlan 70,71,99
        interface FastEthernet0/1
        switchport mode access
        switchport access vlan 70
        interface FastEthernet0/2
        switchport mode access
        switchport access vlan 71
        interface Vlan99
        ip address 10.20.99.13 255.255.255.0
        ip default-gateway 10.20.99.1`,
      'HQ-D1': `vlan 70
        name PLANNING
        vlan 71
        name MEETING
        interface FastEthernet0/3
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk allowed vlan 70,71,99
        interface GigabitEthernet0/2
        switchport trunk allowed vlan 10,20,30,40,70,71,99
        interface Vlan70
        ip address 10.20.70.2 255.255.255.0
        standby version 2
        standby 70 ip 10.20.70.1
        standby 70 priority 110
        standby 70 preempt
        standby 70 track GigabitEthernet0/1 20
        interface Vlan71
        ip address 10.20.71.2 255.255.255.0
        standby version 2
        standby 71 ip 10.20.71.1
        standby 71 priority 110
        standby 71 preempt
        standby 71 track GigabitEthernet0/1 20
        ip dhcp excluded-address 10.20.70.1 10.20.70.10
        ip dhcp excluded-address 10.20.71.1 10.20.71.10
        ip dhcp pool PLANNING
        network 10.20.70.0 255.255.255.0
        default-router 10.20.70.1
        dns-server 10.40.100.10
        ip dhcp pool MEETING
        network 10.20.71.0 255.255.255.0
        default-router 10.20.71.1
        dns-server 10.40.100.10`,
      'HQ-D2': `vlan 70
        name PLANNING
        vlan 71
        name MEETING
        interface FastEthernet0/3
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport trunk allowed vlan 70,71,99
        interface GigabitEthernet0/2
        switchport trunk allowed vlan 10,20,30,40,70,71,99
        interface Vlan70
        ip address 10.20.70.3 255.255.255.0
        standby version 2
        standby 70 ip 10.20.70.1
        standby 70 preempt
        interface Vlan71
        ip address 10.20.71.3 255.255.255.0
        standby version 2
        standby 71 ip 10.20.71.1
        standby 71 preempt`,
    },
    hosts: { 'HQ-PC4': { dhcp: true }, 'HQ-PC5': { dhcp: true } },
  },
};

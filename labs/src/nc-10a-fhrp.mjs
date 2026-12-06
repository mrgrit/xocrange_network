// NC 10-1: FHRP — VRRP(업링크 추적)와 GLBP 부하 분산
export default {
  id: 'nc-10a-fhrp',
  title: 'NC 10-1 — VRRP와 GLBP, 업링크 객체 추적',
  track: 'NC 엔터프라이즈 라우팅',
  level: 2,
  minutes: 45,
  topics: ['VRRP', 'GLBP', 'AVG/AVF', 'preempt', 'track interface', 'decrement', '라우터 온 어 스틱'],
  task: `[상황] 누리마켓 본사의 분배 라우터 DR1, DR2는 접근 스위치 ASW와 802.1Q 트렁크로 연결되어 있고, 각자 업링크(Gi0/1)로 코어 라우터에 붙어 있다.
영업망(VLAN 10)은 VRRP로, 개발망(VLAN 20)은 GLBP로 게이트웨이를 이중화한다. 주소, 서브인터페이스, OSPF는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| DR1 | Gi0/0.10 / Gi0/0.20 | 10.20.10.2/24, 10.20.20.2/24 |
| DR2 | Gi0/0.10 / Gi0/0.20 | 10.20.10.3/24, 10.20.20.3/24 |
| DR1 / DR2 | Gi0/1 (CORE) | 10.255.0.2/30, 10.255.0.6/30 |
| CORE | Gi0/0 / Gi0/1 / Gi0/2 (서버망) | 10.255.0.1/30, 10.255.0.5/30, 10.20.100.1/24 |
| 영업망 가상 게이트웨이 | VRRP 그룹 10 | 10.20.10.1 |
| 개발망 가상 게이트웨이 | GLBP 그룹 20 | 10.20.20.1 |
| PC-OFFICE | VLAN 10 | 10.20.10.10/24, GW 10.20.10.1 |
| PC-LINE1 / PC-LINE2 | VLAN 20 | 10.20.20.11/24, 10.20.20.12/24, GW 10.20.20.1 |
| SRV | 서버 | 10.20.100.10/24, GW 10.20.100.1 |

라우터 ID: CORE 10.0.20.1, DR1 10.0.20.2, DR2 10.0.20.3

[과제]
1. VLAN 10 : VRRP 그룹 10, 가상 IP 10.20.10.1. DR1 우선순위 120으로 Master, DR2는 기본값(100)으로 Backup.
2. DR1에 track 1을 만들어 업링크 Gi0/1의 line-protocol을 추적하고, 업링크가 끊기면 VRRP 우선순위를 30 낮춘다(120 → 90이 되어 DR2가 Master).
3. VLAN 20 : GLBP 그룹 20, 가상 IP 10.20.20.1. DR1 우선순위 150과 preempt로 AVG가 된다. DR2는 기본값.
4. GLBP 기본 부하 분산(round-robin)으로 PC-LINE1과 PC-LINE2가 서로 다른 가상 MAC을 게이트웨이로 받는지 확인한다.
5. 연습: DR1 Gi0/1을 shutdown 하면 DR2가 VRRP Master가 되는지 확인하고 다시 no shutdown 한다.

[확인]
- show vrrp brief, show vrrp, show glbp brief, show track 1
- PC에서 arp -a로 게이트웨이 MAC 확인, SRV로 ping`,
  build(L) {
    L.dev('router', 'CORE', 450, 80);
    L.dev('server', 'SRV', 720, 80);
    L.dev('router', 'DR1', 280, 240);
    L.dev('router', 'DR2', 620, 240);
    L.dev('switch', 'ASW', 450, 410);
    L.dev('pc', 'PC-OFFICE', 220, 600);
    L.dev('pc', 'PC-LINE1', 450, 600);
    L.dev('pc', 'PC-LINE2', 680, 600);
    L.link('CORE', 'Gi0/0', 'DR1', 'Gi0/1');
    L.link('CORE', 'Gi0/1', 'DR2', 'Gi0/1');
    L.link('CORE', 'Gi0/2', 'SRV', 'Fa0');
    L.link('DR1', 'Gi0/0', 'ASW', 'Gi0/1');
    L.link('DR2', 'Gi0/0', 'ASW', 'Gi0/2');
    L.link('PC-OFFICE', 'Fa0', 'ASW', 'Fa0/1');
    L.link('PC-LINE1', 'Fa0', 'ASW', 'Fa0/11');
    L.link('PC-LINE2', 'Fa0', 'ASW', 'Fa0/12');
    L.cfg('CORE', `hostname CORE
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.255.0.0 0.0.0.7 area 0
      network 10.20.0.0 0.0.255.255 area 0
      passive-interface g0/2`);
    L.cfg('ASW', `hostname ASW
      vlan 10
      name SALES
      vlan 20
      name DEV
      interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface range fa0/11 - 12
      switchport mode access
      switchport access vlan 20
      interface range g0/1 - 2
      switchport mode trunk`);
    for (const [r, h, up, rid] of [['DR1', 2, '10.255.0.2', '10.0.20.2'], ['DR2', 3, '10.255.0.6', '10.0.20.3']]) {
      L.cfg(r, `hostname ${r}
        interface g0/0
        no shutdown
        interface g0/0.10
        encapsulation dot1Q 10
        ip address 10.20.10.${h} 255.255.255.0
        interface g0/0.20
        encapsulation dot1Q 20
        ip address 10.20.20.${h} 255.255.255.0
        interface g0/1
        ip address ${up} 255.255.255.252
        no shutdown
        router ospf 1
        router-id ${rid}
        network 10.255.0.0 0.0.0.7 area 0
        network 10.20.0.0 0.0.255.255 area 0
        passive-interface g0/0.10
        passive-interface g0/0.20`);
    }
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.host('PC-OFFICE', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('PC-LINE1', { ip: '10.20.20.11/24', gw: '10.20.20.1' });
    L.host('PC-LINE2', { ip: '10.20.20.12/24', gw: '10.20.20.1' });
  },
  checks: [
    { id: 'vrrp-m', title: 'DR1 VRRP 10 Master(우선순위 120)', points: 3, type: 'show', device: 'DR1', command: 'show vrrp brief', match: String.raw`Gi0/0\.10\s+10\s+120\s+\d+\s+Y\s+Master\s+10\.20\.10\.2\s+10\.20\.10\.1` },
    { id: 'vrrp-b', title: 'DR2 VRRP 10 Backup', points: 2, type: 'show', device: 'DR2', command: 'show vrrp brief', match: String.raw`Gi0/0\.10\s+10\s+100\s+\d+\s+Y\s+Backup\s+10\.20\.10\.2\s+10\.20\.10\.1` },
    { id: 'track-cfg', title: 'track 1이 Gi0/1 line-protocol 추적', points: 1, type: 'config', device: 'DR1', match: String.raw`^track 1 interface GigabitEthernet0/1 line-protocol` },
    { id: 'track-up', title: 'track 1 Up', points: 1, type: 'show', device: 'DR1', command: 'show track 1', match: String.raw`Line protocol is Up` },
    { id: 'vrrp-track', title: 'VRRP 10에 track 1 decrement 30', points: 2, type: 'config', device: 'DR1', match: String.raw`^ vrrp 10 track 1 decrement 30$` },
    { id: 'glbp-avg', title: 'DR1 GLBP 20 AVG(Active, 우선순위 150)', points: 3, type: 'show', device: 'DR1', command: 'show glbp brief', match: String.raw`Gi0/0\.20\s+20\s+-\s+150 Active\s+10\.20\.20\.1\s+local` },
    { id: 'glbp-stby', title: 'DR2 GLBP 20 Standby', points: 2, type: 'show', device: 'DR2', command: 'show glbp brief', match: String.raw`Gi0/0\.20\s+20\s+-\s+100 Standby\s+10\.20\.20\.1` },
    { id: 'ping-office', title: 'PC-OFFICE → SRV', points: 2, type: 'ping', from: 'PC-OFFICE', to: '10.20.100.10' },
    { id: 'ping-line1', title: 'PC-LINE1 → SRV', points: 2, type: 'ping', from: 'PC-LINE1', to: '10.20.100.10' },
    { id: 'ping-line2', title: 'PC-LINE2 → SRV', points: 2, type: 'ping', from: 'PC-LINE2', to: '10.20.100.10' },
    { id: 'avf-dr2', title: 'DR2도 GLBP 포워더(AVF)로 동작', points: 2, type: 'show', device: 'DR2', command: 'show glbp brief', match: String.raw`Gi0/0\.20\s+20\s+[12]\s+-\s+Active\s+0007\.b400\.140[12]\s+local` },
    { id: 'avf1', title: 'PC-LINE1 게이트웨이가 GLBP 가상 MAC', points: 1, type: 'show', device: 'PC-LINE1', command: 'arp -a', match: String.raw`10\.20\.20\.1\s+0007\.b400\.140[12]` },
    { id: 'avf2', title: 'PC-LINE2 게이트웨이가 GLBP 가상 MAC', points: 1, type: 'show', device: 'PC-LINE2', command: 'arp -a', match: String.raw`10\.20\.20\.1\s+0007\.b400\.140[12]` },
  ],
  solution: {
    config: {
      DR1: `track 1 interface g0/1 line-protocol
        interface g0/0.10
        vrrp 10 ip 10.20.10.1
        vrrp 10 priority 120
        vrrp 10 track 1 decrement 30
        interface g0/0.20
        glbp 20 ip 10.20.20.1
        glbp 20 priority 150
        glbp 20 preempt`,
      DR2: `interface g0/0.10
        vrrp 10 ip 10.20.10.1
        interface g0/0.20
        glbp 20 ip 10.20.20.1`,
    },
  },
};

// NH 2-2: 접근 스위치 보강 — 빈 포트 차단과 주차 VLAN, 포트 보안(restrict), PortFast·BPDU Guard, protected port, errdisable 자동 복구
import { ifLine } from '../lib/util.mjs';

const psec = () => `Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Restrict\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n`;

export default {
  id: 'nh-02b-access-edge-hardening',
  title: 'NH 2-2 — 접근 스위치 보강',
  track: 'NH 보안',
  level: 2,
  minutes: 40,
  topics: ['빈 포트 shutdown', '주차 VLAN', 'port-security maximum', 'violation restrict', 'PortFast', 'BPDU Guard', 'switchport protected', 'errdisable recovery', 'show interfaces status'],
  task: `[상황] 보안 감사 보고서의 접근 포트 지적 6~8번을 본사 접근 스위치 HQ-A1에서 조치한다.
- 지적 6: 쓰지 않는 포트까지 모두 영업 VLAN 10에 열려 있다. 실제로 Fa0/20에 누가 꽂아 둔 노트북(STRAY-NB)이 사내망에 붙어 있다.
- 지적 7: 사용자 포트에 포트 보안과 BPDU Guard가 없다. 사용자가 소형 스위치를 꽂으면 단말이 늘어나고 STP에도 끼어든다.
- 지적 8: 매장 키오스크 두 대(KIOSK-A, KIOSK-B)가 서로 직접 통신된다. 키오스크는 게이트웨이로만 나가면 된다.
HQ-D1(게이트웨이)과 단말은 수정하지 않는다.

[주소와 포트] (영업 VLAN 10, 10.20.10.0/24, 게이트웨이 HQ-D1 Vlan10 10.20.10.1)
| HQ-A1 포트 | 연결 | 주소 | 역할 |
|---|---|---|---|
| Gi0/1 | HQ-D1 Gi0/1 | - | 업링크 |
| Fa0/1, Fa0/2 | SALES-1, SALES-2 | 10.20.10.11, .12 | 사용자 |
| Fa0/11, Fa0/12 | KIOSK-A, KIOSK-B | 10.20.10.51, .52 | 매장 키오스크(사용자 포트) |
| Fa0/20 | STRAY-NB | 10.20.10.99 | 허가하지 않은 장비 |
| 나머지 Fa0/3~10, Fa0/13~24, Gi0/2 | 없음 | - | 빈 포트 |

[과제]
1. 주차 VLAN 999(이름 PARKING)를 만든다.
2. 빈 포트(Fa0/20 포함, 업링크·사용자 포트 제외)를 모두 access 포트로 VLAN 999에 넣고 끈다.
3. 사용자 포트 네 개(Fa0/1, Fa0/2, Fa0/11, Fa0/12)
   - 포트 보안을 켜고, 학습할 수 있는 MAC 주소는 최대 2개, 위반하면 포트를 끄지 말고 버린 프레임을 세게(restrict) 한다.
   - PortFast와 BPDU Guard를 켠다.
4. 키오스크 포트끼리는 2계층에서 직접 통신하지 못하게 한다. 업링크로는 나가야 한다.
5. BPDU Guard 때문에 err-disabled 된 포트는 자동으로 복구되게 한다(간격은 기본값이어도 된다).

[확인]
- show interfaces status (빈 포트가 disabled, VLAN 999), show vlan brief
- show port-security interface fa0/1, show errdisable recovery
- KIOSK-A → KIOSK-B ping 실패, KIOSK-A → 10.20.10.1 ping 성공, SALES-1 → KIOSK-A ping 성공, STRAY-NB → 10.20.10.1 ping 실패`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 460, 80);
    L.dev('switch', 'HQ-A1', 460, 260);
    L.dev('pc', 'SALES-1', 140, 460);
    L.dev('pc', 'SALES-2', 300, 460);
    L.dev('pc', 'KIOSK-A', 520, 460);
    L.dev('pc', 'KIOSK-B', 680, 460);
    L.dev('laptop', 'STRAY-NB', 840, 400);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('SALES-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('SALES-2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('KIOSK-A', 'Fa0', 'HQ-A1', 'Fa0/11');
    L.link('KIOSK-B', 'Fa0', 'HQ-A1', 'Fa0/12');
    L.link('STRAY-NB', 'Fa0', 'HQ-A1', 'Fa0/20');
    L.cfg('HQ-D1', `hostname HQ-D1
      ip routing
      vlan 10
      name SALES
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown`);
    L.cfg('HQ-A1', `hostname HQ-A1
      vlan 10
      name SALES
      interface range FastEthernet0/1 - 24
      switchport mode access
      switchport access vlan 10
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 10`);
    const hosts = { 'SALES-1': 11, 'SALES-2': 12, 'KIOSK-A': 51, 'KIOSK-B': 52, 'STRAY-NB': 99 };
    for (const [h, n] of Object.entries(hosts)) L.host(h, { ip: `10.20.10.${n}/24`, gw: '10.20.10.1' });
  },
  checks: [
    { id: 'stray', title: 'STRAY-NB → 게이트웨이(차단)', points: 2, type: 'ping', from: 'STRAY-NB', to: '10.20.10.1', expect: false },
    { id: 'park-20', title: 'Fa0/20 disabled, VLAN 999', points: 2, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: '^Fa0/20\\s+disabled\\s+999\\s' },
    { id: 'park-vlan', title: 'VLAN 999 PARKING에 빈 포트 소속', points: 2, type: 'vlan', device: 'HQ-A1', vlan: 999, name: 'PARKING', ports: ['Fa0/3', 'Fa0/10', 'Fa0/13', 'Fa0/24', 'Gi0/2'] },
    { id: 'all-shut', title: '빈 포트 모두 꺼짐(notconnect 없음)', points: 2, type: 'show', device: 'HQ-A1', command: 'show interfaces status', match: 'notconnect', absent: true },
    { id: 'psec-1', title: 'Fa0/1 포트 보안 restrict·최대 2', points: 1, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/1', match: psec() },
    { id: 'psec-12', title: 'Fa0/12 포트 보안 restrict·최대 2', points: 1, type: 'show', device: 'HQ-A1', command: 'show port-security interface fa0/12', match: psec() },
    { id: 'bpdug-2', title: 'Fa0/2 PortFast·BPDU Guard', points: 1, type: 'config', device: 'HQ-A1', match: '^interface FastEthernet0/2\\n(?=(?: .*\\n)*? spanning-tree portfast\\n)(?=(?: .*\\n)*? spanning-tree bpduguard enable\\n)' },
    { id: 'bpdug-11', title: 'Fa0/11 BPDU Guard', points: 1, type: 'config', device: 'HQ-A1', match: ifLine('FastEthernet0/11', 'spanning-tree bpduguard enable') },
    { id: 'recovery', title: 'bpduguard 원인 자동 복구', points: 1, type: 'show', device: 'HQ-A1', command: 'show errdisable recovery', match: '^bpduguard\\s+Enabled' },
    { id: 'prot-cfg', title: '키오스크 포트 switchport protected', points: 1, type: 'config', device: 'HQ-A1', match: `${ifLine('FastEthernet0/11', 'switchport protected')}[\\s\\S]*${ifLine('FastEthernet0/12', 'switchport protected')}` },
    { id: 'kiosk-kiosk', title: 'KIOSK-A → KIOSK-B(차단)', points: 2, type: 'ping', from: 'KIOSK-A', to: '10.20.10.52', expect: false },
    { id: 'kiosk-gw', title: 'KIOSK-A → 게이트웨이(통과)', points: 1, type: 'ping', from: 'KIOSK-A', to: '10.20.10.1' },
    { id: 'sales-kiosk', title: 'SALES-1 → KIOSK-B(통과)', points: 1, type: 'ping', from: 'SALES-1', to: '10.20.10.52' },
    { id: 'sales-gw', title: 'SALES-2 → 게이트웨이(통과)', points: 1, type: 'ping', from: 'SALES-2', to: '10.20.10.1' },
  ],
  solution: {
    config: {
      'HQ-A1': `vlan 999
        name PARKING
        exit
        interface range FastEthernet0/3 - 10 , FastEthernet0/13 - 24 , GigabitEthernet0/2
        switchport mode access
        switchport access vlan 999
        shutdown
        interface range FastEthernet0/1 - 2 , FastEthernet0/11 - 12
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        spanning-tree portfast
        spanning-tree bpduguard enable
        interface range FastEthernet0/11 - 12
        switchport protected
        exit
        errdisable recovery cause bpduguard`,
    },
  },
};

// NH 1-2: SSH 전용 VTY와 관리 출발지 제한(access-class), 바깥 인터페이스 CDP 끄기
// 엔진 메모: show cdp neighbors는 상대 장비 인터페이스의 "no cdp enable"을 반영하지 않는다(src/ios/show.js showCdp는
// 자기 인터페이스의 cdp 값만 본다). 그래서 CDP 확인은 HQ-R1 쪽 출력과 설정으로 채점한다.
import { ifLine, lineBlock } from '../lib/util.mjs';

export default {
  id: 'nh-01b-mgmt-access',
  title: 'NH 1-2 — SSH 전용 VTY와 관리 출발지 제한',
  track: 'NH 보안',
  level: 2,
  minutes: 40,
  topics: ['SSH v2', 'RSA 키', 'transport input ssh', 'login local', '표준 ACL', 'access-class', '관리 VLAN', 'CDP 정보 노출', '통과·차단 시험'],
  task: `[상황] 보안 감사 보고서의 장비 접근 지적 3·4·5번을 조치한다.
- 지적 3: 경계 라우터 HQ-R1과 분배 스위치 HQ-D1의 VTY가 텔넷을 받는다. 관리자 암호가 평문으로 네트워크를 지나간다.
- 지적 4: 영업 VLAN의 PC에서도, 인터넷 쪽에서도 VTY 접속을 시도할 수 있다. 장비 관리는 관리 VLAN 99(10.20.99.0/24)에서만 해야 한다.
- 지적 5: HQ-R1이 ISP 쪽 인터페이스로 CDP를 보내 장비 이름·플랫폼·주소를 통신사 장비에 알린다.
주소와 경로, 로컬 계정 netadmin(1장 1절에서 만든 것)은 이미 설정되어 있다. ISP1은 통신사 장비이므로 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.255.0.1/30 | HQ-D1 쪽 |
| HQ-R1 | Gi0/1 | 203.0.113.2/30 | ISP1 쪽(바깥) |
| HQ-D1 | Gi0/1 (라우티드 포트) | 10.255.0.2/30 | HQ-R1 쪽 |
| HQ-D1 | Vlan10 | 10.20.10.1/24 | 영업 |
| HQ-D1 | Vlan99 | 10.20.99.1/24 | 관리 |
| ISP1 | Gi0/0 | 203.0.113.1/30 | 통신사 |
| ADMIN | HQ-D1 Fa0/1 (VLAN 99) | 10.20.99.100/24, GW .1 | 관리자 PC |
| SALES-PC | HQ-D1 Fa0/2 (VLAN 10) | 10.20.10.10/24, GW .1 | 영업 PC |

[과제] (HQ-R1, HQ-D1 공통. 4는 HQ-R1만)
1. SSH 준비: 도메인 이름 hq.nurimarket.example, RSA 키 1024비트, SSH 버전 2.
2. VTY 0 15는 로컬 계정으로 로그인하고 SSH 접속만 받는다.
3. 표준 이름 ACL MGMT-ONLY를 만들어 관리 VLAN 99 대역에서 오는 접속만 허용하고, VTY에 들어오는 방향으로 건다.
4. HQ-R1의 ISP 쪽 인터페이스에서만 CDP를 끈다. 사내 쪽(HQ-D1과의 링크) CDP는 그대로 둔다.
5. 통과·차단 시험표를 만든다: ADMIN → HQ-R1·HQ-D1 SSH(통과), ADMIN → 텔넷(차단), SALES-PC → SSH(차단).

[확인]
- show ip ssh, show running-config | section line vty, show access-lists(차단 시험 뒤 적중 수)
- ADMIN 명령 프롬프트: ssh -l netadmin 10.255.0.1, telnet 10.255.0.1
- SALES-PC 명령 프롬프트: ssh -l netadmin 10.20.10.1
- HQ-R1: show cdp neighbors (ISP1이 목록에서 빠지고 HQ-D1은 남는다)`,
  build(L) {
    L.dev('router', 'ISP1', 420, 60);
    L.dev('router', 'HQ-R1', 420, 220);
    L.dev('l3switch', 'HQ-D1', 420, 380);
    L.dev('pc', 'ADMIN', 260, 560);
    L.dev('pc', 'SALES-PC', 580, 560);
    L.link('HQ-R1', 'Gi0/1', 'ISP1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
    L.link('ADMIN', 'Fa0', 'HQ-D1', 'Fa0/1');
    L.link('SALES-PC', 'Fa0', 'HQ-D1', 'Fa0/2');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown`);
    L.cfg('HQ-R1', `hostname HQ-R1
      enable secret Nuri#Enable26
      username netadmin secret Adm1n#2026
      interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      ip route 10.20.0.0 255.255.0.0 10.255.0.2
      line vty 0 15
      password Vty2026
      login`);
    L.cfg('HQ-D1', `hostname HQ-D1
      enable secret Nuri#Enable26
      username netadmin secret Adm1n#2026
      ip routing
      vlan 10
      name SALES
      vlan 99
      name MGMT
      interface GigabitEthernet0/1
      no switchport
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 99
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 10
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface vlan 99
      ip address 10.20.99.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.1
      line vty 0 15
      password Vty2026
      login`);
    L.host('ADMIN', { ip: '10.20.99.100/24', gw: '10.20.99.1' });
    L.host('SALES-PC', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
  },
  checks: [
    { id: 'ssh-r1', title: 'ADMIN → HQ-R1 SSH(통과)', points: 2, type: 'remote', from: 'ADMIN', to: '10.255.0.1', proto: 'ssh' },
    { id: 'ssh-d1', title: 'ADMIN → HQ-D1 SSH(통과)', points: 2, type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'ssh' },
    { id: 'telnet-r1', title: 'ADMIN → HQ-R1 텔넷(차단)', points: 2, type: 'remote', from: 'ADMIN', to: '10.255.0.1', proto: 'telnet', expect: false },
    { id: 'telnet-d1', title: 'ADMIN → HQ-D1 텔넷(차단)', points: 1, type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'telnet', expect: false },
    { id: 'sales-r1', title: 'SALES-PC → HQ-R1 SSH(차단)', points: 2, type: 'remote', from: 'SALES-PC', to: '10.255.0.1', proto: 'ssh', expect: false },
    { id: 'sales-d1', title: 'SALES-PC → HQ-D1 SSH(차단)', points: 2, type: 'remote', from: 'SALES-PC', to: '10.20.10.1', proto: 'ssh', expect: false },
    { id: 'isp-r1', title: 'ISP1 → HQ-R1 바깥 주소 SSH(차단)', points: 1, type: 'remote', from: 'ISP1', to: '203.0.113.2', proto: 'ssh', expect: false },
    { id: 'acl-r1', title: 'HQ-R1 VTY access-class MGMT-ONLY in', points: 1, type: 'config', device: 'HQ-R1', match: lineBlock('vty 0 4', 'access-class MGMT-ONLY in') },
    { id: 'acl-d1', title: 'HQ-D1 VTY access-class MGMT-ONLY in', points: 1, type: 'config', device: 'HQ-D1', match: lineBlock('vty 0 4', 'access-class MGMT-ONLY in') },
    { id: 'v2-r1', title: 'HQ-R1 SSH 버전 2', points: 1, type: 'config', device: 'HQ-R1', match: '^ip ssh version 2$' },
    { id: 'v2-d1', title: 'HQ-D1 SSH 버전 2', points: 1, type: 'config', device: 'HQ-D1', match: '^ip ssh version 2$' },
    { id: 'cdp-cfg', title: 'HQ-R1 Gi0/1 no cdp enable', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/1', 'no cdp enable') },
    { id: 'cdp-isp', title: 'HQ-R1 CDP 이웃에서 ISP1 빠짐', points: 1, type: 'show', device: 'HQ-R1', command: 'show cdp neighbors', match: '^ISP1\\s', absent: true },
    { id: 'cdp-in', title: 'HQ-R1 사내 쪽 CDP 유지(HQ-D1)', points: 1, type: 'show', device: 'HQ-R1', command: 'show cdp neighbors', match: '^HQ-D1\\s+Gi0/0\\s' },
  ],
  solution: {
    config: Object.fromEntries(['HQ-R1', 'HQ-D1'].map((d) => [d, `ip domain-name hq.nurimarket.example
      crypto key generate rsa modulus 1024
      ip ssh version 2
      ip access-list standard MGMT-ONLY
      permit 10.20.99.0 0.0.0.255
      exit
      line vty 0 15
      login local
      transport input ssh
      access-class MGMT-ONLY in${d === 'HQ-R1' ? `
      exit
      interface GigabitEthernet0/1
      no cdp enable` : ''}`])),
  },
};

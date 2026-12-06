// NH 1-1: 콘솔과 특권 모드 잠그기 — enable secret, 로컬 계정과 login local, service password-encryption, 배너, 저장
import { secretRe, lineBlock } from '../lib/util.mjs';

const SW = ['HQ-A1', 'HQ-D1'];
const BANNER = 'Authorized personnel only';

const perSwitch = (d) => [
  { id: `secret-${d}`, title: `${d} enable secret`, points: 2, type: 'config', device: d, match: `^enable secret ${secretRe('Nuri#Enable26')}$` },
  { id: `nopw-${d}`, title: `${d} enable password 없음`, points: 2, type: 'config', device: d, match: '^enable password ', absent: true },
  { id: `user-${d}`, title: `${d} 로컬 계정 netadmin(secret)`, points: 1, type: 'config', device: d, match: `^username netadmin secret ${secretRe('Adm1n#2026')}$` },
  { id: `con-${d}`, title: `${d} 콘솔 login local`, points: 1, type: 'config', device: d, match: lineBlock('con 0', 'login local') },
  { id: `enc-${d}`, title: `${d} service password-encryption(VTY 암호 형식 7)`, points: 1, type: 'config', device: d, match: '^service password-encryption$[\\s\\S]*^line vty 0 4\\n(?: .*\\n)*? password 7 [0-9A-F]+$' },
  { id: `banner-${d}`, title: `${d} 콘솔 배너와 Username 질문`, points: 1, type: 'cli', device: d, commands: [], match: `${BANNER}[\\s\\S]*Username: $` },
  { id: `login-${d}`, title: `${d} netadmin 로그인 → enable secret으로 특권 모드`, points: 2, type: 'cli', device: d, commands: ['netadmin', 'Adm1n#2026', 'enable', 'Nuri#Enable26'], match: `^Username: netadmin$[\\s\\S]*^${d}>enable[\\s\\S]*^${d}#$` },
  { id: `oldpw-${d}`, title: `${d} 옛 enable 암호로는 특권 모드 불가`, points: 1, type: 'cli', device: d, commands: ['netadmin', 'Adm1n#2026', 'enable', 'Nuri2026'], match: `^${d}#$`, absent: true },
  { id: `saved-${d}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d },
];

export default {
  id: 'nh-01a-device-passwords',
  title: 'NH 1-1 — 콘솔과 특권 모드 잠그기',
  track: 'NH 보안',
  level: 1,
  minutes: 30,
  topics: ['보안 감사 지적 사항', 'enable secret', 'enable password', '로컬 계정', 'login local', 'service password-encryption', '형식 7', 'banner motd', '설정 저장'],
  task: `[상황] 누리마켓이 받은 보안 감사 보고서의 장비 접근 지적 1·2번을 조치한다.
- 지적 1: 본사 분배 스위치 HQ-D1과 접근 스위치 HQ-A1의 특권 모드 암호가 enable password(평문)로 저장되어 있다. 설정 파일을 본 사람은 누구나 암호를 안다.
- 지적 2: 두 스위치의 콘솔에 로그인 절차가 없어 케이블만 꽂으면 바로 명령을 칠 수 있고, 접근 경고 문구도 없다. VTY 암호도 평문이다.
두 스위치 모두 같은 기준으로 고친다. 주소와 VLAN은 이미 설정되어 있다.

[주소] (관리 VLAN 99, 10.20.99.0/24)
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-D1 | Vlan99 | 10.20.99.1/24 |
| HQ-A1 | Vlan99 | 10.20.99.11/24, 기본 게이트웨이 10.20.99.1 |
| ADMIN | Fa0 (HQ-A1 Fa0/1) | 10.20.99.100/24 |

[계정과 문구]
| 항목 | 값 |
|---|---|
| 특권 모드 암호(새) | Nuri#Enable26 |
| 특권 모드 암호(옛, 지금 설정된 값) | Nuri2026 |
| 로컬 계정 | netadmin / Adm1n#2026 (권한 수준은 기본값) |
| 배너 문구 | Authorized personnel only - Nurimarket |

[과제] (HQ-A1에서 먼저 하고 HQ-D1에 같게 한다)
1. 바꾸기 전에 show running-config로 지금 암호가 어떻게 저장되어 있는지 확인한다.
2. 특권 모드 암호를 일방향 해시로 저장되는 방식으로 새 암호 Nuri#Enable26을 넣고, 평문 enable 암호 설정은 지운다.
3. 로컬 계정 netadmin을 만든다. 암호는 해시로 저장되어야 한다.
4. 콘솔(line con 0)에 로그인할 때 로컬 계정의 이름과 암호를 묻게 한다.
5. 설정 파일에 평문으로 남는 암호(VTY 암호 등)를 형식 7로 바꿔 저장하게 한다. 형식 7은 되돌릴 수 있는 난독화라는 점을 출력으로 확인한다.
6. 접속할 때 보이는 배너(MOTD)에 위의 문구를 넣는다.
7. running-config를 startup-config로 저장한다.

[확인]
- show running-config | include enable|username|password
- 콘솔을 다시 열었을 때 배너와 Username: 질문이 나오는지, netadmin으로 로그인한 뒤 enable에 새 암호를 넣어 특권 모드(#)에 들어가는지
- 옛 암호 Nuri2026으로는 특권 모드에 들어가지 못하는지`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 420, 120);
    L.dev('switch', 'HQ-A1', 420, 320);
    L.dev('pc', 'ADMIN', 420, 520);
    L.link('HQ-D1', 'Gi0/1', 'HQ-A1', 'Gi0/1');
    L.link('ADMIN', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.cfg('HQ-D1', `hostname HQ-D1
      enable password Nuri2026
      vlan 99
      name MGMT
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 99
      interface vlan 99
      ip address 10.20.99.1 255.255.255.0
      no shutdown
      line vty 0 4
      password Vty2026
      login`);
    L.cfg('HQ-A1', `hostname HQ-A1
      enable password Nuri2026
      vlan 99
      name MGMT
      interface GigabitEthernet0/1
      switchport mode access
      switchport access vlan 99
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 99
      interface vlan 99
      ip address 10.20.99.11 255.255.255.0
      no shutdown
      ip default-gateway 10.20.99.1
      line vty 0 4
      password Vty2026
      login`);
    L.host('ADMIN', { ip: '10.20.99.100/24', gw: '10.20.99.1' });
  },
  checks: SW.flatMap(perSwitch),
  solution: {
    config: Object.fromEntries(SW.map((d) => [d, `enable secret Nuri#Enable26
      no enable password
      username netadmin secret Adm1n#2026
      line con 0
      login local
      exit
      service password-encryption
      banner motd #${BANNER} - Nurimarket#
      do write memory`])),
  },
};

// NF 3-1: 라우터 암호 복구(설정 레지스터 0x2142)
import { makeSecret } from '../../src/ios/secrets.js';

const OLD_HASH = makeSecret('Edge#Lost-2019');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  id: 'nf-03a-password-recovery',
  title: 'NF 3-1 — 라우터 암호 복구와 설정 레지스터',
  track: 'NF 운영',
  level: 2,
  minutes: 30,
  topics: ['암호 복구', 'rommon', 'confreg', 'config-register', '0x2142', 'copy startup-config running-config', 'enable secret'],
  task: `[상황] 누리마켓 부산 물류센터의 경계 라우터 EDGE의 enable secret과 콘솔 암호를 아는 사람이 없다. EDGE는 정상 동작 중이고 설정은 startup-config에 저장되어 있다. 설정 레지스터를 이용한 암호 복구 절차로 관리 권한을 되찾는다. 운영 중인 설정(주소, 경로, 배너)은 그대로 살려야 한다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| EDGE | Gi0/0 | 198.51.100.2/30 | ISP 쪽, 기본 경로 다음 홉 198.51.100.1 |
| EDGE | Gi0/1 | 10.30.10.1/24 | 부산 LAN |
| ISP | Gi0/0 | 198.51.100.1/30 | 이미 설정됨 |
| ISP | Lo0 | 203.0.113.1/24 | 외부 시험 주소 |
| PC1 | | 10.30.10.10/24, GW .1 | |

[과제]
1. EDGE의 전원을 껐다 켜고 부팅 중에 Break 신호를 보내 ROM 모니터(rommon)로 들어간다. CLI 창 위쪽의 「전원 껐다 켜기」를 누른 다음 「Break」를 누른다(또는 Ctrl+Break). 부팅이 끝난 뒤에는 Break가 듣지 않는다.
2. 설정 레지스터를 0x2142로 바꾸고 재시작한다(confreg, reset). 0x2142는 부팅할 때 NVRAM의 startup-config를 읽지 않게 한다.
3. 초기 설정 대화는 no로 건너뛴다. 특권 모드로 들어가 startup-config를 running-config로 복사해 기존 설정을 되살린다. 인터페이스가 shutdown 상태이면 no shutdown으로 살린다.
4. 새 암호를 넣는다. enable secret은 Recover21, 콘솔(line con 0) 암호는 Con21이고 login은 유지한다.
5. 설정 레지스터를 0x2102로 되돌리고 설정을 저장한다. startup-config에 config-register 0x2142가 남지 않아야 한다.

[확인]
- show version의 마지막 줄이 "Configuration register is 0x2142 (will be 0x2102 at next reload)" 또는 재시작 후 "Configuration register is 0x2102" 인지 본다.
- PC1에서 203.0.113.1로 ping이 되는지 본다.
- 콘솔에서 로그아웃한 뒤 Con21로 로그인하고 enable에 Recover21을 넣어 본다.`,
  build(L) {
    L.dev('router', 'EDGE', 420, 300);
    L.dev('router', 'ISP', 680, 300);
    L.dev('switch', 'SW-LAN', 420, 470);
    L.dev('pc', 'PC1', 420, 630);
    L.link('EDGE', 'Gi0/0', 'ISP', 'Gi0/0');
    L.link('EDGE', 'Gi0/1', 'SW-LAN', 'Gi0/1');
    L.link('PC1', 'Fa0', 'SW-LAN', 'Fa0/1');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 203.0.113.1 255.255.255.0
      ip route 10.30.10.0 255.255.255.0 198.51.100.2`);
    L.cfg('EDGE', `hostname EDGE
      service password-encryption
      enable secret Edge#Lost-2019
      ip domain-name bs.nurimarket.example
      banner motd #Authorized access only#
      interface GigabitEthernet0/0
      description ISP uplink
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      description Branch LAN
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 198.51.100.1
      line con 0
      password Con#Lost-2019
      login`);
    L.exec('EDGE', ['copy running-config startup-config', '']);
    L.exec('ISP', ['copy running-config startup-config', '']);
    L.host('PC1', { ip: '10.30.10.10/24', gw: '10.30.10.1' });
  },
  checks: [
    { id: 'login', title: '새 콘솔 암호(Con21)와 enable secret(Recover21)', points: 3, type: 'cli', device: 'EDGE', commands: ['Con21', 'enable', 'Recover21', 'show privilege'], match: 'User Access Verification[\\s\\S]*Current privilege level is 15' },
    { id: 'confreg', title: '설정 레지스터 0x2102로 원복', points: 2, type: 'show', device: 'EDGE', command: 'show version', match: 'Configuration register is 0x2102\\s*$|will be 0x2102 at next reload' },
    { id: 'hostname', title: '기존 설정 복원(hostname EDGE)', points: 1, type: 'config', device: 'EDGE', match: '^hostname EDGE$' },
    { id: 'route', title: '기존 설정 복원(기본 경로)', points: 1, type: 'config', device: 'EDGE', match: '^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 198\\.51\\.100\\.1$' },
    { id: 'banner', title: '기존 설정 복원(배너)', points: 1, type: 'config', device: 'EDGE', match: '^banner motd \\^CAuthorized access only\\^C$' },
    { id: 'ping', title: 'PC1 → 203.0.113.1 통신', points: 2, type: 'ping', from: 'PC1', to: '203.0.113.1' },
    { id: 'saved-secret', title: '새 enable secret 저장(옛 해시 없음)', points: 2, type: 'show', device: 'EDGE', command: 'show startup-config', match: esc(OLD_HASH), absent: true },
    { id: 'saved-config', title: 'startup-config에 기존 설정 유지', points: 1, type: 'show', device: 'EDGE', command: 'show startup-config', match: '^hostname EDGE$[\\s\\S]*^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 198\\.51\\.100\\.1$' },
    { id: 'saved-confreg', title: 'startup-config에 0x2142 남기지 않음', points: 1, type: 'show', device: 'EDGE', command: 'show startup-config', match: '^config-register 0x2142', absent: true },
  ],
  solution: {
    steps: [
      { device: 'EDGE', action: 'power-cycle' },
      { device: 'EDGE', action: 'break' },
      { device: 'EDGE', input: ['confreg 0x2142', 'reset'] },
      { device: 'EDGE', input: ['no', '', 'enable', 'copy startup-config running-config', '',
        'configure terminal', 'enable secret Recover21', 'line con 0', 'password Con21', 'login', 'exit',
        'interface GigabitEthernet0/0', 'no shutdown', 'interface GigabitEthernet0/1', 'no shutdown', 'exit',
        'config-register 0x2102', 'end', 'copy running-config startup-config', ''] },
    ],
  },
};

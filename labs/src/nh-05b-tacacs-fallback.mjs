// NH 5-2: TACACS+ 서버 두 대를 묶은 서버 그룹, local 대체, 요청 출발지 고정(ip tacacs source-interface), 서버 장애 시험
// 서버 장애는 failover 검사로 채점한다(네트워크 복사본에서 HQ-SW 포트를 내린 뒤 test aaa·로그인을 시험).
// 엔진 메모: aaa authorization·accounting은 저장만 되므로 쓰지 않는다.
import { lineBlock } from '../lib/util.mjs';

const R = ['HQ-R1', 'BS-R1'];
const TEST = 'test aaa group NURI-TAC netadmin Tac#Admin26 legacy';
// BS-R1 콘솔(로컬 계정)에서 HQ-R1로 SSH 로그인
const sshFromBs = (user, pass) => ['breakglass', 'Em3rgency!', `ssh -l ${user} 10.0.20.1`, pass];

export default {
  id: 'nh-05b-tacacs-fallback',
  title: 'NH 5-2 — TACACS+ 서버 그룹과 장애 시험',
  track: 'NH 보안',
  level: 3,
  minutes: 40,
  topics: ['TACACS+', 'tacacs server', 'aaa group server tacacs+', '방식 목록', 'local 대체', '비상 계정', 'ip tacacs source-interface', '서버 장애 시험'],
  task: `[상황] 보안 감사 보고서의 지적 14번. 본사 HQ-R1과 부산 BS-R1은 TACACS+ 서버 TAC1 한 대로만 로그인하도록 되어 있어서, 지난달 TAC1 점검 시간에 아무도 장비에 들어가지 못했다. 두 번째 서버 TAC2를 붙여 서버 그룹으로 묶고, 두 서버가 모두 응답하지 않을 때만 쓰는 비상 로컬 계정을 둔다. 콘솔은 서버와 상관없이 로컬 계정만 쓴다.
또 TACACS+ 서버는 요청이 나온 주소로 클라이언트를 구분하는데, 라우터가 나가는 인터페이스에 따라 출발지가 달라지지 않도록 각 라우터의 Loopback0 주소에서 요청을 보내게 한다.
라우터 주소, 경로, SSH, TAC1의 서버 설정(지금 등록된 클라이언트는 각 라우터의 나가는 인터페이스 주소)은 이미 되어 있다. ADMIN과 HQ-SW 설정은 수정하지 않는다(시험 중 포트를 내렸다가 올리는 것은 된다).

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.20.99.1/24 | 관리 LAN (ADMIN 10.20.99.100) |
| HQ-R1 | Gi0/1 | 10.20.100.1/24 | 서버 대역 (HQ-SW Gi0/1) |
| HQ-R1 | Gi0/2 | 10.255.0.1/30 | BS-R1 쪽 |
| HQ-R1 | Loopback0 | 10.0.20.1/32 | |
| BS-R1 | Gi0/0 | 10.255.0.2/30 | HQ-R1 쪽 |
| BS-R1 | Loopback0 | 10.0.30.1/32 | |
| TAC1 | HQ-SW Fa0/1 | 10.20.100.11/24 | TACACS+ 서버 1 |
| TAC2 | HQ-SW Fa0/2 | 10.20.100.12/24 | TACACS+ 서버 2(새로 붙임) |

[계정]
| 항목 | 값 |
|---|---|
| TACACS+ 공유 키 | Nuri#Tac26 |
| 서버 계정 | netadmin / Tac#Admin26 / privilege 15 |
| 비상 로컬 계정 | breakglass / secret Em3rgency! / privilege 15 |

[과제]
1. TAC1·TAC2의 AAA 서비스에 TACACS+ 클라이언트 HQ-R1(10.0.20.1)과 BS-R1(10.0.30.1)을 공유 키로 등록하고, 두 서버 모두에 netadmin 계정을 둔다.
2. HQ-R1·BS-R1 공통
   - TACACS+ 요청의 출발지를 Loopback0으로 고정한다.
   - 이름 있는 TACACS+ 서버 TAC-1(10.20.100.11)은 이미 있다. TAC-2(10.20.100.12, 같은 키)를 더 만든다.
   - TACACS+ 서버 그룹 NURI-TAC에 TAC-1, TAC-2 순서로 넣는다.
   - 기본 로그인 방식 목록(default)을 NURI-TAC 그룹 → local 순서로 바꾼다.
   - 비상 로컬 계정 breakglass를 만든다.
   - 콘솔은 local만 쓰는 이름 있는 방식 목록 CONSOLE을 만들어 line con 0에 건다.
3. 장애 시험: HQ-SW의 Fa0/1을 내리고 test aaa로 TAC2가 응답하는지 본다. Fa0/2까지 내리고 BS-R1에서 HQ-R1로 breakglass 계정 SSH가 되는지 본다. 시험이 끝나면 두 포트를 다시 올린다.
4. 서버가 살아 있을 때는 breakglass로 VTY에 들어갈 수 없다는 것도 확인한다(서버가 모르는 사용자는 거절되고 local로 넘어가지 않는다).

[확인]
- show aaa servers, test aaa group NURI-TAC netadmin Tac#Admin26 legacy
- BS-R1 콘솔: ssh -l netadmin 10.0.20.1
- ADMIN 명령 프롬프트: ssh -l netadmin 10.20.99.1`,
  build(L) {
    L.dev('pc', 'ADMIN', 120, 120);
    L.dev('router', 'HQ-R1', 400, 120);
    L.dev('router', 'BS-R1', 760, 120);
    L.dev('switch', 'HQ-SW', 400, 320);
    L.dev('server', 'TAC1', 260, 500);
    L.dev('server', 'TAC2', 540, 500);
    L.link('ADMIN', 'Fa0', 'HQ-R1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/1', 'HQ-SW', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/2', 'BS-R1', 'Gi0/0');
    L.link('TAC1', 'Fa0', 'HQ-SW', 'Fa0/1');
    L.link('TAC2', 'Fa0', 'HQ-SW', 'Fa0/2');
    L.cfg('HQ-SW', 'hostname HQ-SW');
    const common = `enable secret Nuri#Enable26
      ip domain-name nurimarket.example
      crypto key generate rsa modulus 1024
      ip ssh version 2
      aaa new-model
      tacacs server TAC-1
      address ipv4 10.20.100.11
      key Nuri#Tac26
      exit
      aaa authentication login default group tacacs+
      line vty 0 15
      transport input ssh`;
    L.cfg('HQ-R1', `hostname HQ-R1
      interface GigabitEthernet0/0
      ip address 10.20.99.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.100.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.20.1 255.255.255.255
      exit
      ip route 10.0.30.1 255.255.255.255 10.255.0.2
      ${common}`);
    L.cfg('BS-R1', `hostname BS-R1
      interface GigabitEthernet0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.30.1 255.255.255.255
      exit
      ip route 0.0.0.0 0.0.0.0 10.255.0.1
      ${common}`);
    L.host('ADMIN', { ip: '10.20.99.100/24', gw: '10.20.99.1' });
    L.host('TAC1', { ip: '10.20.100.11/24', gw: '10.20.100.1' });
    L.host('TAC2', { ip: '10.20.100.12/24', gw: '10.20.100.1' });
    L.server('TAC1', { aaa: { clients: [{ ip: '10.20.100.1', key: 'Nuri#Tac26', proto: 'tacacs' }, { ip: '10.255.0.2', key: 'Nuri#Tac26', proto: 'tacacs' }], users: [{ username: 'netadmin', password: 'Tac#Admin26', privilege: 15 }] } });
  },
  checks: [
    ...R.map((d) => ({ id: `group-${d}`, title: `${d} 서버 그룹 NURI-TAC(TAC-1, TAC-2 순서)`, points: 1, type: 'config', device: d, match: '^aaa group server tacacs\\+ NURI-TAC\\n server name TAC-1\\n server name TAC-2$' })),
    ...R.map((d) => ({ id: `method-${d}`, title: `${d} default 방식: NURI-TAC 다음 local`, points: 1, type: 'config', device: d, match: '^aaa authentication login default group NURI-TAC local$' })),
    ...R.map((d) => ({ id: `src-${d}`, title: `${d} TACACS+ 출발지 Loopback0`, points: 1, type: 'config', device: d, match: '^ip tacacs source-interface Loopback0$' })),
    ...R.map((d) => ({ id: `console-${d}`, title: `${d} 콘솔은 CONSOLE(local)`, points: 1, type: 'config', device: d, match: `^aaa authentication login CONSOLE local$[\\s\\S]*${lineBlock('con 0', 'login authentication CONSOLE')}` })),
    ...R.map((d) => ({ id: `test-${d}`, title: `${d} test aaa NURI-TAC 성공`, points: 2, type: 'show', device: d, command: TEST, match: 'successfully authenticated' })),
    { id: 'reject', title: '틀린 암호는 서버가 거절', points: 1, type: 'show', device: 'HQ-R1', command: 'test aaa group NURI-TAC netadmin wrong legacy', match: 'rejected by server' },
    { id: 'tac2-only', title: 'TAC1이 멈춰도 TAC2가 인증(HQ-SW Fa0/1 down)', points: 3, type: 'failover', fault: [{ device: 'HQ-SW', config: 'interface FastEthernet0/1\nshutdown' }], checks: R.map((d) => ({ id: `t2-${d}`, type: 'show', device: d, command: TEST, match: 'successfully authenticated' })) },
    { id: 'both-down', title: '두 서버가 멈추면 breakglass로 VTY 로그인(local 대체)', points: 3, type: 'failover', fault: [{ device: 'HQ-SW', config: 'interface range FastEthernet0/1 - 2\nshutdown' }], checks: [{ id: 'local', type: 'cli', device: 'BS-R1', commands: sshFromBs('breakglass', 'Em3rgency!'), match: '^HQ-R1#$' }] },
    { id: 'vty-tac', title: 'BS-R1 → HQ-R1 SSH, netadmin(서버 계정)', points: 2, type: 'cli', device: 'BS-R1', commands: sshFromBs('netadmin', 'Tac#Admin26'), match: '^HQ-R1#$' },
    { id: 'vty-noLocal', title: '서버가 살아 있으면 breakglass로 VTY 로그인 불가', points: 1, type: 'cli', device: 'BS-R1', commands: sshFromBs('breakglass', 'Em3rgency!'), match: '^HQ-R1#$', absent: true },
    { id: 'con-hq', title: 'HQ-R1 콘솔 breakglass 로그인', points: 1, type: 'cli', device: 'HQ-R1', commands: ['breakglass', 'Em3rgency!'], match: '^HQ-R1#$' },
    { id: 'ssh-admin', title: 'ADMIN → HQ-R1 SSH', points: 1, type: 'remote', from: 'ADMIN', to: '10.20.99.1', proto: 'ssh' },
    { id: 'port1', title: '시험 뒤 HQ-SW Fa0/1 복구', points: 1, type: 'iface', device: 'HQ-SW', port: 'FastEthernet0/1', status: 'up' },
    { id: 'port2', title: '시험 뒤 HQ-SW Fa0/2 복구', points: 1, type: 'iface', device: 'HQ-SW', port: 'FastEthernet0/2', status: 'up' },
  ],
  solution: {
    config: Object.fromEntries(R.map((d) => [d, `ip tacacs source-interface Loopback0
      tacacs server TAC-2
      address ipv4 10.20.100.12
      key Nuri#Tac26
      exit
      aaa group server tacacs+ NURI-TAC
      server name TAC-1
      server name TAC-2
      exit
      aaa authentication login default group NURI-TAC local
      username breakglass privilege 15 secret Em3rgency!
      aaa authentication login CONSOLE local
      line con 0
      login authentication CONSOLE`])),
    servers: Object.fromEntries(['TAC1', 'TAC2'].map((s) => [s, { aaa: {
      clients: [{ name: 'HQ-R1', ip: '10.0.20.1', key: 'Nuri#Tac26', proto: 'tacacs' }, { name: 'BS-R1', ip: '10.0.30.1', key: 'Nuri#Tac26', proto: 'tacacs' }],
      users: [{ username: 'netadmin', password: 'Tac#Admin26', privilege: 15 }],
    } }])),
    // 장애 시험(포트 내림 → test aaa → 포트 올림)
    steps: [
      { device: 'HQ-SW', config: 'interface range FastEthernet0/1 - 2\nshutdown' },
      { device: 'HQ-R1', exec: [TEST] },
      { device: 'HQ-SW', config: 'interface range FastEthernet0/1 - 2\nno shutdown' },
    ],
  },
};

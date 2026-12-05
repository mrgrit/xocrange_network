// CCNP 12: AAA new-model, RADIUS 인증과 local 대체, SSH 전용 VTY
export default {
  id: 'ccnp-12-aaa-ssh',
  title: 'CCNP 12 — AAA와 RADIUS 인증, SSH 전용 관리',
  track: 'CCNP',
  level: 2,
  minutes: 40,
  topics: ['aaa new-model', 'RADIUS', 'method list', 'local fallback', 'login authentication', 'SSH v2', 'transport input ssh'],
  task: `[상황] 병원 "새봄의료원"은 장비 계정을 장비마다 따로 두지 않고 RADIUS 서버(RAD)로 모은다. RADIUS 서버가 죽었을 때를 대비해 각 장비에 비상용 로컬 계정도 둔다.
관리 대상은 라우터 R1 과 스위치 SW1 이다. 주소는 이미 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/0 (관리 LAN, SW1) | 10.12.0.1/24 |
| R1 | Gi0/1 (진료 LAN) | 10.12.1.1/24 |
| SW1 | Vlan1 | 10.12.0.2/24, 기본 게이트웨이 10.12.0.1 |
| RAD | RADIUS 서버 | 10.12.0.50/24, GW 10.12.0.1 |
| ADMIN | 관리자 PC | 10.12.0.100/24, GW 10.12.0.1 |
| PC-WARD | 진료 PC | 10.12.1.10/24, GW 10.12.1.1 |

[과제]
1. RAD 서버의 AAA 서비스를 켜고 RADIUS 클라이언트 R1(10.12.0.1)과 SW1(10.12.0.2)을 공유 키 Sb#Radius 로 등록한다. 사용자 netadmin / 암호 Spring2026 / privilege 15 를 만든다.
2. R1, SW1 공통
   - 도메인 saebom.local, RSA 키 1024비트, SSH 버전 2
   - 비상용 로컬 계정 breakglass, privilege 15, secret Em3rgency!
   - aaa new-model
   - radius server RAD-1 : 주소 10.12.0.50 (auth-port 1812, acct-port 1813), 키 Sb#Radius
   - 기본 로그인 방식(default)은 RADIUS 를 먼저 쓰고, 서버가 응답하지 않으면 local 을 쓴다.
   - 콘솔은 RADIUS 와 상관없이 로컬 계정만 쓰도록 이름 있는 방식 목록 CONSOLE(local)을 만들어 line con 0 에 적용한다.
   - VTY 0 15 는 SSH 만 허용한다.
3. test aaa 명령으로 RADIUS 인증이 되는지 확인하고, ADMIN 에서 SSH 로 접속해 본다.

[확인]
- show aaa servers, test aaa group radius netadmin Spring2026 legacy
- ADMIN 에서 ssh -l netadmin 10.12.0.1 (텔넷은 거부되어야 함)`,
  build(L) {
    L.dev('router', 'R1', 450, 130);
    L.dev('switch', 'SW1', 450, 320);
    L.dev('server', 'RAD', 250, 480);
    L.dev('pc', 'ADMIN', 650, 480);
    L.dev('pc', 'PC-WARD', 750, 130);
    L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    L.link('R1', 'Gi0/1', 'PC-WARD', 'Fa0');
    L.link('RAD', 'Fa0', 'SW1', 'Fa0/1');
    L.link('ADMIN', 'Fa0', 'SW1', 'Fa0/2');
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 10.12.0.1 255.255.255.0
      no shutdown
      interface g0/1
      ip address 10.12.1.1 255.255.255.0
      no shutdown`);
    L.cfg('SW1', `hostname SW1
      interface vlan 1
      ip address 10.12.0.2 255.255.255.0
      no shutdown
      ip default-gateway 10.12.0.1`);
    L.host('RAD', { ip: '10.12.0.50/24', gw: '10.12.0.1' });
    L.host('ADMIN', { ip: '10.12.0.100/24', gw: '10.12.0.1' });
    L.host('PC-WARD', { ip: '10.12.1.10/24', gw: '10.12.1.1' });
  },
  checks: [
    { id: 'newmodel', title: 'R1 aaa new-model', points: 1, type: 'config', device: 'R1', match: '^aaa new-model$' },
    { id: 'method', title: 'R1 default 방식: radius 다음 local', points: 2, type: 'config', device: 'R1', match: '^aaa authentication login default group radius local$' },
    { id: 'console', title: 'R1 콘솔은 CONSOLE(local)', points: 2, type: 'config', device: 'R1', match: String.raw`^aaa authentication login CONSOLE local$[\s\S]*^line con 0\n(?: .*\n)*? login authentication CONSOLE` },
    { id: 'servers', title: 'R1 RADIUS 서버 등록', points: 1, type: 'show', device: 'R1', command: 'show aaa servers', match: String.raw`RADIUS: id 1, priority 1, host 10\.12\.0\.50, auth-port 1812` },
    { id: 'breakglass', title: 'SW1 비상용 로컬 계정', points: 1, type: 'config', device: 'SW1', match: '^username breakglass privilege 15 secret ' },
    { id: 'radius-r1', title: 'R1 → RADIUS 인증 성공(test aaa)', points: 3, type: 'show', device: 'R1', command: 'test aaa group radius netadmin Spring2026 legacy', match: 'successfully authenticated' },
    { id: 'radius-sw1', title: 'SW1 → RADIUS 인증 성공(test aaa)', points: 3, type: 'show', device: 'SW1', command: 'test aaa group radius netadmin Spring2026 legacy', match: 'successfully authenticated' },
    { id: 'radius-reject', title: '잘못된 암호는 거부', points: 1, type: 'show', device: 'R1', command: 'test aaa group radius netadmin wrong legacy', match: 'rejected by server' },
    { id: 'ssh-r1', title: 'ADMIN → R1 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '10.12.0.1', proto: 'ssh' },
    { id: 'telnet-r1', title: 'R1 텔넷 거부', points: 2, type: 'remote', from: 'ADMIN', to: '10.12.0.1', proto: 'telnet', expect: false },
    { id: 'ssh-sw1', title: 'ADMIN → SW1 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '10.12.0.2', proto: 'ssh' },
    { id: 'telnet-sw1', title: 'SW1 텔넷 거부', points: 1, type: 'remote', from: 'PC-WARD', to: '10.12.0.2', proto: 'telnet', expect: false },
  ],
  solution: {
    config: Object.fromEntries(['R1', 'SW1'].map((d) => [d, `ip domain-name saebom.local
      crypto key generate rsa modulus 1024
      ip ssh version 2
      username breakglass privilege 15 secret Em3rgency!
      aaa new-model
      radius server RAD-1
      address ipv4 10.12.0.50 auth-port 1812 acct-port 1813
      key Sb#Radius
      exit
      aaa authentication login default group radius local
      aaa authentication login CONSOLE local
      line con 0
      login authentication CONSOLE
      line vty 0 15
      transport input ssh`])),
    servers: {
      RAD: { aaa: { clients: [{ ip: '10.12.0.1', key: 'Sb#Radius', proto: 'radius' }, { ip: '10.12.0.2', key: 'Sb#Radius', proto: 'radius' }], users: [{ username: 'netadmin', password: 'Spring2026', privilege: 15 }] } },
    },
  },
};

// NA 1-1: 장비 기본 설정과 원격 관리 보안
export default {
  id: 'na-01a-device-basics',
  title: 'NA 1-1 — 장비 기본 설정과 SSH 원격 관리',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 30,
  topics: ['hostname', 'enable secret', '콘솔·VTY 암호', 'SSH', '배너', '스위치 관리 SVI', 'default-gateway'],
  task: `[상황] 갓 창업한 누리마켓 사무실은 스위치 1대에 PC 몇 대를 물린 평면망(10.20.10.0/24)이다.

[목표]라우터와 스위치에 기본 보안 설정을 하고, 관리 PC에서 SSH로만 접속할 수 있게 만든다.

[주소]
- R1 Gi0/0 : 10.20.10.1/24
- SW1 관리(VLAN 1) : 10.20.10.2/24, 기본 게이트웨이 10.20.10.1
- ADMIN PC : 10.20.10.100/24, 게이트웨이 10.20.10.1

[과제]
1. 호스트 이름을 R1, SW1로 설정한다.
2. 두 장비 모두 enable secret을 NuriEnable로 설정하고, 콘솔에 암호 NuriCon과 로그인을 건다.
3. 모든 평문 암호가 running-config에 그대로 보이지 않게 한다.
4. 로그인 배너 "Authorized access only" 를 넣는다.
5. 두 장비 모두 도메인 nurimarket.example, 사용자 admin / 암호 Adm1nPass(secret), RSA 키 1024비트, SSH 버전 2를 설정한다.
6. VTY는 로컬 사용자로 로그인하고 SSH만 허용한다(텔넷 차단).
7. SW1은 VLAN 1 SVI로 관리하며 기본 게이트웨이를 설정한다.
8. ADMIN PC에서 R1, SW1에 SSH로 접속되는지 확인한다.`,
  build(L) {
    L.dev('router', 'R1', 400, 120);
    L.dev('switch', 'SW1', 400, 280);
    L.dev('pc', 'ADMIN', 260, 420);
    L.dev('pc', 'PC1', 540, 420);
    L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    L.link('ADMIN', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC1', 'Fa0', 'SW1', 'Fa0/2');
    L.host('PC1', { ip: '10.20.10.11/24', gw: '10.20.10.1' });
    // factory-fresh names, as on a new device
    L.cfg('R1', 'hostname Router');
    L.cfg('SW1', 'hostname Switch');
  },
  checks: [
    { id: 'hostname', title: '호스트 이름 R1', points: 1, type: 'config', device: 'R1', match: '^hostname R1$' },
    { id: 'hostname-sw', title: '호스트 이름 SW1', points: 1, type: 'config', device: 'SW1', match: '^hostname SW1$' },
    { id: 'secret-r1', title: 'R1 enable secret', points: 2, type: 'config', device: 'R1', match: '^enable secret 5 ' },
    { id: 'secret-sw1', title: 'SW1 enable secret', points: 2, type: 'config', device: 'SW1', match: '^enable secret 5 ' },
    { id: 'encrypt', title: '평문 암호 암호화', points: 2, type: 'config', device: 'R1', match: '^service password-encryption$' },
    { id: 'con', title: '콘솔 암호·로그인', points: 2, type: 'config', device: 'R1', match: 'line con 0\\n(?: .*\\n)*? password 7 [0-9A-F]+\\n(?: .*\\n)*? login\\n' },
    { id: 'banner', title: '로그인 배너', points: 1, type: 'config', device: 'R1', match: 'banner motd \\^CAuthorized access only\\^C' },
    { id: 'ssh-r1', title: 'ADMIN → R1 SSH', points: 3, type: 'remote', from: 'ADMIN', to: '10.20.10.1', proto: 'ssh' },
    { id: 'telnet-r1', title: 'R1 텔넷 차단', points: 2, type: 'remote', from: 'ADMIN', to: '10.20.10.1', proto: 'telnet', expect: false },
    { id: 'svi', title: 'SW1 관리 SVI', points: 2, type: 'show', device: 'SW1', command: 'show ip interface brief', match: 'Vlan1\\s+10\\.20\\.10\\.2\\s+YES manual up\\s+up' },
    { id: 'ssh-sw1', title: 'ADMIN → SW1 SSH', points: 3, type: 'remote', from: 'ADMIN', to: '10.20.10.2', proto: 'ssh' },
    { id: 'sw-gw', title: 'SW1 기본 게이트웨이', points: 1, type: 'config', device: 'SW1', match: '^ip default-gateway 10\\.20\\.10\\.1$' },
  ],
  solution: {
    config: {
      R1: `hostname R1
        enable secret NuriEnable
        service password-encryption
        banner motd #Authorized access only#
        ip domain-name nurimarket.example
        username admin secret Adm1nPass
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line con 0
        password NuriCon
        login
        line vty 0 15
        login local
        transport input ssh
        interface g0/0
        ip address 10.20.10.1 255.255.255.0
        no shutdown`,
      SW1: `hostname SW1
        enable secret NuriEnable
        service password-encryption
        banner motd #Authorized access only#
        ip domain-name nurimarket.example
        username admin secret Adm1nPass
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line con 0
        password NuriCon
        login
        line vty 0 15
        login local
        transport input ssh
        interface vlan 1
        ip address 10.20.10.2 255.255.255.0
        no shutdown
        ip default-gateway 10.20.10.1`,
    },
    hosts: { ADMIN: { ip: '10.20.10.100/24', gw: '10.20.10.1' } },
  },
};

// NA 10-1: 실기 평가 1 — 기초 장비 설정
import { secretRe, passwordRe, ifLine, lineBlock, scoreTable } from '../lib/util.mjs';

const ENABLE = 'NuriEnable1';
const CON = 'NuriCon1';
const USER = 'netadmin';
const USERPW = 'NuriAdm1n';
const BANNER = 'Unauthorized access is prohibited';

const conRe = `^line con 0\\n(?: .*\\n)*? password ${passwordRe(CON)}\\n(?: .*\\n)*? login$`;
const ipcfg = (ip, mask, gw) => `IPv4 Address[.]+: ${ip.replace(/\./g, '\\.')}\\n\\s+Subnet Mask[.]+: ${mask.replace(/\./g, '\\.')}\\n\\s+Default Gateway[.]+: .*\\n\\s+${gw.replace(/\./g, '\\.')}$`;

const PARTS = [
  ['base', '1. 장비 기본 보안 설정'],
  ['ssh', '2. SSH 원격 관리'],
  ['addr', '3. 인터페이스 주소(IPv4·IPv6)'],
  ['pc', '4. PC 주소'],
  ['save', '5. 설정 저장'],
  ['verify', '6. 종단 간 통신'],
];

const checks = [
  // 1. 기본 보안
  { id: 'r1-host', part: 'base', title: 'R1 호스트 이름 HQ-R1', points: 2, type: 'config', device: 'R1', match: '^hostname HQ-R1$' },
  { id: 's1-host', part: 'base', title: 'S1 호스트 이름 HQ-S1', points: 1, type: 'config', device: 'S1', match: '^hostname HQ-S1$' },
  { id: 's2-host', part: 'base', title: 'S2 호스트 이름 HQ-S2', points: 1, type: 'config', device: 'S2', match: '^hostname HQ-S2$' },
  { id: 'r1-secret', part: 'base', title: 'R1 enable secret', points: 3, type: 'config', device: 'R1', match: `^enable secret ${secretRe(ENABLE)}$` },
  { id: 's1-secret', part: 'base', title: 'S1 enable secret', points: 1, type: 'config', device: 'S1', match: `^enable secret ${secretRe(ENABLE)}$` },
  { id: 's2-secret', part: 'base', title: 'S2 enable secret', points: 1, type: 'config', device: 'S2', match: `^enable secret ${secretRe(ENABLE)}$` },
  { id: 'r1-con', part: 'base', title: 'R1 콘솔 암호·로그인', points: 3, type: 'config', device: 'R1', match: conRe },
  { id: 's1-con', part: 'base', title: 'S1 콘솔 암호·로그인', points: 1, type: 'config', device: 'S1', match: conRe },
  { id: 's2-con', part: 'base', title: 'S2 콘솔 암호·로그인', points: 1, type: 'config', device: 'S2', match: conRe },
  { id: 'r1-enc', part: 'base', title: 'R1 평문 암호 암호화', points: 2, type: 'config', device: 'R1', match: '^service password-encryption$' },
  { id: 's1-enc', part: 'base', title: 'S1 평문 암호 암호화', points: 1, type: 'config', device: 'S1', match: '^service password-encryption$' },
  { id: 's2-enc', part: 'base', title: 'S2 평문 암호 암호화', points: 1, type: 'config', device: 'S2', match: '^service password-encryption$' },
  { id: 'r1-banner', part: 'base', title: 'R1 MOTD 배너', points: 2, type: 'config', device: 'R1', match: `^banner motd \\^C${BANNER}\\^C$` },
  { id: 's1-banner', part: 'base', title: 'S1 MOTD 배너', points: 1, type: 'config', device: 'S1', match: `^banner motd \\^C${BANNER}\\^C$` },
  { id: 's2-banner', part: 'base', title: 'S2 MOTD 배너', points: 1, type: 'config', device: 'S2', match: `^banner motd \\^C${BANNER}\\^C$` },
  { id: 'r1-lookup', part: 'base', title: 'R1 DNS 조회 끔', points: 1, type: 'config', device: 'R1', match: '^no ip domain-lookup$' },
  { id: 's1-lookup', part: 'base', title: 'S1 DNS 조회 끔', points: 1, type: 'config', device: 'S1', match: '^no ip domain-lookup$' },
  { id: 's2-lookup', part: 'base', title: 'S2 DNS 조회 끔', points: 1, type: 'config', device: 'S2', match: '^no ip domain-lookup$' },
  // 2. SSH
  { id: 'r1-domain', part: 'ssh', title: 'R1 도메인 이름', points: 2, type: 'config', device: 'R1', match: '^ip domain-name hq\\.nurimarket\\.example$' },
  { id: 'r1-user', part: 'ssh', title: 'R1 로컬 사용자 netadmin(secret)', points: 2, type: 'config', device: 'R1', match: `^username ${USER} secret ${secretRe(USERPW)}$` },
  { id: 'r1-sshv2', part: 'ssh', title: 'R1 SSH 버전 2', points: 2, type: 'config', device: 'R1', match: '^ip ssh version 2$' },
  { id: 'ssh-r1', part: 'ssh', title: 'PC-A → R1 SSH', points: 4, type: 'remote', from: 'PC-A', to: '10.20.200.1', proto: 'ssh' },
  { id: 'telnet-r1', part: 'ssh', title: 'R1 텔넷 차단', points: 2, type: 'remote', from: 'PC-A', to: '10.20.200.1', proto: 'telnet', expect: false },
  { id: 'ssh-s1', part: 'ssh', title: 'PC-A → S1 SSH', points: 3, type: 'remote', from: 'PC-A', to: '10.20.200.2', proto: 'ssh' },
  { id: 'ssh-s2', part: 'ssh', title: 'PC-B → S2 SSH', points: 3, type: 'remote', from: 'PC-B', to: '10.20.200.66', proto: 'ssh' },
  { id: 'telnet-s2', part: 'ssh', title: 'S2 텔넷 차단', points: 2, type: 'remote', from: 'PC-B', to: '10.20.200.66', proto: 'telnet', expect: false },
  // 3. 주소
  { id: 'r1-g0-v4', part: 'addr', title: 'R1 Gi0/0 IPv4', points: 2, type: 'show', device: 'R1', command: 'show ip interface brief', match: '^GigabitEthernet0/0\\s+10\\.20\\.200\\.1\\s+YES manual up\\s+up' },
  { id: 'r1-g1-v4', part: 'addr', title: 'R1 Gi0/1 IPv4', points: 2, type: 'show', device: 'R1', command: 'show ip interface brief', match: '^GigabitEthernet0/1\\s+10\\.20\\.200\\.65\\s+YES manual up\\s+up' },
  { id: 'r1-g0-v6', part: 'addr', title: 'R1 Gi0/0 IPv6(링크 로컬 FE80::1)', points: 3, type: 'show', device: 'R1', command: 'show ipv6 interface brief', match: '^GigabitEthernet0/0\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:20:200::1$' },
  { id: 'r1-g1-v6', part: 'addr', title: 'R1 Gi0/1 IPv6(링크 로컬 FE80::1)', points: 3, type: 'show', device: 'R1', command: 'show ipv6 interface brief', match: '^GigabitEthernet0/1\\s+\\[up/up\\]\\n\\s+FE80::1\\n\\s+2001:DB8:20:201::1$' },
  { id: 'r1-v6rt', part: 'addr', title: 'R1 IPv6 라우팅', points: 2, type: 'config', device: 'R1', match: '^ipv6 unicast-routing$' },
  { id: 'r1-desc0', part: 'addr', title: 'R1 Gi0/0 설명', points: 1, type: 'config', device: 'R1', match: ifLine('GigabitEthernet0/0', 'description Link to LAN-A') },
  { id: 'r1-desc1', part: 'addr', title: 'R1 Gi0/1 설명', points: 1, type: 'config', device: 'R1', match: ifLine('GigabitEthernet0/1', 'description Link to LAN-B') },
  { id: 's1-svi', part: 'addr', title: 'S1 관리 SVI', points: 2, type: 'show', device: 'S1', command: 'show ip interface brief', match: '^Vlan1\\s+10\\.20\\.200\\.2\\s+YES manual up\\s+up' },
  { id: 's2-svi', part: 'addr', title: 'S2 관리 SVI', points: 2, type: 'show', device: 'S2', command: 'show ip interface brief', match: '^Vlan1\\s+10\\.20\\.200\\.66\\s+YES manual up\\s+up' },
  { id: 's1-gw', part: 'addr', title: 'S1 기본 게이트웨이', points: 1, type: 'config', device: 'S1', match: '^ip default-gateway 10\\.20\\.200\\.1$' },
  { id: 's2-gw', part: 'addr', title: 'S2 기본 게이트웨이', points: 1, type: 'config', device: 'S2', match: '^ip default-gateway 10\\.20\\.200\\.65$' },
  // 4. PC
  { id: 'pca-v4', part: 'pc', title: 'PC-A IPv4 주소·마스크·게이트웨이', points: 3, type: 'show', device: 'PC-A', command: 'ipconfig', match: ipcfg('10.20.200.62', '255.255.255.192', '10.20.200.1') },
  { id: 'pcb-v4', part: 'pc', title: 'PC-B IPv4 주소·마스크·게이트웨이', points: 3, type: 'show', device: 'PC-B', command: 'ipconfig', match: ipcfg('10.20.200.126', '255.255.255.192', '10.20.200.65') },
  { id: 'pca-v6', part: 'pc', title: 'PC-A IPv6 주소·게이트웨이', points: 2, type: 'show', device: 'PC-A', command: 'ipconfig', match: 'IPv6 Address[.]+: 2001:DB8:20:200::10\\n[\\s\\S]*Default Gateway[.]+: FE80::1$' },
  { id: 'pcb-v6', part: 'pc', title: 'PC-B IPv6 주소·게이트웨이', points: 2, type: 'show', device: 'PC-B', command: 'ipconfig', match: 'IPv6 Address[.]+: 2001:DB8:20:201::10\\n[\\s\\S]*Default Gateway[.]+: FE80::1$' },
  // 5. 저장
  { id: 'r1-saved', part: 'save', title: 'R1 설정 저장', points: 4, type: 'saved', device: 'R1' },
  { id: 's1-saved', part: 'save', title: 'S1 설정 저장', points: 3, type: 'saved', device: 'S1' },
  { id: 's2-saved', part: 'save', title: 'S2 설정 저장', points: 3, type: 'saved', device: 'S2' },
  // 6. 통신
  { id: 'p-ab-v4', part: 'verify', title: 'PC-A → PC-B (IPv4)', points: 4, type: 'ping', from: 'PC-A', to: '10.20.200.126' },
  { id: 'p-ab-v6', part: 'verify', title: 'PC-A → PC-B (IPv6)', points: 4, type: 'ping', from: 'PC-A', to: '2001:db8:20:201::10' },
  { id: 'p-b-r1v6', part: 'verify', title: 'PC-B → R1 Gi0/0 (IPv6)', points: 2, type: 'ping', from: 'PC-B', to: '2001:db8:20:200::1' },
  { id: 'p-s2-pca', part: 'verify', title: 'S2 → PC-A (S2 기본 게이트웨이)', points: 3, type: 'ping', from: 'S2', to: '10.20.200.62' },
  { id: 'p-s1-pcb', part: 'verify', title: 'S1 → PC-B (S1 기본 게이트웨이)', points: 2, type: 'ping', from: 'S1', to: '10.20.200.126' },
];

export default {
  id: 'na-10a-basics-assessment',
  title: 'NA 10-1 — 실기 평가 1 — 기초 장비 설정(IPv4·IPv6, SSH, 설정 저장)',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 60,
  topics: ['서브넷 계산', 'hostname', 'enable secret', '콘솔 암호', 'service password-encryption', '배너', 'SSH', 'IPv4', 'IPv6 링크 로컬', '스위치 관리 SVI', '설정 저장'],
  task: `[평가 안내] 제한 시간 60분. 장비는 케이블만 연결되어 있고 설정은 공장 초기 상태다. 아래 요구사항을 모두 구성한 뒤 설정을 저장한다. 배점은 맨 아래 표와 같다.

[주소 계획]
본사 실습용 임시 블록 10.20.200.0/24를 /26 서브넷 네 개로 나누고, 첫 번째 서브넷을 LAN-A, 두 번째 서브넷을 LAN-B에 쓴다.
- 라우터 인터페이스: 서브넷의 첫 번째 사용 가능한 주소
- 스위치 관리 SVI(VLAN 1): 서브넷의 두 번째 사용 가능한 주소
- PC: 서브넷의 마지막 사용 가능한 주소

| 장비 | 인터페이스 | IPv4 | IPv6 / 링크 로컬 | 게이트웨이 |
|---|---|---|---|---|
| R1 | Gi0/0 (LAN-A) | LAN-A 첫 번째 주소 | 2001:db8:20:200::1/64, FE80::1 | 없음 |
| R1 | Gi0/1 (LAN-B) | LAN-B 첫 번째 주소 | 2001:db8:20:201::1/64, FE80::1 | 없음 |
| S1 | VLAN 1 | LAN-A 두 번째 주소 | 없음 | R1 Gi0/0 주소 |
| S2 | VLAN 1 | LAN-B 두 번째 주소 | 없음 | R1 Gi0/1 주소 |
| PC-A | NIC (S1 Fa0/6) | LAN-A 마지막 주소 | 2001:db8:20:200::10/64 | R1 Gi0/0 IPv4, FE80::1 |
| PC-B | NIC (S2 Fa0/18) | LAN-B 마지막 주소 | 2001:db8:20:201::10/64 | R1 Gi0/1 IPv4, FE80::1 |

[요구사항]
1. 장비 기본 보안 설정 (R1, S1, S2 공통)
   - 호스트 이름: R1은 HQ-R1, S1은 HQ-S1, S2는 HQ-S2.
   - 특권 모드 암호는 enable secret ${ENABLE}.
   - 콘솔 0에 암호 ${CON} 를 걸고 로그인을 요구한다.
   - 평문으로 저장되는 암호가 running-config에 그대로 보이지 않게 한다.
   - MOTD 배너: ${BANNER}
   - 잘못 입력한 명령이 DNS 조회로 이어지지 않게 한다.
2. SSH 원격 관리 (R1, S1, S2 공통)
   - 도메인 이름 hq.nurimarket.example, 로컬 사용자 ${USER} / 암호 ${USERPW} (secret 형식으로 저장).
   - RSA 키 1024비트, SSH 버전 2.
   - VTY 0-15는 로컬 사용자로 로그인하고 SSH만 허용한다(텔넷 거부).
3. 인터페이스 주소
   - R1의 두 인터페이스에 위 표의 IPv4·IPv6 주소를 넣고 링크 로컬 주소를 FE80::1로 고정한다. IPv6 패킷을 라우팅하게 한다.
   - R1 Gi0/0 설명은 Link to LAN-A, Gi0/1 설명은 Link to LAN-B.
   - S1, S2는 VLAN 1 SVI에 관리 주소를 넣고 기본 게이트웨이를 설정한다.
4. PC 주소: PC-A, PC-B에 표의 IPv4 주소·서브넷 마스크·게이트웨이와 IPv6 주소·게이트웨이(FE80::1)를 고정으로 넣는다.
5. 설정 저장: 모든 구성이 끝난 뒤 R1, S1, S2의 running-config를 startup-config로 저장한다. 저장한 뒤에 설정을 바꾸면 다시 저장한다.

[확인]
- PC-A와 PC-B가 IPv4·IPv6로 서로 ping 된다.
- S1에서 PC-B로, S2에서 PC-A로 ping 된다.
- PC-A에서 ssh -l ${USER} 10.20.200.1로 R1에 접속되고, telnet은 거부된다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('router', 'R1', 420, 110);
    L.dev('switch', 'S1', 220, 280);
    L.dev('switch', 'S2', 620, 280);
    L.dev('pc', 'PC-A', 220, 450);
    L.dev('pc', 'PC-B', 620, 450);
    L.link('R1', 'Gi0/0', 'S1', 'Gi0/1');
    L.link('R1', 'Gi0/1', 'S2', 'Gi0/1');
    L.link('PC-A', 'Fa0', 'S1', 'Fa0/6');
    L.link('PC-B', 'Fa0', 'S2', 'Fa0/18');
    // factory-fresh names
    L.cfg('R1', 'hostname Router');
    L.cfg('S1', 'hostname Switch');
    L.cfg('S2', 'hostname Switch');
  },
  checks,
  solution: {
    config: {
      R1: `hostname HQ-R1
        no ip domain-lookup
        enable secret ${ENABLE}
        service password-encryption
        banner motd #${BANNER}#
        line con 0
        password ${CON}
        login
        ip domain-name hq.nurimarket.example
        username ${USER} secret ${USERPW}
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line vty 0 15
        login local
        transport input ssh
        ipv6 unicast-routing
        interface g0/0
        description Link to LAN-A
        ip address 10.20.200.1 255.255.255.192
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:200::1/64
        no shutdown
        interface g0/1
        description Link to LAN-B
        ip address 10.20.200.65 255.255.255.192
        ipv6 address fe80::1 link-local
        ipv6 address 2001:db8:20:201::1/64
        no shutdown
        do copy running-config startup-config`,
      S1: `hostname HQ-S1
        no ip domain-lookup
        enable secret ${ENABLE}
        service password-encryption
        banner motd #${BANNER}#
        line con 0
        password ${CON}
        login
        ip domain-name hq.nurimarket.example
        username ${USER} secret ${USERPW}
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line vty 0 15
        login local
        transport input ssh
        interface vlan 1
        ip address 10.20.200.2 255.255.255.192
        no shutdown
        ip default-gateway 10.20.200.1
        do write memory`,
      S2: `hostname HQ-S2
        no ip domain-lookup
        enable secret ${ENABLE}
        service password-encryption
        banner motd #${BANNER}#
        line con 0
        password ${CON}
        login
        ip domain-name hq.nurimarket.example
        username ${USER} secret ${USERPW}
        crypto key generate rsa modulus 1024
        ip ssh version 2
        line vty 0 15
        login local
        transport input ssh
        interface vlan 1
        ip address 10.20.200.66 255.255.255.192
        no shutdown
        ip default-gateway 10.20.200.65
        do write memory`,
    },
    hosts: {
      'PC-A': { ip: '10.20.200.62/26', gw: '10.20.200.1', ipv6: '2001:db8:20:200::10/64', gw6: 'fe80::1' },
      'PC-B': { ip: '10.20.200.126/26', gw: '10.20.200.65', ipv6: '2001:db8:20:201::10/64', gw6: 'fe80::1' },
    },
  },
};

// NF 6-1: 관리 접속 표준 적용 — SSH v2, 개인 계정, 관리망 출발지 제한, 10분 유휴 종료
// 시작 상태: 공통 축소망(nf-01a buildOps) + 새 접근 스위치 HQ-A2(관리 주소 없음, HQ-D1 Fa0/3).
// 본사 장비 셋은 공용 vty 암호(nuri123)로 텔넷을 받고 있다. exec-timeout은 엔진이 값만 저장하므로 설정으로 채점한다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';
import { lineBlock } from '../lib/util.mjs';

const MGMT = { 'HQ-R1': '10.0.20.1', 'HQ-D1': '10.20.99.1', 'HQ-A1': '10.20.99.11', 'HQ-A2': '10.20.99.12' };
const DEVS = Object.keys(MGMT);
const l = (d) => d.toLowerCase();

export default {
  id: 'nf-06a-ssh-mgmt-access',
  title: 'NF 6-1 — 관리 접속 표준 적용 (SSH, 로컬 계정, VTY 제한)',
  track: 'NF 운영',
  level: 2,
  minutes: 45,
  topics: ['관리 VLAN', 'ip domain-name', 'crypto key generate rsa', 'ip ssh version 2', 'username privilege secret', 'login local', 'transport input ssh', 'access-class', 'exec-timeout', 'show ip ssh'],
  task: `[상황] 티켓 OPS-0601 (요청: 보안 점검)
"점검에서 텔넷과 공용 vty 암호가 지적되었다. 본사 망 장비를 SSH v2, 개인 계정, 관리망 출발지 제한, 10분 유휴 종료로 바꿔라. 사용자 PC에서 접속이 안 되는 것도 증명하라."
지난주 설치한 접근 스위치 HQ-A2(HQ-D1 Fa0/3 ↔ HQ-A2 Gi0/1, 트렁크)는 아직 관리 주소가 없다.
완료 조건: HQ-R1, HQ-D1, HQ-A1, HQ-A2에 운영자 PC에서는 개인 계정으로 SSH 접속이 되고, 텔넷과 사용자 대역의 접속은 거부되며, 설정이 저장되어 있다.

${OPS_TOPOLOGY}
| HQ-A2 | Vlan99 | 10.20.99.12/24, 기본 게이트웨이 10.20.99.1 (새로 넣는다) |

[운영 표준 — 관리 접속]
| 항목 | 값 |
|---|---|
| 관리 주소 | HQ-R1 10.0.20.1(Lo0), HQ-D1 10.20.99.1, HQ-A1 10.20.99.11, HQ-A2 10.20.99.12 |
| 도메인 이름 | nurimarket.example (RSA 키는 1024비트 이상) |
| 프로토콜 | SSH 버전 2만. 텔넷은 받지 않는다. |
| 계정 | netops(권한 15, 암호 NetOps#26), audit(권한 1, 암호 Audit#26). 암호는 해시(secret)로 저장한다. |
| 출발지 | 관리 VLAN 99(10.20.99.0/24)에서 오는 접속만. 이름 있는 표준 ACL MGMT-ONLY로 한다. |
| 로그인 | 콘솔과 vty 모두 로컬 계정으로 로그인. 공용 vty 암호는 지운다. |
| 유휴 종료 | 콘솔과 vty 모두 10분 |

[과제]
1. 네 장비의 지금 vty 설정과 텔넷 접속 여부를 조사한다.
2. HQ-A2에 관리 SVI(VLAN 99)와 기본 게이트웨이를 넣는다.
3. 장비마다 도메인 이름, RSA 키, SSH 버전 2, 계정 두 개, ACL MGMT-ONLY를 만든다.
4. 장비마다 vty와 콘솔 줄을 운영 표준대로 바꾼다. vty 설정을 바꾸는 중에 스스로 잠기면 콘솔로 들어가 고친다.
5. OPS-PC에서 네 장비에 ssh -l netops로 접속해 show privilege를 보고, audit 계정의 권한도 확인한다.
6. 사용자 PC HQ-PC1에서 ssh와 telnet이 모두 거부되는지 확인한다.
7. 네 장비의 설정을 저장한다.

[확인]
- OPS-PC: ssh -l netops 10.20.99.11 → show privilege (15), ssh -l audit 10.0.20.1 → show privilege (1)
- HQ-PC1: ssh -l netops 10.20.99.11, telnet 10.20.99.11 (둘 다 거부)
- 장비마다 show ip ssh, show running-config | section line`,
  build(L) {
    buildOps(L, { save: false });
    L.dev('switch', 'HQ-A2', 620, 440);
    L.link('HQ-D1', 'Fa0/3', 'HQ-A2', 'Gi0/1');
    L.cfg('HQ-D1', 'interface FastEthernet0/3\n switchport trunk encapsulation dot1q\n switchport mode trunk');
    L.cfg('HQ-A2', 'hostname HQ-A2\nvlan 10\n name SALES\nvlan 99\n name MGMT\ninterface GigabitEthernet0/1\n switchport mode trunk');
    for (const d of ['HQ-R1', 'HQ-D1', 'HQ-A1']) L.cfg(d, 'line vty 0 4\n password nuri123\n login');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'HQ-A2', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    ...DEVS.map((d) => ({ id: `ssh-${l(d)}`, title: `OPS-PC → ${d}(${MGMT[d]}) SSH 허용`, points: 2, type: 'remote', from: 'OPS-PC', to: MGMT[d], proto: 'ssh' })),
    ...DEVS.map((d) => ({ id: `telnet-${l(d)}`, title: `OPS-PC → ${d} 텔넷 거부`, points: 1, type: 'remote', from: 'OPS-PC', to: MGMT[d], proto: 'telnet', expect: false })),
    ...DEVS.map((d) => ({ id: `user-${l(d)}`, title: `HQ-PC1 → ${d} SSH 거부(관리 VLAN 밖)`, points: 1, type: 'remote', from: 'HQ-PC1', to: MGMT[d], proto: 'ssh', expect: false })),
    ...DEVS.map((d) => ({ id: `v2-${l(d)}`, title: `${d} SSH 버전 2`, points: 1, type: 'show', device: d, command: 'show ip ssh', match: 'SSH Enabled - version 2\\.0' })),
    ...DEVS.map((d) => ({ id: `con-${l(d)}`, title: `${d} 콘솔 로컬 계정 로그인(netops, 권한 15)`, points: 1, type: 'cli', device: d, commands: ['netops', 'NetOps#26', 'show privilege'], match: 'Username: [\\s\\S]*Current privilege level is 15' })),
    ...DEVS.map((d) => ({ id: `idle-${l(d)}`, title: `${d} 콘솔·vty 유휴 종료 10분`, points: 1, type: 'config', device: d, match: `(?=[\\s\\S]*${lineBlock('con 0', 'exec-timeout 10 0')})(?=[\\s\\S]*${lineBlock('vty 0 (?:4|15)', 'exec-timeout 10 0')})` })),
    { id: 'audit', title: 'audit 계정은 권한 1(HQ-R1 콘솔)', points: 1, type: 'cli', device: 'HQ-R1', commands: ['audit', 'Audit#26', 'show privilege'], match: 'Username: [\\s\\S]*Current privilege level is 1$' },
    { id: 'no-shared', title: '공용 vty 암호 제거(HQ-A1)', points: 1, type: 'config', device: 'HQ-A1', match: lineBlock('vty 0 4', 'password .*'), absent: true },
    { id: 'a2-mgmt', title: 'HQ-A2 관리 주소·기본 게이트웨이(HQ-A2 → NOC-SRV)', points: 2, type: 'ping', from: 'HQ-A2', to: NOC },
    ...DEVS.map((d) => ({ id: `saved-${l(d)}`, title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
  ],
  solution: {
    steps: [
      { device: 'HQ-A2', config: 'interface Vlan99\n ip address 10.20.99.12 255.255.255.0\n no shutdown\nip default-gateway 10.20.99.1' },
      ...DEVS.map((d) => ({ device: d, config: `ip domain-name nurimarket.example
        crypto key generate rsa modulus 2048
        ip ssh version 2
        username netops privilege 15 secret NetOps#26
        username audit privilege 1 secret Audit#26
        ip access-list standard MGMT-ONLY
        permit 10.20.99.0 0.0.0.255
        exit
        line con 0
        login local
        exec-timeout 10 0
        line vty 0 4
        no password
        login local
        transport input ssh
        access-class MGMT-ONLY in
        exec-timeout 10 0
        line vty 5 15
        login local
        transport input ssh
        access-class MGMT-ONLY in
        exec-timeout 10 0` })),
      ...DEVS.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
    ],
  },
};

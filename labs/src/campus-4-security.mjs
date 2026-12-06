// 캠퍼스망 단계별 구축 4단계: 보안 (포트 보안, DHCP 스누핑·DAI, 관리 접근 ACL·SSH, VLAN 간 정책 ACL)
import { ifLine, lineBlock, scoreTable } from '../lib/util.mjs';
import { TOPOLOGY_TEXT, buildStage, STAGE4 } from '../lib/campus.mjs';

const PARTS = [
  ['psec', '1. 포트 보안·BPDU Guard'],
  ['snoop', '2. DHCP 스누핑'],
  ['dai', '3. DAI'],
  ['mgmt', '4. 관리 접근(SSH·ACL)'],
  ['policy', '5. VLAN 간 정책 ACL'],
];

const psecRe = 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Restrict\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 2\\n';
const bgRe = (port) => `(?:^spanning-tree portfast bpduguard default$|${ifLine(port, 'spanning-tree bpduguard enable')})`;
const snoopVlans = 'Switch DHCP snooping is enabled[\\s\\S]*DHCP snooping is configured on following VLANs:\\n10,20\\n';
const trusted = (...ports) => `^${ports.map((p) => `(?=[\\s\\S]*^${p}\\s+yes\\s)`).join('')}`;

const checks = [
  // 1. 포트 보안
  { id: 'psec-acc1', part: 'psec', title: 'ACC1 Fa0/1 포트 보안(최대 2, restrict)', points: 5, type: 'show', device: 'ACC1', command: 'show port-security interface fa0/1', match: psecRe },
  { id: 'psec-acc2', part: 'psec', title: 'ACC2 Fa0/12 포트 보안', points: 4, type: 'show', device: 'ACC2', command: 'show port-security interface fa0/12', match: psecRe },
  { id: 'psec-acc2-idle', part: 'psec', title: 'ACC2 Fa0/5 포트 보안(빈 포트)', points: 2, type: 'show', device: 'ACC2', command: 'show port-security interface fa0/5', match: psecRe },
  { id: 'sticky-acc1', part: 'psec', title: 'ACC1 Fa0/11 sticky 주소 학습', points: 3, type: 'config', device: 'ACC1', match: ifLine('FastEthernet0/11', 'switchport port-security mac-address sticky [0-9A-F]{4}\\.[0-9A-F]{4}\\.[0-9A-F]{4}') },
  { id: 'bpdu-acc1', part: 'psec', title: 'ACC1 Fa0/1 BPDU Guard', points: 2, type: 'config', device: 'ACC1', match: bgRe('FastEthernet0/1') },
  { id: 'bpdu-acc2', part: 'psec', title: 'ACC2 Fa0/12 BPDU Guard', points: 2, type: 'config', device: 'ACC2', match: bgRe('FastEthernet0/12') },
  { id: 'bpdu-acc3', part: 'psec', title: 'ACC3 Fa0/24 BPDU Guard', points: 2, type: 'config', device: 'ACC3', match: bgRe('FastEthernet0/24') },
  // 2. DHCP 스누핑
  { id: 'snoop-acc1', part: 'snoop', title: 'ACC1 스누핑 VLAN 10·20', points: 3, type: 'show', device: 'ACC1', command: 'show ip dhcp snooping', match: snoopVlans },
  { id: 'snoop-acc2', part: 'snoop', title: 'ACC2 스누핑 VLAN 10·20', points: 2, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping', match: snoopVlans },
  { id: 'trust-acc1', part: 'snoop', title: 'ACC1 업링크 신뢰', points: 2, type: 'show', device: 'ACC1', command: 'show ip dhcp snooping', match: trusted('GigabitEthernet0/1', 'GigabitEthernet0/2') },
  { id: 'trust-acc2', part: 'snoop', title: 'ACC2 업링크 신뢰', points: 2, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping', match: trusted('GigabitEthernet0/1', 'GigabitEthernet0/2') },
  { id: 'bind-acc1', part: 'snoop', title: 'ACC1 스누핑 바인딩 2개', points: 4, type: 'show', device: 'ACC1', command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 2\\b' },
  { id: 'bind-acc2', part: 'snoop', title: 'ACC2 스누핑 바인딩 2개', points: 3, type: 'show', device: 'ACC2', command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 2\\b' },
  { id: 'lease-st1', part: 'snoop', title: 'PC-ST1 주소 다시 받음', points: 2, type: 'hostIp', device: 'PC-ST1', dhcp: true, subnet: '172.16.10.0/24' },
  { id: 'lease-su2', part: 'snoop', title: 'PC-SU2 주소 다시 받음', points: 2, type: 'hostIp', device: 'PC-SU2', dhcp: true, subnet: '172.16.20.0/24' },
  // 3. DAI
  { id: 'dai-acc1', part: 'dai', title: 'ACC1 VLAN 10 DAI', points: 3, type: 'show', device: 'ACC1', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active' },
  { id: 'dai-acc2', part: 'dai', title: 'ACC2 VLAN 20 DAI', points: 2, type: 'show', device: 'ACC2', command: 'show ip arp inspection vlan 20', match: '^\\s*20\\s+Enabled\\s+Active' },
  { id: 'dai-trust-acc1', part: 'dai', title: 'ACC1 Gi0/1 DAI 신뢰', points: 2, type: 'config', device: 'ACC1', match: ifLine('GigabitEthernet0/1', 'ip arp inspection trust') },
  { id: 'dai-trust-acc2', part: 'dai', title: 'ACC2 Gi0/2 DAI 신뢰', points: 2, type: 'config', device: 'ACC2', match: ifLine('GigabitEthernet0/2', 'ip arp inspection trust') },
  { id: 'dai-st', part: 'dai', title: 'PC-ST1 → PC-ST2 (DAI 통과)', points: 3, type: 'ping', from: 'PC-ST1', to: '172.16.10.102' },
  { id: 'dai-web', part: 'dai', title: 'PC-SU1 → WEB HTTP', points: 2, type: 'tcp', from: 'PC-SU1', to: '172.16.30.20', port: 80 },
  // 4. 관리 접근
  { id: 'ssh-core1', part: 'mgmt', title: 'ADMIN → CORE1 SSH', points: 4, type: 'remote', from: 'ADMIN', to: '172.16.99.2', proto: 'ssh' },
  { id: 'ssh-core2', part: 'mgmt', title: 'ADMIN → CORE2 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '172.16.99.3', proto: 'ssh' },
  { id: 'ssh-acc1', part: 'mgmt', title: 'ADMIN → ACC1 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '172.16.99.11', proto: 'ssh' },
  { id: 'ssh-acc2', part: 'mgmt', title: 'ADMIN → ACC2 SSH', points: 3, type: 'remote', from: 'ADMIN', to: '172.16.99.12', proto: 'ssh' },
  { id: 'ssh-acc3', part: 'mgmt', title: 'ADMIN → ACC3 SSH', points: 2, type: 'remote', from: 'ADMIN', to: '172.16.99.13', proto: 'ssh' },
  { id: 'telnet-acc1', part: 'mgmt', title: 'ACC1 텔넷 거부', points: 3, type: 'remote', from: 'ADMIN', to: '172.16.99.11', proto: 'telnet', expect: false },
  { id: 'acl-core1', part: 'mgmt', title: 'PC-ST1 → CORE1(172.16.10.2) SSH 거부', points: 4, type: 'remote', from: 'PC-ST1', to: '172.16.10.2', proto: 'ssh', expect: false },
  { id: 'acl-acc2', part: 'mgmt', title: 'PC-ST2 → ACC2 SSH 거부', points: 2, type: 'remote', from: 'PC-ST2', to: '172.16.99.12', proto: 'ssh', expect: false },
  { id: 'vty-core1', part: 'mgmt', title: 'CORE1 vty 에 MGMT-ONLY 적용', points: 2, type: 'config', device: 'CORE1', match: lineBlock('vty 0 4', 'access-class MGMT-ONLY in') },
  { id: 'sshv2-acc3', part: 'mgmt', title: 'ACC3 SSH 버전 2', points: 2, type: 'config', device: 'ACC3', match: '^ip ssh version 2$' },
  // 5. 정책
  { id: 'pol-st', part: 'policy', title: 'PC-SU1 → PC-ST1 차단', points: 4, type: 'ping', from: 'PC-SU1', to: '172.16.10.101', expect: false },
  { id: 'pol-mgmt', part: 'policy', title: 'PC-SU2 → ADMIN 차단', points: 3, type: 'ping', from: 'PC-SU2', to: '172.16.99.100', expect: false },
  { id: 'pol-web', part: 'policy', title: 'PC-SU2 → WEB HTTP 허용', points: 3, type: 'tcp', from: 'PC-SU2', to: '172.16.30.20', port: 80 },
  { id: 'pol-inet', part: 'policy', title: 'PC-SU2 → INET 허용', points: 3, type: 'ping', from: 'PC-SU2', to: '203.0.113.10' },
  { id: 'pol-staff', part: 'policy', title: 'PC-ST1 → WEB 허용', points: 2, type: 'ping', from: 'PC-ST1', to: '172.16.30.20' },
  { id: 'pol-core1', part: 'policy', title: 'CORE1 Vlan20 in 에 적용', points: 2, type: 'config', device: 'CORE1', match: ifLine('Vlan20', 'ip access-group STUDENT-POLICY in') },
  { id: 'pol-core2', part: 'policy', title: 'CORE2 Vlan20 in 에 적용', points: 3, type: 'config', device: 'CORE2', match: ifLine('Vlan20', 'ip access-group STUDENT-POLICY in') },
];

export default {
  id: 'campus-4-security',
  title: '캠퍼스망 구축 4단계 — 보안 (포트 보안, DHCP 스누핑·DAI, 관리 접근, VLAN 간 정책)',
  track: '기능경기',
  level: 3,
  minutes: 80,
  topics: ['포트 보안', 'BPDU Guard', 'DHCP snooping', '옵션 82', 'DAI', 'SSH', 'access-class', '확장 ACL', 'SVI ACL'],
  task: `[상황] 캠퍼스망 구축 4단계. 3단계(서비스) 구성이 끝난 상태에서 시작한다. 액세스 계층의 L2 보안, 장비 관리 접근 제한, 사용자 VLAN 간 정책을 구성한다.
[시작 상태] 3단계 정답 구성. PC 네 대는 SRV1 에서 DHCP 주소를 받아 쓰고 있다(PC-ST1 172.16.10.101, PC-ST2 172.16.10.102, PC-SU1 172.16.20.101, PC-SU2 172.16.20.102).

${TOPOLOGY_TEXT}

[요구사항]
1. 포트 보안·BPDU Guard
   - ACC1·ACC2 의 Fa0/1-20 에 포트 보안을 켠다. 최대 MAC 주소 2개, sticky 학습, 위반 시 restrict.
   - 세 액세스 스위치의 access 포트(ACC1·ACC2 Fa0/1-20, ACC3 Fa0/1-10·Fa0/24)에 BPDU Guard 를 켠다(인터페이스별 또는 PortFast 포트 전역 기본값).
2. DHCP 스누핑 (ACC1, ACC2)
   - 전역으로 켜고 VLAN 10, 20 에 적용한다. 업링크 Gi0/1, Gi0/2 만 신뢰 포트로 둔다.
   - 스누핑 스위치가 넣는 옵션 82(giaddr 0) 때문에 릴레이를 하는 코어가 요청을 버리지 않게 한다. 방법은 둘 중 하나를 고른다.
     (가) CORE1·CORE2 가 릴레이 정보를 신뢰하게 한다(전역 또는 SVI 10·20).  (나) ACC1·ACC2 가 옵션 82 를 넣지 않게 한다.
   - 구성이 끝나면 PC 네 대에서 ipconfig /renew 로 주소를 다시 받아 스누핑 바인딩을 만든다.
3. DAI (ACC1, ACC2): VLAN 10, 20 에 Dynamic ARP Inspection 을 켜고 업링크 Gi0/1, Gi0/2 를 DAI 신뢰 포트로 둔다.
4. 관리 접근 (CORE1, CORE2, ACC1, ACC2, ACC3)
   - 도메인 이름 campus.lab, 로컬 사용자 netadmin / secret Campus2026, RSA 키 1024비트, SSH 버전 2.
   - VTY 0-15 는 로컬 사용자로 로그인하고 SSH 만 허용한다.
   - 표준 이름 ACL MGMT-ONLY 로 관리 VLAN(172.16.99.0/24)에서 오는 VTY 접속만 허용한다.
5. VLAN 간 정책: 확장 이름 ACL STUDENT-POLICY 를 만들어 두 코어의 SVI 20 에 들어오는 방향으로 건다.
   - STUDENT(172.16.20.0/24)에서 STAFF(172.16.10.0/24)와 MGMT(172.16.99.0/24)로 가는 IP 는 막는다.
   - 그 밖의 트래픽(서버 VLAN, 인터넷, DHCP 등)은 모두 허용한다.

[확인]
- 주소를 다시 받은 뒤 show ip dhcp snooping binding 에 ACC1·ACC2 마다 두 개씩 올라온다.
- PC-ST1 ↔ PC-ST2 ping, PC 의 인터넷·WEB 접속이 그대로 된다.
- ADMIN 에서 다섯 스위치의 관리 주소(CORE1 172.16.99.2, CORE2 172.16.99.3, ACC1~3 172.16.99.11~13)로 SSH 가 되고, 사용자 VLAN 에서는 어느 주소로도 거부된다.
- PC-SU1·PC-SU2 는 STAFF·MGMT 에 닿지 않는다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) { buildStage(L, 4); },
  checks,
  solution: STAGE4,
};

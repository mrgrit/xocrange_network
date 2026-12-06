// NF 8-1: 운영 표준 적용 종합 평가 — 인수 문서 한 장으로 백업·시간·로그·감시·접속 규칙을 한 번에
// 시작 상태: 공통 축소망(nf-01a buildOps)에 인수 전 상태를 더한 것: HQ-A1 관리 주소 없음, 공용 vty 암호로 텔넷,
// BS-R1에 public RW 커뮤니티, NTP·Syslog·LLDP 없음. 대상 장비는 HQ-R1, HQ-D1, HQ-A1, BS-R1 네 대.
// SNMP는 조회 도구가 없어 설정 확인까지만 채점한다.
import { buildOps, OPS_TOPOLOGY, NOC, FTP_USER } from './nf-01a-backup-restore.mjs';

const T = 'OPS0801';
const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'];
const VIA = { 'HQ-R1': 'tftp', 'HQ-D1': 'tftp', 'HQ-A1': 'ftp', 'BS-R1': 'ftp' };
const MGMT = { 'HQ-R1': '10.0.20.1', 'HQ-D1': '10.20.99.1', 'HQ-A1': '10.20.99.11', 'BS-R1': '10.0.30.1' };
const NTP_FROM = { 'HQ-R1': NOC, 'HQ-D1': '10.0.20.1', 'HQ-A1': '10.0.20.1', 'BS-R1': NOC };
const STRATUM = { 'HQ-R1': 2, 'HQ-D1': 3, 'HQ-A1': 3, 'BS-R1': 2 };
const LOC = { 'HQ-R1': 'Nurimarket-HQ', 'HQ-D1': 'Nurimarket-HQ', 'HQ-A1': 'Nurimarket-HQ', 'BS-R1': 'Nurimarket-Busan' };
const f = (d, when) => `${d}-${T}-${when}.cfg`;
const l = (d) => d.toLowerCase();
const PARTS = [
  ['backup', '1. 백업'],
  ['time', '2. 시간'],
  ['log', '3. 기록'],
  ['watch', '4. 감시'],
  ['access', '5. 접속'],
  ['save', '6. 저장'],
];

const checks = [
  // 1. 백업
  ...DEVS.map((d) => ({ id: `pre-${l(d)}`, part: 'backup', title: `작업 전 백업 ${f(d, 'pre')}(${VIA[d].toUpperCase()}, 표준 적용 전)`, points: 1, type: 'tftpFile', service: VIA[d], device: 'NOC-SRV', file: f(d, 'pre'), match: `(?<![\\s\\S])(?![\\s\\S]*^ntp server)[\\s\\S]*^hostname ${d}$` })),
  ...DEVS.map((d) => ({ id: `post-${l(d)}`, part: 'backup', title: `작업 후 백업 ${f(d, 'post')}(${VIA[d].toUpperCase()}, 표준 적용 후)`, points: 1, type: 'tftpFile', service: VIA[d], device: 'NOC-SRV', file: f(d, 'post'), match: `(?<![\\s\\S])(?=[\\s\\S]*^ntp server)(?=[\\s\\S]*^logging host 10\\.20\\.100\\.20$)(?=[\\s\\S]*^ transport input ssh$)` })),
  // 2. 시간
  ...DEVS.map((d) => ({ id: `ntp-${l(d)}`, part: 'time', title: `${d} NTP stratum ${STRATUM[d]}, 기준 ${NTP_FROM[d]}`, points: 1, type: 'show', device: d, command: 'show ntp status', match: `Clock is synchronized, stratum ${STRATUM[d]}, reference is ${NTP_FROM[d].replace(/\./g, '\\.')}` })),
  { id: 'ntp-auth', part: 'time', title: 'HQ-A1 NTP 인증 켬', points: 1, type: 'config', device: 'HQ-A1', match: '^ntp authenticate$' },
  { id: 'tz', part: 'time', title: 'BS-R1 시간대 KST', points: 1, type: 'show', device: 'BS-R1', command: 'show clock', match: ' KST ' },
  // 3. 기록
  ...DEVS.map((d) => ({ id: `log-${l(d)}`, part: 'log', title: `${d} informational 로그 → NOC-SRV`, points: 1, type: 'syslog', device: d, server: 'NOC-SRV', sev: 6 })),
  { id: 'ts', part: 'log', title: 'HQ-D1 로그 타임스탬프 datetime msec', points: 1, type: 'config', device: 'HQ-D1', match: '^service timestamps log datetime msec$' },
  // 4. 감시
  { id: 'lldp', part: 'watch', title: 'HQ-R1 LLDP 이웃 HQ-D1·BS-R1', points: 1, type: 'show', device: 'HQ-R1', command: 'show lldp neighbors', match: '(?=[\\s\\S]*^HQ-D1\\s)(?=[\\s\\S]*^BS-R1\\s)' },
  { id: 'isp-lldp', part: 'watch', title: 'ISP1에 HQ-R1이 LLDP로 보이지 않음', points: 1, type: 'show', device: 'ISP1', command: 'show lldp neighbors', match: '^HQ-R1', absent: true },
  { id: 'isp-cdp', part: 'watch', title: 'HQ-R1 ISP 쪽 CDP 끔', points: 1, type: 'show', device: 'HQ-R1', command: 'show cdp neighbors', match: '(?<![\\s\\S])(?![\\s\\S]*^ISP1\\s)[\\s\\S]*^HQ-D1\\s' },
  { id: 'snmp-bs', part: 'watch', title: 'BS-R1 public 제거, NuriMon26만(RO, ACL 20)', points: 2, type: 'show', device: 'BS-R1', command: 'show snmp community', match: '(?<![\\s\\S])(?![\\s\\S]*^Community name: (?!NuriMon26$))[\\s\\S]*Community name: NuriMon26\\n(?:.*\\n){2}.*access-list: 20\\s+access: read-only$' },
  { id: 'snmp-hq', part: 'watch', title: 'HQ-A1 SNMP 위치·담당자', points: 1, type: 'show', device: 'HQ-A1', command: 'show snmp', match: '^Contact: noc-team\\nLocation: Nurimarket-HQ$' },
  // 5. 접속
  ...DEVS.map((d) => ({ id: `ssh-${l(d)}`, part: 'access', title: `OPS-PC → ${d}(${MGMT[d]}) SSH`, points: 1, type: 'remote', from: 'OPS-PC', to: MGMT[d], proto: 'ssh' })),
  { id: 'telnet', part: 'access', title: 'OPS-PC → HQ-R1 텔넷 거부', points: 1, type: 'remote', from: 'OPS-PC', to: '10.0.20.1', proto: 'telnet', expect: false },
  { id: 'user-ssh', part: 'access', title: 'HQ-PC1 → HQ-A1 SSH 거부', points: 1, type: 'remote', from: 'HQ-PC1', to: '10.20.99.11', proto: 'ssh', expect: false },
  { id: 'user-bs', part: 'access', title: 'BS-PC1 → BS-R1 SSH 거부', points: 1, type: 'remote', from: 'BS-PC1', to: '10.0.30.1', proto: 'ssh', expect: false },
  { id: 'a1-mgmt', part: 'access', title: 'HQ-A1 관리 주소·게이트웨이(HQ-A1 → NOC-SRV)', points: 1, type: 'ping', from: 'HQ-A1', to: NOC },
  // 6. 저장
  ...DEVS.map((d) => ({ id: `saved-${l(d)}`, part: 'save', title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
];

const STD = (d) => `clock timezone KST 9
  ntp authentication-key 1 md5 NuriTime26
  ntp trusted-key 1
  ntp authenticate
  ntp server ${NTP_FROM[d]} key 1
  service timestamps log datetime msec
  logging trap informational
  logging host ${NOC}
  lldp run
  access-list 20 permit host ${NOC}
  snmp-server community NuriMon26 RO 20
  snmp-server location ${LOC[d]}
  snmp-server contact noc-team
  snmp-server enable traps
  snmp-server host ${NOC} version 2c NuriMon26
  ip domain-name nurimarket.example
  crypto key generate rsa modulus 2048
  ip ssh version 2
  username netops privilege 15 secret NetOps#26
  ip access-list standard MGMT-ONLY
  permit 10.20.99.0 0.0.0.255
  exit
  line vty 0 15
  no password
  login local
  transport input ssh
  access-class MGMT-ONLY in`;

export default {
  id: 'nf-08a-ops-review',
  title: 'NF 8-1 — 운영 표준 적용 종합 평가',
  track: 'NF 운영',
  level: 3,
  minutes: 90,
  topics: ['작업 전후 백업', 'TFTP·FTP', 'NTP 계층·인증', '시간대', 'Syslog', 'LLDP·CDP', 'SNMP 표준', '관리 SVI', 'SSH·로컬 계정', 'access-class', '저장'],
  task: `[상황] 티켓 OPS-0801 (요청: 운영팀장)
"다음 주부터 이 망을 우리 팀이 맡는다. 첨부한 인수 문서의 운영 표준을 오늘 작업 창 안에 모든 장비에 적용하고, 작업 전후 설정과 인수 확인서를 남겨라."
대상 장비는 HQ-R1, HQ-D1, HQ-A1, BS-R1 네 대다. HQ-A1은 관리 주소가 아직 없다. 지금은 공용 vty 암호로 텔넷 관리를 하고 있다.

${OPS_TOPOLOGY}
(HQ-A1의 관리 주소 10.20.99.11/24와 기본 게이트웨이는 아직 설정되지 않았다.)

[인수 문서 — 운영 표준]
1. 백업
   - 작업 전·후 running-config를 NOC-SRV에 올린다. 이름은 <장비>-${T}-pre.cfg, <장비>-${T}-post.cfg.
   - HQ-R1, HQ-D1은 TFTP, HQ-A1과 BS-R1은 FTP(계정 ${FTP_USER.username} / ${FTP_USER.password})로 올린다.
   - 작업 전 백업은 아래 2~5의 표준을 넣기 전에 받는다. HQ-A1은 관리 주소를 넣어야 백업할 수 있으므로 관리 주소만 먼저 넣는다.
2. 시간
   - 기준은 NOC-SRV(${NOC}). 라우터(HQ-R1, BS-R1)는 NOC-SRV, 본사 스위치(HQ-D1, HQ-A1)는 HQ-R1 루프백(10.0.20.1)에서 받는다.
   - 모든 NTP는 MD5 키 1(NuriTime26)로 인증한다. 시간대는 KST(+9).
3. 기록
   - 로그에 밀리초 타임스탬프를 달고, informational 이상을 NOC-SRV로 보낸다.
4. 감시
   - 모든 대상 장비에서 LLDP를 켠다. HQ-R1의 ISP 쪽 포트로는 CDP·LLDP 정보를 내보내지 않는다.
   - SNMP: 커뮤니티 NuriMon26(읽기 전용, ACL 20으로 NOC-SRV만), 다른 커뮤니티 없음, 위치 Nurimarket-HQ(본사)·Nurimarket-Busan(부산), 담당자 noc-team, 트랩을 켜고 NOC-SRV로(v2c).
5. 접속
   - 관리 주소: HQ-R1 10.0.20.1, HQ-D1 10.20.99.1, HQ-A1 10.20.99.11, BS-R1 10.0.30.1
   - SSH 버전 2만(도메인 nurimarket.example, RSA 1024비트 이상), 로컬 계정 netops(권한 15, 암호 NetOps#26, 해시 저장)로 로그인한다.
   - 관리 VLAN 99(10.20.99.0/24)에서 오는 접속만 받는다(이름 있는 표준 ACL MGMT-ONLY). 공용 vty 암호는 지운다.
6. 마감: 네 장비의 설정을 저장하고 작업 후 백업을 올린다.

[과제]
1. 작업표(장비 × 표준 항목)를 만든다.
2. HQ-A1에 관리 주소를 넣고, 네 장비의 작업 전 백업을 받는다.
3. 인수 문서 2~5를 네 장비에 적용한다. 영역 하나를 마칠 때마다 확인한다.
4. 허용·거부 시험: OPS-PC에서 네 장비에 SSH, OPS-PC에서 텔넷, HQ-PC1·BS-PC1에서 SSH.
5. 저장하고 작업 후 백업을 올린다.
6. 인수 확인서(표준 항목마다 확인 명령과 결과)를 쓴다.

[확인]
- show ntp status, show clock, show logging, show lldp neighbors, show cdp neighbors, show snmp community, show snmp, show ip ssh
- OPS-PC: ssh -l netops 10.20.99.11 / HQ-PC1: ssh -l netops 10.20.99.11 (거부)
- NOC-SRV TFTP·FTP·Syslog 탭

[배점]
${(() => {
    const rows = PARTS.map(([k, n]) => `| ${n} | ${checks.filter((c) => c.part === k).reduce((a, c) => a + c.points, 0)} |`);
    return ['| 영역 | 배점 |', '|---|---|', ...rows, `| 합계 | ${checks.reduce((a, c) => a + c.points, 0)} |`].join('\n');
  })()}`,
  build(L) {
    buildOps(L, { save: false });
    L.server('NOC-SRV', { ntp: { keyId: 1, key: 'NuriTime26' } });
    L.cfg('ISP1', 'lldp run');
    L.cfg('HQ-A1', 'interface Vlan99\n no ip address\n exit\nno ip default-gateway');
    for (const d of DEVS) L.cfg(d, 'line vty 0 4\n password nuri123\n login');
    L.cfg('BS-R1', 'snmp-server community public RW');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks,
  solution: {
    steps: [
      { device: 'HQ-A1', config: 'interface Vlan99\n ip address 10.20.99.11 255.255.255.0\n no shutdown\nip default-gateway 10.20.99.1' },
      { device: 'HQ-A1', config: `ip ftp username ${FTP_USER.username}\nip ftp password ${FTP_USER.password}` },
      { device: 'BS-R1', config: `ip ftp username ${FTP_USER.username}\nip ftp password ${FTP_USER.password}` },
      ...DEVS.map((d) => ({ device: d, exec: [`copy running-config ${VIA[d]}:`, NOC, f(d, 'pre')] })),
      { device: 'BS-R1', config: 'no snmp-server community public' },
      ...DEVS.map((d) => ({ device: d, config: STD(d) })),
      { device: 'HQ-R1', config: 'interface GigabitEthernet0/2\n no cdp enable\n no lldp transmit' },
      ...DEVS.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
      ...DEVS.map((d) => ({ device: d, exec: [`copy running-config ${VIA[d]}:`, NOC, f(d, 'post')] })),
    ],
  },
};

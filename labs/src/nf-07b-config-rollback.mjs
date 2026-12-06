// NF 7-2: 실패한 변경 되돌리기 — 작업 전 백업 파일로 startup-config를 교체하고 저장하지 않은 채 재시작
// 시작 상태: 공통 축소망(nf-01a buildOps). 어젯밤 BS-R1의 "라우팅 정리" 변경(부산 LAN의 OSPF network 문을 지우고
// 본사 사용자 대역으로 가는 잘못된 정적 경로를 더함)이 저장까지 되었다. BS-R1 자신은 WAN 주소로 NOC-SRV에 닿는다.
// NOC-SRV에는 작업 전 파일 BS-R1-OPS0702-pre.cfg만 있다.
// 엔진에 archive·configure replace가 없어서(병합만 됨) 되돌리기는 startup-config 교체 + reload로 한다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';
import { runningConfig } from '../../src/ios/runconfig.js';

const PRE = 'BS-R1-OPS0702-pre.cfg';
const FAIL = 'BS-R1-OPS0702-fail.cfg';
const BAD = '^ip route 10\\.20\\.10\\.0 255\\.255\\.255\\.0 10\\.30\\.10\\.254$';
const LAN = '^ network 10\\.30\\.10\\.0 0\\.0\\.0\\.255 area 0$';

export default {
  id: 'nf-07b-config-rollback',
  title: 'NF 7-2 — 실패한 변경 되돌리기',
  track: 'NF 운영',
  level: 2,
  minutes: 30,
  topics: ['되돌리기 계획', '병합과 교체', 'copy tftp: running-config', 'copy tftp: startup-config', 'reload', 'show ip route', 'show ip ospf interface'],
  task: `[상황] 티켓 OPS-0702 (요청: 운영팀)
"어젯밤 BS-R1에 라우팅 정리 변경을 넣은 뒤 부산 사용자가 본사 서버와 본사 사용자 PC에 닿지 못한다. 작업자는 작업 전 파일 ${PRE}만 올려 두었고 변경을 저장까지 했다. 작업 전 상태로 되돌려라."
완료 조건: BS-R1의 running-config와 startup-config가 작업 전 파일과 같은 내용이고, 부산 LAN이 본사와 통신하며, 실패한 설정은 분석용으로 NOC-SRV에 남아 있다.

${OPS_TOPOLOGY}

[과제]
1. 증상을 확인한다: BS-PC1 → NOC-SRV, BS-PC1 → HQ-PC1 ping, HQ-R1 show ip route 10.30.10.0, BS-R1 show ip route.
2. 지금(실패한) running-config를 분석용으로 NOC-SRV에 ${FAIL}로 올린다.
3. 작업 전 파일과 지금 설정을 비교해 변경된 줄을 적는다.
4. 먼저 작업 전 파일을 running-config에 합쳐 보고 무엇이 되돌아오고 무엇이 남는지 본다. 병합은 파일에 있는 줄을 더할 뿐, 파일에 없는 줄을 지우지 않는다.
5. 작업 전 파일로 startup-config를 바꾼 뒤 재시작해 장비 전체를 작업 전 상태로 되돌린다. 재시작할 때 설정을 저장하겠냐고 물으면 저장하지 않는다.
6. 되돌린 뒤 통신과 경로를 다시 확인한다.

[확인]
- BS-R1 show running-config | include ip route, show ip ospf interface brief
- HQ-R1 show ip route 10.30.10.0
- BS-PC1 → ${NOC}, BS-PC1 → 10.20.10.11 ping
- NOC-SRV TFTP 탭의 ${FAIL}`,
  build(L) {
    buildOps(L, { save: false });
    L.server('NOC-SRV', { tftp: { files: [{ name: PRE, content: runningConfig(L.net, L.net.devices.get('BS-R1')) }] } });
    L.cfg('BS-R1', `router ospf 1
      no network 10.30.10.0 0.0.0.255 area 0
      exit
      ip route 10.20.10.0 255.255.255.0 10.30.10.254`);
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    { id: 'fail-bk', title: `실패한 설정을 ${FAIL}로 보관`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: FAIL, match: BAD },
    { id: 'no-bad-route', title: '잘못된 정적 경로 없음', points: 2, type: 'config', device: 'BS-R1', match: BAD, absent: true },
    { id: 'lan-ospf', title: '부산 LAN OSPF network 문 복구', points: 1, type: 'config', device: 'BS-R1', match: LAN },
    { id: 'hq-route', title: 'HQ-R1이 10.30.10.0/24를 OSPF로 배움', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.30.10.0/24', code: 'O' },
    { id: 'reach-noc', title: 'BS-PC1 → NOC-SRV', points: 2, type: 'ping', from: 'BS-PC1', to: NOC },
    { id: 'reach-user', title: 'BS-PC1 → HQ-PC1', points: 2, type: 'ping', from: 'BS-PC1', to: '10.20.10.11' },
    { id: 'startup', title: 'startup-config도 작업 전 내용', points: 2, type: 'show', device: 'BS-R1', command: 'show startup-config', match: `(?<![\\s\\S])(?![\\s\\S]*${BAD})[\\s\\S]*${LAN}` },
    { id: 'saved', title: 'BS-R1 running-config와 startup-config 일치', points: 1, type: 'saved', device: 'BS-R1' },
  ],
  solution: {
    steps: [
      { device: 'BS-R1', exec: ['show ip route', 'show running-config'] },
      { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, FAIL] },
      { device: 'BS-R1', exec: ['copy tftp: running-config', NOC, PRE, ''] },
      { device: 'BS-R1', exec: ['copy tftp: startup-config', NOC, PRE, ''] },
      { device: 'BS-R1', exec: ['reload', 'no', ''] },
    ],
  },
};

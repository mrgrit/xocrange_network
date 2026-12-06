// NF 2-2: 플래시가 모자란 라우터 업그레이드 — 용량 계산, 지울 이미지 보관 후 삭제, 업그레이드
// 시작 상태: 공통 축소망(nf-01a buildOps). HQ-R1 플래시에 동작 중 이미지(15.1) 말고도 옛 15.3 이미지와
// 시험용 npe 이미지가 있어 새 이미지(108,140,024 바이트)가 들어가지 않는다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';
import { ops, imageFile } from '../../src/engine/storage.js';

const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';
const IMG153 = 'c2900-universalk9-mz.SPA.153-3.M8.bin';
const NPE = 'c2900-universalk9_npe-mz.SPA.154-3.M2.bin';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  id: 'nf-02b-flash-space-upgrade',
  title: 'NF 2-2 — 플래시가 모자란 라우터 업그레이드',
  track: 'NF 운영',
  level: 2,
  minutes: 30,
  topics: ['show flash:', '플래시 용량', 'copy flash: tftp:', 'delete', 'copy tftp: flash:', 'boot system', 'reload', 'show version'],
  task: `[상황] 티켓 OPS-0202 (요청: 운영팀)
"HQ-R1을 15.5(3)M4a로 올리려는데 copy tftp: flash:가 'Not enough space on device'로 실패한다."
HQ-R1 플래시에는 지금 동작 중인 이미지 말고도 지난번에 되돌린 업그레이드의 15.3(3)M8 이미지와 기능 시험에 썼던 npe 이미지가 남아 있다. 두 이미지는 더 쓰지 않지만 혹시 모르니 지우기 전에 NOC-SRV에 보관한다. 지금 동작 중인 이미지는 새 이미지를 읽지 못할 때 쓸 예비로 남긴다.
완료 조건: HQ-R1이 15.5(3)M4a로 동작하고, 예비 이미지가 두 번째 부팅 후보로 남아 있으며, 지운 이미지가 NOC-SRV에 있다.

${OPS_TOPOLOGY}

[과제]
1. HQ-R1에서 show flash:로 파일별 크기와 남은 용량을 확인한다. 새 이미지 ${NEW}의 크기는 108,140,024 바이트다. 무엇을 지워야 들어가는지 계산해 기록한다.
2. 지울 두 이미지(${IMG153}, ${NPE})를 같은 이름으로 NOC-SRV에 TFTP로 올린다.
3. 두 이미지를 플래시에서 지운다. 동작 중 이미지(${OLD})는 지우지 않는다.
4. 새 이미지를 NOC-SRV에서 플래시로 내려받는다.
5. 새 이미지를 먼저, 동작 중 이미지를 다음으로 부팅하도록 boot system을 두 줄 넣고 저장한 뒤 재시작한다.

[확인]
- show flash:의 "bytes available"를 작업 전·삭제 후·내려받은 후 세 번 본다.
- 재시작 후 show version에서 Version 15.5(3)M4a와 System image file을 본다.
- NOC-SRV 창의 TFTP 탭에서 보관한 두 이미지를 본다.`,
  build(L) {
    buildOps(L);
    const o = ops(L.net.devices.get('HQ-R1'));
    o.flash.push(imageFile(IMG153, 97794040), imageFile(NPE, 41234568));
  },
  checks: [
    { id: 'bk-153', title: `15.3 이미지를 NOC-SRV에 보관`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: IMG153 },
    { id: 'bk-npe', title: `npe 이미지를 NOC-SRV에 보관`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: NPE },
    { id: 'del-153', title: '플래시에서 15.3 이미지 삭제', points: 1, type: 'flashFile', device: 'HQ-R1', file: IMG153, absent: true },
    { id: 'del-npe', title: '플래시에서 npe 이미지 삭제', points: 1, type: 'flashFile', device: 'HQ-R1', file: NPE, absent: true },
    { id: 'keep-old', title: '예비 이미지(15.1) 유지', points: 1, type: 'flashFile', device: 'HQ-R1', file: OLD },
    { id: 'img-new', title: '새 이미지 플래시에 있음', points: 2, type: 'flashFile', device: 'HQ-R1', file: NEW },
    { id: 'boot', title: 'boot system 순서(새 이미지, 예비 이미지)', points: 2, type: 'config', device: 'HQ-R1', match: `^boot system flash:${esc(NEW)}\\nboot system flash:${esc(OLD)}$` },
    { id: 'version', title: '재시작 후 15.5(3)M4a로 동작', points: 3, type: 'show', device: 'HQ-R1', command: 'show version', match: `Version 15\\.5\\(3\\)M4a[\\s\\S]*System image file is "flash:${esc(NEW)}"` },
    { id: 'saved', title: 'HQ-R1 설정 저장', points: 1, type: 'saved', device: 'HQ-R1' },
    { id: 'route', title: '재시작 뒤 본사–부산 경로 유지(HQ-PC1 → BS-PC1)', points: 1, type: 'ping', from: 'HQ-PC1', to: '10.30.10.11' },
  ],
  solution: {
    steps: [
      { device: 'HQ-R1', exec: ['show flash:'] },
      { device: 'HQ-R1', exec: ['copy flash: tftp:', IMG153, NOC, IMG153] },
      { device: 'HQ-R1', exec: ['copy flash: tftp:', NPE, NOC, NPE] },
      { device: 'HQ-R1', exec: [`delete flash:${IMG153}`, '', ''] },
      { device: 'HQ-R1', exec: [`delete flash:${NPE}`, '', ''] },
      { device: 'HQ-R1', exec: ['copy tftp: flash:', NOC, NEW, ''] },
      { device: 'HQ-R1', config: `boot system flash:${NEW}\nboot system flash:${OLD}` },
      { device: 'HQ-R1', exec: ['copy running-config startup-config', ''] },
      { device: 'HQ-R1', exec: ['reload', ''] },
    ],
  },
};

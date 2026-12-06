// NF 3-3: 플래시가 지워진 라우터 살리기 — ROM 모니터 tftpdnld로 이미지 내려받기
// 시작 상태: 공통 축소망(nf-01a buildOps). BS-R1은 erase flash: 뒤 재시작되어 rommon에서 멈춰 있다.
// startup-config(NVRAM)는 남아 있다. ROM 모니터는 첫 이더넷 포트(Gi0/0, 본사 쪽 WAN)로 내려받는다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';

const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  id: 'nf-03c-rommon-image-restore',
  title: 'NF 3-3 — 플래시가 지워진 라우터 살리기 (ROM 모니터 tftpdnld)',
  track: 'NF 운영',
  level: 3,
  minutes: 25,
  topics: ['rommon', 'dir flash:', 'tftpdnld', 'IP_ADDRESS', 'TFTP_SERVER', 'TFTP_FILE', 'reset', 'boot system', 'show version'],
  task: `[상황] 티켓 OPS-0303 (요청: 야간 작업자)
"BS-R1 업그레이드 중에 실수로 erase flash:를 했고, 재시작하자 BS-R1이 rommon에서 멈췄다. 부산 물류센터가 본사와 끊겼다."
NOC-SRV의 TFTP에는 ${NEW}가 있다. BS-R1의 startup-config는 NVRAM에 그대로 있다.
완료 조건: BS-R1이 15.5(3)M4a로 부팅해 부산 LAN이 본사와 다시 통신하고, 다음 재시작에도 이 이미지로 부팅하도록 설정이 저장되어 있다.

${OPS_TOPOLOGY}

[과제]
1. BS-R1 콘솔(rommon 프롬프트)에서 dir flash:로 플래시가 비어 있는지 확인한다.
2. ROM 모니터 변수로 내려받기 조건을 정한다. ROM 모니터는 첫 이더넷 포트 Gi0/0(본사 HQ-R1 쪽)으로 통신하므로 그 포트의 주소·마스크와 HQ-R1 쪽 주소를 게이트웨이로 쓴다. 서버는 NOC-SRV, 파일은 ${NEW}다. set으로 변수를 확인한다.
3. tftpdnld로 이미지를 내려받고 reset으로 재시작한다.
4. IOS가 올라오면 boot system으로 이 이미지를 지정하고 저장한다. 다른 설정은 startup-config에서 그대로 올라왔는지 확인한다.

[확인]
- 재시작 후 show version의 Version과 System image file, show flash:
- BS-PC1 → ${NOC} ping, HQ-R1 show ip ospf neighbor에 BS-R1(10.0.30.1)
- show startup-config에 boot system 줄이 있는지 본다.`,
  build(L) {
    buildOps(L);
    L.exec('BS-R1', ['erase flash:', '', 'reload', '']);
  },
  checks: [
    { id: 'flash', title: 'BS-R1 플래시에 새 이미지', points: 2, type: 'flashFile', device: 'BS-R1', file: NEW },
    { id: 'version', title: 'BS-R1이 15.5(3)M4a로 동작', points: 3, type: 'show', device: 'BS-R1', command: 'show version', match: `Version 15\\.5\\(3\\)M4a[\\s\\S]*System image file is "flash:${esc(NEW)}"` },
    { id: 'ping', title: 'BS-PC1 → NOC-SRV', points: 2, type: 'ping', from: 'BS-PC1', to: NOC },
    { id: 'ospf', title: 'HQ-R1–BS-R1 OSPF 이웃 복구', points: 1, type: 'ospfNeighbors', device: 'BS-R1', count: 1 },
    { id: 'boot', title: 'boot system flash:<새 이미지>', points: 1, type: 'config', device: 'BS-R1', match: `^boot system flash:${esc(NEW)}$` },
    { id: 'saved-boot', title: 'startup-config에 boot system 저장', points: 1, type: 'show', device: 'BS-R1', command: 'show startup-config', match: `^boot system flash:${esc(NEW)}$` },
    { id: 'saved', title: 'BS-R1 running-config와 startup-config 일치', points: 1, type: 'saved', device: 'BS-R1' },
  ],
  solution: {
    steps: [
      { device: 'BS-R1', input: ['dir flash:', 'IP_ADDRESS=10.255.0.6', 'IP_SUBNET_MASK=255.255.255.252', 'DEFAULT_GATEWAY=10.255.0.5', `TFTP_SERVER=${NOC}`, `TFTP_FILE=${NEW}`, 'set', 'tftpdnld', 'y', 'reset'] },
      { device: 'BS-R1', config: `boot system flash:${NEW}` },
      { device: 'BS-R1', exec: ['copy running-config startup-config', ''] },
    ],
  },
};

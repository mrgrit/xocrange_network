// NF 1-2: 저장하지 않은 변경이 사라진 아침 — 전날 백업과 비교해 병합으로 복구
// 시작 상태: 공통 축소망(nf-01a buildOps) + 부산 창고 LAN(BS-SW2, WH-PC1). 전날 BS-R1에 창고 LAN 설정을 넣고
// 백업(BS-R1-20261205.cfg)만 올린 채 저장하지 않았고, 정전으로 재시작되어 그 설정을 잃었다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';
import { runningConfig } from '../../src/ios/runconfig.js';

const BK = 'BS-R1-20261205.cfg';

export default {
  id: 'nf-01b-unsaved-reload',
  title: 'NF 1-2 — 저장하지 않은 변경이 사라진 아침',
  track: 'NF 운영',
  level: 2,
  minutes: 25,
  topics: ['running-config', 'startup-config', 'copy tftp: running-config', '병합', 'no shutdown', 'copy running-config startup-config', 'show version'],
  task: `[상황] 티켓 OPS-0102 (요청: 부산 물류센터 현장)
"어젯밤 정전 뒤 BS-R1이 다시 켜졌는데 창고 LAN(10.30.20.0/24) 사용자가 본사에 접속하지 못한다."
어제 작업자가 BS-R1에 창고 LAN 설정을 넣고 NOC-SRV에 ${BK}로 백업만 올렸다. 설정을 저장했는지는 확인되지 않았다.
완료 조건: 창고 PC WH-PC1이 본사 NOC-SRV에 닿고, 다음 재시작에도 같은 설정으로 올라온다.

${OPS_TOPOLOGY}
| BS-R1 | Gi0/2 | 10.30.20.1/24 (창고 LAN, BS-SW2 Gi0/1 쪽) |
| WH-PC1 | | 10.30.20.11/24, GW 10.30.20.1 (BS-SW2 Fa0/1) |

[과제]
1. BS-R1에서 show version으로 마지막 재시작 이유를 보고, 지금 running-config와 startup-config를 확인한다.
2. NOC-SRV의 ${BK} 내용과 running-config를 비교해 빠진 줄을 찾아 기록한다.
3. 백업 파일을 BS-R1의 running-config에 합쳐 빠진 설정을 되살린다. 합친 뒤에도 동작하지 않는 부분이 있으면 원인을 찾아 고친다.
4. WH-PC1에서 NOC-SRV까지 통신을 확인하고 설정을 저장한다.

[확인]
- BS-R1 show ip interface brief, show ip ospf interface brief, HQ-R1 show ip route 10.30.20.0
- WH-PC1 → ${NOC} ping
- BS-R1 show startup-config에 창고 LAN 설정이 있는지 본다.`,
  build(L) {
    buildOps(L);
    L.dev('switch', 'BS-SW2', 1060, 460);
    L.dev('pc', 'WH-PC1', 1060, 620);
    L.link('BS-R1', 'Gi0/2', 'BS-SW2', 'Gi0/1');
    L.link('WH-PC1', 'Fa0', 'BS-SW2', 'Fa0/1');
    L.cfg('BS-SW2', 'hostname BS-SW2');
    L.exec('BS-SW2', ['copy running-config startup-config', '']);
    L.host('WH-PC1', { ip: '10.30.20.11/24', gw: '10.30.20.1', dns: NOC });
    // yesterday: the change, a backup of it, no save ... then the power cut
    L.cfg('BS-R1', `interface GigabitEthernet0/2
      description WAREHOUSE-LAN
      ip address 10.30.20.1 255.255.255.0
      no shutdown
      router ospf 1
      network 10.30.20.0 0.0.0.255 area 0`);
    // (the network is not converged inside build, so the backup file is written straight into the server)
    L.server('NOC-SRV', { tftp: { files: [{ name: BK, content: runningConfig(L.net, L.net.devices.get('BS-R1')) }] } });
    L.exec('BS-R1', ['reload', 'no', '']);
  },
  checks: [
    { id: 'wh-ping', title: 'WH-PC1 → NOC-SRV', points: 3, type: 'ping', from: 'WH-PC1', to: NOC },
    { id: 'gi2', title: 'BS-R1 Gi0/2 주소와 up', points: 2, type: 'show', device: 'BS-R1', command: 'show ip interface brief', match: '^GigabitEthernet0/2\\s+10\\.30\\.20\\.1\\s+YES \\S+\\s+up\\s+up' },
    { id: 'desc', title: 'BS-R1 Gi0/2 설명(백업 내용)', points: 1, type: 'config', device: 'BS-R1', match: '^interface GigabitEthernet0/2\\n description WAREHOUSE-LAN$' },
    { id: 'hq-route', title: 'HQ-R1이 10.30.20.0/24를 OSPF로 배움', points: 2, type: 'route', device: 'HQ-R1', prefix: '10.30.20.0/24', code: 'O' },
    { id: 'bs-keep', title: '부산 사무 LAN 유지(BS-PC1 → NOC-SRV)', points: 1, type: 'ping', from: 'BS-PC1', to: NOC },
    { id: 'startup', title: 'startup-config에 창고 LAN 설정', points: 2, type: 'show', device: 'BS-R1', command: 'show startup-config', match: '^interface GigabitEthernet0/2\\n description WAREHOUSE-LAN\\n ip address 10\\.30\\.20\\.1 255\\.255\\.255\\.0[\\s\\S]*^ network 10\\.30\\.20\\.0 0\\.0\\.0\\.255 area 0$' },
    { id: 'saved', title: 'BS-R1 running-config와 startup-config 일치', points: 2, type: 'saved', device: 'BS-R1' },
  ],
  solution: {
    steps: [
      { device: 'BS-R1', exec: ['show version', 'show running-config', 'show startup-config'] },
      { device: 'BS-R1', exec: ['copy tftp: running-config', NOC, BK, ''] },
      { device: 'BS-R1', config: 'interface GigabitEthernet0/2\n no shutdown' },
      { device: 'BS-R1', exec: ['copy running-config startup-config', ''] },
    ],
  },
};

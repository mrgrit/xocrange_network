// NF 3-2: 접근 스위치 암호 복구 — Mode 단추(Break), flash_init, config.text 이름 바꾸기
// 시작 상태: 공통 축소망(nf-01a buildOps) + 본사 3층 접근 스위치 HQ-A2(HQ-D1 Fa0/3, 트렁크).
// HQ-A2의 enable secret과 콘솔 암호는 아무도 모른다. VLAN·포트·관리 주소는 저장되어 있다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';
import { makeSecret } from '../../src/ios/secrets.js';

const OLD_HASH = makeSecret('A2#Lost-2020');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  id: 'nf-03b-switch-password-recovery',
  title: 'NF 3-2 — 접근 스위치 암호 복구',
  track: 'NF 운영',
  level: 2,
  minutes: 25,
  topics: ['스위치 암호 복구', 'Mode 단추', 'boot loader', 'flash_init', 'config.text', 'copy flash:config.text system:running-config', 'enable secret', 'write memory'],
  task: `[상황] 티켓 OPS-0302 (요청: 본사 3층)
"HQ-A2의 enable 암호가 맞지 않는다. VLAN과 포트 설정은 그대로 두고 암호만 바꿔라."
HQ-A2는 정상 동작 중이고 설정은 저장되어 있다. 콘솔 암호도 아는 사람이 없다. 스위치는 라우터와 달리 설정 레지스터가 아니라 부트 로더에서 설정 파일(flash:config.text)의 이름을 바꿔 암호를 건너뛴다. VLAN 정보는 flash:vlan.dat에 따로 있다.
완료 조건: 새 콘솔 암호와 enable secret으로 관리자 모드에 들어가고, VLAN·포트·관리 주소는 그대로이며, 새 암호가 저장되어 있다.

${OPS_TOPOLOGY}
| HQ-A2 | Vlan99 | 10.20.99.12/24, 기본 게이트웨이 10.20.99.1 (HQ-D1 Fa0/3 ↔ HQ-A2 Gi0/1) |
| HQ-PC2 | | 10.20.10.12/24, GW 10.20.10.1 (HQ-A2 Fa0/5, VLAN 10) |

[새 암호]
- 콘솔(line con 0): A2-Con26, login 유지
- enable secret: A2-Recover26

[과제]
1. HQ-A2의 전원을 껐다 켜고 부팅 중에 Break를 보내 부트 로더(switch: 프롬프트)로 들어간다. 실제 장비에서는 전면 Mode 단추를 누르고 있는 동작이다. CLI 창 위쪽의 「전원 껐다 켜기」와 「Break」를 쓴다.
2. 플래시 파일 시스템을 초기화하고 파일 목록을 본 뒤, 설정 파일 config.text의 이름을 다른 이름으로 바꾸고 부팅한다.
3. 초기 설정 대화를 건너뛰고 특권 모드로 들어간다. 설정 파일 이름을 config.text로 되돌린 다음 그 내용을 running-config로 복사한다.
4. 새 콘솔 암호와 enable secret을 넣고 저장한다.
5. VLAN, 포트, 관리 주소가 그대로인지 확인한다.

[확인]
- 부트 로더에서 dir flash: 로 config.text와 vlan.dat을 본다.
- show vlan brief에서 VLAN 10의 포트, OPS-PC → 10.20.99.12 ping, HQ-PC2 → NOC-SRV ping.
- 콘솔에서 로그아웃한 뒤 A2-Con26으로 로그인하고 enable에 A2-Recover26을 넣어 본다.`,
  build(L) {
    buildOps(L, { save: false });
    L.dev('switch', 'HQ-A2', 620, 440);
    L.dev('pc', 'HQ-PC2', 680, 600);
    L.link('HQ-D1', 'Fa0/3', 'HQ-A2', 'Gi0/1');
    L.link('HQ-PC2', 'Fa0', 'HQ-A2', 'Fa0/5');
    L.cfg('HQ-D1', 'interface FastEthernet0/3\n switchport trunk encapsulation dot1q\n switchport mode trunk');
    L.cfg('HQ-A2', `hostname HQ-A2
      enable secret A2#Lost-2020
      vlan 10
      name SALES
      vlan 99
      name MGMT
      interface GigabitEthernet0/1
      switchport mode trunk
      interface range FastEthernet0/1 - 10
      switchport mode access
      switchport access vlan 10
      interface Vlan99
      ip address 10.20.99.12 255.255.255.0
      no shutdown
      ip default-gateway 10.20.99.1
      line con 0
      password Con#Lost-2020
      login`);
    L.host('HQ-PC2', { ip: '10.20.10.12/24', gw: '10.20.10.1', dns: NOC });
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'HQ-A2', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    { id: 'login', title: '새 콘솔 암호(A2-Con26)와 enable secret(A2-Recover26)', points: 3, type: 'cli', device: 'HQ-A2', commands: ['A2-Con26', 'enable', 'A2-Recover26', 'show privilege'], match: 'User Access Verification[\\s\\S]*Current privilege level is 15' },
    { id: 'vlan', title: 'VLAN 10 SALES와 사용자 포트 유지', points: 2, type: 'vlan', device: 'HQ-A2', vlan: 10, name: 'SALES', ports: ['Fa0/1', 'Fa0/5', 'Fa0/10'] },
    { id: 'mgmt', title: 'OPS-PC → HQ-A2 관리 주소', points: 2, type: 'ping', from: 'OPS-PC', to: '10.20.99.12' },
    { id: 'user', title: 'HQ-PC2 → NOC-SRV', points: 1, type: 'ping', from: 'HQ-PC2', to: NOC },
    { id: 'saved-secret', title: '새 enable secret 저장(옛 해시 없음)', points: 2, type: 'show', device: 'HQ-A2', command: 'show startup-config', match: esc(OLD_HASH), absent: true },
    { id: 'saved', title: 'HQ-A2 running-config와 startup-config 일치', points: 1, type: 'saved', device: 'HQ-A2' },
  ],
  solution: {
    steps: [
      { device: 'HQ-A2', action: 'power-cycle' },
      { device: 'HQ-A2', action: 'break' },
      { device: 'HQ-A2', input: ['flash_init', 'dir flash:', 'rename flash:config.text flash:config.old', 'boot'] },
      { device: 'HQ-A2', input: ['no', '', 'enable', 'rename flash:config.old flash:config.text', '', 'copy flash:config.text system:running-config', '',
        'configure terminal', 'enable secret A2-Recover26', 'line con 0', 'password A2-Con26', 'login', 'end', 'write memory'] },
    ],
  },
};

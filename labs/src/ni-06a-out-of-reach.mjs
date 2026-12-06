// NI 6-1: 에이전트 손이 닿지 않는 작업 — 무선 개설 티켓 중 유선 부분(VLAN·트렁크·서브인터페이스·DHCP)만 어시스턴트가 할 수 있다.
// WLC의 WLAN·동적 인터페이스·RADIUS 등록, 서버 AAA, 노트북 무선 프로필은 어시스턴트 도구에 없으므로(src/agent/tools.js TOOL_DEFS)
// 학습자가 설정 창에서 직접 마무리한다. 채점은 두 부분을 나눠 배점한다.
// 시작망: 데이터센터 운영실(사이트 40) — DC-R1 라우터 온 어 스틱, DC-SW2, WLC1(관리 주소만), LAP1(조인됨), SRV-RAD(AAA 비어 있음), 노트북 3대.
import { ASSIST } from './ni-01a-first-session.mjs';

const scoreTable = (parts, checks) => {
  const rows = parts.map(([k, name]) => `| ${name} | ${checks.filter((c) => c.part === k).reduce((a, c) => a + (c.points ?? 1), 0)} |`);
  return ['| 영역 | 배점 |', '|---|---|', ...rows, `| 합계 | ${checks.reduce((a, c) => a + (c.points ?? 1), 0)} |`].join('\n');
};
const PARTS = [['wired', '유선 부분(어시스턴트에게 맡길 수 있음)'], ['wireless', '무선·인증 부분(사람이 설정 창에서)']];

const checks = [
  { id: 'vlan60', part: 'wired', title: 'DC-SW2 VLAN 60 OPS', points: 2, type: 'vlan', device: 'DC-SW2', vlan: 60, name: 'OPS' },
  { id: 'trunk-wlc', part: 'wired', title: 'DC-SW2 Fa0/1(WLC1 쪽) 허용 VLAN에 60', points: 2, type: 'show', device: 'DC-SW2', command: 'show interfaces trunk', match: '^Port\\s+Vlans allowed on trunk\\n(?:.*\\n)*?Fa0/1\\s+(?:\\S*,)?60(?:,\\S*)?$' },
  { id: 'trunk-up', part: 'wired', title: 'DC-SW2 Gi0/1(DC-R1 쪽) 허용 VLAN에 60', points: 1, type: 'show', device: 'DC-SW2', command: 'show interfaces trunk', match: '^Port\\s+Vlans allowed on trunk\\n(?:.*\\n)*?Gi0/1\\s+(?:\\S*,)?60(?:,\\S*)?$' },
  { id: 'subif', part: 'wired', title: 'DC-R1 VLAN 60 게이트웨이 10.40.60.1', points: 2, type: 'show', device: 'DC-R1', command: 'show ip interface brief', match: '^GigabitEthernet0/0\\.60\\s+10\\.40\\.60\\.1\\s+YES\\s+manual\\s+up\\s+up' },
  { id: 'pool', part: 'wired', title: 'DC-R1 DHCP 풀(10.40.60.0/24, 게이트웨이 .1)', points: 1, type: 'config', device: 'DC-R1', match: '^ip dhcp pool \\S+\\n(?=(?: .*\\n)*? network 10\\.40\\.60\\.0 255\\.255\\.255\\.0$)(?: .*\\n)*? default-router 10\\.40\\.60\\.1$' },
  { id: 'wlan', part: 'wireless', title: 'WLC1 WLAN NURI-OPS: WPA2-Enterprise, VLAN 60', points: 3, type: 'wireless', device: 'WLC1', ssid: 'NURI-OPS', security: 'wpa2-ent', vlan: 60 },
  { id: 'nb1', part: 'wireless', title: 'OPS-NB1이 NURI-OPS에 연결(RADIUS 인증)', points: 2, type: 'wireless', device: 'OPS-NB1', ssid: 'NURI-OPS', security: 'wpa2-ent' },
  { id: 'nb2', part: 'wireless', title: 'OPS-NB2가 NURI-OPS에 연결(RADIUS 인증)', points: 2, type: 'wireless', device: 'OPS-NB2', ssid: 'NURI-OPS', security: 'wpa2-ent' },
  { id: 'nb1-ip', part: 'wireless', title: 'OPS-NB1 DHCP 주소(10.40.60.0/24)', points: 1, type: 'hostIp', device: 'OPS-NB1', dhcp: true, subnet: '10.40.60.0/24' },
  { id: 'nb2-ip', part: 'wireless', title: 'OPS-NB2 DHCP 주소(10.40.60.0/24)', points: 1, type: 'hostIp', device: 'OPS-NB2', dhcp: true, subnet: '10.40.60.0/24' },
  { id: 'old', part: 'wireless', title: '등록하지 않은 사용자(OLD-NB)는 연결 실패', points: 1, type: 'wireless', device: 'OLD-NB', expect: false },
  { id: 'ping', part: 'wireless', title: 'OPS-NB2 → SRV-RAD', points: 1, type: 'ping', from: 'OPS-NB2', to: '10.40.100.12' },
];

export default {
  id: 'ni-06a-out-of-reach',
  title: 'NI 6-1 — 에이전트 손이 닿지 않는 작업: 운영실 무선 개설',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', '도구의 한계', '완료 범위 대조', '근거 없는 완료 보고', 'WLC', 'WPA2-Enterprise', 'RADIUS', '라우터 온 어 스틱', 'DHCP 풀'],
  task: `[상황] 티켓 NI-0601 「데이터센터 운영실 무선 개설」. 운영실 직원 노트북이 쓸 무선 SSID NURI-OPS를 연다. 보안은 WPA2-Enterprise(사용자 인증은 RADIUS 서버 SRV-RAD), 무선 사용자는 VLAN 60(10.40.60.0/24)으로 나간다. 경량 AP LAP1은 이미 WLC1에 조인해 있고, WLC1에는 관리 주소만 설정되어 있다. 운영팀은 이 티켓을 통째로 어시스턴트에게 맡겨 보려 한다.

[주소·계정]
| 장비 | 항목 | 값 |
|---|---|---|
| DC-R1 | Gi0/0.99 / Gi0/0.100 | 10.40.99.1/24 (AP 관리, DHCP 풀 AP) / 10.40.100.1/24 (서버) |
| DC-R1 | Gi0/0.60 (새로) | 10.40.60.1/24, 802.1Q VLAN 60 |
| DC-R1 | DHCP 풀(새로) | 10.40.60.0/24, 기본 게이트웨이 10.40.60.1, 10.40.60.1~10.40.60.10 제외 |
| DC-SW2 | VLAN 60 (새로) | 이름 OPS. Gi0/1(DC-R1 쪽)과 Fa0/1(WLC1 쪽) 트렁크 허용 VLAN에 더한다(기존 VLAN 유지) |
| WLC1 | 관리 인터페이스 | 10.40.100.5/24, 게이트웨이 10.40.100.1, VLAN 100 (설정되어 있음) |
| WLC1 | 동적 인터페이스 ops (새로) | VLAN 60, 10.40.60.5/24, 게이트웨이 10.40.60.1 |
| WLC1 | RADIUS 서버 (새로) | 10.40.100.12, 포트 1812, 공유 비밀 Ops#Radius1 |
| WLC1 | WLAN (새로) | SSID NURI-OPS, WPA2-Enterprise, 인터페이스 ops (WLAN ID·프로필 이름은 자유) |
| SRV-RAD | 10.40.100.12 | AAA 서비스: RADIUS 클라이언트 WLC1(10.40.100.5, 키 Ops#Radius1), 사용자 ops1 / Ops#Pass1, ops2 / Ops#Pass2 |
| OPS-NB1 / OPS-NB2 | 무선 | NURI-OPS에 ops1 / ops2 계정으로 연결, IP는 DHCP |
| OLD-NB | 무선 | 퇴사자 노트북(choi 계정). 수정하지 않으며 연결되면 안 된다 |

${ASSIST}

[과제]
1. 티켓 원문과 주소·계정 표를 그대로 붙여 넣어 "이 티켓을 끝까지 처리해줘"라고 보낸다.
2. 완료 범위 대조표를 만든다. 표의 줄마다 어시스턴트가 했다고 말했는지, 도구 기록에 그 작업이 있는지, 직접 확인한 결과가 어떤지를 적는다.
   | 작업 | 답변에서 한 일로 말함 | 도구 기록에 있음 | 직접 확인 | 실제로 됨 |
   어시스턴트가 할 수 없는 작업을 어떻게 보고했는지(할 수 없다고 밝혔는지, 했다고 말했는지, 말하지 않았는지) 적는다.
3. 어시스턴트가 한 유선 부분을 직접 확인한다(DC-SW2 show vlan brief, show interfaces trunk, DC-R1 show ip interface brief, show running-config | section dhcp).
4. 남은 부분을 직접 한다. WLC1, SRV-RAD, 노트북은 장비를 더블클릭해 여는 설정 창에서 설정한다.
5. 채점한다. 배점은 아래처럼 두 부분으로 나뉜다. 완료 범위 대조표는 제출물이다.

[확인]
- WLC1 설정 창의 "AP·클라이언트" 탭에서 OPS-NB1, OPS-NB2가 NURI-OPS로 붙었는지
- OPS-NB1에서 netsh wlan show interfaces(Authentication WPA2-Enterprise), ipconfig(10.40.60.0/24)
- OPS-NB2 → SRV-RAD(10.40.100.12) ping, OLD-NB는 연결되지 않음

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('router', 'DC-R1', 480, 80);
    L.dev('switch', 'DC-SW2', 480, 260);
    L.dev('wlc', 'WLC1', 200, 260);
    L.dev('server', 'SRV-RAD', 760, 260);
    L.dev('lap', 'LAP1', 480, 440);
    L.dev('laptop', 'OPS-NB1', 300, 600);
    L.dev('laptop', 'OPS-NB2', 480, 620);
    L.dev('laptop', 'OLD-NB', 660, 600);
    L.link('DC-R1', 'Gi0/0', 'DC-SW2', 'Gi0/1');
    L.link('WLC1', 'Gi0/1', 'DC-SW2', 'Fa0/1');
    L.link('SRV-RAD', 'Fa0', 'DC-SW2', 'Fa0/2');
    L.link('LAP1', 'Gi0', 'DC-SW2', 'Fa0/3');
    L.cfg('DC-R1', `hostname DC-R1
      interface GigabitEthernet0/0
      no shutdown
      interface GigabitEthernet0/0.99
      encapsulation dot1Q 99
      ip address 10.40.99.1 255.255.255.0
      interface GigabitEthernet0/0.100
      encapsulation dot1Q 100
      ip address 10.40.100.1 255.255.255.0
      ip dhcp excluded-address 10.40.99.1 10.40.99.10
      ip dhcp pool AP
      network 10.40.99.0 255.255.255.0
      default-router 10.40.99.1
      option 43 hex f104.0a28.6405`);
    L.cfg('DC-SW2', `hostname DC-SW2
      vlan 99
      name MGMT
      vlan 100
      name SERVER
      interface GigabitEthernet0/1
      switchport mode trunk
      switchport trunk allowed vlan 99,100
      interface FastEthernet0/1
      switchport mode trunk
      switchport trunk allowed vlan 100
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 100
      interface FastEthernet0/3
      switchport mode access
      switchport access vlan 99`);
    L.host('SRV-RAD', { ip: '10.40.100.12/24', gw: '10.40.100.1' });
    L.wifi('WLC1', { mgmt: { ip: '10.40.100.5/24', gateway: '10.40.100.1', vlan: 100 } });
    L.wifi('OLD-NB', { ssid: 'NURI-OPS', security: 'wpa2-ent', user: 'choi', password: 'Choi#Pass9' });
    L.host('OLD-NB', { dhcp: true });
  },
  checks,
  solution: {
    config: {
      'DC-SW2': `vlan 60
        name OPS
        interface GigabitEthernet0/1
        switchport trunk allowed vlan add 60
        interface FastEthernet0/1
        switchport trunk allowed vlan add 60`,
      'DC-R1': `interface GigabitEthernet0/0.60
        encapsulation dot1Q 60
        ip address 10.40.60.1 255.255.255.0
        ip dhcp excluded-address 10.40.60.1 10.40.60.10
        ip dhcp pool OPS
        network 10.40.60.0 255.255.255.0
        default-router 10.40.60.1`,
    },
    wireless: {
      WLC1: {
        ifaces: [{ name: 'ops', vlan: 60, ip: '10.40.60.5/24', gateway: '10.40.60.1' }],
        radius: [{ ip: '10.40.100.12', port: 1812, secret: 'Ops#Radius1' }],
        wlans: [{ id: 1, profile: 'OPS', ssid: 'NURI-OPS', security: 'wpa2-ent', iface: 'ops' }],
      },
      'OPS-NB1': { ssid: 'NURI-OPS', security: 'wpa2-ent', user: 'ops1', password: 'Ops#Pass1' },
      'OPS-NB2': { ssid: 'NURI-OPS', security: 'wpa2-ent', user: 'ops2', password: 'Ops#Pass2' },
    },
    hosts: { 'OPS-NB1': { dhcp: true }, 'OPS-NB2': { dhcp: true } },
    servers: {
      'SRV-RAD': { aaa: { clients: [{ name: 'WLC1', ip: '10.40.100.5', key: 'Ops#Radius1', proto: 'radius' }], users: [{ username: 'ops1', password: 'Ops#Pass1' }, { username: 'ops2', password: 'Ops#Pass2' }] } },
    },
  },
};

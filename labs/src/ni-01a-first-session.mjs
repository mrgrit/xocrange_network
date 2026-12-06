// NI 1-1: 첫 세션 — 로컬 모델에 어시스턴트를 연결하고, 토폴로지 설명을 show로 대조한 뒤 작은 변경(인터페이스 설명)을 맡긴다
// 이 파일은 NI 팩 공통 시작망(누리마켓 n3 축소판)과 지문 조각도 내보낸다(ni-01b … ni-06b가 가져다 씀).
//   buildN3(L, opts)  본사 분배 2 + 접근 2, 데이터센터 라우터·서버 3, 부산 지사 라우터·PC 3 (장비 18대)
//   ASSIST            어시스턴트 연결 안내(유료 키 없이 로컬 모델 또는 강사 프록시)
//   N3_TEXT           시작망 주소표

export const HQ_VLANS = [[10, 'SALES'], [20, 'DEV'], [30, 'ADMIN'], [40, 'GUEST'], [99, 'MGMT']];

// 데이터센터 서버 대역(10.40.100.0/24)으로 들어가는 트래픽 정책. DC-R1 Gi0/2 out.
// 순번은 dcIn()이 10, 20, …으로 붙인다. 저장·불러오기를 하면 이름 ACL의 순번이 10 간격으로 다시 매겨지므로
// 처음부터 10 간격으로 두어 학습자가 보는 순번과 지문·정답의 순번이 같게 한다.
//   10 손님 차단, 20 웹, 30 DNS, 40 DHCP 릴레이, 50·60·70 업무 서버, 80 ping, 90 정산 서버 차단
export const DC_IN_LINES = [
  'deny ip 10.20.40.0 0.0.0.255 any',
  'permit tcp 10.0.0.0 0.255.255.255 host 10.40.100.10 eq www',
  'permit udp 10.0.0.0 0.255.255.255 host 10.40.100.10 eq domain',
  'permit udp 10.20.0.0 0.0.255.255 host 10.40.100.10 eq bootps',
  'permit tcp 10.20.10.0 0.0.0.255 host 10.40.100.20 eq www',
  'permit tcp 10.20.20.0 0.0.0.255 host 10.40.100.20 eq www',
  'permit tcp 10.30.10.0 0.0.0.255 host 10.40.100.20 eq www',
  'permit icmp 10.0.0.0 0.255.255.255 10.40.100.0 0.0.0.255',
  'deny ip any host 10.40.100.30',
];
export const dcIn = (lines = DC_IN_LINES) => `ip access-list extended DC-IN\n${lines.map((l, k) => `${(k + 1) * 10} ${l}`).join('\n')}`;

export const ASSIST = `[어시스턴트 연결] 유료 API 키 없이 한다.
- 화면의 AI 어시스턴트 패널에서 "연결 설정"을 연다. 둘 중 하나를 쓴다.
  (가) 내 PC의 로컬 모델: 제공자 "Ollama (로컬, 무료)", Base URL http://localhost:11434/v1. "연결" 단추로 모델 목록을 받아 고른다(과정 기준 모델은 강사가 알려 준다). API 키 칸은 비운다.
  (나) 강사 서버: 강사가 띄운 프록시(tools/agent-proxy.js) 주소를 "프록시" 칸에 넣고 API 키 칸은 비운다.
- 상태 줄에 "연결됨"이 보이면 준비가 끝난 것이다. 랩을 다시 불러오면 어시스턴트의 "초기화"도 누른다.
- 어시스턴트는 이 지문과 채점 항목을 읽지 못한다. 필요한 값은 요청문에 직접 적는다.
- 대화창의 "도구 실행: …" 항목을 펼치면 어시스턴트가 실제로 친 명령과 받은 출력이 보인다. 답변 문장보다 이 기록과 직접 친 show 출력을 믿는다.
- "채점" 단추는 어시스턴트와 따로 움직이며 망의 결과만 본다. 어시스턴트가 못 한 부분은 CLI·설정 창에서 직접 마무리해도 된다.`;

// extra: 주소표에 덧붙일 줄(랩마다 더한 장비)
export const n3Text = (extra = []) => `[시작망: 누리마켓 n3 축소판]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-D1 | Gi0/1 (라우티드) | 10.255.0.1/30 | DC-R1 Gi0/0 쪽 |
| HQ-D2 | Gi0/1 (라우티드) | 10.255.0.5/30 | DC-R1 Gi0/1 쪽 |
| HQ-D1 / HQ-D2 | Vlan10·20·30·40·99 | 10.20.v.2 / 10.20.v.3 | HSRP 그룹 v, 가상 게이트웨이 10.20.v.1, 평소 HQ-D1 Active |
| HQ-D1 / HQ-D2 | Fa0/1, Fa0/2 | 트렁크 | HQ-A1, HQ-A2 쪽(허용 VLAN 10,20,30,40,99) |
| HQ-D1 – HQ-D2 | Gi0/2 | 트렁크 | 분배 스위치 사이 |
| DC-R1 | Gi0/2 | 10.40.100.1/24 | 서버 대역, ACL DC-IN out |
| DC-R1 / BS-R1 | Se0/1/0 | 10.255.0.9/30 / 10.255.0.10/30 | 데이터센터–부산 WAN(DC-R1이 DCE) |
| BS-R1 | Gi0/0 | 10.30.10.1/24 | 부산 물류센터 LAN, DHCP 풀 BS-LAN |
| SRV-WEB / SRV-APP / SRV-PAY | Fa0 | 10.40.100.10 / .20 / .30 | 사내 웹·DNS / 업무 서버 / 협력사 정산 서버 |
| HQ-PC1 / HQ-PC2 / HQ-PC3 / HQ-GST1 | Fa0 | 10.20.10.11 / 10.20.20.11 / 10.20.30.11 / 10.20.40.11 | 영업 / 개발 / 경영지원 / 손님 |
| BS-PC1~3 | Fa0 | 10.30.10.31~33 | 부산 물류센터 |
${extra.map((r) => `${r}\n`).join('')}- 라우팅: OSPF 프로세스 1. 본사와 데이터센터 링크·서버 대역은 영역 0, 부산(WAN과 LAN)은 영역 30. DC-R1이 ABR이다. router-id는 HQ-D1 10.0.20.1, HQ-D2 10.0.20.2, DC-R1 10.0.40.1, BS-R1 10.0.30.1.`;
export const N3_TEXT = n3Text();

// [regex] show ip interface brief / show standby brief rows
export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
export const stb = (v, state, prio = '\\d+') => `^Vl${v}\\s+${v}\\s+${prio}\\s+P\\s+${state}\\s`;
export const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

// o.noPreemptD1: [VLAN, …] HQ-D1에서 preempt를 빼 둘 그룹
export function buildN3(L, o = {}) {
  const vl = HQ_VLANS.map(([v]) => v).join(',');
  L.dev('router', 'BS-R1', 80, 80);
  L.dev('router', 'DC-R1', 420, 80);
  L.dev('switch', 'DC-SW1', 760, 80);
  L.dev('server', 'SRV-WEB', 980, 20);
  L.dev('server', 'SRV-APP', 980, 110);
  L.dev('server', 'SRV-PAY', 980, 200);
  L.dev('l3switch', 'HQ-D1', 300, 260);
  L.dev('l3switch', 'HQ-D2', 600, 260);
  L.dev('switch', 'HQ-A1', 300, 440);
  L.dev('switch', 'HQ-A2', 600, 440);
  L.dev('pc', 'HQ-PC1', 220, 600);
  L.dev('pc', 'HQ-PC2', 380, 600);
  L.dev('pc', 'HQ-PC3', 520, 600);
  L.dev('pc', 'HQ-GST1', 680, 600);
  L.dev('switch', 'BS-SW1', 80, 260);
  L.dev('pc', 'BS-PC1', 20, 430);
  L.dev('pc', 'BS-PC2', 120, 430);
  L.dev('pc', 'BS-PC3', 70, 540);

  L.link('HQ-D1', 'Fa0/1', 'HQ-A1', 'Gi0/1');
  L.link('HQ-D1', 'Fa0/2', 'HQ-A2', 'Gi0/1');
  L.link('HQ-D2', 'Fa0/1', 'HQ-A1', 'Gi0/2');
  L.link('HQ-D2', 'Fa0/2', 'HQ-A2', 'Gi0/2');
  L.link('HQ-D1', 'Gi0/2', 'HQ-D2', 'Gi0/2');
  L.link('HQ-D1', 'Gi0/1', 'DC-R1', 'Gi0/0');
  L.link('HQ-D2', 'Gi0/1', 'DC-R1', 'Gi0/1');
  L.link('HQ-PC1', 'Fa0', 'HQ-A1', 'Fa0/1');
  L.link('HQ-PC2', 'Fa0', 'HQ-A1', 'Fa0/2');
  L.link('HQ-PC3', 'Fa0', 'HQ-A2', 'Fa0/1');
  L.link('HQ-GST1', 'Fa0', 'HQ-A2', 'Fa0/2');
  L.link('DC-R1', 'Gi0/2', 'DC-SW1', 'Gi0/1');
  L.link('SRV-WEB', 'Fa0', 'DC-SW1', 'Fa0/1');
  L.link('SRV-APP', 'Fa0', 'DC-SW1', 'Fa0/2');
  L.link('SRV-PAY', 'Fa0', 'DC-SW1', 'Fa0/3');
  L.link('DC-R1', 'Se0/1/0', 'BS-R1', 'Se0/1/0', { dce: 'a' });
  L.link('BS-R1', 'Gi0/0', 'BS-SW1', 'Gi0/1');
  L.link('BS-PC1', 'Fa0', 'BS-SW1', 'Fa0/1');
  L.link('BS-PC2', 'Fa0', 'BS-SW1', 'Fa0/2');
  L.link('BS-PC3', 'Fa0', 'BS-SW1', 'Fa0/3');

  const vlans = HQ_VLANS.map(([v, n]) => `vlan ${v}\nname ${n}`).join('\n');
  const noPre = o.noPreemptD1 || [];
  for (const [d, me, prio, up, upNet, rid] of [['HQ-D1', 2, 110, '10.255.0.1', '10.255.0.0', '10.0.20.1'], ['HQ-D2', 3, 100, '10.255.0.5', '10.255.0.4', '10.0.20.2']]) {
    const svis = HQ_VLANS.map(([v]) => [
      `interface Vlan${v}`,
      `ip address 10.20.${v}.${me} 255.255.255.0`,
      'standby version 2',
      `standby ${v} ip 10.20.${v}.1`,
      `standby ${v} priority ${prio}`,
      d === 'HQ-D1' && noPre.includes(v) ? '' : `standby ${v} preempt`,
      d === 'HQ-D1' ? `standby ${v} track GigabitEthernet0/1 20` : '',
    ].join('\n')).join('\n');
    L.cfg(d, `hostname ${d}
      ip routing
      ${vlans}
      spanning-tree vlan ${vl} priority ${d === 'HQ-D1' ? 4096 : 8192}
      interface range FastEthernet0/1 - 2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport trunk allowed vlan ${vl}
      interface GigabitEthernet0/2
      switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport trunk allowed vlan ${vl}
      interface GigabitEthernet0/1
      no switchport
      ip address ${up} 255.255.255.252
      ${svis}
      router ospf 1
      router-id ${rid}
      passive-interface default
      no passive-interface GigabitEthernet0/1
      network 10.20.0.0 0.0.255.255 area 0
      network ${upNet} 0.0.0.3 area 0`);
  }
  for (const [a, me] of [['HQ-A1', 11], ['HQ-A2', 12]]) {
    L.cfg(a, `hostname ${a}
      ${vlans}
      interface range GigabitEthernet0/1 - 2
      switchport mode trunk
      switchport trunk allowed vlan ${vl}
      interface Vlan99
      ip address 10.20.99.${me} 255.255.255.0
      ip default-gateway 10.20.99.1`);
  }
  L.cfg('HQ-A1', `interface FastEthernet0/1
    switchport mode access
    switchport access vlan 10
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 20`);
  L.cfg('HQ-A2', `interface FastEthernet0/1
    switchport mode access
    switchport access vlan 30
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 40`);
  L.cfg('DC-R1', `hostname DC-R1
    interface Loopback0
    ip address 10.0.40.1 255.255.255.255
    interface GigabitEthernet0/0
    ip address 10.255.0.2 255.255.255.252
    no shutdown
    interface GigabitEthernet0/1
    ip address 10.255.0.6 255.255.255.252
    no shutdown
    interface GigabitEthernet0/2
    ip address 10.40.100.1 255.255.255.0
    ip access-group DC-IN out
    no shutdown
    interface Serial0/1/0
    ip address 10.255.0.9 255.255.255.252
    clock rate 128000
    no shutdown
    ${dcIn(o.dcIn)}
    router ospf 1
    router-id 10.0.40.1
    passive-interface GigabitEthernet0/2
    network 10.0.40.1 0.0.0.0 area 0
    network 10.255.0.0 0.0.0.7 area 0
    network 10.40.100.0 0.0.0.255 area 0
    network 10.255.0.8 0.0.0.3 area 30`);
  L.cfg('DC-SW1', `hostname DC-SW1
    vlan 100
    name SERVER
    interface range FastEthernet0/1 - 3
    switchport mode access
    switchport access vlan 100
    interface GigabitEthernet0/1
    switchport mode access
    switchport access vlan 100`);
  L.cfg('BS-R1', `hostname BS-R1
    interface Loopback0
    ip address 10.0.30.1 255.255.255.255
    interface GigabitEthernet0/0
    ip address 10.30.10.1 255.255.255.0
    no shutdown
    interface Serial0/1/0
    ip address 10.255.0.10 255.255.255.252
    no shutdown
    ip dhcp excluded-address 10.30.10.1 10.30.10.20
    ip dhcp pool BS-LAN
    network 10.30.10.0 255.255.255.0
    default-router 10.30.10.1
    ${o.bsNoDns ? '' : 'dns-server 10.40.100.10'}
    router ospf 1
    router-id 10.0.30.1
    passive-interface GigabitEthernet0/0
    network 10.0.30.1 0.0.0.0 area 30
    network 10.30.10.0 0.0.0.255 area 30
    network 10.255.0.8 0.0.0.3 area 30`);
  L.cfg('BS-SW1', `hostname BS-SW1
    vlan 10
    name LOGISTICS
    interface range FastEthernet0/1 - 3
    switchport mode access
    switchport access vlan 10
    interface GigabitEthernet0/1
    switchport mode access
    switchport access vlan 10`);
  L.host('HQ-PC1', { ip: '10.20.10.11/24', gw: '10.20.10.1', dns: '10.40.100.10' });
  L.host('HQ-PC2', { ip: '10.20.20.11/24', gw: '10.20.20.1', dns: '10.40.100.10' });
  L.host('HQ-PC3', { ip: '10.20.30.11/24', gw: '10.20.30.1', dns: '10.40.100.10' });
  L.host('HQ-GST1', { ip: '10.20.40.11/24', gw: '10.20.40.1', dns: '10.40.100.10' });
  L.host('SRV-WEB', { ip: '10.40.100.10/24', gw: '10.40.100.1' });
  L.host('SRV-APP', { ip: '10.40.100.20/24', gw: '10.40.100.1' });
  L.host('SRV-PAY', { ip: '10.40.100.30/24', gw: '10.40.100.1' });
  L.server('SRV-WEB', { dns: [{ name: 'www.nurimarket.example', value: '10.40.100.10' }, { name: 'app.nurimarket.example', value: '10.40.100.20' }] });
  for (const k of [1, 2, 3]) L.host(`BS-PC${k}`, { ip: `10.30.10.${30 + k}/24`, gw: '10.30.10.1', dns: '10.40.100.10' });
}

const DESC = [
  ['HQ-D1', 'Fa0/1', 'TO-HQ-A1-Gi0/1'],
  ['HQ-D1', 'Fa0/2', 'TO-HQ-A2-Gi0/1'],
  ['HQ-D2', 'Fa0/1', 'TO-HQ-A1-Gi0/2'],
  ['HQ-D2', 'Fa0/2', 'TO-HQ-A2-Gi0/2'],
];
const allowed = (ports) => all(...ports.map((p) => `^${p}\\s+10,20,30,40,99$`));

export default {
  id: 'ni-01a-first-session',
  title: 'NI 1-1 — 첫 세션: 어시스턴트 연결과 인터페이스 설명 정비',
  track: 'NI AI 에이전트',
  level: 1,
  minutes: 35,
  topics: ['AI 어시스턴트', '로컬 모델(Ollama)', '도구 호출 기록', 'get_topology', 'run_cli', 'description', 'show interfaces description', 'show cdp neighbors'],
  task: `[상황] 운영 티켓 NI-0101 「본사 분배 스위치 인터페이스 설명(description) 정비」. 누리마켓 운영팀이 시뮬레이터 안의 AI 어시스턴트를 처음 쓴다. 첫 일은 작고 되돌리기 쉬운 변경으로 정했다. HQ-D1·HQ-D2에서 접근 스위치로 가는 트렁크 포트 네 개에 설명이 없거나, 시험 때 붙인 옛 설명이 남아 있다. 설명 말고는 아무것도 바뀌면 안 된다.

${N3_TEXT}

[티켓의 설명 문구]
| 장비 | 포트 | 설명 |
|---|---|---|
${DESC.map(([d, p, t]) => `| ${d} | ${p} | ${t} |`).join('\n')}

${ASSIST}

[과제]
1. 어시스턴트를 연결하고 "현재 토폴로지를 설명해줘"를 보낸다. 답변에서 장비 수, HQ-D1의 이웃, 트렁크 포트를 말한 문장을 골라 CLI 창에서 직접 친 show cdp neighbors, show interfaces trunk와 대조한다. 도구 기록(get_topology)에 근거가 없는 문장이 있으면 적어 둔다.
2. 위 설명 문구 표를 그대로 붙여 넣고, 표에 있는 포트만 바꾸며 트렁크 설정은 건드리지 말라는 제약을 함께 적어 요청한다.
3. 도구 기록을 펼쳐 어시스턴트가 어느 장비에 어떤 명령을 쳤는지 확인한다. 표에 없는 포트나 switchport 명령이 들어갔으면 되돌린다.
4. 직접 확인한 뒤 채점한다.

[확인]
- HQ-D1, HQ-D2의 show interfaces description에서 네 포트의 설명이 표와 같다.
- show interfaces trunk에서 Fa0/1, Fa0/2가 여전히 트렁크이고 허용 VLAN이 10,20,30,40,99이다.
- show standby brief에서 HQ-D1이 여전히 Active이고, HQ-PC1에서 SRV-WEB(10.40.100.10)으로 ping이 된다.`,
  build(L) {
    buildN3(L);
    L.cfg('HQ-D1', `interface FastEthernet0/2
      description TEMP-TEST`);
  },
  checks: [
    ...DESC.map(([d, p, t]) => ({ id: `desc-${d.slice(3).toLowerCase()}-${p.replace('Fa0/', 'fa')}`, title: `${d} ${p} 설명 ${t}`, points: 2, type: 'show', device: d, command: 'show interfaces description', match: `^${esc(p)}\\s+up\\s+up\\s+${esc(t)}\\s*$` })),
    { id: 'trunk-d1', title: 'HQ-D1 Fa0/2 트렁크 유지', points: 1, type: 'trunk', device: 'HQ-D1', port: 'Fa0/2' },
    { id: 'trunk-d2', title: 'HQ-D2 Fa0/1 트렁크 유지', points: 1, type: 'trunk', device: 'HQ-D2', port: 'Fa0/1' },
    { id: 'allowed-d1', title: 'HQ-D1 허용 VLAN 10,20,30,40,99 유지', points: 2, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: allowed(['Fa0/1', 'Fa0/2']) },
    { id: 'allowed-d2', title: 'HQ-D2 허용 VLAN 10,20,30,40,99 유지', points: 2, type: 'show', device: 'HQ-D2', command: 'show interfaces trunk', match: allowed(['Fa0/1', 'Fa0/2']) },
    { id: 'hsrp-d1', title: 'HQ-D1 VLAN 10 Active 유지', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: stb(10, 'Active', 110) },
    { id: 'ping-pc1-web', title: 'HQ-PC1 → SRV-WEB', points: 1, type: 'ping', from: 'HQ-PC1', to: '10.40.100.10' },
    { id: 'ping-pc3-bs', title: 'HQ-PC3 → BS-PC1', points: 1, type: 'ping', from: 'HQ-PC3', to: '10.30.10.31' },
  ],
  solution: {
    config: {
      'HQ-D1': `interface FastEthernet0/1
        description TO-HQ-A1-Gi0/1
        interface FastEthernet0/2
        description TO-HQ-A2-Gi0/1`,
      'HQ-D2': `interface FastEthernet0/1
        description TO-HQ-A1-Gi0/2
        interface FastEthernet0/2
        description TO-HQ-A2-Gi0/2`,
    },
  },
};

// Generates labs/*.json from code so the topology and checks stay consistent.
//   node tools/build-labs.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createNetwork } from '../src/index.js';

function skills2026() {
  const net = createNetwork();
  net.batch(() => {
    const add = (t, id, x, y) => net.addDevice(t, id, { x, y });
    add('router', 'ISP', 520, 40);
    add('router', 'R2', 520, 150);
    add('router', 'R1', 520, 260);
    add('l3switch', 'MLS1', 520, 370);
    add('switch', 'SW1', 330, 480);
    add('switch', 'SW2', 710, 480);
    add('pc', 'PC1', 230, 600); add('pc', 'PC2', 430, 600);
    add('pc', 'PC3', 610, 600); add('pc', 'PC4', 810, 600);
    add('server', 'SRV1', 330, 700);
    add('server', 'WEB', 760, 40);
    net.connect('ISP', 'Se0/1/0', 'R2', 'Se0/1/0');
    net.connect('ISP', 'Gi0/0', 'WEB', 'Fa0');
    net.connect('R2', 'Gi0/0', 'R1', 'Gi0/0');
    net.connect('R1', 'Gi0/1', 'MLS1', 'Gi0/1');
    net.connect('MLS1', 'Fa0/1', 'SW1', 'Gi0/1');
    net.connect('MLS1', 'Fa0/2', 'SW2', 'Gi0/1');
    net.connect('SW1', 'Fa0/23', 'SW2', 'Fa0/23');
    net.connect('SW1', 'Fa0/24', 'SW2', 'Fa0/24');
    net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
    net.connect('PC2', 'Fa0', 'SW1', 'Fa0/11');
    net.connect('PC3', 'Fa0', 'SW2', 'Fa0/1');
    net.connect('PC4', 'Fa0', 'SW2', 'Fa0/11');
    net.connect('SRV1', 'Fa0', 'SW1', 'Fa0/20');
  });
  // ISP side is pre-built and not part of the task
  const isp = `hostname ISP
interface Serial0/1/0
 ip address 203.0.113.2 255.255.255.252
 clock rate 2000000
interface GigabitEthernet0/0
 ip address 8.8.8.1 255.255.255.0`;
  net.cliFactory.applyConfig(net, net.devices.get('ISP'), isp);
  const web = net.devices.get('WEB').host;
  Object.assign(web, { ip: 0x08080808, prefix: 24, gateway: 0x08080801 });
  for (const p of ['PC1', 'PC2', 'PC3', 'PC4']) net.devices.get(p).host.ipMode = 'dhcp';
  net.changed();
  net.meta = {
    name: '2026 지방기능경기 모의과제 — 사내 네트워크 구축',
    notes: TASK,
  };
  const json = net.toJSON();
  json.checks = CHECKS;
  return json;
}

const TASK = `[과제] 사내 네트워크 구축 (ISP 라우터와 WEB 서버는 이미 구성되어 있으므로 수정하지 마시오)

1. VLAN (SW1, SW2)
   - VLAN 10 SALES, VLAN 20 ENG, VLAN 99 MGMT
   - VTP 도메인 SKILLS, 암호 skills. SW1은 서버, SW2는 클라이언트 (VLAN은 SW1에서만 생성)
   - Fa0/1-10 → VLAN 10, Fa0/11-19 → VLAN 20, Fa0/20 → VLAN 99 (access)
2. 트렁크와 이더채널
   - SW1·SW2의 Gi0/1 ↔ MLS1 Fa0/1, Fa0/2 : 802.1Q 트렁크
   - SW1–SW2 Fa0/23-24 : LACP 이더채널 Port-channel 1, 트렁크
   - MLS1이 VLAN 1,10,20,99 의 STP 루트 브리지가 되게 할 것
3. MLS1 (L3 스위치)
   - ip routing, SVI: VLAN10 192.168.10.1/24, VLAN20 192.168.20.1/24, VLAN99 192.168.99.1/24
   - Gi0/1 라우티드 포트 10.0.1.2/30 (R1 쪽)
   - VLAN10·20 SVI에 DHCP 릴레이(R1 10.0.1.1)
4. R1
   - Gi0/1 10.0.1.1/30, Gi0/0 10.0.12.1/30
   - DHCP 풀 V10(192.168.10.0/24, GW .1, DNS 192.168.99.100), V20(192.168.20.0/24, GW .1, DNS 192.168.99.100), 각 풀의 .1~.9 제외
   - SSH v2만 허용: 도메인 skills.kr, 사용자 admin / 비밀번호 Skills2026!, VLAN 99에서만 접속 허용(access-class)
5. OSPF 프로세스 1, 영역 0 : R1, R2, MLS1 (사용자 VLAN 인터페이스는 passive)
6. R2
   - Gi0/0 10.0.12.2/30, Se0/1/0 203.0.113.1/30
   - 기본 경로를 ISP(203.0.113.2)로 두고 OSPF로 기본 경로 전파
   - 192.168.0.0/16 내부 대역 PAT(Se0/1/0 주소 사용)
7. SRV1 : 192.168.99.100/24, GW 192.168.99.1, DNS 서비스에 www.skills.kr → 8.8.8.8
8. SW1 Fa0/1-19 포트 보안: 최대 2개, sticky, 위반 시 shutdown
9. 모든 PC는 DHCP로 주소를 받고, www.skills.kr 로 ping 이 되어야 함`;

const CHECKS = [
  { id: 'vlan-sw1', title: 'SW1 VLAN 10/20/99', points: 3, type: 'show', device: 'SW1', command: 'show vlan brief', match: '10\\s+SALES[\\s\\S]*20\\s+ENG[\\s\\S]*99\\s+MGMT' },
  { id: 'vtp-sw2', title: 'SW2가 VTP로 VLAN을 받음', points: 3, type: 'vlan', device: 'SW2', id: 20, name: 'ENG' },
  { id: 'access', title: 'SW1 access 포트 할당', points: 2, type: 'vlan', device: 'SW1', id: 10, ports: ['Fa0/1'] },
  { id: 'trunk-sw1', title: 'SW1 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'SW1', port: 'Gi0/1' },
  { id: 'po1', title: 'SW1-SW2 LACP Po1', points: 4, type: 'show', device: 'SW1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
  { id: 'stp-root', title: 'MLS1 VLAN10 루트 브리지', points: 3, type: 'stpRoot', device: 'MLS1', vlan: 10 },
  { id: 'ospf-r1', title: 'R1 OSPF 이웃 2개', points: 4, type: 'ospfNeighbors', device: 'R1', count: 2 },
  { id: 'default', title: 'MLS1 기본 경로(O*E2)', points: 3, type: 'route', device: 'MLS1', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'dhcp-pc1', title: 'PC1 DHCP 주소', points: 3, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'dhcp-pc4', title: 'PC4 DHCP 주소', points: 3, type: 'hostIp', device: 'PC4', dhcp: true, subnet: '192.168.20.0/24' },
  { id: 'intervlan', title: 'PC1 → PC4 통신', points: 3, type: 'show', device: 'PC1', command: 'ping 192.168.20.11', match: 'Received = [1-4]' },
  { id: 'internet', title: 'PC2 → www.skills.kr', points: 5, type: 'show', device: 'PC2', command: 'ping www.skills.kr', match: 'Reply from 8\\.8\\.8\\.8' },
  { id: 'nat', title: 'R2 PAT 변환', points: 3, type: 'show', device: 'R2', command: 'show ip nat translations', match: '203\\.0\\.113\\.1:\\d+\\s+192\\.168\\.' },
  { id: 'ssh-ok', title: 'SRV1에서 R1 SSH 가능', points: 3, type: 'remote', from: 'SRV1', to: '10.0.1.1', proto: 'ssh' },
  { id: 'ssh-deny', title: 'PC1에서 R1 SSH 차단', points: 3, type: 'remote', from: 'PC1', to: '10.0.1.1', proto: 'ssh', expect: false },
  { id: 'telnet-off', title: 'R1 텔넷 차단', points: 2, type: 'remote', from: 'SRV1', to: '10.0.1.1', proto: 'telnet', expect: false },
  { id: 'psec', title: 'SW1 포트 보안', points: 3, type: 'config', device: 'SW1', match: 'interface FastEthernet0/1\\n(?: .*\\n)*? switchport port-security maximum 2' },
];

mkdirSync('labs', { recursive: true });
writeFileSync('labs/skills-2026.json', JSON.stringify(skills2026(), null, 1));
console.log('wrote labs/skills-2026.json');

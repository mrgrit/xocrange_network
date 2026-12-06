// NH 3-1: DHCP 스누핑(불법 DHCP 서버 차단, 옵션 82)과 DAI(ARP ACL, 신뢰 포트)
export default {
  id: 'nh-03a-dhcp-snooping-dai',
  title: 'NH 3-1 — DHCP 스누핑과 Dynamic ARP Inspection',
  track: 'NH 보안',
  level: 3,
  minutes: 50,
  topics: ['DHCP snooping', '신뢰/비신뢰 포트', '옵션 82', 'snooping binding', 'DAI', 'ARP ACL', 'ipconfig /renew'],
  task: `[상황] 누리마켓 본사 교육실 스위치 CLASS-SW에 누군가 공유기 겸용 장비(ROGUE)를 꽂아 두었다. 그 뒤로 교육실 PC들이 192.168.0.x 주소를 받아 인터넷이 안 된다. 정상 DHCP 서버는 게이트웨이 라우터 EDU-GW다. DHCP 스누핑으로 불법 서버를 막고, 이어서 DAI로 ARP 위조를 막는다. VLAN 10과 access 포트, 라우터의 DHCP 풀은 이미 구성되어 있다.

[연결과 주소] (영업 VLAN 10 SALES, 10.20.10.0/24. 교육실은 영업 VLAN을 같이 쓴다)
| 장비 | CLASS-SW 포트 | 주소 |
|---|---|---|
| EDU-GW Gi0/0 | Gi0/1 (업링크) | 10.20.10.1 (DHCP 서버, 풀 SALES) |
| PC-01, PC-02, PC-03 | Fa0/1, Fa0/2, Fa0/3 | DHCP |
| ROGUE | Fa0/7 | 불법 DHCP 서버 (건드리지 말 것) |
| NVR (CCTV 녹화기) | Fa0/12 | 10.20.10.50 고정, MAC 0032.7D62.2401 |

[과제]
1. CLASS-SW에서 DHCP 스누핑을 전역으로 켜고 VLAN 10에 적용한다.
2. 정상 DHCP 서버로 가는 업링크 Gi0/1만 신뢰 포트로 지정한다.
3. 스누핑을 켜면 스위치가 DHCP 요청에 옵션 82를 넣는다. EDU-GW(IOS DHCP 서버)는 giaddr가 0인 옵션 82 요청을 버리므로 PC가 주소를 못 받는다.
   show logging으로 원인을 확인하고, 다음 둘 중 하나로 해결한다.
   (가) EDU-GW Gi0/0에서 릴레이 정보를 신뢰한다.  (나) CLASS-SW가 옵션 82를 넣지 않게 한다.
4. 세 PC에서 ipconfig /renew로 주소를 다시 받고, show ip dhcp snooping binding에 세 개가 올라왔는지 확인한다.
5. VLAN 10에 DAI를 켠다. 라우터는 고정 주소라 바인딩이 없으므로 업링크 Gi0/1을 DAI 신뢰 포트로 둔다.
6. NVR도 고정 주소라 DAI에 막힌다. 포트를 신뢰하지 말고 ARP ACL "NVR-STATIC" 으로 NVR의 IP·MAC 쌍만 허용해 VLAN 10에 적용한다.

[확인]
- PC-01~03이 10.20.10.0/24 주소를 받고 EDU-GW(10.20.10.1)로 ping 성공
- NVR → EDU-GW ping 성공
- show ip arp inspection vlan 10에서 ACL 적용 확인`,
  build(L) {
    L.dev('router', 'EDU-GW', 480, 80);
    L.dev('switch', 'CLASS-SW', 480, 260);
    L.dev('server', 'ROGUE', 820, 260);
    L.dev('server', 'NVR', 140, 260);
    L.dev('pc', 'PC-01', 300, 500);
    L.dev('pc', 'PC-02', 480, 500);
    L.dev('pc', 'PC-03', 660, 500);
    L.link('EDU-GW', 'Gi0/0', 'CLASS-SW', 'Gi0/1');
    L.link('PC-01', 'Fa0', 'CLASS-SW', 'Fa0/1');
    L.link('PC-02', 'Fa0', 'CLASS-SW', 'Fa0/2');
    L.link('PC-03', 'Fa0', 'CLASS-SW', 'Fa0/3');
    L.link('ROGUE', 'Fa0', 'CLASS-SW', 'Fa0/7');
    L.link('NVR', 'Fa0', 'CLASS-SW', 'Fa0/12');
    L.cfg('EDU-GW', `hostname EDU-GW
      ip dhcp excluded-address 10.20.10.1 10.20.10.99
      ip dhcp pool SALES
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1
      dns-server 10.20.10.1
      exit
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown`);
    L.cfg('CLASS-SW', `hostname CLASS-SW
      vlan 10
      name SALES
      interface range fa0/1 - 24
      switchport mode access
      switchport access vlan 10
      interface g0/1
      switchport mode access
      switchport access vlan 10`);
    L.server('ROGUE', { dhcp: [{ name: 'HOME', gateway: '192.168.0.1', dns: '192.168.0.1', start: '192.168.0.100', mask: '255.255.255.0' }] });
    L.host('ROGUE', { ip: '192.168.0.1/24' });
    L.host('NVR', { ip: '10.20.10.50/24', gw: '10.20.10.1' });
    for (const p of ['PC-01', 'PC-02', 'PC-03']) L.host(p, { dhcp: true });
  },
  checks: [
    { id: 'snoop-on', title: 'DHCP 스누핑 전역·VLAN 10', points: 1, type: 'show', device: 'CLASS-SW', command: 'show ip dhcp snooping', match: 'Switch DHCP snooping is enabled[\\s\\S]*DHCP snooping is configured on following VLANs:\\n10\\n' },
    { id: 'trust', title: 'Gi0/1 신뢰 포트', points: 2, type: 'show', device: 'CLASS-SW', command: 'show ip dhcp snooping', match: '^GigabitEthernet0/1\\s+yes\\s' },
    { id: 'untrusted-rogue', title: 'ROGUE 포트는 비신뢰', points: 1, type: 'show', device: 'CLASS-SW', command: 'show ip dhcp snooping', match: '^FastEthernet0/7\\s+yes', absent: true },
    { id: 'ip-pc01', title: 'PC-01 정상 주소(10.20.10.0/24)', points: 2, type: 'hostIp', device: 'PC-01', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'ip-pc02', title: 'PC-02 정상 주소', points: 1, type: 'hostIp', device: 'PC-02', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'ip-pc03', title: 'PC-03 정상 주소', points: 1, type: 'hostIp', device: 'PC-03', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'binding', title: '스누핑 바인딩 3개', points: 2, type: 'show', device: 'CLASS-SW', command: 'show ip dhcp snooping binding', match: 'Total number of bindings: 3\\b' },
    { id: 'dai-on', title: 'VLAN 10 DAI 활성', points: 1, type: 'show', device: 'CLASS-SW', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active' },
    { id: 'dai-trust', title: 'Gi0/1 DAI 신뢰', points: 1, type: 'config', device: 'CLASS-SW', match: 'interface GigabitEthernet0/1\\n(?: .*\\n)*? ip arp inspection trust\\n' },
    { id: 'nvr-not-trusted', title: 'NVR 포트는 DAI 비신뢰', points: 1, type: 'config', device: 'CLASS-SW', match: 'interface FastEthernet0/12\\n(?: .*\\n)*? ip arp inspection trust\\n', absent: true },
    { id: 'acl', title: 'ARP ACL NVR-STATIC 적용', points: 2, type: 'show', device: 'CLASS-SW', command: 'show ip arp inspection vlan 10', match: '^\\s*10\\s+Enabled\\s+Active\\s+NVR-STATIC' },
    { id: 'p-pc01', title: 'PC-01 → EDU-GW', points: 2, type: 'ping', from: 'PC-01', to: '10.20.10.1' },
    { id: 'p-pc03', title: 'PC-03 → EDU-GW', points: 1, type: 'ping', from: 'PC-03', to: '10.20.10.1' },
    { id: 'p-nvr', title: 'NVR → EDU-GW', points: 2, type: 'ping', from: 'NVR', to: '10.20.10.1' },
  ],
  solution: {
    config: {
      'CLASS-SW': `ip dhcp snooping
        ip dhcp snooping vlan 10
        ip arp inspection vlan 10
        arp access-list NVR-STATIC
        permit ip host 10.20.10.50 mac host 0032.7d62.2401
        exit
        ip arp inspection filter NVR-STATIC vlan 10
        interface g0/1
        ip dhcp snooping trust
        ip arp inspection trust`,
      'EDU-GW': `interface g0/0
        ip dhcp relay information trusted`,
    },
    // ipconfig /renew
    hosts: { 'PC-01': { dhcp: true }, 'PC-02': { dhcp: true }, 'PC-03': { dhcp: true } },
  },
};

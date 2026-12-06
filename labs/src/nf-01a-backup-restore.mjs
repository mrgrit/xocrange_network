// NF 1-1: 장비 4대 설정 백업(TFTP·FTP)과 startup-config 복원 시험
// 이 파일은 NF 팩 새 랩들이 함께 쓰는 누리마켓 n2 축소망(buildOps, OPS_TOPOLOGY)도 내보낸다.
// (labs/lib는 팩 공통 폴더라 이 배치에서는 손대지 않고, 랩 파일의 이름 있는 내보내기로 나눠 쓴다.)

// ---------------------------------------------------------------- 공통 축소망
// 본사: HQ-R1(경계) — HQ-D1(L3 분배) — HQ-A1(접근), 관제 서버 NOC-SRV(VLAN 100), 운영자 PC OPS-PC(VLAN 99),
// 사용자 PC HQ-PC1(VLAN 10). 부산: BS-R1 — BS-SW1 — BS-PC1. ISP1: HQ-R1 Gi0/2.
// OSPF 1 영역 0(HQ-R1, HQ-D1, BS-R1). 모든 망 장비는 시작 상태에서 설정이 저장되어 있다.
export const NOC = '10.20.100.20';
export const FTP_USER = { username: 'nocbackup', password: 'Bk#Nuri26' };
export const NETDEV = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1'];

export const OPS_TOPOLOGY = `[구성]
- 본사: HQ-R1 Gi0/0 ↔ HQ-D1 Gi0/1, HQ-D1 Fa0/1 ↔ HQ-A1 Gi0/1(트렁크), NOC-SRV ↔ HQ-D1 Fa0/2(VLAN 100)
  OPS-PC ↔ HQ-A1 Fa0/2(VLAN 99), HQ-PC1 ↔ HQ-A1 Fa0/11(VLAN 10)
- 본사–부산: HQ-R1 Gi0/1 ↔ BS-R1 Gi0/0. 부산 LAN: BS-R1 Gi0/1 ↔ BS-SW1 Gi0/1, BS-PC1 ↔ BS-SW1 Fa0/1
- 인터넷: HQ-R1 Gi0/2 ↔ ISP1 Gi0/0
- 라우팅: HQ-R1, HQ-D1, BS-R1이 OSPF 1 영역 0으로 모든 대역을 주고받는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-R1 | Lo0 / Gi0/0 / Gi0/1 / Gi0/2 | 10.0.20.1/32 / 10.255.0.1/30 / 10.255.0.5/30 / 203.0.113.2/30 |
| HQ-D1 | Lo0 / Gi0/1 | 10.0.20.2/32 / 10.255.0.2/30 |
| HQ-D1 | Vlan10 / Vlan99 / Vlan100 | 10.20.10.1/24 / 10.20.99.1/24 / 10.20.100.1/24 (각 VLAN의 게이트웨이) |
| HQ-A1 | Vlan99 | 10.20.99.11/24, 기본 게이트웨이 10.20.99.1 |
| BS-R1 | Lo0 / Gi0/0 / Gi0/1 | 10.0.30.1/32 / 10.255.0.6/30 / 10.30.10.1/24 |
| BS-SW1 | Vlan1 | 10.30.10.2/24, 기본 게이트웨이 10.30.10.1 |
| ISP1 | Gi0/0 | 203.0.113.1/30 (통신사 장비) |
| NOC-SRV | | ${NOC}/24, GW 10.20.100.1 (TFTP·FTP·Syslog·NTP·DNS) |
| OPS-PC | | 10.20.99.20/24, GW 10.20.99.1 (운영자 PC) |
| HQ-PC1 | | 10.20.10.11/24, GW 10.20.10.1 (본사 사용자 PC) |
| BS-PC1 | | 10.30.10.11/24, GW 10.30.10.1 (부산 사용자 PC) |`;

// opts.save=false: leave the startup-configs empty (labs that save later themselves)
export function buildOps(L, opts = {}) {
  L.dev('router', 'ISP1', 900, 60);
  L.dev('router', 'HQ-R1', 600, 120);
  L.dev('l3switch', 'HQ-D1', 360, 260);
  L.dev('server', 'NOC-SRV', 110, 260);
  L.dev('switch', 'HQ-A1', 360, 440);
  L.dev('pc', 'OPS-PC', 220, 600);
  L.dev('pc', 'HQ-PC1', 500, 600);
  L.dev('router', 'BS-R1', 860, 300);
  L.dev('switch', 'BS-SW1', 860, 460);
  L.dev('pc', 'BS-PC1', 860, 620);
  L.link('HQ-R1', 'Gi0/2', 'ISP1', 'Gi0/0');
  L.link('HQ-R1', 'Gi0/0', 'HQ-D1', 'Gi0/1');
  L.link('HQ-R1', 'Gi0/1', 'BS-R1', 'Gi0/0');
  L.link('NOC-SRV', 'Fa0', 'HQ-D1', 'Fa0/2');
  L.link('HQ-D1', 'Fa0/1', 'HQ-A1', 'Gi0/1');
  L.link('OPS-PC', 'Fa0', 'HQ-A1', 'Fa0/2');
  L.link('HQ-PC1', 'Fa0', 'HQ-A1', 'Fa0/11');
  L.link('BS-R1', 'Gi0/1', 'BS-SW1', 'Gi0/1');
  L.link('BS-PC1', 'Fa0', 'BS-SW1', 'Fa0/1');
  L.cfg('ISP1', `hostname ISP1
    interface GigabitEthernet0/0
    ip address 203.0.113.1 255.255.255.252
    no shutdown`);
  L.cfg('HQ-R1', `hostname HQ-R1
    interface Loopback0
    ip address 10.0.20.1 255.255.255.255
    interface GigabitEthernet0/0
    ip address 10.255.0.1 255.255.255.252
    no shutdown
    interface GigabitEthernet0/1
    ip address 10.255.0.5 255.255.255.252
    no shutdown
    interface GigabitEthernet0/2
    ip address 203.0.113.2 255.255.255.252
    no shutdown
    router ospf 1
    router-id 10.0.20.1
    network 10.0.20.1 0.0.0.0 area 0
    network 10.255.0.0 0.0.0.7 area 0`);
  L.cfg('HQ-D1', `hostname HQ-D1
    ip routing
    vlan 10
    name SALES
    vlan 99
    name MGMT
    vlan 100
    name SERVER
    interface Loopback0
    ip address 10.0.20.2 255.255.255.255
    interface GigabitEthernet0/1
    no switchport
    ip address 10.255.0.2 255.255.255.252
    no shutdown
    interface FastEthernet0/1
    switchport trunk encapsulation dot1q
    switchport mode trunk
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 100
    interface Vlan10
    ip address 10.20.10.1 255.255.255.0
    no shutdown
    interface Vlan99
    ip address 10.20.99.1 255.255.255.0
    no shutdown
    interface Vlan100
    ip address 10.20.100.1 255.255.255.0
    no shutdown
    router ospf 1
    router-id 10.0.20.2
    network 10.0.20.2 0.0.0.0 area 0
    network 10.255.0.0 0.0.0.3 area 0
    network 10.20.0.0 0.0.255.255 area 0`);
  L.cfg('HQ-A1', `hostname HQ-A1
    vlan 10
    name SALES
    vlan 99
    name MGMT
    interface GigabitEthernet0/1
    switchport mode trunk
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 99
    interface FastEthernet0/11
    switchport mode access
    switchport access vlan 10
    interface Vlan99
    ip address 10.20.99.11 255.255.255.0
    no shutdown
    ip default-gateway 10.20.99.1`);
  L.cfg('BS-R1', `hostname BS-R1
    interface Loopback0
    ip address 10.0.30.1 255.255.255.255
    interface GigabitEthernet0/0
    ip address 10.255.0.6 255.255.255.252
    no shutdown
    interface GigabitEthernet0/1
    ip address 10.30.10.1 255.255.255.0
    no shutdown
    router ospf 1
    router-id 10.0.30.1
    network 10.0.30.1 0.0.0.0 area 0
    network 10.255.0.4 0.0.0.3 area 0
    network 10.30.10.0 0.0.0.255 area 0`);
  L.cfg('BS-SW1', `hostname BS-SW1
    interface Vlan1
    ip address 10.30.10.2 255.255.255.0
    no shutdown
    ip default-gateway 10.30.10.1`);
  L.host('NOC-SRV', { ip: `${NOC}/24`, gw: '10.20.100.1' });
  L.server('NOC-SRV', {
    ntp: true, syslog: true,
    dns: [{ name: 'noc.nurimarket.example', value: NOC }],
    ftp: { users: [FTP_USER] },
  });
  L.host('OPS-PC', { ip: '10.20.99.20/24', gw: '10.20.99.1', dns: NOC });
  L.host('HQ-PC1', { ip: '10.20.10.11/24', gw: '10.20.10.1', dns: NOC });
  L.host('BS-PC1', { ip: '10.30.10.11/24', gw: '10.30.10.1', dns: NOC });
  if (opts.save !== false) for (const id of ['ISP1', ...NETDEV]) L.exec(id, ['copy running-config startup-config', '']);
}

// ---------------------------------------------------------------- NF 1-1
const DATE = '20261206';
const bk = (dev) => `${dev}-${DATE}-base.cfg`;

export default {
  id: 'nf-01a-backup-restore',
  title: 'NF 1-1 — 장비 4대 설정 백업과 startup-config 복원',
  track: 'NF 운영',
  level: 2,
  minutes: 35,
  topics: ['flash:', 'nvram:', 'dir nvram:', 'copy running-config tftp:', 'copy running-config ftp:', 'ip ftp username', 'write erase', 'copy tftp: startup-config', 'reload'],
  task: `[상황] 티켓 OPS-0101 (요청: 운영팀장)
"장비 설정 백업이 한 번도 없다. 오늘 안으로 HQ-R1·HQ-D1·HQ-A1·BS-R1의 설정을 NOC-SRV에 받아 두어라. HQ-A1은 지난달 작업 뒤 저장을 하지 않아 startup-config가 옛 내용이라는 보고가 있다. HQ-A1은 오늘 받은 백업으로 startup-config를 복원하고 재시작 시험까지 해 달라."
완료 조건: NOC-SRV에 장비별 백업 파일 4개, HQ-A1의 startup-config가 백업 파일과 같은 내용이고 재시작해도 동작.

${OPS_TOPOLOGY}

[운영 규칙]
- 백업 파일 이름: <장비 이름>-${DATE}-base.cfg (예: ${bk('HQ-R1')})
- 본사 장비(HQ-R1, HQ-D1, HQ-A1)는 TFTP로 올린다.
- 부산 BS-R1은 WAN 구간을 지나므로 계정이 있는 FTP로 올린다. NOC-SRV의 FTP 계정은 ${FTP_USER.username} / ${FTP_USER.password}이다.

[과제]
1. HQ-R1에서 장비의 저장소(flash:, nvram:)와 그 안의 파일을 확인한다.
2. HQ-R1, HQ-D1, HQ-A1의 running-config를 NOC-SRV에 TFTP로 올린다.
3. BS-R1에 FTP 계정을 설정하고 running-config를 NOC-SRV에 FTP로 올린다.
4. HQ-A1의 startup-config와 running-config를 비교해 다른 줄을 적는다.
5. HQ-A1 복원 시험: startup-config를 지우고, NOC-SRV의 HQ-A1 백업 파일을 startup-config로 내려받은 뒤 재시작한다. 재시작할 때 설정을 저장하겠냐고 물으면 저장하지 않는다(저장하면 지금의 running-config가 내려받은 파일을 덮어쓴다).
6. 재시작한 HQ-A1이 VLAN, 관리 주소, 기본 게이트웨이, 사용자 포트를 되찾았는지 확인한다.

[확인]
- dir nvram:, show flash: 로 저장소를 본다.
- NOC-SRV 창의 TFTP 탭과 FTP 탭에서 파일 목록과 내용을 본다.
- HQ-A1에서 show startup-config, 재시작 후 show running-config, HQ-A1 → NOC-SRV ping, HQ-PC1 → NOC-SRV ping.`,
  build(L) {
    buildOps(L);
    // last month's change was never saved: the startup-config still has the old gateway and no user port VLAN
    L.cfg('HQ-A1', 'ip default-gateway 10.20.99.254\ninterface FastEthernet0/11\n no switchport access vlan 10');
    L.exec('HQ-A1', ['copy running-config startup-config', '']);
    L.cfg('HQ-A1', 'ip default-gateway 10.20.99.1\ninterface FastEthernet0/11\n switchport access vlan 10');
  },
  checks: [
    { id: 'bk-hqr1', title: `HQ-R1 백업(${bk('HQ-R1')}, TFTP)`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: bk('HQ-R1'), match: '^hostname HQ-R1$' },
    { id: 'bk-hqd1', title: `HQ-D1 백업(${bk('HQ-D1')}, TFTP)`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: bk('HQ-D1'), match: '^hostname HQ-D1$' },
    { id: 'bk-hqa1', title: `HQ-A1 백업(${bk('HQ-A1')}, TFTP, 지금의 running-config)`, points: 2, type: 'tftpFile', device: 'NOC-SRV', file: bk('HQ-A1'), match: '^hostname HQ-A1$[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'ftp-user', title: 'BS-R1 FTP 계정 설정', points: 1, type: 'config', device: 'BS-R1', match: `^ip ftp username ${FTP_USER.username}$` },
    { id: 'bk-bsr1', title: `BS-R1 백업(${bk('BS-R1')}, FTP)`, points: 3, type: 'tftpFile', service: 'ftp', device: 'NOC-SRV', file: bk('BS-R1'), match: '^hostname BS-R1$' },
    { id: 'rs-startup', title: 'HQ-A1 startup-config 복원(게이트웨이·사용자 포트)', points: 3, type: 'show', device: 'HQ-A1', command: 'show startup-config', match: '^interface FastEthernet0/11\\n switchport access vlan 10$[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'rs-saved', title: 'HQ-A1 running-config와 startup-config 일치', points: 2, type: 'saved', device: 'HQ-A1' },
    { id: 'rs-gw', title: 'HQ-A1 → NOC-SRV (관리 주소·게이트웨이)', points: 1, type: 'ping', from: 'HQ-A1', to: NOC },
    { id: 'rs-user', title: 'HQ-PC1 → NOC-SRV (사용자 포트 VLAN 10)', points: 1, type: 'ping', from: 'HQ-PC1', to: NOC },
  ],
  solution: {
    steps: [
      { device: 'HQ-R1', exec: ['dir nvram:', 'show flash:'] },
      { device: 'HQ-R1', exec: ['copy running-config tftp:', NOC, bk('HQ-R1')] },
      { device: 'HQ-D1', exec: ['copy running-config tftp:', NOC, bk('HQ-D1')] },
      { device: 'HQ-A1', exec: ['copy running-config tftp:', NOC, bk('HQ-A1')] },
      { device: 'BS-R1', config: `ip ftp username ${FTP_USER.username}\nip ftp password ${FTP_USER.password}` },
      { device: 'BS-R1', exec: ['copy running-config ftp:', NOC, bk('BS-R1')] },
      { device: 'HQ-A1', exec: ['write erase', ''] },
      { device: 'HQ-A1', exec: ['copy tftp: startup-config', NOC, bk('HQ-A1'), ''] },
      { device: 'HQ-A1', exec: ['reload', 'no', ''] },
    ],
  },
};

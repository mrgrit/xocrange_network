// NF 2-1: TFTP 설정 백업·복원과 IOS 업그레이드
const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  id: 'nf-02a-backup-upgrade',
  title: 'NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드',
  track: 'NF 운영',
  level: 2,
  minutes: 40,
  topics: ['TFTP', 'copy running-config tftp:', 'copy tftp: flash:', 'boot system', 'show flash:', 'show version', 'reload', 'ACL'],
  task: `[상황] 누리마켓 부산 물류센터 라우터 BR1의 IOS를 15.1(4)M4에서 15.5(3)M4a로 올린다. 작업 전후의 설정은 본사 서버 대역의 TFTP 서버 SRV에 보관한다. 본사 라우터 HQ는 서버 대역으로 들어가는 트래픽을 ACL DC-OUT으로 제한하고 있어서, 지금은 부산에서 SRV로 TFTP 전송이 되지 않는다. 주소와 경로는 모두 설정되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BR1 | Gi0/0 | 10.255.0.1/30 | HQ 쪽 |
| BR1 | Gi0/1 | 10.30.10.1/24 | 부산 LAN |
| HQ | Gi0/0 | 10.255.0.2/30 | BR1 쪽 |
| HQ | Gi0/1 | 10.20.100.1/24 | 본사 서버 대역, DC-OUT(out) 적용 |
| SW-BR | Vlan1 | 10.30.10.2/24, GW .1 | 부산 스위치 관리 주소 |
| SRV | | 10.20.100.10/24, GW .1 | TFTP 서버 |

[SRV의 TFTP 파일]
- ${NEW} (108,140,024 바이트): 새 IOS 이미지
- BR1-update.cfg: 본사가 배포한 공통 설정(도메인 이름, NTP 서버, Syslog 서버)
- 그 밖의 IOS 이미지

[과제]
1. HQ의 DC-OUT에 부산 쪽 대역(10.255.0.0/30, 10.30.10.0/24)에서 SRV(10.20.100.10)로 가는 UDP를 허용하는 항목을 deny 항목 앞에 넣는다. TFTP는 첫 요청만 UDP 69로 보내고 파일 데이터는 양쪽이 고른 임시 포트로 주고받는다. 목적지 포트를 69로 한정하면 전송이 끝나지 않는다.
2. 작업 전 백업: BR1의 running-config를 SRV에 BR1-confg 라는 이름으로 올린다. SW-BR의 startup-config를 SRV에 SW-BR-confg 라는 이름으로 올린다.
3. 새 IOS 이미지를 SRV에서 BR1의 flash로 내려받는다. 기존 이미지는 지우지 않는다.
4. BR1-update.cfg를 BR1의 running-config에 합친다.
5. BR1이 새 이미지로 부팅하도록 boot system을 설정한다. 새 이미지를 읽지 못할 때를 대비해 기존 이미지(${OLD})를 두 번째 boot system으로 둔다.
6. 설정을 저장하고 BR1을 재시작한다. 부팅할 때 읽는 boot system은 startup-config에 있는 것이다.
7. 작업 후 백업: 재시작한 BR1의 running-config를 SRV에 BR1-after.cfg 라는 이름으로 올린다.

[확인]
- show flash: 로 두 이미지와 남은 용량을 본다.
- 재시작 후 show version에서 Version 15.5(3)M4a와 System image file을 확인한다.
- SRV 창의 TFTP 탭에서 올라온 파일과 내용을 확인한다.`,
  build(L) {
    L.dev('router', 'BR1', 360, 300);
    L.dev('router', 'HQ', 620, 300);
    L.dev('switch', 'SW-DC', 860, 300);
    L.dev('server', 'SRV', 1060, 300);
    L.dev('switch', 'SW-BR', 360, 480);
    L.link('BR1', 'Gi0/0', 'HQ', 'Gi0/0');
    L.link('HQ', 'Gi0/1', 'SW-DC', 'Gi0/1');
    L.link('SRV', 'Fa0', 'SW-DC', 'Fa0/1');
    L.link('BR1', 'Gi0/1', 'SW-BR', 'Gi0/1');
    L.cfg('BR1', `hostname BR1
      interface GigabitEthernet0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.255.0.2`);
    L.cfg('HQ', `hostname HQ
      interface GigabitEthernet0/0
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.100.1 255.255.255.0
      ip access-group DC-OUT out
      no shutdown
      ip route 10.30.10.0 255.255.255.0 10.255.0.1
      ip access-list extended DC-OUT
      10 permit tcp any host 10.20.100.10 eq www
      20 permit icmp any any
      30 deny ip any any`);
    L.cfg('SW-BR', `hostname SW-BR
      interface Vlan1
      ip address 10.30.10.2 255.255.255.0
      no shutdown
      ip default-gateway 10.30.10.1`);
    L.cfg('SW-DC', 'hostname SW-DC');
    for (const id of ['BR1', 'HQ', 'SW-BR', 'SW-DC']) L.exec(id, ['copy running-config startup-config', '']);
    L.host('SRV', { ip: '10.20.100.10/24', gw: '10.20.100.1' });
    L.server('SRV', { tftp: { files: [{ name: 'BR1-update.cfg', content: 'ip domain-name bs.nurimarket.example\nntp server 10.20.100.10\nlogging host 10.20.100.10\n' }] } });
  },
  checks: [
    { id: 'acl', title: 'HQ DC-OUT에 SRV 행 UDP 허용', points: 1, type: 'show', device: 'HQ', command: 'show access-lists DC-OUT', match: 'permit udp .*10\\.20\\.100\\.10' },
    { id: 'bk-br1', title: 'BR1 running-config 백업(BR1-confg)', points: 2, type: 'tftpFile', device: 'SRV', file: 'BR1-confg', match: '^hostname BR1$' },
    { id: 'bk-sw', title: 'SW-BR startup-config 백업(SW-BR-confg)', points: 2, type: 'tftpFile', device: 'SRV', file: 'SW-BR-confg', match: '^hostname SW-BR$' },
    { id: 'img-new', title: 'BR1 flash에 새 IOS 이미지', points: 2, type: 'flashFile', device: 'BR1', file: NEW },
    { id: 'img-old', title: '기존 IOS 이미지 유지', points: 1, type: 'flashFile', device: 'BR1', file: OLD },
    { id: 'merge-domain', title: 'BR1-update.cfg 병합(도메인 이름)', points: 1, type: 'config', device: 'BR1', match: '^ip domain-name bs\\.nurimarket\\.example$' },
    { id: 'merge-ntp', title: 'BR1-update.cfg 병합(NTP·Syslog)', points: 1, type: 'config', device: 'BR1', match: '^logging host 10\\.20\\.100\\.10$[\\s\\S]*^ntp server 10\\.20\\.100\\.10$' },
    { id: 'boot-order', title: 'boot system 순서(새 이미지, 기존 이미지)', points: 2, type: 'config', device: 'BR1', match: `^boot system flash:${esc(NEW)}\\nboot system flash:${esc(OLD)}$` },
    { id: 'saved', title: '병합한 설정을 startup-config에 저장', points: 1, type: 'show', device: 'BR1', command: 'show startup-config', match: '^ip domain-name bs\\.nurimarket\\.example$' },
    { id: 'version', title: '재시작 후 15.5(3)M4a로 동작', points: 3, type: 'show', device: 'BR1', command: 'show version', match: `Version 15\\.5\\(3\\)M4a[\\s\\S]*System image file is "flash:${esc(NEW)}"` },
    { id: 'bk-after', title: '작업 후 백업(BR1-after.cfg)', points: 2, type: 'tftpFile', device: 'SRV', file: 'BR1-after.cfg', match: `^boot system flash:${esc(NEW)}$[\\s\\S]*^ip domain-name bs\\.nurimarket\\.example$` },
  ],
  solution: {
    steps: [
      { device: 'HQ', config: `ip access-list extended DC-OUT
        15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10
        16 permit udp 10.30.10.0 0.0.0.255 host 10.20.100.10` },
      { device: 'BR1', exec: ['copy running-config tftp:', '10.20.100.10', ''] },
      { device: 'SW-BR', exec: ['copy startup-config tftp:', '10.20.100.10', ''] },
      { device: 'BR1', exec: ['copy tftp: flash:', '10.20.100.10', NEW, ''] },
      { device: 'BR1', exec: ['copy tftp: running-config', '10.20.100.10', 'BR1-update.cfg', ''] },
      { device: 'BR1', config: `boot system flash:${NEW}
        boot system flash:${OLD}` },
      { device: 'BR1', exec: ['copy running-config startup-config', ''] },
      { device: 'BR1', exec: ['reload', ''] },
      { device: 'BR1', exec: ['copy running-config tftp:', '10.20.100.10', 'BR1-after.cfg'] },
    ],
  },
};

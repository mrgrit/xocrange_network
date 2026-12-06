// NH 7-1: 직원 무선을 WPA2-PSK에서 WPA2-Enterprise(RADIUS)로 — 자율형 AP, 서버 AAA, 퇴사자 노트북 차단
// 엔진 메모: 무선 보안은 개방·WPA2-PSK·WPA2-Enterprise 세 가지, Enterprise는 사용자 이름·암호를 RADIUS로 확인하는 데까지
// 흉내 낸다(EAP 방식·인증서 없음). AP·노트북·서버 AAA는 설정 창(GUI)으로 한다.
export default {
  id: 'nh-07a-wlan-enterprise',
  title: 'NH 7-1 — 직원 무선을 WPA2-Enterprise로',
  track: 'NH 보안',
  level: 2,
  minutes: 40,
  topics: ['WPA2-PSK 운영 위험', 'WPA2-Enterprise', '802.1X 세 역할', 'RADIUS 클라이언트', '자율형 AP', '사용자별 계정', '퇴사자 차단'],
  task: `[상황] 보안 감사 보고서의 지적 16번. 부산 물류센터 직원 무선 NURI-BS가 공유 암호(WPA2-PSK) 하나를 쓰는데, 그 암호가 지난달 퇴사한 직원의 노트북 OLD-NB에도 저장되어 있어 지금도 접속된다. 공유 암호를 바꿔도 직원 모두에게 다시 알려야 하고, 누가 접속했는지도 알 수 없다. NURI-BS를 사용자마다 계정으로 인증하는 WPA2-Enterprise로 바꾼다. 인증 서버(RADIUS)는 서버 대역의 BS-SRV가 맡는다.
BS-R1과 BS-SW는 이미 설정되어 있다. AP1, 노트북, BS-SRV는 장비를 더블클릭해 여는 설정 창에서 구성한다. OLD-NB는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BS-R1 | Gi0/0 | 10.30.10.1/24 | 직원 LAN, DHCP 풀 BS-STAFF |
| BS-R1 | Gi0/1 | 10.30.100.1/24 | 서버 대역 |
| BS-SRV | Fa0 | 10.30.100.10/24, GW .1 | RADIUS(AAA) 서버 |
| AP1 | 관리 주소 | 10.30.10.5/24, GW .1 | 자율형 AP, BS-SW Fa0/1 |
| BS-NB1, BS-NB2 | 무선 | DHCP | 직원 노트북 |
| OLD-NB | 무선 | DHCP | 퇴사자 노트북(옛 공유 암호 저장) |

[계정]
| 항목 | 값 |
|---|---|
| RADIUS 공유 비밀(AP1 ↔ BS-SRV) | Nuri#Rad26 |
| 직원 계정 | choi / Choi#2026 (BS-NB1), jung / Jung#2026 (BS-NB2) |

[과제]
1. AP1 설정 창에서 NURI-BS의 지금 보안 방식을 확인한다.
2. BS-SRV의 AAA 서비스를 켜고 RADIUS 클라이언트 AP1(관리 주소 10.30.10.5, 공유 비밀 Nuri#Rad26)과 직원 계정 choi, jung을 등록한다. 퇴사자 계정은 만들지 않는다.
3. AP1의 NURI-BS를 WPA2-Enterprise로 바꾸고, RADIUS 서버 10.30.100.10과 공유 비밀을 넣는다.
4. BS-NB1은 choi, BS-NB2는 jung 계정으로 NURI-BS(WPA2-Enterprise)에 다시 연결하게 무선 설정을 바꾼다. IP 설정은 DHCP 그대로 둔다.
5. OLD-NB가 더는 연결되지 않는지 확인한다.

[확인]
- AP1 설정 창의 클라이언트 목록, BS-NB1에서 netsh wlan show interfaces (Authentication WPA2-Enterprise)
- BS-NB1·BS-NB2에서 ipconfig와 BS-SRV(10.30.100.10) ping
- OLD-NB에서 netsh wlan show interfaces (연결 안 됨)`,
  build(L) {
    L.dev('router', 'BS-R1', 460, 80);
    L.dev('server', 'BS-SRV', 760, 80);
    L.dev('switch', 'BS-SW', 460, 240);
    L.dev('ap', 'AP1', 460, 400);
    L.dev('laptop', 'BS-NB1', 340, 540);
    L.dev('laptop', 'BS-NB2', 480, 560);
    L.dev('laptop', 'OLD-NB', 620, 540);
    L.link('BS-R1', 'Gi0/0', 'BS-SW', 'Gi0/1');
    L.link('BS-R1', 'Gi0/1', 'BS-SRV', 'Fa0');
    L.link('AP1', 'Gi0', 'BS-SW', 'Fa0/1');
    L.cfg('BS-SW', 'hostname BS-SW');
    L.cfg('BS-R1', `hostname BS-R1
      interface GigabitEthernet0/0
      ip address 10.30.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.30.100.1 255.255.255.0
      no shutdown
      ip dhcp excluded-address 10.30.10.1 10.30.10.20
      ip dhcp pool BS-STAFF
      network 10.30.10.0 255.255.255.0
      default-router 10.30.10.1`);
    L.host('BS-SRV', { ip: '10.30.100.10/24', gw: '10.30.100.1' });
    L.wifi('AP1', { mgmt: { mode: 'static', ip: '10.30.10.5/24', gateway: '10.30.10.1' }, ssids: [{ ssid: 'NURI-BS', security: 'wpa2-psk', psk: 'Busan2024!' }] });
    for (const nb of ['BS-NB1', 'BS-NB2', 'OLD-NB']) {
      L.wifi(nb, { ssid: 'NURI-BS', security: 'wpa2-psk', psk: 'Busan2024!' });
      L.host(nb, { dhcp: true });
    }
  },
  checks: [
    { id: 'ap-ent', title: 'AP1 NURI-BS: WPA2-Enterprise', points: 2, type: 'wireless', device: 'AP1', ssid: 'NURI-BS', security: 'wpa2-ent' },
    { id: 'nb1', title: 'BS-NB1 NURI-BS 연결(WPA2-Enterprise, RADIUS 인증)', points: 3, type: 'wireless', device: 'BS-NB1', ssid: 'NURI-BS', ap: 'AP1', security: 'wpa2-ent' },
    { id: 'nb2', title: 'BS-NB2 NURI-BS 연결(WPA2-Enterprise)', points: 2, type: 'wireless', device: 'BS-NB2', ssid: 'NURI-BS', ap: 'AP1', security: 'wpa2-ent' },
    { id: 'old', title: '퇴사자 OLD-NB는 연결되지 않음', points: 3, type: 'wireless', device: 'OLD-NB', expect: false },
    { id: 'clients', title: 'AP1 NURI-BS 연결 단말 2대', points: 1, type: 'wireless', device: 'AP1', ssid: 'NURI-BS', clients: 2 },
    { id: 'nb1-ip', title: 'BS-NB1 DHCP 주소(10.30.10.0/24)', points: 1, type: 'hostIp', device: 'BS-NB1', dhcp: true, subnet: '10.30.10.0/24' },
    { id: 'nb2-ip', title: 'BS-NB2 DHCP 주소(10.30.10.0/24)', points: 1, type: 'hostIp', device: 'BS-NB2', dhcp: true, subnet: '10.30.10.0/24' },
    { id: 'nb1-srv', title: 'BS-NB1 → BS-SRV', points: 1, type: 'ping', from: 'BS-NB1', to: '10.30.100.10' },
    { id: 'nb2-srv', title: 'BS-NB2 → BS-SRV', points: 1, type: 'ping', from: 'BS-NB2', to: '10.30.100.10' },
  ],
  solution: {
    wireless: {
      AP1: { ssids: [{ ssid: 'NURI-BS', security: 'wpa2-ent' }], radius: { ip: '10.30.100.10', secret: 'Nuri#Rad26' } },
      'BS-NB1': { ssid: 'NURI-BS', security: 'wpa2-ent', user: 'choi', password: 'Choi#2026' },
      'BS-NB2': { ssid: 'NURI-BS', security: 'wpa2-ent', user: 'jung', password: 'Jung#2026' },
    },
    servers: {
      'BS-SRV': { aaa: { clients: [{ name: 'AP1', ip: '10.30.10.5', key: 'Nuri#Rad26', proto: 'radius' }], users: [{ username: 'choi', password: 'Choi#2026' }, { username: 'jung', password: 'Jung#2026' }] } },
    },
  },
};

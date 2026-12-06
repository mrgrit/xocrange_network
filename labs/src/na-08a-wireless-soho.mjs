// NA 8-1: SOHO 무선 공유기 — WPA2-PSK, LAN DHCP, NAT(PAT)
export default {
  id: 'na-08a-wireless-soho',
  title: 'NA 8-1 — 무선 공유기(SOHO) WPA2-PSK와 DHCP',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 30,
  topics: ['무선 공유기', 'SSID', 'WPA2-PSK', '채널', 'DHCP 범위', 'NAT(PAT)', 'netsh wlan'],
  task: `[상황] 갓 창업한 누리마켓 사무실(평면망 10.20.10.0/24)에 무선 공유기 WR1을 새로 들였다. WR1의 인터넷(WAN) 포트는 ISP 라우터에 연결되어 있고, ISP가 DHCP로 공인 주소를 준다. 사무실 LAN은 사설 주소를 쓰고 WR1이 주소 변환(NAT)을 한다. 노트북 두 대(Laptop1, Laptop2)는 무선으로, 데스크톱 PC1은 WR1의 LAN 포트(Ethernet1)에 케이블로 연결된다. 인터넷 쪽에는 웹·DNS 서버 WEB이 있다. ISP, WEB과 옆집 노트북 NEIGHBOR는 수정하지 않는다.

WR1·노트북은 장비를 더블클릭해 여는 설정 창에서 구성한다. WR1은 공장 초기값(SSID Default, 보안 없음, LAN 192.168.0.1/24)인 상태다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| ISP | Gi0/0 | 203.0.113.1/29 | WR1 WAN 쪽, DHCP 풀 SUBSCRIBER 운영 |
| ISP | Gi0/1 | 203.0.113.65/26 | 인터넷 쪽 |
| WEB | Fa0 | 203.0.113.80/26, GW 203.0.113.65 | 웹, DNS(www.nurimarket.example) |
| WR1 | 인터넷(WAN) | DHCP | ISP가 할당 |
| WR1 | LAN | 10.20.10.1/24 | 노트북·PC의 기본 게이트웨이 |
| Laptop1, Laptop2, PC1 | | DHCP | 10.20.10.100부터 |

[과제]
1. WR1의 인터넷 연결 방식은 DHCP로 둔다.
2. WR1의 LAN 주소를 10.20.10.1/24로 바꾼다.
3. WR1의 DHCP 서버를 켜고, 시작 주소 10.20.10.100, 사용자 수 20 이상(값은 자유), DNS 서버 203.0.113.80으로 설정한다.
4. WR1의 NAT를 켠다(WAN 주소 하나로 PAT).
5. WR1 무선을 다음과 같이 설정한다: SSID NURIMARKET-OFFICE, 보안 WPA2-PSK, 암호 NuriOffice2026!, 채널 11.
6. Laptop1, Laptop2의 무선 설정에서 SSID NURIMARKET-OFFICE에 WPA2-PSK 암호로 연결하고, IP 설정을 DHCP로 바꾼다.
7. PC1의 IP 설정을 DHCP로 바꾼다.

[확인]
- 노트북 명령 프롬프트에서 netsh wlan show interfaces로 State connected, SSID, Authentication WPA2-Personal, Channel 11을 확인한다.
- ipconfig /all에서 주소가 10.20.10.100 이후이고 DNS가 203.0.113.80 인지 본다.
- 노트북에서 ping www.nurimarket.example이 되는지 확인한다.
- NEIGHBOR(보안 없음으로 같은 SSID를 찾는 노트북)는 연결되지 않아야 한다. WR1 설정 창의 "클라이언트" 탭에서 연결된 장비를 확인한다.`,
  build(L) {
    L.dev('server', 'WEB', 120, 110);
    L.dev('router', 'ISP', 360, 110);
    L.dev('wrouter', 'WR1', 600, 110);
    L.dev('pc', 'PC1', 430, 330);
    L.dev('laptop', 'Laptop1', 580, 360);
    L.dev('laptop', 'Laptop2', 760, 330);
    L.dev('laptop', 'NEIGHBOR', 940, 260);
    L.link('WEB', 'Fa0', 'ISP', 'Gi0/1');
    L.link('ISP', 'Gi0/0', 'WR1', 'Internet0');
    L.link('PC1', 'Fa0', 'WR1', 'Ethernet1');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.248
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.65 255.255.255.192
      no shutdown
      ip dhcp pool SUBSCRIBER
      network 203.0.113.0 255.255.255.248
      default-router 203.0.113.1
      dns-server 203.0.113.80`);
    L.host('WEB', { ip: '203.0.113.80/26', gw: '203.0.113.65' });
    L.server('WEB', { http: true, dns: [{ name: 'www.nurimarket.example', value: '203.0.113.80' }] });
    L.wifi('NEIGHBOR', { ssid: 'NURIMARKET-OFFICE', security: 'open' });
    L.host('NEIGHBOR', { dhcp: true });
  },
  checks: [
    { id: 'ssid', title: 'WR1 SSID NURIMARKET-OFFICE, WPA2-PSK, 채널 11', points: 2, type: 'wireless', device: 'WR1', ssid: 'NURIMARKET-OFFICE', security: 'wpa2-psk', channel: 11 },
    { id: 'l1-assoc', title: 'Laptop1이 WR1의 NURIMARKET-OFFICE에 WPA2-PSK로 연결', points: 2, type: 'wireless', device: 'Laptop1', ssid: 'NURIMARKET-OFFICE', ap: 'WR1', security: 'wpa2-psk' },
    { id: 'l2-assoc', title: 'Laptop2가 NURIMARKET-OFFICE에 연결', points: 2, type: 'wireless', device: 'Laptop2', ssid: 'NURIMARKET-OFFICE', ap: 'WR1', security: 'wpa2-psk' },
    { id: 'l1-ip', title: 'Laptop1 DHCP 주소(10.20.10.0/24)', points: 1, type: 'hostIp', device: 'Laptop1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'l2-ip', title: 'Laptop2 DHCP 주소(10.20.10.0/24)', points: 1, type: 'hostIp', device: 'Laptop2', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'pc1-ip', title: 'PC1 DHCP 주소(10.20.10.0/24)', points: 1, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '10.20.10.0/24' },
    { id: 'range', title: 'DHCP 범위가 10.20.10.100 부터', points: 1, type: 'show', device: 'Laptop1', command: 'ipconfig', match: 'IPv4 Address[. ]*: 10\\.20\\.10\\.(1\\d\\d|2[0-4]\\d|25[0-4])$' },
    { id: 'dns', title: 'Laptop1 → www.nurimarket.example (DHCP로 받은 DNS)', points: 2, type: 'show', device: 'Laptop1', command: 'ping www.nurimarket.example', match: 'Reply from 203\\.0\\.113\\.80' },
    { id: 'l2-web', title: 'Laptop2 → WEB(인터넷, NAT)', points: 2, type: 'ping', from: 'Laptop2', to: '203.0.113.80' },
    { id: 'pc1-web', title: 'PC1 → WEB(유선 LAN, NAT)', points: 1, type: 'ping', from: 'PC1', to: '203.0.113.80' },
    { id: 'neighbor', title: '보안 없는 NEIGHBOR는 연결되지 않음', points: 1, type: 'wireless', device: 'NEIGHBOR', expect: false },
  ],
  solution: {
    wireless: {
      WR1: {
        wan: { mode: 'dhcp' },
        lan: { ip: '10.20.10.1/24' },
        dhcp: { enabled: true, start: '10.20.10.100', count: 50, dns: '203.0.113.80' },
        nat: true,
        radio: { enabled: true, ssid: 'NURIMARKET-OFFICE', security: 'wpa2-psk', psk: 'NuriOffice2026!', channel: 11 },
      },
      Laptop1: { ssid: 'NURIMARKET-OFFICE', security: 'wpa2-psk', psk: 'NuriOffice2026!' },
      Laptop2: { ssid: 'NURIMARKET-OFFICE', security: 'wpa2-psk', psk: 'NuriOffice2026!' },
    },
    hosts: { Laptop1: { dhcp: true }, Laptop2: { dhcp: true }, PC1: { dhcp: true } },
  },
};

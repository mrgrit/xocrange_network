// NC 6-1: BGP 경로 제어 — local-preference, weight, AS-path prepend
export default {
  id: 'nc-06a-bgp-path-control',
  title: 'NC 6-1 — BGP 경로 제어: local-preference·weight·AS-path prepend',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 50,
  topics: ['멀티홈', 'local-preference', 'weight', 'AS-path prepend', 'route-map', 'BGP 최적 경로 선택'],
  task: `[상황] 누리마켓(AS 64500)은 두 사업자에 이중으로 연결되어 있다. R1은 ISP1(XA, AS 64501), R2는 ISP2(XB, AS 64502)에 붙어 있다.
BGP 이웃과 network 광고는 이미 되어 있어 통신은 되지만, 경로가 정책과 다르다. ISP 라우터 XA, XB는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| R1 | Gi0/0 (XA) / Gi0/1 (R2) | 203.0.113.2/30, 10.255.0.1/30 |
| R1 | Gi0/2 (본사 공인 대역) | 192.0.2.1/25 |
| R2 | Gi0/0 (XB) / Gi0/1 (R1) | 198.51.100.2/30, 10.255.0.2/30 |
| R2 | Gi0/2 (데이터센터 공인 대역) | 192.0.2.129/25 |
| XA (AS 64501) | Gi0/0 (R1) / Gi0/1 (XB) / Lo1 | 203.0.113.1/30, 203.0.113.5/30, 203.0.113.65/26 |
| XB (AS 64502) | Gi0/0 (R2) / Gi0/1 (XA) / Gi0/2 (WEB) | 198.51.100.1/30, 203.0.113.6/30, 198.51.100.65/26 |
| PC-HQ | 본사 PC | 192.0.2.10/25, GW 192.0.2.1 |
| PC-LAB | 데이터센터 PC | 192.0.2.140/25, GW 192.0.2.129 |
| WEB | XB의 웹 서버 | 198.51.100.80/26, GW 198.51.100.65 |

[정책]
1. 나가는 트래픽(outbound): 회사 전체가 ISP1을 우선 쓴다. R1에서 XA 로부터 받는 모든 경로의 local-preference를 200으로 올린다(route-map 이름 FROM-ISPA).
2. 예외: 데이터센터 대역을 가진 R2는 자신이 직접 받은 ISP2 경로를 우선한다. R2에서 XB 이웃에 weight 300을 준다.
3. 들어오는 트래픽(inbound): 외부에서 누리마켓으로 들어올 때 ISP1을 우선 타게 한다. R2가 XB로 광고하는 경로에 자기 AS를 두 번 더 붙인다(route-map 이름 PREPEND-ISPB).
4. 정책을 넣은 뒤 필요하면 clear ip bgp *로 다시 계산한다.

[확인]
- R1·R2의 show ip bgp에서 최적 경로(>)와 LocPrf·Weight·Path
- XB의 show ip bgp에서 누리마켓 대역의 최적 경로가 XA 경유(64501 64500)인지, 직접 경로에 64500이 세 번 보이는지
- PC-HQ·PC-LAB에서 WEB으로 tracert`,
  build(L) {
    L.dev('router', 'XA', 250, 90);
    L.dev('router', 'XB', 650, 90);
    L.dev('server', 'WEB', 880, 90);
    L.dev('router', 'R1', 250, 300);
    L.dev('router', 'R2', 650, 300);
    L.dev('pc', 'PC-HQ', 250, 500);
    L.dev('pc', 'PC-LAB', 650, 500);
    L.link('R1', 'Gi0/0', 'XA', 'Gi0/0');
    L.link('R2', 'Gi0/0', 'XB', 'Gi0/0');
    L.link('XA', 'Gi0/1', 'XB', 'Gi0/1');
    L.link('XB', 'Gi0/2', 'WEB', 'Fa0');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/1');
    L.link('R1', 'Gi0/2', 'PC-HQ', 'Fa0');
    L.link('R2', 'Gi0/2', 'PC-LAB', 'Fa0');
    L.cfg('XA', `hostname XA
      interface g0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.5 255.255.255.252
      no shutdown
      interface lo1
      ip address 203.0.113.65 255.255.255.192
      router bgp 64501
      bgp router-id 203.0.113.65
      neighbor 203.0.113.2 remote-as 64500
      neighbor 203.0.113.6 remote-as 64502
      network 203.0.113.64 mask 255.255.255.192`);
    L.cfg('XB', `hostname XB
      interface g0/0
      ip address 198.51.100.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 203.0.113.6 255.255.255.252
      no shutdown
      interface g0/2
      ip address 198.51.100.65 255.255.255.192
      no shutdown
      router bgp 64502
      bgp router-id 198.51.100.65
      neighbor 198.51.100.2 remote-as 64500
      neighbor 203.0.113.5 remote-as 64501
      network 198.51.100.64 mask 255.255.255.192`);
    L.cfg('R1', `hostname R1
      interface g0/0
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/2
      ip address 192.0.2.1 255.255.255.128
      no shutdown
      router bgp 64500
      bgp router-id 10.0.20.1
      neighbor 203.0.113.1 remote-as 64501
      neighbor 10.255.0.2 remote-as 64500
      neighbor 10.255.0.2 next-hop-self
      network 192.0.2.0 mask 255.255.255.128`);
    L.cfg('R2', `hostname R2
      interface g0/0
      ip address 198.51.100.2 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.2 255.255.255.252
      no shutdown
      interface g0/2
      ip address 192.0.2.129 255.255.255.128
      no shutdown
      router bgp 64500
      bgp router-id 10.0.40.1
      neighbor 198.51.100.1 remote-as 64502
      neighbor 10.255.0.1 remote-as 64500
      neighbor 10.255.0.1 next-hop-self
      network 192.0.2.128 mask 255.255.255.128`);
    L.host('PC-HQ', { ip: '192.0.2.10/25', gw: '192.0.2.1' });
    L.host('PC-LAB', { ip: '192.0.2.140/25', gw: '192.0.2.129' });
    L.host('WEB', { ip: '198.51.100.80/26', gw: '198.51.100.65' });
  },
  checks: [
    { id: 'lp-r1', title: 'R1: 198.51.100.64/26 최적 경로가 XA(LocPrf 200)', points: 3, type: 'show', device: 'R1', command: 'show ip bgp', match: String.raw`\*>\s+198\.51\.100\.64/26\s+203\.0\.113\.1\s+(200\s+)?0 64501 64502 i` },
    { id: 'lp-r1-alt', title: 'R1: R2 경유 경로는 예비(*i)로 남음', points: 1, type: 'show', device: 'R1', command: 'show ip bgp', match: String.raw`^\s+\*\s?i\s+10\.255\.0\.2\s+0\s+100\s+0 64502 i` },
    { id: 'lp-r2', title: 'R2: iBGP로 받은 XA 경로의 LocPrf 200', points: 2, type: 'show', device: 'R2', command: 'show ip bgp', match: String.raw`\*>?\s?i\s+(203\.0\.113\.64/26\s+)?10\.255\.0\.1\s+0\s+200\s+0 64501 i$` },
    { id: 'weight-r2', title: 'R2: weight 300으로 XB 경로가 최적', points: 3, type: 'show', device: 'R2', command: 'show ip bgp', match: String.raw`\*>\s+203\.0\.113\.64/26\s+198\.51\.100\.1\s+300 64502 64501 i` },
    { id: 'weight-cfg', title: 'R2 neighbor weight 설정', points: 1, type: 'config', device: 'R2', match: String.raw`^ neighbor 198\.51\.100\.1 weight 300$` },
    { id: 'prepend-xb', title: 'XB: 데이터센터 대역 최적 경로가 XA 경유, 직접 경로는 prepend', points: 3, type: 'show', device: 'XB', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.128/25\s+203\.0\.113\.5\s+0 64501 64500 i\n\s+\*\s+198\.51\.100\.2\s+0\s+0 64500 64500 64500 i` },
    { id: 'xb-route', title: 'XB가 누리마켓 본사 대역도 XA로 보냄', points: 2, type: 'show', device: 'XB', command: 'show ip route 192.0.2.0', match: String.raw`\* 203\.0\.113\.5, via GigabitEthernet0/1` },
    { id: 'trace-hq', title: 'PC-HQ → WEB가 XA 경유', points: 2, type: 'show', device: 'PC-HQ', command: 'tracert 198.51.100.80', match: String.raw`^\s*2\s.*203\.0\.113\.1\s*\n\s*3\s.*203\.0\.113\.6` },
    { id: 'trace-lab', title: 'PC-LAB → WEB가 XB 직접', points: 2, type: 'show', device: 'PC-LAB', command: 'tracert 198.51.100.80', match: String.raw`^\s*2\s.*198\.51\.100\.1\s*\n\s*3\s.*198\.51\.100\.80` },
    { id: 'ping-hq', title: 'PC-HQ → WEB', points: 1, type: 'ping', from: 'PC-HQ', to: '198.51.100.80' },
    { id: 'ping-lab', title: 'PC-LAB → WEB', points: 1, type: 'ping', from: 'PC-LAB', to: '198.51.100.80' },
  ],
  solution: {
    config: {
      R1: `route-map FROM-ISPA permit 10
        set local-preference 200
        router bgp 64500
        neighbor 203.0.113.1 route-map FROM-ISPA in`,
      R2: `route-map PREPEND-ISPB permit 10
        set as-path prepend 64500 64500
        router bgp 64500
        neighbor 198.51.100.1 weight 300
        neighbor 198.51.100.1 route-map PREPEND-ISPB out`,
    },
  },
};

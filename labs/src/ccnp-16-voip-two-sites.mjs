// CCNP 16: 두 사이트 CUCME 를 VoIP dial-peer 로 잇기
export default {
  id: 'ccnp-16-voip-two-sites',
  title: 'CCNP 16 — 두 사이트 CUCME 와 VoIP dial-peer',
  track: 'CCNP',
  level: 3,
  minutes: 55,
  topics: ['telephony-service', 'DHCP 옵션 150', 'dial-peer voice voip', 'destination-pattern', 'session target', 'codec', 'OSPF'],
  task: `[상황] 본사(HQ)와 지사(BR)가 각자 라우터에서 CUCME 를 돌린다. 본사 내선은 1xxx, 지사 내선은 2xxx 이다. 두 라우터는 WAN 회선(Gi0/1)으로 직접 연결되어 있다. 스위치(음성 VLAN·트렁크)와 라우터 인터페이스 주소는 이미 설정되어 있다. 전화기는 PoE 로 전원을 받는다.

[주소]
| 장비 | 인터페이스 | 주소 | 용도 |
|---|---|---|---|
| HQ | Gi0/0.10 | 172.16.10.1/24 | 본사 데이터 VLAN 10 |
| HQ | Gi0/0.110 | 172.16.110.1/24 | 본사 음성 VLAN 110 |
| HQ | Gi0/1 | 10.0.12.1/30 | WAN |
| HQ | Lo0 | 10.255.0.1/32 | 통화 신호용 주소 |
| BR | Gi0/0.20 | 172.16.20.1/24 | 지사 데이터 VLAN 20 |
| BR | Gi0/0.120 | 172.16.120.1/24 | 지사 음성 VLAN 120 |
| BR | Gi0/1 | 10.0.12.2/30 | WAN |
| BR | Lo0 | 10.255.0.2/32 | 통화 신호용 주소 |

| 사이트 | 전화기 | 스위치 포트 | 내선 번호 |
|---|---|---|---|
| HQ | Phone-H1, Phone-H2 | SW-HQ Fa0/1, Fa0/2 | 1001, 1002 |
| BR | Phone-B1, Phone-B2 | SW-BR Fa0/1, Fa0/2 | 2001, 2002 |

[과제]
1. 각 라우터에 음성 대역 DHCP 풀을 만든다. 게이트웨이는 음성 서브인터페이스 주소, TFTP 서버(옵션 150)도 같은 주소로 한다. 음성 대역의 .1 ~ .9 는 나눠 주지 않는다.
2. 각 라우터에 telephony-service 를 켠다: 전화기 5대, 내선 5개까지 받고, SCCP 주소는 음성 서브인터페이스 주소(포트 2000)로 한다. 내선 1~5 를 자동으로 붙인다.
3. 내선을 만든다. HQ: ephone-dn 1 = 1001, ephone-dn 2 = 1002. BR: ephone-dn 1 = 2001, ephone-dn 2 = 2002.
4. 두 사이트의 음성 대역과 Lo0 이 서로 통하게 라우팅한다. OSPF(프로세스 1, 영역 0) 또는 정적 경로 중 하나를 쓴다.
5. HQ 에 VoIP dial-peer 를 만들어 2 로 시작하는 네 자리 번호를 BR 의 Lo0(10.255.0.2)으로 보낸다. BR 에도 1 로 시작하는 네 자리 번호를 HQ 의 Lo0(10.255.0.1)으로 보내는 dial-peer 를 만든다. 두 dial-peer 모두 코덱은 G.711 μ-law(g711ulaw)로 한다.

[확인]
- show ephone registered, show dial-peer voice summary, show ip route
- Phone-H1 에서 2001 로, Phone-B2 에서 1002 로 전화를 걸어 "연결됨"이 나오는지 본다.
- 한쪽 dial-peer 의 코덱을 지우면(기본값 g729r8) 통화가 어떻게 되는지 확인해 본다.`,
  build(L) {
    L.dev('router', 'HQ', 300, 100);
    L.dev('router', 'BR', 700, 100);
    L.dev('switch', 'SW-HQ', 300, 290);
    L.dev('switch', 'SW-BR', 700, 290);
    L.dev('phone', 'Phone-H1', 200, 470);
    L.dev('phone', 'Phone-H2', 400, 470);
    L.dev('phone', 'Phone-B1', 600, 470);
    L.dev('phone', 'Phone-B2', 800, 470);
    L.link('HQ', 'Gi0/1', 'BR', 'Gi0/1');
    L.link('HQ', 'Gi0/0', 'SW-HQ', 'Gi0/1');
    L.link('BR', 'Gi0/0', 'SW-BR', 'Gi0/1');
    L.link('Phone-H1', 'Switch', 'SW-HQ', 'Fa0/1');
    L.link('Phone-H2', 'Switch', 'SW-HQ', 'Fa0/2');
    L.link('Phone-B1', 'Switch', 'SW-BR', 'Fa0/1');
    L.link('Phone-B2', 'Switch', 'SW-BR', 'Fa0/2');
    const router = (name, d, v, wan, lo, third) => `hostname ${name}
      interface Loopback0
      ip address ${lo} 255.255.255.255
      interface GigabitEthernet0/0
      no shutdown
      interface GigabitEthernet0/0.${d}
      encapsulation dot1Q ${d}
      ip address 172.16.${third}.1 255.255.255.0
      interface GigabitEthernet0/0.${v}
      encapsulation dot1Q ${v}
      ip address 172.16.${v}.1 255.255.255.0
      interface GigabitEthernet0/1
      ip address ${wan} 255.255.255.252
      no shutdown`;
    L.cfg('HQ', router('HQ', 10, 110, '10.0.12.1', '10.255.0.1', 10));
    L.cfg('BR', router('BR', 20, 120, '10.0.12.2', '10.255.0.2', 20));
    const sw = (name, d, v) => `hostname ${name}
      vlan ${d}
      name DATA
      vlan ${v}
      name VOICE
      interface GigabitEthernet0/1
      switchport mode trunk
      interface range FastEthernet0/1 - 2
      switchport mode access
      switchport access vlan ${d}
      switchport voice vlan ${v}`;
    L.cfg('SW-HQ', sw('SW-HQ', 10, 110));
    L.cfg('SW-BR', sw('SW-BR', 20, 120));
  },
  checks: [
    { id: 'hq-opt150', title: 'HQ 음성 풀 옵션 150', points: 1, type: 'config', device: 'HQ', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 150 ip 172\\.16\\.110\\.1$' },
    { id: 'br-opt150', title: 'BR 음성 풀 옵션 150', points: 1, type: 'config', device: 'BR', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 150 ip 172\\.16\\.120\\.1$' },
    { id: 'h1', title: 'Phone-H1 HQ 등록(1001/1002)', points: 1, type: 'phone', device: 'Phone-H1', cme: 'HQ', number: ['1001', '1002'] },
    { id: 'h2', title: 'Phone-H2 HQ 등록(1001/1002)', points: 1, type: 'phone', device: 'Phone-H2', cme: 'HQ', number: ['1001', '1002'] },
    { id: 'b1', title: 'Phone-B1 BR 등록(2001/2002)', points: 1, type: 'phone', device: 'Phone-B1', cme: 'BR', number: ['2001', '2002'] },
    { id: 'b2', title: 'Phone-B2 BR 등록(2001/2002)', points: 1, type: 'phone', device: 'Phone-B2', cme: 'BR', number: ['2001', '2002'] },
    { id: 'lo', title: 'HQ → BR Lo0 도달', points: 1, type: 'ping', from: 'HQ', to: '10.255.0.2' },
    { id: 'voice-route', title: 'HQ 에 BR 음성 대역 경로', points: 1, type: 'route', device: 'HQ', prefix: '172.16.120.0/24' },
    { id: 'hq-dp', title: 'HQ dial-peer → 10.255.0.2', points: 2, type: 'config', device: 'HQ', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? session target ipv4:10\\.255\\.0\\.2$' },
    { id: 'br-dp', title: 'BR dial-peer → 10.255.0.1', points: 2, type: 'config', device: 'BR', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? session target ipv4:10\\.255\\.0\\.1$' },
    { id: 'hq-codec', title: 'HQ dial-peer 코덱 g711ulaw', points: 1, type: 'config', device: 'HQ', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? codec g711ulaw' },
    { id: 'br-codec', title: 'BR dial-peer 코덱 g711ulaw', points: 1, type: 'config', device: 'BR', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? codec g711ulaw' },
    { id: 'local', title: 'Phone-H1 → Phone-H2 (내선)', points: 1, type: 'call', from: 'Phone-H1', to: 'Phone-H2' },
    { id: 'h1-b1', title: 'Phone-H1 → Phone-B1 (사이트 간)', points: 3, type: 'call', from: 'Phone-H1', to: 'Phone-B1' },
    { id: 'b2-h2', title: 'Phone-B2 → Phone-H2 (사이트 간)', points: 3, type: 'call', from: 'Phone-B2', to: 'Phone-H2' },
  ],
  solution: {
    config: {
      HQ: `ip dhcp excluded-address 172.16.110.1 172.16.110.9
        ip dhcp pool VOICE-HQ
        network 172.16.110.0 255.255.255.0
        default-router 172.16.110.1
        option 150 ip 172.16.110.1
        telephony-service
        max-ephones 5
        max-dn 5
        ip source-address 172.16.110.1 port 2000
        auto assign 1 to 5
        create cnf-files
        ephone-dn 1
        number 1001
        ephone-dn 2
        number 1002
        router ospf 1
        router-id 10.255.0.1
        network 10.0.12.0 0.0.0.3 area 0
        network 10.255.0.1 0.0.0.0 area 0
        network 172.16.110.0 0.0.0.255 area 0
        passive-interface GigabitEthernet0/0.110
        dial-peer voice 10 voip
        destination-pattern 2...
        session target ipv4:10.255.0.2
        codec g711ulaw`,
      BR: `ip dhcp excluded-address 172.16.120.1 172.16.120.9
        ip dhcp pool VOICE-BR
        network 172.16.120.0 255.255.255.0
        default-router 172.16.120.1
        option 150 ip 172.16.120.1
        telephony-service
        max-ephones 5
        max-dn 5
        ip source-address 172.16.120.1 port 2000
        auto assign 1 to 5
        create cnf-files
        ephone-dn 1
        number 2001
        ephone-dn 2
        number 2002
        router ospf 1
        router-id 10.255.0.2
        network 10.0.12.0 0.0.0.3 area 0
        network 10.255.0.2 0.0.0.0 area 0
        network 172.16.120.0 0.0.0.255 area 0
        passive-interface GigabitEthernet0/0.120
        dial-peer voice 10 voip
        destination-pattern 1...
        session target ipv4:10.255.0.1
        codec g711ulaw`,
    },
  },
};

// CCNA 24: 음성 VLAN, DHCP 옵션 150, CUCME auto assign, IP 전화기 3대
export default {
  id: 'ccna-24-voip-cucme',
  title: 'CCNA 24 — 음성 VLAN과 CUCME 전화기 등록',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['switchport voice vlan', 'mls qos trust device cisco-phone', 'DHCP 옵션 150', 'telephony-service', 'ephone-dn', 'auto assign', 'IP 전화기'],
  task: `[상황] 사무실에 IP 전화기 3대(Phone1~3)를 들인다. 라우터 CME 가 통화 서버(Cisco Unified CME)와 DHCP 서버를 함께 맡는다. Phone1·Phone2 의 PC 포트에는 PC1·PC2 가 연결되어 있다. 전화기는 음성 VLAN, PC 는 데이터 VLAN 에 들어가야 한다. CME 의 서브인터페이스는 이미 설정되어 있고, PC 는 DHCP 로 설정되어 있다. 전화기는 PoE 로 전원을 받는다.

[주소]
| VLAN | 이름 | 대역 | 게이트웨이 (CME) |
|---|---|---|---|
| 10 | DATA | 10.24.10.0/24 | Gi0/0.10 10.24.10.1 |
| 100 | VOICE | 10.24.100.0/24 | Gi0/0.100 10.24.100.1 |

| 장비 | 포트 | 연결 |
|---|---|---|
| SW1 | Gi0/1 | CME Gi0/0 (트렁크) |
| SW1 | Fa0/1 | Phone1 Switch 포트 (Phone1 PC 포트 — PC1) |
| SW1 | Fa0/2 | Phone2 Switch 포트 (Phone2 PC 포트 — PC2) |
| SW1 | Fa0/3 | Phone3 Switch 포트 |

[과제]
1. SW1 에 VLAN 10(이름 DATA), VLAN 100(이름 VOICE)을 만든다.
2. SW1 Gi0/1 을 트렁크로 고정한다.
3. SW1 Fa0/1~Fa0/3 을 액세스 포트로 두고 데이터 VLAN 10, 음성 VLAN 100 을 지정한다. 전화기가 붙은 포트는 전화기를 감지했을 때만 CoS 를 신뢰하도록 설정한다.
4. CME 에서 두 대역의 .1 ~ .9 는 나눠 주지 않는다. DHCP 풀을 두 개 만든다: 데이터 대역(기본 게이트웨이 10.24.10.1), 음성 대역(기본 게이트웨이 10.24.100.1, TFTP 서버 옵션 150 = 10.24.100.1).
5. CME 에 telephony-service 를 켠다: 전화기 3대, 내선 3개를 받을 수 있게 하고, SCCP 주소는 10.24.100.1 포트 2000 으로 한다. 등록하는 전화기에 내선 1~3 을 자동으로 붙이고, 설정 파일을 만든다.
6. 내선(ephone-dn) 1, 2, 3 에 번호 1001, 1002, 1003 을 준다.

[확인]
- CME: show ephone registered, show telephony-service, show ip dhcp binding
- SW1: show interfaces fa0/1 switchport (Voice VLAN), show cdp neighbors (전화기), show power inline
- 전화기 창에서 다른 전화기 번호로 전화를 걸어 "연결됨"이 나오는지 본다.
- PC1 의 ipconfig 에서 주소가 10.24.10.0/24 대역인지 본다.`,
  build(L) {
    L.dev('router', 'CME', 500, 80);
    L.dev('switch', 'SW1', 500, 260);
    L.dev('phone', 'Phone1', 260, 440);
    L.dev('phone', 'Phone2', 500, 440);
    L.dev('phone', 'Phone3', 740, 440);
    L.dev('pc', 'PC1', 260, 610);
    L.dev('pc', 'PC2', 500, 610);
    L.link('CME', 'Gi0/0', 'SW1', 'Gi0/1');
    L.link('Phone1', 'Switch', 'SW1', 'Fa0/1');
    L.link('Phone2', 'Switch', 'SW1', 'Fa0/2');
    L.link('Phone3', 'Switch', 'SW1', 'Fa0/3');
    L.link('PC1', 'Fa0', 'Phone1', 'PC');
    L.link('PC2', 'Fa0', 'Phone2', 'PC');
    L.cfg('CME', `hostname CME
      interface GigabitEthernet0/0
      no shutdown
      interface GigabitEthernet0/0.10
      encapsulation dot1Q 10
      ip address 10.24.10.1 255.255.255.0
      interface GigabitEthernet0/0.100
      encapsulation dot1Q 100
      ip address 10.24.100.1 255.255.255.0`);
    L.cfg('SW1', 'hostname SW1');
    L.host('PC1', { dhcp: true });
    L.host('PC2', { dhcp: true });
  },
  checks: [
    { id: 'vlan-data', title: 'SW1 VLAN 10 DATA', points: 1, type: 'vlan', device: 'SW1', id: 10, name: 'DATA' },
    { id: 'vlan-voice', title: 'SW1 VLAN 100 VOICE', points: 1, type: 'vlan', device: 'SW1', id: 100, name: 'VOICE' },
    { id: 'trunk', title: 'SW1 Gi0/1 트렁크', points: 1, type: 'trunk', device: 'SW1', port: 'Gi0/1' },
    { id: 'voice-vlan', title: 'SW1 Fa0/3 음성 VLAN 100', points: 1, type: 'show', device: 'SW1', command: 'show interfaces fa0/3 switchport', match: '^Voice VLAN: 100\\b' },
    { id: 'qos-trust', title: 'SW1 Fa0/1 전화기 감지 시 신뢰', points: 1, type: 'config', device: 'SW1', match: '^interface FastEthernet0/1\\n(?: .*\\n)*? (mls qos trust device cisco-phone|auto qos voip cisco-phone)$' },
    { id: 'opt150', title: 'CME 음성 풀 옵션 150', points: 2, type: 'config', device: 'CME', match: '^ip dhcp pool \\S+\\n(?: .*\\n)*? option 150 ip 10\\.24\\.100\\.1$' },
    { id: 'src', title: 'CME SCCP 주소 10.24.100.1:2000', points: 1, type: 'config', device: 'CME', match: '^ ip source-address 10\\.24\\.100\\.1 port 2000$' },
    { id: 'auto', title: 'CME auto assign', points: 1, type: 'config', device: 'CME', match: '^ auto assign 1 to \\d+' },
    { id: 'ph1', title: 'Phone1 등록(1001~1003)', points: 2, type: 'phone', device: 'Phone1', cme: 'CME', number: ['1001', '1002', '1003'] },
    { id: 'ph2', title: 'Phone2 등록(1001~1003)', points: 2, type: 'phone', device: 'Phone2', cme: 'CME', number: ['1001', '1002', '1003'] },
    { id: 'ph3', title: 'Phone3 등록(1001~1003)', points: 2, type: 'phone', device: 'Phone3', cme: 'CME', number: ['1001', '1002', '1003'] },
    { id: 'ph1-ip', title: 'Phone1 음성 VLAN 주소', points: 1, type: 'hostIp', device: 'Phone1', dhcp: true, subnet: '10.24.100.0/24' },
    { id: 'pc1-ip', title: 'PC1 데이터 VLAN 주소(전화기 통과)', points: 2, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '10.24.10.0/24' },
    { id: 'pc2-ip', title: 'PC2 데이터 VLAN 주소(전화기 통과)', points: 1, type: 'hostIp', device: 'PC2', dhcp: true, subnet: '10.24.10.0/24' },
    { id: 'call12', title: 'Phone1 → Phone2 통화', points: 2, type: 'call', from: 'Phone1', to: 'Phone2' },
    { id: 'call23', title: 'Phone2 → Phone3 통화', points: 2, type: 'call', from: 'Phone2', to: 'Phone3' },
    { id: 'call31', title: 'Phone3 → Phone1 통화', points: 2, type: 'call', from: 'Phone3', to: 'Phone1' },
    { id: 'pc1-ping', title: 'PC1 → 게이트웨이', points: 1, type: 'ping', from: 'PC1', to: '10.24.10.1' },
  ],
  solution: {
    config: {
      SW1: `vlan 10
        name DATA
        vlan 100
        name VOICE
        interface GigabitEthernet0/1
        switchport mode trunk
        interface range FastEthernet0/1 - 3
        switchport mode access
        switchport access vlan 10
        switchport voice vlan 100
        mls qos trust cos
        mls qos trust device cisco-phone
        exit
        mls qos`,
      CME: `ip dhcp excluded-address 10.24.10.1 10.24.10.9
        ip dhcp excluded-address 10.24.100.1 10.24.100.9
        ip dhcp pool DATA
        network 10.24.10.0 255.255.255.0
        default-router 10.24.10.1
        ip dhcp pool VOICE
        network 10.24.100.0 255.255.255.0
        default-router 10.24.100.1
        option 150 ip 10.24.100.1
        telephony-service
        max-ephones 3
        max-dn 3
        ip source-address 10.24.100.1 port 2000
        auto assign 1 to 3
        create cnf-files
        ephone-dn 1
        number 1001
        ephone-dn 2
        number 1002
        ephone-dn 3
        number 1003`,
    },
  },
};

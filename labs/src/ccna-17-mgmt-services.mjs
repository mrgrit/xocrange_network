// CCNA 17: 관리 서비스 — NTP, Syslog, SNMP, CDP/LLDP, DNS
export default {
  id: 'ccna-17-mgmt-services',
  title: 'CCNA 17 — NTP·Syslog·SNMP·CDP/LLDP·DNS 관리 서비스',
  track: 'CCNA',
  level: 2,
  minutes: 40,
  topics: ['NTP', 'Syslog', 'logging trap', 'service timestamps', 'SNMP community', 'CDP', 'LLDP', 'DNS'],
  task: `[상황] 지사(OFFICE) 장비를 본사 관제 서버 NOC 에 붙인다. 시간은 NOC 의 NTP 로 맞추고, 로그는 NOC 로 보내며, 관제 시스템이 SNMP 로 읽을 수 있게 한다. 사용자 LAN 쪽으로는 장비 정보(CDP)를 내보내지 않는다. 주소와 경로는 모두 설정되어 있다. CENTER 라우터와 NOC 서버는 이미 준비되어 있다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| CENTER | Gi0/0 | 10.17.0.1/30 | OFFICE 쪽 |
| CENTER | Gi0/1 | 10.17.9.1/24 | 관제 대역 |
| NOC | | 10.17.9.20/24 | NTP·Syslog·DNS 서버 |
| OFFICE | Gi0/0 | 10.17.0.2/30 | CENTER 쪽 |
| OFFICE | Gi0/1 | 192.168.17.1/24 | 사용자 LAN |
| SW-OFF | Vlan1 | 192.168.17.2/24, GW .1 | 관리 주소 |
| PC-OPS | | 192.168.17.10/24, GW .1 | 운영자 PC |

NOC DNS 레코드: noc.dasan.lab → 10.17.9.20, office-gw.dasan.lab → 192.168.17.1

[과제]
1. NTP: OFFICE 와 SW-OFF 가 NOC(10.17.9.20)를 NTP 서버로 쓰게 한다.
2. Syslog: OFFICE 의 로그 타임스탬프를 밀리초까지 찍고(datetime msec), NOC 로 로그를 보낸다. 서버로 보내는 수준은 warnings 이하로 제한한다.
3. SNMP: OFFICE 에 읽기 전용 커뮤니티 NocRead 를 만들고, 위치 Dasan-Branch-2F, 담당자 noc-team 을 넣는다.
4. CDP/LLDP: OFFICE 의 사용자 LAN 인터페이스(Gi0/1)에서만 CDP 를 끈다. OFFICE 와 CENTER 에서 LLDP 를 켠다.
5. DNS: PC-OPS 의 DNS 서버를 NOC 로 지정하고, OFFICE 도 NOC 를 이름 서버로 쓰게 한다(ip domain-lookup, ip name-server).

[확인]
- show ntp status 로 stratum 2, 기준 10.17.9.20 에 동기화되었는지 본다(OFFICE, SW-OFF).
- show logging 에서 trap 수준과 로그 호스트를 확인한다.
- show snmp community, show cdp neighbors, show lldp neighbors 를 본다.
- PC-OPS 에서 ping noc.dasan.lab, OFFICE 에서 ping noc.dasan.lab 이 되는지 확인한다.`,
  build(L) {
    L.dev('server', 'NOC', 160, 120);
    L.dev('switch', 'SW-NOC', 160, 300);
    L.dev('router', 'CENTER', 400, 300);
    L.dev('router', 'OFFICE', 640, 300);
    L.dev('switch', 'SW-OFF', 640, 470);
    L.dev('pc', 'PC-OPS', 820, 620);
    L.link('NOC', 'Fa0', 'SW-NOC', 'Fa0/1');
    L.link('CENTER', 'Gi0/1', 'SW-NOC', 'Gi0/1');
    L.link('CENTER', 'Gi0/0', 'OFFICE', 'Gi0/0');
    L.link('OFFICE', 'Gi0/1', 'SW-OFF', 'Gi0/1');
    L.link('PC-OPS', 'Fa0', 'SW-OFF', 'Fa0/1');
    L.cfg('CENTER', `hostname CENTER
      interface GigabitEthernet0/0
      ip address 10.17.0.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.17.9.1 255.255.255.0
      no shutdown
      ip route 192.168.17.0 255.255.255.0 10.17.0.2`);
    L.cfg('OFFICE', `hostname OFFICE
      interface GigabitEthernet0/0
      ip address 10.17.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 192.168.17.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 10.17.0.1`);
    L.cfg('SW-OFF', `hostname SW-OFF
      interface Vlan1
      ip address 192.168.17.2 255.255.255.0
      no shutdown
      ip default-gateway 192.168.17.1`);
    L.host('NOC', { ip: '10.17.9.20/24', gw: '10.17.9.1' });
    L.server('NOC', { ntp: true, syslog: true, dns: [{ name: 'noc.dasan.lab', value: '10.17.9.20' }, { name: 'office-gw.dasan.lab', value: '192.168.17.1' }] });
    L.host('PC-OPS', { ip: '192.168.17.10/24', gw: '192.168.17.1' });
  },
  checks: [
    { id: 'ntp-office', title: 'OFFICE NTP 동기화(10.17.9.20)', points: 2, type: 'show', device: 'OFFICE', command: 'show ntp status', match: 'Clock is synchronized, stratum 2, reference is 10\\.17\\.9\\.20' },
    { id: 'ntp-sw', title: 'SW-OFF NTP 동기화(10.17.9.20)', points: 2, type: 'show', device: 'SW-OFF', command: 'show ntp status', match: 'Clock is synchronized, stratum 2, reference is 10\\.17\\.9\\.20' },
    { id: 'timestamps', title: '로그 타임스탬프 datetime msec', points: 1, type: 'config', device: 'OFFICE', match: '^service timestamps log datetime msec$' },
    { id: 'log-host', title: 'Syslog 서버 10.17.9.20', points: 2, type: 'show', device: 'OFFICE', command: 'show logging', match: 'Logging to 10\\.17\\.9\\.20' },
    { id: 'log-trap', title: 'trap 수준 warnings', points: 1, type: 'show', device: 'OFFICE', command: 'show logging', match: 'Trap logging: level warnings' },
    { id: 'snmp-ro', title: 'SNMP 읽기 전용 커뮤니티 NocRead', points: 2, type: 'show', device: 'OFFICE', command: 'show snmp community', match: 'Community name: NocRead[\\s\\S]*?access: read-only' },
    { id: 'snmp-loc', title: 'SNMP 위치·담당자', points: 1, type: 'show', device: 'OFFICE', command: 'show snmp', match: 'Contact: noc-team\\nLocation: Dasan-Branch-2F' },
    { id: 'cdp-lan-off', title: '사용자 LAN 쪽 CDP 끔(SW-OFF 안 보임)', points: 1, type: 'show', device: 'OFFICE', command: 'show cdp neighbors', match: '^SW-OFF', absent: true },
    { id: 'cdp-wan-on', title: 'CENTER 쪽 CDP 는 유지', points: 1, type: 'show', device: 'OFFICE', command: 'show cdp neighbors', match: '^CENTER\\s+Gig?\\s?0/0' },
    { id: 'lldp', title: 'LLDP 로 CENTER 확인', points: 2, type: 'show', device: 'OFFICE', command: 'show lldp neighbors', match: 'CENTER\\s+Gi0/0' },
    { id: 'dns-pc', title: 'PC-OPS → noc.dasan.lab', points: 2, type: 'show', device: 'PC-OPS', command: 'ping noc.dasan.lab', match: 'Reply from 10\\.17\\.9\\.20' },
    { id: 'dns-router', title: 'OFFICE 이름 서버 사용', points: 1, type: 'show', device: 'OFFICE', command: 'ping noc.dasan.lab', match: 'Sending 5, 100-byte ICMP Echos to 10\\.17\\.9\\.20[\\s\\S]*Success rate is [1-9]' },
  ],
  solution: {
    config: {
      OFFICE: `ntp server 10.17.9.20
        service timestamps log datetime msec
        logging host 10.17.9.20
        logging trap warnings
        snmp-server community NocRead ro
        snmp-server location Dasan-Branch-2F
        snmp-server contact noc-team
        interface GigabitEthernet0/1
        no cdp enable
        lldp run
        ip domain-lookup
        ip name-server 10.17.9.20`,
      'SW-OFF': `ntp server 10.17.9.20`,
      CENTER: `lldp run`,
    },
    hosts: { 'PC-OPS': { ip: '192.168.17.10/24', gw: '192.168.17.1', dns: '10.17.9.20' } },
  },
};

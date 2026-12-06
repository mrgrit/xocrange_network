// NH 2-1: 포트 보안(sticky, maximum, violation shutdown/restrict)과 err-disabled 복구
export default {
  id: 'nh-02a-port-security',
  title: 'NH 2-1 — 포트 보안과 err-disabled 복구',
  track: 'NH 보안',
  level: 2,
  minutes: 40,
  topics: ['port-security', 'sticky MAC', 'maximum', 'violation shutdown/restrict', '고정 보안 MAC', 'err-disabled 복구', 'errdisable recovery'],
  task: `[상황] 누리마켓 본사 경영지원팀 사무실 스위치 OFFICE-SW. 지난주 Fa0/5 자리의 PC를 새 PC(PC-NEW)로 바꿨는데, 이 포트에는 예전 PC의 MAC(0019.E8A7.3C41)이 sticky로 남아 있다. PC-NEW가 프레임을 보내는 순간 위반이 일어나 포트가 err-disabled 된다. 이 장애를 복구하고, 나머지 포트에도 포트 보안을 건다.

[주소] 경영지원 VLAN 30, 서브넷 10.20.30.0/24 (OFFICE-SW의 모든 포트는 VLAN 30 access 포트이고, 모든 PC·서버 주소는 설정되어 있음)
| 장비 | 연결 | 주소 |
|---|---|---|
| NAS | OFFICE-SW Fa0/24 | 10.20.30.10 |
| PC-ACC1 | OFFICE-SW Fa0/1 | 10.20.30.21 |
| PC-ACC2 | OFFICE-SW Fa0/2 | 10.20.30.22 |
| PC-NEW | OFFICE-SW Fa0/5 | 10.20.30.25 |
| MEET-HUB(회의실 소형 스위치) | OFFICE-SW Fa0/10 | - |
| MEET-1, MEET-2, MEET-3 | MEET-HUB Fa0/2~4 | 10.20.30.31~33 |

[과제]
1. 장애 재현: PC-NEW에서 NAS로 ping 하고, OFFICE-SW에서 show interfaces status, show port-security interface fa0/5로 err-disabled와 위반 횟수를 확인한다.
2. Fa0/5 복구: 예전 PC의 sticky MAC을 지우고, 포트를 shutdown → no shutdown으로 다시 살린다. 다시 ping 하면 PC-NEW의 MAC이 sticky로 학습되어야 한다.
3. Fa0/1, Fa0/2: access 포트, 포트 보안 켜기, 최대 1개, sticky 학습, 위반 시 shutdown.
4. Fa0/10(회의실): access 포트, 포트 보안 켜기, 최대 2개, 위반 시 restrict.
   MEET-1과 MEET-2의 MAC만 고정 보안 주소로 등록한다(sticky 아님). MAC은 각 PC에서 ipconfig /all로 확인한다.
5. psecure-violation 원인의 err-disabled는 120초 뒤 자동 복구되게 한다.

[확인]
- PC-ACC1, PC-NEW, MEET-1, MEET-2 → NAS ping 성공
- MEET-3 → NAS ping 실패, 그래도 Fa0/10은 up(restrict)이고 위반 횟수가 올라감
- show port-security, show running-config의 sticky 주소`,
  build(L) {
    L.dev('switch', 'OFFICE-SW', 480, 180);
    L.dev('server', 'NAS', 800, 120);
    L.dev('switch', 'MEET-HUB', 760, 380);
    L.dev('pc', 'PC-ACC1', 140, 420);
    L.dev('pc', 'PC-ACC2', 300, 420);
    L.dev('pc', 'PC-NEW', 460, 420);
    L.dev('pc', 'MEET-1', 600, 600);
    L.dev('pc', 'MEET-2', 760, 600);
    L.dev('pc', 'MEET-3', 900, 600);
    L.link('NAS', 'Fa0', 'OFFICE-SW', 'Fa0/24');
    L.link('PC-ACC1', 'Fa0', 'OFFICE-SW', 'Fa0/1');
    L.link('PC-ACC2', 'Fa0', 'OFFICE-SW', 'Fa0/2');
    L.link('PC-NEW', 'Fa0', 'OFFICE-SW', 'Fa0/5');
    L.link('MEET-HUB', 'Fa0/1', 'OFFICE-SW', 'Fa0/10');
    L.link('MEET-1', 'Fa0', 'MEET-HUB', 'Fa0/2');
    L.link('MEET-2', 'Fa0', 'MEET-HUB', 'Fa0/3');
    L.link('MEET-3', 'Fa0', 'MEET-HUB', 'Fa0/4');
    L.cfg('OFFICE-SW', `hostname OFFICE-SW
      vlan 30
      name ADMIN
      interface range fa0/1 - 24
      switchport access vlan 30
      interface fa0/5
      switchport mode access
      switchport port-security
      switchport port-security mac-address sticky
      switchport port-security mac-address sticky 0019.e8a7.3c41`);
    L.cfg('MEET-HUB', 'hostname MEET-HUB');
    L.host('NAS', { ip: '10.20.30.10/24' });
    L.host('PC-ACC1', { ip: '10.20.30.21/24' });
    L.host('PC-ACC2', { ip: '10.20.30.22/24' });
    L.host('PC-NEW', { ip: '10.20.30.25/24' });
    L.host('MEET-1', { ip: '10.20.30.31/24' });
    L.host('MEET-2', { ip: '10.20.30.32/24' });
    L.host('MEET-3', { ip: '10.20.30.33/24' });
  },
  // MAC 주소는 장비 이름에서 결정적으로 만들어진다: PC-ACC1 0072.e8ae.0401, PC-NEW 0052.1718.8001,
  // MEET-1 0002.a88e.7901, MEET-2 00a2.983d.2601, MEET-3 000e.cdc5.6f01
  checks: [
    { id: 'p-new', title: 'PC-NEW → NAS (Fa0/5 복구)', points: 3, type: 'ping', from: 'PC-NEW', to: '10.20.30.10' },
    { id: 'st-new', title: 'Fa0/5 connected', points: 1, type: 'show', device: 'OFFICE-SW', command: 'show interfaces status', match: '^Fa0/5\\s+connected' },
    { id: 'sticky-new', title: 'Fa0/5 sticky = PC-NEW MAC, 옛 MAC 삭제', points: 2, type: 'config', device: 'OFFICE-SW', match: 'interface FastEthernet0/5\\n(?: .*\\n)*? switchport port-security mac-address sticky 0052\\.1718\\.8001\\n(?! switchport port-security mac-address)' },
    { id: 'old-gone', title: '옛 PC sticky MAC 삭제', points: 1, type: 'config', device: 'OFFICE-SW', match: '0019\\.E8A7\\.3C41', absent: true },
    { id: 'p-acc1', title: 'PC-ACC1 → NAS', points: 1, type: 'ping', from: 'PC-ACC1', to: '10.20.30.10' },
    { id: 'sticky-acc1', title: 'Fa0/1 sticky 학습(PC-ACC1)', points: 2, type: 'config', device: 'OFFICE-SW', match: 'interface FastEthernet0/1\\n(?: .*\\n)*? switchport port-security\\n(?: .*\\n)*? switchport port-security mac-address sticky\\n switchport port-security mac-address sticky 0072\\.E8AE\\.0401\\n' },
    { id: 'ps-acc2', title: 'Fa0/2 보안 켜짐·shutdown 모드', points: 1, type: 'show', device: 'OFFICE-SW', command: 'show port-security interface fa0/2', match: 'Port Security\\s+: Enabled\\n(?:.*\\n)*?Violation Mode\\s+: Shutdown\\n(?:.*\\n)*?Maximum MAC Addresses\\s+: 1\\n' },
    { id: 'p-meet1', title: 'MEET-1 → NAS', points: 1, type: 'ping', from: 'MEET-1', to: '10.20.30.10' },
    { id: 'p-meet2', title: 'MEET-2 → NAS', points: 1, type: 'ping', from: 'MEET-2', to: '10.20.30.10' },
    { id: 'p-meet3', title: 'MEET-3 → NAS 차단', points: 2, type: 'ping', from: 'MEET-3', to: '10.20.30.10', expect: false },
    { id: 'restrict', title: 'Fa0/10 restrict: 포트 유지, 위반 계수 증가', points: 2, type: 'show', device: 'OFFICE-SW', command: 'show port-security', match: '^\\s*Fa0/10\\s+2\\s+2\\s+[1-9]\\d*\\s+Restrict' },
    { id: 'up10', title: 'Fa0/10 up 유지', points: 1, type: 'iface', device: 'OFFICE-SW', port: 'FastEthernet0/10', status: 'up' },
    { id: 'static', title: 'Fa0/10 고정 보안 MAC(MEET-1, MEET-2)', points: 2, type: 'config', device: 'OFFICE-SW', match: 'interface FastEthernet0/10\\n(?: .*\\n)*? switchport port-security mac-address (?:0002\\.A88E\\.7901\\n switchport port-security mac-address 00A2\\.983D\\.2601|00A2\\.983D\\.2601\\n switchport port-security mac-address 0002\\.A88E\\.7901)\\n' },
    { id: 'recovery', title: 'errdisable 자동 복구 120초', points: 2, type: 'show', device: 'OFFICE-SW', command: 'show errdisable recovery', match: 'psecure-violation\\s+Enabled[\\s\\S]*Timer interval: 120 seconds' },
  ],
  solution: {
    config: {
      'OFFICE-SW': `interface fa0/5
        no switchport port-security mac-address sticky 0019.e8a7.3c41
        shutdown
        no shutdown
        interface range fa0/1 - 2
        switchport mode access
        switchport port-security
        switchport port-security maximum 1
        switchport port-security violation shutdown
        switchport port-security mac-address sticky
        interface fa0/10
        switchport mode access
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        switchport port-security mac-address 0002.a88e.7901
        switchport port-security mac-address 00a2.983d.2601
        exit
        errdisable recovery cause psecure-violation
        errdisable recovery interval 120`,
    },
  },
};

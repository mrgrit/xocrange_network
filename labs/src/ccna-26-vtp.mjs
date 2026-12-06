// CCNA 26: VTP 서버·클라이언트·투명 모드와 리비전 번호
export default {
  id: 'ccna-26-vtp',
  title: 'CCNA 26 — VTP 도메인 구성과 새 스위치 안전하게 추가하기',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['VTP 도메인·암호', 'VTP server/client/transparent', '설정 리비전 번호', 'VLAN 전파', '투명 모드 로컬 VLAN', 'show vtp status'],
  task: `[상황] 물류 회사 "서래물류" 사무동 스위치 다섯 대에 VTP 를 적용해 VLAN 을 SW-CORE 한 곳에서 관리한다. 스위치 사이 링크는 모두 802.1Q 트렁크로 설정되어 있다. PC 주소는 이미 들어가 있다.
SW-NEW 는 다른 지점에서 쓰던 중고 스위치이고, 그 지점도 같은 VTP 도메인 이름과 암호를 썼다. SW-NEW 는 SW-ACC2 Gi0/2 에 케이블로 연결되어 있지만 SW-ACC2 Gi0/2 는 shutdown 상태다. 이 포트는 SW-NEW 준비가 끝난 뒤에 연다.

[연결]
| 링크 | 비고 |
|---|---|
| SW-CORE Gi0/1 ↔ SW-ACC1 Gi0/1 | 트렁크 |
| SW-CORE Gi0/2 ↔ SW-TEST Gi0/1 | 트렁크 |
| SW-TEST Gi0/2 ↔ SW-ACC2 Gi0/1 | 트렁크 |
| SW-ACC2 Gi0/2 ↔ SW-NEW Gi0/1 | 트렁크, SW-ACC2 쪽 shutdown |

[VTP 계획]
| 스위치 | VTP 모드 |
|---|---|
| SW-CORE | server |
| SW-ACC1, SW-ACC2, SW-NEW | client |
| SW-TEST | transparent (시험용 장비 전용 VLAN 을 따로 둔다) |
- 도메인 이름 SEORAE, 암호 vtpKey26. 다섯 대 모두 같게 설정한다. 버전은 기본값(1)을 쓴다.

[VLAN 계획]
| VLAN | 이름 | 서브넷 |
|---|---|---|
| 110 | FINANCE | 10.110.0.0/24 |
| 120 | PLANNING | 10.120.0.0/24 |
| 199 | MGMT | 스위치 관리용(이번 실습에서는 VLAN 만 만든다) |
| 900 | TESTBED | SW-TEST 에만 있는 로컬 VLAN |

[access 포트] SW-ACC1·SW-ACC2 는 설치 업체가 VTP client 모드로 바꾸고 PC 포트에 아래 VLAN 번호를 지정해 두었다. 도메인과 암호는 설정하지 않았고, VLAN 이 아직 없어서 PC 포트는 비활성 상태다.
| 스위치 | 포트 | 장치 | VLAN | 주소 |
|---|---|---|---|---|
| SW-ACC1 | Fa0/1 | PC-11 | 110 | 10.110.0.11/24 |
| SW-ACC1 | Fa0/2 | PC-12 | 120 | 10.120.0.12/24 |
| SW-ACC2 | Fa0/1 | PC-21 | 110 | 10.110.0.21/24 |
| SW-ACC2 | Fa0/2 | PC-22 | 120 | 10.120.0.22/24 |
| SW-NEW | Fa0/1 | PC-31 | 110 | 10.110.0.31/24 |
| SW-TEST | Fa0/10 | (시험 장비 자리) | 900 | - |

[과제]
1. SW-CORE 를 VTP server 로 두고 도메인과 암호를 설정한 다음 VLAN 110, 120, 199 를 이름과 함께 만든다. 도메인 이름을 바꾸면 리비전 번호가 0 으로 돌아가므로, VLAN 은 도메인을 설정한 뒤에 만든다.
2. SW-ACC1, SW-ACC2 에 도메인과 암호를 설정하고(모드는 client 유지) VLAN 이 전파되었는지 show vtp status, show vlan brief 로 확인한다. client 에서는 VLAN 을 만들 수 없다.
3. SW-TEST 를 transparent 로 설정하고 도메인 이름과 암호도 맞춘다. transparent 스위치는 VTP 정보를 전달만 하고 자기 VLAN 데이터베이스에는 반영하지 않는다. SW-TEST 를 지나가야 하는 VLAN 110, 120, 199 와 로컬 VLAN 900 을 SW-TEST 에서 직접 만든다. VLAN 900 은 다른 스위치로 전파되면 안 된다.
4. SW-ACC1·SW-ACC2 의 PC 포트가 VLAN 전파 뒤에 활성 상태가 되었는지 show vlan brief 로 확인한다. SW-TEST Fa0/10 은 VLAN 900 access 포트로 설정한다.
5. SW-NEW 를 추가한다. SW-NEW 는 예전 지점의 VLAN 과 높은 설정 리비전 번호를 가지고 있어서, 그대로 연결하면 SW-CORE 를 포함한 도메인 전체의 VLAN 이 SW-NEW 의 것으로 바뀐다. 연결하기 전에 SW-NEW 의 리비전 번호를 0 으로 만들고 client 로 바꾼다. 그다음 SW-ACC2 Gi0/2 를 열고, SW-NEW Fa0/1 을 VLAN 110 에 넣는다.

[확인]
- show vtp status: 도메인, 모드, 설정 리비전 번호
- PC-11 ↔ PC-21, PC-12 ↔ PC-22, PC-31 → PC-11 ping 성공
- SW-CORE 의 VLAN 목록에 110, 120, 199 가 그대로 있고 SW-NEW 의 예전 VLAN 이나 VLAN 900 은 없다.`,
  build(L) {
    L.dev('switch', 'SW-CORE', 480, 90);
    L.dev('switch', 'SW-ACC1', 220, 280);
    L.dev('switch', 'SW-TEST', 740, 230);
    L.dev('switch', 'SW-ACC2', 740, 400);
    L.dev('switch', 'SW-NEW', 480, 520);
    L.dev('pc', 'PC-11', 120, 470);
    L.dev('pc', 'PC-12', 300, 470);
    L.dev('pc', 'PC-21', 760, 600);
    L.dev('pc', 'PC-22', 920, 560);
    L.dev('pc', 'PC-31', 480, 680);
    L.link('SW-CORE', 'Gi0/1', 'SW-ACC1', 'Gi0/1');
    L.link('SW-CORE', 'Gi0/2', 'SW-TEST', 'Gi0/1');
    L.link('SW-TEST', 'Gi0/2', 'SW-ACC2', 'Gi0/1');
    L.link('SW-ACC2', 'Gi0/2', 'SW-NEW', 'Gi0/1');
    L.link('PC-11', 'Fa0', 'SW-ACC1', 'Fa0/1');
    L.link('PC-12', 'Fa0', 'SW-ACC1', 'Fa0/2');
    L.link('PC-21', 'Fa0', 'SW-ACC2', 'Fa0/1');
    L.link('PC-22', 'Fa0', 'SW-ACC2', 'Fa0/2');
    L.link('PC-31', 'Fa0', 'SW-NEW', 'Fa0/1');
    L.cfg('SW-CORE', `hostname SW-CORE
      interface range g0/1 - 2
      switchport mode trunk`);
    // SW-ACC1·SW-ACC2: 설치 업체가 client 로 바꾸고 PC 포트에 VLAN 번호만 지정해 두었다(VLAN 이 없어 비활성).
    L.cfg('SW-ACC1', `hostname SW-ACC1
      vtp mode client
      interface g0/1
      switchport mode trunk
      interface fa0/1
      switchport mode access
      switchport access vlan 110
      interface fa0/2
      switchport mode access
      switchport access vlan 120`);
    L.cfg('SW-TEST', `hostname SW-TEST
      interface range g0/1 - 2
      switchport mode trunk`);
    L.cfg('SW-ACC2', `hostname SW-ACC2
      vtp mode client
      interface g0/1
      switchport mode trunk
      interface g0/2
      switchport mode trunk
      shutdown
      interface fa0/1
      switchport mode access
      switchport access vlan 110
      interface fa0/2
      switchport mode access
      switchport access vlan 120`);
    // 예전 지점에서 쓰던 상태: 같은 도메인·암호, server, 리비전 22, 예전 VLAN 610·620
    L.cfg('SW-NEW', `hostname SW-NEW
      vtp domain SEORAE
      vtp password vtpKey26
      vlan 601-609
      no vlan 601-609
      vlan 610
      name OLD-POS
      vlan 620
      name OLD-CCTV
      interface g0/1
      switchport mode trunk
      interface fa0/1
      switchport mode access
      switchport access vlan 610`);
    L.host('PC-11', { ip: '10.110.0.11/24' });
    L.host('PC-12', { ip: '10.120.0.12/24' });
    L.host('PC-21', { ip: '10.110.0.21/24' });
    L.host('PC-22', { ip: '10.120.0.22/24' });
    L.host('PC-31', { ip: '10.110.0.31/24' });
  },
  checks: [
    { id: 'core-server', title: 'SW-CORE: 도메인 SEORAE, server', points: 1, type: 'show', device: 'SW-CORE', command: 'show vtp status', match: 'VTP Domain Name\\s+: SEORAE\\n[\\s\\S]*VTP Operating Mode\\s+: Server' },
    { id: 'acc1-client', title: 'SW-ACC1: 도메인 SEORAE, client', points: 1, type: 'show', device: 'SW-ACC1', command: 'show vtp status', match: 'VTP Domain Name\\s+: SEORAE\\n[\\s\\S]*VTP Operating Mode\\s+: Client' },
    { id: 'acc2-client', title: 'SW-ACC2: 도메인 SEORAE, client', points: 1, type: 'show', device: 'SW-ACC2', command: 'show vtp status', match: 'VTP Domain Name\\s+: SEORAE\\n[\\s\\S]*VTP Operating Mode\\s+: Client' },
    { id: 'password', title: 'SW-ACC2 VTP 암호 vtpKey26', points: 1, type: 'show', device: 'SW-ACC2', command: 'show vtp password', match: '^VTP Password: vtpKey26$' },
    { id: 'test-transparent', title: 'SW-TEST: 도메인 SEORAE, transparent', points: 1, type: 'show', device: 'SW-TEST', command: 'show vtp status', match: 'VTP Domain Name\\s+: SEORAE\\n[\\s\\S]*VTP Operating Mode\\s+: Transparent' },
    { id: 'acc1-learned', title: 'SW-ACC1 이 VTP 로 VLAN 120 PLANNING 을 받고 Fa0/2 할당', points: 2, type: 'vlan', device: 'SW-ACC1', vlan: 120, name: 'PLANNING', ports: ['Fa0/2'] },
    { id: 'acc2-learned', title: 'SW-ACC2 가 transparent 너머에서 VLAN 110 FINANCE 를 받고 Fa0/1 할당', points: 2, type: 'vlan', device: 'SW-ACC2', vlan: 110, name: 'FINANCE', ports: ['Fa0/1'] },
    { id: 'acc2-mgmt', title: 'SW-ACC2 에 VLAN 199 MGMT', points: 1, type: 'vlan', device: 'SW-ACC2', vlan: 199, name: 'MGMT' },
    { id: 'test-local', title: 'SW-TEST 로컬 VLAN 900 TESTBED, Fa0/10', points: 1, type: 'vlan', device: 'SW-TEST', vlan: 900, name: 'TESTBED', ports: ['Fa0/10'] },
    { id: 'no-900', title: 'VLAN 900 은 SW-CORE 로 전파되지 않음', points: 1, type: 'show', device: 'SW-CORE', command: 'show vlan brief', match: '^900\\s', absent: true },
    { id: 'core-kept', title: 'SW-CORE 에 VLAN 120 PLANNING 유지', points: 2, type: 'vlan', device: 'SW-CORE', vlan: 120, name: 'PLANNING' },
    { id: 'no-old', title: 'SW-NEW 의 예전 VLAN 610·620 이 도메인에 없음', points: 2, type: 'show', device: 'SW-CORE', command: 'show vlan brief', match: '^6[12]0\\s', absent: true },
    { id: 'new-client', title: 'SW-NEW: client', points: 1, type: 'show', device: 'SW-NEW', command: 'show vtp status', match: 'VTP Domain Name\\s+: SEORAE\\n[\\s\\S]*VTP Operating Mode\\s+: Client' },
    { id: 'new-learned', title: 'SW-NEW 가 VLAN 110 FINANCE 를 받고 Fa0/1 할당', points: 2, type: 'vlan', device: 'SW-NEW', vlan: 110, name: 'FINANCE', ports: ['Fa0/1'] },
    { id: 'new-trunk', title: 'SW-ACC2 Gi0/2 트렁크 동작', points: 1, type: 'trunk', device: 'SW-ACC2', port: 'Gi0/2' },
    { id: 'ping-110', title: 'PC-11 → PC-21 (VLAN 110, SW-TEST 경유)', points: 2, type: 'ping', from: 'PC-11', to: '10.110.0.21' },
    { id: 'ping-120', title: 'PC-12 → PC-22 (VLAN 120, SW-TEST 경유)', points: 2, type: 'ping', from: 'PC-12', to: '10.120.0.22' },
    { id: 'ping-new', title: 'PC-31 → PC-11', points: 2, type: 'ping', from: 'PC-31', to: '10.110.0.11' },
  ],
  solution: {
    config: {
      'SW-CORE': `vtp mode server
        vtp domain SEORAE
        vtp password vtpKey26
        vlan 110
        name FINANCE
        vlan 120
        name PLANNING
        vlan 199
        name MGMT`,
      'SW-TEST': `vtp mode transparent
        vtp domain SEORAE
        vtp password vtpKey26
        vlan 110
        name FINANCE
        vlan 120
        name PLANNING
        vlan 199
        name MGMT
        vlan 900
        name TESTBED
        interface fa0/10
        switchport mode access
        switchport access vlan 900`,
      'SW-ACC1': `vtp domain SEORAE
        vtp password vtpKey26`,
      // transparent 로 바꾸면 리비전이 0 이 된다. 그 상태에서 포트를 미리 VLAN 110 에 넣고 client 로 바꾼다.
      'SW-NEW': `vtp mode transparent
        interface fa0/1
        switchport access vlan 110
        exit
        vtp mode client`,
      'SW-ACC2': `vtp domain SEORAE
        vtp password vtpKey26
        interface g0/2
        no shutdown`,
    },
  },
};

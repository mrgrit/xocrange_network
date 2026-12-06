// NG 3-2: OSPF 인접 실패 원인별 장애 처리
// n = 지점 번호, s = 사이트 번호(부산 30, 데이터센터 40, 대전 60, 광주 70, 물류 캠퍼스 80)
const LINKS = [
  { n: 1, s: 30, core: 'GigabitEthernet0/0', br: 'GigabitEthernet0/0' },
  { n: 2, s: 40, core: 'GigabitEthernet0/1', br: 'GigabitEthernet0/0' },
  { n: 3, s: 60, core: 'GigabitEthernet0/2', br: 'GigabitEthernet0/0' },
  { n: 4, s: 70, core: 'Serial0/1/0', br: 'Serial0/1/0' },
  { n: 5, s: 80, core: 'Serial0/1/1', br: 'Serial0/1/0' },
];

export default {
  id: 'ng-03b-ts-ospf-adjacency',
  title: 'NG 3-2 — OSPF 인접 실패 원인 찾기',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 50,
  topics: ['장애 처리', 'OSPF 인접 조건', '영역 불일치', 'hello/dead 타이머', '서브넷 마스크 불일치', 'MD5 인증', 'passive-interface', 'router-id 중복', 'debug ip ospf adj', 'debug ip ospf hello'],
  task: `[상황] 누리마켓 본사의 중앙 라우터 CORE에 사이트 라우터 다섯 대가 붙어 있다. 사이트 라우터 설정을 새 담당자가 넣은 뒤로 CORE의 show ip ospf neighbor에 이웃이 하나도 보이지 않는다. CORE는 설계대로 설정되어 있으므로 고치지 않는다. 사이트마다 원인이 다르고, 한 사이트는 원인이 두 가지다.

[설계]
- OSPF 프로세스 32, 모든 인터페이스 영역 0. 타이머는 기본값(hello 10초, dead 40초).
- router-id: CORE 10.0.20.1, R1 10.0.30.1(부산), R2 10.0.40.1(데이터센터), R3 10.0.60.1(대전), R4 10.0.70.1(광주), R5 10.0.80.1(물류 캠퍼스)
- CORE–R3 링크만 MD5 인증을 쓴다: 인터페이스에서 ip ospf authentication message-digest, 키 번호 1, 키 Os32Md5.
- 사이트 라우터의 Loopback0(10.s.10.1/24, s는 사이트 번호)은 그 사이트의 LAN을 대신한다. ip ospf network point-to-point로 /24 그대로 광고한다.

| 링크 | CORE 쪽 | 사이트 쪽 |
|---|---|---|
| CORE–R1 | Gi0/0 10.255.1.1/30 | R1 Gi0/0 10.255.1.2/30 |
| CORE–R2 | Gi0/1 10.255.2.1/30 | R2 Gi0/0 10.255.2.2/30 |
| CORE–R3 | Gi0/2 10.255.3.1/30 | R3 Gi0/0 10.255.3.2/30 |
| CORE–R4 | Se0/1/0 10.255.4.1/30 | R4 Se0/1/0 10.255.4.2/30 |
| CORE–R5 | Se0/1/1 10.255.5.1/30 | R5 Se0/1/0 10.255.5.2/30 |

[도구]
- show ip ospf interface [brief], show ip protocols, show ip ospf, show running-config
- debug ip ospf adj, debug ip ospf hello: 이웃이 되지 못한 이유가 메시지로 나온다. 영역 불일치와 router-id 중복은 %OSPF-4 로그로 보인다.
- 이웃이 있는 프로세스에서 router-id를 바꾸면 clear ip ospf process를 해야 새 값이 쓰인다. 이웃이 하나도 없으면 바로 쓰인다. show ip ospf의 "with ID" 로 확인한다.

[과제]
1. 사이트 라우터 다섯 대의 설정을 설계와 맞추어 CORE와 모두 FULL 상태가 되게 한다.
2. 사이트별로 찾은 원인과 고친 명령을 정리해 둔다.

[확인]
- CORE의 show ip ospf neighbor에 이웃 다섯이 FULL
- CORE의 라우팅 테이블에 10.30.10.0/24, 10.40.10.0/24, 10.60.10.0/24, 10.70.10.0/24, 10.80.10.0/24가 O로 들어옴
- R1에서 R5의 Loopback0(10.80.10.1)으로 ping 성공`,
  build(L) {
    L.dev('router', 'CORE', 500, 300);
    const pos = [[180, 120], [500, 80], [820, 120], [220, 520], [780, 520]];
    LINKS.forEach((x, k) => L.dev('router', `R${x.n}`, pos[k][0], pos[k][1]));
    for (const x of LINKS) L.link('CORE', x.core, `R${x.n}`, x.br, x.core.startsWith('Serial') ? { dce: 'a' } : undefined);
    L.cfg('CORE', `hostname CORE
      interface Loopback0
      ip address 10.0.20.1 255.255.255.255
      ${LINKS.map((x) => `interface ${x.core}
      ip address 10.255.${x.n}.1 255.255.255.252
      ${x.core.startsWith('Serial') ? 'clock rate 128000\n' : ''}no shutdown`).join('\n')}
      interface GigabitEthernet0/2
      ip ospf authentication message-digest
      ip ospf message-digest-key 1 md5 Os32Md5
      router ospf 32
      router-id 10.0.20.1
      network 10.0.0.0 0.255.255.255 area 0`);
    const base = (n, s, ifn, addr, mask = '255.255.255.252') => `hostname R${n}
      interface Loopback0
      ip address 10.${s}.10.1 255.255.255.0
      ip ospf network point-to-point
      interface ${ifn}
      ip address ${addr} ${mask}
      no shutdown`;
    // R1: 링크를 영역 1에 넣음 + 마스크 /29
    L.cfg('R1', `${base(1, 30, 'GigabitEthernet0/0', '10.255.1.2', '255.255.255.248')}
      router ospf 32
      router-id 10.0.30.1
      network 10.30.10.0 0.0.0.255 area 0
      network 10.255.1.0 0.0.0.7 area 1`);
    // R2: hello 5초
    L.cfg('R2', `${base(2, 40, 'GigabitEthernet0/0', '10.255.2.2')}
      ip ospf hello-interval 5
      router ospf 32
      router-id 10.0.40.1
      network 10.0.0.0 0.255.255.255 area 0`);
    // R3: MD5 키 대소문자 틀림
    L.cfg('R3', `${base(3, 60, 'GigabitEthernet0/0', '10.255.3.2')}
      ip ospf authentication message-digest
      ip ospf message-digest-key 1 md5 os32md5
      router ospf 32
      router-id 10.0.60.1
      network 10.0.0.0 0.255.255.255 area 0`);
    // R4: CORE 쪽 직렬 인터페이스를 passive로 둠
    L.cfg('R4', `${base(4, 70, 'Serial0/1/0', '10.255.4.2')}
      router ospf 32
      router-id 10.0.70.1
      network 10.0.0.0 0.255.255.255 area 0
      passive-interface Serial0/1/0`);
    // R5: router-id가 CORE와 같음
    L.cfg('R5', `${base(5, 80, 'Serial0/1/0', '10.255.5.2')}
      router ospf 32
      router-id 10.0.20.1
      network 10.0.0.0 0.255.255.255 area 0`);
  },
  checks: [
    { id: 'core-nbrs', title: 'CORE OSPF 이웃 5개', points: 3, type: 'ospfNeighbors', device: 'CORE', count: 5 },
    ...LINKS.map((x) => ({ id: `full-r${x.n}`, title: `CORE ↔ R${x.n} FULL`, points: 2, type: 'show', device: 'CORE', command: 'show ip ospf neighbor', match: `^10\\.0\\.${x.s}\\.1\\s+\\d+\\s+FULL\\/` })),
    { id: 'r1-area', title: 'R1 링크 영역 0, /30', points: 1, type: 'show', device: 'R1', command: 'show ip ospf interface brief', match: '^Gi0/0\\s+32\\s+0\\s+10\\.255\\.1\\.2/30\\s' },
    { id: 'r2-timers', title: 'R2 링크 타이머 hello 10 / dead 40', points: 1, type: 'show', device: 'R2', command: 'show ip ospf interface GigabitEthernet0/0', match: 'Hello 10, Dead 40' },
    { id: 'r4-active', title: 'R4 직렬 인터페이스가 Hello를 보냄', points: 1, type: 'show', device: 'R4', command: 'show ip ospf interface Serial0/1/0', match: 'No Hellos \\(Passive interface\\)', absent: true },
    { id: 'r5-rid', title: 'R5 router-id 10.0.80.1', points: 1, type: 'show', device: 'R5', command: 'show ip ospf', match: 'with ID 10\\.0\\.80\\.1\\b' },
    { id: 'route-1', title: 'CORE: 10.30.10.0/24 (OSPF)', points: 1, type: 'route', device: 'CORE', prefix: '10.30.10.0/24', code: 'O' },
    { id: 'route-3', title: 'CORE: 10.60.10.0/24 (OSPF)', points: 1, type: 'route', device: 'CORE', prefix: '10.60.10.0/24', code: 'O' },
    { id: 'route-5', title: 'CORE: 10.80.10.0/24 (OSPF)', points: 1, type: 'route', device: 'CORE', prefix: '10.80.10.0/24', code: 'O' },
    { id: 'ping-r1-r5', title: 'R1 → 10.80.10.1', points: 2, type: 'ping', from: 'R1', to: '10.80.10.1' },
    { id: 'ping-r2-r4', title: 'R2 → 10.70.10.1', points: 1, type: 'ping', from: 'R2', to: '10.70.10.1' },
  ],
  solution: {
    config: {
      R1: `interface GigabitEthernet0/0
        ip address 10.255.1.2 255.255.255.252
        router ospf 32
        no network 10.255.1.0 0.0.0.7 area 1
        network 10.255.1.0 0.0.0.3 area 0`,
      R2: `interface GigabitEthernet0/0
        no ip ospf hello-interval`,
      R3: `interface GigabitEthernet0/0
        no ip ospf message-digest-key 1
        ip ospf message-digest-key 1 md5 Os32Md5`,
      R4: `router ospf 32
        no passive-interface Serial0/1/0`,
      R5: `router ospf 32
        router-id 10.0.80.1
        end
        clear ip ospf process
        yes`,
    },
  },
};

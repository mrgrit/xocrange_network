// NA 1-2: running-config와 startup-config, 저장과 재시작
// 재시작으로 설정이 남는지는 failover 검사로 본다: 채점용 복사본에서 reload를 실행한 뒤 이름·로그인·관리 주소를 다시 확인한다.
// 학습자가 실제로 재시작했는지는 show version의 재시작 이유("System returned to ROM by reload")로 본다(저장·불러오기 뒤에도 남는다).
const CON = 'Con#Pass1';
const EN = 'Nuri#En1';

// 채점 복사본의 재시작: 저장 안 한 변경이 있으면 Save?에 no, 없으면 첫 reload가 취소되고 두 번째 reload가 실행된다.
const RELOAD = ['reload', 'no', '', 'reload', ''];

export default {
  id: 'na-01b-save-reload',
  title: 'NA 1-2 — 설정을 저장하고 재시작해도 남게 하기',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 20,
  topics: ['running-config', 'startup-config', 'copy running-config startup-config', 'reload', 'enable secret', '콘솔 암호', '관리 SVI'],
  task: `[상황] 누리마켓 창업 사무실의 스위치 HQ-A1이 정전 뒤 공장 초기값으로 돌아갔다. 설정을 다시 넣었지만 저장하지 않아 생긴 일이다. 이번에는 설정을 넣고 저장한 뒤, 재시작해도 설정이 남는지 직접 확인한다.
장비 id는 HQ-A1이지만 아직 호스트 이름이 Switch라서 캔버스 이름표와 콘솔 프롬프트가 Switch로 보이고, startup-config가 없다. PC 주소는 들어 있다.

[주소]
| 장비 | 포트 | 주소 |
|---|---|---|
| HQ-A1 | Vlan1 | 10.20.10.2/24 (관리 주소) |
| PC1 | HQ-A1 Fa0/1 | 10.20.10.11/24 |
| PC2 | HQ-A1 Fa0/2 | 10.20.10.12/24 |
| PC3 | HQ-A1 Fa0/3 | 10.20.10.13/24 |

[계정]
| 항목 | 값 |
|---|---|
| enable secret | ${EN} |
| 콘솔 암호 | ${CON} |

[과제]
1. HQ-A1 콘솔에서 show startup-config로 저장된 설정이 없음을 확인한다.
2. 호스트 이름을 HQ-A1로 바꾼다.
3. 특권 모드 암호를 enable secret으로 설정한다.
4. 콘솔 회선에 암호를 넣고, 접속할 때 암호를 묻게 한다.
5. Vlan1에 관리 주소를 넣고 인터페이스를 켠다. PC1에서 관리 주소로 ping이 되는지 확인한다.
6. running-config를 startup-config에 저장하고 show startup-config로 내용을 확인한다.
7. 저장한 뒤 시험 삼아 Fa0/24에 description TEMP-TEST를 넣는다. 이 변경은 저장하지 않는다.
8. 스위치를 재시작한다. 설정을 저장할지 물으면 no로 답한다.
9. 재시작 뒤 콘솔 암호로 로그인하고, enable secret으로 특권 모드에 들어가 show running-config를 본다. 2~5번 설정은 남고 7번 TEMP-TEST는 사라져야 한다.

[확인]
- show startup-config, show running-config
- 재시작 뒤 콘솔의 User Access Verification 프롬프트, show version의 "System returned to ROM by reload"
- PC1에서 ping 10.20.10.2`,
  build(L) {
    L.dev('switch', 'HQ-A1', 480, 160);
    L.dev('pc', 'PC1', 260, 380);
    L.dev('pc', 'PC2', 480, 400);
    L.dev('pc', 'PC3', 700, 380);
    L.link('PC1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('PC3', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.cfg('HQ-A1', 'hostname Switch');
    L.host('PC1', { ip: '10.20.10.11/24' });
    L.host('PC2', { ip: '10.20.10.12/24' });
    L.host('PC3', { ip: '10.20.10.13/24' });
  },
  checks: [
    { id: 'st-host', title: 'startup-config: 호스트 이름 HQ-A1', points: 1, type: 'show', device: 'HQ-A1', command: 'show startup-config', match: '^hostname HQ-A1$' },
    { id: 'st-secret', title: 'startup-config: enable secret', points: 1, type: 'show', device: 'HQ-A1', command: 'show startup-config', match: '^enable secret 5 ' },
    { id: 'st-con', title: 'startup-config: 콘솔 암호와 login', points: 1, type: 'show', device: 'HQ-A1', command: 'show startup-config', match: '^line con 0\\n(?: .*\\n)*? password \\S+\\n(?: .*\\n)*? login$' },
    { id: 'st-vlan1', title: 'startup-config: Vlan1 관리 주소(켜짐)', points: 1, type: 'show', device: 'HQ-A1', command: 'show startup-config', match: '^interface Vlan1\\n ip address 10\\.20\\.10\\.2 255\\.255\\.255\\.0\\n(?! shutdown)' },
    { id: 'login', title: '콘솔 접속에 암호를 묻고 콘솔 암호로 로그인', points: 2, type: 'cli', device: 'HQ-A1', commands: [CON], match: 'Password: \\nHQ-A1>$' },
    { id: 'enable', title: 'enable secret으로 특권 모드', points: 1, type: 'cli', device: 'HQ-A1', commands: [CON, 'enable', EN], match: 'Password: \\nHQ-A1#$' },
    { id: 'ping', title: 'PC1 → HQ-A1 관리 주소', points: 2, type: 'ping', from: 'PC1', to: '10.20.10.2' },
    { id: 'temp-gone', title: '저장하지 않은 TEMP-TEST는 남지 않음', points: 1, type: 'config', device: 'HQ-A1', match: 'description TEMP-TEST', absent: true },
    { id: 'saved', title: 'running-config = startup-config', points: 1, type: 'saved', device: 'HQ-A1' },
    { id: 'reloaded', title: '스위치를 재시작함(show version의 재시작 이유)', points: 1, type: 'show', device: 'HQ-A1', command: 'show version', match: 'System returned to ROM by reload' },
    {
      id: 'survive', title: '재시작한 뒤에도 이름·콘솔 암호·관리 주소가 남음', points: 3, type: 'failover',
      fault: [{ device: 'HQ-A1', exec: RELOAD }],
      checks: [
        { id: 'r-host', type: 'config', device: 'HQ-A1', match: '^hostname HQ-A1$' },
        { id: 'r-login', type: 'cli', device: 'HQ-A1', commands: [CON], match: 'Password: \\nHQ-A1>$' },
        { id: 'r-ping', type: 'ping', from: 'PC1', to: '10.20.10.2' },
      ],
    },
  ],
  solution: {
    steps: [
      { device: 'HQ-A1', exec: ['show startup-config'] },
      { device: 'HQ-A1', config: `hostname HQ-A1
        enable secret ${EN}
        line con 0
        password ${CON}
        login
        interface vlan 1
        ip address 10.20.10.2 255.255.255.0
        no shutdown` },
      { device: 'HQ-A1', exec: ['copy running-config startup-config', ''] },
      { device: 'HQ-A1', config: `interface FastEthernet0/24
        description TEMP-TEST` },
      { device: 'HQ-A1', exec: ['reload', 'no', ''] },
    ],
  },
};

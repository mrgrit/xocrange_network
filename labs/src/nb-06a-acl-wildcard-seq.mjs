// NB 6-1: 와일드카드 마스크와 ACL 순서 번호(끼워 넣기·번호로 지우기), 표준 ACL은 목적지 가까이, remark
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;

export default {
  id: 'nb-06a-acl-wildcard-seq',
  title: 'NB 6-1 — 와일드카드와 순서 번호',
  track: 'NB 라우팅·서비스',
  level: 2,
  minutes: 30,
  topics: ['와일드카드 마스크', '첫 일치', '암묵적 deny', '순서 번호', '이름 ACL 편집', '표준 ACL 위치', 'remark', 'show access-lists'],
  task: `[상황] 누리마켓 본사 영업 LAN(10.20.10.0/24)의 PC 일부만 프린터와 사내 웹 서버를 쓰게 하는 정책을 손본다. 앞 담당자가 만든 이름 확장 ACL SRV-IN이 R1의 서버 쪽 인터페이스(Gi0/2, 나가는 방향)에 이미 걸려 있다. ACL을 지우고 새로 만들지 말고, 순서 번호로 항목을 끼워 넣거나 지워서 고친다.
[시작 상태] R1의 SRV-IN 항목은 다음과 같다. 프린터 쪽 인터페이스에는 ACL이 없다.
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255
    30 permit ip any any
    40 deny ip host 10.20.10.200 any

[주소]
| 장비 | 주소 | 비고 |
|---|---|---|
| R1 Gi0/0 / Gi0/1 / Gi0/2 | 10.20.10.1/24 / 10.20.200.1/24 / 10.20.100.1/24 | 영업 LAN / 프린터 LAN / 서버 LAN |
| PC-A, PC-B, PC-C, PC-D | 10.20.10.10, .70, .130, .200 (/24) | 영업 LAN |
| PRN | 10.20.200.10/24 | 프린터 |
| WEB | 10.20.100.80/24 | 사내 웹 서버(TCP 80) |

[정책]
- 웹 서버: PC-B(10.20.10.70)는 웹 서버의 웹(TCP 80)을 쓰지 못한다. 다른 영업 PC는 지금처럼 웹만 쓴다.
- 프린터: 영업 LAN에서는 10.20.10.0 ~ 10.20.10.63과 10.20.10.200만 프린터 LAN에 닿는다.

[과제]
1. SRV-IN의 10번 항목보다 앞에, 순서 번호 5로 PC-B의 웹 접속을 막는 항목을 끼워 넣는다.
2. SRV-IN에서 어떤 패킷도 맞을 수 없는 항목 하나를 찾아 순서 번호로 지운다. 왜 맞을 수 없는지 첫 일치 규칙으로 설명한다.
3. 프린터 정책은 이름 표준 ACL PRN-ALLOW로 만든다. 첫 줄에 remark로 정책을 한 줄 적고, 와일드카드 마스크 하나로 .0 ~ .63을 지정한다. 표준 ACL은 출발지만 보므로 목적지에 가까운 곳(프린터 쪽 인터페이스, 나가는 방향)에 건다.
4. PC마다 웹 서버(웹 브라우저 또는 명령 프롬프트의 telnet 10.20.100.80 80)와 프린터(ping 10.20.200.10)를 시험하고, show access-lists의 적중 수를 본다.

[확인]
- show access-lists SRV-IN의 첫 줄이 5번 항목인지, 지운 항목이 없는지
- PC-A·PC-C 웹 허용, PC-B 웹 거부
- PC-A·PC-D 프린터 허용, PC-B·PC-C 프린터 거부`,
  build(L) {
    L.dev('router', 'R1', 460, 260);
    L.dev('switch', 'SW-OFF', 200, 260);
    L.dev('pc', 'PC-A', 40, 80);
    L.dev('pc', 'PC-B', 40, 200);
    L.dev('pc', 'PC-C', 40, 320);
    L.dev('pc', 'PC-D', 40, 440);
    L.dev('server', 'PRN', 720, 120);
    L.dev('server', 'WEB', 720, 400);
    L.link('R1', 'Gi0/0', 'SW-OFF', 'Gi0/1');
    L.link('PC-A', 'Fa0', 'SW-OFF', 'Fa0/1');
    L.link('PC-B', 'Fa0', 'SW-OFF', 'Fa0/2');
    L.link('PC-C', 'Fa0', 'SW-OFF', 'Fa0/3');
    L.link('PC-D', 'Fa0', 'SW-OFF', 'Fa0/4');
    L.link('R1', 'Gi0/1', 'PRN', 'Fa0');
    L.link('R1', 'Gi0/2', 'WEB', 'Fa0');
    L.cfg('SW-OFF', 'hostname SW-OFF');
    L.cfg('R1', `hostname R1
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 10.20.200.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.100.1 255.255.255.0
      ip access-group SRV-IN out
      no shutdown
      ip access-list extended SRV-IN
      10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www
      20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255
      30 permit ip any any
      40 deny ip host 10.20.10.200 any`);
    for (const [pc, n] of [['PC-A', 10], ['PC-B', 70], ['PC-C', 130], ['PC-D', 200]]) L.host(pc, { ip: `10.20.10.${n}/24`, gw: '10.20.10.1' });
    L.host('PRN', { ip: '10.20.200.10/24', gw: '10.20.200.1' });
    L.host('WEB', { ip: '10.20.100.80/24', gw: '10.20.100.1' });
    L.server('WEB', { http: true });
  },
  checks: [
    { id: 'seq5', title: 'SRV-IN 첫 항목이 PC-B 웹 거부(deny tcp host 10.20.10.70 … eq www)', points: 2, type: 'show', device: 'R1', command: 'show access-lists SRV-IN', match: '^Extended IP access list SRV-IN\\n\\s+\\d+ deny tcp host 10\\.20\\.10\\.70 host 10\\.20\\.100\\.80 eq (?:www|80)\\b' },
    { id: 'keep', title: 'SRV-IN 원래 항목 10·20·30이 같은 순서로 남음', points: 1, type: 'show', device: 'R1', command: 'show access-lists SRV-IN', match: '^\\s+\\d+ permit tcp 10\\.20\\.10\\.0 0\\.0\\.0\\.255 host 10\\.20\\.100\\.80 eq www\\b[^\\n]*\\n\\s+\\d+ deny ip 10\\.20\\.10\\.0 0\\.0\\.0\\.255 10\\.20\\.100\\.0 0\\.0\\.0\\.255\\b[^\\n]*\\n\\s+\\d+ permit ip any any' },
    { id: 'del40', title: '맞을 수 없는 항목(30번 뒤의 deny) 삭제', points: 2, type: 'show', device: 'R1', command: 'show access-lists SRV-IN', match: 'deny ip host 10\\.20\\.10\\.200 any', absent: true },
    { id: 'web-a', title: 'PC-A → WEB TCP 80 허용', points: 1, type: 'tcp', from: 'PC-A', to: '10.20.100.80', port: 80 },
    { id: 'web-b', title: 'PC-B → WEB TCP 80 거부', points: 3, type: 'tcp', from: 'PC-B', to: '10.20.100.80', port: 80, expect: false },
    { id: 'web-c', title: 'PC-C → WEB TCP 80 허용', points: 1, type: 'tcp', from: 'PC-C', to: '10.20.100.80', port: 80 },
    { id: 'prn-a', title: 'PC-A(.10) → PRN 허용', points: 1, type: 'ping', from: 'PC-A', to: '10.20.200.10' },
    { id: 'prn-b', title: 'PC-B(.70) → PRN 거부', points: 2, type: 'ping', from: 'PC-B', to: '10.20.200.10', expect: false },
    { id: 'prn-c', title: 'PC-C(.130) → PRN 거부', points: 1, type: 'ping', from: 'PC-C', to: '10.20.200.10', expect: false },
    { id: 'prn-d', title: 'PC-D(.200) → PRN 허용', points: 2, type: 'ping', from: 'PC-D', to: '10.20.200.10' },
    { id: 'prn-where', title: 'PRN-ALLOW를 프린터 쪽 Gi0/1 out에 적용', points: 1, type: 'config', device: 'R1', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? ip access-group PRN-ALLOW out$' },
    { id: 'prn-wild', title: 'PRN-ALLOW: 와일드카드 0.0.0.63으로 .0 ~ .63', points: 1, type: 'show', device: 'R1', command: 'show access-lists PRN-ALLOW', match: '^Standard IP access list PRN-ALLOW\\n(?:.*\\n)*?\\s+\\d+ permit 10\\.20\\.10\\.0,? (?:wildcard bits )?0\\.0\\.0\\.63\\b' },
    { id: 'remark', title: 'PRN-ALLOW 첫 줄 remark', points: 1, type: 'config', device: 'R1', match: '^ip access-list standard PRN-ALLOW\\n remark \\S' },
  ],
  solution: {
    config: {
      R1: `ip access-list extended SRV-IN
        5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
        no 40
        ip access-list standard PRN-ALLOW
        remark 영업 LAN 앞 64개 주소와 10.20.10.200만 프린터 사용
        permit 10.20.10.0 0.0.0.63
        permit host 10.20.10.200
        interface GigabitEthernet0/1
        ip access-group PRN-ALLOW out`,
    },
  },
};

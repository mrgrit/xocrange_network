// NH 4-1: 바깥 ACL 정비 — 이름 ACL 순번 편집(끼워 넣기·지우기), remark, established, ICMP 응답, 적중 수
// 엔진 메모: established는 세그먼트의 ACK 표시만 본다(src/engine/acl.js). ACL log 키워드는 메시지를 만들지 않으므로 쓰지 않는다.
import { ifLine } from '../lib/util.mjs';

const block = (re) => `^ip access-list extended OUTSIDE-IN\\n(?: .*\\n)*? ${re}$`;

export default {
  id: 'nh-04a-acl-established',
  title: 'NH 4-1 — 바깥 ACL 정비와 established',
  track: 'NH 보안',
  level: 2,
  minutes: 40,
  topics: ['이름 ACL', '순번 편집', 'remark', '적중 수', 'established', 'ICMP 응답 허용', 'PAT와 바깥 ACL', '통과·차단 시험'],
  task: `[상황] 보안 감사 보고서의 경계 ACL 지적 10·11번을 경계 라우터 HQ-R1에서 조치한다.
- 지적 10: 바깥 인터페이스 Gi0/1에 들어오는 방향으로 걸린 ACL OUTSIDE-IN이 permit ip any any로 끝나 사실상 아무것도 막지 않는다. 인터넷에서 HQ-R1의 VTY와 공개 서버의 내부용 FTP에 접속된다.
- 지적 11: 항목이 정리되지 않았다. 몇 해 전 시험용으로 넣은 TFTP 항목이 남아 있고, 공개 웹 서버의 HTTP 허용 항목이 없어 맨 끝의 permit ip any any 덕분에 겨우 열려 있다.
ACL을 지우고 새로 만들지 말고, 순번을 써서 지금 ACL을 고친다. 영업 LAN은 HQ-R1의 바깥 주소로 PAT 되어 인터넷에 나간다. ISP1, INET, 서버는 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-R1 | Gi0/0 | 10.20.10.1/24 | 영업 LAN, NAT inside |
| HQ-R1 | Gi0/2 | 192.0.2.1/28 | 공개 서버 대역(회사 공인 주소, NAT 없음) |
| HQ-R1 | Gi0/1 | 203.0.113.2/30 | ISP1 쪽, NAT outside, OUTSIDE-IN in |
| ISP1 | Gi0/0 / Gi0/1 | 203.0.113.1/30, 198.51.100.1/24 | 통신사 |
| SALES-PC | | 10.20.10.10/24, GW .1 | 영업 PC |
| WEB-PUB | | 192.0.2.10/28, GW .1 | 공개 웹 서버(HTTP 80은 공개, FTP 21은 사내용) |
| INET | | 198.51.100.200/24, GW .1 | 인터넷 시험 호스트(웹 서버) |

[과제]
1. 고치기 전에 show access-lists로 항목과 적중 수를 기록한다. SALES-PC에서 INET 웹, INET에서 공개 서버 웹에 한 번씩 접속해 보고 적중 수가 어느 항목에서 오르는지 본다.
2. 공개 웹 서버(192.0.2.10)의 HTTP를 허용하는 항목을 순번 10과 20 사이에 끼워 넣는다.
3. 쓰지 않는 TFTP 항목과 마지막의 permit ip any any를 순번으로 지운다.
4. 안쪽에서 시작한 TCP 연결의 돌아오는 세그먼트만 받는 항목과, ICMP 목적지 도달 불가(unreachable) 응답을 받는 항목을 더한다.
5. ACL 맨 앞에 이 ACL을 고친 이유를 적은 remark를 한 줄 넣는다(문구 자유).

[확인]
- show access-lists OUTSIDE-IN (순번과 적중 수), show ip interface GigabitEthernet0/1
- SALES-PC 명령 프롬프트: telnet 198.51.100.200 80(통과), ping 198.51.100.200(통과)
- INET 명령 프롬프트: telnet 192.0.2.10 80(통과), telnet 192.0.2.10 21(차단), telnet 203.0.113.2(차단)`,
  build(L) {
    L.dev('server', 'INET', 720, 60);
    L.dev('router', 'ISP1', 460, 60);
    L.dev('router', 'HQ-R1', 460, 240);
    L.dev('pc', 'SALES-PC', 260, 420);
    L.dev('server', 'WEB-PUB', 660, 420);
    L.link('ISP1', 'Gi0/1', 'INET', 'Fa0');
    L.link('HQ-R1', 'Gi0/1', 'ISP1', 'Gi0/0');
    L.link('HQ-R1', 'Gi0/0', 'SALES-PC', 'Fa0');
    L.link('HQ-R1', 'Gi0/2', 'WEB-PUB', 'Fa0');
    L.cfg('ISP1', `hostname ISP1
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 198.51.100.1 255.255.255.0
      no shutdown
      ip route 192.0.2.0 255.255.255.240 203.0.113.2`);
    L.cfg('HQ-R1', `hostname HQ-R1
      enable secret Nuri#Enable26
      interface GigabitEthernet0/0
      ip address 10.20.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface GigabitEthernet0/2
      ip address 192.0.2.1 255.255.255.240
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      ip access-group OUTSIDE-IN in
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      access-list 1 permit 10.20.0.0 0.0.255.255
      ip nat inside source list 1 interface GigabitEthernet0/1 overload
      ip access-list extended OUTSIDE-IN
      10 permit tcp any host 192.0.2.10 eq 443
      20 permit icmp any any echo-reply
      30 deny ip 10.0.0.0 0.255.255.255 any
      40 permit udp any any eq tftp
      50 permit ip any any
      exit
      line vty 0 15
      password Vty2026
      login`);
    L.host('SALES-PC', { ip: '10.20.10.10/24', gw: '10.20.10.1' });
    L.host('WEB-PUB', { ip: '192.0.2.10/28', gw: '192.0.2.1' });
    L.host('INET', { ip: '198.51.100.200/24', gw: '198.51.100.1' });
    L.server('WEB-PUB', { http: true, ftp: { enabled: true } });
    L.server('INET', { http: true });
  },
  checks: [
    { id: 'out-web', title: 'SALES-PC → INET HTTP(돌아오는 TCP 통과)', points: 3, type: 'tcp', from: 'SALES-PC', to: '198.51.100.200', port: 80 },
    { id: 'out-ping', title: 'SALES-PC → INET ping(echo-reply 통과)', points: 1, type: 'ping', from: 'SALES-PC', to: '198.51.100.200' },
    { id: 'pub-web', title: 'INET → 공개 웹 서버 HTTP(통과)', points: 2, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 },
    { id: 'pub-ftp', title: 'INET → 공개 서버 FTP(차단)', points: 3, type: 'tcp', from: 'INET', to: '192.0.2.10', port: 21, expect: false },
    { id: 'vty', title: 'INET → HQ-R1 텔넷(차단)', points: 2, type: 'remote', from: 'INET', to: '203.0.113.2', proto: 'telnet', expect: false },
    { id: 'seq', title: '공개 웹 허용 항목을 443 항목과 echo-reply 항목 사이에 끼워 넣음', points: 2, type: 'config', device: 'HQ-R1', match: '^ip access-list extended OUTSIDE-IN\\n(?: remark .*\\n)* permit tcp any host 192\\.0\\.2\\.10 eq 443\\n(?: remark .*\\n)* permit tcp any host 192\\.0\\.2\\.10 eq www\\n(?: remark .*\\n)* permit icmp any any echo-reply$' },
    { id: 'no-any', title: 'permit ip any any 삭제', points: 2, type: 'config', device: 'HQ-R1', match: block('permit ip any any'), absent: true },
    { id: 'no-tftp', title: 'TFTP 항목 삭제', points: 1, type: 'config', device: 'HQ-R1', match: block('permit udp any any eq tftp'), absent: true },
    { id: 'est', title: 'established 항목', points: 1, type: 'config', device: 'HQ-R1', match: block('permit tcp any (?:any|host 203\\.0\\.113\\.2) established') },
    { id: 'unreach', title: 'ICMP unreachable 허용', points: 1, type: 'config', device: 'HQ-R1', match: block('permit icmp any (?:any|host 203\\.0\\.113\\.2) unreachable') },
    { id: 'remark', title: 'remark로 변경 이유 기록', points: 1, type: 'config', device: 'HQ-R1', match: block('remark \\S.*') },
    { id: 'applied', title: 'Gi0/1 들어오는 방향 OUTSIDE-IN 유지', points: 1, type: 'config', device: 'HQ-R1', match: ifLine('GigabitEthernet0/1', 'ip access-group OUTSIDE-IN in') },
  ],
  solution: {
    config: {
      'HQ-R1': `ip access-list extended OUTSIDE-IN
        5 remark 2026-12 audit 10-11: outside-initiated traffic denied except public web
        15 permit tcp any host 192.0.2.10 eq www
        no 40
        no 50
        60 permit tcp any any established
        70 permit icmp any any unreachable`,
    },
  },
};

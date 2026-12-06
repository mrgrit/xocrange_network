# E-08. 서버 서비스

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 8 / 전체 12
- 전제 팩: NB 4·5·6, NF 1·4, NH 5(AAA)
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 22쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — 서버 TCP 서비스 HTTP 80·HTTPS 443·FTP 21·DNS 53(`src/engine/forward.js:354-358`), DNS A·CNAME(`:400-408`), 서버 DHCP 풀, NTP·Syslog·RADIUS·TACACS+(`test/mgmt.test.js` 해당 시험), TFTP·FTP 파일(`test/ops.test.js`), 검증+(nd-04a-services)의 서버 DHCP·DNS·NTP·Syslog. 빈 곳: 이메일 서버(SMTP·POP3, src 전체에 서비스 없음, `src/engine/acl.js:5`의 포트 이름만), 웹 페이지 편집(`src/model.js:263` `page` 미사용, `src/host/web.js:40` 고정 응답), DNS MX, 랩 해답 형식에서 서버 HTTPS 켜고 끄기(`tools/lab-kit.mjs` `setServer`에 https 항목 없음 — 랩은 SRV-WEB의 HTTPS를 켜진 채로 둔다). 검증+(ne-e08-servers)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
서버 VLAN에 서비스를 나눠 올리고, 망 장비의 릴레이·NAT·ACL·AAA 설정이 그 서비스와 맞물려 사용자·관리자·외부가 각자 허용된 서비스에만 닿게 하는 능력.

## 학습 목표
1. DNS 서버에 A·CNAME 레코드를 넣고 사용자 VLAN DHCP 풀이 그 DNS를 알리게 한다.
2. 여러 VLAN의 DHCP 풀을 서버 한 대에 두고 L3 스위치 릴레이로 전달한다.
3. 웹 서버를 정적 NAT로 외부에 열고, 인터넷 쪽 ACL로 80·443만 허용한다.
4. TFTP·FTP 서버로 장비 설정을 백업하고, NTP·Syslog 서버에 장비를 맞춘다.
5. RADIUS 서버로 장비 VTY 로그인을 인증하고 서버가 죽었을 때 로컬 계정으로 넘어가는 것을 확인한다.

## 새로 설명하는 개념
- 없음. 서비스별 포트와 망 장비 설정의 대응표(서비스 → 포트 → 릴레이/NAT/ACL 항목)를 해설 요점에 둔다.

## 준비와 완료 기준
- 준비: 랩 `ne-e08-servers`. 망 장비의 VLAN·트렁크·SVI·정적 경로와 서버 주소는 구성되어 있고 서버 서비스는 꺼져 있다(SRV-WEB의 HTTPS·FTP만 출고 상태대로 켜져 있어 FTP는 학습자가 꺼야 한다).
- 완료 기준: 사용자 PC가 DHCP로 주소·DNS를 받고 이름으로 내부 웹·FTP에 닿으며, INET에서 공인 주소로 HTTP·HTTPS가 열리고 다른 포트는 막히며, 장비 백업이 서버에 남고, VTY 로그인이 RADIUS로 된다. 채점 100%.

## 과제 구성
- 토폴로지(14대): 서버 4(SRV-DNS DNS·DHCP, SRV-WEB, SRV-FILE TFTP·FTP, SRV-MGMT NTP·Syslog·RADIUS), MLS1, 접근 스위치 2, 경계 라우터 EDGE, ISP, INET, PC 3, ADMIN PC. 주소: VLAN 10·20·30·100 = 192.168.10·20·30·100.0/24, EDGE–MLS1 10.10.0.0/30, EDGE 공인 203.0.113.2/29, WEB 공인 203.0.113.5, INET 198.51.100.100, 도메인 ws.example.
- 요구사항 요지: DNS 레코드(A 3개, CNAME 1개), DHCP 풀 3개(VLAN별 게이트웨이·DNS·시작 주소·최대 수), MLS1 릴레이, WEB HTTP 켬·FTP는 FILE에서만, FILE FTP 계정·TFTP 켬, EDGE·MLS1 running-config TFTP 백업, NTP·Syslog 서버 지정, RADIUS 클라이언트·키·사용자, `aaa new-model`과 로그인 방식(그룹 radius 뒤 local, 로컬 비상 계정), SSH만, WEB 정적 NAT와 PAT, 인터넷 inbound 확장 ACL(새 연결은 80·443만, `established`·echo-reply 응답 허용), 사용자 VLAN → 관리 서버 차단(위치는 학습자가 정함), 저장.

## 과제 읽기
서비스마다 "누가 쓰는가, 어느 포트인가, 망 장비에서 무엇이 필요한가"를 한 줄로 정리한 서비스 표를 만든다. 서버 설정 화면 작업과 장비 CLI 작업을 나눠, 서버 쪽을 먼저 켜야 장비 쪽 확인이 된다는 순서를 표시한다.

## 설계(주소·VLAN·경로 표)
- 서비스 표: 서버, 서비스, 포트, 사용자 범위, 망 장비 항목.
- DHCP 표: 풀 이름, 게이트웨이, DNS, 시작 주소, 최대 수, 릴레이 SVI.
- 경계 표: 정적 NAT 대응, inbound ACL 항목, 적용 인터페이스.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 서비스 표, DHCP 표, 경계 표 |
| 2 | DNS·DHCP | 45분 | 레코드, 풀, 릴레이, PC 임대 |
| 3 | 웹·파일 | 35분 | HTTP·HTTPS, FTP 계정, TFTP 백업 |
| 4 | NTP·Syslog | 25분 | 서버 켜기, 장비 지정 |
| 5 | AAA | 35분 | RADIUS 클라이언트·사용자, aaa 로그인, 대체 시험 |
| 6 | 경계 | 35분 | 정적 NAT, inbound ACL, 내부 차단 |
| 7 | 자가 채점·저장 | 30분 | 서비스별 허용·거부, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
PC `ipconfig /all`(DNS), `nslookup`·이름 `ping`, PC `curl http://www…/`, INET `curl` 공인 주소와 `telnet <공인 주소> 21` 거부, 서버 파일 목록의 백업 파일, `show ntp status`, Syslog 화면, ADMIN `ssh -l`로 RADIUS 사용자 로그인, 장비 `show aaa servers`(`src/ios/config-mgmt.js:255`)와 서버를 끈 뒤 로컬 계정 로그인.

## 해설 요점
- 서버 서비스는 켜야 포트가 열린다. 서버 기본값은 HTTP·HTTPS·FTP가 켜져 있고 DNS·DHCP는 꺼져 있다(`src/model.js:262-263`). 과제가 끄라고 한 서비스를 확인한다.
- 정적 NAT와 inbound ACL을 함께 쓰면 ACL은 공인 주소 기준으로 쓴다.
- RADIUS 서버가 응답하지 않을 때만 다음 방식(local)으로 넘어간다. 키가 틀린 것과 서버가 죽은 것은 결과가 다르다(`test/mgmt.test.js` "AAA: RADIUS login, wrong key and dead server fall back to local").
- CNAME은 A 레코드를 거쳐 해석된다(`src/engine/forward.js:405`).

## 실습
### 과제 E-08 (240분) — 검증+(ne-e08-servers)
- 상황: 서버실을 새로 꾸리고 서비스를 개통한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 이메일 요구는 넣지 않는다.

## 채점
- 검사 35개, 100점, 다섯 영역: 1. DNS·DHCP 28(`hostIp` dhcp·서브넷 3건, `show` ipconfig 시작 주소·DNS, `config` 릴레이, `show` 이름 ping 3건 — CNAME 포함), 2. 웹·파일 18(`tcp` 80·443·21, `tcp` expect false WEB 21, `tftpFile` 백업 2건), 3. 시간·로그 14(`show` ntp status 2건, `syslog` 2건, `ping` ADMIN → SRV-MGMT), 4. AAA 20(`show` test aaa, `cli` RADIUS 사용자 콘솔 로그인 2건, `remote` ssh 허용·텔넷 거부, `failover` SRV-MGMT에 닿지 않을 때(MLS1 Vlan100 shutdown) 로컬 계정 `cli` 로그인 2건), 5. 경계·접근 제어 20(`tcp` INET → 공인 80·443, `ping`·`tcp` expect false INET → 공인 ping·21, `show` 정적 NAT 항목, `ping` PC → INET, `ping` expect false 사용자 → 관리 서버, `saved` 2건).
- 다른 정답·오답 시험: `test/labs-ne.test.js`(오답: CNAME 누락, WEB FTP 켜 둠, inbound ACL의 echo-reply 누락, RADIUS 클라이언트 MLS1 누락, 정적 NAT 누락).

## 영상
- 과제 풀이편(약 15분): 훅 — PC가 주소는 받았는데 이름 `ping`만 실패하는 장면 → 서비스 표로 과제 정리 → DNS 레코드와 DHCP 풀의 DNS 칸 → 릴레이 → 웹·FTP·TFTP → RADIUS 로그인과 서버를 끈 뒤 로컬 대체 → 경계 ACL 짝 시험 → 채점 결과 → 다음 과제(이중화) 예고.

## 실제 장비와의 차이
- 이메일 서버가 없다. 대회 범위에는 있으나 이 과제에서는 범위 밖으로 둔다.
- 웹 응답은 서버 이름만 담은 고정 페이지라 페이지 내용을 바꾸는 요구는 채점할 수 없다(`src/host/web.js:40`).
- DNS는 A·CNAME만 해석하고 MX가 없다(`src/engine/forward.js:400-408`).

## 확인 문제 후보
- PC가 주소는 받았는데 이름 해석이 안 된다. DHCP 풀과 DNS 서버에서 각각 확인할 것을 쓴다.
- INET → WEB 443이 막힌다. NAT와 ACL 중 무엇을 먼저 보는가?
- RADIUS 키가 틀렸을 때와 서버가 꺼졌을 때 로그인 결과의 차이를 쓴다.
- CNAME 하나와 A 하나로 이름 두 개를 같은 서버로 보내는 레코드를 쓴다.

## 참고 자료
- [1] RFC 1034, Domain Names — Concepts and Facilities. https://www.rfc-editor.org/rfc/rfc1034
- [2] RFC 2131, Dynamic Host Configuration Protocol. https://www.rfc-editor.org/rfc/rfc2131
- [3] RFC 2865, Remote Authentication Dial In User Service (RADIUS). https://www.rfc-editor.org/rfc/rfc2865
- [4] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [5] RFC 5321, Simple Mail Transfer Protocol. https://www.rfc-editor.org/rfc/rfc5321

## 열린 문제
1. 이메일 서버는 범위 밖(2026-12-06 결정). 과제에 메일 항목을 넣지 않는다.
2. 웹 페이지 편집을 넣으면 "WEB의 첫 화면에 지정 문구" 같은 요구를 채점할 수 있다.

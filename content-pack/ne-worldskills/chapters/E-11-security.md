# E-11. 보안

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 11 / 전체 12
- 전제 팩: NB 6, NF 6, NH 1·2·3·4·5
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 26쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/l2sec.test.js`(가짜 DHCP 서버 차단, 옵션 82, DAI와 ARP ACL, IP Source Guard·protected 포트, errdisable recovery), `test/mgmt.test.js`(RADIUS 로그인과 local 대체, TACACS+ SSH), ACL `established`(`src/engine/acl.js:75`, `:132` ACK 비트 확인), 검증(nh-02a-port-security), 검증(nh-03a-dhcp-snooping-dai), 검증(nh-05a-aaa-ssh), 검증+(nd-05a-security), 과제 랩 검증+(ne-e11-security). 빈 곳: ZPF·ASA 방화벽(`zone-pair`·`ip inspect` 0건, `src/model.js:19-30` 장비 종류에 방화벽 없음), 802.1X 유선(`dot1x` 0건), `login block-for` 동작(`src/ios/config.js:328` 받아서 저장만)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
장비 접근, 접근 계층 L2, 망 경계를 겹겹이 잠그고, 막아야 할 것은 막히고 허용할 것은 그대로 되는지를 짝 시험으로 증명하는 능력(NCS 능력단위 "스위치 보안").

## 학습 목표
1. enable secret·암호 암호화·배너·로컬 사용자·SSH로 장비 접근을 잠그고 AAA(RADIUS·TACACS+, local 대체)로 VTY 로그인을 인증한다.
2. 포트 보안(sticky, 위반 모드)과 errdisable 자동 복구를 설정하고 위반 상태를 읽는다.
3. DHCP 스누핑으로 가짜 DHCP 서버를 막고, DAI·IP Source Guard로 바인딩 밖 단말을 막는다.
4. 확장 ACL `established`로 내부에서 시작한 TCP 응답만 들어오게 하는 경계 필터를 건다.
5. 허용·거부 짝 시험표를 만들어 모든 보안 요구를 확인한다.

## 새로 설명하는 개념
- 없음. `established` ACL은 상태 기반 방화벽이 아니라 ACK 비트만 보는 필터라는 점을 해설 요점에서 짚는다.

## 준비와 완료 기준
- 준비: 랩 `ne-e11-security`. 주소·라우팅·DHCP 중계·NAT, SRV의 DHCP·RADIUS·TACACS+ 계정은 구성되어 있다. ACC2 한 포트에 가짜 DHCP 서버(ROGUE)가, ACC1 회계 PC 포트에 외부인 노트북(GUEST-LT)이 붙어 있다.
- 완료 기준: PC가 정상 DHCP 서버에서만 주소를 받고, 허용되지 않은 단말 MAC이 포트에 붙으면 위반 처리되며, 관리 접속은 관리 VLAN에서 SSH·AAA로만 되고, 인터넷에서 내부로 새 연결은 막히되 내부에서 시작한 웹 접속은 된다. 채점 100%.

## 과제 구성
- 토폴로지(16대): EDGE, MLS, ACC1·ACC2, PC 4, GUEST-LT, 고정 주소 프린터 PRN(서버로 대체), SRV(DHCP·RADIUS·TACACS+), ROGUE, ADMIN, DMZ의 WEB, ISP, INET. 주소는 대회형 자체 설계(VLAN 10·20 사용자, 30 회계, 99 관리, 100 서버 = 172.16.v.0/24, DMZ 172.16.200.0/24, WEB 공인 203.0.113.5 정적 NAT, INET 198.51.100.10).
- 요구사항 요지: 전 장비 enable secret·`service password-encryption`·배너, 로컬 사용자, SSH v2, `aaa new-model`과 로그인 방식(MLS·접근은 RADIUS 뒤 local, 경계는 TACACS+ 뒤 local), VTY 관리 VLAN 제한, 접근 포트 포트 보안(최대 수·sticky·위반 모드), 회계 PC 포트의 정적 MAC과 shutdown, errdisable recovery, BPDU Guard, 스누핑(VLAN·신뢰 포트·속도 제한)과 옵션 82 대처, DAI와 고정 주소 단말용 ARP ACL, IP Source Guard, 경계 inbound 확장 ACL(`established`, 공개 웹 하나만 허용), (방화벽 요구는 엔진 빈 곳이라 넣지 않음).

## 과제 읽기
요구를 장비 접근, L2, 경계 세 층으로 나누고 층마다 허용 시험과 거부 시험을 짝으로 적는다. 스누핑을 켜는 순간 DHCP·DAI·IP Source Guard가 연쇄로 영향을 받으므로 순서(스누핑 → 재임대 → DAI → IP Source Guard)를 정한다. 고정 주소 단말은 바인딩이 없어 DAI·IP Source Guard에 막힌다는 점을 표시한다.

## 설계(주소·VLAN·경로 표)
- 접근 표: 장비, 로그인 방식(방법 목록), 서버, 대체 방식, VTY ACL.
- L2 표: 포트 범위, 포트 보안 값, BPDU Guard, 스누핑 신뢰 포트, DAI 신뢰 포트, 예외 단말과 ARP ACL.
- 경계 표: ACL 이름, 항목, 적용 인터페이스·방향, 허용·거부 시험.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 세 층 표, 짝 시험표 |
| 2 | 장비 접근 | 35분 | 암호·배너·SSH, VTY ACL |
| 3 | AAA | 35분 | RADIUS·TACACS+ 서버 항목, 방법 목록, 대체 시험 |
| 4 | 포트 보안 | 25분 | 값, sticky, errdisable recovery, BPDU Guard |
| 5 | 스누핑·DAI·IPSG | 50분 | 스누핑, 옵션 82, 재임대, DAI·ARP ACL, IPSG |
| 6 | 경계 ACL | 25분 | established, 공개 웹 |
| 7 | 자가 채점·저장 | 35분 | 짝 시험 전부, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
콘솔 로그인과 `show running-config`의 암호 형식, ADMIN `ssh -l`로 RADIUS·TACACS+ 사용자 로그인, 서버를 끈 뒤 local 로그인, PC에서 VTY 거부, `show port-security interface`, `show ip dhcp snooping binding`(정상 서버 임대만), PC `ipconfig /all`의 DHCP Servers, `show ip arp inspection`, `show ip verify source`, INET → 내부 `telnet` 거부와 공개 웹 `curl` 허용, 내부 PC → INET `curl` 허용.

## 해설 요점
- 가짜 DHCP 서버 포트를 신뢰로 두면 스누핑이 소용없다. 신뢰는 정상 서버 쪽 업링크에만 둔다.
- 고정 주소 단말은 스누핑 바인딩이 없어 DAI에 막힌다. ARP ACL로 예외를 준다(`test/l2sec.test.js` "DAI drops a statically addressed host until an ARP ACL covers it").
- AAA 방법 목록에서 local은 서버가 응답하지 않을 때만 쓰인다. 키가 틀리면 거부된다.
- `established`는 ACK·RST가 켜진 TCP만 통과시킨다. 내부에서 시작한 UDP(DNS 등) 응답은 따로 허용해야 한다.

## 실습
### 과제 E-11 (240분) — 검증+(ne-e11-security)
- 상황: 보안 점검에서 장비 접근, 접근 포트, 경계 필터가 모두 지적됐다. 한 번에 보강한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 짝 시험표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(ne-e11-security).

## 채점
- 검사(100점, 56항목, 여섯 영역): 장비 접근 18(`config` secret 해시·암호화·사용자·SSH v2, `show` 배너, `remote` ssh 허용·텔넷 거부·VTY ACL 거부), AAA 17(`cli` 콘솔 로그인 RADIUS·TACACS+ 사용자와 서버 응답 시 로컬 거부, `show` aaa servers, `config` 방법 목록, `failover` 서버 장애 시 로컬 로그인), 포트 보안 18(`show` port-security, `config` sticky·정적 MAC·BPDU Guard, `failover` 외부 노트북 ping → Secure-shutdown, `show` errdisable recovery), 스누핑·DAI·IPSG 27(`show` 스누핑 VLAN·신뢰·속도 제한·바인딩, `hostIp` 정상 서버 서브넷 4건, `show` ipconfig /all DHCP Servers, `show` DAI·ARP ACL, `ping` 고정 주소 단말, `show` verify source), 경계 ACL 16(`tcp` INET → 공개 웹 80 허용·443·21·EDGE 22 거부, `tcp` 내부 → INET 80, `ping` echo-reply, `config`·`show` 적용·established), 마감 4(`saved`).

## 영상
- 과제 풀이편(약 15분): 훅 — PC가 엉뚱한 게이트웨이 주소를 받아 인터넷이 안 되는 화면(가짜 DHCP 서버) → 세 층 짝 시험표 → 장비 접근과 AAA, 서버를 끈 뒤 local 대체 → 스누핑으로 가짜 서버 차단, 고정 주소 프린터가 DAI에 막히는 실패와 ARP ACL → 경계 `established` 짝 시험 → 채점 결과 → 다음 과제(고장 복구) 예고.

## 실제 장비와의 차이
- ZPF·ASA가 없다. 대회 범위(대회 지정 시뮬레이터 기능 전부)에는 방화벽이 들어갈 수 있으므로 이 과정에서는 범위 밖으로 두고(2026-12-06 결정) 경계 보호를 `established` ACL로 한다.
- `login block-for`는 받아서 저장만 하고 로그인 실패 차단이 동작하지 않는다(`src/ios/config.js:328`).
- `storm-control`은 설정 저장 시험만 있다(`test/l2sec.test.js` 설정 왕복 시험). 효과는 원고 쓸 때 확인한다.
- ARP 위장·MAC 폭주 같은 공격 단말이 없다(`docs/content-pack-estimate.md` 4절 우선 1). 가짜 DHCP 서버는 DHCP를 켠 일반 서버로 만든다(`test/l2sec.test.js` 첫 시험과 같은 방식).

## 확인 문제 후보
- 스누핑을 켠 뒤 고정 주소 프린터만 통신이 끊겼다. 원인과 해결 두 가지를 쓴다.
- AAA 방법 목록 `group radius local`에서 RADIUS 키가 틀렸을 때 로그인 결과를 쓴다.
- `established` ACL로 막을 수 없는 트래픽의 예를 들고 이유를 쓴다.
- 포트 보안 위반 모드 세 가지의 차이를 카운터와 포트 상태로 비교한다.

## 참고 자료
- [1] RFC 2865, Remote Authentication Dial In User Service (RADIUS). https://www.rfc-editor.org/rfc/rfc2865
- [2] RFC 8907, The Terminal Access Controller Access-Control System Plus (TACACS+) Protocol. https://www.rfc-editor.org/rfc/rfc8907
- [3] RFC 3046, DHCP Relay Agent Information Option. https://www.rfc-editor.org/rfc/rfc3046
- [4] Cisco, Zone-Based Policy Firewall Design and Application Guide (원고 쓸 때 URL 확인)

## 열린 문제
1. 방화벽(ZPF·ASA)은 범위 밖(2026-12-06 결정). 경계 보호는 `established` ACL로 한다.
2. 802.1X 유선 인증은 엔진에 없다. 대회 설명서 "PEAP 인증"이 무선만 뜻하는지 공개과제로 확인한다.

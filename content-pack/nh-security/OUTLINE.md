# NH 네트워크 보안 — 팩 구성안

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 기준 커밋 `54ab2e9`.
- 선수 팩: NA, NB (NF 권장. NF 6장의 SSH·VTY 제한을 건너뛴 독자는 1장의 요약 절로 보충한다)
- 시나리오: 누리마켓 n2(본사·부산 물류센터, OSPF, DHCP, NAT, ACL, HSRP, GRE) → 보안 감사 지적 사항을 모두 고친 n2 보강판
- 장·실습: 8장, 실습 22 (기존 5 + 2026-12-06에 쓴 17, 종합 평가 1 포함). 모두 `test/labs.test.js` 정답 100%, 새 13개는 `test/labs-nh.test.js`, nh-04c-zone-firewall은 `test/labs-zpf.test.js`, nh-04d-asa-edge는 `test/labs-asa.test.js`, 시험 단말 실습 nh-02c·nh-03d는 `test/labs-threatsim.test.js`에서 다른 정답·오답도 검사
- 규칙: [../SERIES.md](../SERIES.md), 장 양식: [../CHAPTER-TEMPLATE.md](../CHAPTER-TEMPLATE.md), 장 색인: [chapters/README.md](chapters/README.md)

## 1. 쓰는 방식

SERIES.md 3절에 따라 보안 교재 원칙(공격 일지·탐지 대조)은 공격 단말이 엔진에 들어온 뒤 적용한다. 그전까지 이 팩은 **방어 설정 → 통과 시험(허용해야 할 통신이 되는지) → 차단 시험(막아야 할 통신이 막히는지) → 계수기·로그 확인** 순서로 쓴다. 차단 시험의 상대는 지금 엔진으로 만들 수 있는 것만 쓴다: 불법 DHCP 서버(서버 장비의 DHCP 서비스, nh-03a의 ROGUE), 주소를 고정으로 바꾼 PC, 인증 키가 없는 라우터, 허가되지 않은 사용자 계정, 허가되지 않은 출발지 주소. 장마다 「열린 문제」에 공격 단말이 들어오면 무엇을 더 보일 수 있는지를 적는다. 2026-12-06에 교육용 시험 단말(`testhost`, `src/host/threat-sim.js`)이 들어와 2·3장은 차단 시험의 상대로 이것을 쓴다: 가짜 DHCP 서버, DHCP 풀 비우기, ARP 응답 위장, IP 위장, MAC 표 채우기, 더 좋은 BPDU, 트렁크 요청, 이중 태그. 시험 단말은 시뮬레이터 안의 표와 상태만 바꾸고 저장되지 않는다. 포트 검색·무차별 로그인 시도는 아직 없다.

## 2. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 장비 접근 보안 | nh-01a-device-passwords, nh-01b-mgmt-access | enable secret·암호 암호화·배너·로컬 계정으로 콘솔 잠그기, SSH 전용 VTY와 관리 VLAN 출발지 제한, 바깥쪽 CDP 끄기 | 검증+(nh-01a, nh-01b). 빈 곳: login block-for, 명령별 privilege 강제, exec-timeout 동작, 상대 장비 쪽 CDP 표시 |
| 2 포트 보안 | nh-02a-port-security, nh-02b-access-edge-hardening, nh-02c-threat-sim-access | sticky·maximum·위반 모드, err-disabled 복구, 빈 포트 차단·주차 VLAN, BPDU Guard, protected port, 시험 단말로 MAC 표 채우기·DHCP 풀 비우기·더 좋은 BPDU·트렁크 요청·이중 태그가 막히는지 확인 | 검증(nh-02a), 검증+(nh-02b, nh-02c). 빈 곳: port-security aging, MST의 root guard |
| 3 DHCP 스누핑·DAI·IP Source Guard | nh-03a-dhcp-snooping-dai, nh-03b-ip-source-guard, nh-03c-snooping-relay, nh-03d-threat-sim-dhcp-arp | 불법 DHCP 서버 차단, 옵션 82와 릴레이, DAI와 ARP ACL, IP Source Guard와 고정 바인딩, 시험 단말로 가짜 DHCP·ARP 위장·IP 위장이 막히는지 확인 | 검증(nh-03a), 검증+(nh-03b, nh-03c, nh-03d). 빈 곳: DAI 속도 제한 동작 |
| 4 ACL 심화 | nh-04a-acl-established, nh-04b-control-plane-auth, nh-04c-zone-firewall, nh-04d-asa-edge | 이름 ACL 순번 편집, established로 돌아오는 TCP만 허용, 영역 기반 방화벽(INSIDE·DMZ·OUTSIDE·self, inspect 세션, NAT 뒤 실제 주소), ASA(nameif·security-level, object NAT, 실제 주소 access-group, inspect icmp, SSH 관리 제한, packet-tracer), OSPF MD5 인증과 NTP 인증으로 제어·관리 평면 보호 | 검증+(nh-04a, nh-04b, nh-04c, nh-04d). 빈 곳: time-range, IOS object-group, IOS ACL log 메시지, ACL 순번·적중 수 보존 |
| 5 AAA와 RADIUS·TACACS+ | nh-05a-aaa-ssh, nh-05b-tacacs-fallback | RADIUS 방식 목록과 local 대체, TACACS+ 서버 그룹, 서버 장애 시 동작 확인 | 검증(nh-05a), 검증+(nh-05b). 빈 곳: 권한 부여·계정 기록(authorization·accounting) |
| 6 IPsec 사이트 간 VPN과 GRE over IPsec | nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti, nh-06d-ipsec-troubleshoot | crypto map·NAT 예외·바깥 ACL, GRE over IPsec, VTI 위 OSPF, 1·2단계 실패 진단 | 검증+(nh-06a, nh-06b, nh-06c, nh-06d). 빈 곳: IKEv2·인증서·NAT-T, 시뮬레이션 모드의 ESP 표시 |
| 7 무선 보안 | nh-07a-wlan-enterprise, nh-07b-guest-isolation | 직원 WLAN을 WPA2-Enterprise로 바꾸고 퇴사자 계정 차단, 손님 VLAN을 ACL로 사내망과 분리 | 검증+(nh-07a, nh-07b). 빈 곳: WPA3, 클라이언트 격리, 유선 802.1X, DHCP 요청의 ACL 적용 |
| 8 보안 종합 | nh-08a-security-audit(종합 평가) | 감사 보고서의 지적 사항을 읽고 우선순위를 정해 누리마켓 n2 전체를 보강, 통과·차단 시험표 제출 | 검증+(nh-08a). 공격 단말 이후 공격 일지·탐지 대조로 확장 |

## 3. 종합 평가 (nh-08a-security-audit)

학습자에게 「누리마켓 사내망 보안 감사 보고서」(지적 사항 12건)와 n2 축소 토폴로지 15대(INET, ISP1, HQ-R1, HQ-D1, HQ-A1, BS-R1, BS-PC, SRV, ADMIN, SALES-1, SALES-2, GUEST-PC, ROGUE-R, ROGUE-DHCP, STRAY-NB)를 준다. HQ-D2·HQ-A2·무선은 넣지 않았고, 손님은 유선 GUEST-PC(VLAN 40), AAA는 SRV의 RADIUS다. 학습자는 지적 사항마다 위험도와 조치를 정리하고, 1~7장의 방법으로 고친 뒤, 허용해야 할 통신과 막아야 할 통신을 표로 만들어 직접 시험한다. 채점은 영역별 점수표(`scoreTable`, nd-05a와 같은 방식)로 낸다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| 장비 접근(지적 1~3) | enable secret만 있음(`config`, absent로 enable password 없음), SSH 성공·텔넷 거부(`remote`), 관리 VLAN 밖 출발지 SSH 거부(`remote` expect false), VTY access-class(`config`) |
| 접근 포트(지적 4·5) | 포트 보안 restrict·최대 2(`show` port-security), 허가 안 된 노트북 포트와 빈 포트 꺼짐(`show interfaces status`) |
| DHCP·ARP(지적 6·7) | 스누핑 VLAN·신뢰·비신뢰 포트·바인딩(`show`), 단말 정상 주소(`hostIp`), DAI 활성(`show`)·업링크 신뢰(`config`), 영업 PC → 서버(`ping`) |
| 경계 ACL(지적 8·9) | 바깥에서 HQ-R1 SSH 거부(`remote` expect false), 안쪽에서 바깥 HTTP 허용(`tcp`), permit ip any any 삭제·established(`config`), 손님 → 사내망 차단(`ping` expect false)·바깥 웹 허용(`tcp`), GUEST-IN 적용(`config`) |
| 제어 평면(지적 10) | ROGUE-R 인접 없음(`show` absent), 주입 경로 없음(`route` expect false), MD5 키(`config`), 정상 이웃 2개(`ospfNeighbors`), 사내 경로(`route`) |
| AAA(지적 11) | RADIUS 인증 성공(`show` test aaa), 방식 목록(`config`), 서버 장애 시 비상 계정 로그인(`failover`) |
| VPN(지적 12) | 지사 LAN 통신(`ping`), 본사·지사 IPsec SA 패킷 증가(`ipsecSa`), tunnel protection(`config`), 터널 너머 OSPF 경로(`route`) |
| 저장 | HQ-R1·HQ-D1·HQ-A1·BS-R1 설정 저장(`saved`) |

## 4. 영상

강의 8 + 실습 8 + 소개 1 = 17편. 소개편은 감사 보고서 한 장을 훅으로 쓰고("지적 사항 12건, 이 중 몇 건을 지금 고칠 수 있나"), 팩 끝의 종합 평가 장면을 미리 보인다. 숫자(차단 계수, 채점 점수)는 녹화 때 실제로 나온 값만 쓴다. 보안 공격 실습 영상 규칙(영상 SKILL 12.6)은 공격 단말이 들어온 뒤의 개정판에 적용한다.

## 5. 교재

3권 「네트워크 운영·장애·보안」의 NH 부(PLAN.md 3절). NF·NG 부와 같은 누리마켓 n2 토폴로지를 쓴다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

- 암호 저장: `secret` 값은 실제 Cisco 알고리즘이 아니라 시뮬레이터 고유의 일방향 해시를 `5 $1$…` 모양으로 보인다. `password 7`은 되돌릴 수 있는 난독화다(`src/ios/secrets.js` 1~3줄). 출력 문자열을 실제 장비와 대조하지 않게 한다.
- 받아들이기만 하고 동작하지 않는 명령: `login block-for`, `security passwords min-length`(running-config에 남지만 동작 없음, `src/ios/config.js` 328줄), `privilege exec level N 명령`(저장만 됨, `src/engine/services.js` 36줄, `src/ios/runconfig-mgmt.js` 107줄), `exec-timeout`(저장만 됨, `src/ios/config.js` 569줄), `storm-control`과 DHCP 스누핑·DAI의 속도 제한(표시만 됨, `src/ios/show-l2sec.js` 30·75줄), `aaa authorization`·`aaa accounting`(`src/ios/config-mgmt.js` 409~413줄).
- IP Source Guard는 출발지 위장을 걸러 내는 기능인데, 일반 단말은 주소를 위장하지 않으므로 보호 포트에 들어오는 단말 자신의 IP·MAC을 바인딩과 대조하는 것으로 근사한다(`src/engine/l2sec.js` ipsgPass). 시험 단말의 `sim ip-claim`은 같은 대조(`sourceGuard`)를 위장한 출발지로 거친다.
- 시간: err-disabled 자동 복구는 실제 시간으로 흐른다(`src/engine/l2sec.js` 52~58줄). 제어 평면은 변경 즉시 수렴한다.
- IPsec: IKEv1·사전 공유 키만 있다. 첫 관심 패킷은 협상 중 버려진다(README 지원 범위, `test/ipsec.test.js` 107줄).
- 표시: ACL 순번은 running-config에 없고 저장·불러오기 뒤 10 단위로 다시 매겨지며 적중 수도 0이 된다. (2026-12-06 해결: 상대 장비의 `show cdp neighbors`가 이쪽 `no cdp enable`을 반영하고, `show ip ospf interface`에 "Message digest authentication enabled"·"Youngest key id is n" 줄이 나온다. NTP 인증 키가 `ntp authentication-key 1 md5 <암호문> 7`로 남는 것은 실제 IOS와 같다. IOS는 NTP 키를 늘 type 7로 숨겨 적는다.)
- 영역 기반 방화벽: `match protocol`은 잘 알려진 포트로만 판정한다. 응용 계층 검사는 HTTP 요청 줄(메서드, URI)만 보고 PC `curl` 요청에만 걸린다. 시뮬레이터 TCP는 FIN으로 닫지 않으므로 TCP 세션은 `tcp idle-time`까지 남는다. `one-minute`·`tcp finwait-time`은 저장만 한다(`src/engine/zpf.js`). (2026-12-06 해결: 세션 유휴 시간 만료와 반열림 세션, `parameter-map type inspect`(유휴 시간, `sessions maximum`, `max-incomplete`, `audit-trail`, `alert`, global), HTTP 검사(`class-map`/`policy-map type inspect http`, `reset`·`log`), IPv6 방화벽(`src/engine/forward6.js`), `test/engine-zpf2.test.js`.)
- ASA(`src/asa/`): 라우팅 모드 단일 컨텍스트, 정적 경로만 있다(OSPF·EIGRP·BGP, failover 쌍, VPN, 투명 모드, IPv6 없음. `show failover`는 「Failover Off」). 연결 표와 xlate는 시간으로 만료되지 않는다. 판정에 쓰는 검사는 `inspect icmp`(와 `icmp error`)뿐이고 나머지 기본 `inspect` 줄은 저장만 한다. syslog는 302013~302021, 305009·305011, 106001·106006·106014·106015·106023, 605004·605005 등 일부만 만든다. packet-tracer는 실제 장비보다 단계가 적다.
- DHCP: 단말의 DHCP 요청(0.0.0.0:68 → 255.255.255.255:67)은 실제 장비처럼 받는 인터페이스의 들어오는 ACL을 거친다(`src/engine/forward.js` dhcpAclDenied). 손님 ACL에서 bootps를 빠뜨리면 `ipconfig /renew` 뒤 주소를 받지 못하므로 7장 `nh-07b`에서 채점한다. 이미 받은 임대는 ACL을 건 뒤에도 갱신 전까지 남는다.
- VTY 판정: 접속은 비어 있는 vty 줄 중 번호가 가장 낮고 `transport input`이 그 프로토콜을 받는 줄을 쓰고, 그 줄의 access-class·login으로 판정한다(`src/engine/forward.js` serviceCheck). 0~4번이 열린 세션으로 모두 차 있으면 다음 접속은 5번 줄로 가므로 `line vty 5 15`에도 같은 제한을 건다. 실제 장비와 같다.
- 무선: 설정은 GUI 창으로만 하고, 보안 방식은 개방·WPA2-PSK·WPA2-Enterprise 세 가지다(`src/wireless/config.js` 10줄). WPA2-Enterprise는 사용자 이름·암호를 RADIUS로 확인하는 것까지 흉내 내며 EAP 방식·인증서는 없다.

## 7. 엔진에 더 있어야 하는 것 (빈 곳, 우선순위)

| 우선 | 항목 | 근거(없음을 확인한 방법) | 장 |
|---|---|---|---|
| 3 | ZPF의 HTTP 밖 응용 계층 검사(FTP 데이터 채널 등)와 TCP 연결 종료(FIN·RST) (parameter-map·HTTP 검사·세션 유휴 만료·IPv6는 2026-12-06 해결) | `src/engine/zpf.js` 머리 주석, 시뮬레이터 TCP에 FIN 없음(`src/engine/forward.js` tcpConnect) | 4 |
| 3 | ASA의 동적 라우팅(OSPF), failover 쌍, 연결 시간 만료, ICMP 밖 응용 계층 검사 (ASA 장비는 2026-12-06에 들어옴: `src/asa/`, 실습 nh-04d-asa-edge) | `src/asa/model.js` syncRoutes는 정적 경로만, `src/asa/engine.js`에 만료 없음 | 4, 8 |
| 3 | `ip inspect`(CBAC) | `src/ios`에 `ip inspect` 없음 | 4 |
| 2 | ACL `log`의 `%SEC-6-IPACCESSLOGP` 메시지 생성 | `src/engine/acl.js` 56·76줄은 구문만 읽고, 이 메시지를 만드는 곳이 없음 | 4, 8 |
| 2 | `login block-for`·`login quiet-mode`의 실제 동작 | `src/ios/config.js` 328줄 catch-all | 1 |
| 2 | 명령별 privilege 강제(수준 2~14) | 수준 5로 들어가 `configure terminal`이 열리는 것을 확인(2026-12-06, 기준 커밋). `src/ios/config-mgmt.js` 62~64줄은 수준 2~14를 특권 EXEC로 보냄 | 1, 5 |
| 2 | `aaa authorization exec`·`aaa accounting` | `src/ios/config-mgmt.js` 409~413줄 catch-all | 5 |
| 2 | time-range, IOS object-group ACL (ASA object-group은 있음) | `src/ios`·`src/engine`에 `time-range`·`object-group` 없음 | 4 |
| 3 | 유선 802.1X(`dot1x`, `authentication port-control`) | `src/`에 없음 | 7 |
| 3 | WPA3, 무선 클라이언트 격리 | `src/wireless/config.js` 10줄 보안 목록 | 7 |
| 3 | storm-control·DAI 속도 제한의 동작, port-security aging (스누핑 속도 제한은 시험 단말 `sim dhcp-exhaust`에만 걸림) | `src/engine`에서 해당 값을 읽는 곳 없음 | 2, 3 |
| 3 | IKEv2, 인증서 인증, NAT-T, 시뮬레이션 모드의 ESP 표시 | README 「아직 없는 것」, `docs/sim-mode.md` 37줄 기록 프로토콜 목록 | 6 |
| 완료 | ~~상대 장비 쪽 CDP 표시, `show ip ospf interface` 인증 줄~~ | `src/ios/show.js` showCdp, showOspfInterface | 1, 4 |
| 3 | ACL 순번·적중 수 보존(저장·불러오기 뒤) | running-config에 순번이 없어 다시 불러오면 10 단위로 다시 매김 | 4 |
| 3 | `secret` 형식 8·9(`algorithm-type scrypt`), SNMPv3 | `src/ios`에 `scrypt`·`snmp-server group|user` 없음 | 1 |

## 8. 소유자가 정할 것

1. 공격 단말을 넣기 전에 이 팩을 먼저 낼지(통과·차단 시험판), 공격 단말 이후에 한 번에 낼지. `docs/content-pack-estimate.md` 5절은 후자다.
2. 공격 단말의 범위와 공격 실습의 법적 범위 안내 문구(보안 교재 원칙 2).
3. 랩 id는 `nh-NN<a~d>-<요약>`으로 썼다(2026-12-06, 15개). 누리마켓 주소를 랩에 쓰는 것은 2026-12-06에 정했고(SERIES.md 5절), 기존 랩 nh-02a·03a·05a·06a·06b도 이미 바꿨다.
4. 명령은 받아들이지만 동작하지 않는 기능(6절 목록)을 원고에서 다룰지, 엔진에 동작을 넣은 뒤 다룰지.
5. 1장과 NF 6장(SSH·로컬 AAA·VTY 제한)의 겹침 처리.

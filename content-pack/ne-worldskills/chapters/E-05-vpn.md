# E-05. VPN으로 지사 연결

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 5 / 전체 12
- 전제 팩: NB 1·3·5·8, NH 6
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/ipsec.test.js`(crypto map 첫 패킷, NAT 제외, 1·2단계 실패, pfs 불일치, GRE 위 OSPF와 tunnel protection, VTI `tunnel mode ipsec ipv4` `:331-402`, grader `ipsecSa`), 검증(nh-06a-ipsec-site-to-site), 검증(nh-06b-gre-over-ipsec), 과제 랩 검증+(ne-e05-vpn). 빈 곳: L2TP·원격 접속 VPN 서버·IKEv2(`l2tp`·`ikev2` 0건, IKEv1 `crypto isakmp`만 `src/ios/config-crypto.js:66`)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
인터넷 회선만 있는 지사 세 곳을 서로 다른 IPsec 방식(정책 기반 crypto map, GRE over IPsec, VTI)으로 본사에 잇고, 각 방식이 NAT·라우팅과 맞물리는 지점을 맞추는 능력.

## 학습 목표
1. ISAKMP 정책·사전 공유 키·transform-set·crypto ACL·crypto map으로 사이트 간 터널을 세우고 NAT 제외를 넣는다.
2. GRE 터널에 IPsec 프로파일을 걸고 터널 위에서 OSPF 이웃을 맺는다.
3. VTI로 터널을 만들고 정적 또는 동적 경로로 지사 LAN을 잇는다.
4. 1단계·2단계 실패를 `show crypto isakmp sa`와 `show crypto ipsec sa`의 차이로 구분한다.
5. 터널 밖 인터넷 트래픽이 PAT로 계속 나가는지 함께 확인한다.

## 새로 설명하는 개념
- 없음. 세 방식의 비교표(트래픽 선택 방법, 라우팅 프로토콜 가능 여부, NAT 제외 필요 여부)를 해설 요점에서 정리한다.

## 준비와 완료 기준
- 준비: 랩 `ne-e05-vpn`. ISP·INET(수정 금지), 모든 라우터의 인터페이스 주소와 인터넷 쪽 기본 경로, HQ-R의 PAT(표준 ACL 1), BR1-R의 외부 ACL OUTSIDE-IN(ICMP 응답만 허용)이 구성되어 있다.
- 완료 기준: 세 지사 PC가 본사 서버에 닿고 그 트래픽이 ESP로만 ISP를 지나며(SA 암호화 계수 증가), 본사·지사 PC의 인터넷 접속은 PAT로 그대로 된다. 채점 100%.

## 과제 구성
- 토폴로지(12대): 본사 HQ-R·HQ-SW·SRV·HQ-PC, 지사 BR1-R·BR2-R·BR3-R과 각 PC, ISP 라우터, INET 서버. BR1-R은 ISP와 Gi, BR2-R·BR3-R은 ISP와 직렬로 붙는다.
- 주소(랩 확정): 본사 LAN 10.10.10.0/24, 지사 LAN 10.11.1.0/24·10.12.1.0/24·10.13.1.0/24, HQ-R 인터넷 203.0.113.1/30, 지사 인터넷 198.51.100.1·.5·.9(/30), GRE 터널 172.31.2.0/30(HQ-R Tunnel2), VTI 172.31.3.0/30(HQ-R Tunnel3), INET 192.0.2.100.
- 요구사항 요지: BR1은 crypto map(ISAKMP 정책 번호·암호화·해시·인증·DH 그룹·키, transform-set, crypto ACL, NAT 제외 ACL), BR2는 GRE 터널 + IPsec 프로파일 + 터널 위 OSPF, BR3은 VTI + 정적 경로, 본사 PAT 유지, 모든 지사 인터넷 PAT, ISP 경로는 OSPF에 넣지 않음. 네 라우터 공통 ISAKMP 정책 10(AES 256, SHA-256, PSK, 그룹 14)과 상대별 키, securityk9 라이선스, BR1-R OUTSIDE-IN에 ISAKMP·ESP 허용 추가(떼지 않음), HQ-R NAT 규칙 변경 뒤 동적 변환 지우기, 저장.

## 과제 읽기
지사마다 "무엇이 터널로 가는가(ACL·경로)", "무엇이 NAT로 가는가"를 두 칸으로 나눠 적는다. crypto map 방식은 NAT가 먼저 일어나 crypto ACL에 걸리지 않는 함정이 있음을 표시한다. 양쪽 장비에서 거울처럼 맞아야 하는 값(정책, 키, transform-set, ACL)을 짝 표로 만든다.

## 설계(주소·VLAN·경로 표)
- 주소 표: 각 사이트 LAN, 인터넷 쪽 주소, GRE·VTI 터널 /30.
- 짝 표: 본사–지사별 ISAKMP 정책·키·transform-set·ACL(거울 여부).
- 경로 표: BR1 LAN은 crypto ACL로, BR2 LAN은 터널 위 OSPF로, BR3 LAN은 VTI 정적 경로로. 터널 목적지는 기본 경로로.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 터널·NAT 두 칸, 짝 표 |
| 2 | 기본 확인 | 15분 | 사이트 간 공인 주소 도달, PAT 동작 |
| 3 | BR1 crypto map | 55분 | 정책·키·transform-set·ACL·map, NAT 제외 |
| 4 | BR2 GRE over IPsec | 50분 | GRE 터널, OSPF, 프로파일 |
| 5 | BR3 VTI | 35분 | VTI, 정적 경로 |
| 6 | 자가 채점 | 30분 | SA 계수, traceroute, 인터넷 PAT |
| 7 | 저장·예비 | 35분 | 저장, 남은 영역 보완 |

## 자가 채점
`show crypto isakmp sa`(QM_IDLE), `show crypto ipsec sa`의 #pkts encaps·decaps 증가, `show crypto session`, BR2 `show ip ospf neighbor`(Tunnel0), BR3 `show ip route`, 지사 PC → 본사 서버 `tracert`(터널이 한 홉으로 보임), 지사 PC → INET `ping`과 `show ip nat translations`.

## 해설 요점
- crypto map 방식에서 첫 관심 패킷은 SA가 생기는 동안 버려진다(`test/ipsec.test.js` "first packet is dropped"). 자가 채점 `ping`은 두 번 한다.
- NAT 제외가 없으면 트래픽이 먼저 변환되어 crypto ACL에 걸리지 않는다(`test/ipsec.test.js` "without NAT exemption …").
- 2단계 실패(transform-set 불일치, 거울이 아닌 ACL)는 1단계 SA(QM_IDLE)는 있는데 IPsec SA가 없는 모양으로 나온다.
- GRE over IPsec과 VTI는 경로로 트래픽을 고르므로 crypto ACL이 없다. 터널 목적지를 터널 위 경로로 배우지 않게 한다.

## 실습
### 과제 E-05 (240분) — 검증+(ne-e05-vpn)
- 상황: 인터넷 회선만 있는 지사 세 곳을 본사와 암호화 터널로 잇는다.
- 하는 일: 위 풀이 단계 1~7.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(ne-e05-vpn). 다른 정답 1개·오답 4개 시험 `test/labs-ne.test.js`.

## 채점
- 검사 54개, 100점, 다섯 영역: 1. 지사 1 crypto map 27점(`ping` 양방향, `ipsecSa` 양쪽, `show` QM_IDLE·1단계 정책 2대·2단계 터널 모드, `config` crypto map 적용 2건, `show` NAT 항목 absent 2건, `config` OUTSIDE-IN 유지), 2. 지사 2 GRE over IPsec 25점(`ping` 양방향, `show` Tunnel2 OSPF FULL, `show ip route` 다음 홉 터널, `route` O, `ipsecSa`, QM_IDLE, 1단계 정책, 전송 모드, `config` tunnel protection 2건, 재귀 방지, passive), 3. 지사 3 VTI 24점(`ping` 양방향, `tcp` 80, `show` Tunnel0 up/up, `config` tunnel mode ipsec ipv4 2건, `route` S 2건, `ipsecSa`, QM_IDLE, 1단계 정책, SA 프록시 any/any), 4. 인터넷·PAT·라이선스 20점(`ping` → INET 4건, `show` 지사 PAT 3건, ISP 사설 경로 없음, `show version` securityk9 4대), 5. 마감 4점(`saved` 4대).
- 엔진 메모: 동적 NAT 항목은 규칙을 바꿔도 남는다. NAT 제외를 넣기 전에 만들어진 본사 → 지사 1 항목이 absent 검사를 떨어뜨리므로, 과제에 `clear ip nat translation *`을 요구로 넣었다(`src/ios/cli.js:72`).

## 영상
- 과제 풀이편(약 15분): 훅 — 터널 설정을 다 넣었는데 encaps 계수가 0에 머무는 `show crypto ipsec sa` → 터널·NAT 두 칸 표 → BR1 crypto map에서 NAT 제외를 빠뜨린 실패와 해결 → BR2 GRE 위 OSPF와 프로파일 → BR3 VTI → 세 방식 비교표 → 채점 결과 → 다음 과제(장비 관리) 예고.

## 실제 장비와의 차이
- IKEv1만 있다(`src/ios/config-crypto.js:66` `crypto isakmp policy`). 대회 환경의 IKEv2 설정은 연습할 수 없다.
- 원격 접속 VPN(VPN 서버)과 L2TP가 없다(설명서 작업 항목 "IPsec·L2TP, VPN 서버", `docs/labs-research.md` 2절).
- 암호 연산과 키 교환 시간은 모델링하지 않는다. SA 수명 만료도 원고 쓸 때 확인한다.

## 확인 문제 후보
- `show crypto isakmp sa`는 QM_IDLE인데 `show crypto ipsec sa`의 SA가 없다. 원인 후보 두 가지를 쓴다.
- crypto map 방식에서 NAT 제외 ACL이 필요한 이유를 패킷 처리 순서로 설명한다.
- 세 방식 중 OSPF를 터널 위로 돌릴 수 있는 것을 고르고 이유를 쓴다.
- 지사 PC의 `tracert`에서 ISP 주소가 보이지 않는 이유를 쓴다.

## 참고 자료
- [1] RFC 4301, Security Architecture for the Internet Protocol. https://www.rfc-editor.org/rfc/rfc4301
- [2] RFC 4303, IP Encapsulating Security Payload (ESP). https://www.rfc-editor.org/rfc/rfc4303
- [3] RFC 2409, The Internet Key Exchange (IKE). https://www.rfc-editor.org/rfc/rfc2409
- [4] RFC 2784, Generic Routing Encapsulation (GRE). https://www.rfc-editor.org/rfc/rfc2784

## 열린 문제
1. L2TP·원격 접속 VPN은 범위 밖(2026-12-06 결정). IKEv2는 NH에서 필요하면 따로 정한다.
2. 과제에 원격 접속 항목을 넣지 못하므로 지금 과제는 사이트 간만 다룬다.

# E-04. IP 전화 구축

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 4 / 전체 12
- 전제 팩: NA 4, NB 4·9, NC 12(사이트 간 통화)
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 22쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/voip.test.js` "phone: voice VLAN from CDP …", "PoE: power inline never …", "CUCME: auto assign …", "CUCME: registration failure reasons", "dial-peer: inter-site calls, media path needs routes, codec mismatch, patterns", "soft phone (CIPC) …", 검증(nb-09a-voip-cucme), 검증(nc-12a-voip-two-sites), 검증+(ne-e04-voip). 빈 곳: 채점 `call` 검사는 진행 중인 통화를 무시하므로(`src/grader/index.js` call, `ignoreCalls: true`) "통화 중인 번호로 걸면 busy"는 채점하지 못하고 자기 번호 busy로 대신한다
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
IP 전화가 전원을 받고 음성 VLAN 주소와 설정 서버를 얻어 CUCME에 등록되기까지의 조건을 빠짐없이 맞추고, 두 사이트 사이 통화를 여는 능력.

## 학습 목표
1. 접근 포트에 데이터·음성 VLAN과 PoE를 설정하고 전화 뒤 PC가 데이터 VLAN에 남는 것을 확인한다.
2. 음성 VLAN DHCP 풀에 option 150을 넣어 전화가 CUCME를 찾게 한다.
3. telephony-service·ephone-dn·ephone으로 번호 계획대로 전화를 등록하고, 소프트폰을 PC에 붙인다.
4. dial-peer voip로 두 사이트의 번호 대역을 서로 넘기고 통화가 연결되는 것을 확인한다.
5. 등록 실패 원인을 `show ephone`과 DHCP·CDP 상태로 좁힌다.

## 새로 설명하는 개념
- 없음. QoS(`auto qos voip`, `mls qos trust`)는 설정만 하고 효과를 보이지 않는다(실제 장비와의 차이).

## 준비와 완료 기준
- 준비: 랩 `ne-e04-voip`. 호스트 이름과 본사·지사 라우터 사이 직렬 WAN 링크 주소(10.0.12.0/30)만 있다.
- 완료 기준: 본사 전화 3대·지사 전화 2대·소프트폰 1대가 정해진 번호로 등록되고, 같은 사이트·다른 사이트 통화가 연결되며 자기 번호로 걸면 busy, 번호 계획 밖 번호는 연결되지 않는다(통화 중인 상대로 거는 busy는 전화기 창에서 직접 확인만 한다). 채점 100%.

## 과제 구성
- 토폴로지(12대): HQ-CME·HQ-SW, 전화 HQ-P1~P3, HQ-PC1(HQ-P1 뒤), HQ-PC2(소프트폰), BR-CME·BR-SW, 전화 BR-P1·P2, BR-PC1(BR-P1 뒤), 직렬 WAN(HQ-CME가 DCE). 주소는 대회형: 본사 데이터 VLAN 10 192.168.10.0/24·음성 VLAN 110 192.168.110.0/24, 지사 데이터 VLAN 20 192.168.20.0/24·음성 VLAN 120 192.168.120.0/24, WAN 10.0.12.0/30.
- 요구사항 요지: 데이터·음성 VLAN 번호와 이름, 전화 포트 음성 VLAN과 `auto qos voip cisco-phone`, 공용 포트 Fa0/24 PoE 공급 안 함, 라우터 하위 인터페이스(데이터·음성)와 DCE `clock rate 2000000`, DHCP 풀 두 개씩(음성 풀 option 150, .1~.10 제외), CUCME(`max-ephones`·`max-dn` 본사 4·4, 지사 2·2, `ip source-address`, `auto assign`), 번호 계획(본사 1001~1004, 지사 2001~2002), 소프트폰(CIPC, TFTP 192.168.110.1) 등록, 사이트 간 경로(OSPF 또는 정적), dial-peer voip 각 1개(g711ulaw), 네 장비 저장.

## 과제 읽기
전화 한 대가 등록되기까지의 조건(전원 → CDP로 음성 VLAN → 음성 VLAN DHCP → option 150 → CUCME 등록 → 번호)을 체크리스트로 만들고, 요구사항을 이 순서에 대응시킨다. 사이트 간 통화는 신호(dial-peer)와 미디어 경로(라우팅)가 모두 있어야 한다는 것을 표시한다.

## 설계(주소·VLAN·경로 표)
- VLAN 표: 사이트별 데이터·음성 VLAN, 접근 포트, 전화 뒤 PC 포트.
- 주소 표: 데이터·음성 서브넷, 라우터 하위 인터페이스, CUCME `ip source-address`, WAN 링크.
- 번호 표: ephone-dn 번호, 사이트 대역, dial-peer 패턴과 상대 주소.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 등록 체크리스트, 번호 표 |
| 2 | L2·PoE | 35분 | VLAN, 음성 VLAN, PoE, 트렁크 |
| 3 | 라우터·DHCP | 40분 | 하위 인터페이스, DHCP 풀, option 150 |
| 4 | CUCME | 50분 | telephony-service, ephone-dn, auto assign, 소프트폰 |
| 5 | 사이트 간 | 40분 | 경로, dial-peer voip, 통화 시험 |
| 6 | QoS·마감 | 15분 | auto qos voip, 저장 |
| 7 | 자가 채점·저장 | 25분 | 등록·통화·busy 시험, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
CME 라우터 `show ephone registered`·`show ephone-dn summary`, 스위치 `show interfaces switchport`의 Voice VLAN, `show power inline`, 전화 뒤 PC `ipconfig`(데이터 VLAN), 본사 → 본사·본사 → 지사 통화 연결, 자기 번호·통화 중 번호로 busy, `show dial-peer voice summary`.

## 해설 요점
- 전화가 음성 VLAN을 모르면 데이터 VLAN에서 주소를 받는다. 스위치의 `switchport voice vlan`과 CDP가 음성 VLAN을 알려 준다.
- option 150이 없으면 전화가 CUCME를 찾지 못한다. 등록 실패 원인별 출력 차이는 `test/voip.test.js` "registration failure reasons"에서 확인한다.
- 사이트 간 통화는 dial-peer만으로는 안 되고 상대 CUCME 주소까지 경로가 있어야 한다(`test/voip.test.js` "media path needs routes").
- `max-ephones`·`max-dn`이 작으면 남는 전화가 등록되지 않는다.

## 실습
### 과제 E-04 (240분) — 검증+(ne-e04-voip)
- 상황: 본사와 지사에 IP 전화를 깔고 내선 통화를 연다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.

## 채점
- 검사 54개, 100점, 다섯 영역: 1. 스위칭·PoE 18(`show vlan brief` 2건, `show … switchport` Voice VLAN 2건, `vlan` access 포트, `trunk` 2건, `config` PoE never 2건·auto qos 2건), 2. 라우터 주소·DHCP·라우팅 25(`show ip interface brief` 하위 인터페이스 2건, `config` clock rate·옵션 150 2건·제외 범위 2건, `hostIp` 전화·PC 5건, `route` 2건, `ping` PC 사이트 간), 3. CUCME와 전화 등록 25(`config` SCCP 주소·max 값·ephone-dn 6건, `phone` 전화 5대·소프트폰), 4. 통화 21(`call` 내선 2건·사이트 간 2건·소프트폰 양방향 2건 connected, `call` expect busy(자기 번호), `call` expect notfound 3001), 5. dial-peer와 마감 11(`config` dial-peer 대상·코덱 4건, `saved` 4건).

## 영상
- 과제 풀이편(약 15분): 훅 — 전화 다섯 대를 꽂았는데 `show ephone registered`가 비어 있는 장면 → 등록 체크리스트로 과제 정리 → 음성 VLAN·PoE → option 150을 빠뜨린 실패와 해결 → CUCME auto assign과 번호 확인 → 사이트 간 통화가 경로 없이 실패하는 장면, 경로 추가 후 연결 → 채점 결과 → 다음 과제(VPN) 예고.

## 실제 장비와의 차이
- QoS 설정은 저장만 되고 전달에 효과가 없다(`src/engine/services.js:34`). 음성 품질·지연은 다루지 않는다.
- 통화는 신호 결과(연결·busy·번호 없음 등)만 모델링한다(`src/engine/voice.js` `CALL_RESULTS`). 음성 미디어 흐름이나 코덱 협상의 세부는 원고에서 설명만 한다.

## 확인 문제 후보
- 전화가 데이터 VLAN 주소를 받았다. 원인 후보 두 가지와 확인 명령을 쓴다.
- 본사 → 지사 통화가 안 된다. dial-peer와 라우팅 중 무엇을 먼저 보는지와 근거를 쓴다.
- `max-ephones 2`에서 세 번째 전화에 생기는 일을 쓴다.
- 전화 뒤 PC가 어느 VLAN 주소를 받아야 하는지와 그 근거를 쓴다.

## 참고 자료
- [1] Cisco, Cisco Unified Communications Manager Express System Administrator Guide (원고 쓸 때 URL 확인)
- [2] IEEE 802.3af/at, Power over Ethernet (원고 쓸 때 URL 확인)
- [3] RFC 2132, DHCP Options and BOOTP Vendor Extensions. https://www.rfc-editor.org/rfc/rfc2132

## 열린 문제
1. 전화 상태 화면(`web/ui/phone.js`)이 대회 환경과 다를 수 있다. 원고 쓸 때 시뮬레이터 화면을 캡처해 대조한다.
2. QoS 효과는 범위 밖(2026-12-06 결정). 6단계의 `auto qos voip`는 대회 요구에 맞춰 설정만 하고 채점하지 않는다.

# 12장. 사이트 간 IP 전화

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 12 / 전체 12
- 선수: NB 9장(음성 VLAN, CUCME 단일 사이트), NB 4장(DHCP), NC 1장(OSPF)
- 시나리오: 누리마켓은 본사(내선 1xxx), 부산 지사(2xxx), 대전 지사(3xxx)가 각자 라우터에서 CUCME를 돌린다. 지금은 지사끼리 전화하려면 외부 번호로 걸어야 한다. 사내 라우팅망을 타고 세 사이트가 네 자리 내선으로 서로 통화하게 한다
- 분량 목표: 교재 약 26쪽 · 강의 영상 약 11분 · 실습 영상 약 11분
- 엔진: 검증+(nc-12a-voip-two-sites, 대체 정답 voip.test.js 407행, 오답 확인 440행). dial-peer 사이트 간 통화, RTP 경로 필요, 코덱 불일치, dial-peer shutdown은 엔진 있음(voip.test.js 257행 'dial-peer: inter-site calls, media path needs routes, codec mismatch, patterns'). 음성 QoS는 설정만 저장(설명만)

## 장의 질문
같은 건물 안 전화는 CUCME가 직접 잇는다. 다른 도시의 CUCME에 있는 내선으로 전화를 걸면, 라우터는 번호만 보고 어떻게 상대 라우터를 찾고, 목소리는 어느 길로 가는가?

## 학습 목표
1. 통화 신호(H.323)와 음성 데이터(RTP)가 서로 다른 길로 갈 수 있음을 설명한다.
2. VoIP dial-peer의 `destination-pattern`, `session target`, `codec`을 설정하고 `show dial-peer voice summary`로 확인한다.
3. 들어오는 통화와 나가는 통화에 각각 어떤 dial-peer가 고르는지 설명한다.
4. 사이트 간 통화를 걸어 실패 원인(번호 없음, 경로 없음, 코덱 불일치)을 결과 메시지와 라우팅 표로 구분한다.
5. 세 사이트 번호 계획을 세우고 각 라우터의 dial-peer 표를 만든다.

## 새로 설명하는 개념
- **VoIP dial-peer**: 구체적 대상(본사 1001이 부산 2001로 거는 상황) → 정의(번호 패턴과 목적지 장비를 짝지은 음성 라우팅 항목) → 동작 원리(`destination-pattern 2...`과 걸린 번호를 비교해 가장 구체적인 항목을 고르고, `session target ipv4:<상대 Lo0>`으로 신호를 보냄, `.`이 숫자 하나를 뜻하는 패턴 문법) → 확인(`show dial-peer voice summary`, `show dial-peer voice <번호>`, 전화기의 통화 결과).
- **신호와 미디어의 분리**: 신호는 라우터의 Lo0 사이(tcp 1720), 음성은 전화기 음성 대역 사이(udp 16384부터)로 간다. 그래서 라우터끼리 ping이 되어도 전화기 음성 대역 경로가 없으면 통화가 성립하지 않는다.
- **코덱 협상**: G.711(64kbit/s)과 G.729(8kbit/s)의 차이, dial-peer 기본 코덱이 g729r8이라는 점, 양쪽 dial-peer의 코덱이 다르면 통화가 실패하는 이유. 들어오는 쪽은 거는 번호로 dial-peer를 고른다는 점을 함께 설명한다.
- **다중 사이트 번호 계획**: 사이트별 첫 자리 할당, 패턴 겹침 피하기, 사이트가 늘 때 dial-peer 수가 늘어나는 문제와 게이트키퍼·CUCM 같은 중앙 방식으로 가는 이유(설명만).

## 준비와 완료 기준
- 준비: 11장까지의 누리마켓 상태. NB 단일 사이트 CUCME 설정. 보유 랩 `nc-12a-voip-two-sites`.
- 완료 기준: `nc-12a`에서 네 전화기 등록과 사이트 간 통화 두 건 연결로 채점 100%. 누리마켓 랩에서 세 사이트의 모든 쌍(1↔2, 1↔3, 2↔3)이 "연결됨"이고, 없는 번호는 "번호 없음"으로 끝난다.

## 절 구성
### 12.1 번호로 길 찾기
본사에서 2001을 걸었을 때 CUCME가 자기 내선에 없는 번호를 어떻게 처리하는지 보인다. IP 라우팅 표와 dial-peer 표를 나란히 놓고 "목적지 패턴 → 다음 장비"라는 같은 구조임을 설명한다.
- 핵심 개념: dial-peer, destination-pattern
- 확인 명령: `show dial-peer voice summary`
- 그림 후보: 표 12-1 라우팅 표와 dial-peer 표 비교

### 12.2 dial-peer 설정
VoIP dial-peer를 만들고 `session target`을 상대 Lo0으로 지정한다. 물리 인터페이스 주소 대신 Lo0을 쓰는 이유를 경로 이중화와 연결해 설명하고, 패턴 문법(`.`, `[1-3]`, `T`)을 정리한다.
- 핵심 개념: `session target ipv4:`, Lo0을 쓰는 이유, 패턴 문법
- 확인 명령: `show dial-peer voice <번호>`, `show running-config | section dial-peer`
- 그림 후보: 화면 12-1 `show dial-peer voice summary`

### 12.3 신호는 가는데 소리가 안 갈 때
라우터 Lo0끼리만 경로가 있고 전화기 음성 대역 경로가 없을 때 통화가 실패하는 것을 보인다. 신호와 RTP의 경로를 도식으로 나눠 그리고, 라우팅 표에서 확인할 대역을 정리한다.
- 핵심 개념: H.323 신호, RTP 미디어
- 확인 명령: `show ip route <음성 대역>`, 전화기 통화 결과 메시지
- 그림 후보: 도식 12-1 신호 경로와 미디어 경로, 화면 12-2 RTP 경로 없음 결과

### 12.4 코덱과 들어오는 dial-peer
한쪽 dial-peer에서 코덱을 지워 기본값 g729r8이 되었을 때 코덱 불일치로 실패하는 것을 보인다. 들어오는 통화는 거는 번호와 맞는 dial-peer를 고른다는 점에서, 상대 쪽 dial-peer 코덱이 왜 중요한지 설명한다.
- 핵심 개념: g711ulaw, g729r8, 들어오는 dial-peer 선택
- 확인 명령: `show dial-peer voice <번호>`의 codec 줄
- 그림 후보: 표 12-2 코덱별 대역폭과 음질

### 12.5 세 사이트로 늘리기
대전 지사를 더해 각 라우터에 dial-peer 두 개씩, 모두 여섯 개를 만든다. 사이트가 n개면 dial-peer가 n(n−1)개 필요하다는 점에서 중앙 통화 제어의 필요를 설명하고, WAN에서 음성 우선 처리(QoS)의 필요도 개념으로만 소개한다.
- 핵심 개념: 완전 연결 dial-peer, 확장 한계, 음성 QoS(설명만)
- 확인 명령: `show dial-peer voice summary`(세 라우터)
- 그림 후보: 도식 12-2 세 사이트 dial-peer 연결, 도식 12-3 중앙 통화 제어(개념)

## 실습
### 실습 12-1 두 사이트 CUCME와 VoIP dial-peer (약 55분) — 랩 `nc-12a-voip-two-sites`
- 상황: 누리마켓 본사(1xxx)와 부산 지사(2xxx)가 각자 CUCME를 돌린다. 사이트마다 데이터 VLAN 10(`10.s.10.0/24`)과 음성 VLAN 50(`10.s.50.0/24`)을 서브인터페이스로 나누고, 두 라우터는 WAN `10.255.0.0/30`으로 연결된다. 신호 주소는 Lo0 `10.0.20.1`(본사)·`10.0.30.1`(부산).
- 하는 일: 두 라우터 음성 DHCP 풀(옵션 150, .1~.9 제외) → `telephony-service`(전화기·내선 5, SCCP 주소, 자동 할당) → ephone-dn 1001·1002, 2001·2002 → OSPF 또는 정적 경로로 음성 대역과 Lo0 연결 → HQ `destination-pattern 2...`·`session target ipv4:10.0.30.1`, BR `1...`·`10.0.20.1`, 둘 다 `codec g711ulaw`.
- 확인: `show ephone registered`, `show dial-peer voice summary`, `show ip route`, Phone-H1 → 2001과 Phone-B2 → 1002 "연결됨", 연습으로 한쪽 코덱을 지워 실패 메시지 확인.
- 원상복구: 랩 다시 불러오기. 코덱 연습 뒤에는 g711ulaw를 되돌려야 채점된다.
- 엔진: 검증+(nc-12a-voip-two-sites)

### 실습 12-2 누리마켓 세 사이트 내선 통화 장애 (약 45분) — 검증+(`nc-12b-three-site-voice`)
- 상황: 티켓 "대전 지사 개통 후 내선 통화 점검 결과 — 본사→대전 '번호 없음', 부산→본사 실패, 대전↔부산 통화 시 연결 안 됨. 각 사이트 내부 통화는 정상."
- 토폴로지: 축소판. `HQ-V1`(본사 CUCME, 1xxx), `BS-R1`(부산, 2xxx), `DJ-R1`(대전, 3xxx)이 WAN 라우터 `HQ-R1`을 사이에 두고 OSPF 영역 0으로 연결. 사이트마다 음성 VLAN 스위치와 전화기 두 대. 각 CUCME의 Lo0이 신호 주소(루프백 규칙에 따른 제안 값 10.0.20.10·10.0.30.1·10.0.60.1).
- 시작 상태: 등록·내선·OSPF·dial-peer 여섯 개가 대부분 설정됨. 고장 셋: `HQ-V1`의 3... dial-peer가 shutdown, `BS-R1`의 1... dial-peer에 코덱이 빠짐(기본 g729r8), `DJ-R1`의 음성 대역이 OSPF에 광고되지 않음(Lo0은 광고됨).
- 하는 일: 통화 결과 메시지로 고장을 셋으로 분류 → `show dial-peer voice summary`의 상태 열로 shutdown 찾기 → 들어오는 쪽 dial-peer 코덱 비교 → 대전 음성 대역 경로를 `show ip route`로 확인하고 OSPF에 추가.
- 확인: 모든 쌍(1001↔2001, 1001↔3001, 2002↔3002) "연결됨", 1999처럼 없는 번호는 "번호 없음", `HQ-V1` `show ip route`에 대전 음성 대역.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(voip.test.js 257행의 RTP 경로·코덱 불일치·shutdown 세 경우). 검증+(nc-12b-three-site-voice). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-12a-voip-two-sites: `config`(옵션 150, dial-peer의 `session target`, `codec g711ulaw`), `phone`(네 전화기 등록과 CME·번호), `ping`(HQ → BR Lo0), `route`(HQ에 BR 음성 대역), `call`(내선 통화 한 건, 사이트 간 두 건).
- nc-12b-three-site-voice: `call`(세 쌍의 사이트 간 통화, 없는 번호는 `expect: 'notfound'`), `phone`(여섯 전화기 등록), `route`(`HQ-V1`·`BS-R1`에 대전 음성 대역), `config`(`BS-R1` 1... dial-peer의 `codec g711ulaw`, `HQ-V1` 3... dial-peer에 shutdown이 없음을 `absent`로).

## 영상
- 강의편(약 11분): 훅(본사 전화기에서 2001을 눌렀는데 "연결 안 됨"이 뜨는데 라우터끼리 ping은 되는 화면) → 번호로 길 찾기와 라우팅 표 비교 → dial-peer 구성 요소 → 신호와 미디어 경로 도식 → 코덱 불일치 → 세 사이트 확장과 n(n−1) 문제 → 팩 전체 정리(사내 IGP 통합 → 외부 연결 BGP → 정책·분리·이중화 → IPv6·음성) → 종합 평가 안내와 ND 예고.
- 실습편(약 11분): 랩 `nc-12a` 초기화 → DHCP·telephony-service·내선 → 경로 확인 → dial-peer 설정 → 사이트 간 통화 연결 → 코덱을 지워 실패 확인 후 복구 → 채점 100% → 실습 12-2의 세 실패 메시지를 나란히 보여 주는 화면 → 종합 평가 안내.

## 실제 장비와의 차이
- 사이트 간 신호는 H.323만 모델링한다(tcp 1720, `src/engine/voice.js` 270행 이후). `session protocol sipv2`, `dtmf-relay`, `preference`는 받기만 한다(`src/ios/config-voice.js` 282~284행).
- dial-peer 선택은 패턴의 고정 자릿수, preference, 태그 순으로 하나만 고르고, 고른 dial-peer가 실패해도 다음 후보로 넘어가지 않는다(voice.js 209~219행). 실제 장비의 헌팅 동작은 설명만 한다.
- translation-rule·translation-profile이 없다. 사이트 코드를 붙여 거는 번호 변환(예: 8+사이트+내선)은 실습할 수 없다.
- POTS dial-peer는 받지만 통화를 잇지 않는다. 외부 회선(PSTN) 연결은 다루지 않는다.
- 음성 QoS(`priority`, `class-map`, `service-policy`)는 설정만 남고 지연·손실에 영향을 주지 않는다. 12.5절은 설명만 한다.
- ACL이 SCCP를 막는 경우는 시험이 있지만(voip.test.js 137행), H.323·RTP를 막는 ACL은 시험이 없다. 실습에 ACL 고장을 넣지 않는다.

## 확인 문제 후보
- 라우터끼리 ping은 되는데 사이트 간 통화가 실패하는 경우 두 가지를 쓴다.
- `destination-pattern 2...`과 `2T`의 차이를 쓴다.
- 본사 dial-peer만 g711ulaw이고 부산 쪽 1... dial-peer는 코덱이 없을 때 본사 → 부산 통화가 실패하는 이유를 들어오는 dial-peer 선택으로 설명한다.
- `session target`에 WAN 인터페이스 주소 대신 Lo0을 쓰는 이유를 쓴다.
- 사이트가 6개일 때 필요한 VoIP dial-peer 수를 계산하고 대안을 쓴다.

## 참고 자료
- [1] ITU-T H.323, "Packet-based multimedia communications systems", https://www.itu.int/rec/T-REC-H.323 (원고 쓸 때 URL 확인)
- [2] RFC 3550, "RTP: A Transport Protocol for Real-Time Applications", https://www.rfc-editor.org/rfc/rfc3550
- [3] Cisco, "Cisco Unified Communications Manager Express System Administrator Guide" (원고 쓸 때 URL 확인)
- [4] Cisco, "Dial Peer Configuration Guide" 중 Inbound and Outbound Dial Peer Matching 절 (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: dial-peer 헌팅(첫 후보 실패 시 다음 후보), translation-rule. 다중 사이트 설계에서 흔히 쓰는 예비 경로(WAN 실패 시 PSTN)를 실습할 수 없다.
- 빈 곳: 음성 QoS의 효과. WAN 혼잡 시 음질 변화를 보일 수 없다.
- 빈 곳: H.323·RTP를 막는 ACL 시험.
- 대전 지사(DJ-R1)와 본사 CUCME 장비(`HQ-V1`), 음성 신호용 Lo0 주소는 SERIES 루프백 규칙(`10.0.s.n/32`)에 맞춘 제안 값이다. 실제 누리마켓 랩에서 부산 연결이 GRE 터널을 지나는 경우 터널 위 음성 통화는 저자가 아직 실행해 보지 않았으므로 축소판 토폴로지로 둔다.

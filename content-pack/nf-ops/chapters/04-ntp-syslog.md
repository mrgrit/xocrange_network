# 4장. 시간과 기록: NTP·Syslog

- 팩: NF 네트워크 일상 운영 · 장 4 / 전체 8
- 선수: NF 1(NOC-SRV), NB 6(ACL), NB 3(OSPF 이웃 — 로그 사례)
- 시나리오: 누리마켓 n2 → 모든 장비가 NOC-SRV 기준 시간(KST)으로 맞고, 장비 로그가 밀리초 타임스탬프와 함께 NOC-SRV에 모인다
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nf-04a-mgmt-services, NTP·Syslog 항목) / 엔진 있음(test/mgmt.test.js 'NTP: syncs to a server through the network, not when an ACL drops UDP 123', 'syslog: messages reach the server and the trap level filters them', 'clock set, timezone and timestamps', grader `syslog`) / 검증+(nf-04b-ntp-hierarchy), 검증+(nf-04c-syslog-collection) — `test/labs-ndnf.test.js`에 랩마다 다른 정답과 오답 4종

## 장의 질문
여러 장비의 로그를 한 줄의 시간 순서로 읽으려면 무엇을 맞춰야 하는가?

## 학습 목표
1. NTP 계층(stratum)을 설명하고 `show ntp associations`·`show ntp status`로 동기화 상태와 기준을 판별할 수 있다.
2. NTP 인증 키를 양쪽에 맞춰 설정하고, 키가 다를 때의 상태를 읽을 수 있다.
3. Syslog 심각도 0~7을 구분하고 `logging trap`으로 서버에 보낼 수준을 정할 수 있다.
4. 로그 타임스탬프·시간대·출발지 인터페이스를 설정하고 NOC-SRV에 도착한 로그로 확인할 수 있다.
5. 여러 장비의 로그를 시간순으로 맞춰 장애 하나의 경과를 재구성할 수 있다.

## 새로 설명하는 개념
- NTP와 stratum: 기준 시계에서 몇 단계 떨어졌는지, 장비가 서버이자 클라이언트가 되는 계층 구조까지. UDP 123.
- NTP 인증: 키 번호·키·신뢰 키 세 설정의 관계.
- Syslog 심각도: 0 emergencies ~ 7 debugging, 메시지 형식 `%기능-심각도-이름`.
- 로그 타임스탬프와 시간대: `service timestamps log datetime msec`, `clock timezone`.
- 로그 출발지 인터페이스: 서버가 보는 장비 주소를 루프백으로 고정하는 이유.

## 준비와 완료 기준
- 준비: `nf-04b-ntp-hierarchy`, `nf-04c-syslog-collection`(공통 축소망 HQ-R1, HQ-D1, HQ-A1, BS-R1, NOC-SRV). nf-04a은 5장에서 끝까지 한다.
- 완료 기준: HQ-R1이 stratum 2, 스위치가 stratum 3으로 동기화되고(인증 사용), NOC-SRV Syslog 탭에 네 장비의 로그가 타임스탬프와 함께 들어오며 채점이 100%다.

## 절 구성
### 4.1 시간이 맞지 않는 로그
시간을 맞추지 않은 장비 두 대의 `show logging`을 나란히 놓고 링크 다운과 OSPF 이웃 끊김의 선후를 판단할 수 없는 상황을 보인다. `show clock` 앞의 별표(*)가 "믿을 수 없는 시간"이라는 뜻임을 설명한다.
- 핵심 개념: 시간 동기화의 필요, 신뢰할 수 없는 시계
- 확인 명령: `show clock`, `show logging`
- 그림 후보: 화면 4-1 두 장비의 로그 비교

### 4.2 NTP 계층과 동기화
NOC-SRV(stratum 1) → HQ-R1(2) → 스위치(3) 계층을 만들고 `show ntp associations`의 별표·물결표 표시와 `show ntp status`의 stratum·기준 주소를 읽는다. 경로 ACL이 UDP 123을 막으면 unsynchronized, stratum 16이 되는 것을 보인다.
- 핵심 개념: stratum, 서버·클라이언트, `ntp server`, `ntp master`, UDP 123
- 확인 명령: `show ntp associations`, `show ntp status`
- 그림 후보: 도식 4-1 누리마켓 NTP 계층, 표 4-1 associations 표시 기호

### 4.3 NTP 인증과 시간대
HQ-R1과 NOC-SRV, 스위치와 HQ-R1 사이에 키를 맞춘다. 키 하나를 틀리게 넣어 동기화가 풀리는 것을 확인한 뒤 고친다. `clock timezone KST 9`로 표시 시각을 바꾸고 `show clock`과 로그 시각에서 확인한다.
- 핵심 개념: `ntp authenticate`, `ntp authentication-key`, `ntp trusted-key`, 시간대
- 확인 명령: `show ntp status`, `show clock detail`
- 그림 후보: 표 4-2 인증 설정 세 줄의 역할

### 4.4 Syslog 심각도와 버퍼
`show logging`의 각 줄(콘솔·버퍼·trap 수준, 로그 호스트)을 읽고 메시지 형식을 해석한다. 버퍼 로그와 콘솔 로그의 차이, `logging buffered` 크기를 다룬다.
- 핵심 개념: 심각도 0~7, 메시지 형식, 버퍼 로그
- 확인 명령: `show logging`, `terminal monitor`
- 그림 후보: 표 4-3 심각도와 누리마켓 사용 기준, 도식 4-2 메시지 형식 분해

### 4.5 로그 수집 서버
`logging host`, `logging trap`, `logging source-interface`, `service timestamps log datetime msec`를 넣고 NOC-SRV Syslog 탭에서 도착한 로그를 본다. trap 수준을 warnings로 낮추면 링크 변경(심각도 5) 로그가 서버에 오지 않는 것을 확인한다.
- 핵심 개념: 로그 호스트, trap 수준 필터, 출발지 인터페이스, UDP 514
- 확인 명령: `show logging`(Logging to … 줄)
- 그림 후보: 화면 4-2 NOC-SRV Syslog 탭

### 4.6 로그로 경과 재구성하기
링크 하나를 내렸다 올리고 NOC-SRV에 모인 LINK·LINEPROTO·OSPF ADJCHG 로그를 시간순으로 늘어놓아 경과표를 만든다. 이 경과표 양식은 NG 드릴의 장애 보고서에 다시 쓴다.
- 핵심 개념: 경과표, 원인 사건과 결과 사건
- 확인 명령: `show logging | include ADJCHG`
- 그림 후보: 표 4-4 장애 경과표 양식

## 실습
### 실습 4-1 부산 물류센터 장비를 관제 서버에 붙이기 (약 20분) — 랩 `nf-04a-mgmt-services`(과제 1·2)
- 상황: 티켓 OPS-0401(요청: 관제팀). "부산 OFFICE·SW-OFF의 시간을 본사 서버 대역의 NOC(10.20.100.20)에 맞추고 OFFICE 로그를 NOC로 보내라." SNMP·CDP·DNS 과제는 5장에서 한다.
- 하는 일: OFFICE·SW-OFF `ntp server` → OFFICE 타임스탬프·로그 호스트·trap warnings.
- 확인: `show ntp status`(stratum 2, 기준 10.20.100.20), `show logging`.
- 원상복구: 5장에서 이어서 한다.
- 엔진: 검증(nf-04a-mgmt-services)

### 실습 4-2 누리마켓 NTP 계층과 인증 (약 30분) — 검증+(nf-04b-ntp-hierarchy)
- 상황: 티켓 OPS-0402(요청: 정보보호팀). "감사에서 장비 시각이 서로 다르다는 지적을 받았다. NOC-SRV를 기준으로 계층을 만들고 인증을 걸어라. 스위치는 NOC-SRV가 아니라 HQ-R1에서 시간을 받는다."
- 하는 일: 시작 상태에서 NOC-SRV는 키 1(NuriTime26)로 인증된 NTP를 주고, HQ-D1에는 폐기된 서버 10.20.100.99가 남아 있다 → HQ-R1·BS-R1 → NOC-SRV(키 1) → HQ-D1·HQ-A1 → HQ-R1 루프백 10.0.20.1(키 1) → 옛 서버 지우기 → 시간대 KST → 키 하나를 틀려 보고 고치기.
- 확인: 장비마다 `show ntp status`의 stratum과 기준 주소, `show clock`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-04b-ntp-hierarchy). 서버에 동기화된 라우터는 stratum+1로 NTP를 준다. 인증된 NTP를 주는 라우터에도 키가 정의되어 있어야 한다.

### 실습 4-3 로그 수집과 경과 재구성 (약 30분) — 검증+(nf-04c-syslog-collection)
- 상황: 티켓 OPS-0403(요청: 운영팀장). "어젯밤 물류센터 연결이 3분 끊겼다는데 아무도 이유를 모른다. 앞으로는 모든 장비 로그가 NOC-SRV에 모이게 하고, 같은 일을 재현해 경과를 남겨라."
- 하는 일: 시작 상태에서 BS-R1만 폐기된 서버 10.20.100.99로 warnings 이상을 보낸다 → 네 장비에 `service timestamps log datetime msec`·로그 호스트 NOC-SRV·trap informational·출발지(라우터·HQ-D1은 Loopback0, HQ-A1은 Vlan99) → BS-R1 옛 호스트 지우기 → BS-R1 Gi0/1을 내렸다 올리기 → NOC-SRV에서 경과표 작성 → 저장.
- 확인: NOC-SRV Syslog 탭(보낸 주소가 루프백인지), `show logging`의 Trap logging·Logging to·Logging Source-Interface 줄, BS-PC1 → NOC-SRV `ping`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-04c-syslog-collection)

## 채점
- nf-04a-mgmt-services(과제 1·2 항목): `show`(show ntp status), `config`(service timestamps), `show`(show logging 호스트·trap).
- nf-04b-ntp-hierarchy(17점, 13항목, 시작 0%): `show`(`show ntp status` HQ-R1·BS-R1 stratum 2 기준 NOC-SRV, HQ-D1·HQ-A1 stratum 3 기준 10.0.20.1), `config`(장비마다 `ntp authenticate`와 `ntp trusted-key 1`), `show`(장비마다 `show clock`에 KST), `show`(HQ-D1 `show ntp associations`에 10.20.100.99 absent).
- nf-04c-syslog-collection(22점, 18항목, 시작 22.7%): `syslog`(장비 4대 → NOC-SRV, sev 6이라 trap informational이어야 도착), `config`(장비마다 `service timestamps log datetime msec`), `show`(장비마다 Logging Source-Interface), `show`(BS-R1 Logging to 10.20.100.99 absent), `ping`(BS-PC1 → NOC-SRV로 Gi0/1 원상복구 확인), `saved` 4건. 경과표는 채점하지 않고 보고서로 제출한다.

## 영상
- 강의편(약 10분): 훅 "같은 장애, 두 장비의 로그가 7시간 차이 난다" → stratum 계층 도식 → 시뮬레이션 모드의 NTP 패킷 흐름 → 심각도 0~7 슬라이드 → 실제 화면: trap warnings에서 링크 로그가 서버에 오지 않는 장면 → 경과표 양식 → 5장 떡밥("구성도가 없다").
- 실습편(약 10분): 실습 4-2 녹화. 초기화 → 스위치를 NOC-SRV에 직접 붙이려다 티켓 조건 다시 읽기 → 계층 구성 → 키 오타로 unsynchronized 확인 → 고치기 → stratum 2·3 확인 → 채점 100%. 실습 4-3은 NOC-SRV Syslog 탭과 경과표만 보인다.

## 실제 장비와의 차이
- 장비 시계는 브라우저 시계를 바탕으로 하고 NTP 오프셋은 0으로 나온다(`src/ios/show-mgmt.js`, test/mgmt.test.js 'clock set, timezone and timestamps').
- NTP 동기화는 즉시 이뤄진다. 실제 장비는 수 분이 걸리고 poll 간격이 늘어난다.
- 로그가 생기는 사건이 제한적이다(`src/network.js` 220~268행: 링크·라인 프로토콜·OSPF·EIGRP·BGP 이웃·CDP native VLAN, 그 밖에 포트 보안·스누핑·IPsec 등). HSRP 상태 변화 로그가 없다.
- 시뮬레이터에 NTP 서버 장비는 서버 창의 「서비스」에서 켜는 stratum 1(.LOCL.) 하나다.

## 확인 문제 후보
- `show ntp associations` 출력을 주고 기준 서버와 자기 stratum 쓰기(목표 1).
- 인증 설정 세 줄 중 하나가 빠진 설정을 주고 동기화 여부 판단(목표 2).
- trap warnings일 때 서버에 도착하는 메시지를 보기에서 고르기(`%LINK-3-UPDOWN`, `%LINEPROTO-5-UPDOWN`, `%OSPF-5-ADJCHG`)(목표 3).
- 출발지 인터페이스를 루프백으로 바꾸면 서버 로그의 주소가 어떻게 달라지는지(목표 4).
- 세 장비의 로그 조각을 주고 경과표 완성(목표 5).

## 참고 자료
- [1] RFC 5905, Network Time Protocol Version 4: Protocol and Algorithms Specification. https://www.rfc-editor.org/rfc/rfc5905
- [2] RFC 5424, The Syslog Protocol. https://www.rfc-editor.org/rfc/rfc5424
- [3] Cisco IOS Network Management Configuration Guide, Basic System Management(NTP), System Message Logging (원고 쓸 때 URL 확인)

## 열린 문제
- (해결) 새 랩 2개를 `nf-04b-ntp-hierarchy`, `nf-04c-syslog-collection`으로 썼다. 3단 NTP 계층(스위치 stratum 3, 기준 HQ-R1 루프백)은 `test/labs-ndnf.test.js`의 다른 정답·오답 검사로 확인한다.
- `syslog` 검사는 받은 것만 확인한다(`expect: false` 없음, `src/grader/index.js` 227~237행). 검사에 `sev`를 주면 그 심각도의 시험 메시지를 만들므로, nf-04c는 sev 6으로 trap informational 여부까지 본다.
- HSRP·STP 상태 변화 로그가 없어(OUTLINE 7절) 4.6 경과표 사례는 링크·OSPF 로그로 한정한다.

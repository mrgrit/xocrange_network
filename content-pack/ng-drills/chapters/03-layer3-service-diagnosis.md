# 3장. 3계층·서비스 장애 진단

- 팩: NG 장애 처리 드릴 · 장 3 / 방법론 3
- 선수: NG 1·2, NB 전체(정적 경로, OSPF, DHCP, NAT, ACL)
- 시나리오: 누리마켓 n2·n3 → 본사·지점 사이 경로, OSPF 이웃, DHCP·NAT·ACL 장애를 경로 따라가기와 서비스별 점검표로 처리한다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 12분 · 실습 영상 약 10분
- 엔진: 검증(ng-03a-routing-troubleshoot) / 검증(ng-03c-ts-dhcp-nat) / 검증(ng-03b-ts-ospf-adjacency) / 검증(ng-03d-ts-acl-order) / 엔진 있음(드릴 D-06~D-18 시뮬레이터 실행, 커밋 54ab2e9, `debug ip ospf adj·hello` 출력 src/ios/cli.js:93-126)

## 장의 질문
게이트웨이까지는 되는데 그 너머가 안 될 때 어디서 끊겼는지 어떻게 찾는가?

## 학습 목표
1. 출발지에서 목적지까지 장비마다 `show ip route <목적지>`로 다음 홉을 따라가고, 돌아오는 경로도 같은 방식으로 확인할 수 있다.
2. OSPF 이웃 성립 조건(영역, 서브넷·마스크, hello·dead, passive, router-id, 인증)을 표로 점검하고 `show ip ospf interface`·`debug ip ospf adj`로 어긋난 항목을 찾을 수 있다.
3. DHCP 장애를 단말 → 릴레이 → 서버 순서로, NAT 장애를 inside·outside → 대상 ACL → 변환표 순서로 점검할 수 있다.
4. ACL 장애를 "어느 인터페이스, 어느 방향, 몇 번째 줄, 일치 횟수" 네 질문으로 좁힐 수 있다.
5. 3계층 이상 장애에서도 고친 뒤 처음 증상을 같은 명령으로 재확인할 수 있다.

## 새로 설명하는 개념
- 경로 따라가기: 장비마다 라우팅 표에서 다음 홉 하나만 보고 넘어가는 방식, 돌아오는 경로 확인.
- OSPF 이웃 성립 조건표: 같아야 하는 값과 달라야 하는 값(router-id).
- 서비스별 점검 순서: DHCP(DORA 단계별), NAT(inside/outside, 대상, 변환표), DNS(받은 서버 주소, 이름 풀이).
- ACL 네 질문: 위치·방향·순서·일치 횟수, 암묵적 deny.

## 준비와 완료 기준
- 준비: `ng-03a-routing-troubleshoot`, `ng-03b-ts-ospf-adjacency`, `ng-03c-ts-dhcp-nat`, `ng-03d-ts-acl-order`. 2장 점검표.
- 완료 기준: 네 랩 채점 100%, 랩마다 고장별 보고서 줄이 있다.

## 절 구성
### 3.1 경로 따라가기
`tracert`로 끊기는 홉을 찾은 뒤 그 장비에서 `show ip route <목적지>`로 다음 홉을 확인하고, 다음 장비로 넘어간다. "% Network not in table", 다음 홉이 연결된 서브넷에 없는 정적 경로, 돌아오는 경로가 없는 경우를 각각 보인다. 인터페이스 주소·마스크 오류는 `show ip interface brief`와 라우팅 표의 연결 경로로 찾는다.
- 핵심 개념: 다음 홉 따라가기, 돌아오는 경로, 설치되지 않은 정적 경로
- 확인 명령: `tracert`, `show ip route`, `show ip route <주소>`, `show ip interface brief`, `show running-config | include ip route`
- 그림 후보: 도식 3-1 홉마다 라우팅 표를 보는 그림

### 3.2 OSPF 이웃이 안 될 때
이웃 성립 조건표를 세우고 `show ip ospf neighbor`가 비었을 때 `show ip ospf interface`의 영역·타이머·Passive 표시, `show ip protocols`의 Passive Interface(s) 목록을 차례로 본다. 영역 불일치와 router-id 중복은 로그(`%OSPF-4`)로, 타이머 불일치는 `debug ip ospf hello`로 확인한다.
- 핵심 개념: 이웃 성립 조건, passive-interface, 영역·타이머 불일치 메시지
- 확인 명령: `show ip ospf neighbor`, `show ip ospf interface [brief]`, `show ip protocols`, `show ip ospf`, `debug ip ospf adj`, `debug ip ospf hello`, `show logging`
- 그림 후보: 표 3-1 OSPF 이웃 성립 조건표, 화면 3-1 `debug ip ospf hello`의 타이머 불일치

### 3.3 DHCP·NAT·DNS
DHCP는 단말 `ipconfig /all`(169.254 주소인지, 받은 게이트웨이·DNS) → 릴레이(`show ip interface`의 Helper address) → 서버(`show ip dhcp pool`, `show ip dhcp binding`, 제외 범위) 순서로 본다. NAT는 `show ip nat statistics`의 Inside·Outside 인터페이스 → 대상 ACL → `show ip nat translations` 순서로 본다. DNS는 받은 서버 주소와 `nslookup` 결과를 비교한다.
- 핵심 개념: DHCP 단계별 점검, NAT 점검 순서, 이름 풀이 확인
- 확인 명령: `ipconfig /all`, `ipconfig /renew`, `show ip interface <포트>`, `show ip dhcp pool`, `show ip dhcp binding`, `show ip nat statistics`, `show ip nat translations`, `nslookup`
- 그림 후보: 도식 3-2 DHCP 릴레이 경로와 점검 지점, 표 3-2 NAT 점검 순서

### 3.4 ACL 네 질문
`show ip interface <포트>`로 어느 ACL이 어느 방향에 걸렸는지 보고, `show access-lists`의 줄 순서와 일치 횟수(matches)로 어느 줄이 트래픽을 잡았는지 찾는다. 위에 놓인 넓은 deny, 반대 방향으로 건 ACL, 출발지 가까이에 건 표준 ACL을 각각 보인다. 시퀀스 번호로 한 줄만 지우거나 끼워 넣는 조치를 쓴다.
- 핵심 개념: 위치·방향·순서·일치 횟수, 암묵적 deny, 시퀀스 번호 편집
- 확인 명령: `show ip interface <포트>`, `show access-lists`, `show running-config | section access-list`
- 그림 후보: 화면 3-2 `show access-lists`의 일치 횟수, 표 3-3 ACL 네 질문

## 실습
### 실습 3-1 야간 작업 뒤 라우팅망 (약 50분) — 랩 `ng-03a-routing-troubleshoot`
- 상황: 티켓 INC-0301(신고: 본사·부산·대전). "지난밤 작업 뒤 본사(10.20.10.0/24)·부산(10.30.10.0/24)·대전(10.60.10.0/24)과 데이터센터 서버 대역(10.40.100.0/24) 사이 통신이 끊겼다. 주소 계획과 OSPF 영역 0 설계는 바꾸지 마라."
- 하는 일: 신고 정리 → 끊기는 홉 찾기 → 인터페이스 상태·마스크 → OSPF 이웃 → 정적 경로 → ACL 위치·access-class 순서로 고장을 하나씩 고침 → 보고서.
- 확인: 랩 지문의 PC 간 `ping`, ALPHA `show ip route`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ng-03a-routing-troubleshoot)

### 실습 3-2 OSPF 이웃 다섯 개 (약 50분) — 랩 `ng-03b-ts-ospf-adjacency`
- 상황: 티켓 INC-0302(신고: 네트워크 감시). "본사 CORE에 붙은 사이트 라우터 다섯 대(부산·데이터센터·대전·광주·물류 캠퍼스) 중 CORE와 FULL이 된 곳이 없다. 사이트마다 원인이 다르다."
- 하는 일: 사이트마다 이웃 성립 조건표 채우기 → `debug ip ospf adj·hello`와 로그로 확인 → 영역·마스크·타이머·MD5 키·passive·router-id를 고침 → 보고서 다섯 줄.
- 확인: CORE `show ip ospf neighbor`(FULL 다섯), CORE `show ip route ospf`, R1 → 10.80.10.1 `ping`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ng-03b-ts-ospf-adjacency)

### 실습 3-3 주소를 못 받고 밖으로 못 나간다 (약 45분) — 랩 `ng-03c-ts-dhcp-nat`
- 상황: 티켓 INC-0303(신고: 두 층 사용자). "본사 라우터를 새로 설정한 뒤 1층(10.20.10.0/24)·2층(10.20.20.0/24) PC 모두 169.254 주소를 받는다. 라우터에서는 외부 웹 서버로 ping이 되는데 PC에서는 닿지 않는다."
- 하는 일: 층마다 DHCP 단계별 점검 → 제외 범위·풀 게이트웨이·helper 주소 고침 → NAT inside·outside·대상 ACL 고침 → 보고서.
- 확인: PC `ipconfig /all`, `show ip nat translations`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ng-03c-ts-dhcp-nat)

### 실습 3-4 막혀야 할 것은 열리고 열려야 할 것은 막혔다 (약 45분) — 랩 `ng-03d-ts-acl-order`
- 상황: 티켓 INC-0304(신고: 보안팀·직원). "손님 무선 LAN(10.20.40.0/24)에서 직원 PC에 닿고, 직원은 업무 서버에 못 들어간다. 관리자 원격 접속도 막혔다."
- 하는 일: 증상별로 ACL 네 질문 → 순서·방향·위치·암묵적 deny·access-class 고장을 고침 → 허용·차단 양쪽 재확인 → 보고서.
- 확인: `show access-lists`, `show ip interface`, 허용·차단 `ping`·`curl`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ng-03d-ts-acl-order)

## 채점
- ng-03a: 바탕 검사 13개(`ping` 6, `route` 2, `ospfNeighbors`, `iface`, `remote`, `config`, `show`).
- ng-03b: 바탕 검사 11개(`show` 5, `route` 3, `ospfNeighbors`, `ping` 2).
- ng-03c: 바탕 검사 13개(`hostIp` 3, `config` 3, `show` 3, `ping` 3, `tcp`).
- ng-03d: 바탕 검사 13개(`ping` 4, `tcp` 3, `config` 3, `show` 2, `remote`).

## 영상
- 강의편(약 12분): 훅 "게이트웨이까지는 된다" → 홉마다 라우팅 표 보기 실제 화면 → OSPF 이웃 조건표 → `debug ip ospf hello` 타이머 불일치 화면 → DHCP 점검 지점 도식 → ACL 네 질문과 일치 횟수 화면 → 드릴 D-06~D-18 예고.
- 실습편(약 10분): 실습 3-2 녹화. 초기화 → CORE 이웃 0개 → 지점마다 조건표 채우기(R1 마스크, R2 타이머, R3 MD5 키, R4 passive는 빠르게, R5 router-id 중복은 로그부터 자세히) → `clear ip ospf process` → FULL 다섯 → 채점 100%.

## 실제 장비와의 차이
- `debug`는 OSPF만 내용을 낸다(`src/ios/cli.js` 93~126행). DHCP·NAT·ACL 장애에서 `debug ip dhcp server packet`, `debug ip nat`, `debug ip packet`은 설명만 한다.
- DHCP 서버가 주소 충돌을 확인하지 않는다(`src/engine/forward.js` 419~435행). 드릴 D-13에서 다룬다.
- `clear access-list counters`가 없다(`src/ios/cli.js` 72~79행). 일치 횟수는 랩을 다시 불러와 0에서 시작하는 방식으로 본다.
- 경로 계산과 이웃 성립이 즉시 끝난다. dead 시간이 지나야 이웃이 끊기는 실제 장비의 시간 지연은 원고에 수치로 적는다.

## 확인 문제 후보
- 장비 세 대의 `show ip route <목적지>` 출력을 주고 끊긴 곳과 이유 쓰기(목표 1).
- `show ip ospf interface` 두 장비 출력을 주고 이웃이 안 되는 항목 찾기(목표 2).
- 169.254 주소를 받은 PC의 증상에서 확인할 지점을 순서대로 쓰기(목표 3).
- `show access-lists`와 `show ip interface` 출력을 주고 차단된 이유를 네 질문으로 답하기(목표 4).
- 고친 뒤 재확인에 쓸 명령을 처음 증상과 짝지어 쓰기(목표 5).

## 참고 자료
- [1] RFC 2328, OSPF Version 2 (원고 쓸 때 URL 확인)
- [2] RFC 2131, Dynamic Host Configuration Protocol (원고 쓸 때 URL 확인)
- [3] RFC 3022, Traditional IP Network Address Translator (원고 쓸 때 URL 확인)

## 열린 문제
- 보유 랩 네 개에 고장이 겹쳐 있어 장 하나에 실습이 네 개(약 3시간)다. 실습 3-1·3-2를 본편, 3-3·3-4를 드릴 뒤 복습으로 나눌지 정한다.
- ng-03b 검사 수는 랩 파일의 `type:` 항목 수로 셌다. 원고 전에 채점 화면에서 다시 센다.

# 3장. EIGRP

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 3 / 전체 12
- 선수: NB 2장(거리 벡터), NB 3장(링크 상태와 비교 대상), NC 1장(경로 요약)
- 시나리오: 누리마켓이 온라인 가구 유통사를 인수했다. 인수한 회사망(`10.50.0.0/16`)은 EIGRP를 쓴다. 4장에서 OSPF와 잇기 전에 그 망을 읽고 손본다
- 분량 목표: 교재 약 28쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-03a-eigrp-named). feasible successor·variance·stub·인터페이스 요약은 엔진 있음(routing-adv.test.js 'EIGRP feasible successor, variance, stub, interface summary'). 이웃 불일치(AS·인증·서브넷) 판정은 엔진 코드만 있음(l3.js 629~639행, 시험 없음)

## 장의 질문
거리 벡터 방식이면서 루프 없이 빠르게 대체 경로로 넘어가는 EIGRP는 무엇을 기억하고 어떻게 고르는가?

## 학습 목표
1. EIGRP 복합 메트릭을 대역폭과 지연으로 계산하고 `show ip eigrp topology`의 FD·RD 값과 맞춘다.
2. successor와 feasible successor를 판정 조건(RD < FD)으로 구분한다.
3. `variance`로 부등비용 분산을 켜고 필요한 최소 배수를 토폴로지 표에서 계산한다.
4. stub과 인터페이스 요약으로 지점 라우터가 경유지가 되지 않게 하고 광고를 줄인다.
5. named mode로 같은 설정을 다시 쓰고 classic mode와의 대응을 설명한다.
6. 이웃이 맺어지지 않는 원인(AS 번호, 인증, 서브넷, passive)을 출력으로 좁혀 고친다.

## 새로 설명하는 개념
- **EIGRP**: 구체적 대상(인수한 회사 라우터 4대의 `show ip route`에 보이는 `D`) → 정의(Cisco가 만들고 RFC 7868로 공개한 고급 거리 벡터 프로토콜, AD 90/170) → 동작 원리(이웃에게 받은 경로를 모두 토폴로지 표에 두고, 변경분만 신뢰성 있게 보냄) → 확인(`show ip eigrp neighbors`, `show ip eigrp topology`).
- **복합 메트릭**: 기본 K 값에서 경로상 최소 대역폭과 지연 합으로 계산하는 식을 손으로 한 번 계산한다. `bandwidth`·`delay` 인터페이스 명령이 경로 선택만 바꾸고 실제 속도는 바꾸지 않는다는 점을 짚는다.
- **DUAL, successor, feasible successor**: FD(내 거리)·RD(이웃이 알려 준 거리)를 정의하고, RD가 현재 FD보다 작으면 루프 없는 예비 경로로 미리 둔다는 판정 조건을 설명한다. 예비가 없을 때 이웃에게 묻는(query) 과정은 도식으로만 설명한다(설명만).
- **variance**: 예비 경로 가운데 FD × variance보다 메트릭이 작은 경로를 함께 쓴다. feasible successor인 경로만 대상이 된다는 조건까지 설명한다.
- **EIGRP stub**: 지점 라우터가 연결·요약 경로만 광고하고 query를 받지 않게 하는 설정. 경유지로 쓰이지 않는 효과를 라우팅 표로 확인한다.
- **named mode**: `router eigrp <이름>` → `address-family` → `af-interface`·`topology base`의 계층 구조. classic mode 명령과의 대응표를 둔다.
- **EIGRP 인증(key chain)**: 보유 랩 과제 5가 요구하므로 key chain·key·key-string 구조와 MD5 인증을 여기서 설명한다(개념 색인에 없음, 열린 문제 참고).

## 준비와 완료 기준
- 준비: NB 2장 거리 벡터 설명. 보유 랩 `nc-03a-eigrp-named`.
- 완료 기준: `nc-03a`에서 R1의 `10.50.10.0/24`가 두 다음 홉을 갖고, 지점 대역이 `D 10.50.20.0/22` 한 줄이며, R4 이웃이 3개(인증 포함), 채점 100%. 누리마켓 진단 랩에서 인수한 회사 라우터 4대가 모두 이웃을 맺고 본사 쪽 경계 라우터에서 모든 LAN이 `D`로 보인다.

## 절 구성
### 3.1 인수한 회사망 읽기
인수한 회사 라우터의 `show ip route`에서 `D`와 `[90/...]`를 읽는 것으로 시작한다. NB 2장의 RIP(홉 수)와 비교해 EIGRP가 무엇을 메트릭으로 쓰는지 묻는다. 이웃 표의 Hold 칸과 주소를 읽는다.
- 핵심 개념: EIGRP, AD 90/170, 이웃 표
- 확인 명령: `show ip eigrp neighbors`, `show ip protocols`
- 그림 후보: 도식 3-1 인수한 회사망 구성도, 화면 3-1 이웃 표

### 3.2 메트릭과 토폴로지 표
R1–R3 회선에 걸린 `delay 30`이 경로를 어떻게 바꾸는지 메트릭을 직접 계산해 예측하고 `show ip eigrp topology`의 FD·RD로 확인한다. `all-links` 옵션으로 조건을 못 넘은 경로까지 본다.
- 핵심 개념: 복합 메트릭, FD, RD
- 확인 명령: `show ip eigrp topology`, `show ip eigrp topology all-links`, `show ip eigrp interfaces`
- 그림 후보: 표 3-1 메트릭 손계산, 화면 3-2 토폴로지 표

### 3.3 successor, feasible successor, variance
토폴로지 표의 두 경로 중 하나만 라우팅 표에 오르는 것을 보이고, 판정 조건으로 두 번째 경로가 예비임을 확인한다. `variance`를 1씩 올려 가며 언제 두 번째 다음 홉이 라우팅 표에 붙는지 찾는다.
- 핵심 개념: DUAL, feasibility condition, 부등비용 분산
- 확인 명령: `show ip route eigrp`
- 그림 후보: 도식 3-2 FD·RD 판정, 화면 3-3 다음 홉 두 개

### 3.4 stub과 요약
지점 라우터 R5를 stub으로 만들고, 지점 대역 세 개를 R4 쪽 인터페이스에서 `/22`로 요약한다. R1의 라우팅 표가 한 줄로 줄고 R5에 Null0 경로가 생기는 것을 확인한다.
- 핵심 개념: stub, 인터페이스 요약, Null0
- 확인 명령: `show ip route 10.50.20.0`
- 그림 후보: 화면 3-4 R1 표 전후, 도식 3-3 stub 라우터가 경유지에서 빠지는 모습

### 3.5 named mode와 인증
같은 설정을 named mode 계층으로 다시 쓰고 `show running-config`에서 구조를 읽는다. key chain을 만들고 R4–R5 회선에 MD5 인증을 건 뒤, 한쪽 key-string을 틀리게 해 이웃이 끊기는 것을 확인한다.
- 핵심 개념: address-family, af-interface, topology base, key chain
- 확인 명령: `show running-config | section eigrp`(출력 필터 `| section`은 `src/ios/cli.js` 358행에서 지원)
- 그림 후보: 표 3-2 classic ↔ named 대응, 도식 3-4 named mode 계층

### 3.6 이웃이 안 맺어질 때
증상(이웃 수 부족) → 가설(AS, 서브넷, 인증, passive) → 확인 명령 순서로 진단 절차를 정리한다. 실습 3-2에서 그대로 따라 한다.
- 핵심 개념: 이웃 조건
- 확인 명령: `show ip eigrp interfaces`(Peers 칸), `show ip protocols`(네트워크·passive 목록)
- 그림 후보: 표 3-3 증상별 확인 명령

## 실습
### 실습 3-1 named mode, 요약, stub, variance, 인증 (약 50분) — 랩 `nc-03a-eigrp-named`
- 상황: 누리마켓이 인수한 회사의 망(`10.50.0.0/16`, 링크 `10.255.0.0/30`대)을 named mode로 다시 구성한다. 본사 서버 LAN `10.50.100.0/24`, 물류 거점 `10.50.10.0/24`, 지점 대역 `10.50.21.0/24`~`10.50.23.0/24`.
- 하는 일: (R1~R5) named mode `AQ`, AS 50, `network` → (R1·R5) LAN passive → (R5) `eigrp stub` → (R5 Gi0/0) `summary-address 10.50.20.0 255.255.252.0` → (R4·R5) key chain `BRANCH`와 MD5 → (R1) 토폴로지 표에서 계산한 최소 `variance`.
- 확인: R1 `show ip eigrp topology`의 `10.50.10.0/24`에 두 경로, R1 `show ip route eigrp`에 다음 홉 두 개와 `D 10.50.20.0/22` 한 줄, R5 `show ip route 10.50.20.0`에 Null0.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-03a-eigrp-named)

### 실습 3-2 인수한 회사망 이웃 진단 (약 40분) — 검증+(`nc-03b-acquired-eigrp-ts`)
- 상황: 티켓 "인수 회사 지점 두 곳이 본사 서버에 접속하지 못함. 인수 회사 IT 담당자가 퇴사해 설정 근거 없음."
- 토폴로지: `AQ-R1`(인수 회사 코어) + `AQ-R2`·`AQ-R3`·`AQ-R4`(지점), 지점마다 LAN과 PC, `AQ-R1` 뒤에 서버. 주소는 `10.50.0.0/16` 안에서 정한다. classic mode EIGRP AS 50.
- 시작 상태(주입한 고장): `AQ-R2`는 AS 55로 설정됨, `AQ-R3`–`AQ-R1` 링크는 key-string이 서로 다름, `AQ-R4`는 `AQ-R1` 쪽 인터페이스가 passive이고 지점 LAN(`10.50.23.0/24`)의 network 문이 빠져 있다.
- 하는 일: (AQ-R1 콘솔) `show ip eigrp neighbors`로 이웃 수 확인 → 지점별로 `show ip eigrp interfaces`·`show ip protocols`·`show running-config` 비교 → 한 번에 하나씩 고치고 이웃 수와 라우팅 표를 다시 확인 → 장애 기록(증상, 원인, 조치) 작성.
- 확인: `AQ-R1` 이웃 3개, `AQ-R1`에 지점 LAN 세 개가 `D`, 지점 PC → 서버 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nc-03b-acquired-eigrp-ts). 마스크 고장 대신 network 문 누락을 넣었다. EIGRP는 마스크가 달라도 서로의 주소가 상대 서브넷 안에 있으면 이웃을 맺으므로(실제 IOS와 같음) 마스크만 바꾸는 고장은 상대 주소가 서브넷 밖으로 나갈 때만 증상이 생긴다. 엔진은 그때 두 쪽 모두 이웃을 맺지 않는다(test/engine-routing.test.js). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-03a-eigrp-named: `config`(R1 named mode, R4·R5 MD5 인증, R5 stub), `eigrpNeighbors`(R1 2, R4 3), `route`(R1 `D 10.50.20.0/22`), `show`(R1 상세 경로 없음, R5 Null0, R1 토폴로지 표 두 경로, R1 다음 홉 두 개), `ping`(PC-B → SRV).
- nc-03b-acquired-eigrp-ts: `eigrpNeighbors`(AQ-R1 3, 지점마다 1), `route`(AQ-R1 지점 LAN 세 개 `D`), `ping`(지점 PC 세 대 → 서버). 고치는 방법이 여럿이므로 `config` 검사는 쓰지 않는다.

## 영상
- 강의편(약 10분): 훅(링크 하나를 끊어도 EIGRP 라우터가 즉시 다른 경로를 쓰는 장면을 토폴로지 표의 예비 경로로 설명) → 인수한 회사망 소개 → 메트릭 손계산 슬라이드 → FD·RD 판정 도식 → 토폴로지 표 실제 화면 → variance와 stub → named mode 계층 → 정리 한 줄과 4장 예고(OSPF와 EIGRP를 어떻게 잇나).
- 실습편(약 10분): 진단 랩 초기화 → 이웃이 하나뿐인 증상 → 엉뚱하게 라우팅 표부터 보는 시도 → `show ip eigrp interfaces`의 Peers 0으로 범위 좁히기 → AS 번호, 인증, passive, network 문을 하나씩 찾아 고치기 → 이웃 3개와 ping → 채점 100% → `nc-03a` 결과 화면만 짧게 → 4장 예고.

## 실제 장비와의 차이
- DUAL을 즉시 계산한다. 토폴로지 표는 항상 `P`(passive)이고 Active·query·SIA 상태가 나오지 않는다(`src/ios/show-routing.js` 293~316행).
- named mode도 classic 32비트 메트릭(256 × (10^7/대역폭 + 지연))으로 계산한다(`src/engine/l3.js` 589~591행). 실제 named mode는 64비트 wide metric과 RIB 축척을 쓰므로 FD 숫자가 다르다. 원고의 숫자는 시뮬레이터 값만 쓰고 이 차이를 밝힌다.
- `metric weights`로 K 값을 바꾸면 이웃 판정에는 쓰지만(l3.js 637행), `show ip protocols`는 항상 K1=1, K3=1과 "Distance: internal 90 external 170", "Maximum path: 4"를 출력한다(`src/ios/show.js` 426~433행). K 값 불일치는 출력으로 진단할 수 없어 실습 3-2에서 뺐다.
- named mode의 `hello-interval`·`hold-time`·`bandwidth-percent`는 받기만 하고 무시한다(`src/ios/config-routing.js`의 `eigrp-af-if` 처리). key chain의 `accept-lifetime` 등 수명 명령은 받지 않는다(저자 실행으로 확인).
- 상대 주소가 받는 인터페이스의 서브넷 밖이면(마스크 불일치로 한쪽만 상대를 포함할 때) 실제 장비는 받는 쪽이 "not on common subnet" 로그를 남기고 다른 쪽은 이웃을 올렸다가 retry limit exceeded로 내리기를 반복한다. 시뮬레이터는 두 쪽 모두 이웃을 표시하지 않고 로그도 없다(`src/engine/l3.js` computeEigrp).
- 이웃 불일치에 대한 로그(`%DUAL-5-NBRCHANGE`)나 `debug eigrp packets` 출력이 없다. `debug`는 "debugging is on"만 출력한다(`src/ios/cli.js` 93~97행).

## 확인 문제 후보
- 주어진 `show ip eigrp topology` 출력에서 feasible successor가 있는 경로와 없는 경로를 고르고 근거(RD < FD)를 적는다.
- 두 경로의 메트릭이 주어졌을 때 둘 다 쓰게 하는 최소 variance를 계산한다.
- stub 라우터가 있을 때와 없을 때 R2의 `10.255.0.4/30`(R1–R3 회선) 경로가 어떻게 다른지 예측한다.
- classic mode 설정 몇 줄을 named mode로 옮겨 쓴다.
- 이웃이 맺어지지 않는 상황 네 가지에 대해 각각 먼저 볼 명령과 그 출력의 어느 칸을 볼지 쓴다.

## 참고 자료
- [1] RFC 7868, Cisco's Enhanced Interior Gateway Routing Protocol (EIGRP). https://www.rfc-editor.org/rfc/rfc7868
- [2] Cisco, "IP Routing: EIGRP Configuration Guide" 중 EIGRP Named Mode, EIGRP Stub Routing 절 (원고 쓸 때 URL 확인)

## 열린 문제
- 개념 색인 NC 3에 EIGRP 인증(key chain)이 없다. 보유 랩이 요구하므로 3장 개념으로 추가할 것을 제안한다.
- 빈 곳: `show ip protocols`가 실제 K 값·AD·최대 경로 수를 반영하지 않는다(show.js 426~433행). K 값 진단 실습을 넣으려면 고쳐야 한다.
- 빈 곳: EIGRP 이웃 변화 로그와 `debug eigrp packets`. 진단 실습의 근거 화면이 `show` 출력뿐이다.
- 이웃 불일치 판정과 classic mode 인증에 대한 시험이 없다. 실습 3-2를 만들 때 시험을 함께 넣는다.
- 인수한 회사 장비 이름 `AQ-R1~4`, AS 50은 이 팩에서 정한 가칭이다.

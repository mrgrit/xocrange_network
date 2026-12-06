# 2장. 거리 벡터 라우팅과 RIPv2

- 팩: NB 라우팅과 IP 서비스 · 장 2 / 전체 10
- 선수: NB 1장(라우팅 표, 관리 거리, 기본 경로)
- 시나리오: 없음(누리마켓은 3장에서 OSPF로 간다. 이 장은 동적 라우팅의 원리를 배우는 장이다)
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nb-02a-ripv2, test/labs-a.test.js 208행 다른 정답·오답 6종), 검증+(nb-02b-rip-hopcount, test/labs-nb.test.js 다른 정답 1종·오답 3종). 라우팅 갱신 과정은 시뮬레이션 모드에 기록되지 않음(빈 곳)

## 장의 질문
라우터들이 이웃에게 들은 거리만으로 망 전체의 경로를 어떻게 배우고, 그 방식에는 어떤 약점이 있는가?

## 학습 목표
1. 거리 벡터 방식이 경로를 배우는 순서(이웃에게 표를 알림 → 홉 수 1 더함 → 더 짧으면 바꿈)를 도식으로 설명한다.
2. RIPv2를 클래스 단위 `network` 명령으로 켜고 `show ip protocols`, `show ip route rip`으로 버전·광고 대상·경로를 확인한다.
3. 불연속 네트워크에서 자동 요약이 일으키는 문제를 라우팅 표로 보이고 `no auto-summary`로 해결한다.
4. passive-interface와 `default-information originate`의 효과를 표와 출력으로 확인한다.
5. 홉 수 메트릭이 링크 속도를 보지 않아 느린 경로를 고르는 사례를 찾고, 관리 거리로 경로를 바꾼다.

## 새로 설명하는 개념
- 동적 라우팅과 라우팅 프로토콜: 라우터끼리 경로 정보를 주고받아 표를 채우는 방식. 거리 벡터·링크 상태의 구분(경로 벡터는 이름만, NC 5장).
- 거리 벡터: 이웃이 알려 준 거리에 자기 링크 비용을 더해 고르는 방식. 벨만-포드 계산까지.
- 홉 수: RIP의 메트릭. 최대 15, 16은 도달 불가.
- RIPv1과 RIPv2의 차이: 마스크를 싣는지(클래스 단위·클래스 없는), 브로드캐스트·멀티캐스트(224.0.0.9).
- 클래스 단위 네트워크와 자동 요약, 불연속 네트워크.
- passive-interface: 갱신을 보내지 않되 그 인터페이스의 네트워크는 광고하는 설정(색인은 3장, 열린 문제 참조).
- 기본 경로 전파: `default-information originate`로 기본 경로를 프로토콜에 싣기.
- 루프 방지 장치: 스플릿 호라이즌, 최대 홉, 무한대까지 세기(설명만).

## 준비와 완료 기준
- 준비: 1장 완료. 랩 `nb-02a-ripv2`를 불러온다.
- 완료 기준: R-CORE의 `show ip route rip`에 `172.16.1.0/24`, `172.16.2.0/25`, `172.16.3.0/24`가 따로 보이고 PC-A1 ↔ PC-B, PC-B → 198.51.100.1 ping이 성공하며 채점이 100%.

## 절 구성
### 2.1 정적 경로로 버티기 어려운 순간
1장의 망에 라우터를 하나 더 붙이면 모든 라우터에 경로를 몇 줄 더 넣어야 하는지 세어 본다. 회선이 끊겼을 때 정적 경로는 스스로 다른 길을 찾지 못한다는 점(플로팅 경로는 미리 정한 한 길뿐)을 정리하고, 동적 라우팅과 라우팅 프로토콜을 정의한다. 거리 벡터와 링크 상태는 라우터끼리 주고받는 정보의 종류(목적지별 거리 표 / 링크의 상태와 비용)로 구분한다.
- 핵심 개념: 동적 라우팅, 라우팅 프로토콜, 거리 벡터, 링크 상태, 수렴
- 확인 명령: 없음
- 그림 후보: 표 2-1 정적 경로와 동적 라우팅 비교, 도식 2-1 라우팅 프로토콜 분류

### 2.2 거리 벡터가 경로를 배우는 순서
라우터 4대의 일렬 망에서 1회차·2회차·3회차 갱신마다 각 라우터의 표가 어떻게 채워지는지 단계별 도식으로 보인다. 받은 거리에 1을 더하고 더 짧으면 바꾸는 규칙을 벨만-포드 계산으로 정의한다. 시뮬레이터는 이 과정을 즉시 계산해 결과 표만 보여 주므로(`docs/sim-mode.md`), 화면에서는 최종 표의 `[120/n]`이 도식의 마지막 회차와 같은지 맞춰 본다.
- 핵심 개념: 갱신, 홉 수, 벨만-포드, 30초 주기 갱신(실제 장비)
- 확인 명령: `show ip route rip`
- 그림 후보: 도식 2-2 회차별 거리 표 변화(4대 일렬), 표 2-2 RIP 타이머(갱신·무효·홀드다운·삭제)

### 2.3 RIPv2 켜기
`nb-02a`의 R-A에서 `router rip`, `version 2`, `network` 명령을 한 줄씩 넣는다. `network`는 클래스 단위 주소로 쓰고, 그 주소에 속한 인터페이스가 갱신을 주고받게 된다는 점을 `show ip protocols`의 "Routing for Networks"와 "Routing Information Sources"로 확인한다. RIPv1과 v2가 섞이면 받지 않는다는 오답 사례(R-B를 v1로 둔 경우 R-B 경로가 사라짐, labs-a 시험)를 짚는다.
- 핵심 개념: `router rip`, `version 2`, 클래스 단위 `network`, 갱신 상대
- 확인 명령: `show ip protocols`, `show ip route rip`
- 그림 후보: 화면 2-1 `show ip protocols` 칸 읽기, 표 2-3 RIPv1·v2 비교

### 2.4 자동 요약과 불연속 네트워크
R-A와 R-B가 같은 `172.16.0.0` 대역을 쓰는데 사이를 `10.255.0.0` 링크가 가른다. 자동 요약이 켜진 상태에서 R-CORE의 표에 `172.16.0.0/16`이 어떻게 들어오고 왜 PC-A1 → PC-B가 실패하는지 보인 뒤, 클래스 경계에서 요약하는 규칙과 불연속 네트워크를 정의한다. `no auto-summary` 후 서브넷 세 개가 따로 보이는 것을 확인한다.
- 핵심 개념: 클래스 경계, 자동 요약, 불연속 네트워크, `no auto-summary`
- 확인 명령: `show ip protocols`(Automatic network summarization 줄), `show ip route 172.16.0.0`
- 그림 후보: 도식 2-3 불연속 네트워크 구성도, 화면 2-2 요약 전후의 R-CORE 표

### 2.5 passive-interface와 기본 경로 전파
PC만 있는 LAN으로 갱신을 내보낼 필요가 없다는 점에서 출발해 passive-interface를 정의하고, 갱신은 멈추지만 그 LAN은 계속 광고된다는 것을 R-CORE 표로 확인한다. `passive-interface default` 후 `no passive-interface`로 하나만 여는 방식도 다른 정답으로 보인다. R-EDGE의 정적 기본 경로를 `default-information originate`로 실어 R-A 표에 `R*` 줄이 생기는 것을 본다.
- 핵심 개념: passive-interface, `passive-interface default`, `default-information originate`, `R*`
- 확인 명령: `show ip protocols`(Passive Interface(s) 목록), `show ip route`(Gateway of last resort)
- 그림 후보: 화면 2-3 R-A의 `R* 0.0.0.0/0`

### 2.6 루프를 막는 장치들 (설명만)
링크 하나가 끊겼을 때 이웃끼리 옛 거리를 서로 믿고 숫자를 키워 가는 "무한대까지 세기"를 도식으로 보이고, 최대 홉 15·스플릿 호라이즌·홀드다운이 각각 무엇을 막는지 정리한다. 시뮬레이터는 경로를 전체 계산으로 구하므로 이 현상이 재현되지 않는다(`src/engine/l3.js` `computeRip`). 실제 장비에서 수렴에 시간이 걸리는 이유로만 연결한다.
- 핵심 개념: 무한대까지 세기, 스플릿 호라이즌, 홀드다운, 최대 홉
- 확인 명령: 없음
- 그림 후보: 도식 2-4 무한대까지 세기 회차별 표

### 2.7 홉 수 메트릭의 한계
실습 2-2에서 고속 이더넷 두 구간과 저속 직렬 한 구간 중 RIP이 직렬 쪽(홉 1)을 고르는 것을 `tracert`와 `show interfaces`의 BW로 확인한다. 같은 홉 수의 두 경로가 함께 오르는 것도 본다. 정적 경로(관리 거리 1)가 RIP 경로(120)를 이기는 것으로 1장의 관리 거리를 다시 쓰고, 링크 비용을 보는 프로토콜(3장 OSPF)의 필요로 넘긴다.
- 핵심 개념: 메트릭의 한계, 대역폭, 같은 홉 수 경로
- 확인 명령: `show interfaces`(BW 값), PC `tracert`
- 그림 후보: 도식 2-5 실습 2-2 구성도와 RIP이 고른 경로

## 실습
### 실습 2-1 RIPv2와 불연속 네트워크 (약 40분) — 랩 `nb-02a-ripv2`
- 상황: 누리마켓이 인수한 소형 영업소 두 곳(A, B)이 예전부터 같은 `172.16.0.0` 대역을 나눠 쓰고 있다. 이 망을 본사 라우터 두 대와 함께 RIPv2로 묶는다.
- 하는 일: (R-EDGE·R-CORE·R-A·R-B) `router rip`, `version 2`, 클래스 단위 `network` → 네 대 모두 `no auto-summary` → LAN 인터페이스 passive → (R-EDGE) 정적 기본 경로와 `default-information originate`.
- 확인: R-CORE `show ip route rip`의 서브넷 세 줄 `[120/1]`, R-A의 `R* 0.0.0.0/0`, `show ip protocols`의 버전·요약·passive, PC 간 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-02a-ripv2).

### 실습 2-2 홉 수만 보는 경로 선택 (약 30분) — 랩 `nb-02b-rip-hopcount`
- 상황: 물류센터 두 곳을 잇는 망에서, 새로 깐 기가비트 회선이 있는데도 트래픽이 옛 직렬 회선으로 흐른다는 보고를 받았다.
- 토폴로지: R1–R2–R3을 기가비트로 일렬 연결하고(`10.255.0.0/30`, `10.255.0.4/30`), R1–R3 사이에 직렬 회선(`10.255.0.16/30`)을 하나 더 둔다. R4를 R1·R3 사이에 하나 더 넣어(`10.255.0.8/30`, `10.255.0.12/30`) R1→R3 2홉 경로가 둘이 되게 한다. R1 뒤 LAN `10.30.10.0/24`, R3 뒤 LAN `10.80.10.0/24`에 PC.
- 시작 상태: 주소와 RIPv2(`no auto-summary`, LAN passive)가 모두 설정되어 있다.
- 하는 일: (R1) `show ip route rip`과 PC `tracert`로 R3 LAN 경로가 직렬(홉 1)인 것을 확인 → (R1·R3) `show interfaces`로 두 경로의 BW 비교 → 직렬 회선을 `shutdown` 해 2홉 경로 둘이 함께 오르는 것을 확인하고 되돌림 → (R1·R3) R2 경유 정적 경로를 넣어 관리 거리로 경로를 바꿈.
- 확인: R1 `show ip route 10.80.10.0`이 `Known via "static"`, R1 표의 링크 대역은 여전히 `R`. PC-1 → PC-3, PC-3 → PC-1 `tracert`에 R2 주소. 직렬 회선은 다시 올린 상태로 끝낸다.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-02b-rip-hopcount, test/labs-nb.test.js 다른 정답 1종·오답 3종). 근거: RIP 홉 수·같은 홉 경로 `src/engine/l3.js` 769~880행, 관리 거리 비교 `selectRib`.

## 채점
- nb-02a-ripv2: `show`(`show ip protocols`의 버전 2·자동 요약 꺼짐·passive 목록), `show`(R-CORE `show ip route rip`의 서브넷 세 줄), `route` expect false(R-CORE `172.16.0.0/16`, `203.0.113.0/30`), `route`(R-EDGE `S*`, R-A `R*`), `ping`(PC 간, 인터넷 시험 주소). 17항목 22점.
- nb-02b-rip-hopcount: `show`(R1 `show ip route 10.80.10.0`, R3 `show ip route 10.30.10.0` → 정적 경로, 다음 홉 R2), `show`(R1 `show ip route rip`에 링크 대역), `route`(R3 RIP 유지), `iface`(R1 Se0/1/0 up/up으로 되돌림), `show`(PC-1·PC-3 `tracert` 양방향에 R2 주소), `ping`. 8항목 15점.

## 영상
- 강의편(약 10분): 훅 "R-CORE 표에 `172.16.0.0/16` 한 줄만 있으면 A 지점 PC는 B 지점에 닿지 않는다"(자동 요약을 켠 상태 재현, 15초) → 정적 경로 줄 수 세기 → 거리 벡터 회차별 도식 → `show ip route rip`의 `[120/1]` 읽기 → 자동 요약과 불연속 네트워크 도식 → 무한대까지 세기 도식(실제 장비 이야기라고 밝힘) → 홉 수의 한계 한 장면 → 정리: "RIP은 홉만 센다" → 다음 편 예고(링크 비용을 보는 OSPF).
- 실습편(약 10분): `nb-02a` 초기화 → R-A·R-B만 RIP을 켜고 자동 요약을 둔 채 R-CORE 표를 보는 실패 장면 → 되감기 → `no auto-summary` → passive와 `show ip protocols` → 기본 경로 전파 → 채점 100% → 실습 2-2 결과(`tracert`가 직렬을 지나는 화면)만 보이고 3장 예고.

## 실제 장비와의 차이
- RIP 갱신·타이머가 없다. 경로는 설정을 바꾸는 즉시 전체 계산으로 정해진다(`src/engine/l3.js` 769~880행). `show ip protocols`의 "Sending updates every 30 seconds, next due in 12 seconds"는 고정 문자열이다(`src/ios/show.js` 437행).
- 무한대까지 세기·홀드다운이 재현되지 않는다. 계산 결과가 항상 루프 없는 최단 홉이다.
- `timers basic`, `ip rip authentication`, `offset-list`가 없다. 대신 IOS에 없는 숨은 명령 `ip rip offset`이 있다(`src/ios/config-routing.js` 322행). 원고에는 쓰지 않는다.
- `maximum-paths`는 받아들이지만 적용하지 않는다(`src/ios/config-routing.js` 321행, `src/engine`에 사용처 없음). 같은 홉 수 경로가 모두 오른다.

## 확인 문제 후보
- 일렬 라우터 4대의 회차별 거리 표 빈칸 채우기(목표 1).
- `show ip protocols` 출력에서 광고 대상 네트워크와 passive 인터페이스를 찾게 한다(목표 2, 4).
- 불연속 네트워크 구성도를 주고 자동 요약이 켜졌을 때 R-CORE 표를 예측하게 한다(목표 3).
- RIP이 직렬 회선을 고른 이유와, 바꾸려면 무엇을 할 수 있는지 두 가지 쓰게 한다(목표 5).

## 참고 자료
- [1] RFC 2453 RIP Version 2. https://www.rfc-editor.org/rfc/rfc2453
- [2] RFC 1058 Routing Information Protocol. https://www.rfc-editor.org/rfc/rfc1058
- [3] Cisco, IP Routing: RIP Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
- 엔진 빈 곳: RIP 갱신의 시간 진행과 시뮬레이션 모드 기록이 없어 2.2·2.6절을 화면으로 보일 수 없다. 도식으로 대신한다. 엔진에 넣는다면 "갱신 회차를 한 단계씩 진행" 모드가 강의에 가장 쓸모 있다.
- 엔진 빈 곳: `show ip rip database`가 없고 `debug ip rip`은 "debugging is on"만 출력한다(`src/ios/cli.js` 93~97행).
- 개념 색인: passive-interface는 색인상 3장이지만 `nb-02a`(이 장)가 먼저 요구한다. 2장으로 옮기자고 제안한다.
- 개념 색인: RIPv1·v2 차이와 기본 경로 전파(`default-information originate`)가 색인에 없다. 이 장에 넣는다.
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-02b-rip-hopcount`). 범용 주소 대신 물류센터 두 곳의 LAN을 `10.30.10.0/24`·`10.80.10.0/24`로 두었다(물류센터 상황에 맞춘 주소).

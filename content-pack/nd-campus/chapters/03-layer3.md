# 3장. 3계층 구축

- 팩: ND 캠퍼스망 설계·구축 · 장 3 / 전체 5
- 선수: 2장, NA 5(SVI·라우티드 포트), NB 3(OSPF), NB 7(HSRP)
- 시나리오: L2가 끝난 물류센터 → 두 코어가 VLAN 간 라우팅과 게이트웨이 이중화를 맡고, EDGE와 OSPF로 경로를 주고받는다. 코어 업링크 장애에도 게이트웨이가 넘어간다
- 분량 목표: 교재 약 32쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nd-03a-layer3) — 오답 4종(SVI passive 누락, CORE1 우선순위 기본값, Po1에 VLAN 900 누락, router-id 누락). 가지 실습은 엔진 있음(HSRP 인터페이스 추적 `src/engine/l3.js:1087-1093`, `src/ios/config.js:519`, 검증(nb-07a-hsrp)의 `standby 60 track GigabitEthernet0/1 60`) / 검증+(nd-03b-failover) — `test/labs-ndnf.test.js`에 다른 정답(짧은 인터페이스 이름, 다른 순서)과 오답 3종(감소 10, CORE1 Vlan99 추적 누락, CORE2가 Po1 멤버를 추적)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 장의 질문
코어 한 대나 그 업링크가 멈춰도 단말의 기본 게이트웨이와 외부로 가는 경로가 살아 있게 하려면 L3를 어떻게 짜야 하는가?

## 학습 목표
1. 코어 L3 스위치에 SVI·라우티드 포트·전송 VLAN을 만들고 각 인터페이스의 역할을 구분한다.
2. HSRP 그룹을 VLAN별로 만들고, Active를 2장의 STP 루트와 같은 코어에 두는 이유를 설명한다.
3. OSPF에서 사용자 SVI를 passive로 두어 이웃을 업링크·전송 VLAN에서만 맺고, EDGE에서 같은 비용 경로 두 개(ECMP)를 확인한다.
4. HSRP 인터페이스 추적을 넣고, 코어 업링크를 내렸을 때 Active 전환과 경로 변화를 출력으로 보인다.

## 새로 설명하는 개념
- 전송 VLAN과 라우티드 포트: 코어 사이 라우팅을 /30 SVI(VLAN 900)로 하는 방법과 업링크를 `no switchport`로 하는 방법의 차이. 전송 VLAN은 코어 두 대에만 만들고 Po1 허용 목록에만 더한다는 것까지.
- STP 루트–HSRP Active 정렬: VLAN 10의 프레임이 루트 쪽 업링크로 올라가므로 게이트웨이도 같은 코어에 두어야 코어 사이 링크를 한 번 더 건너지 않는다는 설계 규칙.
- ECMP: 비용이 같은 두 경로가 라우팅 표에 함께 올라가 나눠 쓰인다는 것. `show ip route <prefix>`에서 다음 홉 두 줄로 읽는다.
- HSRP 인터페이스 추적: 추적 대상이 내려가면 우선순위를 깎아 preempt로 Active를 넘기는 동작. 우선순위·preempt는 NB 7.

## 준비와 완료 기준
- 준비: 랩 `nd-03a-layer3`(2장 정답 상태에서 시작, 단말 게이트웨이는 가상 주소 .1로 설정됨), 새 랩 `nd-03b-failover`.
- 완료 기준: `show standby brief`에서 CORE1이 VLAN 10·99, CORE2가 VLAN 20·100의 Active이고, EDGE에 10.80.20.0/24가 두 코어를 다음 홉으로 들어오며, VLAN 간 PC `ping`과 ADMIN → EDGE `ping`이 된다. 가지 실습에서 CORE1 Gi0/1을 내렸을 때 VLAN 10의 Active가 CORE2로 넘어간다. 두 랩 채점 100%.

## 절 구성
### 3.1 코어에 L3 인터페이스 만들기
두 코어에서 `ip routing`을 켜고 SVI 10·20·99·100에 코어 실제 주소(.2·.3)를 넣는다. Gi0/1을 라우티드 포트로 바꿔 EDGE와 /30으로 잇고, VLAN 900(TRANSIT)을 코어에만 만들어 Po1 허용 목록에 `add`로 더한다. `show ip interface brief`의 Status·Protocol 칸으로 SVI가 올라왔는지 보고, 허용 목록을 덮어쓰면 생기는 일을 짚는다.
- 핵심 개념: ip routing, SVI, 라우티드 포트, 전송 VLAN, 허용 목록 add
- 확인 명령: `show ip interface brief`, `show interfaces trunk`
- 그림 후보: 도식 3-1 L3 인터페이스와 주소가 들어간 구성도, 표 3-1 추가 주소표

### 3.2 HSRP로 게이트웨이 이중화
그룹 번호를 VLAN 번호와 같게 하고 가상 주소를 각 서브넷의 .1로 둔다. CORE1은 VLAN 10·99, CORE2는 VLAN 20·100에서 우선순위 110을 주고 모든 그룹에 preempt를 켠다. `show standby brief`의 칸(Grp, Pri, P, State, Active, Standby, Virtual IP)을 읽고 2장의 STP 루트 표와 나란히 놓는다.
- 핵심 개념: HSRP 그룹, 가상 IP, 우선순위, preempt, Active·Standby
- 확인 명령: `show standby brief`, `show standby`
- 그림 후보: 표 3-2 VLAN별 STP 루트와 HSRP Active, 화면 3-1 `show standby brief`

### 3.3 OSPF와 passive SVI
프로세스 1, 영역 0, router-id(EDGE 10.0.80.1, CORE1 10.0.80.2, CORE2 10.0.80.3)를 정한다. 코어는 10.80.0.0/16을 광고하되 SVI 10·20·99·100을 passive로 두어, 이웃은 Gi0/1과 SVI 900에서만 맺는다. `show ip ospf neighbor`의 Interface 칸으로 이웃 위치를 확인하고, passive를 빼면 사용자 SVI에서 상대 코어와 이웃이 늘어나는 것을 비교한다.
- 핵심 개념: router-id, passive-interface, 이웃 위치
- 확인 명령: `show ip ospf neighbor`, `show ip protocols`
- 그림 후보: 화면 3-2 passive 전후 이웃 목록

### 3.4 EDGE에서 본 경로와 ECMP
EDGE 라우팅 표에 사용자 서브넷들이 O로 들어오는지 보고, `show ip route 10.80.20.0`에서 10.80.0.2(Gi0/0)와 10.80.0.6(Gi0/1) 두 다음 홉을 읽는다. VLAN 간 PC `ping`과 ADMIN → EDGE `ping`으로 마무리하고 PC `tracert`로 거치는 코어를 확인한다.
- 핵심 개념: ECMP, 다음 홉, 경로 확인
- 확인 명령: `show ip route`, `show ip route 10.80.20.0`, PC `tracert`
- 그림 후보: 화면 3-3 ECMP 두 줄

### 3.5 업링크 장애와 HSRP 추적
가지 실습에서 CORE1 Gi0/1을 내리고, 추적이 없을 때 VLAN 10의 Active가 CORE1에 남아 트래픽이 VLAN 900을 한 번 더 건너는 것을 PC `tracert`로 본다. `standby 10 track GigabitEthernet0/1 20`을 넣어 우선순위가 90으로 떨어지고 CORE2가 Active가 되는 것을 확인한다. Po1 멤버 하나를 내려도 Po1이 살아 있는 것도 함께 본다.
- 핵심 개념: 인터페이스 추적, 감소 값, 장애 시험
- 확인 명령: `show standby brief`, `show etherchannel summary`, `show interfaces status`
- 그림 후보: 도식 3-2 장애 전후 트래픽 경로, 표 3-3 장애 시험 기록표

## 실습
### 실습 3-1 캠퍼스 L3 구축 (약 70분) — 랩 `nd-03a-layer3`
- 상황: L2가 끝난 물류센터에 게이트웨이와 외부 경로를 만든다.
- 하는 일: CORE1·CORE2 콘솔에서 ip routing·SVI·라우티드 포트·VLAN 900 → HSRP 그룹 4개 → OSPF와 passive → EDGE 콘솔에서 Gi0/0·Gi0/1 주소와 OSPF.
- 확인: `show standby brief`, `show ip ospf neighbor`, EDGE `show ip route 10.80.20.0`, PC `ping`.
- 원상복구: 랩 다시 불러오기. 4장 랩은 이 단계의 정답 상태에서 시작한다.
- 엔진: 검증+(nd-03a-layer3).

### 실습 3-2 코어 업링크 장애 시험 (약 40분) — 검증+(nd-03b-failover)
- 상황: 개통 전 시험에서 "코어 업링크 하나가 끊겨도 단말이 외부 경로를 잃지 않고 우회가 최단이어야 한다"는 요구를 확인한다. 추적이 없으면 CORE1 Gi0/1을 내려도 PC-ST1의 tracert가 CORE1 → CORE2 → EDGE로 돈다.
- 하는 일: 시작 상태는 3계층 정답(`buildStage(L, 3)`) → CORE1 SVI 10·99, CORE2 SVI 20·100에 각자 Gi0/1 추적(감소 20) → CORE1 Gi0/1, CORE2 Gi0/1, CORE1 Fa0/23을 차례로 내려 시험 기록표에 결과를 적는다 → 시험이 끝나면 내린 포트를 모두 다시 올린다.
- 확인: `show standby brief`(장애 전후 우선순위 110 → 90, Active 이동), EDGE `show ip route 10.80.10.0`, PC-ST1 `tracert 10.80.0.5`, PC-SU2 `tracert 10.80.0.1`, CORE1 `show etherchannel summary`.
- 원상복구: 학습자가 시험 뒤 포트를 다시 올리는 것까지 채점한다. 4장으로 넘기지 않는다.
- 엔진: 검증+(nd-03b-failover). 장애 시험은 채점기 `failover` 검사가 망의 복사본에서 포트를 내려 본다(열린 문제 1 해결).

## 채점
- `nd-03a-layer3`(100점, 네 영역): L3(`config` ip routing 2건, `show` SVI·라우티드 포트·EDGE 주소·Vlan900 6건, Po1 허용 목록 900, `ping` 코어 간), HSRP(`show` standby brief Active·Standby·우선순위·preempt 9건, `ping` 가상 게이트웨이 2건, ACC1 → EDGE), OSPF(`ospfNeighbors` 3건, `route` O 2건, `show` ECMP 다음 홉 둘, passive 정규식 2건, router-id), 통신(`ping` 4건).
- `nd-03b-failover`(45점, 14항목, 다섯 영역, 시작 24.4%): 추적 설정(`config` standby track 4건), 평상시(`show` standby brief 두 코어 Active 우선순위 110), CORE1 업링크 장애(`failover` 3건: CORE2가 Vl10·Vl99 Active 우선순위 100이고 CORE1 Vl10은 90 Standby / PC-ST1 `tracert 10.80.0.5`가 10.80.10.3 경유 2홉 / EDGE의 10.80.10.0이 10.80.0.6으로만, ADMIN → EDGE), CORE2 업링크 장애(`failover` 2건: CORE1이 Vl20·Vl100 Active / PC-SU2 tracert 2홉), Po1 멤버 장애와 원상복구(`failover` Fa0/23을 내려도 Po1(SU)·Fa0/24(P)와 코어 간 ping, `show` EDGE OSPF 이웃이 두 Gi 포트에 다 있음, `iface` CORE1 Fa0/23 up).

## 영상
- 강의편(약 10분): 훅 — 코어 업링크를 뽑았는데 ping은 되는데 경로가 한 바퀴 도는 `tracert` 화면 → L3 인터페이스 세 종류 슬라이드 → STP 루트와 HSRP Active 정렬 도식 → passive 전후 이웃 비교 → EDGE ECMP 두 줄 → 추적으로 Active가 넘어가는 시뮬레이터 장면 → 교훈 "살아 있는 것과 최단인 것은 다르다" → 다음 편 떡밥(주소를 손으로 넣지 않는 망).
- 실습편(약 10분): 랩 불러오기(초기화) → SVI·VLAN 900, 허용 목록을 덮어써 Po1 이웃이 끊기는 실수 → 되감기, `add`로 고침 → HSRP와 `show standby brief` 읽기 → OSPF passive → EDGE ECMP → 채점 100% → 가지 실습 결과 장면(추적 후 CORE2 Active).

## 실제 장비와의 차이
- HSRP·OSPF 전환이 즉시 일어난다(`src/network.js:136-148`). hello·hold·dead 시간을 기다리지 않으므로 장애 시험표에는 "전환 시간" 칸을 두지 않는다.
- 추적 감소 값을 생략하면 10을 깎는다(`src/engine/l3.js:1090` `t.dec ?? 10`). 실제 IOS의 기본값과 같은지 원고 쓸 때 확인한다.
- EDGE의 ECMP는 `show ip route`에 두 줄로 나오지만 패킷 단위로 어떻게 나누는지는 시뮬레이터에서 관찰 대상이 아니다. 원고는 표에 두 경로가 있다는 것까지만 쓴다.

## 확인 문제 후보
- `show standby brief` 출력에서 STP 루트와 어긋난 그룹을 찾고 그 결과 프레임이 지나는 길을 설명한다.
- Po1 허용 목록에 900을 `add` 없이 넣었을 때 사라지는 것을 쓴다.
- passive를 빼면 CORE1의 OSPF 이웃이 몇 개가 되는지 예측한다.
- 우선순위 110, 추적 감소 20일 때 업링크가 끊긴 뒤 Active가 넘어가는 조건(preempt 포함)을 설명한다.

## 참고 자료
- [1] RFC 2281, Cisco Hot Standby Router Protocol (HSRP). https://www.rfc-editor.org/rfc/rfc2281
- [2] RFC 2328, OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
- [3] Cisco, First Hop Redundancy Protocols Configuration Guide — HSRP (원고 쓸 때 URL 확인)

## 열린 문제
1. (해결) 채점기의 `failover` 검사(망 복사본에 장애를 넣고 안쪽 검사를 돌림)로 `nd-03b-failover`가 시작 상태 그대로 전환을 시험한다. 학습자가 직접 내린 포트는 원상복구 항목(`up-gi`, `up-po`)으로 확인한다.
2. HSRP 상태를 묻는 전용 검사가 없어 `show standby brief` 정규식을 쓴다(nd-03a `stb()`). 출력 형식이 바뀌면 함께 고쳐야 한다.
3. `iface` 검사는 `up/up`과 `down/down`만 맞춘다(`src/grader/index.js:179-183`). `failover`로 장애를 시험하므로 `nd-03b-failover`는 관리자 down을 판정할 필요가 없고, 원상복구는 `iface` up으로 본다.
4. (해결) HSRP 추적이 `standby <그룹> track <인터페이스> decrement <감소값>`과 track 객체(`track <n> interface <인터페이스> line-protocol` + `standby <그룹> track <n> decrement <감소값>`)를 받는다. 랩은 옛 형식 `standby <그룹> track <인터페이스> <감소값>`을 쓰며, 이 형식도 실제 IOS가 받는다.

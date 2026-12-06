# 7장. EtherChannel

- 팩: NA 네트워크 기초와 스위칭 · 장 7 / 전체 10
- 선수: NA 1~6장
- 시나리오: 누리마켓 n1 진행. 분배 스위치 `HQ-D1`·`HQ-D2` 사이에 링크를 하나 더 깔고 두 링크를 LACP로 묶어 Port-channel 1 트렁크로 쓴다. STP가 묶음을 링크 하나로 보는 것을 확인한다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(na-07a-etherchannel), 엔진 있음(test/protocols.test.js "LACP EtherChannel bundles and carries a trunk; mismatch stays individual"), 빈 곳: 부하 분산; 검증+(na-07b-channel-mismatch) (test/labs-na.test.js)

## 장의 질문
두 스위치 사이에 링크를 여러 개 깔았는데 STP가 하나만 남기고 막는다면, 모두를 쓰려면 어떻게 묶고 묶음이 제대로 되었는지 어떻게 확인하는가?

## 학습 목표
1. 병렬 링크가 STP 때문에 하나만 쓰이는 이유를 6장의 포트 역할로 설명하고, 링크 묶음이 이를 어떻게 해결하는지 말한다.
2. LACP(active·passive)와 PAgP(desirable·auto)의 모드 조합마다 묶음이 생기는지 예측한다.
3. 멤버 포트에 `channel-group`을 설정하고, 트렁크 설정은 Port-channel 인터페이스에서 한다.
4. `show etherchannel summary`의 플래그(SU, P, I, s, D)를 읽어 묶음 상태와 실패 원인을 판단한다.
5. 묶음 뒤 STP가 Port-channel을 포트 하나로 보고 비용이 바뀌는 것을 확인하고 필요하면 비용을 다시 맞춘다.

## 새로 설명하는 개념
- 링크 묶음(EtherChannel): 물리 링크 여러 개를 논리 링크 하나(Port-channel)로 묶어 STP가 하나로 보게 하는 방법, 멤버 포트, 묶음 조건(양 끝 설정 일치)까지.
- LACP·PAgP: 표준(IEEE 802.1AX, 옛 802.3ad) LACP와 Cisco 전용 PAgP, 협상 모드(active·passive, desirable·auto)와 협상 없는 `on`, 모드 조합 표.
- 부하 분산: 흐름마다 출발지·목적지 MAC 또는 IP의 해시로 멤버 하나를 고르는 원리, 흐름 하나는 멤버 하나만 쓴다는 것, `port-channel load-balance`. 시뮬레이터에 없으므로 설명만 한다(열린 문제 1).

## 준비와 완료 기준
- 준비: 랩 `na-07a-etherchannel`, 랩 `na-07b-channel-mismatch`(6장 `na-06b-root-cost` 끝 상태 + Fa0/24 링크).
- 완료 기준: 묶음 양 끝이 `Po1(SU)`와 멤버 `(P)`로 보이고 Port-channel 위로 트렁크가 동작하며, 두 랩 채점 100%.

## 절 구성
### 7.1 병렬 링크와 STP
6장 끝 상태에서 분배 스위치 사이에 Fa0/24 링크를 하나 더 이으면 STP가 한 링크를 Altn BLK로 막는 것을 `show spanning-tree`로 보인다. 링크를 늘려도 대역폭이 늘지 않는 이유를 포트 역할로 설명하고, 두 링크를 STP가 하나로 보게 묶는다는 해법으로 EtherChannel을 정의한다. 묶은 논리 인터페이스 이름이 Port-channel이고 멤버 포트가 그 아래에 있다는 구조를 도식으로 보인다.
- 핵심 개념: 병렬 링크, EtherChannel, Port-channel, 멤버 포트
- 확인 명령: `show spanning-tree vlan 10`
- 그림 후보: 도식 7-1 묶기 전 STP가 막은 링크와 묶은 뒤 논리 링크 하나

### 7.2 LACP와 PAgP
묶음을 양 끝이 합의하게 하는 협상 프로토콜 두 가지를 비교한다. LACP는 active가 협상을 시작하고 passive는 응답만 하며, PAgP는 desirable이 시작하고 auto가 응답한다는 것을 조합 표로 정리한다. 양쪽 모두 passive이거나 auto면 묶음이 생기지 않는 것, `on`은 협상 없이 묶어 상대가 협상 모드면 실패한다는 것을 짚는다. 실무에서 표준인 LACP를 쓰는 이유를 적는다.
- 핵심 개념: LACP, PAgP, active, passive, desirable, auto, on
- 확인 명령: 없음(개념 절)
- 그림 후보: 표 7-1 모드 조합별 묶음 결과

### 7.3 묶고 그 위에 트렁크
멤버 포트를 `interface range`로 잡아 `channel-group 1 mode active`를 넣으면 Port-channel 1이 만들어지는 메시지를 확인한다. 트렁크·native·허용 VLAN은 멤버가 아니라 `interface port-channel 1`에서 설정한다는 원칙과 이유(멤버 설정이 서로 다르면 묶이지 않음)를 설명한다. `show interfaces trunk`에 멤버가 아니라 `Po1`이 trunking으로 나오는 것을 확인한다.
- 핵심 개념: channel-group, Port-channel 인터페이스, 멤버 설정 일치
- 확인 명령: `show etherchannel summary`, `show interfaces trunk`
- 그림 후보: 화면 7-1 Port-channel 생성 메시지, 화면 7-2 `Po1`이 보이는 `show interfaces trunk`

### 7.4 `show etherchannel summary` 읽기
플래그 범례(D down, P 묶임, I 개별, s 일시 중단, S 2계층, R 3계층, U 사용 중)를 출력 머리에서 읽고, 정상 줄 `Po1(SU) LACP Fa0/23(P) Fa0/24(P)`의 칸마다 뜻을 적는다. 모드 불일치 상태에서 한쪽은 `(s)`, 다른 쪽은 `(I)`로 보이는 출력을 보고 증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인 순서로 고치는 흐름을 보인다.
- 핵심 개념: 묶음 플래그, 개별 포트, 일시 중단
- 확인 명령: `show etherchannel summary`
- 그림 후보: 화면 7-3 정상 출력, 화면 7-4 불일치 출력, 표 7-2 플래그 뜻

### 7.5 묶음과 STP 비용, 부하 분산
묶은 뒤 `show spanning-tree`에 멤버 대신 `Po1` 한 줄이 나오고 비용이 Fa 하나(19)에서 묶음 값(12)으로 바뀌는 것을 확인한다. 6장에서 링크에 준 비용은 Port-channel에 다시 주어야 한다는 것을 실습에서 발견하게 한다. 흐름마다 해시로 멤버를 고르는 부하 분산 원리와 `port-channel load-balance` 옵션은 도식으로 설명하고, 시뮬레이터는 첫 멤버로만 보낸다는 것을 밝힌다.
- 핵심 개념: Port-channel 비용, 해시 기반 부하 분산
- 확인 명령: `show spanning-tree vlan 10`
- 그림 후보: 도식 7-2 흐름별 해시로 멤버를 고르는 그림, 화면 7-5 `Po1` 줄이 보이는 `show spanning-tree`

## 실습
### 실습 7-1 LACP·PAgP 이더채널 (약 40분) — 랩 `na-07a-etherchannel`
- 상황: 누리마켓 본사 분배 스위치 HUB와 1층(LIB-SW)·2층(GYM-SW) 스위치가 두 가닥씩 연결되어 있지만 STP가 한 가닥씩 막고 있다.
- 하는 일: HUB Fa0/21-22 active, LIB-SW Fa0/21-22 passive로 채널 그룹 1 → HUB Fa0/23-24 desirable, GYM-SW Fa0/23-24 auto로 채널 그룹 2 → 네 Port-channel 인터페이스를 트렁크로 고정하고 VLAN 10·20만 허용.
- 확인: HUB `show etherchannel summary`(Po1 LACP, Po2 PAgP, 멤버 P), `show interfaces trunk`, LIB-T ↔ GYM-T, LIB-S ↔ GYM-S ping과 LIB-T → GYM-S 차단.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(na-07a-etherchannel)

### 실습 7-2 분배 스위치 사이 묶음 고치기 (약 30분) — 랩 `na-07b-channel-mismatch`
- 상황: 협력업체가 `HQ-D1`·`HQ-D2` 사이에 Fa0/24 링크를 추가하고 묶음 설정을 넣었는데, `show etherchannel summary`가 이상하다는 티켓이 왔다.
- 토폴로지: 6장 `na-06b-root-cost` 끝 상태에 `HQ-D1` Fa0/24 ↔ `HQ-D2` Fa0/24 추가.
- 시작 상태: `HQ-D1` Fa0/23-24는 `channel-group 1 mode on`, `HQ-D2` Fa0/23-24는 `channel-group 1 mode passive`(Fa0/24는 Fa0/23과 같은 트렁크 설정). Port-channel 1은 첫 멤버의 트렁크 설정을 물려받았지만 `switchport nonegotiate`는 빠져 있다(열린 문제). 6장에서 Fa0/23에 준 STP 비용이 남아 있다.
- 하는 일: 증상(`HQ-D1` 멤버 `(s)`, `HQ-D2` 멤버 `(I)`) 확인 → 7.2절 조합 표로 가설 → `HQ-D1`을 `mode active`로 바꿈(`HQ-D2` 멤버 설정은 기준에 맞아 그대로) → Po1이 트렁크 기준(nonegotiate, native 999, 허용 10,20,30,40,99)을 따르는지 확인하고 빠진 nonegotiate 추가 → `HQ-D2`의 VLAN 10 루트 포트가 층 스위치 쪽으로 옮겨 간 것(Po1 비용 12 > 8)을 발견하고 양쪽 Port-channel 1에 비용 지정 → 재발 확인.
- 확인: 양쪽 `show etherchannel summary`, `show interfaces trunk`, `show interfaces port-channel 1 switchport`, `HQ-D2` `show spanning-tree vlan 10`, PC 사이 ping.
- 원상복구: 랩 다시 불러오기. 8장 새 랩 없음, 10장 종합 평가가 이 끝 상태를 요구사항으로 다시 만든다.
- 엔진: 검증+(na-07b-channel-mismatch; test/labs-na.test.js에서 다른 정답(멤버별 모드 변경, VLAN별 Po1 비용 3) 100%, `HQ-D1` passive·Po1 비용 없음·한쪽만 비용·`HQ-D2` Po1 협상 유지가 각각 실패). `failover` 검사로 멤버 Fa0/23이 끊겨도 Po1이 루트 포트로 남는지 본다. passive끼리는 묶이지 않고 두 포트가 따로(I) 전달하므로 층 스위치 쪽 막힘은 유지된다.

## 채점
- na-07a-etherchannel: `show`(HUB `show etherchannel summary`의 Po1(SU) LACP·Po2(SU) PAgP와 멤버 (P), LIB-SW·GYM-SW 같은 줄, HUB `show interfaces trunk` Po2 허용 10,20), `config`(LIB-SW `channel-group 1 mode passive`, GYM-SW `channel-group 2 mode auto`), `trunk`(HUB Fa0/21, GYM-SW Fa0/23 — 멤버로 묻으면 Port-channel 상태를 본다), `ping`(같은 VLAN 2쌍, 다른 VLAN expect:false).
- na-07b-channel-mismatch: `show`(양쪽 `show etherchannel summary`의 `Po1(SU) LACP Fa0/23(P) Fa0/24(P)`, `show interfaces trunk`의 `Po1 on 802.1q trunking 999`와 허용 목록, `HQ-D2` VLAN 10·`HQ-D1` VLAN 30의 `Po1 Root FWD`, `HQ-A1` VLAN 10 Gi0/2 Altn BLK), `config`(양쪽 Port-channel1 `switchport nonegotiate`), `ping`(층 사이, `HQ-D2` 관리 주소), `failover`(`HQ-D1` Fa0/23 shutdown 뒤에도 Po1 Root FWD와 ping).

## 영상
- 강의편(약 10분): 훅 — "케이블을 두 배로 깔았는데 속도는 그대로입니다"(15초) → STP가 병렬 링크 하나를 막은 화면 → 묶음 도식 → LACP·PAgP 조합 표 → 정상·불일치 `show etherchannel summary` 나란히 → 해시 부하 분산 도식 → 정리와 다음 편(선 없는 접속) 예고
- 실습편(약 10분): 랩 `na-07b-channel-mismatch` 초기화 → `(s)`와 `(I)` 증상 → 처음엔 트렁크 설정을 의심해 `show interfaces trunk`를 봄(엉뚱한 곳) → 조합 표로 모드 불일치 확정 → active로 고쳐 `Po1(SU)` → STP 루트 포트가 엉뚱한 곳으로 간 것을 발견 → Po1 비용 지정 → 채점 100% → `na-07a`의 PAgP 묶음 결과만 보임

## 실제 장비와의 차이
- 부하 분산이 없다. Port-channel로 나가는 프레임은 늘 첫 번째 묶인 멤버로 간다(src/engine/l2.js 464행). `port-channel load-balance` 명령과 `show etherchannel load-balance`가 없다.
- `show etherchannel`은 인자와 관계없이 summary 형식만 낸다(src/ios/cli.js 155행). `show etherchannel port-channel`·`detail`이 없다.
- `channel-protocol`은 받아들이기만 한다(src/ios/config.js 455행).
- 묶음 조건으로 모드 짝과 상대 장비·그룹만 본다(src/engine/l2.js 106~143행). 실제 장비가 검사하는 멤버 사이 속도·이중·VLAN·트렁크 설정 일치는 검사하지 않는다.
- `on`과 협상 모드가 만나면 `on` 쪽 멤버를 `s`(down)로 둔다(src/engine/l2.js 128행). 실제 장비에서는 `on` 쪽이 묶인 것으로 보이고 상대는 개별 포트로 남거나 EtherChannel guard가 err-disable하는 경우가 있다(원고 쓸 때 확인).

## 확인 문제 후보
- 한쪽 active, 다른 쪽 passive면 묶이는가? 양쪽 auto면? 한쪽 on, 다른 쪽 desirable이면?
- `show etherchannel summary`에서 `Po1(SD) LACP Fa0/23(I) Fa0/24(I)`가 보인다. 원인 후보와 확인할 명령은?
- 트렁크 허용 VLAN을 멤버 포트 하나에만 바꾸면 어떤 문제가 생길 수 있는가?
- 2개 멤버 Fa 묶음의 STP 비용이 12인데 층 스위치를 거치는 경로 비용이 8이다. 분배 스위치 사이 묶음이 루트 포트가 되게 하려면?
- PC 한 대가 서버 한 대로 큰 파일을 보낼 때 2개 멤버 묶음에서도 속도가 링크 하나와 같은 이유는?

## 참고 자료
- [1] IEEE 802.1AX Link Aggregation 표준 (원고 쓸 때 URL 확인)
- [2] IEEE 802.1 Working Group. https://1.ieee802.org/
- [3] Cisco, Catalyst 2960-X "Layer 2 Configuration Guide"의 EtherChannel 장 (원고 쓸 때 URL 확인)
- [4] Cisco, "Understanding EtherChannel Load Balancing and Redundancy on Catalyst Switches" 기술 문서 (원고 쓸 때 URL 확인)

## 열린 문제
1. 엔진 빈 곳: 부하 분산(해시로 멤버 선택, `port-channel load-balance`, 멤버별 통계)이 없다. 개념 색인상 이 장의 개념이므로 최소한 시뮬레이션 모드에서 흐름마다 다른 멤버를 지나는 것이 보이면 좋다(content-pack-estimate.md 4절 표에 없음, 추가 제안).
2. L3 EtherChannel(`interface port-channel` + `no switchport` + 주소)은 엔진 코드에 분기가 있지만(src/engine/l2.js 158행, src/ios/show.js 209~210행 `R` 플래그) 랩·시험에서 쓴 적이 없다. ND·NC에서 쓰기 전에 시험을 추가한다.
3. 실습 7-2는 장애 실습 형식(증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인)이다. NG 드릴 D-04(EtherChannel 모드 불일치)와 겹치므로 NG에서는 다른 토폴로지·다른 불일치(LACP·PAgP 혼용)로 만든다.

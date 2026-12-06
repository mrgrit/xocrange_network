# 2장. 2계층 장애 진단

- 팩: NG 장애 처리 드릴 · 장 2 / 방법론 3
- 선수: NG 1, NA 2~6(VLAN·트렁크·STP·EtherChannel)
- 시나리오: xShop n2 → 본사 스위치망 장애를 포트 → VLAN → 트렁크 → 묶음 → STP 순서의 점검표로 처리한다
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(ccna-09-l2-troubleshoot) / 검증(ccna-30-ts-stp-etherchannel) / 엔진 있음(드릴 D-01~D-05 시뮬레이터 실행, 커밋 54ab2e9)

## 장의 질문
같은 VLAN끼리도 통신이 안 될 때 어느 포트부터 보는가?

## 학습 목표
1. 단말 포트에서 시작해 포트 상태 → access VLAN → VLAN 데이터베이스 → 트렁크 → EtherChannel → STP 순서로 점검할 수 있다.
2. `show interfaces trunk`의 네 구역(모드·native, 허용, 활성, 전달)을 읽고 VLAN이 어느 구역에서 빠졌는지 판단할 수 있다.
3. DTP 모드 조합과 LACP·PAgP 모드 조합에서 트렁크·묶음이 되는 경우와 안 되는 경우를 표로 판정할 수 있다.
4. `show spanning-tree vlan`으로 루트와 차단 포트를 읽고 설계와 다른 루트를 찾을 수 있다.
5. 겹친 고장을 하나씩 분리해 고치고 보고서에 따로 적을 수 있다.

## 새로 설명하는 개념
- 2계층 점검표: 여섯 단계와 단계마다의 확인 명령·정상 출력.
- 트렁크 출력 읽기: 허용(allowed) ≠ 활성(active in management domain) ≠ 전달(forwarding)의 차이.
- 모드 조합표: DTP(access/trunk/dynamic auto/desirable), LACP(active/passive), PAgP(desirable/auto).
- MAC 주소 표로 위치 찾기: 단말 MAC이 어느 스위치 어느 포트에서 배워졌는지 따라가기.

## 준비와 완료 기준
- 준비: `ccna-09-l2-troubleshoot`(고장 여러 개), `ccna-30-ts-stp-etherchannel`(고장 여러 개). 1장 보고서 양식.
- 완료 기준: 두 랩 채점 100%, 랩마다 찾은 고장 수만큼 보고서 줄이 있다.

## 절 구성
### 2.1 2계층 점검표
점검 여섯 단계를 표로 세우고 단계마다 확인 명령과 정상 출력의 한 줄을 적는다. 단말 포트부터 위로 올라가는 이유(같은 VLAN끼리 안 되면 3계층은 볼 필요가 없다)를 설명한다.
- 핵심 개념: 2계층 점검 순서
- 확인 명령: `show interfaces status`, `show vlan brief`, `show interfaces <포트> switchport`, `show interfaces trunk`, `show etherchannel summary`, `show spanning-tree vlan <n>`
- 그림 후보: 표 2-1 2계층 점검표

### 2.2 포트와 VLAN
`show interfaces status`에서 disabled·err-disabled·notconnect를 구분하고, `show vlan brief`에서 포트가 어느 VLAN에 있는지와 VLAN 자체가 있는지를 본다. VLAN 데이터베이스에서 VLAN이 빠지면 포트가 비활성이 되는 것을 보인다. `show mac address-table`로 단말 위치를 확인한다.
- 핵심 개념: 포트 상태, access VLAN, VLAN 데이터베이스
- 확인 명령: `show interfaces status`, `show vlan brief`, `show mac address-table`
- 그림 후보: 화면 2-1 `show vlan brief`에서 빠진 VLAN

### 2.3 트렁크와 native VLAN
`show interfaces trunk`의 네 구역을 차례로 읽는다. 허용 목록에서 빠진 VLAN, 양쪽 dynamic auto로 트렁크가 안 된 링크, 양쪽 native VLAN이 다른 링크를 각각 찾는다. native 불일치는 `show logging`의 `%CDP-4-NATIVE_VLAN_MISMATCH`로도 보인다.
- 핵심 개념: 트렁크 네 구역, DTP 조합, native VLAN 불일치
- 확인 명령: `show interfaces trunk`, `show interfaces switchport`, `show logging`, `show cdp neighbors detail`
- 그림 후보: 화면 2-2 `show interfaces trunk` 네 구역 표시, 표 2-2 DTP 모드 조합

### 2.4 EtherChannel과 STP
`show etherchannel summary`의 플래그(SU, SD, P, I, s)를 읽고 LACP·PAgP가 섞인 묶음과 양쪽 passive 묶음을 찾는다. `show spanning-tree vlan`의 Root ID와 Bridge ID를 비교해 접근 스위치가 루트가 된 상황을 찾고, 차단 포트 위치가 설계와 달라진 결과를 본다.
- 핵심 개념: 묶음 플래그, 모드 조합, 루트 선출과 차단 포트
- 확인 명령: `show etherchannel summary`, `show spanning-tree vlan <n>`, `show running-config interface <포트>`
- 그림 후보: 표 2-3 LACP·PAgP 모드 조합, 도식 2-1 잘못된 루트와 차단 포트

## 실습
### 실습 2-1 주말 작업 뒤 스위치망 (약 50분) — 랩 `ccna-09-l2-troubleshoot`
- 상황: 티켓 INC-0201(신고: 여러 부서). "주말 외주 작업 뒤 월요일 아침부터 층마다 장애 신고가 들어온다. 게이트웨이 라우터는 정상이니 스위치만 고쳐라."
- 하는 일: 신고를 증상 표로 정리 → 단말 포트부터 점검표 → access VLAN·VLAN 데이터베이스·트렁크 모드·native·shutdown 포트를 하나씩 찾아 고침 → 고칠 때마다 해당 증상 재확인 → 보고서.
- 확인: 네 PC의 게이트웨이 `ping`, 각 스위치 `show interfaces trunk`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ccna-09-l2-troubleshoot)

### 실습 2-2 분배층 묶음과 루트 (약 50분) — 랩 `ccna-30-ts-stp-etherchannel`
- 상황: 티켓 INC-0202(신고: 네트워크 감시). "분배 스위치 사이 묶음 링크 하나가 한 가닥처럼 동작하고, 일부 VLAN이 엉뚱한 경로로 돈다. 한 접근 스위치는 업링크가 하나만 쓰인다."
- 하는 일: `show etherchannel summary`로 묶음 확인 → 모드 조합 고침 → DTP 양쪽 auto 고침 → 루트 확인과 우선순위 정리 → 허용 VLAN 누락 고침 → 보고서.
- 확인: `show etherchannel summary`, `show spanning-tree vlan 10`, `show interfaces trunk`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(ccna-30-ts-stp-etherchannel)

## 채점
- ccna-09-l2-troubleshoot: 바탕 검사 13개(`vlan`, `trunk`, `iface`, `ping` 등, 랩 파일 그대로).
- ccna-30-ts-stp-etherchannel: 바탕 검사 15개(`stpRoot`, `show` etherchannel summary, `trunk`, `ping` 등, 랩 파일 그대로).

## 영상
- 강의편(약 10분): 훅 "같은 VLAN인데 안 된다" → 점검표 슬라이드 → `show interfaces trunk` 네 구역 실제 화면 → DTP·LACP 조합표 → 잘못된 루트 도식 → 드릴 D-01~D-05 예고.
- 실습편(약 10분): 실습 2-1 녹화. 초기화 → 신고 정리 → 점검표 따라 고장 하나씩(빠진 VLAN, native 불일치 로그, auto-auto 트렁크) → 매번 재확인 → 채점 100% → 보고서 표. 실습 2-2는 `show etherchannel summary` 전후만 보인다.

## 실제 장비와의 차이
- STP 루트 변화와 토폴로지 변경은 로그를 남기지 않는다(`src/network.js` 220~268행). 실제 장비의 TCN 관련 확인(`show spanning-tree detail`의 변경 횟수)은 설명만 한다.
- 인터페이스 오류 카운터가 고정이라(`src/ios/show.js` 77~79행) 케이블·이중 모드 불일치 진단은 다루지 않는다.
- 상태 변화가 즉시 반영된다. 실제 장비는 STP 수렴, LACP 협상에 수 초가 걸린다.

## 확인 문제 후보
- 증상 하나와 점검표를 주고 첫 확인 명령 고르기(목표 1).
- `show interfaces trunk` 출력을 주고 VLAN 20이 빠진 구역과 이유 쓰기(목표 2).
- 양쪽 모드 여섯 쌍을 주고 트렁크·묶음 성립 여부 판정(목표 3).
- `show spanning-tree vlan` 두 장비 출력을 주고 루트와 차단 포트 찾기(목표 4).
- 고장 두 개가 겹친 증상을 주고 보고서 두 줄로 나눠 쓰기(목표 5).

## 참고 자료
- [1] IEEE 802.1Q, Bridges and Bridged Networks (원고 쓸 때 URL 확인)
- [2] IEEE 802.1AX, Link Aggregation (원고 쓸 때 URL 확인)
- [3] Cisco, Troubleshooting LAN Switching Environments (원고 쓸 때 URL 확인)

## 열린 문제
- 보유 랩 두 개는 고장이 4~5개씩 겹쳐 있어 학습자가 점검표를 끝까지 쓰게 된다. 단일 고장 드릴(D-01~D-05)을 먼저 풀게 할지 뒤에 풀게 할지는 수업 순서로 정한다. 지금 색인은 장 뒤에 드릴을 둔다.
- ccna-09·ccna-30의 고장 목록은 랩 파일 주석에서 읽었다(`labs/src/ccna-30-ts-stp-etherchannel.mjs` 96~130행). 원고에서 고장 수를 지문에 밝힐지 정해야 한다.

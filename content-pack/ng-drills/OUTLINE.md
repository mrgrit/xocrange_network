# NG 장애 처리 드릴 — 팩 구성안 (초안)

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 엔진 근거의 기준 커밋 `54ab2e9`.
- 선수 팩: NB 라우팅과 IP 서비스(NA 포함), NF 네트워크 일상 운영. D-19·D-20은 포트 보안·DHCP 스누핑을 쓰므로 NH 2·3 내용이 필요하다(8절 결정 1).
- 시나리오: 누리마켓 n2·n3에 장애가 하나씩 들어온다. 학습자는 운영 티켓을 받아 증상 → 가설 → 확인 명령 → 원인 → 조치 → 재발 확인 순서로 처리하고 장애 보고서를 쓴다. 팩이 끝나면 L2·L3·서비스·보안 장애 20종을 같은 절차로 처리할 수 있다.
- 규모: 방법론 3장 + 드릴 20개. 실습 목표 26개 = 보유 장애 처리 랩 6개(ng-02a, ng-03a, ng-02b, ng-03c, ng-03b, ng-03d) + 드릴 20개.
- 드릴 방식: 드릴마다 이미 검증된 바탕 랩(정답 상태)에 고장 하나를 주입한다. 바탕 랩 채점 항목 중 일부가 빨갛게 바뀌고, 조치 뒤 다시 100%가 되는 것으로 채점한다. 20개 모두 커밋 54ab2e9에서 "정답 적용 → 주입 → 채점 → 진단 명령 → 조치 → 재채점 → 저장·불러오기 후 재채점"을 시뮬레이터로 실행해 확인했고, 2026-12-06 바탕 랩을 누리마켓 주소로 바꾼 뒤 같은 순서로 다시 확인했다(시험 스크립트는 저자 작업 폴더에 있고 저장소에 넣지 않았다). 2026-12-06 드릴 20개를 랩 파일로 냈다: `labs/src/ng-d01-access-vlan.mjs` … `ng-d20-dhcp-snooping-trust.mjs`(id = `ng-` + 소문자 드릴 파일 이름, 트랙 NG 장애 처리). 랩은 `tools/lab-kit.mjs`의 `drill()`로 만들고(시작 = 바탕 랩 정답 + 주입 단계, 정답 = 조치), `test/labs.test.js`와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지)로 검증한다.

## 1. 방법론 장

| 장 | 실습(랩) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 장애 처리 방법론 | 드릴 D-06을 예제로 사용 | 티켓 읽기, 증상 정리, 위에서 아래·아래에서 위·나누어 찾기, 장애 보고서 쓰기 | 검증+(ng-d06-default-gateway) / 설명만(방법론) |
| 2 2계층 장애 진단 | `ng-02a-l2-troubleshoot`, `ng-02b-ts-stp-etherchannel` | VLAN·트렁크·native·EtherChannel·STP 장애를 표와 `show`로 좁히기 | 검증(ng-02a), 검증(ng-02b) |
| 3 3계층·서비스 장애 진단 | `ng-03a-routing-troubleshoot`, `ng-03c-ts-dhcp-nat`, `ng-03b-ts-ospf-adjacency`, `ng-03d-ts-acl-order` | 라우팅 표·OSPF 이웃·DHCP·NAT·ACL 장애를 경로를 따라 좁히기 | 검증(ng-03a, ng-03c, ng-03b, ng-03d) |

## 2. 드릴 표

"실패 검사"는 바탕 랩 채점 항목 id이고, 2026-12-06 누리마켓 주소 랩에서 주입 뒤 실제로 실패한 것을 적었다. "추가"가 붙은 것은 드릴에서 더하는 검사다. 바탕 랩의 VLAN·HSRP 그룹 번호가 바뀐 D-05(60·70 → 200·201), D-11(그룹 60 → 10)은 주입 명령도 새 번호로 바꿨다. 고장 종류는 그대로다. 랩 파일은 저장·불러오기 뒤 상태로 열리므로 실행 상태(HSRP 역할, err-disabled, 스누핑 바인딩, ACL 시퀀스 번호)가 주입 직후와 다른 드릴은 "랩 파일" 표시로 따로 적었다. 엔진 열은 모두 검증+(랩 id)다.

| 드릴 | 바탕 랩 | 주입(장비: 설정) | 주입 뒤 실패 검사 | 난이도 | 계층 |
|---|---|---|---|---|---|
| D-01 | na-04a | AS2: Fa0/12 `switchport access vlan 20`(설계 30) | vlan-as2, ping-account | 하 | L2 |
| D-02 | na-05a | SW-A: Gi0/2 `switchport trunk allowed vlan 20,30,99` | p-guest, p-guest-lab | 하 | L2 |
| D-03 | na-05a | SW-B: Gi0/2 `no switchport trunk native vlan 99` | p-mgmt, 추가 native-b(추가 native-a2는 통과) | 중 | L2 |
| D-04 | na-07a | HUB: Fa0/21-22 `channel-group 1 mode passive` | po1-hub, po1-lib, trunk-po1, p-t, p-s | 중 | L2 |
| D-05 | na-06a | LINE-1: `spanning-tree vlan 200,201 priority 4096` | root200, root201, blk200, blk201, core-link | 중 | L2 |
| D-06 | na-05b | PC-SALES: 기본 게이트웨이 10.20.10.254 | p-inter, p-out, 추가 gw-sales | 하 | L3 단말 |
| D-07 | nb-06b | CORE: 10.20.30.0/24 다음 홉 10.255.0.2 → 10.255.0.6 | hr-staff, 추가 route-hr | 하 | L3 |
| D-08 | nb-03a | SOUTH: 백본 `network 10.255.0.0 0.0.0.15`를 area 1로 | nbr-north, nbr-edge, bdr, cost, default, ping-n-s, ping-s-inet | 하 | L3 |
| D-09 | nb-03a | EDGE: Gi0/0 `ip ospf hello-interval 5` | nbr-north, nbr-edge, dr, bdr, edge-drother, default, ping-s-inet | 중 | L3 |
| D-10 | nb-03a | NORTH: `passive-interface default` | nbr-north, nbr-edge, dr, bdr, edge-drother, cost, ping-n-s | 중 | L3 |
| D-11 | nb-07a | GW-A: `no standby 10 preempt` 뒤 Gi0/1 shutdown·no shutdown | a-active, b-standby. 랩 파일: a-active, 추가 a-reclaim(failover, 지문 과제 1에서 재현) | 상 | L3 이중화 |
| D-12 | nb-04a | GW: Gi0/1 `no ip helper-address 10.20.100.5` 뒤 PC-B1·B2 재요청 | helper, b1, b2, b1-range, dns | 중 | 서비스 |
| D-13 | nb-04a 변형 | GW: 제외 범위 10.20.10.1~20 삭제·바인딩 초기화, 고정 주소 프린터 PRN-A(10.20.10.2) 추가 | excl, binding, 추가 prn-web | 중 | 서비스 |
| D-14 | nb-05a | BORDER: inside·outside 뒤바꿈 + `clear ip nat translation *` | inside, outside, ping-pc1, ping-pc2, pat-xlate, inbound | 중 | 서비스 |
| D-15 | nb-04a | GW: 풀 FLOOR1 `dns-server 10.20.100.6`(설계 10.20.100.5) | a1-dns, 추가 a1-name | 하 | 서비스 |
| D-16 | nb-08a | BR: Tunnel0 `tunnel destination 203.0.113.20`(설계 203.0.113.2) | tunnel-ping, pc-pc, pc-pc2 | 중 | L3 터널 |
| D-17 | nb-06b | CORE: SRV-POLICY `5 deny ip any 10.20.100.0 0.0.0.255` | dns-ok, 추가 staff-web, 추가 guest-web(랩 파일에서 주입 줄은 시퀀스 10, 조치 `no 10`) | 중 | 보안 |
| D-18 | nb-06b | SRVGW: Gi0/1 `ip access-group 15` out → in | std-applied, hr-guest, 추가 no-in | 중 | 보안 |
| D-19 | nh-02a | OFFICE-SW: Fa0/2 sticky 지우고 다른 MAC(0019.e8a7.3c42)을 sticky로 등록 뒤 PC-ACC2 → NAS(10.20.30.10) 통신 | 추가 p-acc2, 추가 st-acc2, 추가 old-acc2 | 중 | 보안 |
| D-20 | nh-03a | CLASS-SW: Gi0/1 `no ip dhcp snooping trust` 뒤 PC 재요청 | trust, ip-pc01~03, p-pc01, p-pc03. 랩 파일: + binding | 상 | 보안 |

난이도 분포: 하 6, 중 12, 상 2. 계층 분포: L2 5, L3 6, 서비스 4, 보안 4, 단말 1.

## 3. 종합 평가 (제안)

PLAN.md에는 NG 종합 평가가 없다. 드릴 세 개를 무작위로 골라 60분 안에 처리하고 장애 보고서 세 장을 내는 방식을 제안한다. 지금은 드릴 랩을 미리 만들어 두고 고르는 방식만 가능하고, 고장을 섞어 새 문제를 만드는 것은 드릴 자동 생성기(7절 우선 1)가 있어야 한다.

| 영역 | 채점 | 검사 종류 |
|---|---|---|
| 복구 | 드릴 세 개의 바탕 랩 검사 100% | 바탕 랩 검사 그대로 |
| 재발 방지 | 저장 | `saved` |
| 보고서 | 증상·원인·조치·확인 명령 네 칸 | 사람 채점(채점 기준표 제공) |

## 4. 영상

방법론 6 + 드릴 묶음 17 + 소개 1 = 24편(PLAN.md 표와 같다). 방법론은 장마다 강의편·실습편 한 편씩이다. 드릴 20개를 17편으로 묶는 기준은 "같은 바탕 랩에서 확인 명령이 이어지는 두 드릴만 한 편으로 묶는다"이다.

| 영상 | 드릴 | 영상 | 드릴 |
|---|---|---|---|
| V-01 | D-01 | V-10 | D-11 |
| V-02 | D-02 | V-11 | D-12 + D-13 (같은 nb-04a, DHCP 두 장애) |
| V-03 | D-03 | V-12 | D-14 |
| V-04 | D-04 | V-13 | D-15 |
| V-05 | D-05 | V-14 | D-16 |
| V-06 | D-06 | V-15 | D-17 + D-18 (같은 nb-06b, ACL 순서·방향) |
| V-07 | D-07 | V-16 | D-19 |
| V-08 | D-08 + D-09 (같은 nb-03a, 이웃이 안 되는 두 원인) | V-17 | D-20 |
| V-09 | D-10 | | |

D-10은 같은 nb-03a이지만 "이웃은 안 되는데 오류 로그도 없다"는 다른 진단 경로라 따로 둔다. 드릴 영상은 한 편 5~8분, 묶은 편은 10~12분이다.

## 5. 교재

3권 「네트워크 운영·장애·보안」의 2부. 방법론 3장은 본문, 드릴 20개는 장애 사례집 형식(드릴마다 2~4쪽)으로 싣는다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

- `debug`는 OSPF(adj·hello·events)만 내용을 낸다. 나머지는 "debugging is on" 한 줄이다(`src/ios/cli.js` 93~126행). 드릴의 진단 경로는 `show`와 로그 위주로 쓴다.
- 로그가 만들어지는 사건이 일부다. HSRP 상태 변화와 STP 루트 변화는 로그가 없다(`src/network.js` 220~268행). D-05·D-11은 로그 없이 `show`로만 진단한다.
- 인터페이스 카운터는 고정 값이다(`src/ios/show.js` 77~79행). 오류 카운터·입출력 증가로 좁히는 방법은 설명만 한다.
- DHCP 서버가 주소를 주기 전에 충돌을 확인하지 않는다(`src/engine/forward.js` 419~435행, `show ip dhcp conflict` 없음). D-13은 실제 장비와 증상이 다르다.
- err-disabled 상태, HSRP 역할, DHCP 스누핑 바인딩은 저장·불러오기 때 남지 않는다. 설정은 남으므로 장애가 다시 나타나는 방식이 실제 장비의 재시작 뒤와 다를 수 있다(D-11·D-19·D-20 「열린 문제」).
- `clear access-list counters`가 없다(`src/ios/cli.js` 72~79행 clear 목록). D-17에서 일치 횟수를 0으로 돌려 놓고 보는 단계를 쓸 수 없다.

## 7. 엔진에 더 있어야 하는 것 (우선순위)

| 우선 | 항목 | 근거 | 쓰는 곳 |
|---|---|---|---|
| 1 | 드릴 자동 생성기(고장을 섞어 새 문제 만들기) | (일부 해결, 2026-12-06) 랩 파일 주입은 `tools/lab-kit.mjs` `drill()`로 해결해 드릴 20개를 랩 파일로 냈다. 고장 조합 생성은 없다. docs/content-pack-estimate.md 4절 우선 3 | 종합 평가 |
| — | (해결, 2026-12-06) 바탕 랩 검사 정규식 고정 | `labs/src/nb-04a-dhcp.mjs` a1-dns에 `(?![0-9])`를 붙여 10.20.100.50이 통과하지 않게 했다 | D-15 |
| 2 | DHCP 주소 충돌 확인과 `show ip dhcp conflict` | `src/engine/forward.js` 419~435행 allocRouter에 확인 없음 | D-13 |
| 3 | HSRP 상태 변화·STP 루트 변화 로그 | `src/network.js` 220~268행에 없음 | D-05, D-11 |
| 3 | 실행 상태 저장(err-disabled, HSRP 역할, 스누핑 바인딩) | 저장·불러오기 후 상태가 초기화됨(커밋 54ab2e9 시뮬레이터 실행). 랩 파일에서는 D-11 지문 재현 단계 + failover 검사, D-19 첫 프레임에서 위반 재발, D-20 binding 실패 포함으로 처리 | D-11, D-19, D-20 |
| 3 | `clear access-list counters` | `src/ios/cli.js` 72~79행에 없음 | D-17, D-18 |
| 3 | 닿을 수 없는 다음 홉의 정적 경로 처리 대조 | nb-01b에서 다음 홉을 연결되지 않은 주소로 바꾸자 부동 기본 경로로 재귀 해석해 [1/0]으로 설치함(커밋 54ab2e9 시뮬레이터 실행). 실제 IOS 동작과 대조 필요 | D-07(바탕 랩을 nb-06b로 바꿔 피함) |
| 3 | OSPF 밖의 `debug`(ip packet, ip dhcp server, standby) | `src/ios/cli.js` 93~126행 | 방법론 1, D-11, D-12 |

## 8. 소유자가 정할 것

1. D-19(포트 보안)·D-20(DHCP 스누핑)의 선수 문제. 두 기술은 NH 2·3에서 배우는데 NG의 선수는 NB·NF이고 NH는 NG 뒤다. NG를 NH 뒤로 옮길지, 두 드릴을 NH 장 끝 연습으로 옮길지, 바탕 랩(nh-02a, nh-03a)을 NB 수준으로 보고 둘지.
2. ~~드릴을 시나리오 주소(누리마켓 n2)로 다시 쓸지(PLAN.md 6절 2번).~~ 결정(2026-12-06): 누리마켓 주소로 다시 씀. 바탕 랩이 누리마켓 주소 계획으로 바뀌어 드릴 20개의 주소·VLAN·암호·주입·기대 출력을 새 랩에 맞춰 고치고 시뮬레이터로 다시 확인했다.
3. ~~드릴 자동 생성기가 들어오기 전 드릴 20개를 손으로 쓴 랩 파일 20개로 먼저 낼지.~~ 결정(2026-12-06): `drill()` 도우미로 랩 파일 20개를 냈다(ng-d01 … ng-d20).
4. 종합 평가를 둘지, 둔다면 보고서 채점을 사람이 할지.
5. D-13의 "주소 충돌" 증상이 실제 장비와 다른 상태로 낼지, 충돌 확인 기능이 들어온 뒤 낼지.

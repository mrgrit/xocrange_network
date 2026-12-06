# NB 라우팅과 IP 서비스 — 팩 구성안

## 1. 머리

- 상태: **초안, 소유자 검토 전.** 2026-12-06 작성. 엔진 근거의 기준 커밋은 `54ab2e9`(2026-12-06)이다.
- 선수 팩: NA 네트워크 기초와 스위칭(TCP/IP 기초 + NA 1~10장).
- 시나리오: 누리마켓 n1(본사 2개 층, 부서 VLAN, 분배 L3 스위치 2대) → n2(본사 경계 라우터 `HQ-R1`, ISP 연결과 NAT, 부산 물류센터 `BS-R1`의 PPP·GRE, OSPF, DHCP, ACL, HSRP, IP 전화).
- 장 10개, 실습 24개(보유 11 / 새로 쓴 랩 13, 모두 검증+), 종합 평가 2개(`nb-10b-routing-security-assessment`, `nb-10c-n2-assessment`).
- 장 시놉시스: [chapters/README.md](chapters/README.md)

## 2. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 라우팅 표와 정적 경로 | 1-1 `nb-01a-route-lookup` · 1-2 `nb-01b-static-routing` · 1-3 `nb-01c-hq-edge` | 라우팅 표를 읽고 최장 일치로 다음 홉을 예측한다. 요약·기본·플로팅 정적 경로를 넣는다. n1에 `HQ-R1`을 붙이고 정적 경로로 잇는다 | 검증(nb-01b), 검증+(nb-01a, nb-01c) |
| 2 거리 벡터와 RIPv2 | 2-1 `nb-02a-ripv2` · 2-2 `nb-02b-rip-hopcount` | RIPv2를 켜고 자동 요약을 끈다. 홉 수만 보는 경로 선택의 약점을 표에서 확인한다 | 검증+(nb-02a, nb-02b) |
| 3 링크 상태와 단일 영역 OSPF | 3-1 `nb-03a-ospf-single-area` · 3-2 `nb-03b-ospf-cost-p2p` · 3-3 `nb-03c-ospf-migration` | 이웃·DR/BDR·비용을 읽고 조정한다. 1장의 정적 경로를 OSPF로 바꾼다 | 검증(nb-03a), 검증+(nb-03b, nb-03c) |
| 4 DHCP와 릴레이 | 4-1 `nb-04a-dhcp` · 4-2 `nb-04b-dhcp-relay` | 라우터 풀·서버 풀·릴레이를 만든다. 부서 VLAN을 `HQ-R1`의 중앙 풀로 옮긴다 | 검증(nb-04a), 검증+(nb-04b) |
| 5 NAT와 PAT | 5-1 `nb-05a-nat` · 5-2 `nb-05b-pat-portforward` | 정적 NAT·PAT를 건다. 동적 NAT 풀이 바닥나는 것을 본 뒤 PAT로 바꾸고 포트 포워딩을 건다 | 검증(nb-05a), 검증+(nb-05b) |
| 6 ACL | 6-1 `nb-06a-acl-wildcard-seq` · 6-2 `nb-06b-acl` · 6-3 `nb-06c-guest-acl` | 와일드카드와 순서 번호를 다룬다. 표준·확장·이름 ACL과 VTY 제한을 건다. 손님 VLAN을 격리한다 | 검증(nb-06b), 검증+(nb-06a, nb-06c) |
| 7 HSRP | 7-1 `nb-07a-hsrp` · 7-2 `nb-07b-hsrp-svi` | 가상 게이트웨이를 만들고 추적으로 넘김을 시험한다. 분배 스위치 SVI를 VLAN별 Active로 나눈다 | 검증(nb-07a), 검증+(nb-07b, 넘김은 `failover`) |
| 8 PPP와 GRE | 8-1 `nb-08a-ppp-chap-gre` · 8-2 `nb-08b-branch-gre` | PPP CHAP 회선을 올리고 GRE 터널로 사설망을 잇는다. 부산 지사를 터널 위 OSPF로 붙인다 | 검증+(nb-08a, nb-08b) |
| 9 IP 전화 | 9-1 `nb-09a-voip-cucme` · 9-2 `nb-09b-phone-registration-ts` | 음성 VLAN과 CME를 설정한다. 등록 안 된 전화기의 원인을 찾아 고친다 | 검증+(nb-09a, nb-09b) |
| 10 종합 | 10-1 `nb-10a-skills-assessment` · 10-2 `nb-10b-routing-security-assessment` · 10-3 `nb-10c-n2-assessment` | 빈 장비로 지점망을 짓는다. 90분 평가를 푼다. 누리마켓 n2 요구사항 문서로 설계·구축한다 | 검증(nb-10a), 검증+(nb-10b, nb-10c) |

보유 랩 11개는 모두 `npm test`의 랩 검사(시작 < 100%, 정답 100%, 저장·불러오기 후 100%)를 통과했다(2026-12-06, `node --test test/labs.test.js` 필터 실행 12/12 통과). `nb-08a`·`nb-02a`(test/labs-a.test.js), `nb-09a`(test/voip.test.js), `nb-10b`(test/labs-b.test.js, test/labs-b-alt.mjs)은 다른 정답과 오답 검사까지 있다. 새로 쓴 랩 13개도 같은 랩 검사를 통과하고, `test/labs-nb.test.js`에 랩마다 다른 정답 1종과 오답 3~5종(모두 49종), 누리마켓 연쇄(앞 랩 정답 = 다음 랩 시작) 시험, `nb-10c` 배점 표 시험이 있다(2026-12-06, `node --test test/labs.test.js test/labs-nb.test.js` 235/235 통과).

### 새로 쓴 랩의 공통 전제

- 누리마켓 랩(1-3, 3-3, 4-2, 5-2, 6-3, 7-2, 8-2, 10-3)은 n1을 줄인 토폴로지로 시작한다: `HQ-D1`·`HQ-D2`(L3 스위치), 접근 스위치 `HQ-A1`, 부서별 PC 몇 대. EtherChannel·Rapid-PVST·무선은 n1에 있지만 NB 랩의 시작 설정에서 뺀다.
- 앞 장의 누리마켓 랩 정답이 다음 장 누리마켓 랩의 시작 설정이 된다. 학습자는 한 회사망을 장마다 키운다.
- 주소(SERIES.md 5절 기준, 새 랩 13개에 그대로 썼다): 부서 VLAN `10.20.v.0/24`, `HQ-R1`–`HQ-D1` `10.255.0.0/30`, `HQ-R1`–`HQ-D2` `10.255.0.4/30`, `HQ-R1`–`ISP1` `203.0.113.0/30`, 회사 공인 블록 `192.0.2.0/28`, `BS-R1`–`ISP1` 직렬 `203.0.113.4/30`, 부산 LAN `10.30.10.0/24`, 터널 `10.255.1.0/30`, 루프백 `10.0.20.1`(HQ-R1)·`10.0.20.2`(HQ-D1)·`10.0.20.3`(HQ-D2)·`10.0.30.1`(BS-R1)(계획의 `10.0.s.n`), 인터넷 시험 서버 `INET`은 `ISP1` 뒤의 `203.0.113.200`. ISP1 쪽 링크와 호스트는 모두 `203.0.113.x`이고, `198.51.100.0/24`는 NC에서 붙는 ISP2 몫이다.
- 1~6장의 누리마켓 랩에서는 `HQ-D1`이 모든 부서 VLAN의 게이트웨이(`.1`)라고 가정한다. `HQ-D2`는 1장부터 실주소 `.3`을 SVI에 두고, 7장에서 `HQ-D1`을 `.2`로 옮기며 HSRP 가상 주소 `.1`을 만든다(이 가정은 NA 시놉시스의 n1 게이트웨이 배치와 맞춰야 한다).

## 3. 종합 평가

**10-3 누리마켓 n2 종합(`nb-10c-n2-assessment`, 120분, 57항목 100점)**: 요구사항 문서만 준다. 학습자가 주소표·경로 표·NAT 규칙·ACL 정책을 먼저 쓰고, 빈 설정의 `HQ-R1`·`HQ-D1`·`HQ-D2`·`BS-R1`을 구축한다. `ISP1`·`INET`은 고정 장비다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| 라우팅 | `HQ-R1` OSPF 이웃 3개(`ospfNeighbors`), `BS-R1`의 본사 VLAN 경로가 `Tunnel0` 경유(`show` → `show ip route ospf`), 기본 경로 `O*E2`(`route`) |
| 서비스 | 부서 PC DHCP 주소(`hostIp` dhcp·subnet), 제외 범위 적용(`show` → `show ip dhcp binding`), 인터넷 도달(`ping` → INET), 포트 포워딩(`tcp` INET → `192.0.2.10:80`, `ping` expect false → `192.0.2.10`), PAT 항목(`show` → `show ip nat translations`), `HQ-D1` SVI가 멈췄을 때 `HQ-D2` 릴레이(`failover`) |
| 이중화 | VLAN별 Active·Standby 배치(`show` → `show standby brief`), 상향 링크 장애 때 넘김과 복구 때 되찾기(`failover` 3개, 추적·preempt를 결과로 봄), 관리 VLAN 가상 게이트웨이(`ping`) |
| 보안 | 손님 VLAN → 사내 대역 차단(`ping` expect false), 손님 VLAN → INET 허용(`ping`), 관리 VLAN만 VTY 접속(`remote`) |
| 지사 | 직렬 PPP 회선 up(`iface`), CHAP(`show` → `show interfaces serial 0/1/0`의 `LCP Open`), 부산 PC → 본사 PC(`ping`), 경로에 ISP 주소 없음(`show` → PC의 `tracert`) |
| 저장 | 네 장비의 설정 저장(`saved`) |

`nb-10b-routing-security-assessment`(90분)는 같은 영역을 범용 토폴로지로 묻는 두 번째 종합 평가로 쓴다.

## 4. 영상

강의 10 + 실습 10 + 소개 1 = 21편. 강의편의 주 화면은 시뮬레이션 모드의 패킷 흐름 재생이다(ARP, ICMP, DHCP, NAT 변환, ACL 버림, GRE 캡슐화가 기록된다. `docs/sim-mode.md`). 라우팅 프로토콜의 갱신·hello는 기록되지 않으므로 2·3장 강의편의 프로토콜 동작은 코드로 그린 도식으로 보인다.

소개편(약 5분): n1 본사망 화면 → "지사를 연다, 인터넷을 붙인다"는 요구 → n2 완성 구성도 → 10장의 순서 → 1장 예고.

## 5. 교재

1권 「네트워크 기초」의 후반부(NA 다음). 장 10개를 그대로 장으로 쓴다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것(팩 공통)

- 제어 평면은 설정을 바꾸는 즉시 수렴한다. RIP 갱신 주기·OSPF hello·수렴 시간이 없고, 시뮬레이션 모드에도 기록되지 않는다(`docs/sim-mode.md` 동작 방식, `src/engine/l3.js` `computeRip`·`computeOspf`). 영상과 교재에 수렴 시간 숫자를 쓰지 않는다.
- 장애 넘김(플로팅 경로, HSRP)도 즉시 일어난다. 실제 장비의 hold time 동안의 ping 실패는 재현되지 않는다(`src/engine/l3.js` `computeFhrp`).
- 직렬 링크는 DCE 쪽 `clock rate`가 없어도 올라온다(`src/network.js` 22행 `strictClockRate: false`, `src/engine/l2.js` 56행). 원고에는 실제 장비 기준으로 `clock rate`를 넣게 쓴다.
- `debug`는 OSPF 인접 실패 사유만 출력한다(`src/ios/cli.js` 93~126행). `debug ip rip`·`debug ip dhcp server events`·`debug ip nat`·`debug ppp authentication`·`debug standby`는 "debugging is on"만 나온다.
- 시간 값은 고정 문자열이다: OSPF 이웃의 Dead Time(`src/ios/show.js` 304행), RIP 타이머 줄(437행), HSRP hello/hold(545행), DHCP 임대 만료(`--`, 518행).
- 새 랩을 쓰며 확인한 출력 차이(2026-12-06)는 엔진에서 고쳐 실제 IOS와 같아졌다(test/engine-ios.test.js): `show standby <인터페이스> [<그룹>] [brief]`, 기본 경로에만 맞는 `show ip route <주소>`의 "% Network not in table", 인터페이스 모드 OSPF의 `show ip protocols` "Routing on Interfaces Configured Explicitly (Area n):", 표준 ACL의 ", wildcard bits", `show access-lists`에 remark가 나오지 않고 remark는 순서 번호를 쓰지 않음, 적중 수 `(1 match)`·`(n matches)`, 점대점 OSPF 이웃의 Pri 0, HSRP `standby N track <인터페이스> decrement <n>`과 track 객체.
- ACL 순서 번호는 저장되지 않는다. 저장 후 다시 불러오면 10부터 다시 매겨진다(실제 IOS도 재부팅 때 다시 매기므로 동작은 같다). 원고에서 "끼워 넣은 5번"이 재부팅 뒤 10번이 된다고 함께 적는다.
- DHCP 풀을 만드는 도중(`network` 줄을 먼저 넣은 뒤 옵션을 넣는 사이)에 받은 임대는 풀 설정이 바뀌어도 그대로 남는다. 임대 시간이 흐르지 않아 자동 갱신 시점(T1)이 오지 않으므로 PC에서 `ipconfig /renew`를 한다. 갱신하면 같은 주소에 풀의 현재 옵션(게이트웨이·DNS)이 실린다(실제 장비의 갱신과 같음, IOS 풀·서버 풀 모두). 풀의 대역이 바뀌었거나 PC가 다른 VLAN으로 옮겨 가면 그 서브넷 풀에서 새 주소를 받는다.
- HSRP 우선순위가 같으면 엔진은 이전 Active를 유지한다(실제 장비는 주소가 높은 쪽이 Active가 된다).
- GRE 재귀 경로: 터널은 up/up으로 남고 터널 위 OSPF 인접만 조용히 사라진다(`src/engine/tunnel.js` `underlayReach`, `src/engine/l2.js` 34~38행). 실제 장비의 `%TUN-5-RECURDOWN`과 터널 플랩은 재현되지 않는다.

## 7. 엔진에 더 있어야 하는 것(우선순위)

| 우선 | 항목 | 필요한 장 | 근거 |
|---|---|---|---|
| ~~1~~ 완료 | ~~고장을 주입한 뒤 상태를 보는 채점 검사~~ | 1, 7, 10 | `failover` 검사가 생겼다(망 복사 → `fault` 설정·명령 → 하위 검사). `nb-03b`·`nb-04b`·`nb-07b`·`nb-10c`가 쓴다. 보유 랩 `nb-01b`·`nb-07a`은 아직 넘김 확인이 "(선택)"이다 |
| 1 | OSPF DR/BDR 비선점 선출 | 3 | `src/engine/l3.js` 340~348행이 우선순위·RID로 매번 다시 뽑는다. `nb-03a` 지문은 `clear ip ospf process`가 필요하다고 쓴다 |
| 2 | 라우팅 갱신·hello의 시간 진행과 시뮬레이션 모드 기록(RIP 응답, OSPF hello·LSU) | 2, 3 | `docs/sim-mode.md` "제어 평면은 … 기록하지 않는다" |
| 2 | `show ip rip database`, `debug ip rip` 출력 | 2 | `src/ios/cli.js` show 등록에 없음, 93행 debug는 문구만 |
| 2 | ACL `log` 항목의 Syslog 메시지 | 6 | `src/engine/acl.js` 76행은 키워드만 저장, `IPACCESSLOG` 문자열이 `src/`에 없음 |
| 3 | DHCP 임대 시간·만료, 주소 충돌 검사(`show ip dhcp conflict`) | 4 | `src/ios/config.js` 726행 `lease`는 저장만, `src/engine/forward.js` `allocRouter`에 충돌 검사 없음 |
| 3 | NAT 변환 시간 초과 | 5 | `src/ios/config.js` 307행 `ip nat translation timeout`은 아무 일도 하지 않음 |
| 3 | GRE 터널 line protocol이 목적지 경로 유무를 따름, GRE keepalive | 8 | `src/engine/l2.js` 34~38행: 출발지·목적지만 있으면 up/up |
| 3 | `maximum-paths` 적용, 정적 경로 `permanent` 적용 | 1, 2 | `src/ios/config-routing.js` 321행·`src/ios/config.js` 834행은 저장만 |
| 3 | 시뮬레이션 모드에 SCCP 등록·TFTP 기록 | 9 | `src/engine/trace.js`에 SCCP 없음 |

## 8. 소유자가 정할 것

1. ~~새 랩 id 규칙.~~ 결정(2026-12-06, PLAN.md 6절 6번): `<팩>-<장 두 자리><실습 순서 문자>-<요약>`(예: `nb-04b-dhcp-relay`). 보유 랩도 이 규칙으로 이름을 바꿨다.
2. 누리마켓 랩의 시작 토폴로지를 n1 전체로 할지 줄인 토폴로지로 할지(2절). 줄이면 화면이 단순하고, 전체로 하면 NA와 이어 보기가 쉽다.
3. ~~음성 VLAN 번호와 대역.~~ SERIES.md 5절 VLAN 목록에 음성 50이 들어갔다(2026-12-06). VLAN 50 `VOICE` `10.20.50.0/24`를 그대로 쓴다.
4. 개념 색인 조정(아래 장별 「열린 문제」에 근거): 직렬 인터페이스·DCE·`clock rate`(8장 → 1장), passive-interface(3장 → 2장), 와일드카드 마스크(6장 → 3장), 표준 ACL을 주소 목록으로 쓰기(6장 → 5장), VTY 접근 제한 `access-class`(NF 6장 → NB 6장), PoE·CDP 음성 VLAN 알림·CoS 신뢰·DHCP 옵션 150(색인에 없음 → NB 9장). 5장과 6장의 순서를 바꾸는 방법도 있다(ACL → NAT).
5. n1이 이중 스택인데 NB는 IPv6 라우팅을 다루지 않는다(색인상 NC 11장). n2까지 IPv6는 본사 안에서만 쓴다고 시나리오에 적을지 정한다.

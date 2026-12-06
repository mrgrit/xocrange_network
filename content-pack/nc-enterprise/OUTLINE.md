# NC 엔터프라이즈 라우팅 심화 — 팩 구성안

## 1. 머리

- 상태: **초안, 소유자 검토 전.** 2026-12-06 작성. 엔진 근거의 기준 커밋은 `54ab2e9`(2026-12-06)이다.
- 선수 팩: NA 네트워크 기초와 스위칭, NB 라우팅과 IP 서비스(CCNA 수준). NA·NB에서 설명한 개념은 다시 설명하지 않는다(PLAN.md 4절).
- 시나리오: 누리마켓 n2(본사 `HQ-R1`·`HQ-D1`·`HQ-D2`·`HQ-A1`, 부산 `BS-R1`, 단일 영역 OSPF, ISP1 하나) → n3(데이터센터 `DC-R1`·`DC-R2`, 대전 지사 `DJ-R1`, 부산 설비망, 인수한 회사 EIGRP망, ISP 두 곳과 BGP, IP SLA 추적, 협력사 VRF, MST, OSPFv3, 세 사이트 내선 통화).
- 장 12개, 장별 실습 26개(보유 13 / 새 랩 13), 팩 종합 평가 2개(새 랩). 합계 28개. 새 랩 15개는 모두 검증+(2026-12-06).
- 장 시놉시스: [chapters/README.md](chapters/README.md)

## 2. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 OSPF 다중 영역과 stub 영역 | 1-1 `nc-01a-ospf-multiarea` · 1-2 `nc-01b-areas` | 영역을 나누고 stub·totally stubby와 ABR 요약을 건다. 누리마켓에 DC 영역 40(요약 10.40.0.0/16)과 대전 영역 60(totally stubby, default-cost)을 만든다 | 검증(nc-01a), 검증+(nc-01b-areas) |
| 2 OSPF NSSA와 virtual-link | 2-1 `nc-02a-ospf-nssa-vlink` · 2-2 `nc-02b-busan-nssa` | NSSA의 N2 → E2 변환과 virtual-link를 확인한다. 부산 설비망을 NSSA no-summary로 만들고 ASBR에서 10.30.200.0/23으로 요약한다 | 검증(nc-02a), 검증+(nc-02b-busan-nssa). stub 영역 안 재분배는 실제 장비처럼 영역 0에 나가지 않음(2026-12-06 엔진 수정) |
| 3 EIGRP | 3-1 `nc-03a-eigrp-named` · 3-2 `nc-03b-acquired-eigrp-ts` | named mode, 요약, stub, variance, key chain 인증을 건다. 인수한 회사망에서 AS·키·passive·network 누락 고장을 찾는다 | 검증(nc-03a), 검증+(nc-03b-acquired-eigrp-ts). 마스크가 달라도 서로의 주소를 포함하면 이웃이 맺어짐(실제 IOS와 같음), 상대 주소가 서브넷 밖이면 이웃 없음 |
| 4 재분배와 되먹임 차단 | 4-1 `nc-04a-redistribution` · 4-2 `nc-04b-redist-feedback` | 두 지점 상호 재분배에 prefix-list·태그 필터를 건다. EIGRP 외부 경로가 한 경계 라우터에서 OSPF E2에 밀려 생긴 우회를 `traceroute`로 찾고 `distance ospf external`로 고친다 | 검증(nc-04a), 검증+(nc-04b-redist-feedback) |
| 5 BGP 기초 | 5-1 `nc-05a-bgp-basics` · 5-2 `nc-05b-dual-isp` · 5-3 `nc-05c-bgp-neighbor-ts` | eBGP와 루프백 iBGP, next-hop-self를 설정한다. `HQ-R2`와 ISP2를 붙여 두 ISP와 BGP를 맺는다. remote-as·password·update-source·neighbor shutdown 고장을 이웃 상태로 진단한다 | 검증(nc-05a), 검증+(nc-05b-dual-isp, nc-05c-bgp-neighbor-ts) |
| 6 BGP 경로 제어 | 6-1 `nc-06a-bgp-path-control` · 6-2 `nc-06b-med-notransit` | weight·local-preference·prepend로 나가고 들어오는 길을 정한다. MED로 ISP1 입구를 고르고 prefix-list out으로 중계를 막는다 | 검증(nc-06a), 검증+(nc-06b-med-notransit) |
| 7 BGP 확장 | 7-1 `nc-07a-bgp-route-reflector` · 7-2 `nc-07b-rr-ts` | route reflector와 `aggregate-address summary-only`를 건다. `DC-R2` RR에서 빠진 클라이언트 지정을 찾고 ISP2 쪽 /27 집약을 더한다 | 검증(nc-07a), 검증+(nc-07b-rr-ts) |
| 8 PBR과 IP SLA | 8-1 `nc-08a-pbr-ipsla` · 8-2 `nc-08b-sla-default` | IP SLA·track·추적 기본 경로와 PBR을 건다. ISP1 상단 장애 때 OSPF 기본 경로 광고가 `HQ-R2`로 넘어가게 한다 | 검증(nc-08a), 검증+(nc-08b-sla-default, 장애 전환은 failover 검사) |
| 9 VRF-lite | 9-1 `nc-09a-vrf-lite` · 9-2 `nc-09b-partner-vrf` | VRF를 만들고 정적·OSPF 경로를 VRF 안에 넣는다. 172.16.10.0/24가 겹치는 협력사 둘을 EIGRP VRF와 추적 정적 경로로 받는다 | 검증(nc-09a), 검증+(nc-09b-partner-vrf, 경로 회수는 failover 검사) |
| 10 분배 계층 이중화 | 10-1 `nc-10a-fhrp` · 10-2 `nc-10b-mst` · 10-3 `nc-10c-mst-region-ts` | VRRP와 track 감소, GLBP를 건다. MST 리전과 인스턴스별 루트를 나눈다. 리비전이 다른 새 접근 스위치와 HSRP·루트 어긋남을 찾는다 | 검증(nc-10a, nc-10b), 검증+(nc-10c-mst-region-ts) |
| 11 IPv6 라우팅 | 11-1 `nc-11a-ipv6-ospfv3` · 11-2 `nc-11b-ipv6-exit` | 이중 스택과 OSPFv3 두 영역, SLAAC를 구성한다. 두 출구의 IPv6 기본 경로를 metric으로 정하고 정적 경로 형태를 고쳐 전환되게 한다 | 검증(nc-11a), 검증+(nc-11b-ipv6-exit, 장애 전환은 failover 검사) |
| 12 사이트 간 IP 전화 | 12-1 `nc-12a-voip-two-sites` · 12-2 `nc-12b-three-site-voice` | 두 사이트 CUCME를 dial-peer로 잇는다. 세 사이트에서 shutdown dial-peer, 코덱 불일치, RTP 경로 없음을 결과 메시지로 구분해 고친다 | 검증+(nc-12a, nc-12b-three-site-voice) |

보유 랩 13개는 모두 `npm test`의 랩 검사(시작 < 100%, 정답 100%, 저장·불러오기 후 100%)를 통과했다(2026-12-06, `node --test test/labs.test.js` 57/57 통과). `nc-12a`만 다른 정답·오답 검사가 있다(test/voip.test.js 407·440행). 새 랩 15개(장별 13, 종합 평가 2)는 같은 랩 검사와 test/labs-nc.test.js(랩마다 대체 정답 1개와 틀린 답 2~4개, 틀린 답은 정해 둔 검사 id만 실패해야 통과)를 통과했다(2026-12-06, 이 표의 "검증+").

### 새로 쓰는 랩의 공통 전제

- 누리마켓 랩은 n2를 장의 주제에 맞게 줄인 토폴로지로 시작한다. BGP 장(5~7)은 OSPF 영역을 단순화하고, 8~12장은 BGP를 정적 기본 경로로 대신한다.
- 앞 장의 누리마켓 랩 정답이 다음 장 시작 설정이 되는 것은 1→2, 3→4, 5→6→7까지다. 8장부터는 장마다 독립 토폴로지다(주제별 장비 조합이 달라 한 망에 모두 얹으면 시작 설정이 지나치게 커진다).
- 주소와 장비(제안 값, 8절 1): 누리마켓 AS 64500, ISP1 AS 64501, ISP2 AS 64502. `HQ-R2`(루프백 10.0.20.4, ISP2 링크 198.51.100.8/30). `DC-R1`·`DC-R2`(RR), DC 공인 192.0.2.16/28, `ISP1-B`. `DJ-R1`(대전, 10.60.0.0/16). 인수한 회사 `AQ-R1`~`AQ-R4`와 경계 `AQ-B1`·`AQ-B2`, EIGRP AS 50, 10.50.0.0/16. 부산 `BS-R2`와 설비망 10.30.200.0/23. 협력사 VRF PT-A·PT-B, 둘 다 172.16.10.0/24. OSPF 영역 0 코어, 40 DC, 60 대전, 30 부산. 본사 CUCME `HQ-V1`.
- 고장 진단 랩(3-2, 5-3, 7-2, 10-3, 12-2)의 고장은 학습자 화면에 드러나는 증상(티켓 문장)으로만 알려 주고, 고장 목록은 지문에 쓰지 않는다.

## 3. 종합 평가

**A. 누리마켓 사내 IGP 통합(`nc-final-a-igp`, 검증+, 약 90분, 1~4장)**: 요구사항 문서와 주소표만 준다. `HQ-R1`·`HQ-D1`·`DC-R1`·`DJ-R1`·`BS-R1`·`BS-R2`·`AQ-B1`·`AQ-B2`는 호스트 이름과 인터페이스 주소만 들어간 상태에서 라우팅을 구성하고, 인수한 회사 내부(`AQ-R1`·`AQ-R2`, EIGRP AS 50, key chain `AQ-KEY`)는 고정 장비다. ISP1은 IGP 평가에 쓰이지 않아 뺐다. 대전 영역의 default-cost는 1장 실습에서만 채점한다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| OSPF 영역 | `HQ-R1`·`HQ-D1`·`BS-R1` 이웃 수(`ospfNeighbors`), `HQ-R1`의 DC 요약 `O IA 10.40.0.0/16`과 세부 경로 없음(`route` code IA, `show` absent), `DJ-R1`은 `O*IA` 기본 경로 한 줄뿐(`route`, `show` absent) |
| NSSA | `BS-R1`에 `O N2 10.30.200.0/23`(`route`), `HQ-D1`에 `O E2 10.30.200.0/23`이고 설비 /24 없음, `BS-R2`는 기본 경로만(`show` absent) |
| EIGRP | `AQ-B1`·`AQ-B2` 이웃(`eigrpNeighbors`), `AQ-B1` 링크 MD5 인증(`config`) |
| 재분배 | `HQ-D1`에 `O E2 10.50.0.0/16`이고 세부 경로 없음(`route`, `show` absent), `AQ-R1`에 누리마켓 대역 `D EX`(`route`), 두 경계의 태그 필터(`config` route-map `match tag`), 되먹임 없음(`show` → `tracert`가 인수 회사 서버까지 끝남) |
| 도달 | 대전 PC → 인수 회사 서버, 설비 PC → DC 서버, 부산 PC → 인수 회사 서버(`ping`) |
| 저장 | 구성한 장비 8대 전부(`saved`) |

**B. 누리마켓 경계와 서비스(`nc-final-b-edge`, 검증+, 약 120분, 5~12장)**: n3 축소판의 시작 설정에 IGP와 장비 주소가 들어 있다. 학습자는 경계(BGP·SLA), 협력사 VRF, 분배 이중화, IPv6 출구, 사이트 간 통화를 요구사항대로 덧붙인다. `IX`·`INET`·ISP1·ISP2·협력사 라우터 둘·WAN 라우터는 고정 장비다. 협력사 VRF는 `HQ-R2`에 두고 두 곳 모두 정적 경로로 받는다(EIGRP VRF는 9장 실습에서만 채점). 전화기는 사이트마다 한 대다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| BGP | 네 eBGP·iBGP 이웃이 Established(`show` → `show ip bgp summary`의 접두사 수 열), 나가는 길 ISP1(`show` → `show ip bgp`의 best와 LocPrf 200), ISP2에서 누리마켓 경로 AS-path 늘어남(`show` → ISP2 `show ip bgp`), ISP1에 ISP2 경로가 없음(`show` absent), 공인 블록 집약(`show` → ISP `show ip bgp`) |
| SLA | `show track 1` Up(`show`), 추적 기본 경로(`config`), 사내 `O*E2` 기본 경로 [110/10](`show`), ISP1 안쪽 장애 때 사내 기본 경로가 `HQ-R2`로 넘어가고 통신 유지(`failover`) |
| VRF | `show vrf`의 PT-A·PT-B(`show`), `ping vrf` 두 개(`show`), 전역 표에 172.16.10 없음(`show` absent), 협력사 → 사내 차단(`ping` expect false) |
| 이중화 | VLAN 10·30 STP 루트(`stpRoot`), HSRP Active 정렬(`show` → `show standby brief`), `HQ-A1` MST2의 루트 포트와 리전 경계 없음(`show`), VLAN 30 PC → 공개 서버(`ping`) |
| IPv6 | 사내 `OE2 ::/0 [110/10]`(`show`), 사내 PC → IPv6 서버(`ping`) |
| 음성 | 세 사이트 전화기 등록(`phone`), 사이트 간 통화 세 쌍(`call`), 없는 번호(`call` expect notfound) |
| 도달 | 공개 서버 → `INET`(`ping`) |
| 저장 | 구성한 장비 전부(`saved`) |

평가 B의 SLA 장애 전환은 `failover` 검사(학습자 망의 복사본에 고장을 넣고 검사)로 채점한다. 평가 A에는 장애 전환 항목이 없다.

## 4. 영상

강의 12 + 실습 12 + 소개 1 = 25편. NC의 주제는 대부분 제어 평면(OSPF LSA, EIGRP DUAL, BGP 경로 선택, IP SLA 탐침)인데 시뮬레이션 모드는 제어 평면을 기록하지 않는다(`docs/sim-mode.md`). 그래서 강의편의 주 화면은 코드로 그린 도식과 `show` 출력 비교다. 시뮬레이션 모드는 데이터 패킷 결과를 보일 때(4장 우회 경로, 8장 PBR 결정 줄, 9장 VRF별 전달, 12장 RTP 경로 없음)만 쓴다.

소개편(약 5분): n2 구성도 → "데이터센터를 짓고, 회사를 인수하고, ISP를 하나 더 붙인다"는 요구 → n3 완성 구성도 → 12장의 순서(사내 IGP → 외부 BGP → 정책·분리·이중화 → IPv6·음성) → 1장 예고.

## 5. 교재

2권 「엔터프라이즈 네트워크」의 전반부(NC + ND). 장 12개를 그대로 장으로 쓰고, 종합 평가 둘은 부록의 실습 과제로 싣는다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것(팩 공통)

- 제어 평면은 설정을 바꾸는 즉시 수렴한다. OSPF·EIGRP hello와 hold, BGP `timers`, IP SLA `frequency`, `track delay`, MST 타이머가 모두 저장만 되거나 무시된다(`src/ios/config-routing.js` 368·371행, `src/engine/track.js`, `src/ios/config-l2sec.js` 235행). 영상과 교재에 수렴·전환 시간을 쓰지 않는다.
- 상태 표시가 실제보다 단순하다. OSPF 이웃은 FULL·2WAY만(`src/ios/show.js` 296~304행), EIGRP 토폴로지 표는 항상 P(`src/ios/show-routing.js` 293~316행), BGP 이웃은 Idle·Idle (Admin)·Active·Established만(`src/engine/l3.js` 905~925행) 나온다. 중간 상태 설명은 도식으로 한다.
- 출력 일부는 계산 결과를 흉내 낸 고정 값이다. `show ip ospf database`의 Age·Seq(show-routing.js 249행), `show ip protocols`의 EIGRP K 값·거리·최대 경로(show.js 426~433행), `show ip bgp summary`의 카운터(show.js 463행), `show vrrp`의 시간 값. 화면에서 이 숫자를 근거로 설명하지 않는다.
- `debug`는 OSPF 인접 실패 사유 외에는 "debugging is on"만 나온다(`src/ios/cli.js` 93~97행).
- 장애 전환(추적 경로, FHRP, 기본 경로 광고)은 즉시 일어나고 중간의 ping 실패가 재현되지 않는다.
- 보유 랩 13개는 누리마켓 주소 계획(SERIES.md 5절)으로 바꾸었다(2026-12-06). 장비 이름(R1, PE, DR1 등)과 랩 ID는 그대로 두었으므로, 원고에서는 각 랩 장비가 누리마켓 어느 위치(본사·부산·데이터센터·대전·인수한 회사)에 해당하는지 지문의 상황 설명으로 연결한다. 보유 랩 `nc-01a`(DC 영역 40 요약 10.40.0.0/16)·`nc-02a`(부산 NSSA 설비망)는 새 랩 1-2·2-2와 같은 대역을 쓰므로, 장 안에서 두 실습의 차이(요약 대상, 영역 종류)를 분명히 적는다.

## 7. 엔진에 더 있어야 하는 것(우선순위)

| 우선 | 항목 | 필요한 장 | 근거 |
|---|---|---|---|
| 2 | BGP 이웃 중간 상태(Connect, OpenSent, OpenConfirm), `show ip bgp neighbors ... advertised-routes`, community 표시와 `match community`, as-path access-list·filter-list, peer-group | 5, 6 | l3.js 905~925행 상태 네 가지, community는 저장만(l3.js 1068행), 나머지 명령 없음(저자 실행) |
| 2 | ORIGINATOR_ID·CLUSTER_LIST, `bgp cluster-id`·`bgp bestpath` 동작, BGP 다중 경로 | 7 | 반사 규칙만 있음(l3.js 998~1001행), 명령은 저장만(config-routing.js 395행), best 하나만 설치(l3.js 1053행) |
| 2 | OSPF LSDB 상세(Type 4 포함), `show ip ospf border-routers` | 1, 2 | show-routing.js 249~272행은 라우팅 표에서 만든 요약, cli.js 213행은 빈 출력 |
| 2 | EIGRP 출력(`show ip protocols` 실제 값, K 값 불일치 로그), hello·hold 타이머 | 3 | show.js 426~433행 고정, l3.js 637행은 인접만 막고 로그 없음, config-routing.js 368행 |
| 2 | IP SLA 주기·임계값과 `track delay`, `track list boolean`, udp-jitter | 8 | track.js에서 해당 필드를 읽지 않음, 명령 없음(저자 실행) |
| 2 | VRF 사이 경로 누출(정적 `global`, route-target), `show ip eigrp vrf` | 9 | route-target 저장만(config-routing.js 179행), 명령 없음(저자 실행) |
| 2 | MST–PVST+ 경계 | 10 | `src/engine/mst.js` 13~14행 "not modelled" |
| 3 | 두 지점 재분배의 시간에 따른 진동 화면 | 4 | 엔진은 라우터를 이름순으로 하나씩 계산해 한 상태로 수렴시키므로(l3.js `converge`) 수십 초마다 경로가 바뀌는 모습은 보일 수 없다. 안정 상태가 없는 망은 한꺼번에 6회 계산한 상태를 보이고 `net.rt.l3conv.flapping`에만 남긴다 |
| 3 | OSPF `maximum-paths`와 E2 등비용 다중 경로 | 1, 2 | config-routing.js 321행 저장만, l3.js 530행 다음 홉 하나 |
| 3 | OSPFv3 영역 종류·`area range`·인증, `show ipv6 ospf database`, IPv6 정적 경로 `track`, OSPFv3 재분배 대상 확대 | 11 | config6.js 109행(static·connected만), 나머지 명령 없음(저자 실행) |
| 3 | GLBP host-dependent·weighted, VRRPv3, HSRP IPv6 | 10 | l3.js 1150~1160행 부근 round-robin만 |
| 3 | dial-peer 헌팅, translation-rule, 음성 QoS 효과, H.323·RTP ACL 시험 | 12 | voice.js 209~219행 단일 선택, 명령 없음, voip.test.js 137행은 SCCP만 |

아래는 시험만 더하면 되던 것이다. 새 랩과 test/labs-nc.test.js로 모두 시험이 생겼다(2026-12-06): `area default-cost`와 NSSA no-summary 기본 경로(l3.js 184행), EIGRP 이웃 조건(l3.js 629~639행), BGP 이웃 판정(l3.js 905~925행), MED(l3.js 937행), neighbor prefix-list out(l3.js 1002행), RR 비클라이언트 규칙(l3.js 998~1001행), OSPF 조건부 기본 경로 전파(l3.js 565~570행), EIGRP VRF 주소 계열과 IP SLA `vrf`(config-routing.js 332·227행, l3.js 611행), OSPFv3 조건부 기본 경로 전파(l3v6.js 411~413행).

2026-12-06 엔진 수정으로 풀린 것: stub 영역 안 ASBR의 재분배 경로가 영역 0에 새던 것(이제 Type 5를 만들지 않음, nc-02b 틀린 답 시험이 확인), BGP `neighbor ... password` 저장과 MD5 불일치 때 양쪽 Active(nc-05c에 password 고장을 다시 넣음), EIGRP 상대 주소가 서브넷 밖일 때 이웃 거부, 한쪽만 update-source를 쓴 iBGP(전에는 한쪽만 Established·접두사 0이었다. 실제 IOS는 update-source가 있는 쪽이 루프백에서 연결을 열고 상대가 받아 주어 세션이 생기므로 이제 양쪽 모두 Established로 경로를 주고받는다. nc-05b·nc-05c는 두 라우터의 update-source를 따로 채점한다). 확인 결과 실제 IOS와 같아 그대로 둔 것: network로 만든 BGP 경로의 MED에 IGP 메트릭이 붙는 것, 마스크가 달라도 서로의 주소를 포함하면 EIGRP 이웃이 맺어지는 것. 시험 test/engine-routing.test.js.

2026-12-06 수렴 수정으로 풀린 것: 두 지점 상호 재분배의 흔들림. 전에는 모든 라우터를 한꺼번에 다시 계산해 두 경계 라우터가 D EX와 O E2를 함께 오가다 6회에서 멈춰 늘 루프 상태로 끝났다. 이제는 한꺼번에 계산해 수렴하지 않으면(같은 상태가 두 번 앞의 상태로 돌아오면) 라우터를 호스트 이름순으로 하나씩, 앞 라우터의 새 라우팅 표를 보며 다시 계산한다(l3.js `converge`). 실제 장비처럼 먼저 배운 경계 라우터가 D EX를 지키고 다른 쪽이 O E2로 우회하며, `distance ospf external`을 두 대에 넣으면 둘 다 D EX로 수렴한다. 한꺼번에 계산해 수렴하던 망은 결과가 그대로이고, 안정 상태가 아예 없는 망(터널 목적지를 터널로 배우는 nb-08b 틀린 답, BGP 피어 주소를 그 BGP로 배우는 경우)도 예전 결과(6회째 상태)를 그대로 보이며 `net.rt.l3conv.flapping`에 남는다. 이에 맞춰 nc-04b의 시작 증상을 루프에서 `AQ-B2` 우회로 바꾸고 채점을 `AQ-B2`의 `traceroute`·`show ip route`로 옮겼다. 시험 test/engine-convergence.test.js, test/labs-nc.test.js.

## 8. 소유자가 정할 것

1. (정함, 2026-12-06) AS 번호, 대전 10.60.0.0/16, 부산 설비 10.30.200.0/23, 협력사 172.16.10.0/24, 장비 이름은 SERIES.md 5절에 들어갔다. OSPF 영역 번호, `HQ-R2` ISP2 링크 등 링크 주소, ISP IPv6 대역은 아직 제안 값이다. (원래 질문: n3 제안 값(2절 공통 전제의 AS 번호, `HQ-R2`·`DC-R1`·`DC-R2`·`DJ-R1`·`AQ-*`·`BS-R2`·`HQ-V1`, 대전 10.60.0.0/16, 부산 설비 10.30.200.0/23, 협력사 172.16.10.0/24, OSPF 영역 번호, ISP IPv6 대역)을 SERIES.md 5절 주소 계획에 넣을지.)
2. PLAN.md 4절 개념 색인 조정: route-map·prefix-list를 NC 6에서 NC 4로(nc-04a가 먼저 씀), ASBR·E2 최소 설명을 NC 1에도(nc-01a이 이미 재분배함), key chain 인증·E1/E2·community·`distance`·MST 리전 경계·루트와 게이트웨이 정렬 추가.
3. (정함, 2026-12-06) 보유 랩 13개를 누리마켓 주소로 바꾸었다(PLAN.md 6절 2). 장비 이름은 랩 그대로(R1, PE 등) 두었다.
4. 강의편 주 화면: SERIES 4절은 시뮬레이션 모드를 주 화면으로 정했지만 NC는 제어 평면 장이 대부분이라 도식 중심이 된다. 이 예외를 SERIES에 적을지.
5. 엔진 표기: SERIES 6절에 "코드는 있으나 시험 없음"을 나타내는 표기가 없다. 이 팩은 "엔진 코드만 있음(근거)"과 "저자 실행으로 확인"을 썼다. 표기를 정할지.
6. (정함, 2026-12-06) 장애 전환은 `failover` 검사로 자동 채점한다(nc-08b, nc-09b, nc-11b, 평가 B).
7. 종합 평가를 장으로 둘지(NB는 10장이 종합) 팩 부록으로 둘지. 이 구성안은 부록으로 두었다.
8. 12장 누리마켓 랩을 GRE 터널을 지나는 실제 n3 위에 둘지 축소판으로 둘지. 터널 위 음성 통화는 아직 실행해 보지 않았다.

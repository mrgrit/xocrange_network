# NC 엔터프라이즈 라우팅 심화 — 장 색인

상태: 초안, 소유자 검토 전(2026-12-06). 팩 구성안은 [../OUTLINE.md](../OUTLINE.md), 양식은 [../../CHAPTER-TEMPLATE.md](../../CHAPTER-TEMPLATE.md).

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| [1](01-ospf-multiarea.md) | OSPF 다중 영역과 stub 영역 | 라우터가 늘어난 OSPF 망에서 각 라우터가 알아야 하는 경로를 어떻게 줄이는가 | `nc-01a-ospf-multiarea`, `nc-01b-areas` | OSPF 영역, ABR, LSA 종류, 외부 경로(O E2) 최소 설명, stub·totally stubby, ABR 요약 | 검증(nc-01a), 검증+(nc-01b-areas), LSDB 출력은 흉내 |
| [2](02-ospf-nssa-vlink.md) | OSPF NSSA와 virtual-link | 외부 경로를 막아 둔 영역에 외부 경로를 들이거나 영역 0에 못 붙는 영역이 생기면 어떻게 하는가 | `nc-02a-ospf-nssa-vlink`, `nc-02b-busan-nssa` | ASBR, Type 4 LSA, NSSA·Type 7, E1·E2(N1·N2), virtual-link | 검증(nc-02a), 검증+(nc-02b-busan-nssa), stub 영역 ASBR 누출은 빈 곳(N2 검사로 비켜 감) |
| [3](03-eigrp.md) | EIGRP | 루프 없이 빠르게 대체 경로로 넘어가는 EIGRP는 무엇을 기억하고 어떻게 고르는가 | `nc-03a-eigrp-named`, `nc-03b-acquired-eigrp-ts` | EIGRP, 복합 메트릭, DUAL·successor·feasible successor, variance, stub, named mode, key chain 인증 | 검증(nc-03a), 검증+(nc-03b-acquired-eigrp-ts), DUAL 과정·타이머는 빈 곳 |
| [4](04-redistribution.md) | 재분배와 되먹임 차단 | 두 곳에서 프로토콜을 이을 때 경로가 되돌아오는 문제를 어떻게 찾고 막는가 | `nc-04a-redistribution`, `nc-04b-redist-feedback` | 재분배, 시드 메트릭, prefix-list, route-map, 경로 태그, 되먹임 | 검증(nc-04a), 검증+(nc-04b-redist-feedback), 흔들림 대신 굳은 루프로 나타남 |
| [5](05-bgp-basics.md) | BGP 기초 | 회사망과 ISP는 서로의 내부를 모른 채 어떻게 경로를 주고받는가 | `nc-05a-bgp-basics`, `nc-05b-dual-isp`, `nc-05c-bgp-neighbor-ts` | AS, 경로 벡터, eBGP·iBGP, 이웃 상태, NEXT_HOP, 루프백 피어링 | 검증(nc-05a), 검증+(nc-05b-dual-isp, nc-05c-bgp-neighbor-ts), 이웃 상태는 네 가지만, BGP password는 빈 곳 |
| [6](06-bgp-path-control.md) | BGP 경로 제어 | 같은 목적지 BGP 경로가 여럿일 때 무엇으로 고르고 그 선택을 어떻게 바꾸는가 | `nc-06a-bgp-path-control`, `nc-06b-med-notransit` | 경로 속성, 선택 순서, weight·local-preference, prepend, MED, BGP의 route-map·prefix-list, community(설명만) | 검증(nc-06a), 검증+(nc-06b-med-notransit), community는 빈 곳 |
| [7](07-bgp-scale.md) | BGP 확장: route reflector와 경로 집약 | iBGP를 모두 잇지 않고 경로를 나누고 바깥에 알리는 경로 수를 줄이려면 | `nc-07a-bgp-route-reflector`, `nc-07b-rr-ts` | iBGP 풀 메시 문제, route reflector, ORIGINATOR_ID·CLUSTER_LIST(설명만), aggregate-address | 검증(nc-07a), 검증+(nc-07b-rr-ts), 반사 속성은 빈 곳 |
| [8](08-pbr-ipsla.md) | 정책 기반 라우팅과 IP SLA | 출발지에 따라 길을 바꾸거나 링크는 살았지만 갈 수 없는 길을 피하려면 | `nc-08a-pbr-ipsla`, `nc-08b-sla-default` | PBR, IP SLA, 객체 추적, 추적 정적 경로와 조건부 기본 경로 전파 | 검증(nc-08a), 검증+(nc-08b-sla-default, 장애 전환은 failover 검사), SLA 주기·track delay는 빈 곳 |
| [9](09-vrf-lite.md) | VRF-lite | 주소가 겹치는 두 망을 라우터 한 대에 붙여도 섞지 않고 보내려면 | `nc-09a-vrf-lite`, `nc-09b-partner-vrf` | VRF, VRF-lite와 RD, VRF 안의 라우팅 프로토콜, VRF를 아는 운영 명령, route leaking(설명만) | 검증(nc-09a), 검증+(nc-09b-partner-vrf, 경로 회수는 failover 검사), 누출은 빈 곳 |
| [10](10-distribution-redundancy.md) | 분배 계층 이중화: VRRP·GLBP·MST | 분배 스위치 두 대를 같이 쓰면서 한 대가 죽으면 나머지가 다 받게 하려면 | `nc-10a-fhrp`, `nc-10b-mst`, `nc-10c-mst-region-ts` | VRRP, GLBP, 추적과 우선순위 감소, MST, 리전 경계, 루트·게이트웨이 정렬 | 검증(nc-10a, nc-10b), 검증+(nc-10c-mst-region-ts), MST–PVST+ 경계는 빈 곳 |
| [11](11-ipv6-routing.md) | IPv6 라우팅: OSPFv3 | OSPFv2에서 익힌 영역·ABR·기본 경로 전파가 OSPFv3에서 무엇이 같고 다른가 | `nc-11a-ipv6-ospfv3`, `nc-11b-ipv6-exit` | OSPFv3, IPv6 라우팅 표 읽기, OSPFv3 기본 경로 전파, IPv6 정적 경로 다음 홉 형태 | 검증(nc-11a), 검증+(nc-11b-ipv6-exit, 장애 전환은 failover 검사), OSPFv3 영역 종류·요약은 빈 곳 |
| [12](12-voip-multisite.md) | 사이트 간 IP 전화 | 다른 도시 CUCME의 내선으로 걸 때 라우터는 번호로 상대를 어떻게 찾고 목소리는 어디로 가는가 | `nc-12a-voip-two-sites`, `nc-12b-three-site-voice` | VoIP dial-peer, 신호와 미디어 분리, 코덱 협상, 다중 사이트 번호 계획 | 검증+(nc-12a, nc-12b-three-site-voice), 헌팅·QoS 효과는 빈 곳 |

장별 실습 26개: 보유 13, 새 랩 13. 팩 종합 평가 2개(`nc-final-a-igp`, `nc-final-b-edge`)를 더해 28개다(OUTLINE.md 3절). 새 랩 15개는 모두 검증+(랩 검사와 test/labs-nc.test.js 통과, 2026-12-06)다.

## 학습 흐름

1~4장은 사내 IGP를 키운다. n2의 단일 영역 OSPF를 영역으로 나누고(1장), 외부 경로가 섞이는 영역을 다룬 뒤(2장), 인수한 회사의 EIGRP를 익히고(3장), 두 프로토콜을 두 곳에서 잇는 재분배와 되먹임 차단으로 사내 라우팅을 하나로 묶는다(4장).
5~7장은 회사 밖과의 경계를 다룬다. 두 ISP와 BGP로 연결하고(5장), 나가는 길과 들어오는 길을 속성으로 정하고 중계를 막은 뒤(6장), 데이터센터가 붙어 iBGP 라우터가 늘어날 때 route reflector와 집약으로 정리한다(7장).
8~10장은 같은 망 위에서 길을 고르는 방법을 넓힌다. 출발지·실제 도달 여부로 길을 바꾸고(8장), 겹치는 협력사 주소를 표를 나눠 받고(9장), 분배 계층을 두 대 모두 쓰도록 이중화를 다시 짠다(10장).
11~12장은 n3에 IPv6와 사이트 간 음성을 올린다. IPv6 출구도 8장과 같은 원칙으로 전환되게 하고(11장), 세 사이트가 네 자리 내선으로 통화하게 한다(12장).
누리마켓 시나리오는 장마다 한 겹씩 자란다: 영역·DC·대전 지사(1) → 부산 설비 NSSA(2) → 인수 회사 EIGRP(3) → 경계 두 곳 재분배(4) → ISP2와 BGP(5·6) → DC RR과 집약(7) → SLA 기본 경로 전환(8) → 협력사 VRF(9) → 접근 계층 확장과 MST(10) → IPv6 출구(11) → 세 사이트 음성(12). 팩 끝의 종합 평가 둘(사내 IGP 통합, 경계와 서비스)로 n3를 확인하고, n3가 NF·NG·NI 팩의 출발점이 된다.

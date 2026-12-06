# NB 라우팅과 IP 서비스 — 장 색인

상태: 초안, 소유자 검토 전(2026-12-06). 팩 구성안은 [../OUTLINE.md](../OUTLINE.md), 양식은 [../../CHAPTER-TEMPLATE.md](../../CHAPTER-TEMPLATE.md).

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| [1](01-static-routing.md) | 라우팅 표와 정적 경로 | 라우터는 목적지 주소 하나로 다음 홉을 어떻게 정하는가 | 새로 씀 `nb-01-route-lookup`, `ccna-10-static-routing`, 새로 씀 `nb-01-xshop-edge` | 라우팅 표, C·L 경로, 정적 경로, 최장 일치, 관리 거리, 플로팅 경로, 기본 경로, ECMP, 직렬 DCE·`clock rate` | 검증(ccna-10) |
| [2](02-ripv2.md) | 거리 벡터 라우팅과 RIPv2 | 이웃에게 들은 거리만으로 경로를 어떻게 배우고 약점은 무엇인가 | `ccna-29-ripv2`, 새로 씀 `nb-02-rip-hopcount` | 동적 라우팅, 거리 벡터, 홉 수, RIPv1·v2, 자동 요약, 불연속 네트워크, passive-interface, 기본 경로 전파, 루프 방지 | 검증+(ccna-29), 갱신 과정은 빈 곳 |
| [3](03-ospf.md) | 링크 상태 라우팅과 단일 영역 OSPF | 같은 지도를 가진 라우터들은 경로와 이웃을 무엇으로 정하는가 | `ccna-11-ospf-single-area`, 새로 씀 `nb-03-ospf-cost-p2p`, 새로 씀 `nb-03-xshop-ospf` | 링크 상태, LSDB·SPF, 이웃·인접, DR/BDR, 비용, 라우터 ID, 와일드카드 마스크, 네트워크 유형 | 검증(ccna-11), DR 비선점은 빈 곳 |
| [4](04-dhcp.md) | DHCP와 DHCP 릴레이 | 주소 없는 PC가 주소를 받고, 그 요청이 라우터를 어떻게 넘는가 | `ccna-12-dhcp`, 새로 씀 `nb-04-xshop-dhcp-relay` | DORA, 풀, 제외 범위, 릴레이·giaddr, APIPA, 갱신 | 검증(ccna-12) |
| [5](05-nat.md) | NAT와 PAT | 사설 주소 PC가 공인 주소 몇 개로 어떻게 인터넷에 나가는가 | `ccna-13-nat`, 새로 씀 `nb-05-xshop-nat` | 사설 주소, inside·outside, 내부 로컬·글로벌, 정적 NAT, 동적 NAT 풀, PAT, 포트 포워딩 | 검증(ccna-13) |
| [6](06-acl.md) | ACL로 트래픽 거르기 | 패킷을 골라 통과·버림을 정하는 목록을 어떻게 쓰고 어디에 거는가 | 새로 씀 `nb-06-acl-wildcard-seq`, `ccna-14-acl`, 새로 씀 `nb-06-xshop-guest-acl` | ACL, 첫 일치, 암묵적 deny, 표준·확장·이름 ACL, 순서 번호, 방향과 위치, VTY `access-class` | 검증(ccna-14), `log` 메시지는 빈 곳 |
| [7](07-hsrp.md) | 기본 게이트웨이 이중화: HSRP | 게이트웨이 장비가 멈춰도 PC 설정 없이 통신을 잇는 법 | `ccna-16-hsrp`, 새로 씀 `nb-07-xshop-hsrp-svi` | FHRP, 가상 IP·MAC, HSRP 상태, 우선순위, preempt, 인터페이스 추적, v1·v2 | 검증(ccna-16), 넘김 채점은 빈 곳 |
| [8](08-wan-ppp-gre.md) | 지사 연결: PPP와 GRE 터널 | 회선 위 상대 확인과, 사설 주소가 공인망을 건너는 법 | `ccna-27-ppp-chap-gre`, 새로 씀 `nb-08-xshop-branch-gre` | HDLC·PPP, LCP·IPCP, PAP·CHAP, 터널, GRE, 재귀 경로 | 검증+(ccna-27), 터널 상태는 실제와 다름 |
| [9](09-voip.md) | IP 전화와 음성 VLAN | 케이블 하나를 나눠 쓰는 전화기가 통화할 수 있게 되는 순서 | `ccna-24-voip-cucme`, 새로 씀 `nb-09-phone-registration-ts` | 음성 VLAN, 전화기 등록·SCCP, CUCME, `ephone-dn`·`ephone`, PoE, CDP 음성 VLAN 알림, CoS 신뢰, 옵션 150 | 검증+(ccna-24) |
| [10](10-routing-review.md) | 라우팅·서비스 종합 | 요구사항 문서를 표로 옮기고 순서대로 짓고 무엇으로 끝을 판단하는가 | `ccna-19-skills-assessment`, `ptsa-3-routing-security`, 새로 씀 `nb-10-xshop-n2-assessment` | 없음(설계·구축·검증 절차) | 검증(ccna-19), 검증+(ptsa-3) |

실습 24개: 보유 11, 새로 씀 13. 새 랩 id는 모두 가칭이다(OUTLINE.md 8절 1).

## 학습 흐름

1~3장은 라우팅 표를 채우는 세 가지 방법을 차례로 배운다. 손으로 넣는 정적 경로(1장)에서 관리 거리와 최장 일치를 익히고, 그 한계에서 동적 라우팅으로 넘어가 거리 벡터 RIP(2장)과 링크 상태 OSPF(3장)를 비교한다.
4~6장은 경로가 갖춰진 망 위에 IP 서비스를 얹는다. 주소를 나눠 주고(DHCP), 사설 주소를 인터넷으로 내보내고(NAT), 지나가는 트래픽을 고른다(ACL).
7~9장은 망을 단단하게 하고 넓힌다. 게이트웨이를 이중화하고(HSRP), 멀리 있는 지사를 잇고(PPP·GRE), 같은 케이블에 전화를 얹는다(음성 VLAN·CUCME).
xShop 시나리오는 1장에서 경계 라우터 `HQ-R1`을 붙이는 것으로 시작해 장마다 한 겹씩 자란다: 정적 경로(1) → OSPF(3) → 중앙 DHCP(4) → 인터넷 연결(5) → 손님 격리(6) → 분배 스위치 HSRP(7) → 부산 물류센터(8). 2장과 9장은 범용 토폴로지로 원리를 다룬다.
10장에서 요구사항 문서만 보고 n2를 처음부터 다시 지어 팩을 마무리하고, 완성된 n2가 NF·NG·NH 팩의 출발점이 된다.

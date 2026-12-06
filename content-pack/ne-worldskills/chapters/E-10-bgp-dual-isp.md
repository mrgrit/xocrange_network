# E-10. ISP 이중 연결과 BGP

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 10 / 전체 12
- 전제 팩: NB 1·3·5, NC 4·5·6·7
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/routing-adv.test.js` "BGP: local-preference, prepend, weight, route reflector, aggregate", "route-map + prefix-list on redistribution, distribute-list in", `test/protocols.test.js` "multi-area OSPF, stub area, eBGP and PPP CHAP", `neighbor … next-hop-self`(`src/ios/config.js:677-681`, `src/engine/l3.js:1011`), `neighbor … prefix-list|route-map|default-originate`(`src/ios/config-routing.js:371`), 검증(nc-05a-bgp-basics), 검증(nc-06a-bgp-path-control), 검증(nc-07a-bgp-route-reflector), 검증+(ne-e10-bgp)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
회사 공인 대역을 가진 망을 두 ISP와 BGP로 연결해, 나가는 트래픽은 주 ISP로, 들어오는 트래픽도 주 ISP로 오게 정책을 걸고, 남의 경로를 중계하지 않으며, 회선 하나가 끊겨도 반대쪽으로 넘어가게 하는 능력.

## 학습 목표
1. 경계 라우터 두 대에서 eBGP 이웃(ISP1·ISP2)과 iBGP 이웃(서로)을 맺고 상태를 읽는다.
2. 회사 대역만 광고하도록 prefix-list로 나가는 광고를 거른다.
3. local-preference로 나가는 경로를, AS-path prepend로 들어오는 경로를 고른다.
4. iBGP에서 next-hop-self가 필요한 이유를 라우팅 표로 보이고 내부 OSPF에 기본 경로를 전파한다.
5. 주 ISP 링크를 내려 경로가 넘어가는 것을 `show ip bgp`와 `tracert`로 확인한다.

## 새로 설명하는 개념
- 없음. 정책 하나마다 "어느 장비, 어느 이웃, 어느 방향, 어떤 속성"의 네 칸 표를 해설 요점에 둔다.

## 준비와 완료 기준
- 준비: 랩 `ne-e10-bgp`. ISP1·ISP2(회사 쪽 이웃에 `default-originate` 설정됨)·INET-R과 INET 서버는 구성되어 있고 수정 금지. 내부 주소·루프백·내부 OSPF(프로세스 1, 영역 0)는 구성되어 있고, CE1·CE2의 WAN 인터페이스(Gi0/1)는 비어 있다.
- 완료 기준: CE1·CE2의 BGP 이웃이 모두 Established, 회사 대역만 ISP에 광고되고 ISP 경로는 다른 ISP로 넘어가지 않으며, 정상 시 나가고 들어오는 경로가 ISP1을 지나고, ISP1 링크를 내리면 ISP2로 넘어간다. 채점 100%.

## 과제 구성
- 토폴로지(10대): 회사 CE1·CE2(AS 65010), 내부 MLS(L3)와 PC 2, ISP1(AS 64601)·ISP2(AS 64602), INET-R(AS 64700, 203.0.113.128/25 광고)과 INET 서버(203.0.113.200). CE1 Gi0/1 ↔ ISP1, CE2 Gi0/1 ↔ ISP2, CE1 Gi0/2 ↔ CE2 Gi0/2, CE Gi0/0 ↔ MLS.
- 주소(대회형 자체 설계): 회사 공인 대역 192.0.2.0/24, 내부 10.10.0.0/16(루프백 10.10.0.1·.2, VLAN 10·20, 링크 10.10.255.0/30·.4/30·.8/30), CE1–ISP1 203.0.113.0/30, CE2–ISP2 198.51.100.0/30.
- 요구사항 요지: WAN 주소, 192.0.2.0/24 Null0 정적 경로와 `network` 문, eBGP 2·iBGP 1(루프백, `update-source`·`next-hop-self`), router-id = Lo0, prefix-list TO-ISP로 회사 대역만 내보내기(중계 AS 금지), CE1 인바운드 local-preference 200, CE2 아웃바운드 AS-path prepend 3회, ISP의 기본 경로 수신, CE에서 OSPF로 기본 경로 전파(always 없음, CE1 메트릭 10·CE2 메트릭 50), 내부 PAT(CE1 풀 192.0.2.1, CE2 풀 192.0.2.2), CE1·CE2 저장. ISP1 회선 장애 시 자동 전환은 채점기가 복사본에서 CE1 Gi0/1을 내려 시험한다.

## 과제 읽기
정책을 나가는 트래픽(우리가 고르는 경로: local-preference)과 들어오는 트래픽(남이 고르게 유도: prepend)으로 나누고, 각각 어느 CE의 어느 이웃·방향에 거는지 표시한다. 중계 금지는 나가는 광고 필터로 해결한다는 것을 적는다. 장애 시험을 위해 정상 상태의 `show ip bgp`를 먼저 기록해 둔다.

## 설계(주소·VLAN·경로 표)
- 이웃 표: 장비, 이웃 주소, 상대 AS, eBGP/iBGP, update-source, next-hop-self.
- 정책 표: 이름(prefix-list·route-map), 장비, 이웃, 방향, 속성·값.
- 경로 표: 내부 OSPF 영역, 기본 경로 원점(CE1·CE2, 메트릭 차이로 주·보조), PAT 풀.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 이웃 표, 정책 표, 정상 상태 기록 계획 |
| 2 | 링크·내부 확인 | 20분 | CE 주소, OSPF, ISP 도달 |
| 3 | BGP 이웃 | 40분 | eBGP 2, iBGP, update-source, next-hop-self |
| 4 | 광고·필터 | 30분 | `network`, prefix-list out, 중계 금지 확인 |
| 5 | 경로 정책 | 45분 | local-preference, prepend, 결과 읽기 |
| 6 | 내부 전파·PAT | 30분 | OSPF 기본 경로, PAT |
| 7 | 장애 시험·자가 채점 | 35분 | ISP1 링크 다운, 전환 기록, 복구 |
| 8 | 저장·예비 | 20분 | |

## 자가 채점
`show ip bgp summary`(이웃 상태·받은 경로 수), `show ip bgp`(`*>` 최적 경로, LocPrf 200, Path), ISP2에서 본 회사 대역의 AS-path(prepend 확인, ISP 장비 `show`는 읽기만), ISP1에서 ISP2 경로가 회사 AS를 거쳐 들어오지 않는지, MLS `show ip route`의 O*E2, PC → INET `tracert`, ISP1 링크 다운 뒤 같은 명령.

## 해설 요점
- iBGP로 받은 경로의 다음 홉이 상대 ISP 주소로 남으면 내부에서 그 주소를 모를 때 경로가 쓰이지 않는다. CE끼리 `next-hop-self`로 해결한다.
- local-preference는 AS 안에서만 퍼진다. CE1에서 인바운드로 올리면 CE2도 iBGP로 그 값을 보고 CE1 쪽 경로를 고른다.
- prepend는 나가는 광고에 건다. 들어오는 쪽 선택은 상대가 하므로 결과는 ISP 쪽 표에서 확인한다.
- 나가는 광고 필터가 없으면 ISP1에서 받은 경로가 iBGP를 거쳐 ISP2로 다시 광고되어 중계 AS가 된다.

## 실습
### 과제 E-10 (240분) — 검증+(ne-e10-bgp)
- 상황: 회사가 두 ISP와 계약하고 공인 대역을 받았다. 주 회선은 ISP1이다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.

## 채점
- 검사 39개, 100점, 여섯 영역: 1. WAN 링크와 BGP 이웃 19(`show ip interface brief`, `show ip bgp summary` 정규식으로 eBGP 2·iBGP 1 성립과 router-id — BGP 이웃 전용 검사는 없음, `config` update-source, ISP 구간 OSPF 미포함 `route` expect false), 2. 광고와 필터 17(ISP1·ISP2 `show ip bgp`에 회사 대역, ISP2에 `65010 64601` 없음(absent), ISP1에 사설 대역 없음, `config` prefix-list 적용), 3. 경로 정책 18(CE1·CE2 `show ip bgp`의 `*>`·LocPrf 200·다음 홉 CE1 루프백, `config` next-hop-self, ISP2의 AS-path 65010×4, INET-R 최적 경로 ISP1), 4. 내부 기본 경로와 PAT 20(`route` MLS O*E2, `show ip route` 메트릭 10, `config` CE2 메트릭 50, `ping` PC → INET 2건, `show ip nat translations`, `tracert` CE1 경유), 5. ISP1 장애 전환 17(`failover` CE1 Gi0/1 shutdown → CE2 기본 경로 B ISP2, MLS O*E2 메트릭 50, PC → INET과 CE2 PAT, INET-R 최적 경로 ISP2, CE1이 CE2 루프백 다음 홉으로 받음), 6. 마감 9(`config` Null0 경로·NAT outside, `saved` 2대).
- 다른 정답·오답 시험: `test/labs-ne.test.js`(address-family 방식, 이름 ACL·prefix-length 풀 등 다른 정답 100%, prefix-list 누락 → 중계, local-preference 누락, prepend 누락 → 들어오는 경로가 ISP2로 바뀌어 PAT 응답이 CE2 Null0로 버려짐, next-hop-self 누락, CE2 기본 경로 전파 누락 오답).

## 영상
- 과제 풀이편(약 15분): 훅 — BGP 이웃은 다 Established인데 내부 PC가 인터넷에 못 나가는 화면 → 나가는/들어오는 정책 표 → iBGP next-hop 문제와 next-hop-self → 필터 없이 중계 AS가 된 상태를 ISP 쪽 표로 보이고 되감기 → local-preference·prepend 결과 읽기 → ISP1 링크 다운 전환 → 채점 결과 → 다음 과제(보안) 예고.

## 실제 장비와의 차이
- BGP 수렴과 타이머(keepalive·hold, 광고 간격)가 즉시 처리된다(`src/network.js:136-148`). 대회 환경에서는 이웃이 올라오고 경로가 바뀌기를 기다려야 한다.
- 라우터 기본 포트가 Gi 3개·Se 2개라(`src/model.js` `defaultPorts`) 토폴로지는 이 안에서 짠다. 대회 환경의 장비 모델과 포트 구성이 다를 수 있다.
- `soft-reconfiguration inbound`·`clear ip bgp` 동작은 정책을 바꾼 뒤 결과가 즉시 반영되는 점에서 실제와 다를 수 있다. 원고 쓸 때 확인한다.

## 확인 문제 후보
- `show ip bgp`에서 두 경로 중 최적이 고른 이유를 속성 순서로 설명한다.
- iBGP 경로가 `show ip route`에 없다. 확인할 것 두 가지를 쓴다.
- 중계 AS가 되는 것을 막는 필터를 어느 이웃 어느 방향에 거는지 쓴다.
- prepend 결과를 회사 장비에서 확인할 수 없는 이유를 쓴다.

## 참고 자료
- [1] RFC 4271, A Border Gateway Protocol 4 (BGP-4). https://www.rfc-editor.org/rfc/rfc4271
- [2] RFC 6996, Autonomous System (AS) Reservation for Private Use. https://www.rfc-editor.org/rfc/rfc6996
- [3] RFC 5737, IPv4 Address Blocks Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc5737
- [4] Cisco, BGP Best Path Selection Algorithm (원고 쓸 때 URL 확인)

## 열린 문제
1. BGP 이웃 상태를 보는 전용 검사가 없다(검사 목록 `src/grader/index.js:45-239`에 `ospfNeighbors`·`eigrpNeighbors`만). `bgpNeighbors`를 더하면 정규식보다 견고하다.
2. (해결) 장애 상태는 `failover` 검사로 망 복사본에서 CE1 Gi0/1을 내려 채점한다. 학습자 망은 정상 상태로 둔다.
3. 대회 범위에서 BGP가 실제로 나오는지는 공개과제로 확인한다. 설명서 작업 항목에는 "라우팅 프로토콜"로만 적혀 있다.

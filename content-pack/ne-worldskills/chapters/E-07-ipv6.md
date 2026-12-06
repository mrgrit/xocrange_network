# E-07. IPv6 이중 스택 사내망

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 7 / 전체 12
- 전제 팩: NA 9, NB 1·3, NC 11
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 22쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/ipv6.test.js`(OSPFv3 영역 간 경로, router-id 필요, 이중 스택 ping·traceroute, SLAAC, `::/0`·링크 로컬 다음 홉·플로팅, IPv6 ACL, `default-information originate`·EIGRP for IPv6), 검증(na-09b-ipv6), 검증(nc-11a-ipv6-ospfv3), 검증+(ne-e07-ipv6). 빈 곳: DHCPv6(`src/ios/config6.js:161` 숨은 명령으로 받기만), DNS AAAA(`src/engine/forward.js:404-405` A·CNAME만), IPv6 HSRP(`src/ios/config.js:516` IPv4만)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
IPv4로 돌고 있는 사내망에 IPv6을 한 벌 더 얹어, 주소 계획·단말 자동 설정·라우팅·필터를 두 프로토콜에서 같은 정책으로 맞추는 능력.

## 학습 목표
1. /48 할당을 사이트·VLAN별 /64로 나눈 IPv6 주소 계획표를 쓴다.
2. 라우터·L3 스위치 인터페이스에 전역 주소와 고정 링크 로컬 주소를 넣고, 단말은 SLAAC로 주소를 얻게 한다.
3. OSPFv3로 사이트 사이 경로를 맞추고 기본 경로 `::/0`을 전파한다.
4. IPv6 ACL로 IPv4와 같은 접근 정책을 건다.
5. 두 프로토콜의 도달을 단말 `ping`·`tracert`로 짝지어 확인한다.

## 새로 설명하는 개념
- 없음. EUI-64와 고정 링크 로컬(`fe80::1`)을 함께 쓰는 이유는 NA 9 범위로 보고 해설 요점에서만 짚는다.

## 준비와 완료 기준
- 준비: 랩 `ne-e07-ipv6`. IPv4 주소·VLAN·트렁크·OSPFv2(프로세스 1)·R-HQ의 IPv4 PAT는 구성되어 있다. ISP6은 회사 /48 경로·외부 주소 2001:db8:ffff::1·예비 직렬 회선까지 구성된 수정 금지 장비다.
- 완료 기준: 모든 PC가 SLAAC로 정해진 /64 주소를 얻고 다른 사이트 PC·서버·외부 IPv6 주소에 닿으며, IPv4 통신도 그대로이고, 손님 VLAN은 두 프로토콜 모두 서버 VLAN에 닿지 않는다. 채점 100%.

## 과제 구성
- 토폴로지(11대): 본사 R-HQ·MLS(L3)·SW1, 지사 R-BR·SW-BR, ISP6(주 회선 Gi0/2, 예비 직렬 Se0/1/0, 외부 루프백), PC 4(PC-ST VLAN 10, PC-GU VLAN 20, PC-BR1·PC-BR2), SRV(VLAN 100).
- 주소(대회형 자체 설계): 회사 /48 2001:db8:10::/48, VLAN·LAN별 /64(2001:db8:10:10·20·100·50::/64), 내부 링크 2001:db8:10:ff01·ff02::/64, ISP 구간 2001:db8:f0·f1::/64. IPv4는 172.16.v.0/24, 10.1.1.0/30·.4/30, 203.0.113.0/30·.4/30.
- 요구사항 요지: `ipv6 unicast-routing`(3대), 표의 IPv6 주소, 게이트웨이 인터페이스 링크 로컬 `fe80::1` 고정, R-BR LAN EUI-64, 단말 SLAAC 4대, 서버 고정 IPv6, OSPFv3 프로세스 6·router-id·영역 0(본사)과 1(지사, R-HQ가 ABR)·passive, R-HQ `::/0`(주 회선)과 거리 200 예비 `::/0`(직렬), always 없는 기본 경로 전파, MLS VLAN 20 in에 IPv6 ACL GUEST6-IN과 IPv4 확장 ACL GUEST4-IN(손님 → 서버 VLAN 차단), 3대 저장.

## 과제 읽기
IPv4 표 옆에 IPv6 칸을 붙여 같은 VLAN·링크에 두 주소를 나란히 적는다. OSPFv3는 인터페이스에서 켜고 router-id가 IPv4 형식으로 필요하다는 점을 표시한다. ACL은 IPv4 쪽을 먼저 읽고 같은 의도를 IPv6 표로 옮긴다.

## 설계(주소·VLAN·경로 표)
- 이중 주소 표: VLAN·링크마다 IPv4 서브넷과 IPv6 /64, 게이트웨이(IPv4 주소, IPv6 링크 로컬).
- 경로 표: OSPFv3 영역과 인터페이스, `::/0` 원점, 플로팅 거리 값.
- 필터 표: IPv4 ACL 항목과 대응하는 IPv6 ACL 항목, 거는 위치(`ipv6 traffic-filter`).

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 25분 | 이중 주소 표, 경로 표, 필터 표 |
| 2 | 주소 | 50분 | unicast-routing, 전역·링크 로컬, EUI-64, 서버 고정 |
| 3 | SLAAC 확인 | 20분 | PC `ipv6config`, RA 억제 여부 |
| 4 | OSPFv3 | 45분 | router-id, 인터페이스 영역, 이웃 |
| 5 | 기본 경로 | 25분 | `::/0`, 전파, 플로팅 |
| 6 | IPv6 ACL | 25분 | traffic-filter, 짝 시험 |
| 7 | 자가 채점·저장 | 35분 | 두 프로토콜 짝 시험, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
`show ipv6 interface brief`(링크 로컬·전역), PC `ipv6config`, `show ipv6 ospf neighbor`, `show ipv6 route ospf`·`static`, PC → 다른 사이트 IPv6 `ping`과 `tracert`, 같은 대상 IPv4 `ping`, 손님 PC → 서버 IPv6·IPv4 `ping` 실패, `show ipv6 access-list` 일치 횟수.

## 해설 요점
- `ipv6 unicast-routing`이 없으면 전달도 RA도 OSPFv3도 없다(`test/ipv6.test.js` "ipv6 unicast-routing off …").
- OSPFv3는 router-id가 없으면 IPv4 주소에서 고르고, IPv4 주소도 없으면 올라오지 않는다(`test/ipv6.test.js` "OSPFv3 needs a router-id").
- 고정 링크 로컬을 쓰면 정적 경로의 다음 홉과 단말 게이트웨이가 읽기 쉬워진다.
- IPv6 ACL에서 ICMPv6를 통째로 막으면 이웃 탐색이 깨질 수 있다. 원고 쓸 때 시뮬레이터의 ND 처리를 확인하고 쓴다(`test/ipv6.test.js` "IPv6 ACL blocks ICMPv6 and counts matches").

## 실습
### 과제 E-07 (240분) — 검증+(ne-e07-ipv6)
- 상황: IPv4로만 돌던 사내망에 IPv6을 개통한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.

## 채점
- 검사 47개, 100점, 여섯 영역: 1. IPv6 주소와 링크 로컬 16(`config` unicast-routing 3대, `show ipv6 interface brief` 정규식 — SVI·EUI-64·R-HQ 링크 4개, `ping` R-HQ → ISP6), 2. 단말 주소 13(`show` PC `ipv6config`의 접두사·게이트웨이 FE80::1, SRV 고정 주소 — `hostIp`는 IPv4만 봄 `src/grader/index.js:149-167`), 3. OSPFv3 21(`show ipv6 ospf neighbor` FULL 2건, `show ipv6 protocols` ABR·router-id, `show ipv6 ospf interface brief` 영역, `show ipv6 route` OI 2건, `show ipv6 ospf interface`의 "No Hellos (Passive interface)", ISP 구간 경로 없음(absent)), 4. 기본 경로와 예비 경로 18(`show ipv6 route static` S ::/0, `config` 거리 200, OE2 2건, `ping` 외부, `failover` R-HQ Gi0/2 shutdown → S ::/0 [200/0]·PC → 외부 ping), 5. 도달과 필터 23(`ping` IPv6 사이트 안·영역 간, IPv4 회귀 2건, 손님 → 서버 두 프로토콜 expect false, 손님 → 외부·직원 허용, `config` traffic-filter·access-group 위치), 6. 마감 9(`saved` 3대).
- 다른 정답·오답 시험: `test/labs-ne.test.js`(passive-interface default 방식, `ipv6 route ::/0 Serial0/1/0 … 200` 형식 등 다른 정답 100%, 링크 로컬 누락·기본 경로 전파 누락·예비 경로 누락·필터 미적용·passive 누락 오답).

## 영상
- 과제 풀이편(약 15분): 훅 — PC가 IPv6 주소를 못 받고 링크 로컬만 있는 `ipv6config` 화면 → 이중 주소 표 → 주소 넣기와 unicast-routing 누락 실패, 해결 → OSPFv3 router-id 함정 → `::/0` 전파와 외부 `ping` → IPv6 ACL 짝 시험 → 채점 결과 → 다음 과제(서버 서비스) 예고.

## 실제 장비와의 차이
- DHCPv6(상태 기반·상태 비저장)가 없다. `ipv6 nd managed-config-flag`·`other-config-flag`는 받기만 하고 효과가 없다(`src/ios/config6.js:161`).
- DNS는 AAAA를 해석하지 않는다(`src/engine/forward.js:404-405`). 이름으로 IPv6 `ping`하는 요구는 과제에 넣지 않는다.
- HSRP는 IPv4 가상 주소만 받는다(`src/ios/config.js:516`). IPv6 게이트웨이 이중화는 다루지 않는다.

## 확인 문제 후보
- PC에 링크 로컬 주소만 있다. 라우터에서 확인할 것 두 가지를 쓴다.
- OSPFv3 이웃이 없다. `show ipv6 ospf` 출력에서 볼 칸을 쓴다.
- /48을 VLAN 다섯 개와 링크 세 개에 나누는 표를 쓴다.
- IPv4 ACL 한 줄을 같은 의도의 IPv6 ACL로 옮긴다.

## 참고 자료
- [1] RFC 8200, Internet Protocol, Version 6 (IPv6) Specification. https://www.rfc-editor.org/rfc/rfc8200
- [2] RFC 4291, IP Version 6 Addressing Architecture. https://www.rfc-editor.org/rfc/rfc4291
- [3] RFC 4862, IPv6 Stateless Address Autoconfiguration. https://www.rfc-editor.org/rfc/rfc4862
- [4] RFC 5340, OSPF for IPv6. https://www.rfc-editor.org/rfc/rfc5340
- [5] RFC 3849, IPv6 Address Prefix Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc3849

## 열린 문제
1. DHCPv6·AAAA·IPv6 HSRP는 엔진 빈 곳(`docs/content-pack-estimate.md` 4절 우선 3의 DHCPv6). 대회 범위(설명서 "IPv6")에서 이 셋이 나올 가능성이 있어 우선순위를 다시 볼 것.
2. IPv6 단말 주소를 보는 채점 검사가 없어 `show` 정규식을 쓴다. `hostIp`에 IPv6 옵션을 더하면 정확해진다.

# 3장. DHCP 스누핑·DAI·IP Source Guard

- 팩: NH 네트워크 보안 · 장 3 / 전체 8
- 선수: NB 4장(DHCP 4단계 교환, 릴레이), NA 2장(ARP), 이 팩 2장
- 시나리오: 누리마켓 n2 → 본사 영업 VLAN에서 단말이 엉뚱한 주소를 받는 사고, 감사 지적(스누핑 없음, ARP 검사 없음) 조치
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nh-03a-dhcp-snooping-dai), 검증+(nh-03b-ip-source-guard, nh-03c-snooping-relay, nh-03d-threat-sim-dhcp-arp). 빈 곳: DAI 속도 제한 동작

## 장의 질문
스위치는 어떤 근거로 DHCP 응답, ARP 응답, IP 패킷의 출발지를 믿거나 버리는가?

## 학습 목표
1. 불법 DHCP 서버가 단말에 주는 피해를 설명하고, 스누핑의 신뢰·비신뢰 포트로 막은 뒤 바인딩 표를 읽을 수 있다.
2. 스누핑이 넣는 옵션 82 때문에 IOS DHCP 서버·릴레이가 요청을 버리는 현상을 로그로 진단하고 두 가지 방법으로 해결할 수 있다.
3. DAI가 바인딩 표와 ARP ACL로 ARP를 검사하는 순서를 설명하고, 고정 주소 장비를 ARP ACL로 허용할 수 있다.
4. IP Source Guard를 켜고, 바인딩이 없는 고정 주소 단말을 `ip source binding`으로 허용할 수 있다.
5. 시험 단말로 가짜 DHCP 서버·게이트웨이 ARP 위장·주소 도용을 재현하고, 피해 단말의 `ipconfig /all`·`arp -a`·`tracert`로 피해를 읽은 뒤 세 기능으로 막힌 것을 확인할 수 있다.

## 새로 설명하는 개념
- DHCP 위장(불법 서버) 공격과 DHCP 스누핑: 신뢰 포트, 바인딩 표(MAC·IP·VLAN·포트·임대 시간)까지
- DHCP 옵션 82(릴레이 정보)와 giaddr: 스누핑이 옵션을 넣을 때 생기는 문제까지
- ARP 위장 공격과 Dynamic ARP Inspection: 바인딩 대조, ARP ACL, 신뢰 포트, 검사 계수기까지
- IP Source Guard: 포트별 출발지 IP(또는 IP·MAC) 필터, 고정 바인딩까지

## 준비와 완료 기준
- 준비: nh-03a-dhcp-snooping-dai, nh-03b-ip-source-guard, nh-03c-snooping-relay, nh-03d-threat-sim-dhcp-arp.
- 완료 기준: 불법 DHCP 서버의 응답이 버려지고 단말이 정상 주소를 받으며, 고정 주소 장비가 DAI·IP Source Guard를 통과하고, 바인딩에 없는 주소를 쓰는 단말은 막히고 채점이 100%.

## 절 구성
### 3.1 DHCP 위장과 스누핑
NB 4장의 DORA 교환을 한 줄로 상기한 뒤, 같은 VLAN에 서버가 둘이면 먼저 응답한 쪽의 주소를 받는다는 점을 시뮬레이션 모드로 보인다. 스누핑을 켜고 업링크만 신뢰 포트로 두면 비신뢰 포트로 들어온 OFFER가 버려지는 것을 로그와 `show ip dhcp snooping`으로 확인한다. 바인딩 표의 칸을 읽는다.
- 핵심 개념: 불법 DHCP 서버, 신뢰 포트, 바인딩 표
- 확인 명령: `show ip dhcp snooping`, `show ip dhcp snooping binding`, `show logging`, PC의 `ipconfig /renew`
- 그림 후보: 도식 3-1 두 서버의 OFFER 경쟁(시뮬레이션 모드 재생), 화면 3-1 바인딩 표

### 3.2 옵션 82의 함정
스위치가 옵션 82를 넣고 giaddr를 0으로 둔 요청을 IOS DHCP 서버가 버리는 현상을 `%DHCPD-4-RELAY_INFO_UNTRUSTED` 로그로 진단한다. 서버 쪽 `ip dhcp relay information trusted`(또는 `trust-all`)와 스위치 쪽 `no ip dhcp snooping information option`의 차이와 선택 기준을 설명한다. 릴레이(`ip helper-address`)를 거칠 때도 같은 현상이 생기는 것을 보인다.
- 핵심 개념: 옵션 82, giaddr, 릴레이 정보 신뢰
- 확인 명령: `show logging`, `show running-config | include relay information`
- 그림 후보: 도식 3-2 옵션 82가 붙는 지점과 버려지는 지점

### 3.3 ARP 위장과 DAI
ARP는 응답을 검증하지 않으므로 아무 단말이나 게이트웨이 주소를 자기 MAC으로 알릴 수 있다는 원리를 설명한다(공격은 설명만). DAI를 켜고 바인딩 대조 → ARP ACL → 비신뢰 포트 폐기의 순서를 `show ip arp inspection vlan`의 계수기 변화로 따라간다. 고정 주소 장비는 포트를 신뢰하지 않고 ARP ACL로 IP·MAC 쌍만 허용한다.
- 핵심 개념: ARP 위장, DAI, ARP ACL, 검사 계수기
- 확인 명령: `show ip arp inspection`, `show ip arp inspection vlan 80`, `show ip arp inspection interfaces`
- 그림 후보: 표 3-1 DAI 판정 순서, 화면 3-2 Forwarded·Dropped·DHCP Drops·ACL Drops 계수기

### 3.4 IP Source Guard
포트에 `ip verify source`를 걸면 바인딩에 있는 출발지만 통과한다. 주소를 고정으로 바꾼 PC가 막히는 것을 `show ip verify source`의 deny-all 표시로 확인하고, 프린터처럼 고정 주소가 정상인 장비는 `ip source binding`으로 고정 바인딩을 넣는다. `port-security` 옵션을 붙인 IP·MAC 모드와의 차이를 설명한다.
- 핵심 개념: IP Source Guard, 고정 바인딩, IP 모드·IP·MAC 모드
- 확인 명령: `show ip verify source`, `show ip source binding`
- 그림 후보: 도식 3-3 스누핑 바인딩이 DAI와 IP Source Guard에 쓰이는 관계

### 3.5 여러 스위치에 걸치기
접근 스위치 두 대와 분배 스위치가 있는 본사망에서 업링크(트렁크)를 스누핑·DAI 신뢰 포트로 두는 기준을 정한다. DHCP 서버가 다른 VLAN에 있어 분배 스위치가 릴레이할 때 옵션 82를 어디서 처리하는지 정리한다.
- 핵심 개념: 업링크 신뢰, 릴레이와 스누핑의 조합
- 확인 명령: `show ip dhcp snooping`(스위치마다), `show ip arp inspection interfaces`
- 그림 후보: 도식 3-4 HQ-A1·HQ-A2·HQ-D1의 신뢰·비신뢰 포트 배치

## 실습
### 실습 3-1 불법 DHCP 서버 차단과 DAI (약 50분) — 랩 `nh-03a-dhcp-snooping-dai`
- 상황: 누리마켓 본사 교육실 스위치에 꽂힌 공유기(ROGUE)가 192.168.0.x 주소를 나눠 주고 있다. 교육실은 영업 VLAN 10(10.20.10.0/24)을 같이 쓰고, 정상 DHCP 서버는 EDU-GW(10.20.10.1)다.
- 하는 일: CLASS-SW 스누핑 전역·VLAN 10 → 업링크 신뢰 → 옵션 82 문제 진단과 해결 → PC `ipconfig /renew` → DAI와 업링크 신뢰 → NVR용 ARP ACL.
- 확인: PC 세 대가 10.20.10.0/24 주소, 바인딩 3개, NVR → EDU-GW ping 성공.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nh-03a-dhcp-snooping-dai)

### 실습 3-2 IP Source Guard (약 30분) — 랩 `nh-03b-ip-source-guard` 검증+(nh-03b-ip-source-guard)
- 상황: 감사 지적 9번. 영업 VLAN에서 SALES-3이 주소를 고정(10.20.10.150)으로 바꿔 쓰고 있다. HQ-A1은 이미 스누핑 중(VLAN 10, 업링크 신뢰, 옵션 82 끔)이고 DHCP 서버는 HQ-D1(Vlan10 10.20.10.1)이다. 영업 프린터 PRN-1(10.20.10.20 고정, Fa0/10)은 허가된 고정 주소 장비다.
- 하는 일: HQ-A1에서 스누핑과 바인딩 확인 → 단말 포트 Fa0/1~24에 `ip verify source`(업링크 제외) → `show ip verify source`에서 SALES-3 포트의 deny-all 확인 → PRN-1의 MAC을 `ipconfig /all`로 찾아 `ip source binding` → 다시 시험.
- 확인: DHCP PC → 게이트웨이 성공, SALES-3 → 게이트웨이 실패, PRN-1 → 게이트웨이 성공.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-03b-ip-source-guard; 다른 정답·오답 검사 `test/labs-nh.test.js`)

### 실습 3-3 두 층에 걸친 스누핑과 릴레이 (약 45분) — 랩 `nh-03c-snooping-relay` 검증+(nh-03c-snooping-relay)
- 상황: 본사 2개 층(HQ-A1, HQ-A2)에 스누핑·DAI를 넓힌다. DHCP 서버 SRV는 서버 대역 VLAN 100(10.20.100.10, 서버 장비의 DHCP 풀 SALES·DEV)에 있고 HQ-D1이 Vlan10·Vlan20에서 `ip helper-address`로 릴레이한다(초안의 「관리 VLAN 99의 서버」를 주소 계획의 서버 대역으로 바꿨다).
- 하는 일: 두 접근 스위치 스누핑·DAI(VLAN 10·20) → 업링크 트렁크 Gi0/1 신뢰(스누핑·DAI) → HQ-D1 `show logging`으로 옵션 82 원인 확인 → HQ-D1에서 릴레이 정보 신뢰(접근 스위치에서 옵션 82를 끄는 방법도 정답) → 네 단말 주소 갱신과 바인딩 확인.
- 확인: 각 층 단말이 정상 주소, 스위치마다 바인딩 2개, SALES-11 → DEV-21(층·VLAN 건넘), DEV-11 → SRV.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-03c-snooping-relay; 다른 정답은 접근 스위치의 `no ip dhcp snooping information option`)

### 실습 3-4 위장 DHCP·ARP를 막는 설정 확인 (약 50분) — 랩 `nh-03d-threat-sim-dhcp-arp` 검증+(nh-03d-threat-sim-dhcp-arp)
- 상황: 본사 영업층 접근 스위치 HQ-A1에 스누핑·DAI·IP Source Guard가 없다. 교육용 시험 단말 TH1(HQ-A1 Fa0/24, DHCP)로 세 가지 위장을 먼저 재현한다. 게이트웨이와 DHCP 서버는 HQ-D1 Vlan10(10.20.10.1, 풀 .100~), 서버 SRV는 서버 대역 VLAN 100(10.20.100.10), 프린터 PRN-1은 10.20.10.20 고정이다.
- 하는 일: TH1 `sim dhcp-server on` → SALES-1 `ipconfig /all`(게이트웨이·DNS가 TH1 주소), `tracert 10.20.100.10`(첫 홉이 TH1) → TH1 `sim capture` → `sim dhcp-server off` → `sim arp-claim 10.20.10.1` → SALES-1 `arp -a`(게이트웨이 주소에 TH1 MAC) → `sim arp-claim off` → `sim ip-claim`(SALES-2 주소) → HQ-A1 스누핑(VLAN 10, Gi0/1 신뢰), 옵션 82 처리(HQ-A1에서 끄거나 HQ-D1에서 신뢰), 주소 갱신, DAI(Gi0/1 신뢰), Fa0/1~24 IP Source Guard, PRN-1 고정 바인딩 하나로 DAI·IP Source Guard 모두 통과 → 다시 시험.
- 확인: 세 시험이 막히고 로그가 남음(`%DHCP_SNOOPING-5-DHCP_SNOOPING_UNTRUSTED_PORT`, `%SW_DAI-4-DHCP_SNOOPING_DENY`, `%IPSG-4-DENY`), SALES-1·SALES-2 → SRV와 PRN-1 → 게이트웨이 ping 성공.
- 원상복구: 랩 다시 불러오기. 시험 단말의 동작은 저장되지 않는다.
- 엔진: 검증+(nh-03d-threat-sim-dhcp-arp; 다른 정답(HQ-D1 릴레이 정보 신뢰, IP Source Guard를 두 범위로)·오답 검사 `test/labs-threatsim.test.js`, 시나리오 단위 `test/engine-threatsim.test.js`)

## 채점
- nh-03a-dhcp-snooping-dai: `show`(스누핑·신뢰 포트·바인딩 3개·DAI·ARP ACL), `hostIp`(정상 서브넷), `config`(DAI 신뢰, NVR 포트 비신뢰), `ping`.
- nh-03b-ip-source-guard: `show`(`show ip verify source`의 Fa0/3 deny-all·Fa0/1 바인딩 주소, `show ip source binding`의 PRN-1 static), `config`(Fa0/3·Fa0/24 `ip verify source`, 업링크 absent), `ping`(DHCP PC 성공, SALES-3 expect false, 프린터 성공, SALES → 프린터 성공).
- nh-03d-threat-sim-dhcp-arp: `threatSim`(네트워크 사본에서 TH1의 dhcp-server, arp-claim 10.20.10.1, ip-claim(SALES-2 주소)이 막히는지), `show`(스누핑 VLAN·신뢰 포트, DAI 활성, PRN-1 static 바인딩), `config`(TH1 포트 비신뢰, DAI 신뢰, Fa0/1·Fa0/24 IP Source Guard, 업링크 absent), `hostIp`, `ping`.
- nh-03c-snooping-relay: `show`(스위치별 스누핑 VLAN 10,20·업링크 신뢰, 바인딩 2개, VLAN 10·20 DAI 활성), `config`(업링크 DAI 신뢰), `hostIp`(네 단말), `ping`(층·VLAN 건넘, 서버, 게이트웨이).

## 영상
- 강의편(약 10분): "출근했더니 모든 PC가 192.168.0.x" 훅 → DORA 경쟁을 시뮬레이션 모드로 재생 → 스누핑 신뢰 포트 → 옵션 82 함정(로그 한 줄) → ARP 위장 원리와 DAI 판정 순서 → IP Source Guard → 바인딩 하나가 세 기능에 쓰이는 도식 → 정리, 다음 편(ACL 심화) 예고.
- 실습편(약 10분): nh-03a 초기화 → PC의 엉뚱한 주소 확인 → 스누핑을 켜자 PC가 주소를 아예 못 받는 장면 → `show logging`으로 옵션 82 원인 확인 → 해결 → DAI를 켜자 NVR이 끊기는 장면과 ARP ACL → 채점 100%.

## 실제 장비와의 차이
- IP Source Guard는 일반 단말에 대해서는 단말 자신의 IP·MAC을 보호 포트에서 바인딩과 대조하는 것으로 근사한다(`src/engine/l2sec.js` arpInspect). 출발지를 바꾸는 것은 시험 단말의 `sim ip-claim`뿐이고, 이때는 IP 패킷의 출발지를 IP Source Guard만 본다(`sourceGuard`). 시험 단말의 ARP 위장(`sim arp-claim`)은 DAI만 판정한다.
- `ip dhcp snooping limit rate`는 시험 단말의 `sim dhcp-exhaust`(요청이 1초 안에 몰린 것으로 봄)에만 동작해 포트를 err-disabled(dhcp-rate-limit)로 내린다. 일반 단말의 DHCP와 DAI 속도 제한은 표시만 된다(`src/ios/show-l2sec.js` 30·75줄).
- 시험 단말의 가짜 DHCP 서버는 같은 VLAN의 정상 서버보다 먼저 응답하는 것으로 보고, 자기 서브넷의 .200부터 주소를 주며 게이트웨이·DNS로 자기 주소를 알린다. 받은 단말의 다른 네트워크행 패킷은 시험 단말이 전달하면서 기록한다(`src/engine/threat.js`).
- 스누핑 바인딩의 임대 시간은 86400초로 고정이다(`src/engine/l2sec.js` 20줄 `SNOOP_LEASE`).
- 불법 서버는 nh-03a에서는 서버 장비의 DHCP 서비스로, nh-03d에서는 시험 단말의 `sim dhcp-server`로 만든다. 둘 다 시뮬레이터 안의 표만 바꾸는 모델이다.

## 확인 문제 후보
- 스누핑을 켠 뒤 PC가 주소를 못 받을 때 볼 출력 두 개와 판단 순서를 쓰게 한다(목표 1, 2).
- 옵션 82 해결 방법 두 가지의 장단점을 서버가 여러 대인 경우로 비교하게 한다(목표 2).
- `show ip arp inspection vlan` 계수기를 주고 어느 판정에서 버려졌는지 읽게 한다(목표 3).
- 고정 주소 프린터를 DAI·IP Source Guard 아래에서 통신하게 하려면 무엇이 각각 필요한지 쓰게 한다(목표 3, 4).

## 참고 자료
- [1] RFC 2131 Dynamic Host Configuration Protocol (원고 쓸 때 URL 확인)
- [2] RFC 3046 DHCP Relay Agent Information Option (원고 쓸 때 URL 확인)
- [3] RFC 826 An Ethernet Address Resolution Protocol (원고 쓸 때 URL 확인)
- [4] Cisco, Catalyst Configuration Guide: DHCP Snooping, Dynamic ARP Inspection, IP Source Guard (원고 쓸 때 URL 확인)

## 열린 문제
- 시험 단말(2026-12-06)로 가짜 DHCP 서버, 게이트웨이 ARP 위장, 주소 도용을 재현한다(실습 3-4). DAI 로그와 피해 단말 출력을 시험 기록과 대조하는 원고 형식으로 바꿀지는 소유자가 정한다.
- 빈 곳: DAI 속도 제한의 동작, 일반 단말 DHCP의 스누핑 속도 제한.
- 랩 nh-03b, nh-03c는 2026-12-06에 썼다.

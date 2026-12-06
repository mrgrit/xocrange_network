# 5장. 보안 적용과 인수 시험

- 팩: ND 캠퍼스망 설계·구축 · 장 5 / 전체 5
- 선수: 4장, NB 6(ACL), NA 1(SSH 최소 설정)
- 시나리오: 서비스가 도는 물류센터 → 접근 계층 L2 보안, 관리 접근 제한, 사용자 VLAN 간 정책을 걸고, 1장 요구사항으로 만든 인수 시험표를 통과해 개통한다
- 분량 목표: 교재 약 34쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nd-05a-security) — 오답 검사 포함(`test/labs-b.test.js`). 옵션 82 동작은 엔진 있음(`test/l2sec.test.js` "option 82 from snooping breaks an IOS DHCP server …", "option 82 also hits an IOS relay agent"). 종합 평가는 검증+(nd-05b-final) — `test/labs-ndnf.test.js`에 다른 정답(같은 /22 안의 다른 주소 계획, 다른 HSRP 그룹 번호, `passive-interface default`)과 오답 4종(CORE-B가 VLAN 10을 가져감, CORE-B 창고 정책 누락, 포트 포워딩 누락, ADMIN 게이트웨이를 CORE-A 실제 주소로)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 장의 질문
다 지은 캠퍼스망을 어떤 보안 설정으로 잠그고, 요구사항대로 동작한다는 것을 무엇으로 보여 개통하는가?

## 학습 목표
1. 접근 포트에 포트 보안(최대 2, sticky, restrict)과 BPDU Guard를 걸고 출력으로 확인한다.
2. DHCP 스누핑과 DAI를 켜고, 스누핑이 넣는 옵션 82 때문에 릴레이가 요청을 버리는 문제를 두 가지 방법 중 하나로 푼다.
3. 관리 접속을 SSH와 관리 VLAN으로 제한하고, 허용·거부 양쪽을 시험한다.
4. 확장 이름 ACL로 WAREHOUSE VLAN에서 OFFICE·MGMT로 가는 트래픽을 막고 나머지는 허용한다.
5. 요구사항 문서를 인수 시험표(항목·명령·기대 결과·결과)로 바꾸고 종합 평가에서 설계부터 개통까지 혼자 한다.

## 새로 설명하는 개념
- 옵션 82와 릴레이 충돌: 스누핑 스위치가 giaddr 0인 요청에 옵션 82를 넣으면 릴레이 장비가 그 요청을 버린다는 것, 그리고 `ip dhcp relay information trust-all`(코어)과 `no ip dhcp snooping information option`(접근)의 차이.
- 관리 평면 분리: 장비 관리는 관리 VLAN에서만, SSH로만 받는다는 설계와 `access-class`의 위치(VTY).
- SVI ACL로 VLAN 간 정책: 정책을 사용자 VLAN의 SVI 들어오는 방향에 거는 이유와, HSRP 이중화 때문에 두 코어에 같은 ACL을 걸어야 한다는 것.
- 인수 시험 계획표: 요구사항 한 줄 → 시험 항목 → 실행 위치와 명령 → 기대 결과 → 실제 결과 → 판정. 허용 시험과 거부 시험을 짝으로 둔다는 것.
- 포트 보안·DHCP 스누핑·DAI 개요: 개념 색인상 처음 설명은 NH 2·NH 3이다. 이 장에서는 설정과 확인에 필요한 만큼만 쓴다(열린 문제 1).

## 준비와 완료 기준
- 준비: 랩 `nd-05a-security`(4장 정답 상태, PC 네 대는 SRV1 임대 주소 사용), 새 랩 `nd-05b-final`.
- 완료 기준: 주소를 다시 받은 뒤 ACC1·ACC2마다 스누핑 바인딩이 2개, ADMIN에서 다섯 스위치로 SSH가 되고 사용자 VLAN에서는 거부, PC-SU1·PC-SU2가 OFFICE·MGMT에 닿지 않으면서 WEB·인터넷은 그대로. `nd-05a-security` 채점 100%, 인수 시험표 작성, `nd-05b-final` 채점 100%.

## 절 구성
### 5.1 접근 포트 잠그기: 포트 보안과 BPDU Guard
ACC1·ACC2 Fa0/1-20에 포트 보안(최대 2, sticky, restrict)을 걸고, 세 접근 스위치의 access 포트에 BPDU Guard를 켠다. `show port-security interface fa0/1`의 Port Security·Violation Mode·Maximum MAC Addresses 칸과 running-config에 sticky 주소가 적히는 것을 읽는다. PortFast 포트 전역 기본값(`spanning-tree portfast bpduguard default`)과 인터페이스별 설정의 차이를 적는다.
- 핵심 개념: 포트 보안, sticky, 위반 모드 restrict, BPDU Guard
- 확인 명령: `show port-security interface fa0/1`, `show running-config interface fa0/11`
- 그림 후보: 화면 5-1 포트 보안 출력, 표 5-1 위반 모드 비교

### 5.2 DHCP 스누핑과 옵션 82
ACC1·ACC2에서 스누핑을 켜고 VLAN 10·20에 적용, 업링크만 신뢰 포트로 둔다. PC에서 `ipconfig /renew`가 실패하는 것을 먼저 보이고, 원인이 옵션 82임을 설명한 뒤 코어의 `trust-all` 또는 접근의 `no ip dhcp snooping information option` 중 하나로 푼다. `show ip dhcp snooping binding`의 Total number of bindings로 확인한다.
- 핵심 개념: 스누핑, 신뢰 포트, 바인딩 표, 옵션 82, giaddr
- 확인 명령: `show ip dhcp snooping`, `show ip dhcp snooping binding`
- 그림 후보: 도식 5-1 옵션 82가 붙은 DISCOVER가 코어에서 버려지는 흐름(시뮬레이션 모드), 화면 5-2 바인딩 표

### 5.3 DAI
VLAN 10·20에 Dynamic ARP Inspection을 켜고 업링크를 DAI 신뢰 포트로 둔다. 스누핑 바인딩이 DAI의 근거가 된다는 것을 보이고, PC-ST1 ↔ PC-ST2 `ping`이 그대로 되는지 확인한다.
- 핵심 개념: DAI, 바인딩 기반 ARP 검사, DAI 신뢰 포트
- 확인 명령: `show ip arp inspection vlan 10`, `show ip arp inspection interfaces`
- 그림 후보: 화면 5-3 DAI 상태 표

### 5.4 관리 접근 제한
다섯 스위치에 도메인 이름, 로컬 사용자, RSA 키, SSH 버전 2를 넣고 VTY 0-15를 로컬 로그인·SSH 전용으로 바꾼다. 표준 이름 ACL MGMT-ONLY를 VTY에 `access-class`로 걸고, ADMIN에서 SSH 허용, 텔넷 거부, PC-ST1에서 코어 SVI 주소로 SSH 거부를 짝으로 시험한다.
- 핵심 개념: SSH v2, login local, transport input ssh, access-class
- 확인 명령: `show ip ssh`, `show access-lists`, PC `ssh -l netadmin 10.80.99.2`
- 그림 후보: 표 5-2 관리 접근 허용·거부 시험 짝

### 5.5 VLAN 간 정책 ACL
확장 이름 ACL WAREHOUSE-POLICY(WAREHOUSE → OFFICE·MGMT 거부, 그 밖 허용)를 두 코어의 SVI 20 in에 건다. 한 코어에만 걸면 HSRP Active가 넘어갈 때 정책이 빠진다는 것을 3장 장애 시험과 연결하고, `show access-lists`의 일치 횟수로 어느 줄이 걸렸는지 읽는다.
- 핵심 개념: 확장 이름 ACL, SVI in 방향, 양쪽 코어 적용, 일치 횟수
- 확인 명령: `show access-lists WAREHOUSE-POLICY`, `show ip interface vlan 20`
- 그림 후보: 도식 5-2 정책이 걸리는 위치

### 5.6 인수 시험과 개통
1장의 요구사항 표를 인수 시험표로 바꾸고, 항목마다 실행 위치·명령·기대 결과를 적어 2~5장 결과로 채운다. 채점 100%와 인수 시험 통과의 차이(채점은 표본, 시험표는 요구사항 전부)를 적고, 모든 장비 `copy running-config startup-config`로 마감한다. 이어 종합 평가 `nd-05b-final`의 요구사항 문서를 소개한다.
- 핵심 개념: 인수 시험표, 허용·거부 짝, 설정 저장 마감
- 확인 명령: 2~5장 확인 명령 전체, `show startup-config`
- 그림 후보: 표 5-3 인수 시험표 양식

## 실습
### 실습 5-1 캠퍼스 보안 적용 (약 80분) — 랩 `nd-05a-security`
- 상황: 개통 전 보안 점검에서 접근 포트 무방비, 텔넷 허용, WAREHOUSE → OFFICE 통신이 지적됐다.
- 하는 일: ACC1·ACC2 콘솔에서 포트 보안·BPDU Guard·스누핑·DAI → 옵션 82 대처(코어 또는 접근) → PC 네 대 `ipconfig /renew` → 다섯 스위치 SSH·MGMT-ONLY → 두 코어에 WAREHOUSE-POLICY.
- 확인: `show ip dhcp snooping binding`, ADMIN·PC에서 SSH 허용·거부, PC-SU1 → PC-ST1 `ping` 실패, PC-SU2 → WEB `curl` 성공.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nd-05a-security).

### 실습 5-2 팩 종합 평가 (약 150분) — 검증+(nd-05b-final)
- 상황: 누리마켓 물류센터 2단계로 사무동·창고동 두 건물을 잇는 새 망을 개통한다. 장비 이름만 설정된 16대(CORE-A·CORE-B, 사무동 접근 OF-A1·OF-A2, 창고동 접근 WH-A1·WH-A2, EDGE, 단말·서버 7대, 통신사 ISP·INET)와 요구사항 문서, 배정 블록 10.80.128.0/22만 받는다.
- 요구사항 문서가 정하는 것: VLAN 번호와 이름(10 OFFICE 300, 20 WAREHOUSE 120, 99 MGMT 25, 100 SERVER 20, 999 NATIVE), 코어 역할(VLAN 10·99는 CORE-A, 20·100은 CORE-B가 STP 루트이자 HSRP Active), 서비스(SRV의 DHCP·DNS·NTP·Syslog, PAT, 웹 포트 포워딩), 보안(포트 보안, DHCP 스누핑, MGMT VLAN에서만 SSH, 창고 → 사무·관리 차단). 서브넷 위치와 주소, HSRP 그룹 번호는 학습자가 정한다.
- 하는 일: 주소 계획표·포트 배정표 작성 → L2 → L3·HSRP·OSPF → 서비스 → 보안 → 인수 시험표 → 망 장비 7대 저장.
- 확인: 학습자의 인수 시험표 전 항목. 코어 한 대 고립은 CORE-A의 포트를 모두 내려 시험하고 원상복구한다.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nd-05b-final). 단말이 HSRP 가상 게이트웨이를 쓰는지는 `failover`(CORE-A 전체 고립 뒤 통신)로 확인한다(열린 문제 2 우회).

## 채점
- `nd-05a-security`(100점, 다섯 영역): 포트 보안(`show` port-security 3건, `config` sticky·BPDU Guard 4건), 스누핑(`show` VLAN·신뢰·바인딩 6건, `hostIp` 재임대 2건), DAI(`show` 2건, `config` 신뢰 2건, `ping`, `tcp`), 관리(`remote` ssh 5건, `remote` expect false 3건, `config` vty·SSH v2 2건), 정책(`ping` expect false 2건, `tcp`·`ping` 허용 3건, `config` SVI 20 적용 2건).
- `nd-05b-final`(82점, 61항목, 여섯 영역, 시작 7.3%): OUTLINE 2절 표. 주소는 `subnet`(first 없이)·`noOverlap`, 단말은 `hostIp`(dhcp, 서브넷은 학습자 설계라 지정하지 않음)와 `ping`의 `toHost`, 이름 해석과 NTP 기준은 배정 블록 안 주소면 맞는 정규식, 이중화는 `show` standby brief 5건과 `failover`(CORE-A 전체 고립 → PC-OF1 → SRV·INET, ADMIN → WEB), 마감은 `saved` 7건.

## 영상
- 강의편(약 10분): 훅 — 스누핑을 켜고 `ipconfig /renew`를 하자 PC가 "DHCP request failed."와 함께 169.254 주소로 떨어지는 장면 → 옵션 82가 붙는 위치 도식 → 두 해결법 비교 슬라이드 → 관리 평면 분리 도식 → 정책 ACL을 한 코어에만 건 상태에서 HSRP가 넘어가면 정책이 빠지는 시뮬레이터 장면 → 인수 시험표 양식 → 교훈 "막은 것도 시험해야 막힌 것이다" → 팩 마무리와 종합 평가 예고.
- 실습편(약 10분): 랩 불러오기(초기화) → 포트 보안·스누핑 입력 → `ipconfig /renew` 실패 → 원인 추적(`show ip dhcp snooping`, 코어 쪽) → `trust-all`로 해결, 바인딩 2개 → SSH 허용·거부 짝 시험 → 정책 ACL → 채점 100% → 종합 평가 요구사항 문서 첫 화면.

## 실제 장비와의 차이
- 옵션 82 충돌은 실제 IOS와 같은 방식으로 재현된다(`test/l2sec.test.js` 두 시험). 원고에서는 해결법 두 가지를 모두 보인다.
- 공격 단말(가짜 DHCP 서버, ARP 위장)이 엔진에 없어(`docs/content-pack-estimate.md` 4절 우선 1) 스누핑·DAI의 차단 효과는 이 장에서 보이지 않는다. 원고는 정상 동작이 깨지지 않는 것과 바인딩 표까지 쓰고, 차단 효과는 NH 3으로 넘긴다.
- RSA 키 생성은 설정 한 줄(`crypto key generate rsa modulus 1024`)로 받는다(`labs/lib/campus.mjs` STAGE4). 실제 장비의 대화형 확인 문구가 나오는지는 원고 쓸 때 확인한다.

## 확인 문제 후보
- 스누핑을 켠 뒤 PC가 169.254 주소를 받았다. 확인할 명령 세 개를 순서대로 쓰고 원인을 고른다.
- `trust-all`과 `no ip dhcp snooping information option`의 차이를 설정 위치와 영향 범위로 비교한다.
- WAREHOUSE-POLICY를 CORE1에만 걸었을 때 정책이 빠지는 조건을 쓴다.
- 인수 시험표에서 "관리 접속은 관리 VLAN에서만"을 허용 시험 1개와 거부 시험 2개로 바꾼다.
- `show port-security interface` 출력에서 위반 모드와 최대 주소 수를 읽는다.

## 참고 자료
- [1] RFC 3046, DHCP Relay Agent Information Option. https://www.rfc-editor.org/rfc/rfc3046
- [2] RFC 4253, The Secure Shell (SSH) Transport Layer Protocol. https://www.rfc-editor.org/rfc/rfc4253
- [3] Cisco, Catalyst 스위치 DHCP Snooping·Dynamic ARP Inspection 설정 안내 (원고 쓸 때 URL 확인)
- [4] Cisco, Port Security 설정 안내 (원고 쓸 때 URL 확인)

## 열린 문제
1. 포트 보안·스누핑·DAI·SSH는 개념 색인상 NH 2·NH 3·NF 6에서 처음 설명한다. 교재 2권(ND)이 3권(NF·NH)보다 앞이므로 ND에서 개요를 설명할지 정한다(OUTLINE 7절 5).
2. 종합 평가는 주소를 학습자가 정한다. `hostIp`의 `gwIface`는 게이트웨이가 인터페이스 실제 주소인지 보므로(`src/grader/index.js:157-165`) HSRP 가상 주소를 쓰는 단말을 채점하지 못한다. 가상 주소를 아는 검사가 있어야 한다. 지금은 `failover`로 CORE-A를 통째로 고립시킨 뒤 단말 통신을 보는 방식으로 대신한다(실제 주소를 게이트웨이로 쓴 단말은 이 항목만 실패).
3. `subnet`의 `first`는 HSRP 관례와 맞지 않아 종합 평가에서는 쓰지 않는다(`src/grader/index.js:69`).
4. 인수 시험표는 자동 채점하지 않는다. 제출물 양식과 사람 채점 기준을 정해야 한다.

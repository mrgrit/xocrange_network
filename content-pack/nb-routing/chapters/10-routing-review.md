# 10장. 라우팅·서비스 종합

- 팩: NB 라우팅과 IP 서비스 · 장 10 / 전체 10
- 선수: NB 1~9장, NA 1장(SSH, 스위치 관리 SVI), NA 4·5장(VLAN, 트렁크, router-on-a-stick)
- 시나리오: 누리마켓 n2 완성. 요구사항 문서만 보고 본사 경계·분배와 부산 지사를 처음부터 다시 짓는다
- 분량 목표: 교재 약 28쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nb-10a-skills-assessment), 검증+(nb-10b-routing-security-assessment, test/labs-b.test.js 59~65행 오답 7종, test/labs-b-alt.mjs 363행 다른 정답), 검증+(nb-10c-n2-assessment, test/labs-nb.test.js 다른 정답 1종·오답 4종)

## 장의 질문
요구사항 문서 한 장을 받았을 때, 무엇부터 표로 옮기고 어떤 순서로 설정하고 무엇으로 끝났다고 판단하는가?

## 학습 목표
1. 요구사항 문서를 주소표, VLAN 표, 경로 표, NAT 규칙, ACL 정책 표로 옮긴다.
2. 계층 순서(2계층 → 주소 → 라우팅 → 주소 배정 → 주소 변환 → 필터 → 원격 관리 → 저장)로 구축 계획을 세우고 그 이유를 설명한다.
3. 영역별 확인 점검표(명령과 기대 출력)를 만들어 구축 결과를 스스로 검증한다.
4. 제한 시간 안에서 배점과 의존 관계를 보고 작업 순서를 조정한다.

## 새로 설명하는 개념
- 없음. 이 장은 1~9장과 NA의 개념을 조합하는 설계·구축·검증 절차를 다룬다(구축 계획서, 확인 점검표). 변경 관리와 문서화의 정식 절차는 NF 7장으로 넘긴다.

## 준비와 완료 기준
- 준비: 1~9장 완료. 랩 `nb-10a-skills-assessment`, `nb-10b-routing-security-assessment`, 누리마켓 n2 종합 랩.
- 완료 기준: 세 랩 중 학습자가 고른 두 개(교재 권장: `nb-10b`과 누리마켓 n2 종합)에서 채점 100%. 학습자가 쓴 확인 점검표의 모든 항목이 통과한다.

## 절 구성
### 10.1 요구사항을 표로 옮기기
`nb-10a`의 지문을 예로 문장마다 어느 표로 가는지 표시하고, VLAN 표·주소표·경로 표(누가 무엇을 어떻게 배우는가)·NAT 규칙 표·ACL 정책 표를 완성한다. "ISP는 사설 대역 경로를 갖지 않는다" 같은 조건 문장이 NAT 필요성으로 이어지는 식으로, 조건에서 설정 항목을 끌어내는 판단을 연습한다.
- 핵심 개념: 요구사항 분해, 설계 표
- 확인 명령: 없음(설계 단계)
- 그림 후보: 표 10-1 요구사항 문장 → 설계 표 대응 예, 도식 10-1 `nb-10a` 구성도(주소 포함)

### 10.2 구축 순서와 그 이유
2계층(VLAN·트렁크)부터 시작해 주소 → 라우팅 → DHCP → NAT → ACL → SSH·VTY 제한 → 저장의 순서를 정하고, 순서가 바뀌면 생기는 문제(라우팅 전에 DHCP 릴레이를 시험하면 실패, ACL을 먼저 걸면 확인 ping도 막힘, VTY 제한을 먼저 걸면 원격 작업이 끊김)를 사례로 든다. 장비마다 바꾸기 전에 `show running-config`를 남기고, 한 영역을 끝낼 때마다 확인한다는 절차를 쓴다.
- 핵심 개념: 의존 관계, 영역별 확인, 백업 후 변경
- 확인 명령: `show running-config`, `copy running-config startup-config`
- 그림 후보: 도식 10-2 구축 순서와 의존 관계

### 10.3 확인 점검표
영역마다 확인 명령과 기대 출력을 한 줄씩 쓰는 점검표 양식을 만든다(예: "DIST `show ip ospf neighbor` → EDGE FULL", "PC-L1 → PRN ping 실패"). 허용과 차단을 둘 다 시험해야 ACL이 맞게 걸렸다고 판단할 수 있다는 점, ping 표(출발지 × 목적지)로 통신 정책을 한눈에 검증하는 방법을 다룬다.
- 핵심 개념: 확인 점검표, 허용·차단 쌍 시험, ping 표
- 확인 명령: 1~9장의 `show` 명령, PC `ping`·`tracert`·`nslookup`·`telnet`·`ssh -l`
- 그림 후보: 표 10-2 점검표 양식, 표 10-3 ping 표 예

### 10.4 빈 장비로 지점망 짓기
`nb-10a`를 계획 → 구축 → 확인 순서로 푼다. NA에서 배운 router-on-a-stick·관리 SVI와 이 팩의 OSPF·DHCP·PAT·이름 확장 ACL·SSH가 한 랩에 모이는 지점을 짚고, LAB-FILTER를 어느 하위 인터페이스에 어느 방향으로 거는지 6장의 원칙으로 판단한다. 실수하기 쉬운 곳(DHCP 제외 범위 `.1`~`.10`, OSPF passive 하위 인터페이스, SSH만 허용하면 텔넷이 막혀야 함)을 정리한다.
- 핵심 개념: 영역 조합, 원칙의 재적용
- 확인 명령: `show ip nat translations`(EDGE), `show ip dhcp binding`(DIST)
- 그림 후보: 화면 10-1 `nb-10a` 채점 결과 화면

### 10.5 시간 제한 평가 풀기
`nb-10b`의 배점 표를 보고 영역별 점수와 의존 관계(주소 → OSPF → 기본 경로 전파 → NAT 확인)로 작업 순서를 정한다. 점대점 네트워크 유형, 참조 대역폭 1000, NAT 풀 PAT처럼 앞 장 실습과 값이 다른 곳을 지문에서 먼저 표시하는 읽기 방법을 다룬다. 남은 시간에 점검표를 돌려 놓친 항목을 찾는다.
- 핵심 개념: 배점과 의존 관계, 지문 표시, 시간 배분
- 확인 명령: `show ip ospf interface GigabitEthernet0/2`(Network Type), `show ip route 10.20.30.0`(metric)
- 그림 후보: 표 10-4 `nb-10b` 영역별 배점과 권장 순서

### 10.6 누리마켓 n2 완성과 다음 팩
누리마켓 n2 종합 랩의 요구사항 문서로 1~8장에서 키운 망을 처음부터 다시 짓는다. 완성한 n2가 NF(운영)·NG(장애)·NH(보안) 팩의 출발점이 된다는 것을 구성도로 보이고, 각 팩이 이 망에서 무엇을 하게 되는지 한 줄씩 예고한다.
- 핵심 개념: 시나리오 n2, 다음 팩과의 연결
- 확인 명령: `show running-config`, `show startup-config`
- 그림 후보: 도식 10-3 누리마켓 n2 완성 구성도(본사·부산·ISP, 주소 포함)

## 실습
### 실습 10-1 종합 실기 평가: 지점 네트워크 구축 (약 90분) — 랩 `nb-10a-skills-assessment`
- 상황: 새로 문을 여는 누리마켓 부산 물류센터 지사의 네트워크를 빈 장비로 구축한다.
- 하는 일: (SW1·SW2) VLAN·access 포트·트렁크·관리 SVI → (DIST) 하위 인터페이스, DHCP 풀, OSPF와 passive, LAB-FILTER, SSH와 VTY ACL → (EDGE) 주소, 기본 경로, OSPF 기본 경로 전파, PAT → PC를 DHCP로.
- 확인: 모든 PC의 DHCP 주소와 INET ping, LAB PC → PRN 차단·ADMIN → PRN 허용, ADMIN만 DIST SSH, EDGE `show ip nat translations`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nb-10a-skills-assessment).

### 실습 10-2 실기 평가 3: OSPF·ACL·NAT (약 90분) — 랩 `nb-10b-routing-security-assessment`
- 상황: 제한 시간 90분의 평가. 누리마켓 본사의 경계·분배 라우터 세 대를 구성한다. 호스트 이름·PC 주소·스위치·ISP는 설정되어 있다.
- 하는 일: (R1·R2·R3) 주소와 DCE `clock rate` → OSPF(프로세스 10, 라우터 ID, passive, 참조 대역폭 1000, R1–R3 점대점) → (R2) 기본 경로 전파 → (R2) 정적 NAT와 풀 PAT → (R2·R3) VTY ACL, 표준 ACL 10, 확장 ACL LAN30-IN.
- 확인: R1·R3의 `O*E2`, PC → INET, INET → `203.0.113.5` ping·HTTP, PC-12 → WEB 차단, PC-31 → WEB HTTP만, PC-11만 R2 텔넷.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-10b-routing-security-assessment).

### 실습 10-3 누리마켓 n2 종합 (약 120분) — 랩 `nb-10c-n2-assessment`
- 상황: 본사와 부산 물류센터의 장비를 교체하게 되어 설정이 비었다. 요구사항 문서(주소 계획, 부서 VLAN, 인터넷·지사 연결, 손님 격리, 이중화)만 남아 있다.
- 토폴로지: n2 전체(`HQ-R1`, `HQ-D1`, `HQ-D2`, `HQ-A1`, `BS-R1`, `ISP1`, `INET`, 부서·손님·관리·부산 PC, 사내 웹 서버). 케이블은 연결되어 있다.
- 시작 상태: `ISP1`·`INET`은 설정되어 있다(CHAP 사용자, 공인 블록 경로 포함). 접근 스위치 `HQ-A1`·`BS-A1`은 설정이 끝났고, `HQ-D1`·`HQ-D2`에는 2계층 설정(VLAN, 트렁크, VLAN별 STP 루트)만 있다(2계층은 NA 범위). `HQ-R1`·`BS-R1`은 호스트 이름만 있다. 부서 PC는 DHCP, `WEB-HQ`·PC-99·부산 PC는 고정 주소다.
- 하는 일: 설계 표 작성(주소·경로·NAT·ACL) → `HQ-D1`·`HQ-D2` SVI와 HSRP → 본사 OSPF와 기본 경로 전파 → `HQ-R1` DHCP 풀과 SVI 릴레이 → `HQ-R1` PAT와 포트 포워딩 → `BS-R1` PPP CHAP·PAT·GRE 터널·OSPF → 손님 VLAN ACL과 VTY 제한 → 점검표 실행 → 네 장비 저장.
- 확인: OUTLINE.md 3절의 점검 영역 전부. 지문의 점검표에는 "풀을 다 만든 뒤 PC에서 `ipconfig /renew`"를 넣었다(풀을 만드는 도중에 받은 임대는 갱신 전까지 옛 옵션으로 남는다. 시뮬레이터에는 임대 시간이 흐르지 않아 자동 갱신이 없다).
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-10c-n2-assessment, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거는 1~8장 누리마켓 랩과 같다. 이중화·릴레이·손님 격리의 넘김은 `failover` 검사 5개로 채점한다.

## 채점
- nb-10a-skills-assessment: `vlan`, `trunk`, `ping`(관리 주소, VLAN 간, INET), `hostIp`(PC DHCP), `show`(첫 임대 `.11`, PAT 항목), `ospfNeighbors`, `route`(DIST `O*E2`), `ping` expect false(LAB → STAFF), `config`(LAB-FILTER 위치), `remote`(ADMIN SSH 허용, 다른 VLAN SSH 거부, 텔넷 거부). 22항목 37점.
- nb-10b-routing-security-assessment: 영역 5개(주소, OSPF, 기본 경로, NAT, ACL) 40항목. `show`·`config`·`ping`·`ospfNeighbors`·`route`·`tcp`·`remote` 사용. 배점 표는 랩 지문에 자동으로 붙는다(`labs/lib/util.mjs` `scoreTable`).
- nb-10c-n2-assessment: OUTLINE.md 3절의 표. 57항목 100점, 영역 여섯 개(본사 라우팅 22, 주소·인터넷 서비스 22, 이중화 15, 보안 14, 부산 지사 19, 저장 8). `ospfNeighbors`, `route`, `show`(OSPF 경로·DHCP 임대·NAT 항목·HSRP 상태·LCP·`tracert`), `hostIp`, `ping`(허용·차단), `tcp`, `remote`, `iface`, `config`, `failover`, `saved`. 배점 표는 `scoreTable`(`labs/lib/util.mjs`)로 지문에 붙였고, 표와 검사가 맞는지 시험이 확인한다.

## 영상
- 강의편(약 10분): 훅 "요구사항 문서 한 장, 장비 네 대, 120분. 어디서부터 칠 것인가"(15초) → 요구사항 문장을 설계 표로 옮기는 장면 → 구축 순서 도식과 순서가 틀렸을 때의 사고 두 가지(ACL 먼저 → 확인 ping 막힘, VTY 제한 먼저 → 원격 끊김) → 점검표 양식 → ping 표로 정책 검증 → n2 완성 구성도 → 정리: "표로 옮기고, 순서대로 짓고, 허용과 차단을 둘 다 시험한다" → 다음 팩 예고(이 망을 매일 운영하는 NF).
- 실습편(약 10분): `nb-10b` 초기화 → 지문에 앞 장과 다른 값 표시 → 영역별 구축을 압축 편집(주소·OSPF는 빨리 감기, 점대점·NAT 풀·ACL 위치는 실시간) → 기본 경로 전파를 빠뜨려 NAT 확인이 실패하는 장면 → 되감기 → 점검표 실행 → 채점 100% → 누리마켓 n2 종합 랩의 요구사항 문서 화면 → 다음 팩 예고.

## 실제 장비와의 차이
- 1~9장의 차이가 모두 해당한다. 종합 평가에서 특히 드러나는 것: 직렬 `clock rate` 없이도 회선이 올라옴(`nb-10b`은 `config` 검사로 따로 채점), 수렴·넘김이 즉시 일어나 작업 직후 바로 확인해도 결과가 나옴, `debug` 출력이 OSPF 인접 외에는 없음.
- 저장 검사 `saved`는 running-config와 startup-config의 줄 비교다(`src/grader/index.js` saved). 실제 장비의 `copy running-config startup-config` 결과와 같은 판단이다.

## 확인 문제 후보
- 요구사항 문장 다섯 개를 주고 각각이 어느 설계 표의 어느 칸이 되는지 쓰게 한다(목표 1).
- 구축 순서 두 가지를 주고 어느 쪽이 왜 안전한지 쓰게 한다(목표 2).
- 손님 VLAN 격리 요구에 대한 확인 점검표 항목을 허용·차단 쌍으로 쓰게 한다(목표 3).
- `nb-10b` 배점 표에서 30분이 남았을 때 우선할 영역과 이유를 쓰게 한다(목표 4).

## 참고 자료
- [1] RFC 1812 Requirements for IP Version 4 Routers. https://www.rfc-editor.org/rfc/rfc1812
- [2] RFC 2328 OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328
- [3] RFC 3022 Traditional IP Network Address Translator (Traditional NAT). https://www.rfc-editor.org/rfc/rfc3022
- [4] Cisco, Cisco IOS Configuration Fundamentals Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
- 영상 규칙: SERIES.md 4절은 "실습편은 실습 하나를 처음부터 끝까지 녹화"라고 하지만 이 장의 실습은 90~120분이다. 10분 실습편에 담으려면 압축 편집이 필요하다. 종합 장에 한해 "점검·실수·채점 장면 위주의 압축 편집"을 허용할지 소유자 결정.
- `nb-10a`는 스위치 2계층(VLAN·트렁크·관리 SVI)까지 묻는다. NB 종합에 NA 범위가 섞이는 것은 의도로 보이며, 이 장의 선수에 NA 1·4·5장을 적었다.
- `nb-10a`·`nb-10b`의 SSH·로컬 사용자·VTY ACL은 색인상 NF 6장이다(6장 열린 문제 참조).
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-10c-n2-assessment`). 영역별 정답은 1~8장 누리마켓 랩의 정답에서 모았다. 120분은 기능경기 4시간 과제(NE)보다 짧은 연습 단계로 둔다.
- 채점 빈 곳: HSRP 넘김·플로팅 경로 같은 "고장 뒤 상태"를 종합 평가에서 묻지 못한다(OUTLINE.md 7절 1순위).

# E-01. 사내 네트워크 구축

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 1 / 전체 12
- 전제 팩: NA 1·4·5·6·7, NB 3·4·5. SSH·포트 보안은 NA 1 최소 설정과 NH 2를 가정한다
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간. 보유 랩은 120분판이므로 4시간판 확장 항목을 함께 제안한다
- 엔진: 검증(skills-2026-campus) — `test/labs.test.js`의 기본 세 검사만 있고 다른 정답·오답 검사는 없다
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
빈 스위치·라우터만 놓인 사무실에서 부서 VLAN부터 인터넷 연결과 원격 관리 제한까지, 정해진 순서와 주소로 한 번에 세우는 능력.

## 학습 목표
1. 과제 문서의 요구사항 9개를 번호 붙은 작업 목록과 설계표(VLAN·주소·경로)로 바꾼다.
2. VTP 서버·클라이언트, 트렁크, LACP, STP 루트를 요구대로 세우고 출력으로 확인한다.
3. L3 스위치 SVI·라우티드 포트·DHCP 릴레이와 라우터 DHCP 풀·OSPF·PAT를 이어 모든 PC가 주소를 받고 인터넷 이름으로 `ping`되게 한다.
4. SSH 전용·관리 VLAN 전용 접근과 포트 보안을 걸고 허용·거부를 시험한다.
5. 4시간 안에 영역별 시간 상한을 지키고 마지막에 자가 채점표를 채운다.

## 새로 설명하는 개념
- 없음. 모든 기술은 전제 팩에서 설명했다. 이 과제에서 처음 다루는 것은 과제 문서를 작업 목록으로 바꾸는 절차와 시간 배분이며, 해설 1편과 함께 쓴다.

## 준비와 완료 기준
- 준비: 랩 `skills-2026-campus`. ISP 라우터와 WEB(8.8.8.8)은 구성되어 있고 수정 금지. PC 네 대는 DHCP로 설정되어 있다.
- 완료 기준: 모든 PC가 DHCP 주소를 받고 `www.skills.kr`로 `ping`, SRV1 → R1 SSH 성공, PC1 → R1 SSH 거부. 채점 100%(120분판 52점 만점).

## 과제 구성
- 토폴로지: 12대. ISP, R2, R1, MLS1(L3 스위치), SW1·SW2, PC1~4, SRV1, WEB. ISP–R2 직렬(Se0/1/0), R2–R1–MLS1 이더넷, MLS1 Fa0/1·Fa0/2 ↔ SW1·SW2 Gi0/1, SW1–SW2 Fa0/23-24.
- 요구사항 요지: (1) VLAN 10 SALES·20 ENG·99 MGMT, VTP 도메인 SKILLS·암호, SW1 서버·SW2 클라이언트, access 포트 범위 (2) 업링크 트렁크, SW1–SW2 LACP Po1, MLS1이 VLAN 1·10·20·99 루트 (3) MLS1 ip routing·SVI·Gi0/1 라우티드 포트·릴레이 (4) R1 주소, DHCP 풀 두 개(.1~.9 제외), SSH v2·관리 VLAN 전용 (5) R1·R2·MLS1 OSPF, 사용자 VLAN passive (6) R2 기본 경로·전파·PAT (7) SRV1 주소와 DNS 레코드 (8) SW1 포트 보안 (9) 모든 PC DHCP와 이름 `ping`.

## 과제 읽기
요구사항을 장비 단위로 다시 묶고, 장비 사이 의존(릴레이는 R1까지 경로가 있어야, 이름 `ping`은 DNS·PAT·기본 경로가 모두 있어야 성공)을 화살표로 표시한다. "MLS1은 VTP를 어떻게 두는가"처럼 문서에 없는 결정은 따로 적고 근거를 단다(보유 정답은 transparent에 VLAN을 직접 만든다). 채점 문구가 무엇을 볼지 예상해 확인 명령을 옆에 적는다.

## 설계(주소·VLAN·경로 표)
- VLAN 표: 10 SALES(Fa0/1-10), 20 ENG(Fa0/11-19), 99 MGMT(Fa0/20), 트렁크 SW1·SW2 Gi0/1, Po1.
- 주소 표: VLAN 10·20·99는 192.168.v.0/24 게이트웨이 .1(MLS1 SVI), MLS1–R1 10.0.1.0/30, R1–R2 10.0.12.0/30, R2–ISP 203.0.113.0/30, SRV1 192.168.99.100.
- 경로 표: OSPF 영역 0(R1·R2·MLS1), R2 정적 기본 경로 → 203.0.113.2와 `default-information originate`, MLS1에는 O*E2로 들어옴.

## 풀이 단계

| 순서 | 영역 | 4시간판 시간 | 120분판 시간 | 하는 일 |
|---|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 10분 | 작업 목록, 의존 화살표, 확인 명령 |
| 2 | L2 | 50분 | 30분 | SW1 VTP 서버·VLAN, SW2 클라이언트, access 포트, 트렁크, Po1, MLS1 루트 |
| 3 | L3 | 40분 | 25분 | MLS1 SVI·라우티드 포트, R1·R2 주소, OSPF와 passive |
| 4 | 서비스 | 40분 | 25분 | R1 DHCP 풀·제외, MLS1 릴레이, R2 기본 경로·PAT, SRV1 DNS |
| 5 | 보안 | 30분 | 15분 | R1 SSH·access-class, SW1 포트 보안 |
| 6 | 4시간판 확장 | 30분 | — | 아래 「열린 문제 1」의 추가 요구 |
| 7 | 자가 채점·저장 | 20분 | 10분 | 대조표, 허용·거부 짝 시험, `copy running-config startup-config` |
| 8 | 예비 | 10분 | 5분 | |

## 자가 채점
요구사항 번호마다 확인 명령과 기대 결과를 적는다: SW2 `show vlan brief`에 ENG가 VTP로 들어옴, SW1 `show etherchannel summary`에 `Po1(SU) LACP`, MLS1 `show spanning-tree vlan 10`에 This bridge is the root, R1 `show ip ospf neighbor` 2개, MLS1 `show ip route`에 `O*E2`, PC `ipconfig`, PC `ping www.skills.kr`, R2 `show ip nat translations`, SRV1·PC1에서 `ssh -l admin 10.0.1.1` 허용·거부, SRV1 `telnet 10.0.1.1` 거부. 허용 시험과 거부 시험을 짝으로 한다.

## 해설 요점
- VTP 클라이언트는 도메인·암호가 같고 트렁크가 올라와야 VLAN을 받는다. Po1을 트렁크로 만들기 전에는 SW2에 VLAN이 보이지 않는다.
- MLS1을 transparent로 두면 VLAN을 직접 만들어야 SVI가 올라온다. 트렁크 전에 `switchport trunk encapsulation dot1q`가 필요하다.
- 릴레이 요청에 대한 R1의 응답은 192.168.x로 돌아가야 하므로 R1이 OSPF로 사용자 서브넷을 배워야 한다. 사용자 VLAN은 passive지만 광고는 된다.
- `access-class`는 VTY에 건다. SRV1이 VLAN 99에 있어 허용되고 PC1은 거부된다.
- 포트 보안 범위 Fa0/1-19에는 VLAN 20 포트도 들어간다.

## 실습
### 과제 E-01 (120분, 4시간판 제안) — 랩 `skills-2026-campus`
- 상황: 지방기능경기 모의과제. 사내 네트워크를 처음부터 구축한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(skills-2026-campus).

## 채점
- `skills-2026-campus`(17항목 52점): `show` VLAN 이름, `vlan` VTP로 받은 VLAN 20 ENG·access 포트, `trunk` SW1 Gi0/1, `show` Po1 LACP, `stpRoot` MLS1 VLAN 10, `ospfNeighbors` R1 2개, `route` MLS1 O*E2, `hostIp` PC1·PC4 DHCP, `show` PC1 → 192.168.20.11 ping, `show` PC2 이름 ping, `show` R2 PAT, `remote` SSH 허용·거부·텔넷 거부, `config` SW1 포트 보안.
- 4시간판 추가 제안: `stpRoot` VLAN 1·20·99, `config` DHCP 제외 범위, `show` SW1 VTP 모드·도메인, `config` SW1 Fa0/11 포트 보안, `hostIp` PC2·PC3, `saved` 전 장비, 그리고 확장 요구 항목. 100점으로 다시 배분한다.

## 영상
- 과제 풀이편(약 15분): 훅 — 마지막 확인에서 `www.skills.kr` ping이 실패하는 화면 → 과제 문서를 작업 목록과 의존 화살표로 바꾸는 장면 → L2 빠르게(SW2에 VLAN이 안 들어오는 실수와 트렁크 해결) → L3·서비스(릴레이와 R1 경로) → 보안(SSH 허용·거부 짝) → 자가 채점표 채우기 → 채점 결과 → 다음 과제(지사 연결) 예고.

## 실제 장비와의 차이
- R2–ISP 직렬 링크의 `clock rate`는 ISP 쪽에 이미 있다(랩 build). 시뮬레이터는 DCE 쪽에 `clock rate`가 없어도 기본으로는 링크를 올린다(`src/engine/l2.js:56-59`, `strictClockRate` 옵션을 켤 때만 검사). 대회 환경에서는 DCE 쪽 `clock rate`를 빠뜨리면 링크가 내려갈 수 있으므로 풀이집은 `show controllers serial0/1/0`(`src/ios/cli.js:204`)으로 DCE 쪽을 확인하게 쓴다.
- 수렴이 즉시 일어난다(`src/network.js:136-148`). 대회 환경에서는 트렁크·STP·OSPF가 올라오기를 기다린 뒤 확인해야 한다.

## 확인 문제 후보
- SW2 `show vlan brief`에 VLAN 10·20이 없다. 확인할 명령 세 개와 가능한 원인을 쓴다.
- PC가 169.254 주소를 받았다. MLS1과 R1에서 각각 무엇을 확인하는가?
- R1의 `access-class 10 in`을 인터페이스에 `ip access-group`으로 걸면 무엇이 달라지는가?
- 4시간 중 L2에 70분을 썼다. 남은 시간 배분을 다시 짜 본다.

## 참고 자료
- [1] 마이스터넷, IT네트워크시스템 직종 설명서(2024 개정). https://meister.hrdkorea.or.kr/uploads/jobMenual/N_337_IT%EB%84%A4%ED%8A%B8%EC%9B%8C%ED%81%AC%EC%8B%9C%EC%8A%A4%ED%85%9C.pdf
- [2] 마이스터넷, 시행자료·공개과제 게시판. https://meister.hrdkorea.or.kr/sub/3/6/4/informationSquare/enforceData.do
- [3] RFC 2131, Dynamic Host Configuration Protocol. https://www.rfc-editor.org/rfc/rfc2131
- [4] RFC 2328, OSPF Version 2. https://www.rfc-editor.org/rfc/rfc2328

## 열린 문제
1. 4시간판 확장: 장비 기본 보안(호스트 이름, enable secret, 콘솔 암호, 배너, `service password-encryption`)을 전 장비에, SRV1로 NTP·Syslog, SW2 포트 보안, 전 장비 설정 저장을 추가하는 안. 소유자 결정(OUTLINE 9절 3).
2. `intervlan` 검사는 PC1에서 고정 주소 192.168.20.11로 `ping`한다(`labs/src/skills-2026-campus.mjs` checks). 이 주소는 임대 순서에 따라 PC2나 PC4가 받으므로 `ping`의 `toHost`(`src/grader/index.js:47-50`)로 바꾸는 것이 안전하다.
3. 다른 정답·오답 검사가 없다. `test/labs-b-alt.mjs` 방식의 다른 정답(예: MLS1을 VTP 클라이언트로 두는 풀이)과 핵심 설정을 뺀 오답을 더해 검증+로 올린다.
4. 과제 지문에 "MLS1은 VLAN 1,10,20,99 루트"라고 했지만 채점은 VLAN 10만 본다. 4시간판에서 맞춘다.

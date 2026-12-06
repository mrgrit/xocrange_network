# 6장. 원격 관리: SSH·로컬 AAA·VTY 제한

- 팩: NF 네트워크 일상 운영 · 장 6 / 전체 8
- 선수: NA 1(SSH 기본 설정, na-01a), NB 6(표준 ACL·`access-class`, nb-06b), NF 5(관리 VLAN 99 주소표)
- 시나리오: 누리마켓 n2 → 모든 장비가 관리 VLAN 99 주소로만, OPS-PC·NOC-SRV에서만, SSH v2와 로컬 계정으로만 접속을 받는다
- 분량 목표: 교재 약 16쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 엔진 있음(test/scenario.test.js 'SSH login from PC', test/mgmt.test.js 'AAA: TACACS+ server and ssh login'·'CLI extras: ... privilege levels', test/labs-a.test.js 'access-class out is kept apart from in', 커밋 54ab2e9에서 시뮬레이터로 확인: PC에서 라우터 루프백 주소로 `ssh -l netops` 권한 15 진입, access-class 밖 주소 거부, `transport input ssh` 뒤 텔넷 거부) / 검증+(nf-06a-ssh-mgmt-access) — `test/labs-ndnf.test.js`에 다른 정답(vty 0 15 한 블록, 1024비트 키)과 오답 4종(HQ-D1 텔넷 허용, HQ-A1 access-class 누락, audit 권한 15, HQ-A2 기본 게이트웨이 누락)

## 장의 질문
모든 장비에 같은 관리 접속 규칙을 어떻게 적용하고 검사하는가?

## 학습 목표
1. 스위치 관리 SVI와 `ip default-gateway`를 설정해 다른 서브넷에서 스위치에 접속할 수 있다.
2. 도메인 이름·RSA 키·`ip ssh version 2`·로컬 계정·`login local`·`transport input ssh`로 SSH 전용 접속을 만들 수 있다.
3. 계정 권한 수준(1·15)과 `enable secret`의 관계를 설명하고 `show privilege`로 확인할 수 있다.
4. `access-class`와 `exec-timeout`으로 접속 출발지와 유휴 세션을 제한하고, 허용·거부 양쪽을 시험해 증명할 수 있다.

## 새로 설명하는 개념
- 관리 평면 분리: 사용자 VLAN과 관리 VLAN 99를 나누는 이유, 스위치는 관리 SVI 하나와 기본 게이트웨이를 쓴다.
- 권한 수준: 0·1·15, `username ... privilege 15`로 바로 특권 모드에 들어가는 계정과 `enable secret`을 다시 묻는 계정.
- 접속 표준 점검: 같은 규칙을 장비마다 넣고, 허용 출발지와 거부 출발지에서 각각 시험해 기록하는 방식.
- (복습) RSA 키, SSH v2, `login local`, `access-class`는 NA 1·NB 6에서 배운 것을 표준으로 묶는 데 쓴다.

## 준비와 완료 기준
- 준비: `nf-06a-ssh-mgmt-access`(공통 축소망 + 관리 주소 없는 HQ-A2. HQ-R1·HQ-D1·HQ-A1은 텔넷과 공용 vty 암호만 있는 상태로 시작). OPS-PC 10.20.99.20, NOC-SRV 10.20.100.20.
- 완료 기준: OPS-PC에서 본사 네 장비(HQ-R1, HQ-D1, HQ-A1, HQ-A2) 모두 SSH로 들어가 권한 15를 얻고, 텔넷은 모두 거부되며, 사용자 VLAN의 PC에서는 SSH도 거부되고 채점이 100%다.

## 절 구성
### 6.1 지금 접속 방식 조사
텔넷과 공용 암호로 관리하는 현재 상태를 `show running-config | section line vty`와 `show users`로 조사한다. 사용자 PC에서도 스위치에 텔넷이 되는 것을 보여 주고, 관리 접속 표준 다섯 항목(관리 주소, 프로토콜, 계정, 출발지, 유휴 시간)을 표로 세운다.
- 핵심 개념: 관리 접속 표준, 현황 조사
- 확인 명령: `show running-config | section line vty`, `show users`
- 그림 후보: 표 6-1 관리 접속 표준

### 6.2 스위치 관리 주소
HQ-A1에 `interface vlan 99`·주소·`no shutdown`과 `ip default-gateway 10.20.99.1`을 넣는다. 기본 게이트웨이가 없으면 같은 VLAN에서는 접속되고 다른 서브넷에서는 안 되는 것을 보인다.
- 핵심 개념: 관리 SVI, 스위치 기본 게이트웨이
- 확인 명령: `show ip interface brief`, `show running-config | include default-gateway`
- 그림 후보: 도식 6-1 관리 VLAN 99와 OPS-PC 경로

### 6.3 SSH 전용 접속과 로컬 계정
`ip domain-name`, `crypto key generate rsa modulus 2048`, `ip ssh version 2`, `username netops privilege 15 secret ...`, vty `login local`·`transport input ssh`를 넣는다. `show ip ssh`로 버전을 확인하고 OPS-PC에서 `ssh -l netops`로 접속해 `show privilege`를 본다. 권한 1 계정(audit)을 하나 더 만들어 차이를 보인다.
- 핵심 개념: RSA 키, SSH v2, 로컬 계정, 권한 수준
- 확인 명령: `show ip ssh`, `show privilege`, `show users`
- 그림 후보: 화면 6-1 OPS-PC에서 SSH 접속과 `show privilege`

### 6.4 출발지 제한과 유휴 시간
표준 ACL `MGMT-ONLY`(NOC-SRV 10.20.100.20, OPS-PC 10.20.99.20 허용)를 vty에 `access-class MGMT-ONLY in`으로 붙이고 `exec-timeout 10 0`을 넣는다. 사용자 VLAN의 PC에서 SSH가 거부되는 것과 OPS-PC에서 되는 것을 둘 다 기록한다. 콘솔 줄에도 `login local`·`exec-timeout`을 맞춘다.
- 핵심 개념: `access-class`, 유휴 세션 종료, 허용·거부 양쪽 시험
- 확인 명령: `show access-lists`, `show running-config | section line`
- 그림 후보: 표 6-2 출발지별 접속 시험 결과

### 6.5 표준을 모든 장비에
같은 명령 묶음을 장비마다 붙여 넣되 장비별로 다른 값(관리 주소, 루프백)만 바꾸는 방식을 보인다. 붙여 넣기 전에 SSH 접속을 하나 열어 둔 채 작업하는 이유(잘못된 ACL로 스스로 잠기는 사고)를 설명한다.
- 핵심 개념: 설정 템플릿, 스스로 잠김 방지
- 확인 명령: `show ip ssh`, `show users`
- 그림 후보: 도식 6-2 공통 부분과 장비별 부분으로 나눈 설정 템플릿

## 실습
### 실습 6-1 관리 접속 표준 적용 (약 45분) — 검증+(nf-06a-ssh-mgmt-access)
- 상황: 티켓 OPS-0601(요청: 보안 점검). "점검에서 텔넷과 공용 vty 암호가 지적되었다. 본사 망 장비를 SSH v2, 개인 계정, 관리망 출발지 제한, 10분 유휴 종료로 바꿔라. 사용자 PC에서 접속이 안 되는 것도 증명하라." 대상은 HQ-R1(관리 주소 Lo0 10.0.20.1), HQ-D1(10.20.99.1), HQ-A1(10.20.99.11), 새 접근 스위치 HQ-A2(HQ-D1 Fa0/3, 관리 주소 없음 → 10.20.99.12). 앞의 셋은 공용 vty 암호 nuri123으로 텔넷을 받는다.
- 하는 일: 현황 조사 → HQ-A2 관리 SVI·기본 게이트웨이 → 장비마다 도메인(nurimarket.example)·RSA 키·SSH v2·계정 두 개(netops 권한 15, audit 권한 1, secret) → 이름 있는 표준 ACL `MGMT-ONLY`(10.20.99.0/24) → vty·콘솔 줄(로컬 로그인, SSH만, access-class, exec-timeout 10 0, 공용 암호 삭제) → OPS-PC에서 SSH 시험 → HQ-PC1에서 거부 시험 → 저장.
- 확인: OPS-PC `ssh -l netops <관리 주소>` 후 `show privilege`, 사용자 PC에서 `ssh`·`telnet` 거부, `show ip ssh`.
- 원상복구: 랩 다시 불러오기. 실습 중 스스로 잠기면 콘솔로 들어가 `line vty 0 4`의 `no access-class MGMT-ONLY in`.
- 엔진: 검증+(nf-06a-ssh-mgmt-access). `exec-timeout`은 값만 저장하므로 설정으로 채점한다.

## 채점
- nf-06a-ssh-mgmt-access(36점, 31항목, 시작 25%): 장비 4대마다 `remote`(OPS-PC → 관리 주소 ssh 허용, telnet expect false), `remote`(HQ-PC1 → ssh expect false), `show`(`show ip ssh`에 version 2.0), `cli`(콘솔에서 netops 로그인 후 `show privilege` 15), `config`(콘솔·vty `exec-timeout 10 0`), `saved`. 그 밖에 `cli`(HQ-R1 콘솔 audit 로그인은 권한 1), `config`(HQ-A1 vty 공용 암호 absent), `ping`(HQ-A2 → NOC-SRV).

## 영상
- 강의편(약 10분): 훅 "사용자 PC에서 코어 스위치 텔넷이 열렸다" → 관리 접속 표준 표 → 관리 VLAN 도식 → SSH 설정 실제 화면 → 권한 1·15 비교 화면 → `access-class` 허용·거부 시험 → 스스로 잠김 사고와 예방 → 7장 떡밥("바꾸기 전에 무엇을 남겨야 했나").
- 실습편(약 10분): 실습 6-1 녹화. 초기화 → 사용자 PC 텔넷 성공(문제 확인) → HQ-A1 관리 SVI → SSH 표준 붙여 넣기 → OPS-PC SSH 성공 → 사용자 PC 거부 → 나머지 장비는 빨리 감기 → 채점 100%.

## 실제 장비와의 차이
- `exec-timeout`은 설정 줄로만 저장되고 세션을 실제로 끊지 않는다(src/ios/config.js:569는 값만 저장, 타이머 처리 없음). 원고에서 유휴 종료는 설명과 설정 확인까지만 한다.
- `login block-for`, `security passwords min-length`는 받아들이되 무시한다(src/ios/config.js:328). 로그인 실패 차단은 설명만 한다.
- RSA 키 생성이 즉시 끝나고, 키 크기는 `show ip ssh`의 SSH 버전 판단에만 쓰인다.
- `show line`, `show ssh`는 등록되어 있지 않다(src/ios/cli.js:139-211 show 목록에 없음). 세션 확인은 `show users`로 한다.

## 확인 문제 후보
- 다른 서브넷의 OPS-PC에서 스위치 접속이 안 될 때 빠진 설정 고르기(목표 1).
- 설정 일부를 주고 SSH v2 전용 접속이 되려면 더 넣어야 할 줄 찾기(목표 2).
- 권한 1 계정으로 들어와 `configure terminal`을 쳤을 때 일어나는 일과 이유 쓰기(목표 3).
- `access-class` ACL과 시험 결과 표를 주고 표준을 만족하는지 판단하기(목표 4).

## 참고 자료
- [1] RFC 4253, The Secure Shell (SSH) Transport Layer Protocol (원고 쓸 때 URL 확인)
- [2] Cisco, Secure Shell Configuration Guide (원고 쓸 때 URL 확인)
- [3] Cisco, Network Security Baseline — 관리 평면 보호 장 (원고 쓸 때 URL 확인)

## 열린 문제
- PLAN 개념 색인은 "SSH 키, 로컬 AAA, VTY 접근 제한"을 이 장에 두지만, SSH·로컬 계정은 na-01a(NA 1)에서, `access-class`는 nb-06b(NB 6)에서 이미 실습한다. 이 장은 "여러 장비에 같은 표준을 적용하고 허용·거부 양쪽을 증명하는 운영 절차"를 새 내용으로 삼았다. NH 1·5(관리 평면 보안, AAA)와의 경계는 소유자가 정한다(OUTLINE 8절).
- `exec-timeout`이 실제로 세션을 끊게 되면 6.4에 "10분 뒤 끊김" 확인 단계를 넣을 수 있다.
- RADIUS·TACACS+ 기반 AAA는 엔진에 있으나(test/mgmt.test.js 'AAA: TACACS+ server and ssh login') NH로 넘긴다.

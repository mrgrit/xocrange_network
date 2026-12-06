# 1장. 장비 접근 보안

- 팩: NH 네트워크 보안 · 장 1 / 전체 8
- 선수: NA 1장(IOS 모드, 장비 암호), NB 6장(ACL), NF 6장 권장(SSH·로컬 AAA·VTY 제한)
- 시나리오: 누리마켓 n2 → 보안 감사 보고서 접수, 장비 접근 지적 사항(평문 암호, 텔넷 허용, 아무 데서나 VTY 접속) 조치
- 분량 목표: 교재 약 22쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nh-01a-device-passwords, nh-01b-mgmt-access). 빈 곳: login block-for, 명령별 privilege 강제, exec-timeout 동작, 상대 장비 쪽 CDP 표시

## 장의 질문
누가, 어디에서, 어떤 방법으로 장비의 설정 모드에 들어올 수 있는가?

## 학습 목표
1. running-config에서 평문 암호·약한 접근 설정을 찾아 감사 지적 사항으로 적을 수 있다.
2. enable secret, 로컬 계정, `service password-encryption`, 배너로 콘솔과 특권 모드를 잠글 수 있다.
3. VTY를 SSH 전용으로 바꾸고 `access-class`로 관리 VLAN 출발지만 허용한 뒤 통과·차단 시험으로 확인할 수 있다.
4. 바깥 인터페이스의 CDP처럼 장비 정보를 흘리는 기능을 찾아 끌 수 있다.
5. 시뮬레이터가 받아들이기만 하고 동작하지 않는 보안 명령을 구분할 수 있다.

## 새로 설명하는 개념
- 보안 감사와 지적 사항: 근거 출력 → 위험 → 조치 → 확인 시험의 4칸 기록 형식까지
- 관리 평면·제어 평면·데이터 평면: 이 팩 전체에서 보호 대상을 나누는 틀로, 정의와 각 평면의 예까지
- `enable password`와 `enable secret`의 차이, 형식 7 난독화와 일방향 해시의 차이: 되돌릴 수 있는지까지
- 로그인 배너의 목적(접근 경고), 정보 노출로서의 CDP
- (NF 6장을 건너뛴 독자용 요약) SSH와 텔넷의 차이, RSA 키, `transport input`, `access-class`

## 준비와 완료 기준
- 준비: 랩 nh-01a-device-passwords(HQ-D1, HQ-A1, ADMIN), nh-01b-mgmt-access(HQ-R1, HQ-D1, ISP1, ADMIN, SALES-PC)를 불러온다.
- 완료 기준: ADMIN(VLAN 99)에서 HQ-R1·HQ-D1로 SSH가 되고, 영업 PC에서는 SSH·텔넷이 모두 거부되며, running-config에 평문 암호가 없고 채점이 100%.

## 절 구성
### 1.1 보안 감사 보고서 읽기
누리마켓이 받은 감사 보고서의 지적 사항 중 장비 접근 항목을 읽고, 근거로 붙은 출력을 시뮬레이터에서 다시 만들어 본다. 지적 사항 한 건을 근거 출력 → 위험 → 조치 → 확인 시험의 4칸으로 적는 형식을 정하고, 이 형식을 팩 끝까지 쓴다. 관리·제어·데이터 평면을 나눠 이 장이 관리 평면을 다룬다는 위치를 잡는다.
- 핵심 개념: 지적 사항, 관리 평면, 제어 평면, 데이터 평면
- 확인 명령: `show running-config | include password|secret|username`, `show running-config | section line`
- 그림 후보: 도식 1-1 세 평면과 누리마켓 n2 장비의 대응, 표 1-1 지적 사항 4칸 기록 양식

### 1.2 콘솔과 특권 모드 잠그기
`enable password`만 있는 HQ-A1에서 출력을 읽고, `enable secret`을 넣었을 때 어느 쪽이 쓰이는지 확인한다. 로컬 계정(`username … secret`)과 `login local`로 콘솔에 이름·암호를 요구하고, `service password-encryption`이 형식 7 난독화일 뿐 해시가 아니라는 점을 출력으로 보인다. 배너는 접근 경고 문구로 넣는다.
- 핵심 개념: enable secret, 형식 5·7, 로컬 계정, 로그인 배너
- 확인 명령: `show running-config | include enable`, 콘솔 재접속 화면
- 그림 후보: 화면 1-1 콘솔 로그인(배너, Username 질문), 표 1-2 암호 저장 방식 비교

### 1.3 원격 접속을 SSH로만
NF 6장을 건너뛴 독자를 위해 SSH 준비(도메인 이름, RSA 키, `ip ssh version 2`)를 한 쪽으로 요약한다. VTY를 `transport input ssh`로 바꾸고, PC에서 `telnet`과 `ssh -l`을 각각 시도해 거부와 성공을 비교한다. `show ip ssh`의 버전·시간 제한 칸을 읽는다.
- 핵심 개념: SSH v2, RSA 키, transport input
- 확인 명령: `show ip ssh`, PC의 `ssh -l`·`telnet`
- 그림 후보: 화면 1-2 텔넷 거부와 SSH 성공을 나란히 놓은 PC 화면

### 1.4 관리 출발지 제한
관리 VLAN 99(`10.20.99.0/24`)만 허용하는 표준 ACL을 VTY에 `access-class … in`으로 건다. 영업 PC에서의 SSH 거부, ADMIN에서의 성공을 확인하고, 인터페이스 ACL과 VTY ACL이 어느 트래픽에 걸리는지 구분한다. 적중 수로 차단이 실제로 일어났는지 본다.
- 핵심 개념: access-class, 관리 VLAN, 적중 수
- 확인 명령: `show access-lists`, `show running-config | section line vty`
- 그림 후보: 도식 1-2 허용·거부 출발지와 VTY ACL 위치

### 1.5 정보를 흘리는 기능 끄기
ISP 쪽 Gi0/1에서 CDP가 켜져 있으면 ISP1이 HQ-R1의 이름·플랫폼·주소를 볼 수 있음을 ISP1의 `show cdp neighbors detail`로 확인한다. 인터페이스에서 `no cdp enable`을 넣고 HQ-R1의 `show cdp neighbors`에서 ISP1이 빠지고 HQ-D1은 남는 것을 확인한다(시뮬레이터는 ISP1 쪽 표시에 상대 인터페이스 설정을 반영하지 않는다. 「실제 장비와의 차이」). 쓰지 않는 서비스를 찾는 점검표를 만든다.
- 핵심 개념: CDP 정보 노출, 서비스 최소화
- 확인 명령: `show cdp neighbors detail`, `show cdp`
- 그림 후보: 화면 1-3 ISP1에서 본 HQ-R1의 CDP 정보

### 1.6 받아들이지만 동작하지 않는 명령
`login block-for`, `security passwords min-length`, `exec-timeout`, `privilege exec level`은 실제 장비에서 쓰는 보강 명령이다. 시뮬레이터는 이 명령을 running-config에 남기지만 동작은 하지 않는다. 원고에는 명령의 역할만 설명하고 실습·채점에는 넣지 않는다.
- 핵심 개념: 무차별 로그인 차단, 최소 암호 길이, 유휴 시간 제한, 명령별 권한
- 확인 명령: 없음(설명만)
- 그림 후보: 표 1-3 명령, 실제 장비의 동작, 시뮬레이터의 상태

## 실습
### 실습 1-1 콘솔과 특권 모드 잠그기 (약 30분) — 랩 `nh-01a-device-passwords` 검증+(nh-01a-device-passwords)
- 상황: 감사 지적 1·2번. HQ-A1·HQ-D1에 `enable password`가 평문으로 있고 콘솔에 암호가 없다.
- 하는 일: HQ-A1 콘솔에서 running-config 백업 확인 → `enable secret`(Nuri#Enable26) 설정과 `enable password` 제거 → 로컬 계정 netadmin(권한 수준 기본값, secret)과 `login local`(line con 0) → `service password-encryption`(VTY 암호가 형식 7로 바뀌는 것 확인) → 배너(MOTD, 「Authorized personnel only - Nurimarket」) → 저장. HQ-D1에도 같게.
- 확인: 콘솔 재접속 시 배너와 Username 질문, netadmin 로그인 뒤 `enable`에 새 암호로 `#`, 옛 암호(Nuri2026)로는 특권 모드 불가, `show running-config`에 평문 암호 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-01a-device-passwords; 다른 정답·오답 검사 `test/labs-nh.test.js`)

### 실습 1-2 SSH 전용 VTY와 관리 출발지 제한 (약 40분) — 랩 `nh-01b-mgmt-access` 검증+(nh-01b-mgmt-access)
- 상황: 감사 지적 3·4·5번. 텔넷이 열려 있고, 영업 VLAN에서도 VTY에 접속할 수 있으며, ISP 쪽으로 CDP가 나간다.
- 하는 일: HQ-R1·HQ-D1에 SSH 준비(hq.nurimarket.example, RSA 1024, 버전 2) → VTY 0 15 `transport input ssh`, `login local` → 표준 이름 ACL `MGMT-ONLY`(10.20.99.0/24)를 VTY에 적용 → HQ-R1 Gi0/1에서만 `no cdp enable` → 통과·차단 시험표 작성.
- 확인: ADMIN → HQ-R1(10.255.0.1)·HQ-D1(10.20.99.1) SSH 성공, ADMIN → 텔넷 거부, SALES-PC → SSH 거부, ISP1 → HQ-R1 바깥 주소 SSH 거부, HQ-R1의 CDP 이웃에서 ISP1이 빠지고 HQ-D1은 남음.
- 원상복구: 랩 다시 불러오기. 8장 종합 평가에서 같은 설정을 다시 한다.
- 엔진: 검증+(nh-01b-mgmt-access; `src/engine/forward.js` 368~375줄 access-class·SSH 판정). ISP1 쪽 `show cdp neighbors`는 상대(HQ-R1) 인터페이스의 `no cdp enable`을 반영하지 않으므로(`src/ios/show.js` 571~587줄 showCdp) CDP는 HQ-R1 쪽 출력과 설정으로 채점한다.

## 채점
- nh-01a-device-passwords(장비마다): `config`(enable secret 해시 값, `enable password` absent, `username netadmin secret`, line con 0의 `login local`, `service password-encryption`과 VTY `password 7`), `cli`(콘솔 배너와 `Username:`, netadmin 로그인 → `>` → enable 새 암호로 `#`, 옛 암호로는 `#` absent), `saved`.
- nh-01b-mgmt-access: `remote`(ADMIN → HQ-R1·HQ-D1 ssh 성공, ADMIN → telnet expect false, SALES-PC → ssh expect false, ISP1 → 203.0.113.2 ssh expect false), `config`(VTY `access-class MGMT-ONLY in`, `ip ssh version 2`, Gi0/1 `no cdp enable`), `show`(HQ-R1 `show cdp neighbors`에 ISP1 absent, HQ-D1 있음).

## 영상
- 강의편(약 10분): 감사 보고서 한 장, "텔넷 열림·평문 암호" 지적 → 세 평면 도식 → 형식 7 암호를 되돌릴 수 있다는 사실을 보이는 장면(출력 비교) → enable secret·로컬 계정 → SSH와 텔넷 → access-class 위치 → 받아들이지만 동작하지 않는 명령 표 → 정리, 다음 편 예고(포트 보안).
- 실습편(약 10분): 랩 nh-01b 초기화 → 영업 PC에서 HQ-R1로 텔넷이 되는 장면 → VTY 설정 → 영업 PC SSH 실패를 먼저 보고 원인을 `show access-lists` 적중 수로 확인 → ADMIN SSH 성공 → ISP1 CDP 확인 → 채점 100%.

## 실제 장비와의 차이
- `secret` 해시는 실제 Cisco 알고리즘이 아니다(`src/ios/secrets.js` 1~3줄). 형식 8·9(`algorithm-type scrypt`)는 없다.
- `login block-for`, `security passwords min-length`는 running-config에 남지만 동작하지 않는다(`src/ios/config.js` 328줄 catch-all).
- `exec-timeout`은 저장만 되고 세션을 끊지 않는다(`src/ios/config.js` 569줄, 엔진에서 읽는 곳 없음).
- `privilege exec level N 명령`은 저장만 되고, 수준 2~14로 들어온 세션도 특권 EXEC 전체를 쓴다(`src/ios/config-mgmt.js` 62~64·465~470줄).
- 상대 장비의 `show cdp neighbors`는 내 인터페이스의 `no cdp enable`을 반영하지 않는다(`src/ios/show.js` 571~587줄은 자기 인터페이스의 값만 본다). 실습에서는 HQ-R1 쪽에서 확인한다. 전역 `no cdp run`은 양쪽 모두에서 사라진다.

## 확인 문제 후보
- running-config 일부를 주고 감사 지적 사항을 4칸 형식으로 적게 한다(목표 1).
- `enable password`와 `enable secret`이 함께 있을 때 어느 것이 쓰이는지, 형식 7을 왜 보호로 보지 않는지 답하게 한다(목표 2).
- `show access-lists` 적중 수와 PC의 SSH 결과를 주고 VTY ACL이 실제로 걸렸는지 판단하게 한다(목표 3).
- ISP1의 `show cdp neighbors detail` 출력에서 바깥으로 새는 정보를 찾게 한다(목표 4).
- 명령 목록을 주고 시뮬레이터에서 실습·채점할 수 있는 것과 설명만 할 것을 나누게 한다(목표 5).

## 참고 자료
- [1] Cisco, IOS Security Configuration Guide: Securing User Services — 암호·배너·SSH (원고 쓸 때 URL 확인)
- [2] Cisco Guide to Harden Cisco IOS Devices (원고 쓸 때 URL 확인)
- [3] RFC 4253 The Secure Shell (SSH) Transport Layer Protocol (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: 텔넷 세션을 엿보는 장면(평문 암호), 무차별 로그인 시도와 그 기록을 공격 일지 ↔ 장비 로그로 대조하는 실습을 더한다. 이때 `login block-for` 동작이 엔진에 있어야 한다.
- 빈 곳: `login block-for`·`login quiet-mode` 동작, 명령별 privilege 강제, `exec-timeout` 동작, 형식 8·9 secret.
- 빈 곳(작음): `show line`, `show cdp interface`가 없다(`src/ios/cli.js` 193~209줄 show 목록). VTY 상태는 running-config로 확인한다.
- NF 6장과 겹치는 SSH 설명의 분량(요약 1쪽 제안)을 소유자가 정한다.
- 랩 2개(nh-01a, nh-01b)는 2026-12-06에 썼다. 빈 곳(작음): 상대 장비 쪽 CDP 표시(`src/ios/show.js` showCdp).

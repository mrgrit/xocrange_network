# 1장. 장비와 IOS 첫 설정

- 팩: NA 네트워크 기초와 스위칭 · 장 1 / 전체 10
- 선수: 없음(TCP/IP 기초)
- 시나리오: 누리마켓 n0 창업 → 사무실 스위치 `HQ-A1`에 이름·암호·관리 주소가 들어가고 설정이 저장된 상태
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(na-01a-device-basics), 엔진 있음(test/ops.test.js "reload boots the boot system image … keeps startup-config"); 검증+(na-01b-save-reload) (test/labs-na.test.js)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 장의 질문
처음 상자에서 꺼낸 스위치와 라우터에 무엇을 어떤 순서로 설정해야 안전하게 관리할 수 있고, 전원이 꺼져도 설정이 남는가?

## 학습 목표
1. 스위치와 라우터가 하는 일을 프레임 전달과 패킷 전달로 구분해 설명한다.
2. IOS의 사용자 EXEC, 특권 EXEC, 전역 설정, 인터페이스·회선 설정 모드를 프롬프트로 구별하고 모드 사이를 이동한다.
3. 호스트 이름, enable secret, 콘솔 암호, 관리 SVI와 기본 게이트웨이를 설정하고 `show running-config`로 확인한다.
4. running-config와 startup-config의 차이를 설명하고, 저장 → 재시작 → 확인 순서로 설정이 남는 것을 보인다.
5. 텔넷과 SSH의 차이를 설명하고 VTY에서 SSH만 허용하도록 설정한다.

## 새로 설명하는 개념
- 스위치와 라우터의 역할: 스위치는 같은 네트워크 안에서 MAC 주소로 프레임을 보내고, 라우터는 네트워크 사이에서 IP 주소로 패킷을 보낸다는 것까지. 내부 동작(MAC 주소 표)은 2장.
- 콘솔: 장비에 직접 붙는 관리 회선. 시뮬레이터에서는 장비를 열면 나오는 CLI 창이 콘솔이라는 것.
- IOS CLI 모드: 네 모드와 프롬프트(`>`, `#`, `(config)#`, `(config-if)#`·`(config-line)#`), `enable`·`configure terminal`·`exit`·`end`, `?` 도움말.
- running-config와 startup-config: 메모리에 있는 현재 설정과 NVRAM에 저장된 설정, `copy running-config startup-config`와 `reload`. 플래시·NVRAM의 구조는 NF 1장.
- 장비 암호: enable secret과 enable password의 차이, 콘솔 회선 암호와 `login`, `service password-encryption`이 하는 일과 한계(타입 7은 되돌릴 수 있음).
- 관리 SVI와 `ip default-gateway`: L2 스위치가 관리용 IP 주소를 VLAN 1 인터페이스에 두는 이유. VLAN 자체는 4장.
- 원격 접속: VTY 회선, 텔넷(평문)과 SSH(암호화)의 차이, SSH에 필요한 최소 설정(도메인 이름, RSA 키, 로컬 사용자, `transport input ssh`). SSH 키 관리·로컬 AAA·VTY 접근 제한은 NF 6장, 배너·암호 정책은 NH 1장에서 넓힌다(열린 문제 1 참고).

## 준비와 완료 기준
- 준비: 랩 `na-01a-device-basics`, 랩 `na-01b-save-reload`를 불러온다.
- 완료 기준: ADMIN PC에서 R1·SW1에 SSH로 접속되고 텔넷은 거부되며 `na-01a` 채점 100%. `HQ-A1`을 `reload`한 뒤에도 이름·암호·관리 주소가 남아 있고 `na-01b` 채점 100%.

## 절 구성
### 1.1 스위치와 라우터는 무엇을 하는가
시뮬레이터 캔버스에 놓인 스위치 한 대, 라우터 한 대, PC 두 대를 먼저 보여 주고 장비마다 포트 이름(`FastEthernet0/1`, `GigabitEthernet0/0`)을 읽는다. 스위치는 같은 네트워크의 PC 사이에서, 라우터는 서로 다른 네트워크 사이에서 전달을 맡는다는 것을 TCP/IP 계층 이름에 맞춰 정의한다. 시뮬레이터에서 장비 아이콘을 열어 콘솔 창이 뜨는 것을 확인한다.
- 핵심 개념: 스위치, 라우터, 포트, 콘솔
- 확인 명령: `show version`, `show ip interface brief`
- 그림 후보: 도식 1-1 스위치·라우터의 전달 범위, 화면 1-1 캔버스와 장비 포트 목록, 표 1-1 장비 종류와 포트 이름

### 1.2 IOS 모드와 명령 입력
`Switch>`에서 시작해 `enable`, `configure terminal`, `interface`, `line`으로 들어가고 `exit`·`end`로 나오는 경로를 프롬프트 변화로 따라간다. `?`로 다음에 올 수 있는 낱말을 보고, 틀린 명령에서 `% Invalid input detected at '^' marker.`가 어디를 가리키는지 읽는다. 명령은 전체 형태로만 쓰고, 줄임형은 2장에서 한 번 소개한다(SERIES.md 7절).
- 핵심 개념: 사용자 EXEC, 특권 EXEC, 전역 설정 모드, 하위 설정 모드
- 확인 명령: `?`, `show history`
- 그림 후보: 도식 1-2 모드 이동 도표, 화면 1-2 `?` 도움말 출력

### 1.3 이름과 암호
호스트 이름을 바꾸면 프롬프트가 바로 바뀌는 것을 보고, enable secret과 콘솔 암호를 설정한다. `show running-config`에서 enable secret은 해시로, 콘솔 암호는 평문으로 보이는 것을 확인한 뒤 `service password-encryption`을 켜고 타입 7로 바뀐 것을 비교한다. 콘솔을 닫았다 다시 열어 `User Access Verification`과 `Password:` 프롬프트가 나오는지 확인한다.
- 핵심 개념: enable secret, enable password, line console, login, service password-encryption
- 확인 명령: `show running-config`
- 그림 후보: 화면 1-3 암호 설정 전후 running-config, 표 1-2 암호 종류와 저장 형식

### 1.4 관리 주소와 기본 게이트웨이
L2 스위치의 물리 포트에는 IP 주소를 줄 수 없고 `interface vlan 1`에 관리 주소를 준다는 것을 설명한다. `no shutdown` 전후의 `show ip interface brief` Status·Protocol 칸을 읽고, 다른 네트워크의 관리 PC가 접속하려면 `ip default-gateway`가 필요한 이유를 적는다. PC에서 스위치 관리 주소로 `ping`해 확인한다.
- 핵심 개념: SVI, 관리 VLAN, 기본 게이트웨이
- 확인 명령: `show ip interface brief`, `show interfaces vlan 1`
- 그림 후보: 화면 1-4 `show ip interface brief`의 칸 읽기

### 1.5 설정 저장과 재시작
`show startup-config`가 `startup-config is not present`를 내는 새 장비에서 시작한다. `copy running-config startup-config`로 저장하고 `reload` 후 설정이 남는 것을 보고, 저장하지 않은 변경 하나가 재시작 뒤 사라지는 것도 보인다. 시뮬레이터에서는 랩을 다시 불러오는 것이 원상복구라는 것을 여기서 정해 둔다.
- 핵심 개념: running-config, startup-config, NVRAM, reload
- 확인 명령: `show startup-config`, `copy running-config startup-config`, `reload`
- 그림 후보: 도식 1-3 RAM과 NVRAM 사이의 저장·적재, 화면 1-5 reload 부팅 메시지

### 1.6 원격 접속: 텔넷과 SSH
VTY 회선이 원격 접속 창구라는 것을 정의하고, 텔넷은 암호까지 평문으로 오가고 SSH는 암호화한다는 차이를 설명한다. 도메인 이름 → RSA 키 생성 → 로컬 사용자 → `login local`·`transport input ssh` 순서로 설정하고, 호스트 이름이 기본값이면 키 생성이 거부되는 메시지를 읽는다. ADMIN PC 명령 프롬프트에서 `ssh -l admin 10.20.10.1`이 되고 `telnet`이 거부되는지 확인한다.
- 핵심 개념: VTY, 텔넷, SSH, RSA 키, 로컬 사용자
- 확인 명령: `show ip ssh`, `show users`
- 그림 후보: 도식 1-4 콘솔·VTY 접속 경로, 화면 1-6 PC에서 SSH 접속

## 실습
### 실습 1-1 장비 기본 설정과 SSH 원격 관리 (약 30분) — 랩 `na-01a-device-basics`
- 상황: 누리마켓이 쓸 장비를 받아 기본 보안을 갖추는 연습. 랩은 창업 초기 사무실 평면망(10.20.10.0/24)이다.
- 하는 일: R1·SW1 콘솔에서 호스트 이름과 enable secret·콘솔 암호 → 암호 암호화와 배너 → 도메인·사용자·RSA 키·SSH 버전 2 → VTY를 `login local`·`transport input ssh`로 → SW1 `interface vlan 1` 주소와 `ip default-gateway` → ADMIN PC 주소 설정.
- 확인: R1·SW1 `show running-config`, SW1 `show ip interface brief`의 Vlan1 up/up, ADMIN PC `ssh -l admin 10.20.10.1` 성공과 `telnet 10.20.10.1` 거부.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(na-01a-device-basics)

### 실습 1-2 설정을 저장하고 재시작해도 남게 하기 (약 20분) — 랩 `na-01b-save-reload`
- 상황: 누리마켓 창업 사무실 스위치 `HQ-A1`이 정전 뒤 공장 초기값으로 돌아갔다는 가정. 이번에는 저장까지 한다.
- 토폴로지: 스위치 `HQ-A1` 1대, PC1~PC3(Fa0/1~3, `10.20.10.11`~`.13/24`). n0 평면망 `10.20.10.0/24`, `HQ-A1` 관리 주소 Vlan1 `10.20.10.2/24`(4장에서 VLAN 10으로 이어짐, 열린 문제 4).
- 시작 상태: `HQ-A1`은 `hostname Switch`, startup-config 없음. PC 주소는 들어 있음.
- 하는 일: `show startup-config` 확인 → 호스트 이름 `HQ-A1`, enable secret, 콘솔 암호와 `login` → Vlan1 관리 주소와 `no shutdown` → `copy running-config startup-config` → 저장하지 않은 시험 변경(Fa0/24 `description TEMP-TEST`) → `reload`(Save?에 no) → 재시작 뒤 콘솔 로그인, `show running-config`로 TEMP-TEST가 사라진 것 확인.
- 확인: `show startup-config`, 재시작 뒤 콘솔 `User Access Verification` 프롬프트, PC1에서 관리 주소로 `ping`.
- 원상복구: 랩 다시 불러오기. 2장 `na-02a`는 이 끝 상태의 이름·관리 주소를 시작 상태에 넣어 둔다.
- 엔진: 검증+(na-01b-save-reload; test/labs-na.test.js에서 다른 정답 100%, 저장 없이 재시작·`login` 누락·Vlan1 꺼짐·재시작 안 함이 각각 실패)

## 채점
- na-01a-device-basics: `config`(hostname R1·SW1, `enable secret 5`, `service password-encryption`, 콘솔 `password 7`과 `login`, 배너, `ip default-gateway`), `show`(SW1 `show ip interface brief`의 Vlan1 up/up), `remote`(ADMIN → R1·SW1 SSH 성공, R1 텔넷 거부 expect:false).
- na-01b-save-reload: `show`(`show startup-config`에 hostname·enable secret·콘솔 암호와 `login`·Vlan1 주소), `cli`(콘솔 로그인에서 암호 입력 → `HQ-A1>`, `enable` → `HQ-A1#`), `ping`(PC1 → 관리 주소), `config`(TEMP-TEST 없음, absent), `saved`, `show`(`show version`의 "System returned to ROM by reload"), `failover`(채점용 복사본에서 `reload`를 실행한 뒤 이름·콘솔 로그인·ping이 남는지).

## 영상
- 강의편(약 10분): 훅 — 정전 뒤 다시 켠 스위치 프롬프트가 `Switch>`로 돌아가 있는 장면(15초) → 스위치·라우터 역할 도식 → IOS 모드 이동을 프롬프트로 따라가기 → running/startup 도식과 `reload` 장면 → 텔넷과 SSH 차이 도식 → 정리: "설정은 저장해야 남는다"와 다음 편(패킷이 실제로 지나가는 길) 예고
- 실습편(약 10분): 랩 `na-01b-save-reload` 초기화 → `show startup-config`가 비어 있음을 확인 → 설정 후 저장 없이 `reload`해 설정이 사라지는 실패 장면 → 되감기 → 저장 후 `reload`, 로그인 프롬프트와 `show running-config` 확인 → 채점 100% → `na-01a`은 SSH 접속 결과만 짧게 보임

## 실제 장비와의 차이
- enable secret은 `5 $1$…` 형태로 보이지만 실제 Cisco 알고리즘이 아니고, 타입 7도 자체 난독화라 실제 장비 값과 호환되지 않는다(src/ios/secrets.js 1~3행). 최신 IOS는 enable secret을 타입 9로 저장하는 경우가 많다는 것을 원고에 적는다.
- RSA 키는 즉시 생성되고 running-config 밖(장비 상태)에 저장된다(src/network.js 285행). 실제 장비도 키는 설정 파일 밖에 있지만 생성 시간이 걸린다.
- `show flash:`는 고정 목록(netsim.bin, vlan.dat)을, `show users`는 고정 한 줄을, `show clock`은 브라우저 시계를 보인다(src/ios/cli.js 209~212행). `clock set`은 받아들이기만 한다(cli.js 129행).
- 재시작은 즉시 끝난다. 부팅 메시지와 초기 설정 대화(setup)는 흉내 낸다(src/ios/ops.js 270~284행).

## 확인 문제 후보
- 프롬프트 `SW1(config-line)#`에서 특권 EXEC로 한 번에 돌아가는 명령과, `exit`를 쓸 때와의 차이는?
- `show running-config`에 `enable password NuriEnable`와 `enable secret 5 …`가 함께 있을 때 `enable` 입력 뒤 어느 암호를 묻는가?
- `service password-encryption`을 켠 뒤에도 콘솔 암호를 안전하다고 볼 수 없는 이유는?
- `show ip interface brief`에서 Vlan1이 `administratively down down`이다. 원인과 고치는 명령은?
- 설정 후 `reload`했더니 호스트 이름이 `Switch`로 돌아갔다. 빠뜨린 단계는?
- ADMIN PC에서 텔넷은 되고 SSH는 거부된다. 확인할 설정 세 가지는?

## 참고 자료
- [1] RFC 854 Telnet Protocol Specification. https://www.rfc-editor.org/rfc/rfc854
- [2] RFC 4251 The Secure Shell (SSH) Protocol Architecture. https://www.rfc-editor.org/rfc/rfc4251
- [3] RFC 4253 The Secure Shell (SSH) Transport Layer Protocol. https://www.rfc-editor.org/rfc/rfc4253
- [4] Cisco, "Catalyst 2960-X Switch Fundamentals Configuration Guide"의 CLI 사용·설정 파일 관리 장 (원고 쓸 때 URL 확인)
- [5] Cisco, "Configuring Secure Shell" (IOS Security Configuration Guide, 원고 쓸 때 URL 확인)

## 열린 문제
1. 개념 색인 충돌: `na-01a`과 `na-10a`은 SSH·로컬 사용자·배너·`service password-encryption`을 요구하는데, PLAN.md 4절은 SSH 키·로컬 AAA·VTY 제한을 NF 6장, 암호 암호화·배너를 NH 1장에 둔다. 이 장에서 "실습에 필요한 최소 설정"까지 설명하고 NF 6·NH 1은 심화로 둘지 소유자가 정한다(색인 수정 필요).
2. (해결) `na-01b-save-reload`: 재시작 이유(`show version`의 "System returned to ROM by reload")가 이제 저장·불러오기 뒤에도 남는다(src/engine/storage.js opsToJSON). 랩은 `reloaded` 검사로 학습자가 실제로 재시작했는지 보고, `failover` 검사는 채점용 복사본을 재시작해 설정이 남는지 본다.
3. 녹화: 채점 단추에 안정 꼬리표(`data-*`)가 없다(web/ui/app.js 104행, `title`만 있음). 실습편 끝 장면 자동 녹화 전에 꼬리표가 필요하다.
4. n0 평면망 주소를 `10.20.10.0/24`로 시작해 4장에서 VLAN 10으로 이어 쓸지(SERIES.md 5절 주소 계획에 n0 주소가 없음).

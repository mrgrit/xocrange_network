# 3장. 암호 복구와 설정 레지스터

- 팩: NF 네트워크 일상 운영 · 장 3 / 전체 8
- 선수: NF 1(startup-config, 백업), NF 2(boot system, 플래시)
- 시나리오: 누리마켓 n2 → 퇴사자가 바꿔 둔 암호를 복구하고, 이미지가 지워진 장비를 ROMMON에서 살려 내 관리 권한이 운영팀으로 돌아온다
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nf-03a-password-recovery, test/ops.test.js 'lab nf-03a: another correct answer', 'leaving out each key step') / 엔진 있음(test/ops.test.js 'switch password recovery: Mode button, flash_init, rename config.text', 'rommon tftpdnld restores an image into an empty flash', 'Break is only accepted while booting')

## 장의 질문
암호도 이미지도 없는 장비의 관리 권한을 어떻게 되찾는가?

## 학습 목표
1. 부팅 순서(ROM → 이미지 → startup-config)를 설명하고, Break가 부팅 중에만 듣는 이유를 말할 수 있다.
2. 설정 레지스터 0x2102와 0x2142의 차이를 `show version` 마지막 줄로 판별할 수 있다.
3. 라우터 암호 복구 절차를 기존 설정을 살린 채 끝내고 레지스터를 되돌릴 수 있다.
4. 스위치 암호 복구(Mode 단추, `flash_init`, `config.text` 이름 바꾸기)를 수행할 수 있다.
5. 플래시가 빈 라우터를 ROMMON `tftpdnld`로 살려 낼 수 있다.

## 새로 설명하는 개념
- ROMMON: IOS보다 먼저 도는 작은 감시 프로그램. 들어가는 법(전원 직후 Break)과 할 수 있는 일(confreg, boot, tftpdnld, reset)까지.
- 설정 레지스터: 16비트 값 중 0x40 비트(startup-config 무시)와 Break 비트를 중심으로, 0x2102·0x2142만 다룬다.
- 암호 복구 절차: 라우터(레지스터)와 스위치(boot loader에서 `config.text` 이름 바꾸기)의 차이.
- tftpdnld: ROMMON 변수(IP_ADDRESS, TFTP_SERVER, TFTP_FILE 등)로 이미지를 받는 방법.

## 준비와 완료 기준
- 준비: `nf-03a-password-recovery`, `nf-03b-switch-password-recovery`, `nf-03c-rommon-image-restore` 랩. CLI 창 위쪽의 「전원 껐다 켜기」·「Break」(스위치는 「Mode 단추」) 단추 위치를 확인한다.
- 완료 기준: 세 장비 모두 새 암호로 로그인되고 기존 설정이 살아 있으며, 레지스터가 0x2102이고 채점이 100%다.

## 절 구성
### 3.1 장비가 켜지는 순서
전원을 껐다 켜고 콘솔에 찍히는 부팅 메시지를 순서대로 읽는다. 부팅이 끝난 뒤 Break를 보내면 무시된다는 화면 안내를 확인한다. 부팅 순서 도식에서 레지스터가 개입하는 지점을 표시한다.
- 핵심 개념: 부트스트랩, ROMMON, Break
- 확인 명령: `show version`(System returned to ROM 줄)
- 그림 후보: 도식 3-1 부팅 순서와 레지스터 개입 지점, 화면 3-1 부팅 메시지

### 3.2 설정 레지스터
`show version` 마지막 줄 "Configuration register is …"를 읽고, ROMMON `confreg` 대화로 비트의 뜻을 본다. 0x2142는 startup-config를 읽지 않을 뿐 지우지 않는다는 점을 강조한다.
- 핵심 개념: 0x2102, 0x2142, `config-register`
- 확인 명령: `show version`, ROMMON `confreg`
- 그림 후보: 표 3-1 레지스터 값과 부팅 동작

### 3.3 라우터 암호 복구
nf-03a 절차를 한 단계씩 쓴다. 레지스터 0x2142로 부팅 → 초기 설정 대화 건너뛰기 → `copy startup-config running-config`로 기존 설정 되살리기 → 인터페이스 `no shutdown` → 새 암호 → 레지스터 0x2102 → 저장. 순서를 바꾸면(저장 전 레지스터 미복구, `copy running-config startup-config` 먼저) 무엇이 망가지는지 표로 정리한다.
- 핵심 개념: 기존 설정 보존, 인터페이스 shutdown 상태, 레지스터 원복
- 확인 명령: `copy startup-config running-config`, `show privilege`
- 그림 후보: 도식 3-2 라우터 복구 절차, 표 3-2 흔한 실수와 결과

### 3.4 스위치 암호 복구
스위치는 Mode 단추로 boot loader에 들어가 `flash_init` 후 `config.text`의 이름을 바꿔 부팅한다. VLAN 정보는 `vlan.dat`에 있어 그대로 남는다는 점을 `show vlan brief`로 확인한다.
- 핵심 개념: boot loader, `flash_init`, `config.text`, `vlan.dat`
- 확인 명령: `dir flash:`(boot loader), `rename`, `copy flash:config.text system:running-config`
- 그림 후보: 표 3-3 라우터와 스위치 복구 비교

### 3.5 이미지가 없는 장비 살리기
플래시를 지운 라우터가 ROMMON에서 멈춘 화면을 보고, `tftpdnld` 변수를 채워 이미지를 받는다. 변수가 빠지면 나오는 오류("Missing or illegal ip address for variable IP_ADDRESS")와 서버에 닿지 않을 때의 시간 초과를 함께 본다.
- 핵심 개념: ROMMON 변수, `tftpdnld`, 직결 TFTP
- 확인 명령: ROMMON `set`, `tftpdnld`, `reset`
- 그림 후보: 화면 3-2 tftpdnld 진행 화면

### 3.6 물리 접근과 복구 기능의 보안
설명만. 콘솔에 닿을 수 있으면 암호를 바꿀 수 있다는 사실이 장비실 출입 통제의 근거가 된다. 실제 장비의 `no service password-recovery`는 시뮬레이터에 없어(빈 곳) 설명만 하고, `show version`의 "The password-recovery mechanism is enabled." 줄을 읽는 데서 그친다.
- 핵심 개념: 물리 보안, 복구 기능 끄기
- 확인 명령: 없음
- 그림 후보: 없음

## 실습
### 실습 3-1 부산 물류센터 경계 라우터 암호 복구 (약 30분) — 랩 `nf-03a-password-recovery`
- 상황: 티켓 OPS-0301(요청: 정보보호팀). "EDGE의 enable secret을 아는 사람이 퇴사했다. 운영 중인 설정을 살린 채 관리 권한을 되찾고 새 암호를 넣어라."
- 하는 일: 전원 껐다 켜기 → Break → `confreg 0x2142` → `reset` → 초기 대화 no → `copy startup-config running-config` → 인터페이스 살리기 → 새 암호 → `config-register 0x2102` → 저장.
- 확인: `show version` 마지막 줄, PC1 → 203.0.113.1 ping, 콘솔 재로그인.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-03a-password-recovery)

### 실습 3-2 접근 스위치 암호 복구 (약 25분) — 새로 씀 `nf-03b-switch-password-recovery`
- 상황: 티켓 OPS-0302(요청: 본사 3층). "HQ-A2의 enable 암호가 맞지 않는다. VLAN과 포트 설정은 그대로 두고 암호만 바꿔라."
- 하는 일: 전원 껐다 켜기 → Mode 단추 → `flash_init` → `rename flash:config.text flash:config.old` → `boot` → 설정 대화 건너뛰기 → 이름 되돌리기 → `copy flash:config.text system:running-config` → 새 enable secret → `write memory`.
- 확인: `show vlan brief`(VLAN 유지), 콘솔에서 새 암호로 `enable`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(test/ops.test.js 'switch password recovery')

### 실습 3-3 플래시가 지워진 라우터 살리기 (약 25분) — 새로 씀 `nf-03c-rommon-image-restore`
- 상황: 티켓 OPS-0303(요청: 야간 작업자). "업그레이드 중 실수로 `erase flash:`를 했고 재시작하자 BS-R1이 rommon에서 멈췄다." NOC-SRV에는 2장에서 올려 둔 이미지가 있다.
- 하는 일: BS-R1 ROMMON에서 `dir flash:` → 변수 설정(IP_ADDRESS, IP_SUBNET_MASK, DEFAULT_GATEWAY, TFTP_SERVER, TFTP_FILE) → `tftpdnld` → `reset` → `boot system` 확인 → 저장.
- 확인: `show version`, `show flash:`, 창고 PC → 본사 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(test/ops.test.js 'rommon tftpdnld restores an image into an empty flash')

## 채점
- nf-03a-password-recovery: `cli`(새 콘솔 암호와 enable secret으로 privilege 15), `show`(`show version` 레지스터), `config`(hostname·기본 경로·배너 복원), `ping`, `show`(startup-config에 옛 해시 absent, 0x2142 absent).
- nf-03b-switch-password-recovery: `cli`(새 enable 암호로 `show privilege` 15), `vlan`(기존 VLAN과 포트), `show`(startup-config에 새 secret), `saved`.
- nf-03c-rommon-image-restore: `flashFile`(이미지), `show`(`show version` 버전과 "System image file"), `ping`(창고 PC → 본사), `show`(`show version` 레지스터 0x2102).

## 영상
- 강의편(약 10분): 훅 "암호를 몰라도 5분이면 라우터를 연다"(콘솔 앞 장면) → 부팅 순서 도식 → 레지스터 비트 슬라이드 → 실제 화면: Break가 부팅 뒤에는 무시되는 장면 → 라우터·스위치 절차 비교 표 → 물리 보안 한 줄 → 4장 떡밥("로그의 시각이 장비마다 다르다").
- 실습편(약 10분): 실습 3-1 녹화. 초기화 → 로그인 실패 → 전원 껐다 켜기 → 부팅 끝난 뒤 Break(무시됨) → 다시 껐다 켜고 바로 Break → confreg → 실수 재현(`copy running-config startup-config`를 먼저 치려다 멈추고 이유 설명) → 정순서 복구 → 레지스터 원복 → 채점 100%. 실습 3-3은 tftpdnld 진행 화면만 보인다.

## 실제 장비와의 차이
- 전원 끄고 켜기·Break·Mode 단추는 CLI 창 위쪽 단추로 대신한다(`web/ui/ops.js`). 부팅 중 Break 허용 시간은 "콘솔에 입력하기 전까지"로 단순화했다.
- ROMMON에서 레지스터 Break 비트를 끄면(0x2002) 부팅 후에도 Break가 듣는다(test/ops.test.js). 실제 장비와 같은 동작이지만 원고에서는 다루지 않는다.
- 스위치 boot loader 명령은 복구에 필요한 것만 있다(`src/ios/ops.js` 750~778행: flash_init, dir, rename, delete, boot, reset, set, load_helper, help).

## 확인 문제 후보
- `show version` 마지막 줄 세 가지를 주고 다음 부팅 때 startup-config를 읽는지 판단하기(목표 2).
- 복구 중 `copy running-config startup-config`를 먼저 하면 생기는 결과(목표 3).
- 스위치 복구 뒤 VLAN이 남아 있는 이유를 파일 이름으로 설명하기(목표 4).
- tftpdnld 변수 중 하나가 빠진 화면을 주고 빠진 변수를 찾기(목표 5).
- 부팅이 끝난 뒤 Break가 무시된 화면을 주고 다음 행동 쓰기(목표 1).

## 참고 자료
- [1] Cisco, Password Recovery Procedure for the Cisco 2900 Series Integrated Services Routers (원고 쓸 때 URL 확인)
- [2] Cisco, Password Recovery Procedure for the Catalyst 2960 Series Switches (원고 쓸 때 URL 확인)
- [3] Cisco, ROM Monitor Recovery / tftpdnld 문서 (원고 쓸 때 URL 확인)

## 열린 문제
- 새 랩 2개(nf-04, nf-05). 두 랩 모두 시작 상태에 ROM 모니터·boot loader 상태가 있어야 하는데, 이 상태는 저장·불러오기에서 유지된다(test/ops.test.js 'state survives save/load: … ROM monitor'). 랩 검사로 다시 확인한다.
- 빈 곳: `no service password-recovery`. `service` 명령은 timestamps·dhcp·config·tcp-keepalives만 받고(`src/ios/config.js` 106행), `show version`은 늘 "The password-recovery mechanism is enabled."를 찍는다(`src/ios/ops.js` 153행). 장비실 출입 통제와 함께 NH 1과 범위를 나눈다.

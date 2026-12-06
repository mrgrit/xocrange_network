# 1장. 설정 파일과 백업·복원

- 팩: NF 네트워크 일상 운영 · 장 1 / 전체 8
- 선수: NA 1(running/startup-config), NB 1(라우팅 표), NB 6(ACL)
- 시나리오: 누리마켓 n2 → NOC-SRV에 장비별 백업 파일(이름 규칙 적용)이 쌓이고, 저장 누락으로 날아간 설정을 백업으로 되살린 기록이 남는다
- 분량 목표: 교재 약 22쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nf-02a-backup-upgrade, 백업 단계) / 엔진 있음(test/ops.test.js 'copy running-config/startup-config/flash to and from TFTP', 'FTP copy uses the router credentials', 'TFTP crosses the simulated network') / 검증+(nf-01a-backup-restore), 검증+(nf-01b-unsaved-reload) — `test/labs-ndnf.test.js`에 랩마다 다른 정답과 오답 3종

## 장의 질문
장비 설정을 잃었을 때 어디에 남겨 둔 무엇으로 되살리는가?

## 학습 목표
1. 라우터·스위치의 저장소(RAM, NVRAM, 플래시)를 `show`·`dir` 명령으로 구분해 각 파일이 어디에 있는지 말할 수 있다.
2. TFTP와 FTP로 running-config·startup-config를 서버에 올리고, 서버 화면에서 파일 이름·크기·내용을 확인할 수 있다.
3. 백업 파일로 startup-config를 복원하고 재시작 뒤 설정이 돌아왔는지 확인할 수 있다.
4. `copy tftp: running-config`(병합)와 `copy tftp: startup-config` + 재시작(교체)의 결과 차이를 출력으로 설명할 수 있다.
5. 백업 파일 이름 규칙과 작업 전후 백업 원칙을 티켓에 적용할 수 있다.

## 새로 설명하는 개념
- 플래시와 NVRAM: 장비 안의 파일 시스템 두 곳. 무엇이 어디에 저장되는지(`flash:`의 IOS 이미지, `nvram:`의 startup-config)까지 설명한다.
- TFTP: UDP 69로 첫 요청을 보내고 데이터는 양쪽이 고른 임시 포트로 주고받는다는 것, 인증이 없다는 것까지. RFC 1350 수준의 동작 순서만 다룬다.
- FTP: TCP 21 제어 연결과 계정 로그인. 장비 쪽 `ip ftp username`·`ip ftp password`가 어디에 쓰이는지까지.
- 병합과 교체: running-config로 복사하면 줄이 더해질 뿐 지워지지 않는다는 것. 교체는 startup-config를 바꾸고 재시작하는 방법으로 설명한다.
- 백업 파일 이름 규칙: `<장비>-<날짜>-<작업>.cfg` 형식과 작업 전후 백업.

## 준비와 완료 기준
- 준비: NB 10장까지의 누리마켓 n2 망 또는 `nf-01a-backup-restore` 랩을 불러온다. NOC-SRV의 TFTP·FTP 서비스가 켜져 있다.
- 완료 기준: NOC-SRV에 장비 4대의 백업 파일이 규칙대로 있고(TFTP 셋, FTP 하나), HQ-A1의 startup-config와 저장 누락으로 지워진 BS-R1 설정이 백업에서 복원되어 두 랩 채점이 100%다.

## 절 구성
### 1.1 장비 안의 저장소
설정이 RAM(running-config)과 NVRAM(startup-config) 두 곳에 있고, IOS 이미지는 플래시에 있다는 것을 장비 화면으로 확인한다. `show version`의 메모리 줄, `show flash:`의 이미지 목록과 남은 용량, `dir nvram:`, `show startup-config`의 "startup-config is not present" 상태를 차례로 본다.
- 핵심 개념: RAM, NVRAM, 플래시, running-config, startup-config
- 확인 명령: `show flash:`, `dir nvram:`, `show startup-config`, `show version`
- 그림 후보: 도식 1-1 저장소 네 곳과 복사 방향, 화면 1-1 `show flash:` 출력, 표 1-1 저장소별 내용·전원 차단 후 유지 여부

### 1.2 TFTP로 백업하기
HQ-R1에서 `copy running-config tftp:`를 실행하고 IOS 대화(서버 주소, 파일 이름)를 한 줄씩 읽는다. NOC-SRV 창의 TFTP 탭에서 파일과 크기를 확인한다. 경로에 ACL이 있으면 UDP 69만 열어서는 전송이 끝나지 않는다는 것을 nf-02a의 HQ ACL로 보여 준다.
- 핵심 개념: TFTP, UDP 69, 임시 포트, `ip tftp source-interface`
- 확인 명령: `copy running-config tftp:`, `copy startup-config tftp:`, `show access-lists`
- 그림 후보: 도식 1-2 TFTP 요청·데이터 교환 순서, 화면 1-2 NOC-SRV TFTP 탭

### 1.3 FTP로 백업하기
같은 백업을 FTP로 올리고 "Incorrect Login/Password" 오류를 먼저 겪은 뒤 장비에 FTP 계정을 넣는다. TFTP와 FTP를 인증·전송 방식으로 비교하고, 누리마켓에서는 장비 설정 파일을 FTP 계정이 있는 폴더에 둔다는 운영 규칙으로 정리한다.
- 핵심 개념: FTP, TCP 21, 서버 계정, `ip ftp username/password`
- 확인 명령: `copy running-config ftp:`
- 그림 후보: 표 1-2 TFTP와 FTP 비교(포트, 인증, 오류 메시지)

### 1.4 복원: 병합과 교체
백업 파일을 `copy tftp: running-config`로 받으면 기존 줄이 남는 것을 확인한다. 같은 파일을 `copy tftp: startup-config`로 받고 재시작해 설정 전체가 바뀌는 것과 비교한다. 두 결과의 `show running-config` 차이를 표로 남긴다.
- 핵심 개념: 병합, 교체, `configure memory`
- 확인 명령: `copy tftp: running-config`, `copy tftp: startup-config`, `reload`
- 그림 후보: 도식 1-3 병합과 교체의 결과 비교

### 1.5 저장 누락 사고
running-config만 바꾸고 저장하지 않은 장비가 재시작되면 무엇이 사라지는지 재현한다. `reload`가 묻는 "System configuration has been modified. Save?"를 읽는 법과, 저장 상태를 `show startup-config`와 비교하는 법을 다룬다. 사라진 설정은 1.2에서 만든 백업으로 되살린다.
- 핵심 개념: 저장, `write memory`, 재시작 확인 질문
- 확인 명령: `copy running-config startup-config`, `write memory`
- 그림 후보: 화면 1-3 reload 저장 질문

### 1.6 백업 운영 규칙
설명만. 파일 이름 규칙, 작업 전·후 백업, 보관 위치(NOC-SRV TFTP·FTP 폴더)와 보관 기간을 정한다. 7장 변경 절차와 8장 종합 평가가 이 규칙을 채점한다.
- 핵심 개념: 백업 주기, 작업 전후 백업, 이름 규칙
- 확인 명령: 없음
- 그림 후보: 표 1-3 누리마켓 백업 규칙

## 실습
### 실습 1-1 장비 4대 백업과 startup-config 복원 (약 35분) — 검증+(nf-01a-backup-restore)
- 상황: 티켓 OPS-0101(요청: 운영팀장). "장비 설정 백업이 한 번도 없다. 오늘 안으로 HQ-R1·HQ-D1·HQ-A1·BS-R1의 설정을 NOC-SRV에 받아 두고, HQ-A1은 백업으로 복원 시험까지 해 달라." 시작 상태에서 HQ-A1의 startup-config는 옛 내용(기본 게이트웨이 10.20.99.254, Fa0/11에 VLAN 10 없음)이고 running-config는 맞지만 저장되지 않았다.
- 하는 일: HQ-R1에서 저장소 확인(`dir nvram:`, `show flash:`) → 본사 세 장비는 `copy running-config tftp:`로 `<장비>-20261206-base.cfg` 업로드 → BS-R1은 `ip ftp username`·`ip ftp password`를 넣고 `copy running-config ftp:` → HQ-A1의 startup-config와 running-config 비교 → HQ-A1에서 `write erase`, `copy tftp: startup-config`, `reload`(저장하겠냐는 물음에는 저장하지 않음).
- 확인: NOC-SRV TFTP·FTP 탭의 파일 목록, HQ-A1 `show startup-config`, 재시작 후 HQ-A1 → NOC-SRV, HQ-PC1 → NOC-SRV `ping`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-01a-backup-restore)

### 실습 1-2 저장하지 않은 변경이 사라진 아침 (약 25분) — 검증+(nf-01b-unsaved-reload)
- 상황: 티켓 OPS-0102(요청: 물류센터 현장). "어젯밤 정전 뒤 BS-R1이 다시 켜졌는데 창고 LAN 사용자가 본사에 접속하지 못한다." 시작 상태에서 BS-R1은 전날 넣은 창고 LAN 설정(Gi0/2 설명 WAREHOUSE-LAN, 10.30.20.1/24, OSPF network 10.30.20.0)을 저장하지 않은 채 재시작되어 잃었고, NOC-SRV에는 그 변경이 들어간 백업 `BS-R1-20261205.cfg`가 있다. 창고 쪽에 BS-SW2와 WH-PC1(10.30.20.11)이 있다.
- 하는 일: BS-R1 `show version`으로 재시작 이유 확인 → `show running-config`와 전날 백업 비교 → 빠진 줄 찾기 → 백업을 `copy tftp: running-config`로 병합 → 동작하지 않는 부분이 남으면 고침 → 확인 → 저장. startup-config를 백업으로 바꾸고 저장 없이 재시작하는 방법도 정답으로 채점된다.
- 확인: WH-PC1 → NOC-SRV `ping`, HQ-R1 `show ip route 10.30.20.0`, BS-R1 `show startup-config`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-01b-unsaved-reload). 병합한 설정 텍스트의 인터페이스는 `shutdown` 줄이 없으면 켜진다(`src/ios/cli.js:634`). 실제 IOS의 병합은 꺼진 인터페이스를 켜지 않으므로 원고에는 병합 뒤 `no shutdown`이 필요하다고 쓴다(실제 장비와의 차이 참고).

### 실습 1-3 경로 ACL 때문에 끝나지 않는 TFTP (약 10분) — 랩 `nf-02a-backup-upgrade`(1~2단계)
- 상황: 2장 실습의 앞부분을 미리 한다. 부산 물류센터 라우터의 백업이 본사 서버 대역 앞 ACL에 막혀 시간 초과가 난다.
- 하는 일: BR1에서 백업 시도 → HQ `show access-lists DC-OUT` 읽기 → UDP 허용 줄 넣기 → 다시 백업.
- 확인: SRV(10.20.100.10) TFTP 탭의 `BR1-confg`.
- 원상복구: 2장에서 이 랩을 이어서 끝까지 한다.
- 엔진: 검증(nf-02a-backup-upgrade)

## 채점
- nf-01a-backup-restore(17점, 9항목, 시작 11.8%): `tftpFile`(NOC-SRV, 본사 세 장비 파일, `^hostname <장비>$`, HQ-A1 파일은 기본 게이트웨이 10.20.99.1까지), `config`(BS-R1 `ip ftp username`), `tftpFile`(service: ftp, BS-R1 파일), `show`(HQ-A1 `show startup-config`에 Fa0/11 VLAN 10과 게이트웨이 10.20.99.1), `saved`(HQ-A1), `ping`(HQ-A1 → NOC-SRV, HQ-PC1 → NOC-SRV).
- nf-01b-unsaved-reload(13점, 7항목, 시작 23.1%): `ping`(WH-PC1 → NOC-SRV), `show`(BS-R1 Gi0/2 주소와 up/up), `config`(Gi0/2 설명), `route`(HQ-R1이 10.30.20.0/24를 O로), `ping`(BS-PC1 → NOC-SRV, 유지), `show`(`show startup-config`에 창고 LAN 설정), `saved`(BS-R1).
- nf-02a-backup-upgrade: 2장 채점 참고(`tftpFile` BR1-confg, SW-BR-confg 포함).

## 영상
- 강의편(약 10분): 훅 "설정 파일은 전원 버튼 한 번에 사라진다"(저장 안 한 라우터 재시작 장면) → 저장소 네 곳 도식 → `show flash:`·`dir nvram:` 실제 화면 → TFTP 교환 순서 도식과 시뮬레이션 모드의 TFTP 흐름 → 병합과 교체 비교 → 백업 이름 규칙 → 정리와 2장 떡밥("이번엔 이미지가 없다").
- 실습편(약 10분): 실습 1-2 녹화. 랩 초기화 → 사용자 신고 재현(ping 실패) → `show running-config`를 엉뚱한 곳부터 읽다가 백업과 비교 → 빠진 줄 발견 → 병합 → ping 성공 → `write memory` → 채점 100%. 실습 1-1은 결과 화면(TFTP 탭)만 보인다.

## 실제 장비와의 차이
- 전송은 즉시 끝나고 속도 값은 계산값이다(`src/ios/ops.js`).
- TFTP 서버 파일은 NOC-SRV 창에서 바로 열어 볼 수 있다. 실제 TFTP 서버는 운영체제의 폴더를 따로 열어야 한다(`web/ui/ops.js`).
- FTP 서버 계정 기본값은 cisco/cisco다(`src/engine/storage.js` 204행). 원고에서는 랩에 계정을 따로 넣는다.
- 설정 텍스트를 병합(`copy tftp: running-config`)할 때 텍스트에 나온 인터페이스는 `shutdown` 줄이 없으면 켜진다(`src/ios/cli.js:634`, startup-config 적재와 같은 경로). 실제 IOS의 병합은 꺼진 인터페이스를 켜지 않는다. 실습 1-2의 참고 답은 병합 뒤 `no shutdown`을 넣는다.
- 재시작 이유(`show version`의 마지막 재시작 기록)는 저장·불러오기 뒤 남지 않는다(`src/engine/storage.js` `opsToJSON` 293행). 그래서 실습 1-1은 재시작 표시 대신 startup-config 내용으로 채점한다.

## 확인 문제 후보
- `show flash:`와 `dir nvram:` 출력을 주고 startup-config가 있는지, 이미지가 몇 개인지 묻기(목표 1).
- 경로 ACL에 `permit udp any host <서버> eq tftp`만 있을 때 백업이 시간 초과되는 이유(목표 2).
- 백업 파일과 현재 running-config를 주고 `copy tftp: running-config` 뒤 결과 설정을 쓰게 하기(목표 4).
- 재시작 후 설정이 사라진 장비의 `show startup-config` 출력을 주고 원인과 복구 순서 쓰기(목표 3).
- 작업 티켓을 주고 백업 파일 이름 두 개(전·후)를 규칙대로 쓰기(목표 5).

## 참고 자료
- [1] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [2] RFC 959, File Transfer Protocol (FTP). https://www.rfc-editor.org/rfc/rfc959
- [3] Cisco IOS Configuration Fundamentals Configuration Guide, Managing Configuration Files (원고 쓸 때 URL 확인)

## 열린 문제
- (해결) 새 랩 2개를 `nf-01a-backup-restore`, `nf-01b-unsaved-reload`로 썼다. nf-01b의 시작 상태는 build에서 변경 → 백업 파일을 NOC-SRV 저장소에 직접 기록 → `reload`(저장 안 함)로 만들고, 랩 검사(저장·불러오기 후 동일)를 통과한다. build 안에서는 망 수렴이 일어나지 않아 TFTP 전송을 쓸 수 없다.
- `more flash:`·`verify` 같은 파일 내용 확인 명령이 없다(grep 결과 없음). 원고는 서버 창에서 내용을 확인하게 쓴다.
- 1.4 병합 실험은 7장 되돌리기와 겹친다. 7장에서는 결과만 상기한다.

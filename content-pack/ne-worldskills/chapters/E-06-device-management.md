# E-06. 장비 관리

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 6 / 전체 12
- 전제 팩: NA 1, NF 1·2·3·4·5
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 22쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/ops.test.js`(TFTP 복사와 IOS 대화, TFTP 경로의 ACL, FTP 계정, flash 삭제·이름 바꾸기, boot system과 reload, Break·rommon confreg 0x2142, rommon tftpdnld, 스위치 암호 복구 "Mode button, flash_init, rename config.text" `:222`), grader `tftpFile`·`flashFile`·`cli`(`src/grader/ops-checks.js`), `saved`, 검증(ccna-20-backup-upgrade), 검증(ccna-21-password-recovery), 검증(ccna-17-mgmt-services). 스위치 암호 복구 랩은 없다
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
장비 설정과 IOS 이미지를 서버로 백업·복원하고, 이미지를 바꿔 부팅하며, 암호를 모르는 라우터·스위치를 설정을 잃지 않고 되살리는 능력.

## 학습 목표
1. running-config·startup-config·IOS 이미지를 TFTP·FTP로 백업하고 서버 파일 목록으로 확인한다.
2. 새 IOS 이미지를 flash에 받아 `boot system`으로 지정하고 재부팅 뒤 `show version`으로 확인한다.
3. 라우터를 rommon에서 confreg 0x2142로 올려 암호를 바꾸고 원래 설정을 살린 뒤 0x2102로 되돌린다.
4. 스위치를 부트 로더에서 `flash_init`과 `config.text` 이름 바꾸기로 복구한다.
5. NTP·Syslog로 작업 기록이 시각과 함께 서버에 남게 한다.

## 새로 설명하는 개념
- 없음. 작업마다 "되돌릴 수 없는 단계"(flash 삭제, `erase`)를 표시하고 그 전에 백업을 확인하는 순서를 해설 요점에 둔다.

## 준비와 완료 기준
- 준비: 새 랩 `skills-e06-device-mgmt`. 라우터 한 대와 스위치 한 대는 암호를 모르는 상태로 시작한다.
- 완료 기준: 서버에 요구된 이름의 백업 파일들이 있고, 업그레이드 대상 라우터가 새 이미지로 부팅되며, 잠긴 두 장비에 새 암호로 콘솔 로그인되고 원래 설정이 살아 있다. 설정 저장과 레지스터 복귀까지 마친다. 채점 100%.

## 과제 구성
- 토폴로지(제안, 약 8대): R1(업그레이드 대상), R2(암호 잠김), SW1(암호 잠김), SW2, TFTP·FTP 서버, NTP·Syslog 서버, ADMIN PC.
- 요구사항 요지: 백업 파일 이름 규칙(장비 이름-종류), R1 running-config TFTP, R2 startup-config FTP(계정 제공), R1 새 이미지 받기·`boot system`·재부팅, 이전 이미지 지우기 금지, R2 암호 복구와 새 enable secret·콘솔 암호, SW1 스위치 암호 복구, 모든 장비 NTP·Syslog·타임스탬프, SNMP 커뮤니티(읽기 전용), 저장.

## 과제 읽기
작업을 "되돌릴 수 있는 것"과 "되돌릴 수 없는 것"으로 나누고, 되돌릴 수 없는 작업 앞에 백업 확인 단계를 넣는다. 암호 복구는 전원 조작이 들어가므로 순서표(Break 시점, confreg, 부팅, `copy startup-config running-config`, 암호 변경, 레지스터 복귀, 저장)를 미리 쓴다.

## 설계(주소·VLAN·경로 표)
- 주소 표: 관리망 서브넷, 장비 관리 주소, 서버 주소.
- 파일 표: 백업 파일 이름, 서버, 프로토콜, 확인 방법.
- 복구 순서표: 라우터와 스위치 각각의 단계와 확인 출력.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | 되돌릴 수 있음/없음, 파일 표, 복구 순서표 |
| 2 | 관리망·서버 도달 | 20분 | 관리 주소, 서버 `ping` |
| 3 | 백업 | 35분 | TFTP·FTP 백업, 서버 파일 확인 |
| 4 | IOS 업그레이드 | 40분 | 이미지 받기, `boot system`, reload, `show version` |
| 5 | 라우터 암호 복구 | 40분 | rommon, 0x2142, 설정 살리기, 0x2102 |
| 6 | 스위치 암호 복구 | 35분 | 부트 로더, flash_init, 이름 바꾸기 |
| 7 | NTP·Syslog·SNMP | 20분 | 전 장비 |
| 8 | 자가 채점·저장 | 30분 | 대조표, 저장 |

## 자가 채점
서버 파일 목록에서 백업 파일 이름, R1 `show flash:`의 두 이미지, `show version`의 System image file과 Configuration register, `show running-config | include boot`, R2·SW1 콘솔 새 암호 로그인과 원래 호스트 이름·인터페이스 설정, `show ntp status`, 서버 Syslog 화면.

## 해설 요점
- 0x2142로 부팅하면 startup-config를 읽지 않는다. 암호를 바꾸기 전에 `copy startup-config running-config`로 설정을 살리고, 인터페이스가 shutdown으로 돌아오는지 확인한다.
- `config-register 0x2102`를 넣고 저장하지 않으면 다음 재부팅에서 다시 설정을 건너뛴다.
- 스위치는 rommon이 아니라 부트 로더(`switch:`)에서 `flash_init` 뒤 `config.text` 이름을 바꾼다(`src/ios/ops.js:3`, `:317-322`).
- TFTP 경로에 ACL이 있으면 UDP 69만 열어서는 부족하다(`test/ops.test.js` "port 69 alone is not enough").

## 실습
### 과제 E-06 (240분) — 새로 씀 `skills-e06-device-mgmt`
- 상황: 장비 교체 주간. 백업, 이미지 교체, 잠긴 장비 복구를 한 번에 처리한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(머리 참고).

## 채점
- 쓸 검사(100점, 다섯 영역): 백업(`tftpFile` service tftp·ftp, match로 호스트 이름 확인), 업그레이드(`flashFile` 새·옛 이미지, `show` show version 이미지 이름), 암호 복구(`cli` 새 암호로 콘솔 로그인 2건, `show` 원래 설정 항목, `show` 레지스터 0x2102), 관리(`show` ntp status, `syslog`, `config` SNMP), 마감(`saved`).

## 영상
- 과제 풀이편(약 15분): 훅 — 암호를 모르는 라우터 콘솔에 "Password:"만 반복되는 장면 → 되돌릴 수 있음/없음 표 → 백업과 서버 파일 확인 → IOS 업그레이드와 재부팅 → rommon에서 0x2142, 설정을 살리지 않고 저장해 설정을 날리는 실수, 되감기, 바른 순서 → 스위치 부트 로더 복구 → 채점 결과 → 다음 과제(IPv6) 예고.

## 실제 장비와의 차이
- Break 입력은 부팅 중에만 받는다(`test/ops.test.js` "Break is only accepted while booting"). 실제 장비처럼 시간 창이 있지만 그 길이는 시뮬레이터 기준이다.
- IOS 이미지는 이름·크기·날짜만 가진 파일 항목이고 버전은 파일 이름에서 읽는다(`src/engine/storage.js:43-48`). 이미지 검증 명령(`verify /md5`)은 없다(`src/ios`에 0건).
- SNMP는 설정과 `show snmp`만 있고 조회 도구가 없다(`test/mgmt.test.js` "SNMP show commands", `docs/content-pack-estimate.md` 4절 우선 2).

## 확인 문제 후보
- 0x2142로 부팅한 뒤 바로 `copy running-config startup-config`를 하면 무엇을 잃는가?
- `boot system`을 넣었는데 이전 이미지로 부팅됐다. 확인할 출력 두 가지를 쓴다.
- 스위치 암호 복구에서 `config.text` 이름을 바꾸는 이유를 쓴다.
- TFTP 백업이 실패한다. 경로상 ACL에서 열어야 하는 것을 쓴다.

## 참고 자료
- [1] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [2] RFC 959, File Transfer Protocol (FTP). https://www.rfc-editor.org/rfc/rfc959
- [3] Cisco, Password Recovery Procedure for Cisco Routers / Catalyst Switches (원고 쓸 때 URL 확인)

## 열린 문제
1. 스위치 암호 복구는 엔진에만 있고 랩이 없다(`test/ops.test.js:222`). NF 3장 랩과 함께 쓸지 정한다.
2. 설정 비교·되돌리기(`archive`, `configure replace`)는 없다. `archive`는 받아서 저장만 한다(`src/ios/config.js:328`), `configure replace` 0건.

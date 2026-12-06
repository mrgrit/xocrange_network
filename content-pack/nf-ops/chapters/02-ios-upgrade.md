# 2장. IOS 이미지 관리와 업그레이드

- 팩: NF 네트워크 일상 운영 · 장 2 / 전체 8
- 선수: NF 1(백업·TFTP), NB 6(ACL)
- 시나리오: 누리마켓 n2 → 부산 물류센터 라우터가 새 IOS로 동작하고, 옛 이미지가 예비 부팅 이미지로 남는다
- 분량 목표: 교재 약 18쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nf-02a-backup-upgrade, test/ops.test.js에 다른 정답·오답 검사) / 엔진 있음(test/ops.test.js 'Not enough space on device', 'delete, rename, erase and local copies on flash', 'reload boots the boot system image, falls back to the first image') / 검증+(nf-02b-flash-space-upgrade) — `test/labs-ndnf.test.js`에 다른 정답(백업·삭제 순서 바꿈, `no boot system` 뒤 두 줄)과 오답 3종(npe 이미지 백업 없이 삭제, 예비 boot 줄 누락, 재시작 안 함)

## 장의 질문
이미지를 바꾸다 장비가 켜지지 않는 일을 어떻게 막는가?

## 학습 목표
1. IOS 이미지 파일 이름에서 플랫폼·기능 세트·버전을 읽어 낼 수 있다.
2. `show flash:`의 남은 용량과 새 이미지 크기를 비교해 업그레이드 가능 여부를 판단하고, 필요하면 지울 파일을 고를 수 있다.
3. `boot system`을 새 이미지·예비 이미지 순서로 설정하고 startup-config에 저장해야 하는 이유를 설명할 수 있다.
4. 재시작 후 `show version`으로 동작 중인 이미지와 버전을 확인할 수 있다.

## 새로 설명하는 개념
- IOS 이미지와 이름 규칙: `c2900-universalk9-mz.SPA.155-3.M4a.bin`을 조각내 읽는 법까지.
- boot system: 부팅할 때 읽는 이미지 목록, 첫 이미지를 못 읽으면 다음 줄, 목록이 없으면 플래시의 첫 이미지.
- 플래시 용량 계획: 총량·사용량·남은 용량, 업그레이드 전에 옛 이미지를 지울지 남길지 판단.

## 준비와 완료 기준
- 준비: 1장 실습 1-3에서 시작한 `nf-02a-backup-upgrade`를 이어서 한다.
- 완료 기준: BR1이 15.5(3)M4a로 동작하고(`show version`), 옛 이미지가 두 번째 `boot system`으로 남고, 작업 전후 백업이 서버에 있으며 채점이 100%다.

## 절 구성
### 2.1 IOS 이미지 읽기
`show version`의 첫 줄과 "System image file" 줄을 읽고, 플래시의 이미지 파일 이름과 연결한다. 이름의 각 조각(플랫폼, universalk9 기능 세트, mz 압축 형식, 버전)을 표로 정리한다.
- 핵심 개념: IOS 이미지, 기능 세트, 버전 표기
- 확인 명령: `show version`, `show flash:`
- 그림 후보: 도식 2-1 이미지 이름 분해, 화면 2-1 `show version` 앞부분

### 2.2 플래시 용량과 파일 정리
새 이미지 크기(108,140,024바이트)와 `show flash:`의 남은 용량을 비교한다. 공간이 모자라면 `delete`로 옛 파일을 지우되, 예비 부팅용 이미지는 남기는 판단 기준을 세운다. 지우기 전 백업(`copy flash: tftp:`)을 먼저 한다.
- 핵심 개념: 플래시 총량·남은 용량, 예비 이미지
- 확인 명령: `dir flash:`, `delete flash:<파일>`, `copy flash: tftp:`
- 그림 후보: 표 2-1 업그레이드 전후 플래시 사용량

### 2.3 새 이미지 내려받기와 boot system
`copy tftp: flash:`로 새 이미지를 받고, `boot system flash:<새 이미지>` 다음 줄에 옛 이미지를 둔다. 부팅 때 읽는 것은 startup-config의 `boot system`이라는 점을 재시작 전 저장으로 확인한다.
- 핵심 개념: `boot system` 순서, 저장과 부팅의 관계
- 확인 명령: `copy tftp: flash:`, `show running-config | include boot`, `show startup-config`
- 그림 후보: 도식 2-2 부팅 때 이미지를 고르는 순서

### 2.4 재시작과 확인
`reload` 후 `show version`의 버전과 이미지 파일을 확인하고 작업 후 백업을 올린다. 새 이미지를 지운 상태로 재시작해 두 번째 `boot system`이 쓰이는 것도 보여 준다(화면 밖 시험 결과만).
- 핵심 개념: 업그레이드 확인, 예비 이미지로 부팅
- 확인 명령: `reload`, `show version`
- 그림 후보: 화면 2-2 재시작 후 `show version`

### 2.5 업그레이드 작업 계획
설명만. 작업 창(시간), 사전 백업, 이미지 무결성 확인(MD5), 되돌리기 계획(예비 이미지, 이전 설정 파일)을 하나의 작업 계획서로 묶는다. 실제 장비에서 하는 `verify /md5`는 시뮬레이터에 없으므로 서버 파일 크기 비교로 대신한다.
- 핵심 개념: 작업 계획서, 무결성 확인
- 확인 명령: 없음
- 그림 후보: 표 2-2 업그레이드 작업 계획서 양식

## 실습
### 실습 2-1 부산 물류센터 라우터 IOS 업그레이드 (약 40분) — 랩 `nf-02a-backup-upgrade`
- 상황: 티켓 OPS-0201(요청: 보안 점검). "BR1의 IOS 15.1(4)M4는 지원이 끝났다. 15.5(3)M4a로 올리고 작업 전후 설정을 본사 서버 대역의 SRV(10.20.100.10)에 남겨라."
- 하는 일: HQ ACL에 UDP 허용(1장에서 했으면 생략) → BR1·SW-BR 백업 → 새 이미지 내려받기 → 본사 공통 설정 병합 → `boot system` 두 줄 → 저장 → 재시작 → 작업 후 백업.
- 확인: `show flash:`, 재시작 후 `show version`, SRV TFTP 탭의 세 파일.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-02a-backup-upgrade)

### 실습 2-2 플래시가 모자란 라우터 업그레이드 (약 30분) — 검증+(nf-02b-flash-space-upgrade)
- 상황: 티켓 OPS-0202(요청: 운영팀). "HQ-R1을 새 이미지로 올리려는데 `copy tftp: flash:`가 'Not enough space on device'로 실패한다." 시작 상태에서 HQ-R1 플래시(256,487,424바이트)에 동작 중인 15.1(4)M4 이미지 말고도 되돌린 업그레이드의 15.3(3)M8 이미지(97,794,040바이트)와 기능 시험용 npe 15.4(3)M2 이미지(41,234,568바이트)가 남아 있다. 새 이미지는 108,140,024바이트다.
- 하는 일: HQ-R1 `show flash:`로 용량 계산 → 지울 두 이미지를 `copy flash: tftp:`로 NOC-SRV에 같은 이름으로 보관 → `delete` → `copy tftp: flash:`로 새 이미지 → `boot system` 두 줄(새 이미지, 동작 중이던 이미지) → 저장·재시작.
- 확인: `show flash:`의 남은 용량, `show version`, NOC-SRV TFTP 탭의 백업한 이미지.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-02b-flash-space-upgrade)

## 채점
- nf-02a-backup-upgrade: `show`(ACL UDP 허용), `tftpFile`(BR1-confg, SW-BR-confg, BR1-after.cfg), `flashFile`(새 이미지, 옛 이미지), `config`(병합 줄, boot system 순서), `show`(startup-config, `show version` 버전·이미지).
- nf-02b-flash-space-upgrade(16점, 10항목, 시작 18.8%): `tftpFile`(지운 두 이미지의 보관본), `flashFile`(두 이미지 absent, 예비 15.1 있음, 새 이미지 있음), `config`(boot system 두 줄 순서), `show`(`show version`에 15.5(3)M4a와 System image file), `saved`, `ping`(재시작 뒤 HQ-PC1 → BS-PC1).

## 영상
- 강의편(약 10분): 훅 "업그레이드 다음 날 장비가 ROMMON에서 멈췄다"(새 이미지만 남기고 지운 사고를 말로 설정) → 이미지 이름 분해 슬라이드 → `show flash:` 용량 계산 실제 화면 → boot system 순서 도식 → 예비 이미지로 부팅되는 화면 → 작업 계획서 → 3장 떡밥("이미지도 암호도 없을 때").
- 실습편(약 10분): 실습 2-2 녹화. 초기화 → `copy tftp: flash:` 실패 화면 → 용량 계산 → 동작 중 이미지를 지우려다 멈추고 `show version`으로 확인 → 시험용 이미지 백업·삭제 → 새 이미지 → 저장·재시작 → `show version` → 채점 100%. 실습 2-1은 재시작 후 `show version`만 보인다.

## 실제 장비와의 차이
- 이미지는 이름·크기만 가진 가상 파일이다. 이름에 든 버전 문자열로 `show version`의 버전이 정해진다(test/ops.test.js 'reload boots the boot system image').
- 재시작은 즉시 끝난다. 실제 장비는 이미지 압축 해제에 수 분이 걸린다.
- `verify /md5`가 없다(grep 결과 없음). 원고에서 무결성 확인은 설명만 한다.
- 라이선스(`license boot module`)는 NH 6 IPsec 실습에서 다룬다(`src/ios/config-crypto.js`).

## 확인 문제 후보
- 이미지 파일 이름 세 개를 주고 버전 순서대로 늘어놓기(목표 1).
- `show flash:` 출력과 새 이미지 크기를 주고 지워야 할 최소 파일 고르기(목표 2).
- running-config에만 `boot system`을 넣고 저장하지 않은 채 재시작했을 때 부팅 이미지 예측(목표 3).
- 재시작 후 `show version` 출력을 주고 업그레이드가 성공했는지 판단 근거 두 줄 쓰기(목표 4).

## 참고 자료
- [1] Cisco, Software Images and Upgrading on Cisco ISR G2 (원고 쓸 때 URL 확인)
- [2] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350

## 열린 문제
- (해결) `nf-02b-flash-space-upgrade`의 시작 상태는 build에서 이미지 파일을 플래시 저장소에 직접 넣어 만든다(build 안에서는 망 수렴이 없어 TFTP 전송을 쓸 수 없다). 플래시 총량 256,487,424바이트에 맞춰 두 이미지를 지워야만 새 이미지가 들어가게 크기를 정했다.
- `verify /md5`·`more` 명령이 있으면 2.5를 실습으로 바꿀 수 있다(OUTLINE 7절 우선 3).

# 2장. IOS 이미지 관리와 업그레이드

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(커밋 7ba57a9). 화면 촬영 반영.

보안 점검에서 부산 물류센터 라우터 BR1이 지적을 받았다. BR1이 돌리는 IOS 15.1(4)M4는 제조사 지원이 끝난 버전이라 보안 수정이 더 나오지 않는다. 운영팀은 티켓 OPS-0201로 15.5(3)M4a로 올리는 작업을 받았다. IOS 업그레이드는 라우터가 켜질 때 읽는 프로그램 파일을 바꾸는 작업이다. 새 파일이 깨졌거나 이름을 잘못 적었거나 옛 파일을 지워 버렸으면, 재시작한 라우터는 IOS 없이 멈추고 부산 물류센터 전체가 본사와 끊긴다. 이미지를 바꾸다 장비가 켜지지 않는 일을 어떻게 막는가?

## 학습 목표

1. IOS 이미지 파일 이름에서 플랫폼·기능 세트·버전을 읽어 내고 `show version`의 버전 줄과 연결한다.
2. `show flash:`의 남은 용량과 새 이미지 크기를 비교해 업그레이드 가능 여부를 판단하고 모자라면 지울 파일을 고른다.
3. `boot system`을 새 이미지·예비 이미지 순서로 설정하고 startup-config에 저장해야 하는 이유를 부팅 순서로 설명한다.
4. 재시작 후 `show version`으로 동작 중인 이미지와 버전을 확인하고 새 이미지를 읽지 못할 때 예비 이미지로 부팅되는 것을 확인한다.

![도식 2-1](images/ch02/diagram-02-01.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-01.mmd -->

**도식 2-1.** 2장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 콘솔, 서버 창의 「TFTP」 탭, PC 창의 「명령 프롬프트」 탭, 상단 「실습」·「채점」 |
| 선행 조건 | NF 1장 1.1의 저장소(RAM·NVRAM·플래시), 1.2의 TFTP 백업과 경로 ACL, 1.4의 병합(`copy tftp: running-config`), 1.5의 `reload` 저장 질문. NB 6장 6.3·6.4의 이름 있는 확장 ACL과 순서 번호 |
| 실습 랩 | `NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드`(nf-02a-backup-upgrade), `NF 2-2 — 플래시가 모자란 라우터 업그레이드`(nf-02b-flash-space-upgrade) |
| 완료 기준 | BR1이 15.5(3)M4a로 동작하고(`show version`), 옛 이미지가 두 번째 `boot system`으로 남고 작업 전후 백업 세 파일이 SRV에 있다. HQ-R1이 15.5(3)M4a로 동작하고 지운 두 이미지가 NOC-SRV에 있다. 두 랩 채점 100%(18/18, 16/16점) |
| 남길 기록 | C2-02(작업 전 플래시), C2-10(내려받은 뒤 플래시), C2-15(저장한 `boot system`), C2-17(재시작 뒤 `show version`), C2-20(예비 이미지로 부팅한 메시지), 표 2-6(HQ-R1 단계별 남은 용량) |
| 원상복구 | 두 랩 모두 랩 다시 불러오기. 3장은 자기 랩에서 시작한다 |

## 2.1 IOS 이미지 읽기

IOS(Internetwork Operating System)는 Cisco 라우터·스위치의 운영체제이다. IOS는 하나의 파일(이미지)로 배포되고 장비의 플래시에 저장된다. 장비가 켜지면 ROM의 부트스트랩 프로그램이 플래시에서 이미지를 골라 RAM에 풀어 놓고 실행한다. 이어서 IOS가 NVRAM의 startup-config를 읽어 running-config를 만든다(1장 1.1). 플래시의 이미지 파일은 실행 중에는 쓰이지 않으므로 실행 중에도 지우거나 이름을 바꿀 수 있다. 그 결과는 다음 재시작 때 나타난다.

### 시뮬레이터에서 직접 확인

NetSim 상단의 「실습」에서 `NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드`를 연다. 1장 실습 1-3에서 앞부분을 해 둔 랩이다. 부산 물류센터 라우터 BR1, 본사 라우터 HQ, 본사 서버 대역의 TFTP 서버 SRV, 부산 스위치 SW-BR로 이루어진다.

![화면 2-1](images/ch02/screen-02-01.png)

**화면 2-1.** nf-02a를 연 직후의 캔버스. BR1 Gi0/0이 HQ Gi0/0에, HQ Gi0/1이 SW-DC를 거쳐 SRV에, BR1 Gi0/1이 SW-BR에 물려 있다.
<!-- 촬영: nf-02a를 연 직후, 과제 창 닫음, 「전체 보기」 뒤 캔버스. shots/ch02.json 02-01 -->

![도식 2-2](images/ch02/diagram-02-02.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-02.mmd -->

**도식 2-2.** nf-02a 구성. HQ Gi0/1의 바깥 방향에 ACL DC-OUT이 걸려 있다.

**표 2-1.** nf-02a의 주소(과제 창 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| BR1 | Gi0/0 | 10.255.0.1/30 | HQ 쪽. 기본 경로 → 10.255.0.2 |
| BR1 | Gi0/1 | 10.30.10.1/24 | 부산 LAN |
| HQ | Gi0/0 | 10.255.0.2/30 | BR1 쪽 |
| HQ | Gi0/1 | 10.20.100.1/24 | 본사 서버 대역. DC-OUT(out) |
| SW-BR | Vlan1 | 10.30.10.2/24 | 부산 스위치 관리 주소, 게이트웨이 .1 |
| SRV | Fa0 | 10.20.100.10/24 | TFTP 서버, 게이트웨이 .1 |

**C2-01.** BR1 콘솔
```ios
BR1> enable
BR1# show version
```
- 목적: 지금 동작 중인 IOS의 버전과 이미지 파일을 확인한다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
Technical Support: http://www.cisco.com/techsupport
Copyright (c) 1986-2016 by Cisco Systems, Inc.

ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)

BR1 uptime is 0 minutes
System returned to ROM by power-on
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
Last reload type: Normal Reload
Last reload reason: power-on

Cisco CISCO2911/K9 (revision 1.0) with 491520K/32768K bytes of memory.
Processor board ID FTX1VD59PH
3 Gigabit Ethernet interfaces
2 Low-speed serial(sync/async) network interface(s)
DRAM configuration is 64 bits wide with parity disabled.
255K bytes of non-volatile configuration memory.
250476K bytes of ATA System CompactFlash 0 (Read/Write)
...
Configuration register is 0x2102
```

![화면 2-2](images/ch02/screen-02-02.png)

**화면 2-2.** BR1의 `show version`. 첫 줄의 `Version 15.1(4)M4`와 `System image file` 줄이 동작 중인 이미지를 가리킨다.
<!-- 촬영: nf-02a 시작 상태, BR1 enable 뒤 show version(C2-01과 같은 출력). shots/ch02.json 02-02 -->

업그레이드 작업에서 읽는 줄은 다섯 개다.

- 첫 줄: `C2900 Software`는 플랫폼, 괄호 안 `C2900-UNIVERSALK9-M`은 기능 세트, `Version 15.1(4)M4`는 동작 중인 IOS 버전이다.
- `ROM: System Bootstrap, Version 15.0(1r)M15`: ROM에 든 부트스트랩 프로그램의 버전이다. IOS를 바꿔도 이 줄은 바뀌지 않는다. ROM에서 도는 감시 프로그램(ROMMON)은 3장에서 다룬다.
- `System returned to ROM by power-on`, `Last reload reason`: 마지막으로 다시 켜진 이유이다. 전원을 넣어 켜졌으면 `power-on`, `reload` 명령으로 다시 켜졌으면 `reload`와 `Reload Command`가 나온다(2.4).
- `System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"`: 부팅 때 읽은 이미지 파일의 위치와 이름이다. 업그레이드가 끝났는지는 이 줄로 판단한다.
- `250476K bytes of ATA System CompactFlash 0`: 플래시의 총량이다. 250,476KB × 1,024 = 256,487,424바이트이다(2.2).

가운데의 `Technology Package License Information` 표는 이미지 안의 기능 가운데 라이선스로 켠 것을 보인다. BR1은 기본 패키지 `ipbasek9`만 켜져 있다. 보안 패키지(`securityk9`)를 켜는 일은 NH 6장의 IPsec 실습에서 한다. 마지막 줄의 `Configuration register is 0x2102`는 부팅 방법을 정하는 설정 레지스터 값이다. 0x2102는 「`boot system` 명령이 가리키는 이미지로 부팅하고 startup-config를 읽는다」는 보통 값이다. 다른 값은 3장에서 다룬다.

**C2-02.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# show flash:
```
- 목적: 플래시에 있는 파일과 크기, 남은 용량을 본다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin

222895656 bytes available (33591768 bytes used)
```

`-#-`는 파일 번호, `--length--`는 바이트 단위 크기, `path`는 파일 이름이다. 플래시에는 지금 동작 중인 이미지 하나(33,591,768바이트)만 있다. 마지막 줄은 남은 용량과 쓴 용량이다. C2-01의 `System image file`이 가리키는 파일과 이름이 같다.

**C2-03.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# dir flash:
```
- 목적: 같은 플래시를 `dir`로 보고 `show flash:`와 비교한다.

```
Directory of flash:/

    1  -rw-    33591768  Mar 6 2014 21:33:24 +00:00  c2900-universalk9-mz.SPA.151-4.M4.bin

256487424 bytes total (222895656 bytes free)
```

`dir flash:`는 파일마다 권한(`-rw-`, 읽기·쓰기)을 붙이고 마지막 줄에 총량과 남은 용량을 보인다. `show flash:`는 남은 용량과 쓴 용량을 보인다. 두 명령의 숫자는 256,487,424 = 222,895,656 + 33,591,768로 맞는다.

### IOS 이미지 파일 이름

이미지 파일 이름은 조각마다 뜻이 정해져 있다. 이름만 보고 어느 장비에서 도는지, 어떤 기능이 들었는지, 몇 버전인지를 안다(도식 2-3, 표 2-2).

![도식 2-3](images/ch02/diagram-02-03.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-03.mmd -->

**도식 2-3.** 새 이미지 이름의 조각. 하이픈(`-`)과 마침표(`.`)로 나눈다.

**표 2-2.** `c2900-universalk9-mz.SPA.155-3.M4a.bin`의 조각.

| 조각 | 뜻 | 확인하는 곳 |
|---|---|---|
| `c2900` | 플랫폼. Cisco 2900 시리즈 ISR(2901·2911·2921·2951)용 이미지이다. 다른 플랫폼 장비에서는 부팅되지 않는다 | `show version`의 `C2900 Software`, `Cisco CISCO2911/K9` |
| `universalk9` | 기능 세트. `universal`은 모든 기능을 한 이미지에 담고 라이선스로 켜는 형식, `k9`는 강한 암호화(AES 등)를 포함한다는 표시이다 | 첫 줄 괄호 `C2900-UNIVERSALK9-M`, 라이선스 표 |
| `mz` | 실행 형식. `m`은 RAM에서 실행, `z`는 압축된 이미지이다. 부팅할 때 압축을 푼다 | 부팅 메시지 `Self decompressing the image`(2.4) |
| `SPA` | Cisco가 서명한 운영용 이미지라는 표시이다 | 없음(이름에만 있다) |
| `155-3.M4a` | 버전 15.5(3)M4a. `155`가 15.5, `-3`이 괄호 안 (3), `M4a`가 괄호 뒤 M4a이다 | 첫 줄 `Version 15.5(3)M4a` |
| `bin` | 바이너리 파일 확장자 | 없음 |

버전 `15.5(3)M4a`에서 15.5는 릴리스 번호, (3)은 그 릴리스의 유지보수 번호, `M`은 장기 유지보수(Extended Maintenance) 계열, 4는 재빌드 번호, `a`는 재빌드를 다시 고친 판이다. 같은 계열에서는 앞자리부터 수를 비교해 버전 순서를 정한다. 15.1(4)M4 < 15.3(3)M8 < 15.5(3)M4a이다. 이름에 `_npe`가 붙은 `universalk9_npe`는 데이터 암호화(payload encryption)를 뺀 수출용 기능 세트이다. 2.5의 HQ-R1에 이 이미지가 남아 있다.

> **실제 장비에서는** 이미지 파일 안에 플랫폼 정보와 서명이 들어 있어 부트스트랩이 파일 내용을 검사한다. 이름을 바꿔도 다른 플랫폼 이미지가 부팅되지 않는다. xOC NetSim의 이미지는 이름과 크기만 가진 가상 파일이다. 이름의 첫 조각(`c2900`)으로 플랫폼을, 버전 조각으로 `show version`의 버전을 정한다.

## 2.2 플래시 용량과 파일 정리

새 이미지를 받으려면 플래시에 그 크기 이상의 빈 곳이 있어야 한다. 플래시는 파일을 지울 때만 빈 곳이 늘어난다. 업그레이드 전에 다음 세 수를 적는다.

- 총량: `dir flash:`의 `bytes total`. 장비마다 고정이다.
- 남은 용량: `show flash:`의 `bytes available`(또는 `dir flash:`의 `bytes free`).
- 새 이미지 크기: 서버의 파일 크기. SRV 창 「TFTP」 탭의 크기 칸에서 108,140,024바이트로 확인한다(화면 2-5).

남은 용량 ≥ 새 이미지 크기이면 지우지 않고 받는다. BR1은 남은 용량이 222,895,656바이트라 새 이미지를 받아도 114,755,632바이트가 남는다. 옛 이미지를 지울 필요가 없다.

**표 2-3.** BR1 플래시의 업그레이드 전후(C2-02, C2-10).

| 시점 | 파일 | 쓴 용량 | 남은 용량 |
|---|---|---|---|
| 작업 전 | 15.1(4)M4 이미지 33,591,768 | 33,591,768 | 222,895,656 |
| 새 이미지를 받은 뒤 | 15.1(4)M4 33,591,768 + 15.5(3)M4a 108,140,024 | 141,731,792 | 114,755,632 |

남은 용량이 모자라면 파일을 지워야 한다. 지울 파일은 다음 순서로 고른다.

1. 지금 동작 중인 이미지(`show version`의 `System image file`)는 남긴다. 새 이미지로 부팅하지 못할 때 쓸 예비 이미지이고 업그레이드를 되돌릴 때도 이 이미지로 돌아간다(2.4).
2. 쓰지 않는 이미지(되돌린 업그레이드의 이미지, 기능 시험에 쓴 이미지)를 지울 후보로 둔다. 후보 가운데 지울 크기가 모자란 만큼을 넘는 가장 작은 조합을 고른다.
3. 지우기 전에 `copy flash: tftp:`로 서버에 같은 이름으로 올린다. 서버에 같은 파일이 있으면 언제든 다시 받을 수 있다.
4. `delete`로 지우고 `show flash:`로 남은 용량을 다시 확인한다.

**표 2-4.** 플래시 파일을 다루는 명령(특권 EXEC 모드).

| 명령 | 하는 일 | 묻는 것 |
|---|---|---|
| `show flash:` | 파일 목록, 남은 용량과 쓴 용량 | 없음 |
| `dir flash:` | 파일 목록, 총량과 남은 용량 | 없음 |
| `copy tftp: flash:` | TFTP 서버의 파일을 플래시로 받는다 | 서버 주소, 원본 파일 이름, 저장할 이름 |
| `copy flash: tftp:` | 플래시의 파일을 TFTP 서버에 올린다 | 원본 파일 이름, 서버 주소, 서버에 둘 이름 |
| `delete flash:<파일>` | 플래시의 파일을 지운다 | 지울 이름 확인, `[confirm]` |
| `rename flash:<원래 이름> flash:<새 이름>` | 파일 이름을 바꾼다 | 새 이름 확인 |

괄호 `[ ]` 안은 기본값이다. 엔터만 치면 기본값을 받는다. `[confirm]`에는 엔터(실행) 또는 `n`(취소)을 친다. `delete`는 되돌릴 수 없으므로 첫 질문의 파일 이름을 읽고 맞을 때만 엔터를 친다. 2.5에서 HQ-R1의 플래시가 모자란 경우를 이 순서로 처리한다.

## 2.3 새 이미지 내려받기와 boot system

플래시에 이미지가 둘 이상 있으면 라우터는 어느 이미지로 부팅할지 정해야 한다. 이 순서를 정하는 명령이 전역 설정 모드의 `boot system flash:<파일>`이다. 줄을 여러 개 넣으면 넣은 순서대로 목록이 된다. 부트스트랩은 재시작할 때 이 목록을 위에서부터 시도해 처음 읽히는 이미지로 부팅한다. 목록의 이미지를 하나도 읽지 못했거나 목록이 없으면 플래시에서 첫 번째 이미지 파일로 부팅한다. 플래시에 이미지가 없으면 ROMMON에서 멈춘다(도식 2-4).

![도식 2-4](images/ch02/diagram-02-04.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-04.mmd -->

**도식 2-4.** 재시작 때 이미지를 고르는 순서. 설정 레지스터가 0x2102일 때이다.

부트스트랩이 읽는 목록은 NVRAM의 startup-config에 있는 `boot system` 줄이다. running-config에만 넣고 저장하지 않으면 재시작 때 목록이 없는 것과 같다. BR1의 플래시는 1번이 15.1(4)M4, 2번이 새 이미지이므로, 목록 없이 재시작하면 15.1(4)M4로 다시 켜진다. 그래서 새 이미지를 받은 뒤 `boot system` 줄을 넣고 저장한 다음 재시작한다.

**표 2-5.** `boot system` 목록과 재시작 결과(BR1, 플래시 1번 15.1, 2번 15.5).

| startup-config의 `boot system` | 새 이미지 파일 | 부팅되는 이미지 |
|---|---|---|
| 없음 | 있음 | 15.1(4)M4(플래시 첫 이미지) |
| 새 이미지, 옛 이미지 순서 두 줄 | 있음 | 15.5(3)M4a(C2-17) |
| 새 이미지, 옛 이미지 순서 두 줄 | 없음(이름 바뀜·지워짐) | 15.1(4)M4(둘째 줄, C2-21) |
| 새 이미지 한 줄 | 없음 | 15.1(4)M4(플래시 첫 이미지). 옛 이미지까지 지웠으면 ROMMON |

### 실습 2-1. 부산 물류센터 라우터 IOS 업그레이드 (약 40분)

- 목표: 티켓 OPS-0201(요청: 보안 점검) 「BR1의 IOS 15.1(4)M4는 지원이 끝났다. 15.5(3)M4a로 올리고 작업 전후 설정을 본사 서버 대역의 SRV(10.20.100.10)에 남겨라.」를 수행한다. 작업 전 백업 → 새 이미지 → 본사 공통 설정 병합 → `boot system` 두 줄 → 저장 → 재시작 → 확인 → 작업 후 백업 순서이다. 2.3~2.4에 걸쳐 이어서 한다.
- 랩: `NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드`(2.1에서 연 상태에서 이어서)
- 예제: `examples/ch02/`

1. 작업 전 백업. 1장 실습 1-3을 마쳐 SRV에 `BR1-confg`가 있으면 C2-04~C2-07을 건너뛴다. 랩을 새로 열었으면 BR1의 백업부터 시도한다.

**C2-04.** BR1 콘솔
```ios
BR1> enable
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]?
```
- 목적: BR1의 running-config를 SRV에 `BR1-confg`로 올린다. 서버 주소를 넣고 파일 이름은 엔터로 기본값을 받는다.

```
%Error opening tftp://10.20.100.10/BR1-confg (Timed out)
```

시간 초과이다. 1장 1.2에서 본 HQ의 DC-OUT 때문이다.

**C2-05.** HQ 콘솔
```ios
HQ> enable
HQ# show access-lists DC-OUT
```
- 목적: 서버 대역으로 나가는 트래픽을 거르는 ACL을 읽는다.

```
Extended IP access list DC-OUT
    10 permit tcp any host 10.20.100.10 eq www
    20 permit icmp any any
    30 deny ip any any (1 match)
```

UDP를 허용하는 줄이 없어 C2-04의 TFTP 요청(UDP 69)이 30번 줄에 걸렸다(`1 match`). TFTP는 첫 요청만 UDP 69로 보내고 파일 데이터는 양쪽이 고른 임시 포트로 주고받으므로 목적지 포트를 69로 한정하지 않고 UDP 전체를 허용한다(1장 1.2). 순서 번호 15·16으로 30번 deny 앞에 넣는다(NB 6장 6.4).

**C2-06.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip access-list extended DC-OUT
HQ(config-ext-nacl)# 15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10
HQ(config-ext-nacl)# 16 permit udp 10.30.10.0 0.0.0.255 host 10.20.100.10
HQ(config-ext-nacl)# end
HQ# show access-lists DC-OUT
```
- 목적: 부산 쪽 두 대역(BR1의 링크 주소, 부산 LAN)에서 SRV로 가는 UDP를 허용한다.

```
Extended IP access list DC-OUT
    10 permit tcp any host 10.20.100.10 eq www
    15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10
    16 permit udp 10.30.10.0 0.0.0.255 host 10.20.100.10
    20 permit icmp any any
    30 deny ip any any (1 match)
```

BR1이 보내는 TFTP의 출발지 주소는 SRV 쪽으로 나가는 인터페이스 Gi0/0의 `10.255.0.1`이므로 15번 줄에 맞는다. 16번 줄은 부산 LAN의 SW-BR(`10.30.10.2`)이 백업을 올릴 때 쓴다.

**C2-07.** BR1 콘솔
```ios
BR1> enable
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]?
```
- 목적: 작업 전 백업을 다시 올린다.

```
!
560 bytes copied in 0.050 secs (11117 bytes/sec)
```

`!` 하나가 전송한 데이터 묶음이고 마지막 줄이 보낸 크기이다. 560바이트는 C2-01 시점의 running-config 크기이다.

**C2-08.** SW-BR 콘솔
```ios
SW-BR> enable
SW-BR# copy startup-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [SW-BR-confg]?
```
- 목적: 부산 스위치의 startup-config도 작업 전에 남긴다. 기본 이름이 `<호스트 이름>-confg`이다.

```
!!
1081 bytes copied in 0.051 secs (21313 bytes/sec)
```

라우터를 재시작하는 동안 부산 LAN은 본사와 끊긴다. 같은 작업 창 안에서 SW-BR의 설정도 서버에 둔다.

2. 새 이미지를 받는다. 작업 전에 2.2의 계산(표 2-3)으로 빈 곳이 충분한지 확인했다.

**C2-09.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy tftp: flash:
Address or name of remote host []? 10.20.100.10
Source filename []? c2900-universalk9-mz.SPA.155-3.M4a.bin
Destination filename [c2900-universalk9-mz.SPA.155-3.M4a.bin]?
```
- 목적: SRV의 새 이미지를 BR1 플래시에 같은 이름으로 받는다. 원본 이름은 서버의 파일 이름과 글자 하나까지 같게 넣는다. 저장할 이름은 엔터로 같은 이름을 받는다.

```
Accessing tftp://10.20.100.10/c2900-universalk9-mz.SPA.155-3.M4a.bin...
Loading c2900-universalk9-mz.SPA.155-3.M4a.bin from 10.20.100.10 (via GigabitEthernet0/0): !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
[OK - 108140024 bytes]

108140024 bytes copied in 72.143 secs (1498960 bytes/sec)
```

`Accessing` 줄은 서버에 요청을 보냈다는 뜻이고 `Loading ... (via GigabitEthernet0/0)`은 Gi0/0으로 받고 있다는 뜻이다. `!`가 이어지는 동안 전송이 진행 중이다. `[OK - 108140024 bytes]`는 받은 크기로, 서버 파일 크기와 같아야 한다. 크기가 다르면 전송이 중간에 끊긴 파일이므로 지우고 다시 받는다. 원본 이름을 잘못 치면 `%Error opening tftp://10.20.100.10/... (No such file or directory)`가 나오고 플래시는 바뀌지 않는다.

![화면 2-3](images/ch02/screen-02-03.png)

**화면 2-3.** BR1에서 새 이미지를 받은 뒤의 `show flash:`. 2번 파일로 108,140,024바이트의 15.5(3)M4a 이미지가 생겼다.
<!-- 촬영: nf-02a, apply로 HQ DC-OUT 15·16번 줄, BR1 enable 뒤 copy tftp: flash:와 show flash:(C2-09·C2-10). shots/ch02.json 02-03 -->

> **실제 장비에서는** TFTP는 512바이트 블록을 하나 보내고 응답을 받은 뒤 다음 블록을 보내므로(RFC 1350) 100MB 이미지를 받는 데 수 분에서 수십 분이 걸리고 그동안 `!`가 수천 개 찍힌다. xOC NetSim은 전송을 즉시 끝내고 `!`를 1MB마다 두 개(최대 210개) 찍는다. `72.143 secs`와 전송률은 크기에서 계산한 값이다.

**C2-10.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# show flash:
```
- 목적: 두 이미지가 함께 있는지와 남은 용량을 본다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin
2    108140024 Dec 6 2026 21:53:05 +00:00 c2900-universalk9-mz.SPA.155-3.M4a.bin

114755632 bytes available (141731792 bytes used)
```

2번 파일의 날짜는 받은 시각이라 실습할 때마다 다르다. 남은 용량은 표 2-3의 계산과 같다. 1번이 옛 이미지이므로 지금 재시작하면 도식 2-4에 따라 15.1(4)M4로 다시 켜진다.

3. 본사가 배포한 공통 설정 `BR1-update.cfg`를 running-config에 합친다. 이번 작업 창에 함께 넣기로 한 변경이다.

**C2-11.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy tftp: running-config
Address or name of remote host []? 10.20.100.10
Source filename []? BR1-update.cfg
Destination filename [running-config]?
```
- 목적: 서버의 설정 파일을 running-config에 병합한다(1장 1.4).

```
Accessing tftp://10.20.100.10/BR1-update.cfg...
Loading BR1-update.cfg from 10.20.100.10 (via GigabitEthernet0/0): !
[OK - 87 bytes]

87 bytes copied in 0.050 secs (1738 bytes/sec)
%SYS-5-CONFIG_I: Configured from tftp://10.20.100.10/BR1-update.cfg by console
```

**C2-12.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# show running-config | include ntp|logging|domain
```
- 목적: 병합한 세 줄을 확인한다. `include` 뒤의 `|`는 「또는」이다.

```
ip domain-name bs.nurimarket.example
logging host 10.20.100.10
ntp server 10.20.100.10
```

도메인 이름, Syslog 서버, NTP 서버 줄이다. NTP와 Syslog는 4장에서 다룬다.

4. `boot system` 두 줄을 넣는다.

**C2-13.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# configure terminal
BR1(config)# boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
BR1(config)# boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
BR1(config)# end
BR1# show running-config | include boot
```
- 목적: 새 이미지를 첫째, 옛 이미지를 둘째 부팅 후보로 둔다.

```
boot-start-marker
boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
boot-end-marker
```

두 줄이 넣은 순서대로 있다. `boot-start-marker`와 `boot-end-marker`는 IOS가 `boot` 줄 묶음의 앞뒤에 붙이는 표시이다. 순서를 바꾸려면 `no boot system`으로 목록 전체를 지우고 다시 넣는다. 파일 이름의 오타는 이 단계에서 경고가 없다. C2-10의 `path`와 글자를 대조한다.

**C2-14.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# show startup-config | include boot
```
- 목적: 부트스트랩이 읽을 startup-config에 아직 목록이 없는 것을 본다.

출력이 없다. 지금 재시작하면 `reload`가 저장할지 묻는다(1장 1.5). 저장하지 않으면 표 2-5의 첫 줄대로 15.1(4)M4로 켜진다.

**C2-15.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy running-config startup-config
Destination filename [startup-config]?
BR1# show startup-config | include boot
```
- 목적: 저장하고 startup-config에 목록이 들어갔는지 본다.

```
Building configuration...
[OK]
boot-start-marker
boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
boot-end-marker
```

C2-12의 병합한 세 줄도 함께 저장되었다.

## 2.4 재시작과 확인

`reload`는 장비를 다시 켠다. 재시작하는 동안 BR1을 지나는 모든 통신이 끊기므로 실제 운영에서는 미리 정한 작업 창(2.6) 안에서 한다. 재시작 뒤 확인할 것은 `show version`의 버전 줄과 `System image file` 줄, 그리고 설정이 돌아왔는지이다.

**C2-16.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# reload
```
- 목적: 저장한 `boot system`으로 다시 켠다. `Proceed with reload? [confirm]`에 엔터를 치고 부팅 메시지 끝의 `Press RETURN to get started!`에서 엔터를 친다.

```
Proceed with reload? [confirm]

System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
...
Readonly ROMMON initialized

program load complete, entry point: 0x80803000, size: 0x1b340
Self decompressing the image : ################################################ [OK]

Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
...
250476K bytes of ATA System CompactFlash 0 (Read/Write)


Press RETURN to get started!
```

C2-15에서 저장했으므로 저장 질문 없이 `[confirm]`만 묻는다. `System Bootstrap`부터 `Readonly ROMMON initialized`까지는 ROM의 부트스트랩이 찍는 줄이다. `program load complete`와 `Self decompressing the image`는 고른 이미지를 RAM에 올리고 압축(`mz`의 `z`)을 푸는 단계이다. 그다음 `Cisco IOS Software ... Version 15.5(3)M4a`가 새 IOS가 시작했다는 첫 줄이다. 브라우저 화면에는 이 뒤에 `%SYS-6-LOGGINGHOST_STARTSTOP: Logging to host 10.20.100.10 port 514 started - CLI initiated` 한 줄이 더 찍힌다. startup-config의 `logging host`(C2-11에서 병합)가 적용되었다는 로그이다(화면 2-7).

**C2-17.** BR1 콘솔
```ios
BR1> enable
BR1# show version
```
- 목적: 새 이미지로 동작하는지 확인한다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
...
BR1 uptime is 0 minutes
System returned to ROM by reload
System image file is "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin"
Last reload type: Normal Reload
Last reload reason: Reload Command
...
Configuration register is 0x2102
```

![화면 2-4](images/ch02/screen-02-04.png)

**화면 2-4.** 재시작한 BR1의 `show version`. 버전이 15.5(3)M4a, 이미지 파일이 새 이미지, 재시작 이유가 `Reload Command`이다.
<!-- 촬영: nf-02a 정답 적용 뒤(재시작 포함), BR1 엔터·enable 뒤 show version(C2-17과 같은 출력). shots/ch02.json 02-04 -->

업그레이드 성공의 근거는 두 줄이다. 첫 줄의 `Version 15.5(3)M4a`와 `System image file is "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin"`이다. 재시작 이유가 `reload`·`Reload Command`로 바뀌어 C2-16의 재시작이 반영된 출력인지도 확인한다. 라이선스 표와 설정 레지스터는 C2-01과 같다.

5. 작업 후 백업을 올린다.

**C2-18.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]? BR1-after.cfg
```
- 목적: 작업이 끝난 설정을 작업 전 백업과 다른 이름으로 남긴다. 기본값 `BR1-confg`를 받으면 작업 전 백업을 덮어쓰므로 이름을 넣는다.

```
!
802 bytes copied in 0.051 secs (15870 bytes/sec)
```

C2-07의 560바이트보다 242바이트 늘었다. 늘어난 줄은 병합한 세 줄, `boot` 네 줄과 그 사이의 구분 줄 `!`이다. SRV 창의 「TFTP」 탭에서 세 파일을 확인한다. 「보기」를 누르면 내용이 열린다. `BR1-after.cfg`에 `boot system` 두 줄이 있는지 본다.

![화면 2-5](images/ch02/screen-02-05.png)

**화면 2-5.** SRV 창의 「TFTP」 탭. 아래쪽에 작업 전 백업 `BR1-confg`(560)·`SW-BR-confg`(1,081)와 작업 후 백업 `BR1-after.cfg`(802)가 있다. 위쪽 여섯 줄은 서버에 있던 IOS 이미지이다.
<!-- 촬영: nf-02a 정답 적용 뒤 SRV 창 「TFTP」 탭. shots/ch02.json 02-05 -->

6. 상단 「채점」을 누른다. 11개 항목이 모두 통과하고 `18 / 18점 (100%)`이 나온다. 랩을 처음 열었을 때는 「기존 IOS 이미지 유지」 한 항목만 통과해 1/18점(5.6%)이다.

![화면 2-6](images/ch02/screen-02-06.png)

**화면 2-6.** nf-02a 채점 결과 18/18점. 재시작 후 버전 항목(3점)은 `show version`의 버전과 이미지 파일 줄을 함께 본다.
<!-- 촬영: nf-02a 정답 적용 뒤 「채점」 대화 상자. shots/ch02.json 02-06 -->

#### 예비 이미지로 부팅되는지 시험

두 번째 `boot system` 줄이 실제로 쓰이는지 시험한다. 새 이미지를 읽지 못하는 상황을 만들되 파일을 지우지 않고 이름만 바꾼다. 시험이 끝나면 이름을 되돌려 채점 결과가 바뀌지 않게 한다.

**C2-19.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# rename flash:c2900-universalk9-mz.SPA.155-3.M4a.bin flash:test-155.bin
Destination filename [test-155.bin]?
BR1# show flash:
```
- 목적: 새 이미지의 이름을 바꿔 첫째 `boot system` 줄이 가리키는 파일을 없앤다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin
2    108140024 Dec 6 2026 21:53:05 +00:00 test-155.bin

114755632 bytes available (141731792 bytes used)
```

크기와 남은 용량은 바뀌지 않고 이름만 바뀌었다. 동작 중인 IOS는 RAM에 있으므로 영향이 없다.

**C2-20.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# reload
```
- 목적: 첫째 후보가 없을 때 부트스트랩이 무엇을 하는지 본다. `[confirm]`에 엔터, `Press RETURN to get started!`에서 엔터를 친다.

```
Readonly ROMMON initialized

boot of "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin" failed
error returned: File not found
program load complete, entry point: 0x80803000, size: 0x1b340
Self decompressing the image : ################################################ [OK]

Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
```

![화면 2-7](images/ch02/screen-02-07.png)

**화면 2-7.** 새 이미지 이름을 바꾼 뒤 재시작한 BR1. 첫째 후보의 부팅이 `File not found`로 실패하고 15.1(4)M4가 시작했다. 맨 아래 줄은 startup-config의 `logging host`가 적용된 로그이다.
<!-- 촬영: nf-02a 정답 적용 뒤, BR1에 엔터·enable·rename(C2-19)을 미리 치고 화면을 지운 뒤 reload·엔터(C2-20). shots/ch02.json 02-07 -->

`boot of "flash:...155-3.M4a.bin" failed`와 `error returned: File not found`는 목록의 첫 줄을 읽지 못했다는 메시지이다. 부트스트랩은 둘째 줄의 15.1(4)M4를 읽어 부팅했다. 장비는 켜졌고 부산 LAN도 다시 본사와 통신한다.

**C2-21.** BR1 콘솔
```ios
BR1> enable
BR1# show version | include Version|image
BR1# show running-config | include boot
```
- 목적: 예비 이미지로 동작하는지, 설정의 목록은 바뀌지 않았는지 본다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
boot-start-marker
boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
boot-end-marker
```

목록은 바뀌지 않았고 동작 이미지만 둘째 후보이다. 운영 중에 `show version`의 이미지가 `boot system` 첫 줄과 다르면 첫째 후보를 읽지 못한 재시작이 있었다는 신호이다. 이 시험에서 옛 이미지까지 지웠다면 목록의 두 줄이 모두 실패하고 플래시에 다른 이미지가 없으므로 BR1은 ROMMON에서 멈춘다(도식 2-4). 이 상태에서 되살리는 방법은 3장에서 다룬다.

**C2-22.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# rename flash:test-155.bin flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
Destination filename [c2900-universalk9-mz.SPA.155-3.M4a.bin]?
BR1# reload
BR1> enable
BR1# show version | include image
```
- 목적: 이름을 되돌리고 다시 켜 새 이미지로 돌아온다. `reload`의 `[confirm]`과 `Press RETURN to get started!`에서 엔터를 친다.

```
System image file is "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin"
```

다시 「채점」을 누르면 18/18점이다.

#### 결과가 다를 때

- C2-07이 여전히 `Timed out`이다: HQ의 `show access-lists DC-OUT`에서 UDP 줄이 30번 deny보다 앞 번호인지, 출발지가 `10.255.0.0 0.0.0.3`을 포함하는지 본다. 목적지 포트를 `eq tftp`로 한정했으면 첫 요청만 통과하고 데이터 교환이 막힌다(1장 1.2).
- C2-09가 `No such file or directory`이다: 원본 이름을 SRV 「TFTP」 탭의 이름과 대조한다. `155-3.M4a`의 대소문자(`M`, 소문자 `a`)가 틀리기 쉽다.
- C2-17의 버전이 15.1(4)M4이고 부팅 메시지에 `failed` 줄이 없다: 저장하지 않고 재시작했다. `show startup-config | include boot`로 목록을 확인하고 C2-15부터 다시 한다.
- C2-17의 버전이 15.1(4)M4이고 부팅 메시지에 `boot of ... failed`가 있다: `boot system` 첫 줄의 파일 이름이 플래시의 이름과 다르다. `show running-config | include boot`와 `show flash:`를 대조해 고친다.
- 채점 「작업 후 백업」만 실패한다: `BR1-after.cfg`를 재시작 뒤에 올렸는지, 파일에 `boot system` 줄과 `ip domain-name` 줄이 있는지 SRV 「TFTP」 탭의 「보기」로 확인한다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch02/`의 `C2-06-HQ-acl.txt`(HQ), `C2-08-SW-BR-backup.txt`(SW-BR), `C2-07-BR1-upgrade.txt`(BR1, 재시작까지), `C2-18-BR1-after.txt`(재시작한 BR1)를 차례로 붙여 넣는다.

## 2.5 플래시가 모자란 라우터

2.2의 순서를 플래시가 모자란 라우터에 적용한다. 지울 파일을 고르고 지우기 전에 서버에 보관하고 동작 중인 이미지는 예비로 남긴다.

### 실습 2-2. 플래시가 모자란 라우터 업그레이드 (약 30분)

- 목표: 티켓 OPS-0202(요청: 운영팀) 「HQ-R1을 새 이미지로 올리려는데 `copy tftp: flash:`가 'Not enough space on device'로 실패한다.」를 해결한다. 쓰지 않는 두 이미지를 NOC-SRV에 같은 이름으로 보관한 뒤 지우고 새 이미지를 받아 `boot system` 두 줄(새 이미지, 동작 중이던 이미지)로 재시작한다.
- 랩: `NF 2-2 — 플래시가 모자란 라우터 업그레이드`(nf-02b-flash-space-upgrade)
- 예제: `examples/ch02/`

NetSim 상단의 「실습」에서 랩을 연다. 누리마켓 n2를 줄인 NF 공통 축소망이다. 본사 경계 라우터 HQ-R1이 분배 스위치 HQ-D1을 거쳐 관제 서버 NOC-SRV(`10.20.100.20`)와, Gi0/1로 부산 BS-R1과 연결되고 HQ-R1·HQ-D1·BS-R1이 OSPF로 경로를 주고받는다(과제 창 [구성]). HQ-R1 플래시에는 동작 중인 15.1(4)M4 말고도 지난번에 되돌린 업그레이드의 15.3(3)M8 이미지와 기능 시험에 쓴 npe 15.4(3)M2 이미지가 남아 있다. 시작 상태의 채점은 3/16점(18.8%)이다.

1. 증상을 재현한다.

**C2-23.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# copy tftp: flash:
Address or name of remote host []? 10.20.100.20
Source filename []? c2900-universalk9-mz.SPA.155-3.M4a.bin
Destination filename [c2900-universalk9-mz.SPA.155-3.M4a.bin]?
```
- 목적: 티켓의 오류를 직접 본다.

```
Accessing tftp://10.20.100.20/c2900-universalk9-mz.SPA.155-3.M4a.bin...
%Error copying tftp://10.20.100.20/c2900-universalk9-mz.SPA.155-3.M4a.bin (Not enough space on device)
```

서버에 접근은 되었지만(`Accessing`) 플래시에 쓸 곳이 없어 받지 않았다. 플래시는 바뀌지 않는다.

**C2-24.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show flash:
```
- 목적: 파일별 크기와 남은 용량을 읽어 무엇을 지울지 계산한다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin
2     97794040 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.153-3.M8.bin
3     41234568 Mar 6 2014 21:33:24 +00:00 c2900-universalk9_npe-mz.SPA.154-3.M2.bin

83867048 bytes available (172620376 bytes used)
```

![화면 2-8](images/ch02/screen-02-08.png)

**화면 2-8.** HQ-R1에서 새 이미지 받기가 `Not enough space on device`로 실패한 뒤의 `show flash:`. 이미지 세 개가 172,620,376바이트를 쓰고 있다.
<!-- 촬영: nf-02b 시작 상태, HQ-R1 enable 뒤 copy tftp: flash:와 show flash:(C2-23·C2-24). shots/ch02.json 02-08 -->

남은 용량 83,867,048바이트는 새 이미지 108,140,024바이트보다 24,272,976바이트 모자란다. 지울 수 있는 후보는 2번(15.3(3)M8, 97,794,040)과 3번(npe 15.4(3)M2, 41,234,568)이다. 둘 다 모자란 양보다 크므로 하나만 지워도 들어간다. 가장 적게 지우는 선택은 더 작은 npe 이미지이고 그러면 받은 뒤 16,961,592바이트가 남는다. 티켓은 두 이미지를 더 쓰지 않으니 서버에 보관하고 둘 다 지우라고 정했다. 다음 업그레이드 때 같은 계산을 다시 하지 않도록 빈 곳을 넉넉히 두는 판단이다.

**C2-25.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show version | include Version|image
```
- 목적: 지우면 안 되는 이미지, 곧 지금 동작 중인 이미지를 확인한다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
```

동작 중인 이미지는 1번 15.1(4)M4이다. 이 파일은 남긴다. `delete`는 동작 중인 이미지라도 경고 없이 지운다. 지운 뒤 재시작 전에 새 이미지까지 문제가 생기면 HQ-R1은 부팅할 이미지가 없다.

2. 지울 두 이미지를 NOC-SRV에 보관한다.

**C2-26.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# copy flash: tftp:
Source filename []? c2900-universalk9-mz.SPA.153-3.M8.bin
Address or name of remote host []? 10.20.100.20
Destination filename [c2900-universalk9-mz.SPA.153-3.M8.bin]?
```
- 목적: 15.3(3)M8 이미지를 서버에 같은 이름으로 올린다. `copy flash: tftp:`는 원본 파일 이름을 먼저 묻는다.

```
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
97794040 bytes copied in 65.246 secs (1498851 bytes/sec)
```

**C2-27.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# copy flash: tftp:
Source filename []? c2900-universalk9_npe-mz.SPA.154-3.M2.bin
Address or name of remote host []? 10.20.100.20
Destination filename [c2900-universalk9_npe-mz.SPA.154-3.M2.bin]?
```
- 목적: npe 이미지도 같은 이름으로 올린다.

```
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!
41234568 bytes copied in 27.540 secs (1497277 bytes/sec)
```

보낸 크기가 C2-24의 크기와 같다. NOC-SRV 창의 「TFTP」 탭에서 두 파일이 같은 크기로 있는지 확인한다.

![화면 2-9](images/ch02/screen-02-09.png)

**화면 2-9.** NOC-SRV 창의 「TFTP」 탭. 아래 두 줄이 HQ-R1에서 보관한 15.3(3)M8(97,794,040)과 npe 15.4(3)M2(41,234,568) 이미지이다.
<!-- 촬영: nf-02b 정답 적용 뒤 NOC-SRV 창 「TFTP」 탭. shots/ch02.json 02-09 -->

3. 보관한 두 이미지를 지운다.

**C2-28.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# delete flash:c2900-universalk9-mz.SPA.153-3.M8.bin
Delete filename [c2900-universalk9-mz.SPA.153-3.M8.bin]?
Delete flash:/c2900-universalk9-mz.SPA.153-3.M8.bin? [confirm]
HQ-R1# show flash:
```
- 목적: 15.3(3)M8 이미지를 지운다. 두 질문의 파일 이름이 지울 파일인지 읽고 엔터를 친다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin
2     41234568 Mar 6 2014 21:33:24 +00:00 c2900-universalk9_npe-mz.SPA.154-3.M2.bin

181661088 bytes available (74826336 bytes used)
```

파일 번호가 다시 매겨져 npe 이미지가 2번이 되었다. 지울 파일은 번호가 아닌 이름으로 고른다.

**C2-29.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# delete flash:c2900-universalk9_npe-mz.SPA.154-3.M2.bin
Delete filename [c2900-universalk9_npe-mz.SPA.154-3.M2.bin]?
Delete flash:/c2900-universalk9_npe-mz.SPA.154-3.M2.bin? [confirm]
HQ-R1# show flash:
```
- 목적: npe 이미지를 지운다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin

222895656 bytes available (33591768 bytes used)
```

4. 새 이미지를 받는다.

**C2-30.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# copy tftp: flash:
Address or name of remote host []? 10.20.100.20
Source filename []? c2900-universalk9-mz.SPA.155-3.M4a.bin
Destination filename [c2900-universalk9-mz.SPA.155-3.M4a.bin]?
```
- 목적: C2-23과 같은 명령을 다시 실행한다.

```
Accessing tftp://10.20.100.20/c2900-universalk9-mz.SPA.155-3.M4a.bin...
Loading c2900-universalk9-mz.SPA.155-3.M4a.bin from 10.20.100.20 (via GigabitEthernet0/0): !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
[OK - 108140024 bytes]

108140024 bytes copied in 72.143 secs (1498960 bytes/sec)
```

**C2-31.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show flash:
```
- 목적: 받은 뒤의 남은 용량을 본다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin
2    108140024 Dec 6 2026 21:53:33 +00:00 c2900-universalk9-mz.SPA.155-3.M4a.bin

114755632 bytes available (141731792 bytes used)
```

**표 2-6.** HQ-R1 플래시의 단계별 남은 용량.

| 단계 | 명령 | 남은 용량 | 쓴 용량 |
|---|---|---|---|
| 시작 | C2-24 | 83,867,048 | 172,620,376 |
| 15.3(3)M8 삭제 후 | C2-28 | 181,661,088 | 74,826,336 |
| npe 15.4(3)M2 삭제 후 | C2-29 | 222,895,656 | 33,591,768 |
| 15.5(3)M4a 받은 후 | C2-31 | 114,755,632 | 141,731,792 |

끝 상태는 BR1(표 2-3)과 같다. 두 장비 모두 15.1(4)M4와 15.5(3)M4a 두 이미지를 갖는다.

5. `boot system` 두 줄을 넣고 저장한 뒤 재시작한다.

**C2-32.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
HQ-R1(config)# boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
HQ-R1(config)# end
HQ-R1# copy running-config startup-config
Destination filename [startup-config]?
```
- 목적: 새 이미지를 첫째, 동작 중이던 이미지를 둘째 후보로 두고 저장한다.

```
Building configuration...
[OK]
```

**C2-33.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# reload
```
- 목적: 새 이미지로 다시 켠다. `[confirm]`과 `Press RETURN to get started!`에서 엔터를 친다.

```
Proceed with reload? [confirm]
...
Self decompressing the image : ################################################ [OK]

Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
...
Press RETURN to get started!
```

**C2-34.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show version | include Version|image|reason
HQ-R1# show ip ospf neighbor
```
- 목적: 새 이미지로 동작하는지, 재시작 뒤 OSPF 이웃이 다시 맺어졌는지 본다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
System image file is "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin"
Last reload reason: Reload Command

Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.30.1       1     FULL/DR         00:00:31    10.255.0.6      GigabitEthernet0/1
```

HQ-D1(`10.0.20.2`)과 BS-R1(`10.0.30.1`)이 모두 `FULL`이다. 업그레이드는 경계 라우터의 재시작을 동반하므로 이미지 확인 뒤에 라우팅과 통신을 함께 확인한다.

**C2-35.** HQ-PC1 명령 프롬프트
```cmd
C:\> ping 10.30.10.11
```
- 목적: 본사 사용자 PC에서 부산 PC까지 HQ-R1을 지나는 통신이 되는지 본다.

```
Request timed out.
Reply from 10.30.10.11: bytes=32 time<1ms TTL=125
Reply from 10.30.10.11: bytes=32 time<1ms TTL=125
Reply from 10.30.10.11: bytes=32 time<1ms TTL=125

Ping statistics for 10.30.10.11:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 재시작으로 비워진 HQ-R1의 ARP 표를 채우는 동안 버려졌다. `TTL=125`는 BS-PC1이 보낸 128에서 라우터 세 대(BS-R1, HQ-R1, HQ-D1)를 지나며 3이 줄어든 값이다.

6. 상단 「채점」을 누른다. 10개 항목이 모두 통과하고 `16 / 16점 (100%)`이 나온다.

![화면 2-10](images/ch02/screen-02-10.png)

**화면 2-10.** nf-02b 채점 결과 16/16점. 보관 두 항목은 NOC-SRV의 파일을, 삭제·유지 세 항목은 HQ-R1 플래시의 파일 유무를 본다.
<!-- 촬영: nf-02b 정답 적용 뒤 「채점」 대화 상자. shots/ch02.json 02-10 -->

#### 결과가 다를 때

- C2-30이 다시 `Not enough space on device`이다: `show flash:`의 남은 용량이 108,140,024 이상인지 본다. `delete`의 `[confirm]`에 `n`을 쳤으면 파일이 남아 있다.
- 채점 「npe 이미지를 NOC-SRV에 보관」이 실패한다: 지우기 전에 올리지 않았다. 지운 파일은 HQ-R1에서 다시 올릴 수 없다. 랩을 다시 불러와 보관부터 한다.
- 채점 「예비 이미지(15.1) 유지」가 실패한다: 동작 중이던 이미지를 지웠다. 새 이미지로 재시작에 성공해도 예비 이미지가 없다. NOC-SRV에 15.1(4)M4 이미지가 있으므로 `copy tftp: flash:`로 다시 받는다.
- 「재시작 후 15.5(3)M4a로 동작」이 실패한다: 저장 뒤 `reload`를 했는지, `boot system` 첫 줄의 이름이 맞는지 2.4의 「결과가 다를 때」 순서로 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch02/C2-26-HQ-R1-upgrade.txt`를 HQ-R1 특권 EXEC 모드에 붙여 넣는다.

## 2.6 업그레이드 작업 계획

2.3~2.5의 절차를 실제 운영에서 하려면 작업 전에 계획서 한 장을 쓴다. 계획서는 「무엇을 언제 바꾸는가」, 「잘 되었는지 무엇으로 판단하는가」, 「실패하면 무엇으로 돌아가는가」를 적는다. 7장의 변경 절차가 이 계획서를 일반화한다.

![도식 2-5](images/ch02/diagram-02-05.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-05.mmd -->

**도식 2-5.** 업그레이드 작업의 순서. 실습 2-1과 2-2가 이 순서를 따랐다.

**표 2-7.** 업그레이드 작업 계획서 양식(실습 2-1로 채운 예).

| 칸 | 내용 |
|---|---|
| 티켓·요청 | OPS-0201, 보안 점검 |
| 대상 장비 | BR1(부산 물류센터 라우터, CISCO2911/K9) |
| 현재 → 목표 | 15.1(4)M4 → 15.5(3)M4a |
| 작업 창 | 부산 물류센터 업무가 없는 시간. 재시작 동안 부산 LAN이 본사와 끊긴다 |
| 사전 확인 | 플래시 남은 용량 222,895,656 ≥ 새 이미지 108,140,024. 서버 파일 크기 확인 |
| 작업 전 백업 | SRV `BR1-confg`, `SW-BR-confg` |
| 이미지 무결성 | 받은 크기 `[OK - 108140024 bytes]`와 서버 크기 비교. 실제 장비는 MD5 해시도 비교한다 |
| 변경 | `copy tftp: flash:`, `BR1-update.cfg` 병합, `boot system` 두 줄, 저장 |
| 확인 | `show version`의 `Version 15.5(3)M4a`와 `System image file`, 설정 세 줄 유지 |
| 작업 후 백업 | SRV `BR1-after.cfg` |
| 되돌리기 | `no boot system` 뒤 옛 이미지 한 줄, 저장, 재시작. 설정은 `BR1-confg`로 복원(1장 1.4). 옛 이미지가 플래시에 없으면 SRV의 15.1(4)M4를 받는다 |

이미지 무결성은 받은 파일이 서버의 원본과 비트 하나까지 같은지이다. 크기가 같아도 내용 일부가 깨질 수 있다. Cisco는 이미지마다 MD5와 SHA-512 해시 값을 내려받기 페이지에 공개한다. 실제 장비에서는 `verify /md5 flash:<파일>`로 플래시 파일의 MD5 해시를 계산해 공개 값과 비교한다. MD5는 파일 내용에서 128비트 값을 계산하는 해시 함수이다(RFC 1321). 내용이 한 비트만 달라도 값이 달라진다.

xOC NetSim에는 `verify` 명령이 없다(`% Invalid input detected`). 시뮬레이터에서는 계획서의 무결성 칸을 크기 비교로 채운다. 받은 뒤의 `[OK - 108140024 bytes]`, `show flash:`의 `--length--`, 서버 「TFTP」 탭의 크기 세 곳이 같은지 본다.

## 2.7 실제 장비와의 차이

- IOS 이미지는 이름과 크기만 가진 가상 파일이다. 이름의 첫 조각으로 플랫폼을, 버전 조각으로 `show version`의 버전을 정한다. 파일이 깨졌을 때의 부팅 실패는 재현되지 않는다.
- 파일 전송과 재시작이 즉시 끝난다. 전송 시간·전송률은 크기에서 계산한 값이고 `!`는 1MB마다 두 개(최대 210개) 찍힌다. 실제 장비는 TFTP로 100MB 이미지를 받는 데 수 분 이상, 재시작에 수 분이 걸린다.
- 부팅 메시지가 짧다. 실제 ISR은 이미지 압축을 풀 때 `#`를 오래 찍고 라이선스·인터페이스 초기화 메시지를 훨씬 많이 낸다. `boot system` 첫 줄을 읽지 못했을 때의 메시지 문구도 장비와 ROM 버전에 따라 다르다.
- running-config와 startup-config의 첫 `version` 줄이 이미지와 관계없이 `version 15.4`이다. 실제 장비는 동작 중인 IOS의 릴리스(`version 15.5`)를 적는다.
- `show flash:`의 날짜는 브라우저 시계의 UTC 시각이다.
- `verify /md5`, `more flash:`, `show file systems`, 라우터의 `show boot`가 없다. 무결성은 크기로만 확인한다.
- 사용자 EXEC 모드(`BR1>`)에서 `show running-config | include boot`처럼 파이프를 붙이면 오류 없이 아무것도 나오지 않는다. 실제 장비는 `% Invalid input detected`를 낸다. 재시작 뒤에는 `enable`을 먼저 친다.
- `boot system` 줄이 없으면 `show running-config | include boot`에 아무것도 나오지 않는다(C2-14). 실제 IOS 15는 `boot-start-marker`·`boot-end-marker` 두 줄을 늘 적는다.

## 2.8 정리

- IOS는 플래시의 이미지 파일로 있고 부팅 때 RAM에 풀려 실행된다. `show version`의 첫 줄(`Version`)과 `System image file` 줄이 동작 중인 버전과 파일이다. 이미지 이름은 플랫폼(`c2900`), 기능 세트(`universalk9`), 실행 형식(`mz`), 서명(`SPA`), 버전(`155-3.M4a` = 15.5(3)M4a)으로 나뉜다(C2-01, 화면 2-2, 도식 2-3, 표 2-2).
- 업그레이드 전에 `show flash:`·`dir flash:`의 남은 용량과 새 이미지 크기를 비교한다. 모자라면 동작 중인 이미지는 남기고 쓰지 않는 이미지 가운데 모자란 양을 넘는 것을 서버에 보관한 뒤 지운다. HQ-R1은 24,272,976바이트가 모자랐고 두 이미지를 보관·삭제해 222,895,656바이트를 만들었다(표 2-3, 표 2-4, 표 2-6, C2-23~C2-31).
- 부트스트랩은 startup-config의 `boot system` 줄을 위에서부터 시도하고 모두 실패하거나 목록이 없으면 플래시의 첫 이미지로 부팅한다. 새 이미지·예비 이미지 순서로 두 줄을 넣고 저장해야 재시작 때 쓰인다(도식 2-4, 표 2-5, C2-13~C2-15).
- 재시작 뒤 `show version`의 버전·이미지 줄과 재시작 이유로 업그레이드를 확인하고 작업 후 백업을 올린다. 새 이미지 이름을 바꾸고 재시작하자 `File not found` 뒤 둘째 줄의 15.1(4)M4로 부팅했다(C2-16~C2-22, 화면 2-4·2-7).
- 업그레이드는 작업 창, 사전 확인, 작업 전후 백업, 무결성 확인, 되돌리기 계획을 적은 계획서로 묶는다. 시뮬레이터에서는 MD5 대신 크기 세 곳을 비교한다(표 2-7, 도식 2-5). 남긴 기록: C2-02, C2-10, C2-15, C2-17, C2-20, 표 2-6.

## 2.9 확인 문제

1. 다음 이미지 파일을 버전이 낮은 것부터 늘어놓고 각각의 버전을 `show version` 첫 줄의 표기로 쓰라.
   `c2900-universalk9-mz.SPA.155-3.M4a.bin`, `c2900-universalk9-mz.SPA.151-4.M4.bin`, `c2900-universalk9-mz.SPA.153-3.M8.bin`
2. 어떤 라우터의 `show flash:`가 다음과 같고 동작 중인 이미지는 1번이다. 새 이미지 108,140,024바이트를 받으려면 최소로 무엇을 지워야 하는지, 지운 뒤 받으면 남는 용량이 얼마인지 쓰라.
   ```
   1     33591768 ... c2900-universalk9-mz.SPA.151-4.M4.bin
   2     97794040 ... c2900-universalk9-mz.SPA.153-3.M8.bin
   3     41234568 ... c2900-universalk9_npe-mz.SPA.154-3.M2.bin

   83867048 bytes available (172620376 bytes used)
   ```
3. BR1에서 새 이미지를 받고 `boot system` 두 줄을 running-config에만 넣은 뒤 `reload`의 `System configuration has been modified. Save? [yes/no]:`에 `no`라고 답했다. 플래시의 1번은 15.1(4)M4, 2번은 15.5(3)M4a이다. 어느 버전으로 켜지는지와 그 이유를 쓰라.
4. 업그레이드 작업 뒤 재시작한 라우터의 `show version`에 다음 두 줄이 있다. 업그레이드가 성공했는지 판단하고 근거와 다음에 확인할 명령을 쓰라.
   `Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)`
   `System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"`
5. `boot system`에 새 이미지 한 줄만 넣고 저장했다. 그 뒤 공간을 만들려고 옛 이미지를 지웠고 새 이미지는 전송이 중간에 끊긴 파일이었다. 실제 장비에서 재시작하면 어떻게 되는지, 이를 막으려면 작업 순서에서 무엇을 지켜야 하는지 쓰라.

### 답

1. 15.1(4)M4(`151-4.M4`) < 15.3(3)M8(`153-3.M8`) < 15.5(3)M4a(`155-3.M4a`). 이름의 세 자리 수가 릴리스(15.1·15.3·15.5), 하이픈 뒤가 괄호 안 수, 마침표 뒤가 괄호 뒤 계열과 재빌드이다(표 2-2).
2. 모자란 양은 108,140,024 − 83,867,048 = 24,272,976바이트이다. 3번 npe 이미지(41,234,568) 하나만 지우면 된다. 받은 뒤 83,867,048 + 41,234,568 − 108,140,024 = 16,961,592바이트가 남는다. 1번은 동작 중인 이미지라 지우지 않는다. 지우기 전에 `copy flash: tftp:`로 서버에 보관한다(2.5).
3. 15.1(4)M4. 부트스트랩은 startup-config의 `boot system`만 읽는데 저장하지 않아 목록이 없다. 목록이 없으면 플래시의 첫 이미지(1번)로 부팅한다(도식 2-4, 표 2-5 첫 줄, C2-14).
4. 실패이다. 버전이 15.1(4)M4이고 이미지 파일이 옛 이미지이다. `show startup-config | include boot`로 목록이 저장되었는지, 목록 첫 줄의 이름과 `show flash:`의 새 이미지 이름이 같은지 확인한다. 부팅 메시지에 `boot of ... failed`가 있었으면 첫 줄의 파일을 읽지 못한 경우이다(2.4 「결과가 다를 때」).
5. 첫째 후보를 읽지 못하고 플래시에 부팅할 다른 이미지가 없어 ROMMON에서 멈춘다(도식 2-4 마지막 칸, 3장). 동작 중인 이미지는 지우지 않고 예비 `boot system`으로 둔다. 받은 이미지의 크기(실제 장비는 MD5도)를 서버 값과 비교한 뒤에만 `boot system`을 바꾼다(2.2, 2.6).

이 장의 끝 상태(BR1·HQ-R1이 15.5(3)M4a로 동작하고 15.1(4)M4가 예비 `boot system`으로 남은 상태)가 3장의 출발점이다. 3장 3.5는 확인 문제 5처럼 예비 이미지까지 잃은 라우터를 ROMMON에서 되살린다.

## 참고 자료

- [1] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [2] RFC 1321, The MD5 Message-Digest Algorithm. https://www.rfc-editor.org/rfc/rfc1321

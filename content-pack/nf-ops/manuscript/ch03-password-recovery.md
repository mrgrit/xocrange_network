# 3장. 암호 복구와 설정 레지스터

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(커밋 7ba57a9). 화면 촬영 반영.

누리마켓 정보보호팀이 운영팀에 티켓 두 장을 넘겼다. 부산 물류센터 경계 라우터 EDGE와 본사 3층 접근 스위치 HQ-A2의 암호를 아는 사람이 퇴사했다. 두 장비는 정상 동작 중이지만 콘솔에서 아무도 특권 모드로 들어가지 못한다. 같은 날 밤에는 야간 작업자가 업그레이드 중에 BS-R1의 플래시를 지웠고 재시작한 BS-R1은 IOS 없이 `rommon` 프롬프트에서 멈췄다. 암호도 이미지도 없는 장비의 관리 권한을 어떻게 되찾는가?

## 학습 목표

1. 부팅 순서(ROM → 이미지 → startup-config)를 설명하고 Break가 부팅 중에만 듣는 이유를 말한다.
2. 설정 레지스터 0x2102와 0x2142의 차이를 `show version` 마지막 줄과 ROMMON `confreg` 요약으로 판별한다.
3. 라우터 암호 복구 절차를 기존 설정을 살린 채 끝내고 레지스터를 0x2102로 되돌린다.
4. 스위치 암호 복구(Mode 단추, `flash_init`, `config.text` 이름 바꾸기)를 수행하고 VLAN이 남는 이유를 파일 이름으로 설명한다.
5. 플래시가 빈 라우터를 ROMMON `tftpdnld`로 살려 내고 다음 부팅 이미지를 `boot system`으로 고정한다.

![도식 3-1](images/ch03/diagram-03-01.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-01.mmd -->

**도식 3-1.** 3장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 콘솔과 CLI 위쪽 「전원 껐다 켜기」·「Break」(스위치는 「Mode 단추」) 단추, PC 창의 「명령 프롬프트」 탭, 서버 창의 「TFTP」 탭, 상단 「채점」 |
| 선행 조건 | NA 1장 1.3의 enable secret과 콘솔 암호, 1.5의 설정 저장과 재시작, NA 4장 4.1의 `vlan.dat`, NF 1장 1.1의 플래시·NVRAM과 1.4의 병합 복원, NF 2장 2.1의 IOS 이미지 이름과 2.3의 `boot system` |
| 실습 랩 | `NF 3-1 — 라우터 암호 복구와 설정 레지스터`(nf-03a-password-recovery), `NF 3-2 — 접근 스위치 암호 복구`(nf-03b-switch-password-recovery), `NF 3-3 — 플래시가 지워진 라우터 살리기 (ROM 모니터 tftpdnld)`(nf-03c-rommon-image-restore) |
| 완료 기준 | EDGE가 새 암호로 로그인되고 기존 설정이 살아 있으며 재시작 뒤 `Configuration register is 0x2102`이다. HQ-A2가 새 암호로 로그인되고 VLAN 10 포트가 남아 있다. BS-R1이 15.5(3)M4a로 부팅해 BS-PC1 → NOC-SRV ping이 된다. 세 랩 채점 100%(14/14, 11/11, 11/11점) |
| 남길 기록 | C3-04(부팅이 끝난 뒤 무시된 Break), C3-09(0x2142의 `confreg` 요약), C3-16(되살린 설정과 꺼진 인터페이스), C3-25(재시작 뒤 레지스터), C3-33(복구 중 `show vlan brief`), C3-46·C3-47(tftpdnld 실패와 성공) |
| 원상복구 | 세 랩 모두 랩 다시 불러오기. 4장 실습은 4장 랩의 시작 상태에서 연다 |

## 3.1 장비가 켜지는 순서

라우터와 스위치는 전원이 들어오면 IOS보다 먼저 ROM(Read-Only Memory)에 든 작은 프로그램을 실행한다. 이 프로그램을 부트스트랩(bootstrap)이라 한다. 부트스트랩은 하드웨어 자체 검사(POST, Power-On Self Test)를 하고 ROM 모니터를 준비한 뒤 플래시에서 IOS 이미지를 찾아 메모리에 올린다. ROM 모니터(ROMMON)는 IOS가 없거나 IOS를 띄우지 않을 때 콘솔에서 쓰는 감시 프로그램이다. 프롬프트는 `rommon 1 >`이다. 명령은 레지스터 값 바꾸기(`confreg`), 플래시 목록(`dir`), 이미지 부팅(`boot`, `reset`), 네트워크로 이미지 받기(`tftpdnld`) 등 장비를 살리는 데 필요한 것만 있다. Catalyst 스위치에서는 같은 역할의 프로그램을 부트 로더(boot loader)라 하고 프롬프트는 `switch:`이다.

IOS가 메모리에서 실행되면 NVRAM의 startup-config를 읽어 running-config로 적용한다(NF 1장 1.1). startup-config가 없으면 초기 설정 대화(System Configuration Dialog)를 띄운다. 이 순서의 두 곳에 설정 레지스터(configuration register)가 끼어든다. 레지스터의 boot 필드가 어떤 이미지를 띄울지 정하고 0x40 비트가 startup-config를 읽을지 정한다(3.2).

부팅을 멈추고 ROMMON에 들어가려면 콘솔로 Break 신호를 보낸다. Break는 문자가 아닌 신호여서 터미널 프로그램의 Break 키(또는 Ctrl+Break)로 보낸다. ROMMON은 IOS를 넘겨받기 전까지만 이 신호를 듣는다. IOS가 올라온 뒤에는 레지스터의 0x100 비트가 켜져 있어 Break를 무시한다. 0x2102에는 이 비트가 들어 있다. 운영 중인 라우터가 콘솔 케이블의 잡음이나 실수로 누른 키 때문에 멈추지 않게 하려는 값이다. 그래서 ROMMON에 들어가려면 장비를 껐다 켠 직후, IOS가 뜨기 전에 Break를 보내야 한다.

![도식 3-2](images/ch03/diagram-03-02.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-02.mmd -->

**도식 3-2.** 부팅 순서와 레지스터가 끼어드는 지점. boot 필드가 이미지를 고르고 0x40 비트가 startup-config 적용 여부를 정한다. Break는 ROM 단계에서만 듣는다.

### 시뮬레이터에서 직접 확인

NetSim 상단의 「실습」에서 `NF 3-1 — 라우터 암호 복구와 설정 레지스터`를 연다. 부산 물류센터의 경계 라우터 EDGE가 ISP 라우터와 LAN 스위치 SW-LAN 사이에 있다.

**표 3-1.** nf-03a의 주소(과제 창 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| EDGE | Gi0/0 | 198.51.100.2/30 | ISP 쪽, 기본 경로 다음 홉 198.51.100.1 |
| EDGE | Gi0/1 | 10.30.10.1/24 | 부산 LAN |
| ISP | Gi0/0 | 198.51.100.1/30 | 이미 설정됨 |
| ISP | Lo0 | 203.0.113.1/24 | 외부 시험 주소 |
| PC1 | Fa0 | 10.30.10.10/24 | 게이트웨이 10.30.10.1 |

EDGE 창을 연다. 콘솔이 배너 `Authorized access only`와 함께 암호를 묻는다.

**C3-01.** EDGE 콘솔
```ios
Password:
Password:
Password:
```
- 목적: 아는 암호 후보 세 개(`cisco`, `Edge2024`, `Nuri#2019`)를 차례로 넣어 본다. 암호는 화면에 찍히지 않는다.

```
% Bad passwords
```

세 번 틀리면 `% Bad passwords`가 나오고 다시 `Password:`를 묻는다. 콘솔 암호를 모르면 사용자 EXEC 모드에도 들어가지 못한다. 레지스터 값을 읽는 `show version`은 같은 랩의 ISP 라우터에서 본다. ISP에는 콘솔 암호가 없다.

**C3-02.** ISP 콘솔
```ios
ISP> enable
ISP# show version | include ROM|image|register
```
- 목적: 부트스트랩 버전, 마지막으로 ROM으로 돌아간 이유, 부팅한 이미지, 레지스터 값을 한 번에 본다. `| include`는 뒤의 문자열이 든 줄만 남긴다. `|`로 이은 문자열은 그중 하나라도 든 줄이다.

```
ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
System returned to ROM by power-on
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
Configuration register is 0x2102
```

`ROM:` 줄은 부트스트랩 프로그램의 버전이다. IOS 버전(15.1(4)M4)과 따로 관리된다. `System returned to ROM by power-on`은 마지막 부팅이 전원 켜기였음을 보인다. `reload`로 다시 시작하면 `reload`로 바뀐다. `System image file`은 지금 돌고 있는 IOS 파일, 마지막 줄 `Configuration register is 0x2102`는 지금 레지스터 값이다.

EDGE 창 CLI 위쪽에는 「전원 껐다 켜기」와 「Break」 단추가 있다(화면 3-1). 실제 장비의 전원 스위치와 터미널 프로그램의 Break 키를 대신한다. 아래 입력 블록에서 단추 조작은 `[단추 이름]`으로 적는다.

**C3-03.** EDGE 창, CLI 위쪽 단추
```ios
[전원 껐다 켜기]
```
- 목적: 저장하지 않고 전원을 껐다 켜서 부팅 메시지를 처음부터 본다.

```
System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
Technical Support: http://www.cisco.com/techsupport
Copyright (c) 2011 by cisco Systems, Inc.

CISCO2911/K9 platform with 524288 Kbytes of main memory

Readonly ROMMON initialized

program load complete, entry point: 0x80803000, size: 0x1b340
Self decompressing the image : ################################################ [OK]

Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
...
Cisco CISCO2911/K9 (revision 1.0) with 491520K/32768K bytes of memory.
Processor board ID FTX1XV2NW5
3 Gigabit Ethernet interfaces
2 Low-speed serial(sync/async) network interface(s)
DRAM configuration is 64 bits wide with parity disabled.
255K bytes of non-volatile configuration memory.
250476K bytes of ATA System CompactFlash 0 (Read/Write)


Press RETURN to get started!
```

![화면 3-1](images/ch03/screen-03-01.png)

**화면 3-1.** 「전원 껐다 켜기」를 누른 직후의 EDGE 창. 단추 옆에 「부팅 중이다. 지금 Break를 보내면 부팅을 멈춘다.」 안내가 나온다. 맨 위 두 줄은 창을 열 때의 로그인 화면이다.
<!-- 촬영: nf-03a, EDGE 창을 열고 「전원 껐다 켜기」. shots/ch03.json 03-01 -->

부팅 메시지는 도식 3-2의 순서와 맞는다. 첫 단락(`System Bootstrap` ~ `Readonly ROMMON initialized`)이 ROM의 부트스트랩과 ROMMON 준비이다. `program load complete`와 `Self decompressing the image`는 플래시의 IOS 이미지를 메모리에 올려 압축을 푸는 단계이다. `Cisco IOS Software`부터는 IOS가 직접 찍는 메시지로, 하드웨어 목록 뒤에 `255K bytes of non-volatile configuration memory`(NVRAM 크기)가 나온다. `Press RETURN to get started!`가 나오면 IOS가 startup-config까지 적용을 마친 상태이다. startup-config가 없거나 무시하면 이 줄 대신 초기 설정 대화가 나온다(C3-10).

**C3-04.** EDGE 창
```ios

[Break]
```
- 목적: 엔터를 쳐서 로그인 화면을 띄운 뒤 Break를 보낸다.

```
Authorized access only

User Access Verification
```

![화면 3-2](images/ch03/screen-03-02.png)

**화면 3-2.** 부팅이 끝난 뒤 보낸 Break. 단추 옆에 「Break를 무시했다. IOS가 이미 동작 중이다. 전원을 껐다 켠 직후(부팅 중)에 보낸다.」가 나오고 콘솔은 암호를 묻는 상태로 남는다.
<!-- 촬영: nf-03a, EDGE 창에서 「전원 껐다 켜기」, 엔터, 「Break」. shots/ch03.json 03-02 -->

엔터를 치자 배너와 로그인 화면이 나왔다. IOS가 동작 중이고 레지스터 0x2102의 0x100 비트가 Break를 막으므로 Break는 무시되었다. xOC NetSim은 「전원 껐다 켜기」 뒤 콘솔에 처음 입력하기 전까지를 부팅 중으로 본다. 엔터 한 번도 입력이다.

> **실제 장비에서는** 부팅 중 Break를 받는 시간이 전원을 켠 뒤 60초 안쪽으로 정해져 있다(ROMMON이 IOS를 넘겨받기 전까지). Cisco 2900 시리즈 문서는 Break 대신 전원을 끈 상태에서 CompactFlash 카드를 빼고 켜서 ROMMON에 들어간 뒤 카드를 다시 꽂는 방법을 안내한다[1]. 터미널 프로그램마다 Break를 보내는 키 조합이 다르다.

## 3.2 설정 레지스터

설정 레지스터는 라우터의 NVRAM에 따로 저장된 16비트 값이다. startup-config 안의 줄이 아니므로 startup-config를 지워도 남는다. 값은 16진수로 쓰고 비트마다 부팅 동작 하나를 정한다. 이 책에서 쓰는 비트는 표 3-2의 다섯 가지이다[3].

**표 3-2.** 설정 레지스터의 주요 비트.

| 비트 | 값 | 켜졌을 때(1) | 0x2102 | 0x2142 |
|---|---|---|---|---|
| 0~3(boot 필드) | 0x0~0xF | 0: ROMMON에 머묾, 1: ROM의 부트 헬퍼 이미지, 2~F: `boot system` 줄의 이미지, 없으면 플래시의 첫 이미지 | 2 | 2 |
| 6 | 0x0040 | NVRAM의 startup-config를 무시하고 부팅 | 꺼짐 | 켜짐 |
| 8 | 0x0100 | Break 무시 | 켜짐 | 켜짐 |
| 11~12 | 0x0800·0x1000 | 콘솔 속도(둘 다 0이면 9600bps) | 9600 | 9600 |
| 13 | 0x2000 | 네트워크 부팅이 실패하면 ROM 이미지로 부팅 | 켜짐 | 켜짐 |

0x2102는 0x2000 + 0x0100 + 0x0002이다. 플래시 이미지로 부팅하고 startup-config를 읽으며 운영 중의 Break를 무시하는 출하 기본값이다. 0x2142는 여기에 0x0040을 더한 값으로, 나머지는 같고 startup-config만 읽지 않는다. 읽지 않을 뿐 지우지 않으므로 NVRAM의 startup-config는 남아 있다. 암호 복구는 이 성질을 쓴다. 암호가 든 startup-config를 건너뛰고 빈 설정으로 부팅하면 암호 없이 특권 모드에 들어갈 수 있고 그 뒤 남아 있는 startup-config를 직접 불러온다.

레지스터는 두 곳에서 바꾼다. IOS 전역 설정 모드의 `config-register <값>`과 ROMMON의 `confreg <값>`이다. 어느 쪽이든 새 값은 다음 부팅부터 적용된다. 지금 값과 다음 부팅 값이 다르면 `show version` 마지막 줄이 둘을 함께 보인다. 예: `Configuration register is 0x2142 (will be 0x2102 at next reload)`.

### 실습 3-1. 부산 물류센터 경계 라우터 암호 복구 (약 30분)

- 목표: EDGE를 ROMMON으로 멈추고 레지스터 0x2142로 부팅해 기존 startup-config를 살린 채 새 암호(콘솔 `Con21`, enable secret `Recover21`)를 넣고 레지스터를 0x2102로 되돌린다. 3.2~3.3에 걸쳐 이어서 한다.
- 상황: 티켓 OPS-0301(요청: 정보보호팀). 「EDGE의 enable secret을 아는 사람이 퇴사했다. 운영 중인 설정을 살린 채 관리 권한을 되찾고 새 암호를 넣어라.」 완료 조건은 새 암호로 특권 모드 진입, 주소·경로·배너 유지, 레지스터 0x2102, 저장.
- 랩: `NF 3-1 — 라우터 암호 복구와 설정 레지스터`(3.1에서 연 상태에서 이어서)
- 예제: `examples/ch03/`

1. 전원을 껐다 켠 직후 Break를 보낸다.

**C3-05.** EDGE 창, CLI 위쪽 단추
```ios
[전원 껐다 켜기]
[Break]
```
- 목적: 부팅 메시지가 끝나도 콘솔에 아무것도 치지 않은 채 Break를 보내 ROMMON에 들어간다.

```
Press RETURN to get started!

monitor: command "boot" aborted due to user interrupt
```

`monitor: command "boot" aborted due to user interrupt`는 ROMMON이 하던 부팅을 사용자 중단(Break)으로 멈췄다는 메시지이다. 단추 옆 안내가 「ROM 모니터(rommon)로 들어갔다.」로 바뀌고 프롬프트가 `rommon 1 >`이 된다. 창 제목은 `Router`로 바뀐다. IOS가 내려가 설정이 메모리에 없기 때문이다.

2. 지금 레지스터 값을 ROMMON에서 읽는다.

**C3-06.** EDGE 콘솔, ROMMON
```ios
rommon 1 > confreg
```
- 목적: 값 없이 `confreg`를 쳐서 다음 부팅에 쓸 레지스터의 요약을 본다.

```
    Configuration Summary
(Virtual Configuration Register: 0x2102)
enabled are:
load rom after netboot fails
console baud: 9600
boot: image specified by the boot system commands
      or default to: cisco2-C2900
```

![화면 3-3](images/ch03/screen-03-03.png)

**화면 3-3.** Break로 멈춘 EDGE의 ROMMON과 `confreg` 요약. 부팅 메시지 아래에 인터페이스가 내려간 로그 네 줄이 찍히고 `monitor: command "boot" aborted due to user interrupt`가 나온다.
<!-- 촬영: nf-03a, EDGE 창에서 「전원 껐다 켜기」, 「Break」, confreg. shots/ch03.json 03-03 -->

요약의 줄이 표 3-2의 비트와 대응한다. `load rom after netboot fails`가 0x2000, `console baud: 9600`이 11~12비트, `boot: image specified by the boot system commands`가 boot 필드 2이다. 0x0100(Break 무시)은 `enabled are:` 목록에 `break/abort has effect`가 없는 것으로 드러난다. startup-config 무시(0x0040)를 뜻하는 `ignore system config info` 줄은 아직 없다.

**C3-07.** EDGE 콘솔, ROMMON
```ios
rommon 2 > dir flash:
```
- 목적: ROMMON에서 플래시의 이미지를 본다.

```
         File size           Checksum   File name
   33591768 bytes (0x20091d8)   0x91d8    c2900-universalk9-mz.SPA.151-4.M4.bin
```

IOS가 없어도 ROMMON은 플래시를 읽는다. 이미지가 하나 있으므로 boot 필드 2에서는 이 이미지로 부팅한다. 프롬프트의 숫자는 ROMMON에서 친 명령 수에 따라 하나씩 커진다.

3. 레지스터를 0x2142로 바꾼다.

**C3-08.** EDGE 콘솔, ROMMON
```ios
rommon 3 > confreg 0x2142
```
- 목적: 다음 부팅에서 startup-config를 읽지 않게 한다.

```
You must reset or power cycle for new config to take effect
```

**C3-09.** EDGE 콘솔, ROMMON
```ios
rommon 4 > confreg
```
- 목적: 바뀐 값의 요약을 확인한다.

```
    Configuration Summary
(Virtual Configuration Register: 0x2142)
enabled are:
load rom after netboot fails
ignore system config info
console baud: 9600
boot: image specified by the boot system commands
      or default to: cisco2-C2900
```

C3-06과 달라진 줄은 `ignore system config info` 하나이다. 0x2142는 0x2102에 0x0040 하나만 더한 값이다.

#### 결과가 다를 때

- `confreg 0x2142` 뒤에 `confreg: illegal value`가 나온다: `0x`를 빼고 쳤거나 16진수가 아닌 글자가 들어갔다. `0x`로 시작하는 네 자리 이내 16진수로 친다.
- 숫자를 바꿔 친 값(예: `0x2124`)을 넣었다: `confreg`로 요약을 다시 보고 `ignore system config info` 줄이 있는지 확인한다. 이 줄이 없으면 다음 부팅도 startup-config를 읽어 암호를 다시 묻는다.

## 3.3 라우터 암호 복구

0x2142로 부팅한 라우터는 빈 설정으로 올라오고 콘솔 암호도 enable 암호도 없다. 여기서 할 일은 NVRAM의 startup-config를 running-config로 불러와 기존 설정을 되살린 뒤, 암호 줄만 새 값으로 덮어쓰고 레지스터를 0x2102로 되돌려 저장하는 것이다(도식 3-3). enable secret은 MD5 해시로 저장되어 원래 암호를 알아낼 수 없으므로 새 값으로 바꾼다(NA 1장 1.3).

![도식 3-3](images/ch03/diagram-03-03.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-03.mmd -->

**도식 3-3.** 라우터 암호 복구 절차. `copy startup-config running-config`가 `copy running-config startup-config`보다 먼저 와야 한다.

### 실습 3-1 (이어서). 0x2142로 부팅해 설정 되살리기

1. ROMMON에서 다시 시작한다.

**C3-10.** EDGE 콘솔, ROMMON
```ios
rommon 5 > reset
```
- 목적: 바꾼 레지스터로 부팅한다. `reset`은 ROMMON에서 장비를 다시 시작한다.

```
System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
...
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
...
250476K bytes of ATA System CompactFlash 0 (Read/Write)

         --- System Configuration Dialog ---
```

C3-03과 달리 마지막에 초기 설정 대화가 나오고 `Would you like to enter the initial configuration dialog? [yes/no]:`를 묻는다. IOS가 startup-config를 읽지 않았기 때문이다.

**C3-11.** EDGE 콘솔
```ios
Would you like to enter the initial configuration dialog? [yes/no]: no

```
- 목적: 초기 설정 대화를 건너뛰고 엔터를 쳐서 사용자 EXEC 모드로 들어간다.

```
Press RETURN to get started!
```

엔터를 치면 암호를 묻지 않고 `Router>`가 나온다. 호스트 이름이 기본값 `Router`이다.

2. 지금 상태를 확인한다.

**C3-12.** EDGE 콘솔
```ios
Router> enable
Router# show version | include register
```
- 목적: 암호 없이 특권 모드에 들어가고 지금 레지스터 값을 본다.

```
Configuration register is 0x2142
```

**C3-13.** EDGE 콘솔, 특권 EXEC 모드
```ios
Router# show startup-config
```
- 목적: 읽지 않은 startup-config가 NVRAM에 남아 있는지 본다.

```
Using 787 bytes
...
hostname EDGE
!
enable secret 5 $1$Q3KT$8EiN16S0Ycm/EGkVG7IwS0
...
interface GigabitEthernet0/0
 description ISP uplink
 ip address 198.51.100.2 255.255.255.252
!
interface GigabitEthernet0/1
 description Branch LAN
 ip address 10.30.10.1 255.255.255.0
...
ip route 0.0.0.0 0.0.0.0 198.51.100.1
!
banner motd ^CAuthorized access only^C
!
line con 0
 password 7 032D0A1A5025021F154F59554841
 login
...
```

startup-config 787바이트가 남아 있다. `enable secret 5`는 MD5 해시라 원래 암호를 알 수 없다. 콘솔 암호의 `password 7`은 되돌릴 수 있는 형식이지만(NA 1장 1.3) 이 절차에서는 새 값으로 바꾼다.

**C3-14.** EDGE 콘솔, 특권 EXEC 모드
```ios
Router# show running-config | include hostname|ip route|banner|config-register
Router# show ip interface brief
```
- 목적: 지금 동작 중인 설정이 비어 있는지 본다.

```
hostname Router
config-register 0x2142
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  administratively down down
GigabitEthernet0/1     unassigned      YES unset  administratively down down
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
```

running-config에는 경로도 배너도 없고 레지스터 줄 `config-register 0x2142`만 있다. 레지스터가 기본값 0x2102가 아니면 running-config에 이 줄이 나타난다. 모든 인터페이스는 주소가 없고 `administratively down`이다. 지금 EDGE는 부산 LAN을 인터넷과 잇지 못한다. 이 상태에서 `copy running-config startup-config`를 치면 빈 설정이 startup-config를 덮어써 기존 설정이 사라진다(표 3-3의 (가)).

3. startup-config를 running-config로 불러온다.

**C3-15.** EDGE 콘솔, 특권 EXEC 모드
```ios
Router# copy startup-config running-config
Destination filename [running-config]?
```
- 목적: NVRAM의 설정을 지금 설정에 합친다. 대상 파일 이름을 묻으면 엔터로 기본값을 받는다.

```
787 bytes copied in 0.051 secs (15577 bytes/sec)
%SYS-5-CONFIG_I: Configured from nvram:startup-config by console
```

복사가 끝나자 프롬프트가 `EDGE#`로 바뀌었다. startup-config의 `hostname EDGE`가 적용되었다. 이 복사는 병합이다(NF 1장 1.4). 지금 설정에 startup-config의 줄을 더할 뿐 인터페이스를 켜지는 않는다.

**C3-16.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# show ip interface brief
```
- 목적: 주소가 돌아왔는지, 인터페이스 상태가 어떤지 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     198.51.100.2    YES manual administratively down down
GigabitEthernet0/1     10.30.10.1      YES manual administratively down down
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
```

Gi0/0과 Gi0/1에 주소는 돌아왔지만 `Status`가 `administratively down`이다. 빈 설정으로 부팅할 때 모든 인터페이스가 `shutdown`으로 시작했고 startup-config에는 `no shutdown`이 기본값이라 줄로 적혀 있지 않다. 병합은 적혀 있지 않은 줄을 바꾸지 않으므로 인터페이스는 꺼진 채 남는다. 이 상태를 저장하면 startup-config의 인터페이스에도 `shutdown`이 들어간다.

4. 새 암호를 넣는다.

**C3-17.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# configure terminal
EDGE(config)# enable secret Recover21
EDGE(config)# line con 0
EDGE(config-line)# password Con21
EDGE(config-line)# login
EDGE(config-line)# exit
```
- 목적: enable secret과 콘솔 암호를 새 값으로 덮어쓴다. `login`은 이미 있지만 다시 넣어 콘솔이 암호를 묻게 한다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
```

5. 인터페이스를 켠다.

**C3-18.** EDGE 콘솔, 전역 설정 모드
```ios
EDGE(config)# interface GigabitEthernet0/0
EDGE(config-if)# no shutdown
EDGE(config-if)# interface GigabitEthernet0/1
EDGE(config-if)# no shutdown
EDGE(config-if)# exit
```
- 목적: C3-16에서 주소가 있던 두 인터페이스를 켠다. Gi0/2와 시리얼은 startup-config에 `shutdown`이 적혀 있으므로 꺼 둔다.

6. 레지스터를 되돌린다.

**C3-19.** EDGE 콘솔, 전역 설정 모드
```ios
EDGE(config)# config-register 0x2102
EDGE(config)# end
```
- 목적: 다음 부팅부터 startup-config를 읽게 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

**C3-20.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# show ip interface brief
EDGE# show version | include register
```
- 목적: 인터페이스가 올라왔는지, 레지스터가 다음 부팅에 바뀌는지 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     198.51.100.2    YES manual up                    up
GigabitEthernet0/1     10.30.10.1      YES manual up                    up
...
Configuration register is 0x2142 (will be 0x2102 at next reload)
```

지금 장비는 0x2142로 부팅한 상태이고 다음 재시작부터 0x2102가 쓰인다. 레지스터는 NVRAM에 따로 저장되므로 `config-register` 명령을 넣는 순간 다음 부팅 값이 정해진다.

7. 저장하고 확인한다.

**C3-21.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# copy running-config startup-config
Destination filename [startup-config]?
```
- 목적: 새 암호와 켠 인터페이스를 startup-config에 저장한다.

```
Building configuration...
[OK]
```

**C3-22.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# show startup-config | include hostname|ip route|banner|config-register
```
- 목적: 저장한 설정에 기존 줄이 남고 0x2142 줄이 없는지 본다.

```
hostname EDGE
ip route 0.0.0.0 0.0.0.0 198.51.100.1
banner motd ^CAuthorized access only^C
```

`config-register` 줄이 없다. running-config의 레지스터 줄은 다음 부팅 값이 0x2102가 아닐 때만 생기고 C3-19에서 0x2102로 되돌렸으므로 저장한 설정에도 없다.

**C3-23.** PC1 명령 프롬프트
```cmd
C:\> ping 203.0.113.1
```
- 목적: 부산 LAN이 EDGE를 거쳐 외부 시험 주소에 닿는지 본다.

```
Request timed out.
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254

Ping statistics for 203.0.113.1:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 PC1과 EDGE가 서로의 MAC을 ARP로 찾는 동안 버려졌다. `TTL=254`는 ISP가 보낸 255에서 EDGE를 지나며 1이 줄어든 값이다.

8. 새 암호로 다시 로그인한다. EDGE 창을 닫았다가 다시 연다.

**C3-24.** EDGE 콘솔
```ios
Password:
EDGE> enable
Password:
EDGE# show privilege
```
- 목적: 콘솔 암호 `Con21`과 enable secret `Recover21`로 특권 모드에 들어간다.

```
Current privilege level is 15
```

9. 재시작해서 레지스터와 설정을 확인한다.

**C3-25.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# reload
Proceed with reload? [confirm]

Password:
EDGE> enable
Password:
EDGE# show version | include returned|register
```
- 목적: 재시작 뒤 startup-config를 읽어 새 암호를 묻는지, 레지스터가 0x2102인지 본다. 부팅 메시지 뒤 `Press RETURN to get started!`에서 엔터를 치고 두 암호를 넣는다.

```
System returned to ROM by reload
Configuration register is 0x2102
```

부팅 메시지 끝에 초기 설정 대화 대신 `Press RETURN to get started!`가 나왔고 배너와 새 콘솔 암호를 묻는다. 레지스터 줄에서 `(will be ...)`가 사라졌다. 지금 값과 다음 값이 모두 0x2102이다.

10. 상단 「채점」을 누른다. 9개 항목이 모두 통과하고 `14 / 14점 (100%)`이 나온다.

![화면 3-4](images/ch03/screen-03-04.png)

**화면 3-4.** nf-03a 채점 결과 14/14점. 새 암호 로그인, 레지스터 0x2102, 기존 설정 세 가지, PC1 통신, 저장 항목 세 가지가 통과했다.
<!-- 촬영: nf-03a 정답 적용 뒤 「채점」 대화 상자. shots/ch03.json 03-04 -->

채점의 로그인 항목은 콘솔을 새로 열어 `Con21` → `enable` → `Recover21` → `show privilege`를 넣고 `User Access Verification`과 `Current privilege level is 15`를 함께 찾는다. 레지스터 항목은 `show version` 마지막 줄이 `0x2102`이거나 `will be 0x2102 at next reload`이면 통과한다.

### 순서를 바꾸면

복구 절차의 단계 하나를 빼거나 순서를 바꾼 결과를 같은 랩에서 재 보면 표 3-3과 같다. 모두 C3-10의 0x2142 부팅에서 시작했다.

**표 3-3.** 라우터 암호 복구에서 흔한 실수와 결과(nf-03a 실측).

| | 실수 | 곧 보이는 결과 | 나중에 드러나는 결과 | 채점 |
|---|---|---|---|---|
| (가) | `copy startup-config running-config` 전에 `copy running-config startup-config` | 저장한 startup-config가 `hostname Router`, `config-register 0x2142`뿐인 빈 설정이 된다. 그 뒤 `copy startup-config running-config`를 해도 `hostname Router` | 기존 주소·경로·배너가 장비 어디에도 없다. NF 1장의 백업 파일로만 되살린다 | 2/14 |
| (나) | `config-register 0x2102`를 빼고 저장 | `show version`이 `0x2142`(will be 없음), startup-config에 `config-register 0x2142` | 다음 `reload`에서 startup-config를 또 무시해 `Router>`로 올라온다. 운영자는 설정이 사라진 것으로 오해한다 | 11/14 |
| (다) | 인터페이스 `no shutdown`을 빼고 저장 | Gi0/0·Gi0/1 `administratively down`, PC1 → 203.0.113.1 ping 100% 손실 | 저장한 startup-config의 두 인터페이스에 `shutdown`이 들어가 재시작해도 꺼져 있다 | 12/14 |
| (라) | 저장하지 않고 `reload`(Save?에 no) | 재시작 전에는 모두 정상 | 레지스터는 0x2102가 되어 옛 startup-config를 읽고 옛 암호를 다시 묻는다 | 재시작 전 12/14, 뒤 9/14 |

(가)가 되돌릴 수 없는 실수이다. 복구를 시작하기 전에 NOC-SRV에 받아 둔 백업(NF 1장 1.2)이 있는지 먼저 확인한다. (나)와 (라)는 레지스터가 startup-config와 따로 저장된다는 점에서 생긴다. 레지스터 값은 `config-register`를 넣는 순간 바뀌고 설정은 저장해야 바뀐다.

#### 결과가 다를 때

- C3-10 뒤 초기 설정 대화 대신 `Press RETURN to get started!`와 옛 암호 화면이 나온다: 레지스터가 0x2142가 아니다. 「전원 껐다 켜기」 → 「Break」로 ROMMON에 다시 들어가 `confreg`의 `ignore system config info` 줄을 확인한다.
- C3-15 뒤에도 프롬프트가 `Router#`이다: `copy running-config startup-config`를 먼저 쳐서 startup-config를 덮어쓴 경우이다(표 3-3 (가)). 랩을 다시 불러와 처음부터 한다. 실제 장비라면 백업 파일을 TFTP로 내려받아 복원한다(NF 1장 1.4).
- PC1 ping이 모두 실패한다: `show ip interface brief`에서 Gi0/0·Gi0/1의 `Status`가 `up`인지 본다.
- 채점의 레지스터 항목만 실패한다: `show version` 마지막 줄을 본다. `0x2142`만 있으면 C3-19가 빠졌다.

#### 원상복구

랩 다시 불러오기. 다시 할 때는 랩을 불러와 3.2의 「전원 껐다 켜기」 → 「Break」 → `confreg 0x2142` → `reset` → `no`까지 진행한 뒤 `examples/ch03/C3-15-EDGE-restore.txt`를 `Router>` 프롬프트에 붙여 넣는다.

## 3.4 스위치 암호 복구

Catalyst 2960 같은 고정형 스위치는 라우터와 같은 설정 레지스터를 쓰지 않는다. startup-config가 NVRAM이 아닌 플래시의 파일 `flash:config.text`에 있다. 그래서 부트 로더에서 이 파일의 이름을 바꿔 IOS가 설정 파일을 찾지 못하게 하고 빈 설정으로 부팅한 뒤 파일을 직접 불러온다[2]. 실제 장비에서는 전원 케이블을 꽂으면서 앞면의 Mode 단추를 누르고 있으면 부트 로더에 들어간다. xOC NetSim 스위치 창에서는 「Break」 자리에 「Mode 단추」가 있다.

부트 로더는 처음에 플래시 파일 시스템을 준비하지 않은 상태로 멈춘다. `flash_init`가 플래시를 준비하는 명령이고 그 뒤에야 `dir`, `rename`이 플래시를 다룬다. VLAN 번호와 이름은 `config.text`가 아닌 `flash:vlan.dat`에 있으므로(NA 4장 4.1) 설정 파일 이름을 바꿔도 VLAN 목록은 남는다. 포트를 어느 VLAN에 넣는지(`switchport access vlan`)는 `config.text`에 있으므로 파일을 다시 불러오기 전까지 모든 포트가 VLAN 1에 있다.

### 실습 3-2. 접근 스위치 암호 복구 (약 25분)

- 목표: HQ-A2를 부트 로더로 멈추고 `config.text`를 건너뛰어 부팅한 뒤 설정을 다시 불러와 새 암호(콘솔 `A2-Con26`, enable secret `A2-Recover26`)를 넣고 저장한다. VLAN·포트·관리 주소는 바꾸지 않는다.
- 상황: 티켓 OPS-0302(요청: 본사 3층). 「HQ-A2의 enable 암호가 맞지 않는다. VLAN과 포트 설정은 그대로 두고 암호만 바꿔라.」 HQ-A2는 HQ-D1 Fa0/3 아래의 접근 스위치이고 관리 주소는 Vlan99 `10.20.99.12`, HQ-PC2(VLAN 10)가 Fa0/5에 있다.
- 랩: `NF 3-2 — 접근 스위치 암호 복구`. 공통 축소망(NOC-SRV `10.20.100.20`, OPS-PC `10.20.99.20`, 게이트웨이 HQ-D1)에 HQ-A2와 HQ-PC2를 더한 구성이다.
- 예제: `examples/ch03/`

1. 복구 전 상태를 기록한다.

**C3-26.** OPS-PC 명령 프롬프트
```cmd
C:\> ping 10.20.99.12
```
- 목적: 운영자 PC에서 HQ-A2 관리 주소에 닿는지 본다. 복구 뒤 같은 시험으로 비교한다.

```
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
```

**C3-27.** HQ-A2 콘솔
```ios
Password:
Password:
Password:
```
- 목적: 아는 암호 후보 세 개(`cisco`, `A2-2020`, `Nuri#2020`)를 넣어 본다.

```
% Bad passwords
```

2. 부트 로더로 들어간다.

**C3-28.** HQ-A2 창, CLI 위쪽 단추
```ios
[전원 껐다 켜기]
[Mode 단추]
```
- 목적: 전원을 껐다 켜고 부팅 중에 Mode 단추 신호를 보낸다.

```
Boot Sector Filesystem (bs) installed, fsid: 2
Base ethernet MAC Address: 006e.18ab.6e00
Xmodem file system is available.
The password-recovery mechanism is enabled.
Initializing Flash...
...done Initializing Flash.

Loading "flash:/c2960-lanbasek9-mz.150-2.SE4.bin"...@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
...
Press RETURN to get started!

The system has been interrupted prior to initializing the
flash filesystem.  The following commands will initialize
the flash filesystem, and finish loading the operating
system software:

    flash_init
    boot
```

스위치의 부팅 메시지는 라우터와 다르다. 부트 로더가 `Loading "flash:/c2960-lanbasek9-mz.150-2.SE4.bin"`으로 이미지를 올린다. Mode 단추 신호를 받은 부트 로더는 플래시 파일 시스템을 준비하기 전에 멈췄다는 안내와 다음에 칠 명령 두 개(`flash_init`, `boot`)를 보인다. 프롬프트는 `switch:`이다.

3. 플래시를 준비하고 파일을 본다.

**C3-29.** HQ-A2 콘솔, 부트 로더
```ios
switch: dir flash:
switch: flash_init
```
- 목적: 준비 전후의 차이를 본다.

```
flash: not initialized; use flash_init first
Initializing Flash...
flashfs[0]: 3 files, 1 directories
flashfs[0]: 0 orphaned files, 0 orphaned directories
flashfs[0]: Total bytes: 64016384
flashfs[0]: Bytes used: 4672930
flashfs[0]: Bytes available: 59343454
flashfs[0]: flashfs fsck took 1 seconds.
...done Initializing Flash.
```

`flash_init` 전의 `dir flash:`는 거부된다. `flash_init`는 파일 3개와 사용량을 보고한다.

**C3-30.** HQ-A2 콘솔, 부트 로더
```ios
switch: dir flash:
```
- 목적: 플래시의 파일 이름을 확인한다.

```
Directory of flash:/

2    -rwx  4670455   <date>               c2960-lanbasek9-mz.150-2.SE4.bin
3    -rwx  736       <date>               vlan.dat
4    -rwx  1739      <date>               config.text

59343454 bytes available (4672930 bytes used)
```

![화면 3-5](images/ch03/screen-03-05.png)

**화면 3-5.** Mode 단추로 멈춘 HQ-A2의 부트 로더에서 `flash_init`와 `dir flash:`. 이미지, `vlan.dat`, `config.text` 세 파일이 보인다. 위쪽의 `%LINK-5-CHANGED` 줄들은 부트 로더에 들어갈 때 포트가 내려간 로그이다.
<!-- 촬영: nf-03b, HQ-A2 창에서 「전원 껐다 켜기」, 「Mode 단추」, flash_init, dir flash:. shots/ch03.json 03-05 -->

IOS 이미지(4670455바이트), VLAN 데이터베이스 `vlan.dat`(736바이트), 설정 파일 `config.text`(1739바이트)가 있다. 암호는 `config.text` 안에 있다.

4. 설정 파일의 이름을 바꾸고 부팅한다.

**C3-31.** HQ-A2 콘솔, 부트 로더
```ios
switch: rename flash:config.text flash:config.old
switch: dir flash:
```
- 목적: IOS가 부팅할 때 찾는 이름 `config.text`를 없앤다.

```
Directory of flash:/

2    -rwx  4670455   <date>               c2960-lanbasek9-mz.150-2.SE4.bin
3    -rwx  1739      <date>               config.old
4    -rwx  736       <date>               vlan.dat

59343454 bytes available (4672930 bytes used)
```

같은 1739바이트 파일이 `config.old`로 남았다. 파일을 지우지 않고 이름만 바꿨다.

**C3-32.** HQ-A2 콘솔, 부트 로더
```ios
switch: boot
```
- 목적: 플래시의 이미지로 부팅을 마친다.

```
Loading "flash:/c2960-lanbasek9-mz.150-2.SE4.bin"...@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
...
Last reset from reload
...
         --- System Configuration Dialog ---
```

IOS가 `config.text`를 찾지 못해 초기 설정 대화가 나왔다.

5. 대화를 건너뛰고 VLAN을 확인한다.

**C3-33.** HQ-A2 콘솔
```ios
Would you like to enter the initial configuration dialog? [yes/no]: no

Switch> enable
Switch# show vlan brief
```
- 목적: 설정 파일 없이 부팅한 스위치에 VLAN이 남아 있는지 본다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6, Fa0/7, Fa0/8,
                                                Fa0/9, Fa0/10, Fa0/11, Fa0/12,
                                                Fa0/13, Fa0/14, Fa0/15, Fa0/16,
                                                Fa0/17, Fa0/18, Fa0/19, Fa0/20,
                                                Fa0/21, Fa0/22, Fa0/23, Fa0/24,
                                                Gi0/2
10   SALES                            active
99   MGMT                             active
```

VLAN 10 `SALES`와 99 `MGMT`가 있다. 이 목록은 `vlan.dat`에서 왔다. 포트는 Gi0/1을 빼고 모두 VLAN 1에 있다. 포트별 VLAN 설정이 `config.old`에 있기 때문이다. Gi0/1은 HQ-D1 쪽 포트가 트렁크로 고정되어 있어 기본값 `dynamic auto`인 이 포트가 트렁크로 협상되었다(NA 4장 4.3).

6. 파일 이름을 되돌리고 설정을 불러온다.

**C3-34.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
Switch# rename flash:config.old flash:config.text
Destination filename [config.text]?
Switch# copy flash:config.text system:running-config
Destination filename [running-config]?
```
- 목적: 다음 부팅에도 쓰일 이름으로 되돌리고 그 내용을 지금 설정에 합친다. 이름을 묻는 두 줄은 엔터로 기본값을 받는다.

```
1739 bytes copied in 0.051 secs (33992 bytes/sec)
%SYS-5-CONFIG_I: Configured from flash:/config.text by console
```

프롬프트가 `HQ-A2#`로 바뀌었다. `system:running-config`는 running-config의 전체 이름이다. 스위치에서는 startup-config가 `config.text` 자체이므로 `copy startup-config running-config`와 같은 동작이다.

**C3-35.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show ip interface brief | include Vlan
```
- 목적: 관리 주소가 돌아왔는지 본다.

```
Vlan1                  unassigned      YES unset  administratively down down
Vlan99                 10.20.99.12     YES manual up                    up
```

라우터(C3-16)와 달리 `no shutdown`이 필요 없다. 스위치 포트는 기본이 켜진 상태이고 Vlan99 SVI는 설정 파일을 불러올 때 새로 만들어져 켜진 상태로 생겼다. `administratively down`인 인터페이스가 있으면 라우터와 같게 `no shutdown`을 넣는다.

7. 새 암호를 넣고 저장한다.

**C3-36.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# configure terminal
HQ-A2(config)# enable secret A2-Recover26
HQ-A2(config)# line con 0
HQ-A2(config-line)# password A2-Con26
HQ-A2(config-line)# login
HQ-A2(config-line)# end
HQ-A2# write memory
```
- 목적: 두 암호를 바꾸고 `config.text`에 저장한다. `write memory`는 `copy running-config startup-config`의 옛 형식으로, 대상 이름을 묻지 않는다.

```
%SYS-5-CONFIG_I: Configured from console by console
Building configuration...
[OK]
```

8. 복구 결과를 확인한다.

**C3-37.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show vlan brief
```
- 목적: 사용자 포트가 VLAN 10으로 돌아왔는지 본다.

```
1    default                          active    Fa0/11, Fa0/12, Fa0/13, Fa0/14,
                                                Fa0/15, Fa0/16, Fa0/17, Fa0/18,
                                                Fa0/19, Fa0/20, Fa0/21, Fa0/22,
                                                Fa0/23, Fa0/24, Gi0/2
10   SALES                            active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6, Fa0/7, Fa0/8,
                                                Fa0/9, Fa0/10
99   MGMT                             active
```

**C3-38.** OPS-PC 명령 프롬프트
```cmd
C:\> ping 10.20.99.12
```
- 목적: C3-26과 같은 시험으로 관리 주소를 확인한다.

```
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
```

**C3-39.** HQ-PC2 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: VLAN 10 사용자가 관제 서버에 닿는지 본다.

```
Request timed out.
Reply from 10.20.100.20: bytes=32 time<1ms TTL=127
Reply from 10.20.100.20: bytes=32 time<1ms TTL=127
Reply from 10.20.100.20: bytes=32 time<1ms TTL=127
```

`TTL=127`은 NOC-SRV가 보낸 128에서 HQ-D1 한 대를 지나 1이 줄어든 값이다.

**C3-40.** HQ-A2 콘솔(창을 닫았다가 다시 연다)
```ios
Password:
HQ-A2> enable
Password:
HQ-A2# show privilege
HQ-A2# show version | include password|register
```
- 목적: `A2-Con26`과 `A2-Recover26`으로 들어가고 스위치 `show version`의 복구 기능 줄과 레지스터 줄을 본다.

```
Current privilege level is 15
The password-recovery mechanism is enabled.
Configuration register is 0xF
```

스위치의 레지스터 줄은 `0xF`이다. 라우터의 0x2102 체계를 쓰지 않으므로 스위치 복구에서는 이 값을 바꾸지 않는다. `The password-recovery mechanism is enabled.`는 3.6에서 다룬다.

9. 상단 「채점」을 누른다. 6개 항목이 모두 통과하고 `11 / 11점 (100%)`이 나온다. 이 랩은 시작 상태에서도 VLAN·통신 항목이 통과해 6/11점(54.5%)에서 시작한다. 그 항목들은 복구 뒤에도 VLAN과 통신이 남아 있는지를 본다.

**표 3-4.** 라우터와 스위치의 암호 복구 비교.

| 항목 | 라우터(EDGE, 2911) | 스위치(HQ-A2, 2960) |
|---|---|---|
| 멈추는 방법 | 전원 직후 Break | 전원 직후 Mode 단추 |
| 멈춘 곳의 프롬프트 | `rommon 1 >` | `switch:` |
| startup-config를 건너뛰는 방법 | 레지스터 0x2142(0x40 비트) | `config.text` 이름 바꾸기 |
| startup-config 위치 | NVRAM | 플래시 `config.text` |
| 설정 불러오기 | `copy startup-config running-config` | 이름 되돌린 뒤 `copy flash:config.text system:running-config` |
| 불러온 뒤 인터페이스 | `shutdown` 상태, `no shutdown` 필요 | 스위치 포트는 켜진 상태 |
| 끝낸 뒤 되돌릴 것 | 레지스터 0x2102 | 파일 이름 `config.text` |
| 영향받지 않는 것 | 플래시의 이미지 | `vlan.dat`의 VLAN 목록 |

#### 결과가 다를 때

- `rename`이 `flash: not initialized; use flash_init first`를 낸다: `flash_init`를 먼저 친다.
- C3-32 뒤 초기 설정 대화 대신 옛 암호를 묻는다: `config.text` 이름이 바뀌지 않았다. C3-31의 `dir flash:`에 `config.old`가 있는지 다시 본다.
- C3-37에서 포트가 VLAN 1에 남아 있다: C3-34의 복사가 빠졌다. `config.old`로 남겨 두고 `copy flash:config.old system:running-config`로 불러와도 같은 결과가 되지만 다음 부팅에 쓸 이름은 `config.text`여야 하므로 `write memory`로 새 `config.text`를 만든다.
- 이름을 되돌리기 전에 `write memory`를 쳤다: 빈 설정이 새 `config.text`로 저장된다. 이름을 바꿔 둔 `config.old`에서 불러오면 되살릴 수 있다. 라우터의 표 3-3 (가)와 달리 원본이 다른 이름으로 남아 있기 때문이다.

#### 원상복구

랩 다시 불러오기. 다시 할 때는 랩을 불러와 「전원 껐다 켜기」 → 「Mode 단추」 → `flash_init` → `rename flash:config.text flash:config.old` → `boot` → `no`까지 진행한 뒤 `examples/ch03/C3-34-HQ-A2-restore.txt`를 `Switch>` 프롬프트에 붙여 넣는다.

## 3.5 이미지가 없는 장비 살리기

플래시에 IOS 이미지가 없으면 부트스트랩은 boot 필드 2에서 부팅할 파일을 찾지 못하고 ROMMON에 머문다(도식 3-2). NF 2장 2.3의 `copy tftp: flash:`는 IOS 명령이라 ROMMON에서는 쓸 수 없다. ROMMON에는 이미지를 받는 명령 `tftpdnld`가 있다. `tftpdnld`는 ROMMON 변수 다섯 개로 첫 이더넷 포트(2911에서는 Gi0/0)에 임시 주소를 붙이고 TFTP 서버에서 파일을 받아 플래시에 쓴다[4]. TFTP(Trivial File Transfer Protocol)는 UDP 69번을 쓰는 인증 없는 파일 전송 프로토콜이다[6].

**표 3-5.** `tftpdnld`가 쓰는 ROMMON 변수.

| 변수 | 뜻 | 실습 3-3의 값 |
|---|---|---|
| `IP_ADDRESS` | 이 장비(첫 이더넷 포트)의 주소 | `10.255.0.6`(BS-R1 Gi0/0의 평소 주소) |
| `IP_SUBNET_MASK` | 위 주소의 마스크 | `255.255.255.252` |
| `DEFAULT_GATEWAY` | 서버가 다른 대역일 때 거칠 게이트웨이. 같은 대역이어도 넣어야 한다 | `10.255.0.5`(HQ-R1 Gi0/1) |
| `TFTP_SERVER` | TFTP 서버 주소 | `10.20.100.20`(NOC-SRV) |
| `TFTP_FILE` | 받을 파일 이름 | `c2900-universalk9-mz.SPA.155-3.M4a.bin` |

ROMMON 변수는 `변수=값` 형식으로 한 줄에 하나씩 넣고 `set`으로 목록을 본다. 등호 앞뒤에 공백을 넣지 않고 변수 이름은 대문자로 쓴다. `tftpdnld`는 이 변수가 하나라도 빠지면 무엇이 빠졌는지와 사용법을 찍고 멈춘다. ROMMON에는 라우팅이 없으므로 게이트웨이 주소는 `IP_ADDRESS`와 같은 대역이어야 한다.

![도식 3-4](images/ch03/diagram-03-04.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-04.mmd -->

**도식 3-4.** 실습 3-3에서 BS-R1의 ROMMON이 이미지를 받는 경로. Gi0/0의 임시 주소에서 게이트웨이 HQ-R1을 거쳐 본사 서버 대역의 NOC-SRV로 간다.

### 실습 3-3. 플래시가 지워진 라우터 살리기 (약 25분)

- 목표: rommon에서 멈춘 BS-R1에 NOC-SRV의 15.5(3)M4a 이미지를 `tftpdnld`로 받아 부팅하고 `boot system`으로 다음 부팅 이미지를 고정해 저장한다.
- 상황: 티켓 OPS-0303(요청: 야간 작업자). 「BS-R1 업그레이드 중에 실수로 `erase flash:`를 했고 재시작하자 BS-R1이 rommon에서 멈췄다. 부산 물류센터가 본사와 끊겼다.」 NOC-SRV의 TFTP에 새 이미지가 있고 BS-R1의 startup-config는 NVRAM에 남아 있다.
- 랩: `NF 3-3 — 플래시가 지워진 라우터 살리기 (ROM 모니터 tftpdnld)`. 공통 축소망이다. HQ-R1 Gi0/1(`10.255.0.5/30`) ↔ BS-R1 Gi0/0(`10.255.0.6/30`), 부산 LAN `10.30.10.0/24`, BS-PC1 `10.30.10.11`.
- 예제: `examples/ch03/`

1. 증상을 확인한다.

**C3-41.** BS-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: 부산 LAN에서 본사 관제 서버에 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.100.20:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

**C3-42.** BS-R1 콘솔, ROMMON
```ios
rommon 1 > dir flash:
```
- 목적: 플래시에 남은 파일을 본다.

```
         File size           Checksum   File name
```

머리 줄만 있고 파일이 없다.

**C3-43.** BS-R1 콘솔, ROMMON
```ios
rommon 2 > reset
```
- 목적: 다시 시작해도 IOS가 뜨지 않는 것을 확인한다.

```
System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
...
Readonly ROMMON initialized

boot: cannot determine first file name on device "flash:"
```

부트스트랩이 플래시에서 첫 파일 이름을 찾지 못해 ROMMON에 머물렀다. 프롬프트는 다시 `rommon 1 >`부터 센다.

2. 서버의 파일을 확인한다. NOC-SRV 창의 「TFTP」 탭을 연다.

![화면 3-6](images/ch03/screen-03-06.png)

**화면 3-6.** NOC-SRV 창의 「TFTP」 탭. `TFTP 서버 사용 (UDP 69)`이 켜져 있고 `c2900-universalk9-mz.SPA.155-3.M4a.bin`(108,140,024바이트)이 있다.
<!-- 촬영: nf-03c, NOC-SRV 창 「TFTP」 탭. shots/ch03.json 03-06 -->

받을 파일 이름은 이 목록에서 한 글자씩 옮겨 적는다. TFTP에는 목록을 보는 명령이 없으므로 ROMMON 쪽에서 이름을 확인할 방법이 없다.

3. 변수 없이 `tftpdnld`를 쳐 본다.

**C3-44.** BS-R1 콘솔, ROMMON
```ios
rommon 1 > tftpdnld
```
- 목적: 빠진 변수에 대한 오류와 사용법을 본다.

```
Missing or illegal ip address for variable IP_ADDRESS
Illegal IP address.

usage: tftpdnld
  Use this command for disaster recovery only to recover an image via TFTP.
  Monitor variables are used to set up parameters for the transfer.
  (Syntax: "VARIABLE_NAME=value" and use "set" to show current variables.)
  "ctrl-c" or "break" stops the transfer before flash erase begins.

  The following variables are REQUIRED to be set for tftpdnld:
            IP_ADDRESS: The IP address for this unit
        IP_SUBNET_MASK: The subnet mask for this unit
       DEFAULT_GATEWAY: The default gateway for this unit
           TFTP_SERVER: The IP address of the server to fetch from
             TFTP_FILE: The filename to fetch
```

첫 줄이 빠진 변수를 가리킨다. 변수는 표 3-5의 순서로 검사하므로 첫 줄에는 빠진 것 가운데 앞의 하나만 나온다.

4. 변수를 넣는다. 이번에는 게이트웨이를 HQ-R1의 다른 인터페이스 주소로 잘못 넣는다.

**C3-45.** BS-R1 콘솔, ROMMON
```ios
rommon 2 > IP_ADDRESS=10.255.0.6
rommon 3 > IP_SUBNET_MASK=255.255.255.252
rommon 4 > DEFAULT_GATEWAY=10.255.0.1
rommon 5 > TFTP_SERVER=10.20.100.20
rommon 6 > TFTP_FILE=c2900-universalk9-mz.SPA.155-3.M4a.bin
rommon 7 > set
```
- 목적: 다섯 변수를 넣고 `set`으로 확인한다. `10.255.0.1`은 HQ-R1 Gi0/0(HQ-D1 쪽)의 주소이다.

```
PS1=rommon ! >
IP_ADDRESS=10.255.0.6
IP_SUBNET_MASK=255.255.255.252
DEFAULT_GATEWAY=10.255.0.1
TFTP_SERVER=10.20.100.20
TFTP_FILE=c2900-universalk9-mz.SPA.155-3.M4a.bin
```

`PS1`은 프롬프트 모양을 정하는 ROMMON 변수로, `!` 자리에 명령 순번이 들어간다. 나머지 다섯 줄이 넣은 값이다. 변수를 넣는 줄은 출력이 없다.

**C3-46.** BS-R1 콘솔, ROMMON
```ios
rommon 8 > tftpdnld
Do you wish to continue? y/n:  [n]:  y
```
- 목적: 내려받기를 시작한다. 플래시를 지운다는 경고에 `y`로 답한다.

```
          IP_ADDRESS: 10.255.0.6
      IP_SUBNET_MASK: 255.255.255.252
     DEFAULT_GATEWAY: 10.255.0.1
         TFTP_SERVER: 10.20.100.20
           TFTP_FILE: c2900-universalk9-mz.SPA.155-3.M4a.bin
Invoke this command for disaster recovery only.
WARNING: all existing data in all partitions on flash will be lost!
Receiving c2900-universalk9-mz.SPA.155-3.M4a.bin from 10.20.100.20
ERROR: Timeout waiting for the TFTP server
rommon: tftpdnld failed
```

`tftpdnld`는 먼저 변수 다섯 개를 보이고 `WARNING: all existing data in all partitions on flash will be lost!`로 플래시를 지운다고 경고한다. 받기는 `ERROR: Timeout waiting for the TFTP server`로 실패했다. `10.255.0.1`은 `10.255.0.4/30` 대역 밖이라 ROMMON이 게이트웨이로 쓸 수 없고 요청이 서버에 닿지 않았다. 같은 오류는 서버 주소가 틀렸거나 경로의 장비가 서버 대역을 모를 때도 나온다. 표 3-5의 값을 `set` 출력과 한 줄씩 대조한다. 파일 이름이 틀리면 시간 초과가 아닌 `File not found on the TFTP server`가 나온다.

5. 게이트웨이를 고치고 다시 받는다.

**C3-47.** BS-R1 콘솔, ROMMON
```ios
rommon 9 > DEFAULT_GATEWAY=10.255.0.5
rommon 10 > tftpdnld
Do you wish to continue? y/n:  [n]:  y
```
- 목적: 같은 /30 대역의 HQ-R1 Gi0/1을 게이트웨이로 넣고 다시 받는다.

```
     DEFAULT_GATEWAY: 10.255.0.5
...
Receiving c2900-universalk9-mz.SPA.155-3.M4a.bin from 10.20.100.20 !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
File reception completed.
Validating checksum.
Copying file c2900-universalk9-mz.SPA.155-3.M4a.bin to flash.
Erasing flash at 0x60000000
program flash location 0x60000000
```

![화면 3-7](images/ch03/screen-03-07.png)

**화면 3-7.** 게이트웨이를 고친 뒤의 `tftpdnld`. `!` 줄이 받는 진행이고 `File reception completed.` 뒤에 플래시에 쓴다. 끝의 로그 네 줄은 ROMMON이 Gi0/0을 잠깐 켰다가 끈 기록이다.
<!-- 촬영: nf-03c, hidden으로 다섯 변수(게이트웨이 10.255.0.5), BS-R1 tftpdnld, y. shots/ch03.json 03-07 -->

`!` 하나가 받은 데이터 묶음 하나이다. 받기가 끝나면 검사합을 확인하고 플래시를 지운 뒤 새 파일을 쓴다. 받기에 실패하면 플래시를 지우지 않는다(C3-46 뒤에도 플래시는 비어 있었다).

**C3-48.** BS-R1 콘솔, ROMMON
```ios
rommon 11 > dir flash:
```
- 목적: 받은 이미지가 플래시에 있는지 본다.

```
         File size           Checksum   File name
  108140024 bytes (0x67215f8)   0x15f8    c2900-universalk9-mz.SPA.155-3.M4a.bin
```

6. IOS로 부팅한다.

**C3-49.** BS-R1 콘솔, ROMMON
```ios
rommon 12 > reset
```
- 목적: 받은 이미지로 부팅한다.

```
program load complete, entry point: 0x80803000, size: 0x1b340
Self decompressing the image : ################################################ [OK]

Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
...
Press RETURN to get started!
```

레지스터가 0x2102이므로 IOS가 NVRAM의 startup-config를 읽었다. 초기 설정 대화가 나오지 않는다.

**C3-50.** BS-R1 콘솔
```ios

BS-R1> enable
BS-R1# show version | include Version|image|register
BS-R1# show flash:
```
- 목적: 버전과 부팅 이미지, 플래시 사용량을 본다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.5(3)M4a, RELEASE SOFTWARE (fc2)
ROM: System Bootstrap, Version 15.0(1r)M15, RELEASE SOFTWARE (fc1)
System image file is "flash:c2900-universalk9-mz.SPA.155-3.M4a.bin"
Configuration register is 0x2102
-#- --length-- -----date/time------ path
1    108140024 Dec 6 2026 21:52:56 +00:00 c2900-universalk9-mz.SPA.155-3.M4a.bin

148347400 bytes available (108140024 bytes used)
```

호스트 이름 `BS-R1`과 암호 없는 콘솔이 startup-config에서 왔다. 부트스트랩 버전(`15.0(1r)M15`)은 IOS를 바꿔도 바뀌지 않는다. `show flash:`의 날짜는 이미지를 받은 시각이다.

7. 다음 부팅 이미지를 고정하고 저장한다.

**C3-51.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show running-config | include boot
BS-R1# configure terminal
BS-R1(config)# boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
BS-R1(config)# end
BS-R1# copy running-config startup-config
Destination filename [startup-config]?
```
- 목적: `boot system` 줄이 없는 것을 확인하고 받은 이미지를 지정해 저장한다(NF 2장 2.3).

```
%SYS-5-CONFIG_I: Configured from console by console
Building configuration...
[OK]
```

첫 명령은 아무 줄도 찍지 않는다. 지금은 플래시의 첫 이미지로 부팅했다. 나중에 2장의 업그레이드로 플래시에 이미지가 둘 이상 생기면 어느 것으로 부팅할지 모호해지므로 `boot system`으로 정해 둔다.

**C3-52.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show startup-config | include boot
```
- 목적: 저장한 설정에 부팅 이미지 줄이 있는지 본다.

```
boot-start-marker
boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
boot-end-marker
```

8. 본사와의 연결을 확인한다.

**C3-53.** HQ-R1 콘솔
```ios
HQ-R1> show ip ospf neighbor
```
- 목적: HQ-R1이 BS-R1(라우터 ID `10.0.30.1`)과 다시 OSPF 이웃이 되었는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.30.1       1     FULL/DR         00:00:31    10.255.0.6      GigabitEthernet0/1
```

**C3-54.** BS-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: C3-41과 같은 시험을 다시 한다.

```
Request timed out.
Reply from 10.20.100.20: bytes=32 time<1ms TTL=125
Reply from 10.20.100.20: bytes=32 time<1ms TTL=125
Reply from 10.20.100.20: bytes=32 time<1ms TTL=125
```

`TTL=125`는 128에서 HQ-D1, HQ-R1, BS-R1 세 대를 지난 값이다.

9. 상단 「채점」을 누른다. 7개 항목이 모두 통과하고 `11 / 11점 (100%)`이 나온다.

![화면 3-8](images/ch03/screen-03-08.png)

**화면 3-8.** nf-03c 채점 결과 11/11점. 플래시의 새 이미지, 15.5(3)M4a 동작, 부산 LAN 통신, OSPF 이웃, `boot system`과 저장이 통과했다.
<!-- 촬영: nf-03c 정답 적용 뒤 「채점」 대화 상자. shots/ch03.json 03-08 -->

#### 결과가 다를 때

- `Missing or illegal ip address for variable ...`가 나온다: 그 줄의 변수 이름을 `set` 목록에서 찾는다. 이름 철자가 틀리면(예: `IP_ADRESS`) 다른 변수로 저장되어 목록에 따로 나온다.
- `ERROR: Timeout waiting for the TFTP server`: `DEFAULT_GATEWAY`가 `IP_ADDRESS`와 같은 대역인지, `TFTP_SERVER`가 NOC-SRV 주소인지, NOC-SRV 「TFTP」 탭의 `TFTP 서버 사용`이 켜져 있는지 차례로 본다.
- `File not found on the TFTP server`: `TFTP_FILE`과 「TFTP」 탭의 파일 이름을 한 글자씩 대조한다. `M4a`의 `a`가 빠지기 쉽다.
- `reset` 뒤에도 IOS가 뜨지 않는다: `dir flash:`에 파일이 있는지 본다. `confreg`의 boot 필드가 `boot: the ROM Monitor`이면 `confreg 0x2102`로 바꾼다.
- 채점의 OSPF 항목만 실패한다: BS-R1 `show ip interface brief`에서 Gi0/0이 `up`인지 본다. startup-config에서 올라왔으면 켜져 있다.

#### 원상복구

랩 다시 불러오기. 다시 할 때는 표 3-5의 변수 다섯 개를 넣고 `tftpdnld` → `y` → `reset`으로 부팅한 뒤 `enable`하고 `examples/ch03/C3-51-BS-R1-boot.txt`를 붙여 넣는다.

## 3.6 물리 접근과 복구 기능의 보안

3.3과 3.4의 절차에는 기존 암호가 하나도 필요하지 않았다. 필요한 것은 콘솔 케이블과 전원 스위치(또는 Mode 단추)에 손이 닿는 것뿐이다. 장비의 암호는 원격 접속과 콘솔 앞의 우연한 사용자를 막을 뿐, 장비 앞에 선 사람을 막지 못한다. 그래서 망 장비의 보안은 장비실과 랙의 출입 통제에서 시작한다. 장비실 출입 기록과 장비의 재시작 기록(`System returned to ROM by power-on`, 4장의 로그 시각)을 맞춰 보면 누가 언제 장비를 껐다 켰는지 추적할 수 있다.

Cisco IOS에는 이 복구 경로를 막는 전역 설정 명령 `no service password-recovery`가 있다[5]. 이 명령을 넣은 장비는 Break나 Mode 단추로 멈췄을 때 기존 설정을 살린 채 들어가는 길을 막는다. 설정을 지우는 데 동의해야만 부팅을 이어 갈 수 있다. 복구 수단을 없애는 설정이므로 백업(NF 1장)과 함께 쓰지 않으면 암호를 잃은 날 설정도 잃는다. 실제 장비의 동작은 플랫폼마다 다르므로 넣기 전에 그 기종의 문서를 확인한다.

**C3-55.** ISP 콘솔(nf-03a)
```ios
ISP> enable
ISP# configure terminal
ISP(config)# no service password-recovery
```
- 목적: 시뮬레이터가 이 명령을 받는지 본다.

```
% Invalid input detected at '^' marker.
```

xOC NetSim에는 이 명령이 없다. 스위치 `show version`의 `The password-recovery mechanism is enabled.`(C3-40)는 늘 이 값으로 나온다. 실제 Catalyst 스위치에서는 이 명령을 넣으면 `disabled`로 바뀐다. 라우터의 `show version`에는 이 줄이 없다.

## 3.7 실제 장비와의 차이

- 전원 끄고 켜기, Break, Mode 단추는 장비 창 CLI 위쪽 단추로 대신한다. Break를 받는 시간은 「전원 껐다 켜기」 뒤 콘솔에 처음 입력하기 전까지로 단순화했다. 실제 장비는 전원을 켠 뒤 정해진 시간(60초 안쪽) 동안 받는다.
- ROMMON에 들어가거나 `tftpdnld`가 포트를 잠깐 켤 때 장비 창에 `%LINK-5-CHANGED`·`%LINEPROTO-5-UPDOWN` 로그가 찍힌다(화면 3-3, 3-5, 3-7). 실제 장비는 IOS가 돌지 않는 동안 이런 로그를 내지 않는다.
- ROMMON `confreg`는 값 없이 치면 요약만 보인다. 실제 장비는 요약 뒤 `do you wish to change the configuration? y/n` 대화로 비트를 하나씩 묻는다.
- 부팅 메시지는 실제 장비보다 짧다. 메모리 검사, 모듈 초기화, 라이선스, 인터페이스별 상태 메시지가 없고 걸리는 시간도 없다.
- 0x2142로 부팅한 뒤 초기 설정 대화에 `yes`로 답하면 시뮬레이터는 대화를 제공하지 않는다는 안내만 내고 사용자 EXEC 모드로 간다.
- `tftpdnld`의 받기는 순간에 끝나고 `!`의 개수는 파일 크기로 계산한 값이다. 실제 장비는 100MB 이미지를 받는 데 수 분에서 수십 분이 걸리고 일부 플랫폼은 `tftpdnld -r`(플래시에 쓰지 않고 메모리에서 실행)을 지원한다.
- ROMMON 변수 이름은 대소문자를 가리지 않고 등호 앞뒤의 공백도 받는다. 실제 장비에서는 대문자 이름과 공백 없는 형식(`IP_ADDRESS=10.255.0.6`)으로 넣는다.
- 스위치 부트 로더에는 복구에 필요한 명령(`flash_init`, `dir`, `rename`, `delete`, `boot`, `reset`, `set`, `load_helper`, `help`)만 있다. `no service password-recovery`는 없다(C3-55).
- 레지스터의 Break 비트를 끈 값(0x2002 등)으로 부팅하면 운영 중에도 Break가 듣는다. 실제 장비와 같은 동작이며 실습에서는 쓰지 않았다.

## 3.8 정리

- 장비는 ROM 부트스트랩 → 플래시의 IOS 이미지 → NVRAM의 startup-config 순서로 켜진다. Break는 IOS가 뜨기 전에만 듣고 운영 중에는 레지스터 0x100 비트가 막는다(도식 3-2, C3-03·C3-04, 화면 3-1·3-2).
- 설정 레지스터는 startup-config와 따로 저장된다. 0x2102는 boot 필드 2·Break 무시·startup-config 사용, 0x2142는 여기에 startup-config 무시(0x40)를 더한 값이다. `show version` 마지막 줄과 ROMMON `confreg` 요약의 `ignore system config info`로 구분한다(표 3-2, C3-06·C3-09, 화면 3-3).
- 라우터 복구는 Break → `confreg 0x2142` → `reset` → `copy startup-config running-config` → `no shutdown` → 새 암호 → `config-register 0x2102` → 저장 순서이다. 저장을 먼저 하면 기존 설정을 잃는다(도식 3-3, 표 3-3, C3-15·C3-16·C3-25, 화면 3-4).
- 스위치 복구는 Mode 단추 → `flash_init` → `config.text` 이름 바꾸기 → `boot` → 이름 되돌리기 → `copy flash:config.text system:running-config` → 새 암호 → `write memory` 순서이다. VLAN 목록은 `vlan.dat`에 있어 남고 포트 VLAN은 `config.text`를 불러와야 돌아온다(표 3-4, C3-30·C3-33·C3-37, 화면 3-5).
- 이미지가 없는 라우터는 ROMMON 변수 다섯 개와 `tftpdnld`로 첫 이더넷 포트를 통해 이미지를 받는다. 게이트웨이가 다른 대역이면 시간 초과로 실패한다. 받은 뒤 `boot system`으로 고정하고 저장한다(표 3-5, 도식 3-4, C3-44~C3-52, 화면 3-6~3-8).
- 콘솔에 손이 닿으면 암호 없이 관리 권한을 얻으므로 장비실 출입 통제가 장비 보안의 출발점이다. `no service password-recovery`는 시뮬레이터에 없다(C3-55). 남긴 기록: C3-04, C3-09, C3-16, C3-25, C3-33, C3-46·C3-47.

## 3.9 확인 문제

1. 세 장비의 `show version` 마지막 줄이 다음과 같다. 각 장비가 다음 재시작 때 startup-config를 읽는지 쓰라.
   (가) `Configuration register is 0x2102`
   (나) `Configuration register is 0x2142`
   (다) `Configuration register is 0x2142 (will be 0x2102 at next reload)`
2. 라우터 암호 복구 중 0x2142로 부팅해 `Router#`에 들어오자마자 `copy running-config startup-config`를 쳤다. 무엇이 잃어버려졌는지, 그 뒤 되살릴 방법은 무엇인지 쓰라.
3. 스위치 암호 복구에서 `config.text`의 이름을 바꿔 부팅했는데 `show vlan brief`에 VLAN 10 `SALES`가 보였다. 그 이유를 파일 이름으로 설명하고 이때 VLAN 10의 사용자 포트는 어느 VLAN에 있는지 쓰라.
4. 다음 ROMMON 화면에서 빠진 변수를 쓰라. 다른 변수를 모두 넣으면 다음에 확인할 것은 무엇인가?
   `Missing or illegal ip address for variable DEFAULT_GATEWAY`
5. 라우터의 「전원 껐다 켜기」 뒤 부팅 메시지를 보다가 엔터를 쳤고 그 뒤 「Break」를 누르자 「Break를 무시했다. IOS가 이미 동작 중이다.」가 나왔다. 이유와 다음 행동을 쓰라.

### 답

1. (가) 읽는다. (나) 읽지 않는다. 지금도 다음 부팅도 0x2142이다. (다) 지금은 0x2142로 부팅해 읽지 않은 상태이지만 다음 재시작부터 0x2102로 읽는다(표 3-2, C3-12·C3-20·C3-25).
2. 빈 running-config가 NVRAM의 startup-config를 덮어써 기존 주소·경로·배너·인터페이스 설명이 모두 사라졌다. 장비 안에는 되살릴 원본이 없으므로 NF 1장에서 NOC-SRV에 받아 둔 백업 파일을 `copy tftp: startup-config` 등으로 내려받아 복원한다(표 3-3 (가)).
3. VLAN 번호와 이름은 `flash:vlan.dat`에 있고 `config.text`와 따로 저장되기 때문이다. 포트를 VLAN에 넣는 `switchport access vlan 10`은 `config.text`(바꾼 이름 `config.old`)에 있으므로 다시 불러오기 전까지 사용자 포트는 VLAN 1에 있다(C3-33).
4. `DEFAULT_GATEWAY`가 빠졌거나 주소 형식이 아니다. 넣은 뒤에는 게이트웨이가 `IP_ADDRESS`와 같은 대역인지, `TFTP_SERVER`와 `TFTP_FILE`이 서버의 주소·파일 이름과 맞는지 `set`으로 대조한다(표 3-5, C3-44~C3-46).
5. 엔터가 콘솔 입력이 되어 부팅이 끝난 것으로 처리되었고 IOS가 돌고 있는 동안에는 레지스터 0x2102의 0x100 비트가 Break를 막는다. 「전원 껐다 켜기」를 다시 누르고 콘솔에 아무것도 치지 않은 채 「Break」를 누른다(C3-04·C3-05).

이 장의 끝 상태(운영팀이 EDGE·HQ-A2·BS-R1의 관리 권한을 되찾고 BS-R1이 15.5(3)M4a로 동작하는 누리마켓 n2)가 4장의 출발점이다.

## 참고 자료

- [1] Cisco, "Perform Password Recovery on Integrated Services Router 2900 Router". https://www.cisco.com/c/en/us/support/docs/routers/2800-series-integrated-services-routers/112033-c2900-password-recovery-00.html
- [2] Cisco, "Recover Password for Catalyst Fixed Configuration Switches". https://www.cisco.com/c/en/us/support/docs/switches/catalyst-2950-series-switches/12040-pswdrec-2900xl.html
- [3] Cisco, "Understand Configuration Register Usage on all Routers". https://www.cisco.com/c/en/us/support/docs/routers/10000-series-routers/50421-config-register-use.html
- [4] Cisco, "How to Download a Software Image to a Cisco 2600 via TFTP Using the tftpdnld ROMMON Command". https://www.cisco.com/c/en/us/support/docs/routers/2600-series-multiservice-platforms/12714-76.html
- [5] Cisco, User Security Configuration Guide, Cisco IOS Release 15SY, "No Service Password-Recovery". https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_usr_cfg/configuration/15-sy/sec-usr-cfg-15-sy-book/sec-no-svc-pw-recvry.html
- [6] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350

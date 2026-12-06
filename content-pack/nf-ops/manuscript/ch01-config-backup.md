# 1장. 설정 파일과 백업·복원

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim 7ba57a9). 화면 촬영 반영.

NB 10장으로 누리마켓 n2 망이 완성되었고, 운영팀이 이 망을 넘겨받았다. 첫 주에 설정 파일에 관한 티켓 두 장이 올라왔다. 운영팀장은 장비 설정을 한 번도 받아 둔 적이 없으니 오늘 안으로 받아 두라고 했고, 부산 물류센터 현장은 밤사이 라우터가 다시 켜진 뒤 창고 LAN 사용자가 본사에 접속하지 못한다고 알려 왔다. 두 티켓 모두 장비 안의 설정 파일이 어디에 있고 언제 사라지는지 알아야 처리할 수 있다. 장비 설정을 잃었을 때 어디에 남겨 둔 무엇으로 되살리는가?

## 학습 목표

1. 라우터·스위치의 저장소(RAM, NVRAM, 플래시)를 `show version`·`show flash:`·`dir nvram:`으로 확인하고, running-config·startup-config·IOS 이미지가 각각 어디에 있는지 설명한다.
2. TFTP와 FTP로 running-config를 관제 서버에 올리고, 서버 창에서 파일 이름·크기·내용을 확인한다.
3. 백업 파일로 startup-config를 복원하고, 재시작 뒤 설정과 통신이 돌아왔는지 확인한다.
4. `copy tftp: running-config`(병합)와 `copy tftp: startup-config` + `reload`(교체)의 결과 차이를 `show running-config` 출력으로 설명한다.
5. 백업 파일 이름 규칙과 작업 전후 백업 원칙을 운영 티켓에 적용한다.

![도식 1-1](images/ch01/diagram-01-01.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-01.mmd -->

**도식 1-1.** 1장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 콘솔, PC 창의 「명령 프롬프트」 탭, 서버 창의 「TFTP」·「FTP」 탭, 상단의 「시뮬레이션」 |
| 선행 조건 | NA 1장 1.5(running-config와 startup-config, 저장과 재시작), NA 4장 4.1(`vlan.dat`), NB 3장(OSPF `network` 명령), NB 6장 6.3·6.5(확장 ACL의 포트 조건, 거는 방향) |
| 실습 랩 | `NF 1-1 — 장비 4대 설정 백업과 startup-config 복원`(nf-01a-backup-restore), `NF 1-2 — 저장하지 않은 변경이 사라진 아침`(nf-01b-unsaved-reload), `NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드`(nf-02a-backup-upgrade, 1~2단계만) |
| 완료 기준 | nf-01a 채점 17/17점, nf-01b 채점 13/13점. nf-02a는 HQ의 ACL을 고친 뒤 BR1·SW-BR 백업 항목이 통과한다(6/18점, 나머지는 2장) |
| 남길 기록 | NOC-SRV의 백업 파일 4개(TFTP 3, FTP 1), 표 1-4(HQ-A1의 running·startup 차이), 표 1-5(병합과 교체 비교), 표 1-7(BS-R1에서 빠진 줄) |
| 원상복구 | 랩 다시 불러오기. nf-02a는 2장 실습에서 이어서 끝까지 한다 |

## 1.1 장비 안의 저장소

NA 1장 1.5에서 장비의 설정이 두 곳에 있다는 것을 보았다. running-config는 RAM에 있고, startup-config는 NVRAM에 있으며, 장비는 켜질 때 startup-config를 읽어 running-config를 만든다. 운영 업무에서는 여기에 두 곳을 더 다룬다. 장비가 실행하는 운영체제 IOS의 이미지 파일이 있는 플래시와, 장비 밖에서 설정 파일을 보관하는 서버이다.

- RAM: 장비가 동작하는 동안 쓰는 메모리. running-config, 라우팅 표, ARP 표가 여기에 있다. 전원이 꺼지면 내용이 사라진다.
- NVRAM(Non-Volatile RAM): 전원이 꺼져도 내용이 남는 작은 메모리. 라우터는 startup-config를 여기에 둔다. IOS에서 파일 시스템 이름은 `nvram:`이다.
- 플래시(flash memory): 전원이 꺼져도 남는 큰 저장소. IOS 이미지 파일이 있고, 장비는 부팅할 때 이 파일을 RAM에 올려 실행한다. 파일 시스템 이름은 `flash:`이다.
- 관제 서버: 장비 밖의 파일 보관 장소. 장비는 TFTP·FTP 같은 파일 전송 프로토콜로 설정 파일을 서버에 올리고 내려받는다. 장비가 통째로 고장 나도 서버의 파일은 남는다.

스위치는 라우터와 저장 방식이 다르다. Catalyst 2960·3560 스위치에는 별도의 NVRAM 칩이 없다. 플래시의 일부를 NVRAM으로 쓰고, startup-config는 플래시의 `config.text` 파일로 저장된다. VLAN 목록은 같은 플래시의 `vlan.dat`에 따로 저장된다(NA 4장 4.1).

![도식 1-2](images/ch01/diagram-01-02.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-02.mmd -->

**도식 1-2.** 저장소 네 곳과 복사 방향. 부팅 때 플래시의 이미지와 NVRAM의 startup-config가 RAM에 올라온다. 운영자는 RAM의 running-config를 NVRAM에 저장하거나 서버에 올리고, 서버의 파일을 RAM에 합치거나 NVRAM에 내려받는다.

**표 1-1.** 저장소별 내용과 전원 차단 뒤 유지 여부.

| 저장소 | IOS 파일 시스템 | 들어 있는 것 | 전원을 끄면 | 확인 명령 |
|---|---|---|---|---|
| RAM | `system:` | running-config, 라우팅 표, ARP 표 | 사라진다 | `show running-config` |
| NVRAM | `nvram:` | startup-config(스위치는 플래시의 `config.text`) | 남는다 | `dir nvram:`, `show startup-config` |
| 플래시 | `flash:` | IOS 이미지, 스위치의 `vlan.dat`·`config.text` | 남는다 | `show flash:`, `dir flash:` |
| 관제 서버 | `tftp:`, `ftp:` | 백업한 설정 파일, 예비 IOS 이미지 | 장비와 무관하게 남는다 | 서버 창의 「TFTP」·「FTP」 탭 |

### 시뮬레이터에서 직접 확인

상단 「실습」에서 `NF 1-1 — 장비 4대 설정 백업과 startup-config 복원`을 연다. NF 팩의 실습 대부분은 누리마켓 n2를 줄인 같은 축소망을 쓴다(도식 1-3). 본사 경계 라우터 `HQ-R1`, 분배 L3 스위치 `HQ-D1`, 접근 스위치 `HQ-A1`, 부산 물류센터 라우터 `BS-R1`이 있고, 관제 서버 `NOC-SRV`(`10.20.100.20`)가 본사 서버 VLAN 100에 있다. 세 라우팅 장비는 OSPF 영역 0으로 모든 대역을 주고받는다. 이 상태가 실습 1-1의 시작 상태이므로 여기서는 보기만 한다.

![도식 1-3](images/ch01/diagram-01-03.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-03.mmd -->

**도식 1-3.** NF 공통 축소망(nf-01a). 사용자 PC는 `HQ-PC1`(VLAN 10, `10.20.10.11`)과 `BS-PC1`(`10.30.10.11`)이고, 운영자 PC `OPS-PC`는 관리 VLAN 99에 있다.

**C1-01.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show version
```
- 목적: 장비의 메모리 크기, 실행 중인 이미지 파일, 재시작 이유를 본다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
...
System returned to ROM by power-on
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
Last reload type: Normal Reload
Last reload reason: power-on

Cisco CISCO2911/K9 (revision 1.0) with 491520K/32768K bytes of memory.
...
255K bytes of non-volatile configuration memory.
250476K bytes of ATA System CompactFlash 0 (Read/Write)
...
Configuration register is 0x2102
```

저장소마다 한 줄씩 있다. `491520K/32768K bytes of memory`는 RAM이다. 앞 숫자는 IOS가 쓰는 주 메모리, 뒤 숫자는 패킷 버퍼용 입출력 메모리이고 둘을 더한 524,288K(512MB)가 장비의 DRAM이다. `255K bytes of non-volatile configuration memory`가 NVRAM, `250476K bytes of ATA System CompactFlash 0`이 플래시이다. `System image file is "flash:c2900-…"`은 지금 실행 중인 IOS가 플래시의 어느 파일에서 왔는지 보인다. `System returned to ROM by power-on`과 `Last reload reason: power-on`은 마지막 재시작이 전원 투입이었다는 기록이다. 이 줄은 1.5에서 다시 읽는다. `Configuration register`는 3장에서 다룬다.

**C1-02.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show flash:
```
- 목적: 플래시의 파일 목록과 남은 용량을 본다.

```
-#- --length-- -----date/time------ path
1     33591768 Mar 6 2014 21:33:24 +00:00 c2900-universalk9-mz.SPA.151-4.M4.bin

222895656 bytes available (33591768 bytes used)
```

줄마다 번호, 크기(바이트), 날짜, 파일 이름이다. 플래시에는 IOS 이미지 하나(33,591,768바이트)만 있다. `bytes available`과 `bytes used`를 더한 256,487,424바이트가 C1-01의 `250476K`이다. 이미지를 새로 받을 때 이 남은 용량을 계산하는 일은 2장에서 한다.

**C1-03.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# dir nvram:
```
- 목적: NVRAM에 startup-config가 있는지, 크기가 얼마인지 본다.

```
Directory of nvram:/

  253  -rw-         732                   <no date>  startup-config
  254  ----          24                   <no date>  private-config

262136 bytes total (261380 bytes free)
```

`startup-config`가 732바이트로 있다. `private-config`는 IOS가 startup-config와 함께 관리하는 작은 파일이고 NF 팩에서는 다루지 않는다. 전체 262,136바이트가 C1-01의 `255K`이다. startup-config가 없으면 이 목록에 두 줄이 모두 없고 `show startup-config`는 `startup-config is not present`를 보인다(C1-13).

![화면 1-1](images/ch01/screen-01-01.png)

**화면 1-1.** HQ-R1의 `show flash:`와 `dir nvram:`. 플래시에는 IOS 이미지, NVRAM에는 startup-config가 있다.
<!-- 촬영: nf-01a 처음 상태, HQ-R1 show flash:·dir nvram:. shots/ch01.json 01-01 -->

같은 명령을 접근 스위치에서 친다.

**C1-04.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show flash:
HQ-A1# dir nvram:
```
- 목적: 스위치에서 startup-config가 어디에 저장되는지 본다.

```
Directory of flash:/

    1  -rwx     4670455  Mar 6 2014 21:33:24 +00:00  c2960-lanbasek9-mz.150-2.SE4.bin
    2  -rwx         736  Mar 1 1993 00:08:08 +00:00  vlan.dat
    3  -rwx        1226  Dec 6 2026 20:47:08 +00:00  config.text

64016384 bytes total (59343967 bytes free)
HQ-A1#dir nvram:
Directory of nvram:/

  253  -rw-        1226                   <no date>  startup-config
  254  ----          24                   <no date>  private-config

65536 bytes total (64286 bytes free)
```

스위치의 플래시에는 이미지 말고 `vlan.dat`과 `config.text`가 있다. `config.text`의 크기 1,226바이트는 `dir nvram:`의 `startup-config`와 같다. 스위치의 `nvram:`은 플래시의 `config.text`를 보여 주는 이름이다. `config.text` 줄의 날짜는 설정을 저장한 시각이라 랩을 연 시각에 따라 달라진다.

## 1.2 TFTP로 백업하기

장비 설정을 장비 밖에 두는 가장 오래된 방법은 TFTP(Trivial File Transfer Protocol)이다. TFTP는 UDP 위에서 파일 하나를 읽거나 쓰는 프로토콜로 RFC 1350에 정의되어 있다[1]. 동작 순서는 다음과 같다(도식 1-4).

1. 클라이언트(장비)가 서버의 UDP 69번 포트로 요청을 보낸다. 파일을 올리면 쓰기 요청(WRQ), 내려받으면 읽기 요청(RRQ)이고, 요청에 파일 이름이 들어 있다.
2. 서버는 이 전송에 쓸 임시 포트 하나를 새로 고르고, 그 포트에서 응답한다. 이후 데이터는 양쪽이 고른 임시 포트 사이로 오가고, 69번 포트는 다시 쓰이지 않는다. RFC 1350은 이 포트 번호를 전송 식별자(TID)라 부른다.
3. 데이터는 512바이트 블록(DATA)으로 나뉘고 블록마다 확인(ACK)을 받는다. 512바이트보다 짧은 블록이 오면 마지막 블록으로 보고 전송을 끝낸다.

TFTP에는 계정과 암호가 없다. 서버 주소와 파일 이름만 알면 누구나 파일을 올리고 받을 수 있고, 서버의 파일 목록을 보는 명령도 없다. 그래서 TFTP 서버는 관리망 안에서만 쓰고 장비가 닿을 수 있는 주소를 제한한다.

![도식 1-4](images/ch01/diagram-01-04.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-04.mmd -->

**도식 1-4.** 732바이트 설정 파일을 TFTP로 올리는 순서(RFC 1350). 첫 요청만 UDP 69로 가고, 데이터와 확인은 양쪽 임시 포트 사이로 오간다.

IOS에서 running-config를 TFTP 서버에 올리는 명령은 특권 EXEC 모드의 `copy running-config tftp:`이다. `copy <원본> <대상>` 형식에서 원본은 `running-config`, 대상은 `tftp:` 파일 시스템이다. 명령을 치면 IOS가 두 가지를 차례로 묻는다.

- `Address or name of remote host []?`: TFTP 서버의 주소. 대괄호 안이 비어 있으면 기본값이 없다는 뜻이고 주소를 쳐야 한다.
- `Destination filename [HQ-R1-confg]?`: 서버에 저장할 파일 이름. 기본값은 `<호스트 이름>-confg`이고 엔터만 치면 이 이름으로 저장된다.

`copy startup-config tftp:`는 같은 대화로 NVRAM의 startup-config를 올린다. 두 파일은 마지막 저장 뒤에 바꾼 설정이 있으면 내용이 다르다. 운영 백업은 지금 동작 중인 설정을 남기는 것이 목적이므로 running-config를 올린다. 저장되어 있는지는 따로 확인한다(1.5).

### 실습 1-1. 장비 4대 백업과 startup-config 복원 (약 35분)

- 목표: 본사 장비 셋은 TFTP, 부산 라우터는 FTP로 설정을 NOC-SRV에 받아 두고, HQ-A1의 옛 startup-config를 백업 파일로 바꿔 재시작 시험을 한다.
- 랩: `NF 1-1 — 장비 4대 설정 백업과 startup-config 복원`(1.1에서 연 상태에서 이어서)
- 예제: `examples/ch01/`

**표 1-2.** 티켓 OPS-0101.

| 칸 | 내용 |
|---|---|
| 요청자 | 운영팀장 |
| 요청 | 장비 설정 백업이 한 번도 없다. 오늘 안으로 HQ-R1·HQ-D1·HQ-A1·BS-R1의 설정을 NOC-SRV에 받아 둔다. HQ-A1은 지난달 작업 뒤 저장하지 않아 startup-config가 옛 내용이라는 보고가 있으니, 오늘 받은 백업으로 startup-config를 복원하고 재시작 시험까지 한다 |
| 규칙 | 파일 이름 `<장비>-20261206-base.cfg`. 본사 장비는 TFTP, WAN을 지나는 BS-R1은 FTP(계정 `nocbackup`, 암호는 과제 창) |
| 완료 조건 | NOC-SRV에 장비별 백업 파일 4개. HQ-A1의 startup-config가 백업 파일과 같고 재시작해도 동작 |

과제 창의 1단계(저장소 확인)는 1.1의 C1-01~C1-03에서 했다. 채점을 누르면 처음 상태는 `2 / 17점 (11.8%)`이다. HQ-A1 → NOC-SRV, HQ-PC1 → NOC-SRV ping 두 항목만 통과한다.

1. HQ-R1의 첫 백업을 시뮬레이션 모드에서 보낸다. 먼저 ping으로 경로의 ARP 표를 채운다.

**C1-05.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# ping 10.20.100.20
```
- 목적: HQ-R1에서 NOC-SRV까지 경로가 있는지 보고 ARP 표를 채운다.

```
Sending 5, 100-byte ICMP Echos to 10.20.100.20, timeout is 2 seconds:
..!!!
Success rate is 60 percent (3/5), round-trip min/avg/max = 0/0/1 ms
```

앞의 `.` 두 개는 HQ-R1과 HQ-D1이 다음 장비의 MAC을 ARP로 찾는 동안 버려진 요청이다(NA 2장 2.2). 상단의 「시뮬레이션」을 눌러 시뮬레이션 모드를 켠다.

**C1-06.** HQ-R1 콘솔, 특권 EXEC 모드(시뮬레이션 모드)
```ios
HQ-R1# copy running-config tftp:
Address or name of remote host []? 10.20.100.20
Destination filename [HQ-R1-confg]? HQ-R1-20261206-base.cfg
```
- 목적: running-config를 규칙에 맞는 이름으로 NOC-SRV에 올리고, 오가는 패킷을 본다.

```
!
732 bytes copied in 0.050 secs (14498 bytes/sec)
```

`!`는 전송이 진행되었다는 표시이고, `732 bytes copied`는 C1-03의 startup-config와 같은 크기의 파일이 올라갔음을 보인다. HQ-R1은 마지막 저장 뒤 바뀐 설정이 없어 두 파일의 크기가 같다. 실패하면 이 줄 대신 `%Error opening tftp://… (Timed out)`이 나온다(실습 1-3). 시뮬레이션 창의 이벤트 목록에는 UDP 이벤트 12개가 생긴다. 1~6번은 요청과 응답이고 목적지 포트가 69이다. 7번 줄을 누른다.

![화면 1-2](images/ch01/screen-01-02.png)

**화면 1-2.** 7번 이벤트의 상세. 요청 뒤의 데이터는 목적지 포트가 69가 아닌 임시 포트(49152)로 간다.
<!-- 촬영: nf-01a 처음 상태, pre로 HQ-R1 ping 10.20.100.20, 시뮬레이션 켬, HQ-R1 copy running-config tftp:, 이벤트 7번 선택. shots/ch01.json 01-02 -->

「L4」 줄이 `UDP 출발 포트 49154 · 목적지 포트 49152`이다. 1번 이벤트의 요청은 `10.255.0.1:49153 → 10.20.100.20:69`였다. 서버가 고른 포트 49152로 데이터가 간다. 출발지 `10.255.0.1`은 HQ-R1이 NOC-SRV 쪽으로 패킷을 내보내는 Gi0/0의 주소이다. 장비는 따로 정하지 않으면 나가는 인터페이스의 주소를 TFTP의 출발지로 쓴다. 이 두 가지(데이터 포트, 출발지 주소)가 1.6의 ACL 문제와 이어진다. 확인한 뒤 「시뮬레이션」을 다시 눌러 끈다.

2. 나머지 본사 장비 둘을 올린다.

**C1-07.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# copy running-config tftp:
Address or name of remote host []? 10.20.100.20
Destination filename [HQ-D1-confg]? HQ-D1-20261206-base.cfg
```
- 목적: 분배 스위치의 running-config를 올린다.

```
!!
1629 bytes copied in 0.051 secs (31887 bytes/sec)
```

**C1-08.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy running-config tftp:
Address or name of remote host []? 10.20.100.20
Destination filename [HQ-A1-confg]? HQ-A1-20261206-base.cfg
```
- 목적: 접근 스위치의 지금 설정(running-config)을 올린다. 이 파일이 4단계의 복원 재료가 된다.

```
!!
1251 bytes copied in 0.051 secs (24610 bytes/sec)
```

HQ-A1의 파일은 1,251바이트이다. C1-04의 startup-config(1,226바이트)와 크기가 다르다. 저장하지 않은 변경이 running-config에 있다는 첫 단서이다.

3. NOC-SRV를 두 번 눌러 서버 창을 열고 「TFTP」 탭을 고른다.

![화면 1-3](images/ch01/screen-01-03.png)

**화면 1-3.** NOC-SRV의 「TFTP」 탭. 서버에 미리 있던 IOS 이미지 여섯 개 아래에 방금 올린 설정 파일 세 개가 있다.
<!-- 촬영: nf-01a, pre로 HQ-R1·HQ-D1·HQ-A1 copy running-config tftp:(C1-06~C1-08), NOC-SRV 창 TFTP 탭. shots/ch01.json 01-03 -->

파일 이름과 크기(732, 1,629, 1,251바이트)가 C1-06~C1-08의 출력과 맞는지 확인한다. 설정 파일 줄의 「보기」를 누르면 탭 아래에 파일 내용이 펼쳐진다. 백업이 끝나면 크기와 함께 첫머리의 `hostname` 줄을 확인해 다른 장비의 파일을 잘못 받지 않았는지 본다. 채점도 이 줄로 파일을 확인한다.

## 1.3 FTP로 백업하기

FTP(File Transfer Protocol)는 TCP 위의 파일 전송 프로토콜로 RFC 959에 정의되어 있다[2]. 클라이언트는 서버의 TCP 21번 포트로 제어 연결을 맺고, 사용자 이름과 암호로 로그인한 뒤 파일을 주고받는다. 파일 내용은 제어 연결과 별개인 데이터 연결로 오간다. TCP를 쓰므로 손실된 세그먼트는 TCP가 다시 보내고, 로그인으로 누가 파일을 올렸는지 서버가 구별할 수 있다.

IOS 장비가 FTP 서버에 로그인할 때 쓰는 계정은 전역 설정 모드에서 넣는다.

- `ip ftp username <사용자>`: FTP 로그인 사용자 이름.
- `ip ftp password <암호>`: FTP 로그인 암호.

두 줄이 없으면 장비는 `anonymous`(익명)로 로그인을 시도한다. 계정은 `copy ftp://<사용자>:<암호>@<서버>/<파일> …`처럼 명령 안에 적을 수도 있지만, 이렇게 치면 암호가 콘솔 화면과 명령 기록에 남는다. 누리마켓은 장비 설정에 계정을 넣는 방법을 쓴다.

**표 1-3.** TFTP와 FTP 비교(장비 설정 백업 기준).

| 항목 | TFTP | FTP |
|---|---|---|
| 전송 계층 | UDP. 요청은 69, 데이터는 임시 포트 | TCP. 제어 연결 21, 데이터 연결 따로 |
| 인증 | 없다 | 사용자 이름·암호 |
| 장비 쪽 설정 | 없어도 된다(`ip tftp source-interface`는 선택) | `ip ftp username`, `ip ftp password` |
| 손실 처리 | 블록마다 ACK, 시간 초과 뒤 다시 보냄 | TCP가 처리 |
| 대표 오류(IOS) | `(Timed out)`: 요청이나 데이터가 서버에 닿지 않음 | `(Incorrect Login/Password)`: 계정 불일치 |
| 누리마켓 용도 | 본사 관리망 안의 장비 | WAN을 지나는 지사 장비, 계정으로 기록이 남아야 하는 백업 |

### 실습 1-1 (이어서). BS-R1 FTP 백업

4. 계정 없이 올려 본다.

**C1-09.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# copy running-config ftp:
Address or name of remote host []? 10.20.100.20
Destination filename [BS-R1-confg]? BS-R1-20261206-base.cfg
```
- 목적: FTP 계정이 없는 상태의 결과를 본다.

```
%Error opening ftp://10.20.100.20/BS-R1-20261206-base.cfg (Incorrect Login/Password)
```

`Incorrect Login/Password`는 TCP 21 연결은 되었고 로그인에서 거부되었을 때 나온다. 경로나 ACL 문제였다면 `Timed out`이 나온다. BS-R1에는 `ip ftp username`이 없어 익명으로 로그인했고, NOC-SRV는 익명 로그인을 받지 않는다.

5. FTP 계정을 넣는다.

**C1-10.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# configure terminal
BS-R1(config)# ip ftp username nocbackup
BS-R1(config)# ip ftp password Bk#Nuri26
BS-R1(config)# end
BS-R1# show running-config | include ip ftp
```
- 목적: 장비가 FTP 로그인에 쓸 계정을 설정하고 running-config에 들어갔는지 본다.

```
ip ftp username nocbackup
ip ftp password Bk#Nuri26
```

암호가 running-config에 평문으로 보인다. 이 줄은 백업 파일에도 들어간다. 백업 파일을 보관하는 폴더의 접근을 제한해야 하는 이유이다(1.7).

6. 다시 올린다.

**C1-11.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# copy running-config ftp:
Address or name of remote host []? 10.20.100.20
Destination filename [BS-R1-confg]? BS-R1-20261206-base.cfg
```
- 목적: 계정을 넣은 뒤 FTP 백업이 되는지 본다.

```
Writing BS-R1-20261206-base.cfg !
806 bytes copied in 0.051 secs (15949 bytes/sec)
```

7. NOC-SRV 창의 「FTP」 탭을 연다.

![화면 1-4](images/ch01/screen-01-04.png)

**화면 1-4.** NOC-SRV의 「FTP」 탭. 「계정」 표에 `nocbackup`이 있고, 「파일」 표에 806바이트의 `BS-R1-20261206-base.cfg`가 있다.
<!-- 촬영: nf-01a, pre로 BS-R1 C1-10·C1-11, NOC-SRV 창 FTP 탭. shots/ch01.json 01-04 -->

FTP로 올린 파일은 「FTP」 탭에 따로 모인다. 「TFTP」 탭의 목록에는 나오지 않는다. 이 시점에 채점하면 백업 4개와 FTP 계정 항목이 통과해 `12 / 17점 (70.6%)`이다.

## 1.4 복원: 병합과 교체

백업 파일을 장비에 되돌리는 방법은 두 가지이고 결과가 다르다.

병합(merge)은 파일을 running-config로 복사하는 방법이다(`copy tftp: running-config`). IOS는 파일의 줄을 설정 모드에서 한 줄씩 친 것과 같이 처리한다. 파일에 있는 줄은 현재 설정에 더해지거나, 값이 하나뿐인 설정(호스트 이름, 인터페이스의 access VLAN, 기본 게이트웨이 등)이면 그 값을 덮어쓴다. 파일에 없는 줄은 건드리지 않는다. 현재 설정에만 있는 줄은 병합 뒤에도 남는다. `configure memory`도 NVRAM의 startup-config를 running-config에 병합하는 명령이라 결과가 같다.

교체(replace)는 설정 전체를 파일 내용으로 바꾸는 방법이다. 1장에서는 파일을 startup-config로 내려받고(`copy tftp: startup-config`) 저장하지 않은 채 재시작한다. 부팅할 때 장비는 빈 설정에서 출발해 startup-config를 적용하므로, 재시작 뒤 running-config는 파일에 있는 줄로만 이루어진다. 재시작하는 동안 장비가 멈추므로 작업 시간을 잡아야 한다. 재시작 없이 교체하는 `configure replace`는 7장에서 다룬다.

![도식 1-5](images/ch01/diagram-01-05.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-05.mmd -->

**도식 1-5.** 병합과 교체의 결과. 실습 1-1의 9~11단계에서 확인한다.

### 실습 1-1 (이어서). HQ-A1 startup-config 복원

8. HQ-A1의 running-config와 startup-config를 비교한다. 티켓의 보고는 사용자 포트와 게이트웨이이므로 그 부분을 고른다.

**C1-12.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show running-config | section FastEthernet0/11|default-gateway
HQ-A1# show startup-config | section FastEthernet0/11|default-gateway
```
- 목적: 두 설정에서 다른 줄을 찾는다. `| section <정규식>`은 정규식에 맞는 줄과 그 아래 들여 쓴 줄을 묶어 보인다. `|`는 정규식의 「또는」이다.

```
HQ-A1#show running-config | section FastEthernet0/11|default-gateway
interface FastEthernet0/11
 switchport access vlan 10
 switchport mode access
ip default-gateway 10.20.99.1
HQ-A1#show startup-config | section FastEthernet0/11|default-gateway
interface FastEthernet0/11
 switchport mode access
ip default-gateway 10.20.99.254
```

**표 1-4.** HQ-A1의 running-config와 startup-config 차이(C1-12).

| 항목 | running-config(지금 동작) | startup-config(저장된 것) | 재시작하면 |
|---|---|---|---|
| Fa0/11(HQ-PC1) | `switchport access vlan 10` | 줄 없음(VLAN 1) | HQ-PC1이 VLAN 1로 가서 게이트웨이에 닿지 못한다 |
| 기본 게이트웨이 | `10.20.99.1` | `10.20.99.254` | 없는 주소라 HQ-A1의 관리 접속이 끊긴다 |

지난달 작업에서 두 줄을 고치고 저장하지 않았다. 지금 재시작하면 표의 오른쪽 열처럼 된다. 방금 올린 `HQ-A1-20261206-base.cfg`는 running-config의 사본이므로 맞는 값이 들어 있다.

9. startup-config를 지운다.

**C1-13.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# write erase
HQ-A1# show startup-config
HQ-A1# dir nvram:
```
- 목적: 옛 startup-config를 지우고 비어 있는 상태를 확인한다. `write erase`는 NVRAM의 설정을 지운다(`erase startup-config`와 같다). `[confirm]`에 엔터를 친다.

```
Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]
[OK]
Erase of nvram: complete
%SYS-7-NV_BLOCK_INIT: Initialized the geometry of nvram
HQ-A1#show startup-config
startup-config is not present
HQ-A1#dir nvram:
Directory of nvram:/


65536 bytes total (65536 bytes free)
```

NVRAM이 비었다. 다음 단계의 복사가 startup-config를 덮어쓰므로 지우지 않아도 결과는 같다. 지운 뒤 `startup-config is not present`를 보고 나면, 내려받기가 실패했을 때 옛 파일이 남아 있는 것으로 착각하지 않는다. 지운 상태에서 재시작하면 공장 초기값으로 켜지므로 다음 단계를 마치기 전에 `reload`를 치지 않는다. VLAN 목록은 `vlan.dat`에 있어 `write erase`로 지워지지 않는다.

10. 백업 파일을 startup-config로 내려받는다.

**C1-14.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy tftp: startup-config
Address or name of remote host []? 10.20.100.20
Source filename []? HQ-A1-20261206-base.cfg
Destination filename [startup-config]?
HQ-A1# show startup-config | section FastEthernet0/11|default-gateway
```
- 목적: 서버의 백업 파일로 startup-config를 만든다. 마지막 질문에는 엔터를 친다.

```
Accessing tftp://10.20.100.20/HQ-A1-20261206-base.cfg...
Loading HQ-A1-20261206-base.cfg from 10.20.100.20 (via Vlan99): !!
[OK - 1251 bytes]
[OK]
1251 bytes copied in 0.051 secs (24610 bytes/sec)
HQ-A1#show startup-config | section FastEthernet0/11|default-gateway
interface FastEthernet0/11
 switchport access vlan 10
 switchport mode access
ip default-gateway 10.20.99.1
```

내려받기에서는 IOS가 원본 파일 이름(`Source filename`)을 묻는다. TFTP에는 서버의 파일 목록을 보는 기능이 없으므로 이름을 정확히 쳐야 한다. 틀리면 `(No such file or directory)` 오류가 난다. `Loading … (via Vlan99)`는 HQ-A1이 관리 SVI로 파일을 받았음을 보인다. 크기 1,251바이트가 C1-08에서 올린 크기와 같고, startup-config의 두 줄이 맞는 값으로 바뀌었다.

11. 재시작한다.

**C1-15.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# reload
```
- 목적: 새 startup-config로 부팅한다. `Proceed with reload? [confirm]`에 엔터, 부팅이 끝나고 `Press RETURN to get started!`가 나오면 엔터를 한 번 더 친다.

```
Proceed with reload? [confirm]
...
Loading "flash:/c2960-lanbasek9-mz.150-2.SE4.bin"...@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
...
Last reset from reload
...
Press RETURN to get started!
```

스위치는 플래시에서 IOS 이미지를 읽고(`Loading "flash:/c2960-…"`) 이미지가 실행되면 startup-config를 적용한다. 지금 running-config와 startup-config의 내용이 같으므로 시뮬레이터는 저장할지 묻지 않았다.

> **실제 장비에서는** IOS가 설정을 바꾼 뒤 저장했는지를 따로 기록해 두고 그 기록으로 저장 질문을 할지 정한다. 이 순서(`write erase` 뒤 내려받기)에서 `System configuration has been modified. Save? [yes/no]:`가 나올 수 있다. 나오면 `no`로 답한다. `yes`로 답하면 지금의 running-config가 방금 내려받은 startup-config를 덮어쓴다.

12. 재시작 뒤 상태를 확인한다.

**C1-16.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show version | include returned
HQ-A1# show running-config | section FastEthernet0/11|default-gateway
HQ-A1# ping 10.20.100.20
```
- 목적: 재시작이 실제로 일어났는지, 복원한 설정으로 올라왔는지, 관리 주소로 NOC-SRV에 닿는지 본다.

```
System returned to ROM by reload
HQ-A1#show running-config | section FastEthernet0/11|default-gateway
interface FastEthernet0/11
 switchport access vlan 10
 switchport mode access
ip default-gateway 10.20.99.1
HQ-A1#ping 10.20.100.20
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.20.100.20, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

`System returned to ROM by reload`가 C1-01의 `power-on`과 달리 `reload`이다. 재시작으로 ARP 표가 비어 첫 요청 하나가 버려졌다.

**C1-17.** HQ-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: 사용자 포트(Fa0/11, VLAN 10)가 복원되었는지 사용자 PC에서 확인한다.

```
Reply from 10.20.100.20: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

상단의 「채점」을 누르면 9개 항목이 모두 통과하고 `17 / 17점 (100%)`이 나온다.

![화면 1-5](images/ch01/screen-01-05.png)

**화면 1-5.** nf-01a 채점 결과. 백업 파일 4개, FTP 계정, HQ-A1의 복원·저장 일치, 두 ping이 통과했다.
<!-- 촬영: nf-01a 정답 적용 뒤 채점. shots/ch01.json 01-05 -->

채점은 파일 이름과 내용의 첫 줄(`hostname`)로 백업을 확인하고, HQ-A1은 `show startup-config`의 두 줄과 running·startup 일치를 본다. 이제 병합과 교체를 같은 장비에서 비교한다. 채점이 끝난 상태에서 하는 연습이고, 마지막에 교체로 되돌리므로 채점 결과는 바뀌지 않는다.

13. 잘못된 변경 두 가지를 만든다. 하나는 있던 줄의 값을 바꾸고, 하나는 백업에 없던 줄을 더한다.

**C1-18.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface FastEthernet0/11
HQ-A1(config-if)# switchport access vlan 99
HQ-A1(config-if)# exit
HQ-A1(config)# interface FastEthernet0/24
HQ-A1(config-if)# description TEMP-TEST
HQ-A1(config-if)# end
HQ-A1# show running-config | section FastEthernet0/11|FastEthernet0/24
```
- 목적: 병합으로 무엇이 되돌아오고 무엇이 남는지 보기 위한 변경을 넣는다.

```
interface FastEthernet0/11
 switchport access vlan 99
 switchport mode access
interface FastEthernet0/24
 description TEMP-TEST
```

14. 백업 파일을 running-config에 병합한다.

**C1-19.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy tftp: running-config
Address or name of remote host []? 10.20.100.20
Source filename []? HQ-A1-20261206-base.cfg
Destination filename [running-config]?
HQ-A1# show running-config | section FastEthernet0/11|FastEthernet0/24
```
- 목적: 병합 결과를 본다.

```
[OK - 1251 bytes]
1251 bytes copied in 0.051 secs (24610 bytes/sec)
%SYS-5-CONFIG_I: Configured from tftp://10.20.100.20/HQ-A1-20261206-base.cfg by console
HQ-A1#show running-config | section FastEthernet0/11|FastEthernet0/24
interface FastEthernet0/11
 switchport access vlan 10
 switchport mode access
interface FastEthernet0/24
 description TEMP-TEST
```

`%SYS-5-CONFIG_I: Configured from tftp://…`는 설정이 TFTP 파일로 바뀌었다는 로그이다. Fa0/11은 파일의 `switchport access vlan 10`으로 덮여 되돌아왔다. Fa0/24의 `description TEMP-TEST`는 남았다. 백업 파일의 Fa0/24 아래에는 아무 줄도 없어 이 줄을 지울 근거가 없다.

15. 같은 파일로 교체한다.

**C1-20.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy tftp: startup-config
Address or name of remote host []? 10.20.100.20
Source filename []? HQ-A1-20261206-base.cfg
Destination filename [startup-config]?
HQ-A1# reload
System configuration has been modified. Save? [yes/no]: no
Proceed with reload? [confirm]
```
- 목적: startup-config를 백업 파일로 바꾸고 저장하지 않은 채 재시작한다. 이번에는 running-config에 TEMP-TEST가 있어 startup-config와 다르므로 저장 질문이 나온다. `no`로 답하고 `[confirm]`에 엔터, 부팅 뒤 엔터를 한 번 더 친다.

```
[OK - 1251 bytes]
[OK]
1251 bytes copied in 0.051 secs (24610 bytes/sec)
HQ-A1#reload
System configuration has been modified. Save? [yes/no]: no
Proceed with reload? [confirm]
...
Press RETURN to get started!
```

**C1-21.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show running-config | section FastEthernet0/11|FastEthernet0/24
```
- 목적: 교체 결과를 본다.

```
interface FastEthernet0/11
 switchport access vlan 10
 switchport mode access
interface FastEthernet0/24
```

TEMP-TEST가 사라졌다. 재시작 때 장비가 빈 설정에서 백업 파일의 줄만 적용했기 때문이다. 채점을 다시 누르면 `17 / 17점 (100%)`이다.

**표 1-5.** 병합과 교체 비교(C1-18~C1-21).

| 항목 | 병합 `copy tftp: running-config` | 교체 `copy tftp: startup-config` + `reload` |
|---|---|---|
| 파일에 있고 값이 다른 줄(Fa0/11 access VLAN) | 파일 값으로 덮어씀(99 → 10) | 파일 값(10) |
| 파일에 없는 줄(Fa0/24 TEMP-TEST) | 남는다 | 사라진다 |
| 서비스 중단 | 없다 | 재시작하는 동안 |
| 저장 | 따로 `copy running-config startup-config` 필요 | startup-config가 이미 파일 내용 |
| 쓰는 곳 | 빠진 줄을 더할 때(실습 1-2), 공통 설정 배포(2장) | 설정 전체를 알려진 상태로 되돌릴 때 |

#### 결과가 다를 때

- C1-06이 `(Timed out)`이다: HQ-R1에서 `ping 10.20.100.20`이 되는지 먼저 본다. ping이 되면 서버 창 「TFTP」 탭의 「TFTP 서버 사용 (UDP 69)」 확인란이 켜져 있는지 본다.
- 채점의 백업 항목 하나가 실패한다: 서버 탭의 파일 이름을 표 1-2의 규칙과 한 글자씩 비교한다. 날짜를 다르게 쳤거나 엔터만 쳐서 기본 이름(`HQ-D1-confg`)으로 올라간 경우가 많다. 같은 명령을 맞는 이름으로 다시 치면 된다.
- C1-11 뒤에도 `Incorrect Login/Password`이다: `show running-config | include ip ftp`로 사용자 이름과 암호를 과제 창의 값과 비교한다. 암호는 대소문자를 구별한다.
- C1-14에서 `(No such file or directory)`가 난다: 원본 파일 이름 오타이다. 서버 탭의 이름을 보고 다시 친다.
- 재시작 뒤 프롬프트가 `Switch>`이고 초기 설정 대화를 묻는다: startup-config가 빈 채로 재시작했다. C1-14의 `[OK - 1251 bytes]`를 확인하지 않고 C1-15로 넘어간 경우이다. `no`로 답한 뒤 C1-14·C1-15를 다시 한다. 관리 주소가 없으므로 C1-14 전에 Vlan99 주소와 기본 게이트웨이를 손으로 넣어야 파일을 받을 수 있다.
- 채점의 「running-config와 startup-config 일치」만 실패한다: C1-15의 저장 질문에 `yes`로 답하지 않았는지, 재시작 뒤 설정을 바꾸지 않았는지 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch01/`의 `C1-06-HQ-R1.txt`, `C1-07-HQ-D1.txt`, `C1-08-HQ-A1.txt`, `C1-10-BS-R1.txt`, `C1-13-HQ-A1.txt`를 이 순서로 붙여 넣는다.

## 1.5 저장 누락 사고

설정 모드에서 친 명령은 running-config에만 들어간다. 저장하지 않은 변경은 장비가 다시 켜지는 순간 사라진다. 다시 켜지는 원인은 여러 가지이다. 정전과 전원 차단, 장비 고장으로 인한 자동 재시작, 누군가 콘솔에서 친 `reload`가 있다. `reload`만 재시작 전에 저장할지 묻는다.

- `System configuration has been modified. Save? [yes/no]:`: running-config가 startup-config와 다를 때 나온다. `yes`는 저장한 뒤 재시작하고, `no`는 저장하지 않고 재시작한다.
- `Proceed with reload? [confirm]`: 엔터를 치면 재시작한다. `n`을 치면 재시작을 취소하고 프롬프트로 돌아온다.

저장 누락은 재시작 뒤에야 증상으로 드러난다. 사용자는 「어제까지 되던 것이 안 된다」고 신고하고, 장비에는 오류 메시지가 없다. 이런 장애는 다음 순서로 조사한다.

1. `show version`의 `System returned to ROM by`와 `uptime`으로 최근 재시작이 있었는지 본다.
2. `show running-config`와 `show startup-config`를 비교한다. 같으면 재시작 전 마지막 변경이 저장되지 않았다는 신호이다.
3. 가장 최근 백업 파일과 running-config를 비교해 빠진 줄을 찾는다. 백업이 없으면 작업 기록과 사용자 신고로 빠진 설정을 추정해야 하고 시간이 오래 걸린다.
4. 빠진 줄을 병합하고, 병합으로 되살아나지 않는 상태(꺼진 인터페이스 등)를 고친다.
5. 통신을 확인한 뒤 저장하고, 재시작해도 남는지 확인한다.

### 실습 1-2. 저장하지 않은 변경이 사라진 아침 (약 25분)

- 목표: 저장하지 않은 창고 LAN 설정을 전날 백업과 비교해 되살리고, 재시작해도 남게 저장한다.
- 랩: `NF 1-2 — 저장하지 않은 변경이 사라진 아침`
- 예제: `examples/ch01/`

**표 1-6.** 티켓 OPS-0102.

| 칸 | 내용 |
|---|---|
| 요청자 | 부산 물류센터 현장 |
| 요청 | 어젯밤 정전 뒤 BS-R1이 다시 켜졌는데 창고 LAN(`10.30.20.0/24`) 사용자가 본사에 접속하지 못한다 |
| 알려진 것 | 어제 작업자가 BS-R1에 창고 LAN 설정을 넣고 NOC-SRV에 `BS-R1-20261205.cfg`로 백업만 올렸다. 저장했는지는 확인되지 않았다. 창고 쪽은 BS-R1 Gi0/2 — BS-SW2 — WH-PC1(`10.30.20.11`, 게이트웨이 `10.30.20.1`) |
| 완료 조건 | WH-PC1이 NOC-SRV에 닿고, 다음 재시작에도 같은 설정으로 올라온다 |

랩을 열고 채점하면 `3 / 13점 (23.1%)`이다. 부산 사무 LAN(BS-PC1) 유지와 running·startup 일치 두 항목만 통과한다.

1. 증상을 재현한다.

**C1-22.** WH-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: 신고된 증상을 확인한다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

2. 최근 재시작을 확인한다.

**C1-23.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show version
```
- 목적: 재시작이 있었는지, 무엇으로 재시작했는지 본다.

```
BS-R1 uptime is 0 minutes
System returned to ROM by reload
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
Last reload type: Normal Reload
Last reload reason: Reload Command
```

`uptime`이 0분이고 재시작 이유가 `Reload Command`이다. 티켓에는 정전이라고 적혀 있지만 장비는 `reload` 명령으로 재시작했다고 기록했다. 전원이 끊겼다가 들어와 켜졌다면 C1-01처럼 `power-on`이 나온다. 정전 뒤 현장에서 누군가 콘솔로 `reload`를 치고 저장 질문에 `no`로 답한 것과 같은 기록이다. 어느 경우든 저장하지 않은 변경은 사라진다. 티켓에는 장비의 기록을 적는다.

**C1-24.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show ip interface brief
```
- 목적: 창고 LAN 쪽 인터페이스 상태를 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.255.0.6      YES manual up                    up
GigabitEthernet0/1     10.30.10.1      YES manual up                    up
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
Loopback0              10.0.30.1       YES manual up                    up
```

Gi0/2에 주소가 없고 꺼져 있다. 어제 넣었다는 창고 LAN 설정이 없다.

**C1-25.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show running-config | section GigabitEthernet0/2|router ospf
BS-R1# show startup-config | section GigabitEthernet0/2|router ospf
```
- 목적: 지금 설정과 저장된 설정을 비교한다.

```
BS-R1#show running-config | section GigabitEthernet0/2|router ospf
interface GigabitEthernet0/2
 no ip address
 shutdown
router ospf 1
 router-id 10.0.30.1
 log-adjacency-changes
 network 10.0.30.1 0.0.0.0 area 0
 network 10.255.0.4 0.0.0.3 area 0
 network 10.30.10.0 0.0.0.255 area 0
BS-R1#show startup-config | section GigabitEthernet0/2|router ospf
interface GigabitEthernet0/2
 no ip address
 shutdown
router ospf 1
 router-id 10.0.30.1
 log-adjacency-changes
 network 10.0.30.1 0.0.0.0 area 0
 network 10.255.0.4 0.0.0.3 area 0
 network 10.30.10.0 0.0.0.255 area 0
```

두 출력이 같다. 장비는 startup-config로 부팅했고, 그 startup-config에는 창고 LAN 설정이 없다. 어제의 변경은 저장되지 않은 채 재시작으로 사라졌다. 남은 근거는 NOC-SRV의 백업이다.

3. NOC-SRV 창의 「TFTP」 탭에서 `BS-R1-20261205.cfg`의 「보기」를 누른다.

![화면 1-6](images/ch01/screen-01-06.png)

**화면 1-6.** 전날 백업 `BS-R1-20261205.cfg`의 내용. Gi0/2 아래에 설명과 주소가 있다.
<!-- 촬영: nf-01b 처음 상태, NOC-SRV 창 TFTP 탭, BS-R1-20261205.cfg 보기, 내용 칸을 Gi0/1 줄까지 스크롤. shots/ch01.json 01-06 -->

내용 칸을 아래로 내려 `router ospf 1` 부분까지 읽는다. 파일에서 C1-25와 다른 부분은 다음과 같다.

```
interface GigabitEthernet0/2
 description WAREHOUSE-LAN
 ip address 10.30.20.1 255.255.255.0
...
router ospf 1
...
 network 10.30.20.0 0.0.0.255 area 0
```

**표 1-7.** BS-R1에서 빠진 줄(전날 백업과 C1-25 비교).

| 위치 | 백업에 있는 줄 | 지금 | 없으면 |
|---|---|---|---|
| Gi0/2 | `description WAREHOUSE-LAN` | 없음 | 동작에는 영향이 없다. 운영 기록이 빠진다 |
| Gi0/2 | `ip address 10.30.20.1 255.255.255.0` | `no ip address` | WH-PC1의 게이트웨이가 없다 |
| `router ospf 1` | `network 10.30.20.0 0.0.0.255 area 0` | 없음 | 본사가 창고 LAN 경로를 모른다 |

백업 파일의 Gi0/2에는 `shutdown` 줄이 없다. IOS는 켜진 인터페이스에 `no shutdown`을 설정 출력에 적지 않는다. 어제 Gi0/2는 켜져 있었다.

4. 조치: 백업을 running-config에 병합한다.

**C1-26.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# copy tftp: running-config
Address or name of remote host []? 10.20.100.20
Source filename []? BS-R1-20261205.cfg
Destination filename [running-config]?
```
- 목적: 빠진 줄을 백업 파일에서 더한다. 파일의 나머지 줄은 지금 설정과 같으므로 바뀌지 않는다.

```
Accessing tftp://10.20.100.20/BS-R1-20261205.cfg...
Loading BS-R1-20261205.cfg from 10.20.100.20 (via GigabitEthernet0/0): !
[OK - 828 bytes]

828 bytes copied in 0.051 secs (16379 bytes/sec)
%SYS-5-CONFIG_I: Configured from tftp://10.20.100.20/BS-R1-20261205.cfg by console
```

**C1-27.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show ip interface brief
BS-R1# show running-config interface GigabitEthernet0/2
```
- 목적: 병합 뒤 Gi0/2 상태를 확인한다.

```
GigabitEthernet0/2     10.30.20.1      YES manual administratively down down
...
interface GigabitEthernet0/2
 description WAREHOUSE-LAN
 ip address 10.30.20.1 255.255.255.0
 shutdown
end
```

주소와 설명은 돌아왔는데 상태는 `administratively down`이다. running-config에 `shutdown`이 남아 있다. 병합은 파일에 있는 줄만 적용하고, 백업 파일에는 `no shutdown` 줄이 없다(1.4, 표 1-5의 「파일에 없는 줄」). 재시작 때 Gi0/2는 startup-config의 `shutdown`으로 꺼졌고, 병합은 이것을 켜지 않는다. 이 시점에 채점하면 `2 / 13점 (15.4%)`으로 처음보다 낮다. 설명 항목이 통과했지만 running-config가 startup-config와 달라져 일치 항목이 실패했다.

5. 원인을 고친다.

**C1-28.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# configure terminal
BS-R1(config)# interface GigabitEthernet0/2
BS-R1(config-if)# no shutdown
BS-R1(config-if)# end
BS-R1# show ip interface brief
BS-R1# show ip ospf interface brief
```
- 목적: Gi0/2를 켜고 OSPF가 이 인터페이스에서 동작하는지 본다.

```
GigabitEthernet0/2     10.30.20.1      YES manual up                    up
...
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.255.0.6/30      1     DR    1/1
Gi0/1        1     0               10.30.10.1/24      1     DR    0/0
Gi0/2        1     0               10.30.20.1/24      1     DR    0/0
Lo0          1     0               10.0.30.1/32       1     LOOP  0/0
```

Gi0/2가 up/up이고 OSPF 인터페이스 목록에 `10.30.20.1/24`가 생겼다. 백업의 `network 10.30.20.0 0.0.0.255 area 0`이 이 인터페이스를 OSPF에 넣었다(NB 3장 3.2).

6. 확인한다.

**C1-29.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip route 10.30.20.0
```
- 목적: 본사 경계 라우터가 창고 LAN 경로를 OSPF로 배웠는지 본다.

```
Routing entry for 10.30.20.0/24
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.6, via GigabitEthernet0/1
```

**C1-30.** WH-PC1 명령 프롬프트, BS-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: 창고 PC(WH-PC1)가 NOC-SRV에 닿는지, 부산 사무 LAN(BS-PC1)이 계속 동작하는지 각 PC에서 본다.

```
Reply from 10.20.100.20: bytes=32 time<1ms TTL=125
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

두 PC 모두 응답 4개를 받는다. 이 시점에 채점하면 `9 / 13점 (69.2%)`이다. 통신 항목은 모두 통과했고 startup-config 두 항목이 남았다.

7. 저장하지 않은 상태에서 `reload`를 치면 무엇을 묻는지 본다. 재시작은 취소한다.

**C1-31.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# reload
System configuration has been modified. Save? [yes/no]: no
Proceed with reload? [confirm]n
```
- 목적: 저장 질문을 확인한다. `no`로 답한 뒤 `[confirm]`에는 `n`을 쳐서 재시작을 취소한다.

```
System configuration has been modified. Save? [yes/no]: no
Proceed with reload? [confirm]n
```

![화면 1-7](images/ch01/screen-01-07.png)

**화면 1-7.** 병합과 `no shutdown` 뒤 `reload`를 친 화면. running-config가 startup-config와 달라 저장할지 묻는다.
<!-- 촬영: nf-01b, pre로 BS-R1 C1-26·C1-28, BS-R1 show ip interface brief, reload(질문에서 멈춤). shots/ch01.json 01-07 -->

어제 작업자가 이 질문에 `no`로 답했거나, 질문 없이 전원이 꺼졌다면 결과는 같다. 질문에 `yes`로 답하면 저장과 재시작이 함께 일어나지만, 재시작은 서비스를 멈추므로 저장 수단으로 쓰지 않는다.

8. 저장한다.

**C1-32.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# copy running-config startup-config
Destination filename [startup-config]?
BS-R1# show startup-config | section GigabitEthernet0/2|router ospf
```
- 목적: 설정을 NVRAM에 저장하고 창고 LAN 설정이 들어갔는지 본다. `write memory`도 같은 일을 한다.

```
Building configuration...
[OK]
BS-R1#show startup-config | section GigabitEthernet0/2|router ospf
interface GigabitEthernet0/2
 description WAREHOUSE-LAN
 ip address 10.30.20.1 255.255.255.0
router ospf 1
 router-id 10.0.30.1
 log-adjacency-changes
 network 10.0.30.1 0.0.0.0 area 0
 network 10.255.0.4 0.0.0.3 area 0
 network 10.30.10.0 0.0.0.255 area 0
 network 10.30.20.0 0.0.0.255 area 0
```

startup-config의 Gi0/2에 `shutdown` 줄이 없다. 다음 부팅에서 Gi0/2는 켜진다.

9. 재발 확인: 재시작해도 남는지 본다. 운영 중인 장비라면 이 단계는 작업 시간에 맞춰 한다.

**C1-33.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# reload
BS-R1> enable
BS-R1# show ip interface brief
```
- 목적: 저장한 설정으로 다시 올라오는지 본다. 저장했으므로 저장 질문 없이 `Proceed with reload? [confirm]`만 나온다. 엔터, 부팅 뒤 엔터를 한 번 더 친다.

```
Proceed with reload? [confirm]
...
Press RETURN to get started!
...
GigabitEthernet0/2     10.30.20.1      YES manual up                    up
```

**C1-34.** WH-PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.20
```
- 목적: 재시작 뒤에도 창고 LAN이 본사에 닿는지 본다.

```
Request timed out.
Reply from 10.20.100.20: bytes=32 time<1ms TTL=125
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

재시작으로 BS-R1의 ARP 표가 비어 첫 요청이 버려졌다. 「채점」을 누르면 7개 항목이 모두 통과하고 `13 / 13점 (100%)`이 나온다.

![화면 1-8](images/ch01/screen-01-08.png)

**화면 1-8.** nf-01b 채점 결과. 창고·사무 LAN 통신, Gi0/2 상태와 설명, 본사의 OSPF 경로, 저장 항목이 통과했다.
<!-- 촬영: nf-01b 정답 적용 뒤 채점. shots/ch01.json 01-08 -->

교체로도 같은 결과를 낼 수 있다. C1-26 대신 `copy tftp: startup-config`로 `BS-R1-20261205.cfg`를 내려받고 저장 없이 `reload`하면, 부팅 때 파일의 Gi0/2가 `shutdown` 없이 적용되어 Gi0/2가 켜진 채로 올라온다. 채점도 13/13이다. 이 방법은 재시작하는 동안 부산 사무 LAN까지 끊긴다. 빠진 줄이 몇 줄뿐이면 병합 뒤 상태를 고치는 쪽이 사용자 영향이 작다.

#### 결과가 다를 때

- C1-28 뒤에도 WH-PC1 ping이 실패한다: HQ-R1에서 `show ip route 10.30.20.0`이 `% Network not in table`인지 본다. 경로가 없으면 BS-R1의 `show running-config | section router ospf`에 `network 10.30.20.0` 줄이 있는지 확인한다. 백업을 병합하지 않고 손으로 주소만 넣으면 이 줄이 빠진다.
- 채점의 「Gi0/2 설명(백업 내용)」만 실패한다: 손으로 넣으면서 `description`을 빠뜨렸다. 표 1-7의 첫 줄을 넣는다.
- 채점의 startup-config 두 항목이 실패한다: C1-32를 하지 않았거나, 저장한 뒤에 설정을 또 바꿨다. `show startup-config | section GigabitEthernet0/2`로 확인한다.
- C1-26이 `(Timed out)`이다: BS-R1 → NOC-SRV 경로를 `ping 10.20.100.20`으로 먼저 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch01/C1-26-BS-R1.txt`를 붙여 넣는다.

## 1.6 경로 ACL과 TFTP

백업 경로에 ACL이 있으면 TFTP가 실패할 수 있다. NB 6장의 확장 ACL은 패킷 하나하나를 출발지·목적지 주소와 포트로 비교하고, 앞에서 지나간 패킷과의 관계를 기억하지 않는다. 1.2에서 본 대로 TFTP는 첫 요청만 UDP 69로 가고 데이터는 임시 포트로 간다. 서버 쪽으로 나가는 ACL에 `permit udp … eq tftp`(목적지 포트 69)만 있으면 요청은 지나가고 데이터는 막힌다. 장비는 서버의 응답을 받았으니 데이터를 보내지만 데이터가 서버에 닿지 않아 시간 초과로 끝난다.

출발지 주소도 확인해야 한다. 장비는 TFTP 출발지로 서버 쪽으로 나가는 인터페이스의 주소를 쓴다(화면 1-2). ACL이 장비의 LAN 주소만 허용하면 WAN 인터페이스 주소로 나가는 백업은 막힌다. 전역 설정 `ip tftp source-interface <인터페이스>`로 출발지 인터페이스를 정해 두면 ACL에 넣을 주소가 하나로 정해진다. 이 실습은 출발지를 바꾸지 않고 두 대역을 모두 허용한다.

![도식 1-6](images/ch01/diagram-01-06.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-06.mmd -->

**도식 1-6.** nf-02a의 백업 경로. HQ의 Gi0/1에서 SRV 쪽으로 나가는 패킷에 ACL DC-OUT이 걸려 있다.

### 실습 1-3. 경로 ACL 때문에 끝나지 않는 TFTP (약 10분)

- 목표: 부산 장비의 TFTP 백업이 시간 초과되는 원인을 ACL 카운터로 찾고, 데이터 포트까지 허용해 백업을 끝낸다.
- 랩: `NF 2-1 — TFTP 설정 백업·복원과 IOS 업그레이드`(과제 1~2단계만. 나머지는 2장)
- 예제: `examples/ch01/`

이 랩은 2장 업그레이드 실습의 앞부분이고 장비 이름이 공통 축소망과 다르다. 부산 라우터 BR1, 본사 라우터 HQ, TFTP 서버 SRV(`10.20.100.10`), 부산 스위치 SW-BR이다. 백업 파일 이름은 과제 창이 정한 `BR1-confg`, `SW-BR-confg`(IOS 기본 이름)를 쓴다. 처음 채점은 `1 / 18점 (5.6%)`이다.

1. 증상을 재현한다.

**C1-35.** BR1 콘솔
```ios
BR1> enable
BR1# ping 10.20.100.10
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]?
```
- 목적: 경로는 있는데 백업이 실패하는지 본다. 파일 이름은 엔터로 기본값을 쓴다.

```
..!!!
Success rate is 60 percent (3/5), round-trip min/avg/max = 0/0/1 ms
...
%Error opening tftp://10.20.100.10/BR1-confg (Timed out)
```

ping은 되고 TFTP는 시간 초과이다. 경로는 있으므로 UDP를 막는 무언가를 의심한다.

2. 경로의 ACL을 읽는다.

**C1-36.** HQ 콘솔
```ios
HQ> enable
HQ# show access-lists DC-OUT
```
- 목적: 서버 대역으로 나가는 ACL의 항목과 카운터를 본다.

```
Extended IP access list DC-OUT
    10 permit tcp any host 10.20.100.10 eq www
    20 permit icmp any any (4 matches)
    30 deny ip any any (1 match)
```

웹(TCP 80)과 ICMP만 허용하고 나머지는 30번에서 버린다. 30번의 `(1 match)`가 C1-35의 TFTP 요청이다. ping은 20번에 걸려 지나갔다.

3. 흔한 잘못: 목적지 포트 69만 연다.

**C1-37.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip access-list extended DC-OUT
HQ(config-ext-nacl)# 15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10 eq tftp
HQ(config-ext-nacl)# end
```
- 목적: BR1의 WAN 주소에서 SRV의 UDP 69로 가는 패킷을 허용하는 15번 항목을 deny 앞에 넣는다(NB 6장 6.4의 순서 번호).

**C1-38.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]?
```
- 목적: 69만 열었을 때 백업이 되는지 본다.

```
%Error opening tftp://10.20.100.10/BR1-confg (Timed out)
```

**C1-39.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show access-lists DC-OUT
```
- 목적: 이번 시도에서 어느 항목의 카운터가 늘었는지 본다.

```
Extended IP access list DC-OUT
    10 permit tcp any host 10.20.100.10 eq www
    15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10 eq tftp (1 match)
    20 permit icmp any any (4 matches)
    30 deny ip any any (2 matches)
```

15번이 1, 30번이 1 늘었다. 요청(UDP 69)은 15번으로 지나갔고, 서버가 고른 임시 포트로 보낸 데이터는 30번에서 버려졌다.

![화면 1-9](images/ch01/screen-01-09.png)

**화면 1-9.** 69번만 연 뒤 백업을 한 번 시도한 HQ의 `show access-lists DC-OUT`. 15번과 30번에 하나씩 걸렸다.
<!-- 촬영: nf-02a, pre로 HQ C1-37, BR1 C1-38(ping 없이), HQ show access-lists DC-OUT. ping을 하지 않아 20번 카운터가 없다. shots/ch01.json 01-09 -->

4. 조치: 포트 조건을 빼고, 부산 LAN 대역도 허용한다. SW-BR의 관리 주소 `10.30.10.2`는 LAN 대역이다.

**C1-40.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip access-list extended DC-OUT
HQ(config-ext-nacl)# no 15
HQ(config-ext-nacl)# 15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10
HQ(config-ext-nacl)# 16 permit udp 10.30.10.0 0.0.0.255 host 10.20.100.10
HQ(config-ext-nacl)# end
```
- 목적: 부산 쪽 두 대역에서 SRV로 가는 UDP 전체를 허용한다. 목적지를 SRV 한 대로 한정해 열린 범위를 줄인다.

5. 다시 백업한다.

**C1-41.** BR1 콘솔, 특권 EXEC 모드
```ios
BR1# copy running-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [BR1-confg]?
```
- 목적: 데이터 포트까지 허용한 뒤 백업이 끝나는지 본다.

```
!
560 bytes copied in 0.050 secs (11117 bytes/sec)
```

**C1-42.** SW-BR 콘솔
```ios
SW-BR> enable
SW-BR# copy startup-config tftp:
Address or name of remote host []? 10.20.100.10
Destination filename [SW-BR-confg]?
```
- 목적: 과제 창의 요구대로 부산 스위치의 저장된 설정을 올린다.

```
!!
1081 bytes copied in 0.051 secs (21313 bytes/sec)
```

**C1-43.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show access-lists DC-OUT
```
- 목적: 두 백업이 어느 항목으로 지나갔는지 본다.

```
Extended IP access list DC-OUT
    10 permit tcp any host 10.20.100.10 eq www
    15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10 (2 matches)
    16 permit udp 10.30.10.0 0.0.0.255 host 10.20.100.10 (2 matches)
    20 permit icmp any any (4 matches)
    30 deny ip any any (2 matches)
```

15번의 2는 BR1(출발지 `10.255.0.1`)의 요청과 데이터, 16번의 2는 SW-BR(출발지 `10.30.10.2`)의 요청과 데이터이다. 30번은 늘지 않았다. SRV 창의 「TFTP」 탭에 `BR1-confg`(560바이트)와 `SW-BR-confg`(1,081바이트)가 생긴다. 채점은 ACL과 두 백업 항목이 통과해 `6 / 18점 (33.3%)`이다. 나머지 항목은 IOS 업그레이드로 2장에서 채운다.

#### 결과가 다를 때

- C1-41이 여전히 `(Timed out)`이다: `show access-lists DC-OUT`에서 15번이 30번보다 위에 있는지, `no 15` 뒤에 `eq tftp` 없는 줄로 다시 넣었는지 본다. 30번 카운터가 늘었으면 아직 막는 항목이 있다.
- BR1은 되고 SW-BR만 실패한다: 16번 항목이 없거나 와일드카드를 `0.0.0.3`으로 넣었다. SW-BR은 `10.30.10.2`에서 보낸다.

#### 원상복구

랩을 닫지 않고 2장 실습에서 이어서 한다. 처음부터 다시 할 때는 랩을 다시 불러오고 `examples/ch01/`의 `C1-40-HQ.txt`, `C1-41-BR1.txt`, `C1-42-SW-BR.txt`를 이 순서로 붙여 넣는다.

## 1.7 백업 운영 규칙

실습 1-1~1-3에서 백업이 있으면 사라진 설정을 몇 분 안에 되살릴 수 있다는 것을 보았다. 백업이 도움이 되려면 필요할 때 맞는 파일을 곧장 찾을 수 있어야 하고, 그 파일이 언제의 설정인지 알 수 있어야 한다. 누리마켓 운영팀은 표 1-8의 규칙을 쓴다. 7장의 변경 절차와 8장 종합 평가가 이 규칙으로 백업을 채점한다.

**표 1-8.** 누리마켓 장비 설정 백업 규칙.

| 항목 | 규칙 |
|---|---|
| 정기 백업 이름 | `<장비>-<YYYYMMDD>-base.cfg`(예: `HQ-R1-20261206-base.cfg`) |
| 작업 전후 백업 이름 | `<장비>-<티켓 번호>-pre.cfg`, `<장비>-<티켓 번호>-post.cfg`(예: `BS-R1-OPS0701-pre.cfg`) |
| 언제 | 정기 백업은 매주 한 번. 설정을 바꾸는 모든 작업은 시작 전과 저장 후에 한 번씩 |
| 무엇을 | running-config. 올리기 전에 running과 startup이 같은지(저장 여부) 확인하고 다르면 티켓에 적는다 |
| 어디에 | NOC-SRV. 본사 관리망 장비는 TFTP, WAN을 지나는 장비는 FTP 계정 `nocbackup` |
| 확인 | 올린 뒤 서버 탭에서 이름·크기와 첫머리 `hostname` 줄을 본다 |
| 보관 | 정기 백업은 최근 8주, 작업 전후 백업은 티켓 종료 후 1년. 파일에 FTP 암호 등이 평문으로 있으므로 서버 폴더 접근은 운영팀만 |

작업 전후 백업을 둘 다 남기는 이유는 두 가지이다. 작업이 실패하면 `pre` 파일로 되돌린다(7장). 작업이 성공해도 `pre`와 `post`를 비교하면 그 티켓이 바꾼 줄이 정확히 나온다. 실습 1-2에서 어제 작업자가 `post` 백업만 올리고 저장하지 않았다면, 오늘의 조사에는 그 백업 하나가 유일한 근거였다.

## 1.8 실제 장비와의 차이

- 파일 전송은 즉시 끝나고, `bytes copied in … secs` 줄의 시간과 속도는 크기로 계산한 값이다. `!` 표시는 1,000바이트마다 하나 찍힌다. 실제 장비는 회선 속도에 따라 시간이 걸리고 `!`의 수도 다르다.
- TFTP는 요청·응답 한 번과 데이터·확인 한 번으로 보인다(화면 1-2의 12개 이벤트). 실제 TFTP는 서버가 첫 응답부터 새 포트에서 보내고(RFC 1350), 데이터는 512바이트 블록마다 확인을 주고받는다. 시뮬레이터는 첫 응답을 포트 69에서 보내고, 데이터 단계에서 장비 쪽 포트도 새로 고른다. 경로 ACL이 요청만 통과시키면 데이터가 막히는 결과는 실제와 같다.
- FTP는 TCP 21 연결과 로그인만 따진다. 실제 FTP는 파일을 별도의 데이터 연결로 보내므로 경로 ACL이나 방화벽이 그 연결도 허용해야 한다.
- 서버 창의 「TFTP」·「FTP」 탭에서 파일 목록과 내용을 볼 수 있다. 실제 TFTP 서버 프로그램은 운영체제의 폴더에 파일을 쓰고, 내용은 그 폴더에서 파일을 열어 본다.
- 설정 파일 첫머리의 `version` 줄이 실행 중인 IOS와 관계없이 `version 15.4`이다. 실제 장비는 실행 중인 IOS의 버전(nf-01a 라우터는 15.1)을 적는다.
- 저장 질문은 running-config와 startup-config의 내용이 다를 때만 나온다. 실제 IOS는 설정을 바꾼 뒤 저장했는지를 따로 기록해 두고 묻는다(C1-15의 「실제 장비에서는」).
- 실습 1-2의 시작 상태는 `reload`로 만들어져 `Last reload reason: Reload Command`가 나온다. 정전이었다면 실제 장비는 `power-on`을 보인다(C1-23).

## 1.9 정리

- 라우터는 running-config를 RAM, startup-config를 NVRAM, IOS 이미지를 플래시에 둔다. 스위치의 startup-config는 플래시의 `config.text`이다(C1-01~C1-04, 표 1-1, 도식 1-2).
- TFTP는 UDP 69로 요청하고 데이터는 임시 포트로 보내며 인증이 없다. `copy running-config tftp:`로 HQ-R1·HQ-D1·HQ-A1을 올리고 서버 탭에서 크기를 맞춰 보았다(도식 1-4, 화면 1-2·1-3).
- FTP는 TCP 21과 계정을 쓴다. 계정이 없으면 `Incorrect Login/Password`, 경로가 막히면 `Timed out`이다. BS-R1에 `ip ftp username`·`ip ftp password`를 넣어 올렸다(표 1-3, 화면 1-4).
- 병합(`copy tftp: running-config`)은 파일의 줄만 더하거나 덮어쓰고, 교체(`copy tftp: startup-config` + `reload`)는 설정 전체를 파일로 다시 만든다. TEMP-TEST는 병합 뒤 남고 교체 뒤 사라졌다(표 1-5, 도식 1-5). HQ-A1은 교체로 복원해 17/17점이 되었다. 남긴 기록: 표 1-4, 표 1-5.
- 저장 누락은 재시작 뒤 증상으로 드러난다. `show version`의 재시작 이유, running·startup 비교, 백업과 비교 순서로 BS-R1에서 빠진 세 줄을 찾았다. 병합은 `shutdown`을 풀지 않아 `no shutdown`이 따로 필요했다(표 1-7, C1-27). 남긴 기록: 표 1-7.
- 상태를 기억하지 않는 ACL에서 `eq tftp`만 열면 요청만 지나가고 데이터가 막힌다. 카운터로 확인하고 SRV로 가는 UDP를 허용했다(C1-39, C1-43, 도식 1-6).
- 백업 파일 이름은 정기 `<장비>-<날짜>-base.cfg`, 작업 전후 `<장비>-<티켓>-pre/post.cfg`이다(표 1-8).

## 1.10 확인 문제

1. 라우터에서 `dir nvram:`의 결과가 `262136 bytes total (262136 bytes free)`이고 파일 줄이 하나도 없다. `show flash:`에는 IOS 이미지 두 개가 있다. 이 라우터를 지금 재시작하면 어떤 상태로 켜지는가? 이미지와 설정으로 나눠 쓰라.
2. 경로 ACL에 `permit udp any host 10.20.100.20 eq tftp`만 있고 나머지 UDP는 막혀 있다. 장비의 `copy running-config tftp:`가 `(Timed out)`으로 끝나는 이유를 TFTP 동작 순서로 설명하라.
3. 스위치의 running-config에는 `interface FastEthernet0/5`, `switchport access vlan 20`, `description PRINTER`가 있다. 백업 파일의 같은 인터페이스에는 `switchport access vlan 30`만 있다. `copy tftp: running-config` 뒤 Fa0/5의 설정을 쓰라. `copy tftp: startup-config` 뒤 저장 없이 재시작하면 어떻게 되는가?
4. 아침에 지사 라우터의 LAN 사용자가 접속하지 못한다는 신고가 왔다. `show version`은 `uptime is 7 minutes`, `System returned to ROM by power-on`이고, `show running-config`와 `show startup-config`의 LAN 인터페이스 부분이 둘 다 `no ip address`, `shutdown`이다. 원인으로 가장 가능성이 큰 것과 복구 순서를 쓰라.
5. 티켓 OPS0705로 HQ-D1과 HQ-A1의 VLAN 설정을 바꾼다. 규칙(표 1-8)에 맞는 백업 파일 이름을 모두 쓰고, 각각 언제 올리는지 쓰라.

### 답

1. 이미지는 플래시의 이미지 가운데 하나로 부팅한다(어느 것인지는 2장의 `boot system`이 정한다). NVRAM에 startup-config가 없으므로 공장 초기값으로 켜지고 초기 설정 대화를 묻는다(C1-13, NA 1장 C1-16).
2. 첫 요청은 목적지 UDP 69라 허용된다. 서버는 새 임시 포트를 골라 응답하고, 장비는 그 포트로 데이터를 보낸다. 데이터의 목적지 포트는 임시 포트이므로 ACL에 막히고 장비는 확인을 받지 못해 시간 초과로 끝난다(C1-39). 서버로 가는 UDP 전체를 서버 주소로 한정해 허용한다.
3. 병합: `switchport access vlan 30`(덮어씀), `description PRINTER`(남음). 교체: 재시작 뒤 Fa0/5에는 `switchport access vlan 30`만 있고 설명은 없다(표 1-5).
4. 전원이 다시 들어와 켜졌고, 재시작 전에 넣은 LAN 설정이 저장되지 않았다. running과 startup이 같으므로 장비 안에는 근거가 없다. 최근 백업 파일과 running-config를 비교해 빠진 줄을 찾고, 병합한 뒤 `shutdown`이 남았으면 `no shutdown`을 넣는다. 통신을 확인하고 저장한 뒤 재시작해도 남는지 본다(실습 1-2).
5. 작업 시작 전 `HQ-D1-OPS0705-pre.cfg`, `HQ-A1-OPS0705-pre.cfg`. 변경을 확인하고 저장한 뒤 `HQ-D1-OPS0705-post.cfg`, `HQ-A1-OPS0705-post.cfg`. HQ-D1·HQ-A1은 본사 관리망 장비이므로 TFTP로 올린다.

## 참고 자료

- [1] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [2] RFC 959, File Transfer Protocol (FTP). https://www.rfc-editor.org/rfc/rfc959

1장의 끝 상태(NOC-SRV에 쌓인 장비별 백업 파일과 백업 규칙)가 2장 IOS 이미지 관리의 출발점이다. nf-02a는 2장 실습이 HQ ACL을 고친 이 상태에서 이어받는다.

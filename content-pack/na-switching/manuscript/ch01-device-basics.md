# 1장. 장비와 IOS 첫 설정

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 80cd44f). 화면 촬영 반영.

누리마켓 창업 사무실에 라우터 한 대와 스위치 한 대가 들어왔다. 상자에서 꺼낸 장비는 이름이 `Router`, `Switch`이고 암호가 없어서 콘솔 케이블을 꽂은 누구나 설정을 바꿀 수 있다. 관리 주소도 없어서 다른 자리에서는 장비에 접속할 수 없다. 전원을 껐다 켜면 그동안 넣은 설정이 남아 있는지도 정해야 한다. 새 장비에 무엇을 어떤 순서로 설정해야 안전하게 관리할 수 있고, 전원이 꺼져도 설정이 남는가?

## 학습 목표

1. 스위치와 라우터가 하는 일을 프레임 전달과 패킷 전달로 구분해 설명한다.
2. IOS의 사용자 EXEC, 특권 EXEC, 전역 설정, 인터페이스·회선 설정 모드를 프롬프트로 구별하고 모드 사이를 이동한다.
3. 호스트 이름, enable secret, 콘솔 암호, 관리 SVI와 기본 게이트웨이를 설정하고 `show running-config`로 확인한다.
4. running-config와 startup-config의 차이를 설명하고, 저장 → 재시작 → 확인 순서로 설정이 남는 것을 보인다.
5. 텔넷과 SSH의 차이를 설명하고 VTY에서 SSH만 허용하도록 설정한다.

![도식 1-1](images/ch01/diagram-01-01.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-01.mmd -->

**도식 1-1.** 1장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 장비 창의 콘솔(CLI 탭), PC 창의 데스크톱·명령 프롬프트 탭 |
| 선행 조건 | 없음. NetSim 상단의 「실습」 단추로 랩 목록을 연다 |
| 실습 랩 | `NA 1-1 — 장비 기본 설정과 SSH 원격 관리`(na-01a-device-basics), `NA 1-2 — 설정을 저장하고 재시작해도 남게 하기`(na-01b-save-reload) |
| 완료 기준 | ADMIN PC에서 R1·SW1에 SSH로 접속되고 텔넷은 거부되며 na-01a 채점 100%. HQ-A1을 재시작한 뒤에도 이름·암호·관리 주소가 남아 있고 na-01b 채점 100% |
| 남길 기록 | R1의 `show running-config`에서 암호 줄, SW1의 `show ip interface brief` Vlan1 줄, 재시작 뒤 HQ-A1 콘솔의 `User Access Verification` 프롬프트 |
| 원상복구 | 랩 다시 불러오기. 2장 랩은 na-01b의 끝 상태(이름, 관리 주소)를 시작 상태에 넣어 둔다 |

## 1.1 스위치와 라우터는 무엇을 하는가

스위치는 같은 네트워크 안의 장비 사이에서 이더넷 프레임을 전달하는 장비이다. 프레임의 목적지 MAC 주소를 보고 그 주소가 연결된 포트로만 내보낸다. TCP/IP 계층으로는 데이터 링크 계층(2계층)에서 일하므로 L2 스위치라고 부른다. 스위치가 MAC 주소와 포트를 짝지어 기억하는 방법은 2장에서 다룬다.

라우터는 서로 다른 IP 네트워크 사이에서 패킷을 전달하는 장비이다. 패킷의 목적지 IP 주소를 라우팅 테이블과 비교해 내보낼 인터페이스와 다음 라우터를 고른다. 인터넷 계층(3계층)에서 일한다. PC가 자기 네트워크 밖으로 보내는 패킷은 기본 게이트웨이로 지정한 라우터 인터페이스로 간다.

![도식 1-2](images/ch01/diagram-01-02.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-02.mmd -->

**도식 1-2.** 스위치와 라우터의 전달 범위. 스위치는 10.20.10.0/24 안에서 프레임을, 라우터는 네트워크 사이에서 패킷을 전달한다.

장비의 포트는 이름으로 부른다. 이름은 포트 종류와 번호로 이루어진다. 종류는 속도를 나타내고(FastEthernet 100 Mbit/s, GigabitEthernet 1 Gbit/s), 번호는 모듈 번호와 포트 번호를 `/`로 잇는다.

**표 1-1.** 실습 장비와 포트 이름.

| 장비 | NetSim 종류 | 포트 이름 | 줄임 |
|---|---|---|---|
| 라우터(Cisco 2911 형식) | 라우터 | `GigabitEthernet0/0`~`0/2`, `Serial0/1/0`·`0/1/1` | `G0/0`, `S0/1/0` |
| 스위치(Cisco 2960 형식) | L2 스위치 | `FastEthernet0/1`~`0/24`, `GigabitEthernet0/1`·`0/2` | `Fa0/1`, `G0/1` |
| PC | PC | `FastEthernet0` | `Fa0` |

### 실습 1-1. 장비와 콘솔 확인 (약 5분)

- 목표: 랩의 장비 구성을 확인하고 라우터 콘솔에서 장비 정보를 읽는다.
- 랩: `NA 1-1 — 장비 기본 설정과 SSH 원격 관리`
- 예제: `examples/ch01/`

1. NetSim 상단의 「실습」을 누르고 목록에서 `NA 1-1 — 장비 기본 설정과 SSH 원격 관리`를 연다. 캔버스에 라우터 `Router`, 스위치 `Switch`, PC `ADMIN`·`PC1`이 놓이고 오른쪽에 과제 창이 열린다.

![화면 1-1](images/ch01/screen-01-01.png)

**화면 1-1.** na-01a의 캔버스. 장비 아이콘 아래 이름표와 케이블 양끝의 포트 이름이 보인다.
<!-- 촬영: na-01a를 연 직후, 과제 창 닫음, 캔버스 전체. shots/ch01.json 01-01 -->

2. 케이블 끝의 포트 이름을 읽는다. R1의 `Gi0/0`이 스위치의 `Gi0/1`에, ADMIN과 PC1이 스위치의 `Fa0/1`·`Fa0/2`에 연결되어 있다. 케이블 양끝의 점이 초록이면 양쪽 포트가 켜져 있고, 빨강이면 한쪽이 꺼져 있다. 라우터 쪽 점이 빨간 것은 라우터 인터페이스가 처음에 꺼져 있기 때문이다(1.4).
3. 라우터 아이콘을 두 번 누른다. 장비 창이 열리고 CLI 탭에 `Router>` 프롬프트가 보인다. 이 창이 콘솔이다. 콘솔은 장비의 콘솔 포트에 케이블을 직접 연결해 쓰는 관리 회선으로, 장비에 IP 주소가 없어도 쓸 수 있다.
4. 장비 정보를 확인한다.

**C1-01.** Router 콘솔, 사용자 EXEC 모드
```ios
Router> show version
```
- 목적: 장비 모델, IOS 버전, 재시작 이유, 인터페이스 수를 확인한다.

```
Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4, RELEASE SOFTWARE (fc2)
...
Router uptime is 0 minutes
System returned to ROM by power-on
System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"
...
Cisco CISCO2911/K9 (revision 1.0) with 491520K/32768K bytes of memory.
Processor board ID FTX01YDP9H
3 Gigabit Ethernet interfaces
2 Low-speed serial(sync/async) network interface(s)
...
255K bytes of non-volatile configuration memory.
...
Configuration register is 0x2102
```

첫 줄은 IOS 이미지의 종류와 버전이다. `System returned to ROM by power-on`은 마지막 재시작이 전원 투입이었다는 기록이고 `reload`로 재시작하면 `reload`로 바뀐다(1.5). `System image file`은 부팅한 IOS 파일이다. `3 Gigabit Ethernet interfaces`는 표 1-1의 G0/0~G0/2이다. `non-volatile configuration memory`는 저장한 설정이 들어가는 NVRAM의 크기이다(1.5).

**C1-02.** Router 콘솔, 사용자 EXEC 모드
```ios
Router> show ip interface brief
```
- 목적: 인터페이스마다 IP 주소와 상태를 한 줄로 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  administratively down down
GigabitEthernet0/1     unassigned      YES unset  administratively down down
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
```

`IP-Address` 칸이 `unassigned`면 주소가 없다. `Status`는 물리 계층, `Protocol`은 데이터 링크 계층의 상태이다. `administratively down`은 관리자가 끈 상태라는 표시로, 라우터 인터페이스는 처음에 모두 꺼져 있다. 이 칸을 읽는 법은 1.4에서 다시 쓴다.

#### 결과가 다를 때

- 장비 창이 열리지 않는다: 도구 팔레트의 「선택」이 눌려 있는지 확인한다. 「케이블」 도구가 켜져 있으면 두 번 누르기가 케이블 연결로 처리된다.
- 프롬프트가 `Router#`이다: 앞서 `enable`을 친 상태다. `disable`로 사용자 EXEC 모드로 돌아간다.

#### 원상복구

랩을 다시 불러온다. 이 실습은 설정을 바꾸지 않았다.

## 1.2 IOS 모드와 명령 입력

IOS(Internetwork Operating System)는 Cisco 라우터와 스위치의 운영 체제이다. 명령은 모드 안에서 실행되고, 모드마다 쓸 수 있는 명령이 다르다. 현재 모드는 프롬프트의 끝 글자로 알 수 있다.

**표 1-2.** IOS 모드와 프롬프트.

| 모드 | 프롬프트 | 들어가는 명령 | 하는 일 |
|---|---|---|---|
| 사용자 EXEC | `Router>` | 콘솔 접속 직후 | 상태 일부 보기, `ping` |
| 특권 EXEC | `Router#` | `enable` | 모든 `show`, 저장, 재시작, 설정 모드 진입 |
| 전역 설정 | `Router(config)#` | `configure terminal` | 장비 전체 설정(이름, 암호, 라우팅) |
| 인터페이스 설정 | `Router(config-if)#` | `interface <이름>` | 한 인터페이스의 주소, 켜고 끄기 |
| 회선 설정 | `Router(config-line)#` | `line console 0`, `line vty 0 15` | 콘솔·원격 접속 회선의 암호와 로그인 방식 |

![도식 1-3](images/ch01/diagram-01-03.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-03.mmd -->

**도식 1-3.** 모드 이동. `exit`는 한 단계 위로, `end`는 설정 모드 어디에서든 특권 EXEC로 돌아간다.

`exit`는 한 단계 위 모드로 나간다. 인터페이스 설정에서 `exit`를 치면 전역 설정으로 간다. `end`(또는 Ctrl+Z)는 설정 모드 어디에서든 특권 EXEC로 돌아가고, 설정이 바뀌었다는 로그 `%SYS-5-CONFIG_I: Configured from console by console`을 남긴다.

`?`를 치면 그 자리에 올 수 있는 낱말과 설명이 나온다. 줄 끝에 `?`를 붙이면 다음 낱말의 후보가 나오고, 친 글자는 지워지지 않고 남는다. 틀린 명령을 넣으면 IOS가 `^` 표시로 틀린 위치를 가리킨다.

명령은 이 책에서 전체 형태로 쓴다. 줄임형(`conf t`, `sh ip int br`)은 2장에서 한 번 소개한다.

### 실습 1-2. 모드 이동과 도움말 (약 5분)

- 목표: 프롬프트를 보며 모드 사이를 이동하고, `?`와 오류 표시를 읽는다.
- 랩: na-01a(실습 1-1에 이어서). 스위치 아이콘을 두 번 눌러 Switch 콘솔을 연다.

**C1-03.** Switch 콘솔, 사용자 EXEC 모드
```ios
Switch> ?
```
- 목적: 사용자 EXEC 모드에서 쓸 수 있는 명령을 본다.

```
  enable      Turn on privileged commands / modify enable password parameters
  exit        Exit from the EXEC / current mode
  logout      Exit from the EXEC
  ping        Send echo messages
  quit        Exit from the EXEC
  show        Show running system information
  ssh         Open a secure shell client connection
  telnet      Open a telnet connection
  terminal    Set terminal line parameters
  traceroute  Trace route to destination
```

목록에 `configure`, `copy`, `reload`가 없다. 설정 변경과 저장, 재시작은 특권 EXEC 모드에서만 할 수 있다.

![화면 1-2](images/ch01/screen-01-02.png)

**화면 1-2.** 특권 EXEC 모드의 `?` 출력. 사용자 EXEC보다 `configure`, `copy`, `reload`, `write` 등이 더 있다.
<!-- 촬영: na-01a Switch 콘솔, enable 뒤 ?. shots/ch01.json 01-02 -->

**C1-04.** Switch 콘솔
```ios
Switch> enable
Switch# configure terminal
Switch(config)# interface FastEthernet0/1
Switch(config-if)# exit
Switch(config)# line console 0
Switch(config-line)# end
```
- 목적: 특권 EXEC → 전역 설정 → 인터페이스 설정 → 전역 설정 → 회선 설정 → 특권 EXEC로 이동하며 프롬프트 변화를 본다.

```
Switch#configure terminal
Enter configuration commands, one per line.  End with CNTL/Z.
Switch(config)#interface FastEthernet0/1
Switch(config-if)#exit
Switch(config)#line console 0
Switch(config-line)#end
%SYS-5-CONFIG_I: Configured from console by console
Switch#
```

`configure terminal`은 콘솔에서 입력하는 명령으로 설정한다는 뜻이고 `Enter configuration commands, one per line.`이 그 안내이다. `end` 뒤의 로그 줄이 설정 모드를 빠져나왔다는 표시이다.

**C1-05.** Switch 콘솔, 특권 EXEC 모드
```ios
Switch# show histroy
```
- 목적: 오타를 넣고 IOS의 오류 표시를 읽는다.

```
Switch#show histroy
            ^
% Invalid input detected at '^' marker.
```

`^`는 `histroy`의 첫 글자 아래에 있다. IOS가 `show` 다음 낱말을 해석하지 못했다는 표시이므로 그 낱말의 철자를 확인한다. 바르게 친 `show history`는 이 세션에서 입력한 명령 목록을 보인다. 위쪽 화살표 키로 앞서 친 명령을 다시 불러올 수 있다.

#### 결과가 다를 때

- 명령을 쳤는데 `Translating "..."...domain server`가 나온다: 사용자 EXEC·특권 EXEC에서 명령이 아닌 낱말을 치면 IOS가 그 낱말을 접속할 호스트 이름으로 보고 이름 풀이를 시도한다. 철자를 확인한다.
- `% Incomplete command.`: 명령 뒤에 와야 할 낱말이 빠졌다. 줄 끝에 `?`를 붙여 후보를 본다.

#### 원상복구

랩을 다시 불러온다. 모드만 이동했으므로 바뀐 설정이 없다.

## 1.3 이름과 암호

호스트 이름은 장비를 구별하는 이름이다. 프롬프트, 로그, 원격 접속 화면에 나오고 SSH 키 이름에도 쓰인다(1.6). `hostname R1`을 치는 순간 프롬프트가 `R1(config)#`로 바뀐다.

특권 EXEC 모드는 장비의 모든 설정을 바꿀 수 있으므로 들어갈 때 암호를 묻게 한다. 암호를 거는 명령은 두 가지이다. `enable secret`은 암호를 MD5 해시로 바꿔 저장하고, `enable password`는 평문으로 저장한다. 둘 다 설정되어 있으면 IOS는 `enable secret`만 쓴다.

콘솔 회선에도 암호를 건다. `line console 0` 아래에서 `password`로 암호를 정하고 `login`으로 접속할 때 암호를 묻게 한다. `login`이 없으면 암호를 넣어 두어도 묻지 않는다.

`service password-encryption`은 설정 파일에 평문으로 보이는 암호(콘솔·VTY의 `password`, `enable password`)를 타입 7 형식으로 바꿔 보인다. 타입 7은 공개된 방법으로 되돌릴 수 있는 난독화라서, 설정 파일을 본 사람이 원래 암호를 알아낼 수 있다. 화면 너머로 엿보는 것을 막을 뿐이다.

**표 1-3.** 암호 종류와 running-config의 저장 형식.

| 설정 | running-config에 보이는 모양 | 되돌릴 수 있는가 |
|---|---|---|
| `enable secret NuriEnable` | `enable secret 5 $1$...` (MD5 해시) | 없다 |
| `enable password ...` | 평문, 암호화를 켜면 `enable password 7 ...` | 타입 7은 되돌릴 수 있다 |
| `line console 0` → `password NuriCon` | 평문, 암호화를 켜면 `password 7 ...` | 타입 7은 되돌릴 수 있다 |
| `username admin secret Adm1nPass` | `username admin secret 5 $1$...` | 없다 |

### 실습 1-3. 호스트 이름, enable secret, 콘솔 암호 (약 10분)

- 목표: R1에 이름과 두 암호를 넣고 running-config에서 저장 형식을 확인한다.
- 랩: na-01a. Router 콘솔을 연다.

**C1-06.** Router 콘솔
```ios
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# enable secret NuriEnable
```
- 목적: 호스트 이름을 R1로 바꾸고 특권 EXEC 암호를 해시로 저장한다. `hostname`을 친 줄 다음부터 프롬프트가 `R1`로 바뀐다.

**C1-07.** R1 콘솔, 전역 설정 모드
```ios
R1(config)# line console 0
R1(config-line)# password NuriCon
R1(config-line)# login
R1(config-line)# end
```
- 목적: 콘솔 회선에 암호를 넣고 접속할 때 묻게 한다.

**C1-08.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show running-config
```
- 목적: 현재 설정에서 이름과 암호 줄을 확인한다.

```
Building configuration...

Current configuration : 571 bytes
!
version 15.4
no service timestamps log datetime msec
no service timestamps debug datetime msec
no service password-encryption
!
hostname R1
!
enable secret 5 $1$U0wU$U0AbW/NpojaOEas2.H33x/
!
...
line con 0
 password NuriCon
 login
!
```

`enable secret 5` 뒤의 값은 해시라서 원래 암호가 보이지 않는다. `line con 0` 아래의 `password NuriCon`은 평문 그대로 보인다. `no service password-encryption`이 그 이유이다.

![화면 1-3](images/ch01/screen-01-03.png)

**화면 1-3.** `service password-encryption`을 켠 뒤의 running-config 암호 줄. 콘솔 암호가 `password 7 ...`로 바뀌었다.
<!-- 촬영: na-01a R1, C1-06~C1-09 뒤 show running-config | include password|secret. shots/ch01.json 01-03 -->

**C1-09.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# service password-encryption
R1(config)# end
R1# show running-config | include password|secret
```
- 목적: 평문 암호를 타입 7로 바꾸고, 암호가 들어간 줄만 골라 본다.

```
service password-encryption
enable secret 5 $1$U0wU$U0AbW/NpojaOEas2.H33x/
 password 7 0727181E0821040B
```

`|` 뒤의 `include`는 출력에서 주어진 글자가 들어 있는 줄만 보이게 하는 필터이다. `password|secret`의 `|`는 「또는」이라는 뜻의 정규 표현식 기호로, 두 낱말 가운데 하나라도 들어간 줄을 고른다. 콘솔 암호가 `password 7 0727181E0821040B`로 바뀌었다.

**C1-10.** R1 콘솔
```ios
R1# exit
```
- 목적: 콘솔 세션을 끝내고 다시 들어가며 콘솔 암호를 묻는지 확인한다.

콘솔 세션이 끝나고 `Press RETURN to get started.`가 나온다. 엔터를 치면 콘솔 암호를 묻는다. `NuriCon`을 넣는다. 암호는 화면에 보이지 않는다.

```
R1 con0 is now available




Press RETURN to get started.


User Access Verification
Password:
R1>
```

`enable`을 치면 `Password:`가 다시 나온다. 여기에는 `NuriEnable`을 넣는다.

#### 결과가 다를 때

- 콘솔을 다시 열어도 암호를 묻지 않는다: `line con 0` 아래에 `login`이 있는지 `show running-config`로 확인한다.
- `enable` 뒤 암호를 넣어도 `Password:`가 다시 나온다: 콘솔 암호(`NuriCon`)가 아니라 enable secret(`NuriEnable`)을 넣는다. 세 번 틀리면 `% Bad secrets`가 나오고 사용자 EXEC에 머문다.

#### 원상복구

실습 1-4로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 1.4 관리 주소와 기본 게이트웨이

L2 스위치의 물리 포트는 프레임을 전달할 뿐이라서 IP 주소를 줄 수 없다. 스위치에 텔넷·SSH로 접속하거나 `ping`으로 확인하려면 스위치 자체가 IP 주소를 가져야 한다. 이 주소는 SVI(Switch Virtual Interface)에 준다. SVI는 VLAN 하나를 대표하는 스위치 안의 가상 인터페이스이다. 처음 상태의 스위치에서는 모든 포트가 VLAN 1에 속하므로 `interface vlan 1`에 관리 주소를 준다. VLAN은 4장에서 다룬다.

SVI는 처음에 `shutdown` 상태이다. 주소를 넣은 뒤 `no shutdown`으로 켜야 쓸 수 있다. 라우터 인터페이스도 같다.

스위치는 라우터가 아니므로 다른 네트워크로 가는 길을 스스로 찾지 않는다. 다른 네트워크의 관리 PC가 스위치에 접속하면 스위치의 응답 패킷이 그 PC까지 돌아가야 하는데, 이때 패킷을 넘길 라우터를 `ip default-gateway`로 정한다. PC의 기본 게이트웨이와 같은 역할이다.

**표 1-4.** `show ip interface brief`의 Status·Protocol 조합.

| Status | Protocol | 뜻 | 확인할 것 |
|---|---|---|---|
| `up` | `up` | 정상 | 없음 |
| `administratively down` | `down` | `shutdown` 상태 | `no shutdown` |
| `down` | `down` | 물리 연결 없음(케이블, 상대 포트 꺼짐) | 케이블과 상대 장비 |
| `up` | `down` | 물리는 연결, 데이터 링크 문제 | 캡슐화, 상대 설정(6장 이후) |

### 실습 1-4. 스위치 관리 주소 (약 5분)

- 목표: SW1의 Vlan1에 관리 주소를 넣고 켠 뒤, 기본 게이트웨이를 정하고 PC에서 `ping`으로 확인한다.
- 랩: na-01a. Switch 콘솔을 연다.

**C1-11.** Switch 콘솔
```ios
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface vlan 1
SW1(config-if)# ip address 10.20.10.2 255.255.255.0
SW1(config-if)# end
SW1# show ip interface brief
```
- 목적: Vlan1에 주소를 넣고, 켜기 전의 상태를 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
FastEthernet0/1        unassigned      YES unset  up                    up
FastEthernet0/2        unassigned      YES unset  up                    up
FastEthernet0/3        unassigned      YES unset  down                  down
...
GigabitEthernet0/1     unassigned      YES unset  down                  down
GigabitEthernet0/2     unassigned      YES unset  down                  down
Vlan1                  10.20.10.2      YES manual administratively down down
```

PC가 연결된 `Fa0/1`·`Fa0/2`는 `up up`이고, 연결이 없는 `Fa0/3`은 `down down`이다. `G0/1`도 `down down`이다. 케이블은 있지만 건너편 R1의 G0/0이 아직 꺼져 있기 때문이다. Vlan1은 주소가 들어갔지만(`Method manual`) `administratively down`이다.

**C1-12.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface vlan 1
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 10.20.10.1
SW1(config)# end
SW1# show ip interface brief
```
- 목적: Vlan1을 켜고 기본 게이트웨이를 R1의 주소로 정한다.

```
Vlan1                  10.20.10.2      YES manual up                    up
```

![화면 1-4](images/ch01/screen-01-04.png)

**화면 1-4.** Vlan1을 켠 뒤의 `show ip interface brief`. 마지막 줄의 Status·Protocol이 `up up`이다.
<!-- 촬영: na-01a SW1, C1-11·C1-12 뒤 show ip interface brief. shots/ch01.json 01-04 -->

`show interfaces vlan 1`은 한 인터페이스의 자세한 상태를 보인다. 첫 줄이 `Vlan1 is up, line protocol is up`이면 표 1-4의 `up up`과 같고, `Internet address is 10.20.10.2/24`가 넣은 주소이다.

다음은 ADMIN PC에 주소를 준다. ADMIN 아이콘을 두 번 누르고 「데스크톱」 탭에서 다음 값을 넣는다.

**표 1-5.** ADMIN PC의 주소.

| 칸 | 값 |
|---|---|
| IPv4 주소 | `10.20.10.100` |
| 서브넷 마스크 | `255.255.255.0` |
| 기본 게이트웨이 | `10.20.10.1` |

**C1-13.** ADMIN 명령 프롬프트
```cmd
C:\> ping 10.20.10.2
```
- 목적: ADMIN PC에서 SW1 관리 주소로 ICMP 에코를 보낸다.

```
Pinging 10.20.10.2 with 32 bytes of data:

Reply from 10.20.10.2: bytes=32 time<1ms TTL=255
Reply from 10.20.10.2: bytes=32 time<1ms TTL=255
Reply from 10.20.10.2: bytes=32 time<1ms TTL=255
Reply from 10.20.10.2: bytes=32 time<1ms TTL=255

Ping statistics for 10.20.10.2:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

`Reply from 10.20.10.2`가 네 번 오고 `Lost = 0`이면 SW1의 관리 주소가 동작한다. `TTL=255`는 응답이 라우터를 거치지 않고 같은 네트워크에서 왔다는 표시이다(IOS 장비는 TTL 255로 응답을 보낸다).

#### 결과가 다를 때

- `Request timed out.`: SW1의 Vlan1이 `up up`인지, ADMIN의 주소가 같은 네트워크(10.20.10.0/24)인지 확인한다.
- Vlan1이 `up down`이다: VLAN 1에 속한 포트 가운데 `up`인 포트가 하나도 없다. 케이블 연결을 확인한다.

#### 원상복구

실습 1-6으로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 1.5 설정 저장과 재시작

장비의 설정은 두 곳에 있다. running-config는 장비가 지금 쓰고 있는 설정으로 RAM에 있다. 설정 모드에서 친 명령은 바로 running-config에 들어간다. startup-config는 NVRAM(Non-Volatile RAM)에 저장된 설정이다. NVRAM은 전원이 꺼져도 내용이 남는 메모리이다. 장비는 켜질 때 startup-config를 읽어 running-config를 만든다.

![도식 1-4](images/ch01/diagram-01-04.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-04.mmd -->

**도식 1-4.** RAM의 running-config와 NVRAM의 startup-config. `copy running-config startup-config`가 저장, 부팅이 적재이다.

`copy running-config startup-config`(또는 `write memory`)는 running-config를 startup-config로 복사한다. 저장하지 않고 재시작하면 마지막으로 저장한 startup-config로 돌아간다. startup-config가 없으면 장비는 공장 초기값으로 켜지고 초기 설정 대화(setup)를 할지 묻는다.

`reload`는 장비를 재시작한다. running-config가 startup-config와 다르면 IOS는 먼저 `System configuration has been modified. Save? [yes/no]:`로 저장할지 묻는다.

**표 1-6.** 설정을 다루는 명령.

| 명령(특권 EXEC) | 하는 일 |
|---|---|
| `show running-config` | RAM의 현재 설정을 보인다 |
| `show startup-config` | NVRAM에 저장된 설정을 보인다. 없으면 `startup-config is not present` |
| `copy running-config startup-config` | 현재 설정을 NVRAM에 저장한다 |
| `reload` | 재시작한다. 저장하지 않은 변경이 있으면 저장할지 묻는다 |

### 실습 1-5. 설정을 저장하고 재시작해도 남게 하기 (약 20분)

- 목표: 설정을 저장하지 않고 재시작했을 때와 저장하고 재시작했을 때를 비교한다.
- 랩: `NA 1-2 — 설정을 저장하고 재시작해도 남게 하기`. 스위치 1대(장비 id `HQ-A1`, 아직 호스트 이름은 `Switch`)와 PC1~PC3.
- 예제: `examples/ch01/`

과제 창의 값을 쓴다. enable secret은 `Nuri#En1`, 콘솔 암호는 `Con#Pass1`, 관리 주소는 Vlan1 `10.20.10.2/24`이다.

**C1-14.** HQ-A1 콘솔
```ios
Switch> enable
Switch# show startup-config
```
- 목적: 저장된 설정이 없는 것을 확인한다.

```
startup-config is not present
```

**C1-15.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
Switch# configure terminal
Switch(config)# hostname HQ-A1
HQ-A1(config)# enable secret Nuri#En1
HQ-A1(config)# line console 0
HQ-A1(config-line)# password Con#Pass1
HQ-A1(config-line)# login
HQ-A1(config-line)# exit
HQ-A1(config)# interface vlan 1
HQ-A1(config-if)# ip address 10.20.10.2 255.255.255.0
HQ-A1(config-if)# no shutdown
HQ-A1(config-if)# end
```
- 목적: 1.3·1.4와 같은 설정을 HQ-A1에 넣는다.

먼저 저장하지 않고 재시작해 결과를 본다.

**C1-16.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# reload
```
- 목적: 저장하지 않은 상태로 재시작한다. `Proceed with reload? [confirm]`에 엔터를 친다.

```
Proceed with reload? [confirm]
...
Last reset from reload
...
64K bytes of flash-simulated non-volatile configuration memory.

         --- System Configuration Dialog ---
Would you like to enter the initial configuration dialog? [yes/no]: no


Press RETURN to get started!
Switch>
```

startup-config가 없어서 초기 설정 대화를 묻는다. `no`를 치고 엔터를 두 번 누르면 프롬프트가 `Switch>`로 돌아와 있다. 호스트 이름, 암호, 관리 주소가 모두 사라졌다. 실습에서 저장하지 않은 startup-config가 비어 있었기 때문이다.

![화면 1-5](images/ch01/screen-01-05.png)

**화면 1-5.** 저장하지 않고 재시작한 뒤의 콘솔. 부팅 메시지와 초기 설정 대화 뒤에 프롬프트가 `Switch>`이다.
<!-- 촬영: na-01b HQ-A1, C1-14·C1-15 뒤 reload, no, 엔터. shots/ch01.json 01-05 -->

C1-14·C1-15를 다시 실행한 뒤 이번에는 저장한다.

**C1-17.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy running-config startup-config
HQ-A1# show startup-config
```
- 목적: 현재 설정을 NVRAM에 저장하고 저장된 내용을 확인한다. `Destination filename [startup-config]?`에는 엔터를 친다(대괄호 안이 기본값이다).

```
Destination filename [startup-config]?
Building configuration...
[OK]
HQ-A1#show startup-config
Using 1125 bytes
!
...
hostname HQ-A1
!
enable secret 5 $1$aVRe$JxNGoyPPMORBlKS5n9E/hK
...
interface Vlan1
 ip address 10.20.10.2 255.255.255.0
!
line con 0
 password Con#Pass1
 login
!
```

`Using 1125 bytes`는 NVRAM에 저장된 설정의 크기이다. 이름, enable secret, Vlan1 주소, 콘솔 암호가 모두 들어 있다.

저장한 뒤에 바꾼 설정은 어떻게 되는지 확인하기 위해 시험 삼아 설정 하나를 바꾸고 저장하지 않은 채 재시작한다.

**C1-18.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface FastEthernet0/24
HQ-A1(config-if)# description TEMP-TEST
HQ-A1(config-if)# end
HQ-A1# reload
```
- 목적: 저장하지 않은 변경 하나를 두고 재시작한다. `Save? [yes/no]:`에 `no`, `[confirm]`에 엔터를 친다.

```
System configuration has been modified. Save? [yes/no]: no
Proceed with reload? [confirm]
...
Press RETURN to get started!
```

`description`은 인터페이스에 붙이는 설명 글이다. running-config가 startup-config와 달라졌으므로 IOS가 저장할지 묻는다.

**C1-19.** HQ-A1 콘솔
```ios

Password:
HQ-A1> enable
Password:
HQ-A1# show running-config | include TEMP
HQ-A1#
```
- 목적: 엔터를 쳐서 콘솔에 들어가고(콘솔 암호 `Con#Pass1`, enable 암호 `Nuri#En1`), TEMP-TEST가 남아 있는지 찾는다.

엔터를 치면 `User Access Verification`과 함께 콘솔 암호를 묻는다. 프롬프트가 `HQ-A1>`이므로 저장한 이름이 남았다. `show running-config | include TEMP`는 아무 줄도 보이지 않는다. 저장한 설정은 남고 저장하지 않은 TEMP-TEST는 사라졌다.

**C1-20.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.10.2
```
- 목적: 재시작 뒤에도 관리 주소가 동작하는지 확인한다. 응답 4개, `Lost = 0`이 나온다.

상단의 「채점」을 눌러 결과를 확인한다. 11개 항목이 모두 통과하면 `채점 결과 15 / 15점 (100%)`이 나온다. 채점은 채점용 복사본 스위치를 한 번 더 재시작해 이름, 콘솔 로그인, ping이 남는지까지 확인한다.

![화면 1-6](images/ch01/screen-01-06.png)

**화면 1-6.** na-01b 채점 결과. 재시작 뒤에도 설정이 남는 항목까지 11개가 통과했다.
<!-- 촬영: na-01b 정답 적용 뒤 채점. shots/ch01.json 01-06 -->

#### 결과가 다를 때

- 재시작 뒤 이름이 `Switch`로 돌아갔다: `copy running-config startup-config` 뒤 `[OK]`가 나왔는지, `show startup-config`에 `hostname HQ-A1`이 있는지 확인한다.
- 재시작 뒤 암호를 묻지 않는다: 저장한 startup-config의 `line con 0` 아래에 `login`이 있는지 확인한다.
- 채점의 「스위치를 재시작함」이 실패한다: `show version`의 `System returned to ROM by`가 `reload`인지 본다. 실습에서 `reload`를 한 번도 하지 않았으면 `power-on`이다.

#### 원상복구

랩을 다시 불러오면 처음 상태(이름 `Switch`, startup-config 없음)로 돌아간다. NetSim에서는 랩을 다시 불러오는 것이 장비를 새것으로 바꾸는 원상복구이다.

## 1.6 원격 접속: 텔넷과 SSH

VTY(Virtual Terminal) 회선은 네트워크를 통한 원격 접속을 받는 가상 회선이다. 2911 라우터와 2960 스위치는 VTY 0~15의 16개 회선을 가진다. 원격 접속은 콘솔과 달리 장비에 IP 주소가 있고 그 주소까지 길이 있어야 쓸 수 있다.

![도식 1-5](images/ch01/diagram-01-05.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-05.mmd -->

**도식 1-5.** 콘솔 접속과 VTY 접속의 경로. 콘솔은 케이블 직결, VTY는 IP 네트워크를 지난다.

텔넷(Telnet, TCP 23)은 입력과 출력을 평문으로 주고받는다. 로그인 암호도 평문으로 지나가므로 같은 네트워크에서 패킷을 볼 수 있는 사람이 암호를 읽을 수 있다. SSH(Secure Shell, TCP 22)는 세션 전체를 암호화한다. 장비에서 SSH를 쓰려면 다음 네 가지가 필요하다.

**표 1-7.** SSH에 필요한 설정.

| 순서 | 설정 | 이유 |
|---|---|---|
| 1 | 기본값이 아닌 호스트 이름 | RSA 키 이름이 `<호스트 이름>.<도메인 이름>`이다 |
| 2 | `ip domain-name nurimarket.example` | 키 이름의 도메인 부분 |
| 3 | `crypto key generate rsa modulus 1024` | 암호화에 쓰는 RSA 키 쌍 생성 |
| 4 | `username admin secret ...`과 VTY의 `login local` | SSH는 사용자 이름과 암호로 로그인한다 |

VTY의 `transport input ssh`는 원격 접속 가운데 SSH만 받게 한다. 이 줄이 있으면 텔넷 접속은 거부된다. `ip ssh version 2`는 SSH 버전 2만 쓰게 한다. 버전 1은 알려진 약점이 있다.

**표 1-8.** 텔넷과 SSH.

| 항목 | 텔넷 | SSH |
|---|---|---|
| 포트 | TCP 23 | TCP 22 |
| 전송 | 평문 | 암호화 |
| 장비 준비 | VTY 암호와 `login` | 호스트 이름, 도메인 이름, RSA 키, 로컬 사용자 |
| PC 명령 | `telnet 10.20.10.1` | `ssh -l admin 10.20.10.1` |

### 실습 1-6. SSH만 허용하기 (약 10분)

- 목표: R1에 SSH 설정을 넣고, ADMIN PC에서 SSH는 되고 텔넷은 거부되는 것을 확인한다.
- 랩: na-01a(실습 1-3·1-4에 이어서). R1 콘솔을 연다.

**C1-21.** Router 콘솔, 전역 설정 모드(호스트 이름을 바꾸기 전)
```ios
Router(config)# crypto key generate rsa modulus 1024
```
- 목적: 호스트 이름이 기본값일 때 키 생성이 거부되는 것을 본다.

```
% Please define a hostname other than Router.
```

실습 1-3을 마친 R1에서는 이 메시지 대신 `% Please define a domain-name first.`가 나온다. 표 1-7의 순서대로 하나씩 채운다.

**C1-22.** R1 콘솔, 전역 설정 모드
```ios
R1(config)# ip domain-name nurimarket.example
R1(config)# crypto key generate rsa modulus 1024
R1(config)# username admin secret Adm1nPass
R1(config)# ip ssh version 2
```
- 목적: 도메인 이름을 정하고 RSA 키를 만든 뒤, SSH 로그인에 쓸 로컬 사용자를 만들고 버전 2만 쓰게 한다.

```
The name for the keys will be: R1.nurimarket.example

% Generating 1024 bit RSA keys, keys will be non-exportable...[OK]
*Mar 1 0:0:0.0: %SSH-5-ENABLED: SSH 1.99 has been enabled
```

키 이름이 `R1.nurimarket.example`이다. 키가 생기면 SSH가 켜지고 로그가 남는다. `SSH 1.99`는 버전 1과 2를 모두 받는다는 표시이고, 다음 줄의 `ip ssh version 2`로 버전 2만 남긴다.

**C1-23.** R1 콘솔, 전역 설정 모드
```ios
R1(config)# line vty 0 15
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exit
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ip address 10.20.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip ssh
```
- 목적: VTY 16개 회선이 로컬 사용자로 로그인하고 SSH만 받게 한 뒤, G0/0에 주소를 넣고 켠다.

```
SSH Enabled - version 2.0
Authentication timeout: 120 secs; Authentication retries: 3
```

`version 2.0`이면 버전 2만 받는다. 실습 1-4에서 넣은 SW1의 기본 게이트웨이 `10.20.10.1`이 이제 R1의 G0/0 주소로 살아난다.

**C1-24.** ADMIN 명령 프롬프트
```cmd
C:\> telnet 10.20.10.1
C:\> ssh -l admin 10.20.10.1
```
- 목적: 텔넷이 거부되고 SSH가 되는지 확인한다. SSH 암호는 `Adm1nPass`이다.

```
C:\>telnet 10.20.10.1
Trying 10.20.10.1 ...
% Connection refused by remote host
C:\>ssh -l admin 10.20.10.1
Password:
R1>
```

텔넷은 `transport input ssh` 때문에 거부된다. `ssh`의 `-l admin`은 로그인할 사용자 이름이다. 암호를 넣으면 R1의 사용자 EXEC 프롬프트가 나온다. 이 프롬프트는 ADMIN PC의 명령 프롬프트 안에서 R1에 원격으로 접속한 세션이다.

![화면 1-7](images/ch01/screen-01-07.png)

**화면 1-7.** ADMIN PC에서 R1에 SSH로 접속한 화면. 텔넷은 거부되고 SSH 로그인 뒤 `R1>`이 보인다. 과제를 모두 마친 상태에서 찍어 뒤에 넣을 배너 `Authorized access only`도 보인다.
<!-- 촬영: na-01a 정답 적용 뒤 ADMIN 명령 프롬프트에서 C1-24, 암호 입력. shots/ch01.json 01-07 -->

**C1-25.** ADMIN 명령 프롬프트 안의 R1 세션
```ios
R1> show users
R1> exit
```
- 목적: R1에 누가 어느 회선으로 접속해 있는지 보고 세션을 끝낸다.

```
    Line       User       Host(s)              Idle       Location
   0 con 0                idle                 00:00:00
*  2 vty 0     admin      idle                 00:00:00 10.20.10.100
```

`*`가 붙은 줄이 이 명령을 친 세션이다. `vty 0` 회선에 사용자 `admin`이 `10.20.10.100`(ADMIN PC)에서 접속해 있다. `exit`를 치면 `[Connection to 10.20.10.1 closed by foreign host]`가 나오고 PC 명령 프롬프트로 돌아온다.

과제의 나머지(SW1의 SSH, 두 장비의 배너 `banner motd #Authorized access only#`)를 같은 방법으로 넣고 「채점」을 누른다. 12개 항목이 통과하면 `22 / 22점 (100%)`이다. 배너는 접속할 때 로그인 전에 보이는 안내 글이다.

#### 결과가 다를 때

- `% Connection refused by remote host`가 SSH에서도 나온다: R1의 `show ip ssh`가 `SSH Disabled`이면 RSA 키가 없다. C1-22를 다시 실행한다.
- SSH 암호를 넣어도 다시 묻는다: VTY가 `login local`인지, `username admin`이 있는지 `show running-config | include username|login`으로 확인한다.
- 접속 자체가 되지 않는다: ADMIN에서 `ping 10.20.10.1`이 되는지 먼저 본다. 안 되면 R1의 G0/0이 `up up`인지 확인한다.

#### 원상복구

랩을 다시 불러온다.

## 1.7 실제 장비와의 차이

- `enable secret`은 `5 $1$...` 형태로 보이지만 실제 Cisco 알고리즘과 값이 다르다. 타입 7도 실제 장비의 값과 호환되지 않는다. 최근 IOS는 enable secret을 타입 9(scrypt)로 저장하는 경우가 많다.
- RSA 키는 즉시 만들어진다. 실제 장비는 키 길이에 따라 몇 초가 걸린다. 두 경우 모두 키는 설정 파일 밖에 저장된다.
- 재시작은 즉시 끝난다. 실제 장비는 부팅에 1~3분이 걸린다.
- `show running-config` 첫 줄의 `version`은 실제 장비에서는 부팅한 IOS 버전(예: 2911의 15.1)이다.
- NetSim은 `?`를 누르는 순간 도움말을 보인다. 실제 장비와 같다. 다만 NetSim의 도움말 목록은 실제 장비보다 명령 수가 적다.

## 1.8 정리

- 스위치는 같은 네트워크 안에서 MAC 주소로 프레임을, 라우터는 네트워크 사이에서 IP 주소로 패킷을 전달한다. 포트 이름은 종류와 번호로 읽는다(표 1-1).
- 프롬프트 끝 글자로 모드를 구별했다. `enable`, `configure terminal`, `interface`, `line`으로 들어가고 `exit`·`end`로 나왔다(표 1-2).
- R1·SW1에 호스트 이름, enable secret, 콘솔 암호와 `login`을 넣고, `service password-encryption` 전후의 저장 형식을 running-config에서 비교했다(표 1-3).
- SW1의 Vlan1에 관리 주소를 넣고 켠 뒤 기본 게이트웨이를 정해 ADMIN PC에서 `ping`으로 확인했다.
- 저장하지 않고 재시작하면 설정이 사라지고, `copy running-config startup-config`로 저장하면 재시작 뒤에도 남는 것을 HQ-A1에서 보였다. 저장 뒤의 변경 TEMP-TEST는 사라졌다.
- R1에 도메인 이름, RSA 키, 로컬 사용자, VTY `login local`·`transport input ssh`를 넣어 SSH만 받게 했다. 남긴 기록: R1 암호 줄, SW1 Vlan1 줄, 재시작 뒤의 `User Access Verification`.

## 1.9 확인 문제

1. 프롬프트가 `SW1(config-line)#`이다. 특권 EXEC로 한 번에 돌아가는 명령은 무엇이고, `exit`를 쓰면 어디로 가는가?
2. `show running-config`에 `enable password NuriEnable`과 `enable secret 5 $1$...`이 함께 있다. `enable`을 친 뒤 어느 암호를 넣어야 하는가?
3. `service password-encryption`을 켠 뒤에도 콘솔 암호를 안전하다고 볼 수 없는 이유는 무엇인가?
4. `show ip interface brief`에서 Vlan1이 `administratively down down`이다. 원인과 고치는 명령은 무엇인가?
5. 설정 후 `reload`했더니 프롬프트가 `Switch>`로 돌아갔다. 빠뜨린 단계는 무엇이고, 그것을 확인하는 명령은 무엇인가?
6. ADMIN PC에서 텔넷은 되고 SSH는 거부된다. 확인할 설정 세 가지는 무엇인가?

### 답

1. `end`(또는 Ctrl+Z). `exit`는 한 단계 위인 전역 설정 모드(`SW1(config)#`)로 간다.
2. enable secret의 암호. 둘 다 있으면 IOS는 `enable secret`만 쓴다.
3. 타입 7은 공개된 방법으로 원래 암호를 되돌릴 수 있는 난독화이기 때문이다.
4. Vlan1이 `shutdown` 상태이다. `interface vlan 1` 아래에서 `no shutdown`.
5. `copy running-config startup-config`. `show startup-config`가 `startup-config is not present`이거나 넣은 설정이 없으면 저장하지 않았다.
6. `show ip ssh`(RSA 키가 있어 SSH가 켜졌는지), VTY의 `transport input`(텔넷을 받는다면 `ssh`만으로 바꾼다), `username`과 VTY의 `login local`.

## 참고 자료

- [1] RFC 854, Telnet Protocol Specification. https://www.rfc-editor.org/rfc/rfc854
- [2] RFC 4251, The Secure Shell (SSH) Protocol Architecture. https://www.rfc-editor.org/rfc/rfc4251
- [3] RFC 4253, The Secure Shell (SSH) Transport Layer Protocol. https://www.rfc-editor.org/rfc/rfc4253

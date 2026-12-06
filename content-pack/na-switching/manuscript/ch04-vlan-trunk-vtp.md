# 4장. VLAN, 트렁크, VTP

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 4994fae). 화면 촬영 반영.

누리마켓 본사가 2개 층으로 늘었다. 층마다 스위치를 한 대씩 두고 케이블로 이었더니 영업·개발·경영지원 PC와 손님 노트북이 모두 한 네트워크에 들어갔다. 손님 노트북이 보낸 ARP 브로드캐스트가 경영지원 PC까지 닿는다. 부서마다 다른 접근 규칙을 걸 경계도 없다. 같은 부서 PC는 1층과 2층에 나뉘어 있어서 스위치 한 대 안에서만 나누어서는 해결되지 않는다. 스위치 여러 대에 걸친 부서별 PC를 서로 다른 브로드캐스트 도메인으로 나누되 같은 부서끼리는 층이 달라도 통신하게 하려면 어떻게 설정하는가?

## 학습 목표

1. VLAN을 만들고 이름을 붙이고 액세스 포트를 배정한 뒤 `show vlan brief`로 확인한다.
2. 802.1Q 태그가 트렁크에서 붙고 액세스 포트에서 떨어지는 것을 시뮬레이션 모드에서 보이고, native VLAN 프레임이 태그 없이 가는 것을 설명한다.
3. DTP 모드 조합(access, trunk, dynamic auto, dynamic desirable, nonegotiate)마다 링크가 트렁크가 되는지 예측하고 `show interfaces switchport`로 확인한다.
4. 트렁크의 native VLAN과 허용 VLAN을 설정하고, 양 끝 불일치의 증상을 찾아 고친다.
5. VTP server·client·transparent 모드의 동작과 설정 리비전 번호의 위험을 설명하고, 새 스위치를 안전하게 도메인에 넣는다.

![도식 4-1](images/ch04/diagram-04-01.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-01.mmd -->

**도식 4-1.** 4장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 스위치 창의 콘솔, PC 창의 명령 프롬프트 탭, 상단의 「시뮬레이션」 |
| 선행 조건 | 1~3장. 2장의 브로드캐스트 도메인과 ARP, 1장의 관리 SVI |
| 실습 랩 | `NA 4-1 — VLAN과 802.1Q 트렁크`(na-04a-vlan-trunk), `NA 4-2 — DTP 협상과 native VLAN 불일치 고치기`(na-04b-dtp-native), `NA 4-3 — VTP 도메인 구성과 새 스위치 안전하게 추가하기`(na-04c-vtp) |
| 완료 기준 | 같은 VLAN끼리는 층이 달라도 ping이 되고 다른 VLAN끼리는 되지 않는다. 세 랩 채점 100%(25/25, 18/18, 26/26점) |
| 남길 기록 | DS1의 `show interfaces trunk`(native 999, 허용 VLAN 20,30,50,99), HQ-A1의 `%CDP-4-NATIVE_VLAN_MISMATCH` 로그 줄, SW-NEW를 넣기 전후의 `Configuration Revision` 값 |
| 원상복구 | 랩 다시 불러오기. 5장은 분배 스위치를 넣은 새 토폴로지로 시작한다 |

## 4.1 한 스위치를 여러 브로드캐스트 도메인으로

2장에서 브로드캐스트 도메인을 브로드캐스트 프레임 하나가 닿는 장비의 범위로 정의했다. 스위치는 목적지 MAC 주소가 `ffff.ffff.ffff`인 프레임을 받은 포트를 뺀 모든 포트로 내보낸다. 스위치를 케이블로 이어 나가면 브로드캐스트 도메인도 함께 넓어져서, 손님 노트북의 ARP 요청이 본사의 모든 PC에 닿는다.

VLAN(Virtual LAN)은 스위치의 포트를 번호로 묶어 브로드캐스트 도메인을 나누는 방법이다(IEEE 802.1Q). 스위치는 프레임을 받은 포트의 VLAN 안에서만 플러딩하고 MAC 주소 표도 VLAN마다 따로 관리한다. VLAN이 다른 두 포트 사이로는 프레임이 지나가지 않는다. 다른 VLAN으로 가려면 3계층 장비가 패킷을 라우팅해야 한다(5장).

VLAN 번호(VLAN ID)는 1~4094를 쓴다. 1~1005는 일반 범위이고 1006~4094는 확장 범위이다. VLAN 1은 기본 VLAN으로, 처음 상태의 스위치에서는 모든 포트가 VLAN 1에 있고 VLAN 1은 지울 수 없다. 1002~1005는 FDDI와 토큰 링용으로 예약된 VLAN이라 지울 수 없고 쓰지도 않는다. 일반 범위 VLAN의 번호와 이름은 플래시의 `vlan.dat` 파일에 저장된다. 이 파일은 running-config와 별도로 저장되므로 `copy running-config startup-config`를 하지 않아도 VLAN 목록은 남는다.

스위치 포트는 VLAN을 몇 개 나르는지에 따라 두 가지로 나뉜다.

**표 4-1.** 액세스 포트와 트렁크 포트.

| 구분 | 나르는 VLAN | 프레임 | 연결 대상 | 설정 |
|---|---|---|---|---|
| 액세스 포트 | 하나 | 태그 없음 | PC, 프린터, AP 등 단말 | `switchport mode access`, `switchport access vlan <번호>` |
| 트렁크 포트 | 여러 개 | VLAN 태그를 붙임(native VLAN만 태그 없음) | 스위치, 라우터, 서버의 가상화 포트 | `switchport mode trunk`(4.2) |

VLAN은 전역 설정 모드에서 `vlan <번호>`로 만든다. 프롬프트가 `(config-vlan)#`으로 바뀌고 이 모드에서 `name <이름>`으로 이름을 붙인다. 이름을 붙이지 않으면 `VLAN0020` 형식의 번호 이름이 들어간다.

### 실습 4-1. VLAN을 만들고 액세스 포트 배정하기 (약 20분)

- 목표: 평면망에서 ARP 브로드캐스트가 모든 PC에 닿는 것을 본 뒤 AS1·AS2·DS1에 VLAN을 만들어 PC 포트를 나눈다.
- 랩: `NA 4-1 — VLAN과 802.1Q 트렁크`
- 예제: `examples/ch04/`

랩을 열면 분배 스위치 DS1 아래에 층 스위치 AS1(1층)과 AS2(2층)가 있다. AS1 Gi0/1은 DS1 Gi0/1에, AS2 Gi0/1은 DS1 Gi0/2에 연결되어 있다. PC 주소는 들어가 있다. 과제 창의 VLAN 계획은 다음과 같다.

**표 4-2.** na-04a의 VLAN과 PC.

| VLAN | 이름 | 서브넷 | PC(스위치 포트, 주소) |
|---|---|---|---|
| 20 | DEV | 10.20.20.0/24 | PC-W1(AS1 Fa0/5, .21), PC-E1(AS2 Fa0/5, .31) |
| 30 | OFFICE | 10.20.30.0/24 | PC-W2(AS1 Fa0/12, .21), PC-E2(AS2 Fa0/12, .31) |
| 50 | VOICE | 내선 전화용 | AS1 Fa0/18(전화기는 나중에 연결) |
| 99 | MGMT | 10.20.99.0/24 | 세 스위치의 관리 SVI |
| 999 | NATIVE | 없음 | 트렁크 native 전용, 어떤 포트에도 배정하지 않음 |

1. 처음 상태의 VLAN을 확인한다. AS1 아이콘을 두 번 눌러 콘솔을 연다.

**C4-01.** AS1 콘솔
```ios
AS1> enable
AS1# show vlan brief
```
- 목적: VLAN 목록과 VLAN마다 속한 포트를 본다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6, Fa0/7, Fa0/8,
...
                                                Fa0/21, Fa0/22, Fa0/23, Fa0/24,
                                                Gi0/1, Gi0/2
1002 fddi-default                     active    
1003 token-ring-default               active    
1004 fddinet-default                  active    
1005 trnet-default                    active    
```

`VLAN`은 번호, `Name`은 이름, `Status`는 상태(`active`면 사용 중), `Ports`는 그 VLAN에 속한 액세스 포트이다. 모든 포트가 VLAN 1에 있다. AS2와 DS1도 같다. 스위치 셋이 하나의 브로드캐스트 도메인이다.

2. 상단의 「시뮬레이션」을 누른다. 오른쪽에 이벤트 패널이 열린다. PC-W1 아이콘을 두 번 누르고 「명령 프롬프트」 탭을 연다.

**C4-02.** PC-W1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping 10.20.20.31
```
- 목적: 평면망에서 PC-W1의 ARP 요청이 어디까지 퍼지는지 기록한다.

```
Reply from 10.20.20.31: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

PC-W1과 PC-E1은 같은 서브넷이고 모든 포트가 VLAN 1이므로 ping이 된다. 이벤트 목록에서 2번 줄(PC-W1 → AS1)을 누른다.

![화면 4-1](images/ch04/screen-04-01.png)

**화면 4-1.** 평면망에서 AS1이 받은 ARP 요청. 장비 안 결정에 「브로드캐스트 → VLAN 1의 다른 포트로 플러딩 (Fa0/12, Gi0/1)」이 보인다. 3번 줄에서 PC-W2가 같은 요청을 받아 버린다.
<!-- 촬영: na-04a 처음 상태, 시뮬레이션 켬, PC-W1 ping 10.20.20.31, 이벤트 2번 선택. shots/ch04.json 04-01 -->

목적지 MAC이 `ffff.ffff.ffff`인 ARP 요청을 AS1이 Fa0/12(PC-W2)와 Gi0/1(DS1 방향)로 플러딩한다. PC-W2는 서브넷이 10.20.30.0/24로 다르지만 같은 VLAN에 있어서 이 요청을 받는다. 3번 줄의 결과가 「버림」인 것은 PC-W2가 요청을 받은 뒤 대상 IP가 자기 주소가 아니어서 버렸다는 뜻이다. DS1을 지나 AS2에서도 PC-E2까지 같은 요청이 간다. 「시뮬레이션」을 다시 눌러 실시간 모드로 돌아간다.

3. AS1에 VLAN 다섯 개를 만든다.

**C4-03.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# vlan 20
AS1(config-vlan)# name DEV
AS1(config-vlan)# vlan 30
AS1(config-vlan)# name OFFICE
AS1(config-vlan)# vlan 50
AS1(config-vlan)# name VOICE
AS1(config-vlan)# vlan 99
AS1(config-vlan)# name MGMT
AS1(config-vlan)# vlan 999
AS1(config-vlan)# name NATIVE
AS1(config-vlan)# end
```
- 목적: VLAN 20·30·50·99·999를 만들고 이름을 붙인다. `vlan 20`을 치면 프롬프트가 `AS1(config-vlan)#`으로 바뀐다. VLAN 설정 모드에서 다른 `vlan` 명령을 치면 그 VLAN으로 옮겨 간다.

```
AS1(config)#vlan 20
AS1(config-vlan)#name DEV
AS1(config-vlan)#vlan 30
...
AS1(config-vlan)#end
%SYS-5-CONFIG_I: Configured from console by console
```

이 시점의 `show vlan brief`에는 다섯 VLAN이 `active`로 나오지만 `Ports` 칸이 비어 있다. VLAN을 만드는 것과 포트를 VLAN에 넣는 것은 별개의 작업이다.

4. PC 포트를 액세스 포트로 바꾸고 VLAN을 배정한다.

**C4-04.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# interface FastEthernet0/5
AS1(config-if)# switchport mode access
AS1(config-if)# switchport access vlan 20
AS1(config-if)# interface FastEthernet0/12
AS1(config-if)# switchport mode access
AS1(config-if)# switchport access vlan 30
AS1(config-if)# end
```
- 목적: Fa0/5(PC-W1)를 VLAN 20, Fa0/12(PC-W2)를 VLAN 30의 액세스 포트로 만든다.

`switchport mode access`는 포트를 액세스 포트로 고정한다. 이 줄이 없으면 포트는 기본값 `dynamic auto`로 남아 상대 장비의 요청에 따라 트렁크가 될 수 있다(4.3). `switchport access vlan 20`은 이 포트가 속할 VLAN이다.

5. 회의실 포트 Fa0/18을 설정한다. 이 포트에는 나중에 IP 전화기를 연결하고 전화기 뒤에 PC를 꽂는다.

**C4-05.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# interface FastEthernet0/18
AS1(config-if)# switchport mode access
AS1(config-if)# switchport access vlan 30
AS1(config-if)# switchport voice vlan 50
AS1(config-if)# end
```
- 목적: Fa0/18의 데이터 VLAN을 30, 전화기용 VLAN을 50으로 정한다.

`switchport voice vlan 50`은 액세스 포트에 전화기용 두 번째 VLAN을 더한다. 전화기의 동작과 설정은 NB 9장에서 다룬다.

**C4-06.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# show vlan brief
```
- 목적: 포트 배정 결과를 확인한다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/6, Fa0/7, Fa0/8, Fa0/9,
...
20   DEV                              active    Fa0/5
30   OFFICE                           active    Fa0/12, Fa0/18
50   VOICE                            active    
99   MGMT                             active    
999  NATIVE                           active    
```

![화면 4-2](images/ch04/screen-04-02.png)

**화면 4-2.** 포트를 배정한 뒤 AS1의 `show vlan brief`. Fa0/5가 VLAN 20, Fa0/12·Fa0/18이 VLAN 30으로 옮겨 갔다.
<!-- 촬영: na-04a AS1, C4-03~C4-05 뒤 show vlan brief. shots/ch04.json 04-02 -->

VLAN 1 줄에서 Fa0/5·Fa0/12·Fa0/18이 빠지고 VLAN 20·30 줄로 옮겨 갔다. VLAN 50 줄에는 Fa0/18이 나오지 않는다. 이 화면은 데이터 VLAN만 보인다. VLAN 99와 999는 포트가 없다. 99는 관리 SVI(4.2 끝)에 쓴다. 999는 일부러 어떤 포트에도 넣지 않는다(4.4).

6. VLAN을 지우면 그 VLAN의 포트가 어떻게 되는지 확인한다.

**C4-07.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# no vlan 30
AS1(config)# end
AS1# show interfaces FastEthernet0/12 switchport
```
- 목적: 포트가 배정된 VLAN을 지운 뒤 포트의 상태를 본다.

```
Name: Fa0/12
Switchport: Enabled
Administrative Mode: static access
Operational Mode: static access
Administrative Trunking Encapsulation: dot1q
Operational Trunking Encapsulation: native
Negotiation of Trunking: Off
Access Mode VLAN: 30 (Inactive)
```

`show interfaces <포트> switchport`는 포트 하나의 2계층 설정과 동작 상태를 보인다. `switchport mode access`로 고정한 포트는 트렁크 협상(DTP)을 하지 않으므로 `Negotiation of Trunking: Off`이다. `Access Mode VLAN: 30 (Inactive)`는 포트가 여전히 VLAN 30을 가리키지만 VLAN 30이 없어서 포트가 비활성이라는 표시이다. 비활성 포트는 프레임을 전달하지 않으며 `show vlan brief`의 어느 줄에도 나오지 않는다. 포트가 `show vlan brief`에서 사라졌으면 그 포트의 `Access Mode VLAN`부터 본다.

**C4-08.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# vlan 30
AS1(config-vlan)# name OFFICE
AS1(config-vlan)# end
AS1# show vlan brief
```
- 목적: VLAN 30을 다시 만들고 포트가 돌아오는지 확인한다.

```
20   DEV                              active    Fa0/5
30   OFFICE                           active    Fa0/12, Fa0/18
```

VLAN이 다시 생기면 그 VLAN을 가리키던 포트가 활성으로 돌아온다. 포트 설정은 VLAN을 지워도 남아 있었다.

7. DS1과 AS2에도 같은 VLAN을 만들고 AS2의 PC 포트를 배정한다. DS1 콘솔과 AS2 콘솔에서 `enable` 뒤에 C4-03의 명령을 친다. 프롬프트의 이름만 다르다.

**C4-09.** AS2 콘솔, 전역 설정 모드(C4-03의 VLAN 생성 뒤)
```ios
AS2(config)# interface FastEthernet0/5
AS2(config-if)# switchport mode access
AS2(config-if)# switchport access vlan 20
AS2(config-if)# interface FastEthernet0/12
AS2(config-if)# switchport mode access
AS2(config-if)# switchport access vlan 30
AS2(config-if)# end
```
- 목적: PC-E1을 VLAN 20, PC-E2를 VLAN 30에 넣는다. DS1에는 PC가 없으므로 포트 배정이 없다.

8. 층이 다른 같은 VLAN끼리 통신되는지 확인한다.

**C4-10.** PC-W1 명령 프롬프트
```cmd
C:\> ping 10.20.20.31
```
- 목적: VLAN 20의 PC-W1에서 VLAN 20의 PC-E1로 ping한다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.20.31:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

C4-02에서 되던 ping이 실패한다. 원인을 스위치 사이 포트에서 찾는다.

**C4-11.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# show interfaces GigabitEthernet0/1 switchport
```
- 목적: DS1으로 가는 Gi0/1이 어떤 VLAN을 나르는지 본다.

```
Name: Gi0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
...
Access Mode VLAN: 1 (default)
```

`Administrative Mode`는 설정한 모드, `Operational Mode`는 지금 동작하는 모드이다. Gi0/1은 설정하지 않아 `dynamic auto`이고 실제로는 액세스 포트(`static access`)로 동작한다. 액세스 포트는 VLAN 하나만 나르고 그 VLAN은 1이다. PC-W1의 ARP 요청은 VLAN 20에 있으므로 Gi0/1로 나가지 못한다. AS1 안의 VLAN 20 포트는 Fa0/5 하나뿐이라 요청이 어디로도 플러딩되지 않는다.

![도식 4-2](images/ch04/diagram-04-02.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-02.mmd -->

**도식 4-2.** 4.2를 마친 뒤의 브로드캐스트 도메인. VLAN 20의 ARP 브로드캐스트는 VLAN 20 포트에만, VLAN 30의 브로드캐스트는 VLAN 30 포트에만 닿는다.

#### 결과가 다를 때

- `show vlan brief`에 VLAN 이름이 `VLAN0020` 형식으로 나온다: `name` 줄을 빠뜨렸다. `vlan 20` 아래에서 `name DEV`를 다시 친다.
- 존재하지 않는 VLAN 번호를 `switchport access vlan`에 넣었다: IOS가 `% Access VLAN does not exist. Creating vlan 40`을 보이고 그 VLAN을 이름 없이 만든다. 잘못 만든 VLAN은 `no vlan 40`으로 지우고 포트에는 `no switchport access vlan`을 넣는다.
- 포트가 `show vlan brief`에 없다: `show interfaces <포트> switchport`의 `Access Mode VLAN`이 `(Inactive)`인지 본다. 트렁크로 동작하는 포트도 이 목록에 나오지 않는다(4.2).

#### 원상복구

실습 4-2로 이어서 한다. 따로 할 때는 랩을 다시 불러오고 `examples/ch04/`의 `C04-03`(세 스위치)·`C04-04`(AS1)·`C04-09`(AS2) 파일을 붙여 넣는다.

## 4.2 트렁크와 802.1Q 태그

층 스위치 두 대에 같은 VLAN이 있으면 스위치 사이 링크가 여러 VLAN의 프레임을 함께 날라야 한다. VLAN마다 케이블을 한 가닥씩 두면 VLAN 수만큼 포트가 든다. 링크 하나로 여러 VLAN을 나르려면 받는 쪽 스위치가 프레임마다 어느 VLAN의 것인지 알아야 한다. 이 정보를 프레임 안에 넣는 방식이 IEEE 802.1Q 태그이다.

802.1Q 태그는 이더넷 프레임의 출발지 MAC 주소와 유형 칸 사이에 끼우는 4바이트이다. 앞 2바이트 TPID(Tag Protocol Identifier)는 `0x8100`으로, 받는 쪽은 이 값을 보고 태그가 있는 프레임임을 안다. 뒤 2바이트에는 우선순위 PCP 3비트, DEI 1비트, VLAN ID(VID) 12비트가 들어간다. VID가 12비트이므로 VLAN 번호는 0~4095를 나타낼 수 있다. 0과 4095는 예약되어 있어 1~4094를 쓴다. 태그가 들어가면 프레임이 4바이트 길어지므로 FCS도 다시 계산한다.

![도식 4-3](images/ch04/diagram-04-03.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-03.mmd -->

**도식 4-3.** 802.1Q 태그가 들어간 이더넷 프레임.

트렁크는 여러 VLAN의 프레임을 802.1Q 태그를 붙여 나르는 포트이다. 스위치는 액세스 포트로 받은 태그 없는 프레임을 그 포트의 VLAN으로 처리한다. 트렁크로 내보낼 때는 그 VLAN 번호의 태그를 붙인다. 트렁크로 받은 프레임은 태그의 VID로 VLAN을 정한다. 액세스 포트로 내보낼 때는 태그를 뗀다. PC는 태그를 모른다.

트렁크에서 한 VLAN만은 태그 없이 오간다. 이 VLAN을 native VLAN이라 하고 기본값은 VLAN 1이다. 트렁크로 태그 없는 프레임이 들어오면 스위치는 그 프레임을 native VLAN으로 처리한다. 태그를 모르는 장비가 트렁크에 연결되어도 한 VLAN은 통신하게 하려고 둔 규칙이다. 양 끝의 native VLAN이 다를 때의 문제는 4.4에서 다룬다.

트렁크가 나를 VLAN은 허용 VLAN 목록(`switchport trunk allowed vlan`)으로 정한다. 기본값은 1~4094 전부이다.

`show interfaces trunk`는 트렁크로 동작하는 포트만 네 묶음으로 보인다.

**표 4-3.** `show interfaces trunk`의 네 묶음.

| 묶음 | 칸 | 읽는 법 |
|---|---|---|
| 1 | `Mode`, `Encapsulation`, `Status`, `Native vlan` | `Mode`는 설정 모드(`on`은 trunk 고정, `auto`·`desirable`은 협상으로 트렁크가 됨), `Status`가 `trunking`이면 트렁크로 동작 |
| 2 | `Vlans allowed on trunk` | 허용 VLAN 목록에 넣은 번호 |
| 3 | `Vlans allowed and active in management domain` | 허용 목록 가운데 이 스위치에 실제로 있는 VLAN |
| 4 | `Vlans in spanning tree forwarding state and not pruned` | 3번 가운데 STP가 막지 않은 VLAN(6장). 이 목록의 VLAN만 실제로 지나간다 |

### 실습 4-2. 802.1Q 트렁크, native VLAN, 허용 VLAN (약 20분)

- 목표: 스위치 사이 네 끝을 트렁크로 고정해 층이 다른 같은 VLAN끼리 통신하게 하며 트렁크를 지나는 프레임의 태그를 확인한다. native VLAN과 허용 VLAN을 정리하고 관리 주소를 넣어 na-04a를 끝낸다.
- 랩: na-04a(실습 4-1에 이어서)
- 예제: `examples/ch04/`

1. AS1 Gi0/1을 트렁크로 고정한다.

**C4-12.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# interface GigabitEthernet0/1
AS1(config-if)# switchport mode trunk
AS1(config-if)# end
AS1# show interfaces trunk
```
- 목적: Gi0/1을 트렁크로 만들고 트렁크 상태를 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       1-4094

Port        Vlans allowed and active in management domain
Gi0/1       1,20,30,50,99,999

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       1,20,30,50,99,999
```

`Mode on`은 `switchport mode trunk`로 고정했다는 뜻이다. `Native vlan 1`은 기본값이다. 허용 목록은 1-4094 전부이다. 그 가운데 AS1에 있는 VLAN 1·20·30·50·99·999가 세 번째 묶음에 나온다. DS1 쪽 Gi0/1은 아직 설정하지 않았는데도 트렁크가 되었다. 4.3에서 이유를 본다.

2. DS1의 두 포트와 AS2 Gi0/1도 트렁크로 고정한다.

**C4-13.** DS1 콘솔
```ios
DS1> enable
DS1# configure terminal
DS1(config)# interface range GigabitEthernet0/1 - 2
DS1(config-if-range)# switchport mode trunk
DS1(config-if-range)# end
```
- 목적: AS1·AS2로 가는 Gi0/1·Gi0/2를 한 번에 트렁크로 고정한다. `interface range`는 여러 포트에 같은 명령을 넣는 설정 모드이고 프롬프트가 `(config-if-range)#`이다.

**C4-14.** AS2 콘솔, 특권 EXEC 모드
```ios
AS2# configure terminal
AS2(config)# interface GigabitEthernet0/1
AS2(config-if)# switchport mode trunk
AS2(config-if)# end
AS2# show interfaces trunk
```
- 목적: 네 번째 끝을 트렁크로 고정한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1
```

3. 층 사이 통신과 VLAN 분리를 확인한다. 상단의 「시뮬레이션」을 켠 뒤 PC-W1 명령 프롬프트에서 친다.

**C4-15.** PC-W1 명령 프롬프트
```cmd
C:\> ping 10.20.20.31
C:\> ping 10.20.30.31
```
- 목적: 같은 VLAN 20의 PC-E1은 되고 VLAN 30의 PC-E2는 되지 않는 것을 확인한다.

```
C:\>ping 10.20.20.31

Pinging 10.20.20.31 with 32 bytes of data:

Reply from 10.20.20.31: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
C:\>ping 10.20.30.31

Pinging 10.20.30.31 with 32 bytes of data:

Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

두 번째 ping은 VLAN과 서브넷이 모두 달라서 실패한다. PC-W1에는 기본 게이트웨이가 없다. 게이트웨이가 있어도 VLAN 사이를 라우팅할 장비가 아직 없다(5장).

이벤트 목록에서 첫 ping의 3번 줄(AS1 → DS1)을 누른다.

![화면 4-3](images/ch04/screen-04-03.png)

**화면 4-3.** 트렁크를 지나는 ARP 요청. AS1 Gi0/1 → DS1 Gi0/1 구간의 L2 칸에 「802.1Q 태그 VLAN 20」이 있다.
<!-- 촬영: na-04a 정답 적용 상태, 시뮬레이션 켬, PC-W1 ping 10.20.20.31, 이벤트 3번 선택. shots/ch04.json 04-03 -->

들어온 계층과 나간 계층의 Ethernet II 칸에 `802.1Q 태그 VLAN 20`이 있다. 2번 줄(PC-W1 → AS1)의 들어온 계층에는 태그가 없다. AS1이 Fa0/5로 받은 프레임을 VLAN 20으로 처리하고 트렁크 Gi0/1로 내보낼 때 태그를 붙였다. 4번 줄(DS1 → AS2)의 장비 안 결정에는 Fa0/5로 내보낸다는 줄이 있다. 나간 계층에는 태그가 없다. AS2가 액세스 포트로 내보내며 태그를 뗐다. 응답 쪽 8번 줄의 결정에는 「Fa0/5로 태그 없이 보냄」이 나온다.

**C4-16.** PC-W2 명령 프롬프트
```cmd
C:\> ping 10.20.30.31
```
- 목적: VLAN 30끼리도 층 사이 통신이 되는지 확인한다.

```
Reply from 10.20.30.31: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

4. native VLAN을 999로 바꾸고 트렁크가 나를 VLAN을 20·30·50·99로 줄인다. VLAN 1과 999는 허용 목록에서 빠진다. 「시뮬레이션」을 끄고 콘솔로 돌아간다.

**C4-17.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# interface GigabitEthernet0/1
AS1(config-if)# switchport trunk native vlan 999
AS1(config-if)# switchport trunk allowed vlan 20,30,50,99
AS1(config-if)# end
```
- 목적: AS1 쪽 트렁크의 native VLAN과 허용 VLAN을 정한다.

`switchport trunk allowed vlan 20,30,50,99`는 허용 목록을 이 번호들로 바꾼다. 기존 목록에 더하거나 빼는 방법은 4.4에서 쓴다.

**C4-18.** DS1 콘솔, 특권 EXEC 모드
```ios
DS1# configure terminal
DS1(config)# interface range GigabitEthernet0/1 - 2
DS1(config-if-range)# switchport trunk native vlan 999
DS1(config-if-range)# switchport trunk allowed vlan 20,30,50,99
DS1(config-if-range)# end
```
- 목적: DS1의 두 트렁크에 같은 값을 넣는다.

**C4-19.** AS2 콘솔, 특권 EXEC 모드
```ios
AS2# configure terminal
AS2(config)# interface GigabitEthernet0/1
AS2(config-if)# switchport trunk native vlan 999
AS2(config-if)# switchport trunk allowed vlan 20,30,50,99
AS2(config-if)# end
```
- 목적: 네 번째 끝을 맞춘다.

한쪽 끝만 바꾼 동안에는 양 끝의 native VLAN이 다르다. 이 사이에 스위치가 `%CDP-4-NATIVE_VLAN_MISMATCH` 로그를 남긴다. 이 로그는 4.4에서 읽는다.

**C4-20.** DS1 콘솔, 특권 EXEC 모드
```ios
DS1# show interfaces trunk
```
- 목적: 두 트렁크의 native VLAN과 허용 VLAN을 확인한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999
Gi0/2       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       20,30,50,99
Gi0/2       20,30,50,99

Port        Vlans allowed and active in management domain
Gi0/1       20,30,50,99
Gi0/2       20,30,50,99

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       20,30,50,99
Gi0/2       20,30,50,99
```

![화면 4-4](images/ch04/screen-04-04.png)

**화면 4-4.** 정리를 마친 DS1의 `show interfaces trunk`. 두 포트 모두 `Native vlan` 999, 허용 VLAN 20,30,50,99이다.
<!-- 촬영: na-04a 정답 적용 뒤 DS1 show interfaces trunk. shots/ch04.json 04-04 -->

`Native vlan` 칸이 두 포트 모두 999이고 허용·활성·전달 묶음이 모두 20,30,50,99이다. VLAN 1은 이제 트렁크를 지나가지 않는다.

5. 세 스위치에 관리 주소를 넣는다. 1장에서는 VLAN 1에 관리 주소를 주었다. 여기서는 관리 전용 VLAN 99의 SVI를 쓴다.

**C4-21.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# configure terminal
AS1(config)# interface vlan 99
AS1(config-if)# ip address 10.20.99.11 255.255.255.0
AS1(config-if)# no shutdown
AS1(config-if)# end
```
- 목적: AS1의 Vlan99에 관리 주소를 준다. AS2는 `10.20.99.12`, DS1은 `10.20.99.2`로 같은 명령을 넣는다.

**C4-22.** AS1 콘솔, 특권 EXEC 모드
```ios
AS1# ping 10.20.99.12
```
- 목적: VLAN 99가 두 트렁크를 지나 AS2까지 가는지 확인한다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.20.99.12, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

첫 `.`은 ARP 해석을 기다리는 동안 버려진 첫 패킷이다. IOS의 ping은 다섯 번 보낸다. `!`가 응답이다.

상단의 「채점」을 누른다. 13개 항목이 모두 통과하면 `25 / 25점 (100%)`이 나온다.

#### 결과가 다를 때

- 층 사이 ping이 실패한다: 네 끝 모두 `show interfaces trunk`에 나오는지 본다. 나오지 않는 포트는 `show interfaces <포트> switchport`의 `Operational Mode`를 확인한다(4.3).
- `Vlans allowed and active`에 20이 없다: 그 스위치에 VLAN 20이 없거나 허용 목록에서 빠졌다. `show vlan brief`와 두 번째 묶음을 차례로 본다.
- AS1 → `10.20.99.12` ping이 실패한다: 허용 목록에 99가 있는지, 세 스위치의 Vlan99가 `show ip interface brief`에서 `up up`인지 확인한다.

#### 원상복구

랩을 다시 불러온다.

## 4.3 DTP: 트렁크를 협상하는 포트

C4-12에서 AS1만 trunk로 고정했는데 DS1 쪽도 트렁크가 되었다. Cisco 스위치 포트는 DTP(Dynamic Trunking Protocol)로 상대 포트와 트렁크 여부를 협상하기 때문이다. DTP는 Cisco 전용 프로토콜이다. 협상하는 포트는 DTP 프레임을 주기적으로 보낸다.

`switchport mode`로 정하는 모드는 네 가지이다. `access`는 액세스 포트로 고정한다. `trunk`는 트렁크로 고정하고 DTP로 상대에게 트렁크가 되자고 알린다. `dynamic desirable`은 먼저 트렁크를 요청하며 상대가 trunk·desirable·auto면 트렁크가 된다. `dynamic auto`는 먼저 요청하지 않는다. 상대가 요청할 때만 트렁크가 된다. 2960 스위치 포트의 기본값은 `dynamic auto`이다.

`switchport nonegotiate`는 DTP 프레임을 보내지 않게 한다. 협상하지 않으므로 trunk나 access로 고정한 포트에만 쓸 수 있다. 상대가 auto나 desirable이면 협상 상대가 없어서 상대는 액세스 포트로 남는다.

**표 4-4.** DTP 모드 조합 결과(시뮬레이터 실측. Cisco 문서의 조합 표와 일치).

| 한쪽 \ 다른 쪽 | `dynamic auto` | `dynamic desirable` | `trunk` | `access` |
|---|---|---|---|---|
| `dynamic auto` | 액세스 | 트렁크 | 트렁크 | 액세스 |
| `dynamic desirable` | 트렁크 | 트렁크 | 트렁크 | 액세스 |
| `trunk` | 트렁크 | 트렁크 | 트렁크 | 불일치(한쪽 트렁크, 한쪽 액세스) |
| `access` | 액세스 | 액세스 | 불일치 | 액세스 |
| `trunk` + `nonegotiate` | 상대 액세스 | 상대 액세스 | 트렁크 | 불일치 |

양 끝이 모두 `dynamic auto`면 어느 쪽도 먼저 요청하지 않아 링크가 액세스로 남는다. 새 스위치 두 대를 설정 없이 이으면 이 상태가 된다. 트렁크가 필요한 링크는 양 끝을 `trunk`로 고정하고 `nonegotiate`로 협상을 끈다. 상대가 무엇이든 결과가 설정에서 정해진다. PC 자리에 꽂은 장비가 DTP로 트렁크를 요청해 모든 VLAN의 프레임을 받는 공격(VLAN 호핑의 한 방식, NH팩)도 막는다.

### 실습 4-3. 트렁크가 되지 않는 링크 찾기 (약 15분)

- 목표: 층 사이 영업 PC가 통신하지 못하는 원인을 `show interfaces switchport`로 찾은 뒤 한쪽만 trunk로 바꿨을 때와 협상을 껐을 때의 상대 포트 변화를 확인한다.
- 랩: `NA 4-2 — DTP 협상과 native VLAN 불일치 고치기`
- 예제: `examples/ch04/`

상황: 분배 스위치가 아직 오지 않아 1층 HQ-A1과 2층 HQ-A2를 Gi0/1끼리 임시로 이었다. 「같은 영업팀인데 1층과 2층 PC끼리 통신이 안 된다」는 티켓이 들어왔다. 두 스위치에 VLAN 10·20·30·40·99·999(SALES·DEV·ADMIN·GUEST·MGMT·NATIVE)와 PC 포트 배정(Fa0/1~6 VLAN 10, Fa0/7~12 VLAN 20, Fa0/13~18 VLAN 30)은 되어 있다. PC10-1(HQ-A1 Fa0/1, `10.20.10.21`), PC20-1(HQ-A1 Fa0/7, `10.20.20.21`), PC10-2(HQ-A2 Fa0/1, `10.20.10.22`), PC20-2(HQ-A2 Fa0/7, `10.20.20.22`)가 있다.

1. 증상을 확인한다.

**C4-23.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 1층 영업 PC에서 2층 영업 PC로 ping한다.

```
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

2. 가설: VLAN이 없거나 포트 배정이 틀렸다. HQ-A1의 VLAN부터 본다.

**C4-24.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show vlan brief
```
- 목적: VLAN과 포트 배정을 확인한다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/19, Fa0/20, Fa0/21, Fa0/22,
                                                Fa0/23, Fa0/24, Gi0/1, Gi0/2
10   SALES                            active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6
20   DEV                              active    Fa0/7, Fa0/8, Fa0/9, Fa0/10,
                                                Fa0/11, Fa0/12
...
```

VLAN 10과 Fa0/1 배정은 맞다. 눈여겨볼 곳은 VLAN 1 줄의 `Gi0/1`이다. 트렁크로 동작하는 포트는 이 목록에 나오지 않으므로, Gi0/1이 VLAN 1의 액세스 포트로 동작하고 있다.

3. 두 끝의 포트 모드를 확인한다.

**C4-25.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show interfaces GigabitEthernet0/1 switchport
```
- 목적: HQ-A1 쪽 연결 포트의 설정 모드와 동작 모드를 본다.

```
Name: Gi0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
Administrative Trunking Encapsulation: dot1q
Operational Trunking Encapsulation: native
Negotiation of Trunking: On
Access Mode VLAN: 1 (default)
Trunking Native Mode VLAN: 1 (default)
```

**C4-26.** HQ-A2 콘솔
```ios
HQ-A2> enable
HQ-A2# show interfaces GigabitEthernet0/1 switchport
```
- 목적: HQ-A2 쪽을 같은 칸으로 비교한다.

```
Name: Gi0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
Administrative Trunking Encapsulation: dot1q
Operational Trunking Encapsulation: native
Negotiation of Trunking: On
Access Mode VLAN: 1 (default)
Trunking Native Mode VLAN: 999 (NATIVE)
Voice VLAN: none
Trunking VLANs Enabled: ALL
```

![화면 4-5](images/ch04/screen-04-05.png)

**화면 4-5.** HQ-A2 Gi0/1의 `show interfaces switchport`. 설정 모드 `dynamic auto`, 동작 모드 `static access`이고 native VLAN은 999이다.
<!-- 촬영: na-04b 처음 상태, HQ-A2 show interfaces GigabitEthernet0/1 switchport. shots/ch04.json 04-05 -->

두 끝 모두 `Administrative Mode: dynamic auto`이다. 표 4-4에서 auto와 auto는 액세스이므로 `Operational Mode: static access`가 되었다. `Negotiation of Trunking: On`은 DTP 협상을 하고 있다는 표시이다. 원인은 양 끝이 상대의 요청을 기다리기만 하는 기본 모드라는 데 있다. HQ-A2 쪽에만 `Trunking Native Mode VLAN: 999`가 들어 있는 것도 기록해 둔다(4.4).

4. 한쪽만 trunk로 바꿔 상대의 변화를 본다.

**C4-27.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface GigabitEthernet0/1
HQ-A1(config-if)# switchport mode trunk
HQ-A1(config-if)# end
HQ-A1# show interfaces GigabitEthernet0/1 switchport
```
- 목적: HQ-A1 쪽을 trunk로 고정한다.

```
Administrative Mode: trunk
Operational Mode: trunk
Administrative Trunking Encapsulation: dot1q
Operational Trunking Encapsulation: dot1q
Negotiation of Trunking: On
```

**C4-28.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show interfaces trunk
```
- 목적: 아무것도 바꾸지 않은 HQ-A2 쪽이 트렁크가 되었는지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       auto         802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       1-4094
```

`Mode auto`, `Status trunking`이다. HQ-A1의 DTP 요청을 받아 auto 포트가 트렁크가 되었다. `Native vlan` 칸은 999이다. HQ-A1은 1이므로 양 끝이 다르다.

**C4-29.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 트렁크가 생긴 뒤 층 사이 영업 PC가 통신되는지 본다.

```
Reply from 10.20.10.22: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

VLAN 10은 태그를 달고 지나가므로 native VLAN이 달라도 통신된다. 티켓의 증상은 사라졌지만 링크는 협상에 기대고 있고 native VLAN도 맞지 않는다.

5. HQ-A1에서 협상을 끄면 HQ-A2가 어떻게 되는지 본다.

**C4-30.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface GigabitEthernet0/1
HQ-A1(config-if)# switchport nonegotiate
HQ-A1(config-if)# end
```
- 목적: HQ-A1 Gi0/1이 DTP 프레임을 보내지 않게 한다.

**C4-31.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show interfaces GigabitEthernet0/1 switchport
```
- 목적: 협상 상대를 잃은 auto 포트의 동작 모드를 본다.

```
Administrative Mode: dynamic auto
Operational Mode: static access
```

HQ-A2는 다시 액세스 포트가 되었다. auto 포트는 DTP 요청을 받아야 트렁크가 되는데 HQ-A1이 더는 요청을 보내지 않는다. 한쪽에 `nonegotiate`를 걸면 다른 쪽도 trunk로 고정해야 한다. 이 상태에서는 층 사이 ping이 다시 실패한다. 4.4에서 양 끝을 정리한다.

#### 결과가 다를 때

- C4-28에서 HQ-A2가 트렁크가 되지 않는다: C4-27의 `end` 뒤 HQ-A1의 `Administrative Mode`가 `trunk`인지 본다. HQ-A2 쪽에 `switchport mode access`가 들어가 있으면 협상 결과와 관계없이 액세스이다.
- `switchport nonegotiate`에 `Command rejected`가 나온다: 그 포트가 `dynamic` 모드이다. 먼저 `switchport mode trunk`를 넣는다.

#### 원상복구

실습 4-4로 이어서 한다.

## 4.4 native VLAN과 허용 VLAN

4.2에서 정의한 대로 트렁크는 태그 없는 프레임을 native VLAN으로 처리한다. 보내는 쪽은 native VLAN의 프레임을 태그 없이 내보낸다. 받는 쪽은 태그 없는 프레임을 자기 native VLAN에 넣는다. 양 끝의 native VLAN이 다르면 한쪽 VLAN의 프레임이 다른 쪽에서 다른 VLAN으로 들어간다. HQ-A1이 native 1, HQ-A2가 native 999이면 HQ-A1의 VLAN 1 프레임은 태그 없이 나가고 HQ-A2는 이 프레임을 VLAN 999로 받는다. 두 VLAN이 하나의 브로드캐스트 도메인으로 합쳐진다.

![도식 4-4](images/ch04/diagram-04-04.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-04.mmd -->

**도식 4-4.** native VLAN 불일치로 VLAN이 섞이는 경로. HQ-A1이 태그 없이 보낸 VLAN 1 프레임이 HQ-A2에서 VLAN 999로 들어간다.

시뮬레이터에서 HQ-A1의 PC 한 대를 VLAN 1에, HQ-A2의 PC 한 대를 VLAN 999에 넣고 같은 서브넷 주소를 주면 두 PC 사이 ping이 된다. 실제 Cisco 스위치는 PVST+가 불일치를 찾아 해당 VLAN에서 포트를 막으므로 결과가 다르다(4.7).

Cisco 스위치는 이웃 장비 정보를 주고받는 CDP(Cisco Discovery Protocol)로 상대 포트의 native VLAN을 알아낸다. 자기 값과 다르면 다음 형식의 로그를 남긴다. CDP 자체는 NF 5장에서 다룬다.

`%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on <내 포트> (<내 native>), with <상대 이름> <상대 포트> (<상대 native>).`

native VLAN으로는 어떤 포트에도 배정하지 않는 VLAN을 쓴다. 태그 없는 프레임이 들어와도 그 VLAN에는 받을 PC가 없다. VLAN 1을 native로 두면 처음 상태의 모든 포트와 같은 VLAN이 태그 없이 트렁크를 지나간다. 누리마켓은 VLAN 999(NATIVE)를 native 전용으로 정했다.

허용 VLAN 목록을 바꾸는 방법은 네 가지이다.

**표 4-5.** `switchport trunk allowed vlan`의 형식.

| 형식 | 결과 | 예(현재 목록 10,20,30,40) |
|---|---|---|
| `allowed vlan <목록>` | 목록을 통째로 바꾼다 | `allowed vlan 10,20` → 10,20 |
| `allowed vlan add <목록>` | 현재 목록에 더한다 | `add 99` → 10,20,30,40,99 |
| `allowed vlan remove <목록>` | 현재 목록에서 뺀다 | `remove 40` → 10,20,30 |
| `allowed vlan all`, `no switchport trunk allowed vlan` | 1-4094 전부로 되돌린다 | → 1-4094 |

이미 운영 중인 트렁크에 VLAN 하나를 더할 때 `add`를 빼먹고 `allowed vlan 99`를 치면 목록이 99 하나로 바뀌어 나머지 VLAN이 모두 끊긴다. 운영 중인 트렁크에는 `add`·`remove`를 쓴다.

### 실습 4-4. native VLAN 불일치와 트렁크 정리 (약 15분)

- 목표: native 불일치 로그를 읽은 뒤 양 끝을 협상하지 않는 트렁크·native 999·허용 VLAN 10,20,30,40,99로 정리한 뒤 재발이 없는지 확인한다.
- 랩: na-04b(실습 4-3에 이어서)
- 예제: `examples/ch04/`

1. 로그를 확인한다.

**C4-32.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show logging
```
- 목적: 로그 버퍼에서 native VLAN 메시지를 찾는다.

```
Syslog logging: enabled (0 messages dropped, 0 flushes, 0 overruns)

    Console logging: level debugging, 1 messages logged
...
Log Buffer (8192 bytes):

%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with HQ-A2 GigabitEthernet0/1 (999).
```

![화면 4-6](images/ch04/screen-04-06.png)

**화면 4-6.** HQ-A1의 `show logging`. 로그 버퍼의 마지막 줄이 native VLAN 불일치 메시지이다.
<!-- 촬영: na-04b HQ-A1, C4-27 뒤 show logging. shots/ch04.json 04-06 -->

`show logging`은 로그 설정과 로그 버퍼를 보인다. 메시지 이름의 `4`는 심각도(warning)이다. HQ-A1의 Gi0/1은 native 1이고 HQ-A2의 Gi0/1은 999라고 적혀 있다. 이 메시지는 C4-27에서 링크가 트렁크가 되는 순간 남았다. 실습 4-3의 C4-26에서 본 HQ-A2의 `Trunking Native Mode VLAN: 999`가 이 불일치의 출처이다. 이전 작업자가 HQ-A2 쪽에만 native를 바꾸어 두었다.

2. HQ-A1 쪽 native와 허용 VLAN을 먼저 맞춘다. HQ-A1은 C4-27·C4-30에서 이미 trunk 고정과 `nonegotiate`가 되어 있다.

**C4-33.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface GigabitEthernet0/1
HQ-A1(config-if)# switchport trunk native vlan 999
HQ-A1(config-if)# switchport trunk allowed vlan 10,20,30,40,99
HQ-A1(config-if)# end
```
- 목적: native를 999로, 허용 VLAN을 다섯 개로 정한다. HQ-A2를 트렁크로 바꾸기 전에 맞춰 두면 다시 트렁크가 될 때 불일치가 생기지 않는다.

3. HQ-A2를 trunk로 고정하고 협상을 끈다. 허용 목록에서 99를 일부러 빠뜨린 뒤 `add`로 더한다.

**C4-34.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# configure terminal
HQ-A2(config)# interface GigabitEthernet0/1
HQ-A2(config-if)# switchport nonegotiate
HQ-A2(config-if)# switchport mode trunk
HQ-A2(config-if)# switchport nonegotiate
HQ-A2(config-if)# switchport trunk allowed vlan 10,20,30,40
HQ-A2(config-if)# end
HQ-A2# show interfaces trunk
```
- 목적: dynamic 모드에서 `nonegotiate`가 거부되는 것을 본 뒤 trunk로 고정하고 협상을 끈다.

```
HQ-A2(config-if)#switchport nonegotiate
Command rejected: Conflict between 'nonegotiate' and 'dynamic' status.
HQ-A2(config-if)#switchport mode trunk
HQ-A2(config-if)#switchport nonegotiate
...
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       10,20,30,40
```

첫 `switchport nonegotiate`는 포트가 아직 `dynamic auto`라서 거부된다. 협상을 끄려면 결과를 먼저 고정해야 한다. 허용 목록에 99가 없으므로 관리 VLAN이 이 트렁크를 지나지 못한다.

**C4-35.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# configure terminal
HQ-A2(config)# interface GigabitEthernet0/1
HQ-A2(config-if)# switchport trunk allowed vlan add 99
HQ-A2(config-if)# end
HQ-A2# show interfaces trunk
```
- 목적: 기존 목록을 유지한 채 99만 더한다.

```
Port        Vlans allowed on trunk
Gi0/1       10,20,30,40,99

Port        Vlans allowed and active in management domain
Gi0/1       10,20,30,40,99
```

**C4-36.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show interfaces GigabitEthernet0/1 switchport
```
- 목적: 고정 트렁크와 협상 끔을 확인한다.

```
Administrative Mode: trunk
Operational Mode: trunk
Administrative Trunking Encapsulation: dot1q
Operational Trunking Encapsulation: dot1q
Negotiation of Trunking: Off
Access Mode VLAN: 1 (default)
Trunking Native Mode VLAN: 999 (NATIVE)
Voice VLAN: none
Trunking VLANs Enabled: 10,20,30,40,99
```

`Negotiation of Trunking: Off`가 `nonegotiate`의 결과이다. `Trunking VLANs Enabled`는 허용 목록이다. HQ-A1에서도 같은 명령으로 같은 값을 확인한다.

4. 두 스위치에 관리 주소를 넣는다.

**C4-37.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface vlan 99
HQ-A1(config-if)# ip address 10.20.99.11 255.255.255.0
HQ-A1(config-if)# no shutdown
HQ-A1(config-if)# end
```
- 목적: HQ-A1의 관리 주소를 넣는다. HQ-A2에는 `10.20.99.12`로 같은 명령을 넣는다.

5. 재발 확인을 한다.

**C4-38.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
C:\> ping 10.20.20.22
```
- 목적: 층 사이 VLAN 10은 되며 VLAN 10에서 VLAN 20의 PC20-2로는 되지 않는 것을 확인한다.

```
C:\>ping 10.20.10.22
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
C:\>ping 10.20.20.22
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

영업과 개발은 서로 다른 VLAN이라 아직 통신되지 않는 것이 정상이다(5장).

**C4-39.** PC20-2 명령 프롬프트
```cmd
C:\> ping 10.20.20.21
```
- 목적: 개발 VLAN 20도 층 사이 통신이 되는지 본다.

```
Reply from 10.20.20.21: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C4-40.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# ping 10.20.99.12
HQ-A1# show logging
```
- 목적: 관리 VLAN이 트렁크를 지나는지, 새 불일치 로그가 없는지 확인한다.

```
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
...
    Console logging: level debugging, 1 messages logged
...
%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with HQ-A2 GigabitEthernet0/1 (999).
```

로그 수는 여전히 1개이고 그 줄은 C4-27에서 남았다. 정리 뒤 새 메시지가 없다. 「채점」을 누르면 13개 항목이 통과하고 `18 / 18점 (100%)`이 나온다.

#### 결과가 다를 때

- 채점의 「HQ-A2 Gi0/1: trunk 고정, 협상 끔」이 실패한다: HQ-A2의 `show interfaces gi0/1 switchport`에서 `Administrative Mode`가 `trunk`이고 `Negotiation of Trunking`이 `Off`인지 본다.
- HQ-A1 → `10.20.99.12` ping이 실패한다: 양 끝의 `Vlans allowed on trunk`에 99가 있는지 본다. `add`를 빼고 `allowed vlan 99`를 쳤다면 목록이 99 하나로 바뀌었다.
- `show logging`에 불일치 메시지가 하나 더 있다: HQ-A1의 native를 바꾸기 전에 HQ-A2를 트렁크로 만들었다. 양 끝의 `Native vlan`이 999인지 확인하면 된다.

#### 원상복구

랩을 다시 불러온다. 5장은 분배 스위치를 넣은 새 토폴로지로 시작한다.

## 4.5 VTP: VLAN 목록을 한 곳에서 관리하기

스위치가 다섯 대면 VLAN 하나를 더할 때 다섯 번 콘솔에 들어가야 한다. 이름 하나를 틀리게 치면 스위치마다 목록이 달라진다. VTP(VLAN Trunking Protocol)는 VLAN 번호와 이름을 트렁크로 광고해 같은 도메인의 스위치들이 같은 VLAN 목록을 갖게 하는 Cisco 전용 프로토콜이다. VTP는 VLAN 목록만 나른다. 포트를 어느 VLAN에 넣을지는 스위치마다 설정한다.

VTP 도메인은 VTP 정보를 함께 쓰는 스위치의 묶음으로, 도메인 이름으로 구별한다. 도메인 이름이 다르면 광고를 받아도 쓰지 않는다. 도메인 이름이 비어 있는 스위치는 처음 받은 광고의 도메인 이름을 자기 이름으로 삼는다. VTP 암호를 정하면 광고에 암호로 만든 MD5 값이 실린다. 암호가 다른 스위치는 광고를 반영하지 않는다.

VTP 모드는 세 가지이다(버전 3과 VTP pruning은 이 책에서 다루지 않는다).

**표 4-6.** VTP 모드별 VLAN 생성·전파·저장.

| 모드 | VLAN 만들기·지우기 | 받은 광고 반영 | 광고 전달 | 리비전 번호 |
|---|---|---|---|---|
| server(기본값) | 된다 | 한다 | 한다 | VLAN을 바꿀 때마다 1씩 오른다 |
| client | `VTP VLAN configuration not allowed when device is in CLIENT mode.` | 한다 | 한다 | 받은 광고의 값을 따른다 |
| transparent | 된다(자기 스위치에만) | 하지 않는다 | 버전 1에서는 도메인 이름과 버전이 같을 때 전달한다 | 항상 0 |

설정 리비전 번호(Configuration Revision)는 VLAN 목록의 판 번호이다. 스위치는 받은 광고의 리비전이 자기 것보다 크면 자기 VLAN 목록을 광고의 목록으로 통째로 바꾼다. 같거나 작으면 무시한다. 이 규칙은 server와 client를 가리지 않는다. 다른 곳에서 쓰던 스위치가 같은 도메인 이름과 암호에 더 큰 리비전을 가진 채 연결되면, server를 포함한 도메인 전체의 VLAN 목록이 그 스위치의 목록으로 바뀐다. 목록에서 사라진 VLAN의 포트는 모두 비활성이 되어 통신이 끊긴다.

리비전을 0으로 만드는 방법은 두 가지이다. 모드를 transparent로 바꾸거나, 도메인 이름을 다른 이름으로 바꾼다. 새 스위치는 연결하기 전에 리비전을 0으로 만들고 client로 둔다.

![도식 4-5](images/ch04/diagram-04-05.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-05.mmd -->

**도식 4-5.** na-04c의 VTP 광고 전파. SW-TEST는 광고를 전달만 하고 자기 VLAN 목록에는 반영하지 않는다.

### 실습 4-5. VTP 도메인 구성과 새 스위치 안전하게 추가하기 (약 45분)

- 목표: SW-CORE에서 만든 VLAN이 client로 퍼지고 transparent를 지나가는 것을 확인한 뒤 리비전이 높은 SW-NEW를 리비전 0으로 만든 뒤 도메인에 넣는다.
- 랩: `NA 4-3 — VTP 도메인 구성과 새 스위치 안전하게 추가하기`
- 예제: `examples/ch04/`

상황: 본사 사무동 스위치 다섯 대의 VLAN을 SW-CORE 한 곳에서 관리한다. 스위치 사이 링크는 트렁크로 설정되어 있다. SW-CORE Gi0/1 ↔ SW-ACC1, SW-CORE Gi0/2 ↔ SW-TEST, SW-TEST Gi0/2 ↔ SW-ACC2, SW-ACC2 Gi0/2 ↔ SW-NEW이다. SW-ACC2 Gi0/2는 shutdown 상태이다. 도메인 이름은 `NURI-HQ`, 암호는 `vtpKey26`이다. SW-ACC1·SW-ACC2는 설치 업체가 client로 바꾸고 PC 포트(Fa0/1 VLAN 10, Fa0/2 VLAN 20)를 지정해 두었다.

1. 다른 지점에서 쓰던 SW-NEW의 상태를 먼저 본다.

**C4-41.** SW-NEW 콘솔
```ios
SW-NEW> enable
SW-NEW# show vtp status
SW-NEW# show vlan brief
```
- 목적: 연결하기 전의 도메인, 모드, 리비전, VLAN 목록을 기록한다.

```
VTP Version capable             : 1 to 2
VTP version running             : 1
VTP Domain Name                 : NURI-HQ
...
VTP Operating Mode                : Server
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 7
Configuration Revision            : 22
...
610  OLD-POS                          active    Fa0/1
620  OLD-CCTV                         active    
```

![화면 4-7](images/ch04/screen-04-07.png)

**화면 4-7.** SW-NEW의 `show vtp status`. 도메인 NURI-HQ, 모드 Server, 리비전 22이다.
<!-- 촬영: na-04c 처음 상태, SW-NEW show vtp status. shots/ch04.json 04-07 -->

`VTP Domain Name`은 도메인 이름, `VTP Operating Mode`는 모드, `Configuration Revision`은 리비전, `Number of existing VLANs`는 기본 VLAN 다섯 개(1, 1002~1005)를 포함한 VLAN 수이다. SW-NEW는 도메인 이름이 같은 server이고 리비전이 22이다. 예전 지점의 VLAN 610·620을 가지고 있다.

2. SW-CORE를 server로 두고 도메인과 VLAN을 만든다.

**C4-42.** SW-CORE 콘솔
```ios
SW-CORE> enable
SW-CORE# show vtp status
```
- 목적: 설정 전 상태를 본다.

```
VTP Domain Name                 : 
...
VTP Operating Mode                : Server
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 5
Configuration Revision            : 0
```

도메인 이름이 비어 있고 리비전은 0이다.

**C4-43.** SW-CORE 콘솔, 특권 EXEC 모드
```ios
SW-CORE# configure terminal
SW-CORE(config)# vtp mode server
SW-CORE(config)# vtp domain NURI-HQ
SW-CORE(config)# vtp password vtpKey26
SW-CORE(config)# vlan 10
SW-CORE(config-vlan)# name SALES
SW-CORE(config-vlan)# vlan 20
SW-CORE(config-vlan)# name DEV
SW-CORE(config-vlan)# vlan 99
SW-CORE(config-vlan)# name MGMT
SW-CORE(config-vlan)# end
SW-CORE# show vtp status
```
- 목적: 도메인과 암호를 먼저 정하고 VLAN을 만든다. 도메인 이름을 바꾸면 리비전이 0으로 돌아가므로 VLAN은 도메인을 정한 뒤에 만든다.

```
SW-CORE(config)#vtp mode server
Device mode already VTP SERVER.
SW-CORE(config)#vtp domain NURI-HQ
Changing VTP domain name from NULL to NURI-HQ
SW-CORE(config)#vtp password vtpKey26
Setting device VLAN database password to vtpKey26
...
VTP Domain Name                 : NURI-HQ
...
VTP Operating Mode                : Server
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 8
Configuration Revision            : 6
```

server가 기본값이라 `vtp mode server`는 `already`로 답한다. 리비전이 6이 되었다. 시뮬레이터는 VLAN 생성과 이름 붙이기를 각각 한 번의 변경으로 세어 VLAN 세 개에 6을 올린다.

3. SW-ACC1을 도메인에 넣는다.

**C4-44.** SW-ACC1 콘솔
```ios
SW-ACC1> enable
SW-ACC1# show vtp status
```
- 목적: 아무것도 설정하지 않은 client의 상태를 본다.

```
VTP Domain Name                 : NURI-HQ
...
VTP Operating Mode                : Client
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 5
Configuration Revision            : 0
```

도메인 이름은 SW-CORE의 광고에서 받아 `NURI-HQ`가 되었지만 VLAN 수는 5, 리비전은 0이다. 암호가 없어서 광고를 반영하지 않았다.

**C4-45.** SW-ACC1 콘솔, 특권 EXEC 모드
```ios
SW-ACC1# configure terminal
SW-ACC1(config)# vlan 30
SW-ACC1(config)# vtp domain NURI-HQ
SW-ACC1(config)# vtp password vtpKey26
SW-ACC1(config)# end
SW-ACC1# show vtp status
SW-ACC1# show vlan brief
```
- 목적: client에서 VLAN을 만들 수 없는 것을 본 뒤 도메인과 암호를 맞춘다.

```
SW-ACC1(config)#vlan 30
VTP VLAN configuration not allowed when device is in CLIENT mode.
SW-ACC1(config)#vtp domain NURI-HQ
Domain name already set to NURI-HQ.
SW-ACC1(config)#vtp password vtpKey26
Setting device VLAN database password to vtpKey26
...
Number of existing VLANs          : 8
Configuration Revision            : 6
...
10   SALES                            active    Fa0/1
20   DEV                              active    Fa0/2
99   MGMT                             active    
```

암호가 맞자 리비전 6의 VLAN 목록을 받았다. 설치 업체가 지정해 둔 Fa0/1·Fa0/2가 VLAN이 생기면서 활성이 되어 `show vlan brief`에 나온다.

4. SW-TEST를 transparent로 두고 지나갈 VLAN과 로컬 VLAN을 만든다.

**C4-46.** SW-TEST 콘솔
```ios
SW-TEST> enable
SW-TEST# configure terminal
SW-TEST(config)# vtp mode transparent
SW-TEST(config)# vtp domain NURI-HQ
SW-TEST(config)# vtp password vtpKey26
SW-TEST(config)# end
SW-TEST# show vtp status
```
- 목적: SW-TEST가 광고를 전달하되 반영하지 않게 한다.

```
SW-TEST(config)#vtp mode transparent
Setting device to VTP TRANSPARENT mode.
...
VTP Operating Mode                : Transparent
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 5
Configuration Revision            : 0
```

transparent는 받은 광고를 반영하지 않으므로 VLAN 수가 5로 남는다. SW-ACC2로 가는 VLAN 10·20·99 프레임이 SW-TEST의 트렁크를 지나려면 SW-TEST에도 그 VLAN이 있어야 한다. 직접 만든다.

**C4-47.** SW-TEST 콘솔, 특권 EXEC 모드
```ios
SW-TEST# configure terminal
SW-TEST(config)# vlan 10
SW-TEST(config-vlan)# name SALES
SW-TEST(config-vlan)# vlan 20
SW-TEST(config-vlan)# name DEV
SW-TEST(config-vlan)# vlan 99
SW-TEST(config-vlan)# name MGMT
SW-TEST(config-vlan)# vlan 900
SW-TEST(config-vlan)# name TESTBED
SW-TEST(config-vlan)# interface FastEthernet0/10
SW-TEST(config-if)# switchport mode access
SW-TEST(config-if)# switchport access vlan 900
SW-TEST(config-if)# end
SW-TEST# show vlan brief
```
- 목적: 지나갈 VLAN 10·20·99와 시험 장비용 로컬 VLAN 900을 만들고 Fa0/10을 VLAN 900에 넣는다. VLAN 설정 모드에서 `interface`를 치면 인터페이스 설정 모드로 옮겨 간다.

```
10   SALES                            active    
20   DEV                              active    
99   MGMT                             active    
900  TESTBED                          active    Fa0/10
```

5. SW-ACC2를 도메인에 넣는다.

**C4-48.** SW-ACC2 콘솔
```ios
SW-ACC2> enable
SW-ACC2# configure terminal
SW-ACC2(config)# vtp domain NURI-HQ
SW-ACC2(config)# vtp password vtpKey26
SW-ACC2(config)# end
SW-ACC2# show vlan brief
SW-ACC2# show vtp password
```
- 목적: transparent 너머의 client가 SW-CORE의 VLAN을 받는지 확인한다.

```
10   SALES                            active    Fa0/1
20   DEV                              active    Fa0/2
99   MGMT                             active    
...
SW-ACC2#show vtp password
VTP Password: vtpKey26
```

SW-TEST가 광고를 전달해 SW-ACC2도 VLAN 10·20·99를 받았다. `show vtp password`는 설정된 VTP 암호를 보인다.

**C4-49.** SW-CORE 콘솔, 특권 EXEC 모드
```ios
SW-CORE# show vlan brief
```
- 목적: SW-TEST의 로컬 VLAN 900이 SW-CORE로 퍼지지 않았는지 확인한다.

```
10   SALES                            active    
20   DEV                              active    
99   MGMT                             active    
1002 fddi-default                     active    
```

VLAN 900이 없다. transparent 스위치는 자기 VLAN을 광고하지 않는다.

6. 준비 없이 SW-NEW를 연결하면 어떻게 되는지 확인한다. 이 단계는 결과를 본 뒤 랩을 다시 불러와야 한다.

**C4-50.** SW-ACC2 콘솔, 특권 EXEC 모드(C4-48까지 마친 상태)
```ios
SW-ACC2# configure terminal
SW-ACC2(config)# interface GigabitEthernet0/2
SW-ACC2(config-if)# no shutdown
SW-ACC2(config-if)# end
```
- 목적: 리비전 22의 SW-NEW를 준비 없이 도메인에 연결한다. 이어서 SW-CORE에서 `show vtp status`와 `show vlan brief`, PC-11에서 `ping 10.20.10.21`을 친다.

```
VTP Operating Mode                : Server
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 7
Configuration Revision            : 22
...
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
...
610  OLD-POS                          active    
620  OLD-CCTV                         active    
...
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

server인 SW-CORE의 리비전이 22가 되고 VLAN 10·20·99가 사라졌다. 그 자리에 SW-NEW의 610·620이 들어왔다. SW-ACC1·SW-ACC2도 같은 목록으로 바뀌어 VLAN 10·20의 PC 포트가 비활성이 된다. PC-11과 PC-21 사이 ping도 끊겼다. 확인했으면 랩을 다시 불러온 뒤 `examples/ch04/`의 `C04-43`·`C04-45`·`C04-46`·`C04-48` 파일을 각 스위치 콘솔에 붙여 넣어 C4-49까지의 상태로 되돌린다.

7. SW-NEW의 리비전을 0으로 만들고 client로 바꾼다. SW-ACC2 Gi0/2는 아직 shutdown이다.

**C4-51.** SW-NEW 콘솔
```ios
SW-NEW> enable
SW-NEW# configure terminal
SW-NEW(config)# vtp mode transparent
SW-NEW(config)# end
SW-NEW# show vtp status
```
- 목적: transparent로 바꿔 리비전을 0으로 만든다.

```
SW-NEW(config)#vtp mode transparent
Setting device to VTP TRANSPARENT mode.
...
VTP Operating Mode                : Transparent
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 7
Configuration Revision            : 0
```

**C4-52.** SW-NEW 콘솔, 특권 EXEC 모드
```ios
SW-NEW# configure terminal
SW-NEW(config)# interface FastEthernet0/1
SW-NEW(config-if)# switchport access vlan 10
SW-NEW(config-if)# exit
SW-NEW(config)# vtp mode client
SW-NEW(config)# end
```
- 목적: PC-31 포트를 VLAN 10에 넣고 client로 바꾼다. client에서는 VLAN을 만들 수 없으므로 포트 배정은 transparent일 때 한다.

```
SW-NEW(config-if)#switchport access vlan 10
% Access VLAN does not exist. Creating vlan 10
SW-NEW(config-if)#exit
SW-NEW(config)#vtp mode client
Setting device to VTP CLIENT mode.
```

VLAN 10이 없어서 IOS가 `VLAN0010`이라는 이름으로 만든다. 이 VLAN과 610·620은 SW-NEW가 도메인에 들어가면 SW-CORE의 목록으로 바뀐다. client로 바꿔도 리비전은 0이다.

8. SW-ACC2 Gi0/2를 열고 결과를 확인한다.

**C4-53.** SW-ACC2 콘솔, 특권 EXEC 모드
```ios
SW-ACC2# configure terminal
SW-ACC2(config)# interface GigabitEthernet0/2
SW-ACC2(config-if)# no shutdown
SW-ACC2(config-if)# end
```
- 목적: 준비를 마친 SW-NEW를 도메인에 연결한다.

**C4-54.** SW-NEW 콘솔, 특권 EXEC 모드
```ios
SW-NEW# show vtp status
SW-NEW# show vlan brief
```
- 목적: SW-NEW가 도메인의 VLAN 목록을 받았는지 확인한다.

```
VTP Operating Mode                : Client
Maximum VLANs supported locally   : 255
Number of existing VLANs          : 8
Configuration Revision            : 6
...
10   SALES                            active    Fa0/1
20   DEV                              active    
99   MGMT                             active    
```

리비전 0의 SW-NEW가 리비전 6의 광고를 받아 VLAN 목록을 바꿨다. VLAN 10의 이름이 `SALES`가 되고 610·620은 사라졌다. C4-50과 반대 방향으로 목록이 덮어써졌다.

9. 통신을 확인한다.

**C4-55.** PC-11 명령 프롬프트
```cmd
C:\> ping 10.20.10.21
```
- 목적: SW-ACC1의 VLAN 10에서 SW-TEST를 지나 SW-ACC2의 VLAN 10으로 ping한다.

```
Reply from 10.20.10.21: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C4-56.** PC-12 명령 프롬프트
```cmd
C:\> ping 10.20.20.22
```
- 목적: VLAN 20도 같은 경로로 통신되는지 본다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C4-57.** PC-31 명령 프롬프트
```cmd
C:\> ping 10.20.10.11
```
- 목적: 새로 넣은 SW-NEW의 PC가 SW-ACC1의 PC-11과 통신되는지 본다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

「채점」을 누르면 18개 항목이 통과하고 `26 / 26점 (100%)`이 나온다.

![화면 4-8](images/ch04/screen-04-08.png)

**화면 4-8.** na-04c 채점 결과. 다섯 대의 VTP 모드, VLAN 900·610·620이 SW-CORE에 없는 것, SW-NEW의 client 전환까지 통과했다. 목록은 아래로 두 항목(PC-12 → PC-22, PC-31 → PC-11)이 더 있다.
<!-- 촬영: na-04c 정답 적용 뒤 채점. shots/ch04.json 04-08 -->

#### 결과가 다를 때

- client의 리비전이 0에 머문다: `show vtp password`로 암호를 비교한다. 도메인 이름은 광고에서 받아 오지만 암호는 받아 오지 않는다.
- SW-ACC2가 VLAN을 받지 못한다: SW-TEST의 `show vtp status`에서 도메인 이름이 `NURI-HQ`인지 본다. 버전 1의 transparent는 도메인 이름이 같은 광고만 전달한다.
- SW-ACC2의 PC는 VLAN을 받았는데 ping이 실패한다: SW-TEST에 VLAN 10·20이 있는지 본다. transparent 스위치에 없는 VLAN의 프레임은 그 스위치를 지나가지 못한다.
- SW-NEW를 연결했더니 VLAN이 바뀌었다: C4-50의 상황이다. SW-CORE에서 VLAN 10·20·99를 다시 만들면 리비전이 28이 되어 도메인으로 다시 퍼진다. 다만 610·620도 목록에 남아 따로 지워야 한다. 실습에서는 랩을 다시 불러온다.

#### 원상복구

랩을 다시 불러온다.

## 4.6 누리마켓 본사 VLAN 정리

본사 층 스위치의 VLAN과 포트 배정을 다음 표로 정한다. 4장 이후 새로 만드는 랩은 이 배정을 쓴다(na-04b가 첫 랩이다). 서브넷은 SERIES의 주소 계획대로 `10.20.v.0/24`(v = VLAN 번호)이고 게이트웨이는 `.1`이다.

**표 4-7.** 누리마켓 본사 VLAN 계획.

| VLAN | 이름 | 서브넷 | 층 스위치 포트 | 비고 |
|---|---|---|---|---|
| 10 | SALES | 10.20.10.0/24 | Fa0/1~6 | 영업 |
| 20 | DEV | 10.20.20.0/24 | Fa0/7~12 | 개발 |
| 30 | ADMIN | 10.20.30.0/24 | Fa0/13~18 | 경영지원 |
| 40 | GUEST | 10.20.40.0/24 | 8장에서 정함 | 손님 무선, 8장에서 AP를 붙인다 |
| 99 | MGMT | 10.20.99.0/24 | 없음(SVI만) | 스위치 관리. 층 스위치 `.11`·`.12` |
| 999 | NATIVE | 없음 | 없음 | 트렁크 native 전용 |
| - | - | - | Gi0/1·Gi0/2 | 트렁크. trunk 고정, `nonegotiate`, native 999, 허용 10,20,30,40,99 |

5장에서 분배 스위치 `HQ-D1`이 들어오면 층 스위치의 Gi0/1이 HQ-D1로 가는 트렁크가 된다. HQ-D1은 VLAN 10·20·30·40의 게이트웨이 `.1`을 가진다. 표 4-7은 바꾸지 않고 쓴다. 음성 VLAN은 NB 9장에서 더한다.

## 4.7 실제 장비와의 차이

- native VLAN 불일치: 시뮬레이터는 양 끝의 native가 다르면 VLAN 1과 VLAN 999의 프레임이 섞여 통신된다. 실제 Cisco 스위치는 PVST+가 상대의 BPDU로 불일치를 찾아 `%SPANTREE-2-RECV_PVID_ERR` 등을 남기고 해당 VLAN에서 포트를 막는다(PVID inconsistent). 시뮬레이터의 `show interfaces trunk` 네 번째 묶음에는 막힌 VLAN이 빠지지 않는다.
- `%CDP-4-NATIVE_VLAN_MISMATCH`는 불일치가 생길 때 한 번 기록된다. 실제 장비는 CDP 메시지를 받을 때마다(기본 60초) 되풀이해 기록한다. 줄 앞에는 시각이 붙는다.
- DTP·VTP 광고는 설정을 바꾸는 즉시 계산되고 시뮬레이션 모드의 이벤트로 나오지 않는다.
- 음성 VLAN을 넣은 포트를 시뮬레이터는 `show vlan brief`의 데이터 VLAN 줄에만 보인다. 실제 장비가 음성 VLAN 줄에도 보이는지는 Cisco 문서로 확인하지 못했다. 음성 VLAN은 `show interfaces <포트> switchport`의 `Voice VLAN` 줄로 확인한다.
- `show vtp status`의 `Configuration last modified by`와 `Local updater ID`는 고정 문구이고 `MD5 digest` 줄이 없다. `VTP Pruning Mode`는 항상 `Disabled`이고 VTP pruning은 없다. `vtp version 3`은 받아들이지만 버전 3의 동작은 없다.
- 시뮬레이터는 VLAN 생성과 이름 붙이기를 각각 한 번의 변경으로 세어 리비전을 올린다. 실제 장비가 리비전을 올리는 단위는 VLAN 설정 모드를 빠져나갈 때의 변경 묶음이어서 값이 다를 수 있다. 절차와 판단(큰 리비전이 이긴다, transparent로 0이 된다)은 같다.

## 4.8 정리

- VLAN은 스위치 포트를 번호로 묶어 브로드캐스트 도메인을 나눈다. `vlan`·`name`으로 만들고 `switchport mode access`·`switchport access vlan`으로 포트를 넣은 뒤 `show vlan brief`로 확인했다. 지운 VLAN을 가리키는 포트는 `(Inactive)`가 되어 목록에서 빠졌다(표 4-1, 표 4-2).
- 트렁크는 802.1Q 태그(TPID `0x8100`, VID 12비트)로 여러 VLAN을 나른다. 시뮬레이션 모드에서 AS1 → DS1 구간의 프레임에 `802.1Q 태그 VLAN 20`이 붙고 액세스 포트로 나갈 때 떨어지는 것을 보았다(도식 4-3, 화면 4-3).
- 양 끝 `dynamic auto`는 트렁크가 되지 않았다. 한쪽을 trunk로 고정하면 auto 쪽이 따라왔고 `nonegotiate`를 걸면 auto 쪽이 액세스로 돌아갔다(표 4-4). 트렁크는 양 끝을 trunk로 고정하고 협상을 끈다.
- native VLAN이 다르면 태그 없는 프레임이 다른 VLAN으로 들어간다. `%CDP-4-NATIVE_VLAN_MISMATCH`로 찾고 양 끝을 999로 맞췄다. 허용 목록은 운영 중에 `add`·`remove`로 바꾼다(표 4-5).
- VTP는 리비전이 큰 쪽의 VLAN 목록으로 도메인 전체를 바꾼다. 리비전 22의 SW-NEW를 준비 없이 연결하면 SW-CORE의 VLAN이 사라지는 것을 보았다. 그 뒤 transparent로 리비전을 0으로 만든 뒤 client로 넣었다(표 4-6). 남긴 기록: DS1 트렁크 표, 불일치 로그 줄, SW-NEW의 리비전 22 → 0 → 6.

## 4.9 확인 문제

1. 한쪽 포트가 `dynamic desirable`, 다른 쪽이 `dynamic auto`이면 링크는 트렁크가 되는가? 한쪽이 `trunk`에 `nonegotiate`, 다른 쪽이 `dynamic auto`이면?
2. `show interfaces trunk`에서 `Vlans allowed on trunk`는 `1-4094`인데 `Vlans allowed and active in management domain`에 20이 없다. 가능한 원인은 무엇인가?
3. 트렁크 양 끝의 native VLAN이 1과 99로 다르다. 어느 VLAN의 PC끼리 통신이 섞이는가?
4. 새 스위치의 `show vtp status`에서 리비전이 30이고 도메인의 server는 12이다. 준비 없이 연결하면 무슨 일이 생기는가? 연결하기 전에 할 두 단계는 무엇인가?
5. 액세스 포트에 `switchport access vlan 50`을 넣었는데 `show vlan brief`에 그 포트가 보이지 않는다. 확인할 명령과 원인은 무엇인가?
6. 허용 VLAN이 10,20,30인 운영 중 트렁크에 VLAN 40을 더하려고 `switchport trunk allowed vlan 40`을 쳤다. 결과는 어떻게 되는가? 쳐야 했던 명령은 무엇인가?

### 답

1. 된다(desirable이 요청하고 auto가 응한다). 두 번째는 되지 않는다. nonegotiate 쪽이 DTP를 보내지 않아 auto 쪽이 액세스로 남는다.
2. 그 스위치에 VLAN 20이 없다(만들지 않았거나 VTP client가 받지 못했다). `show vlan brief`로 확인한다.
3. 한쪽의 VLAN 1과 다른 쪽의 VLAN 99. 태그 없이 나간 native 프레임이 상대의 native VLAN으로 들어간다.
4. 리비전 30의 VLAN 목록이 server를 포함한 도메인 전체를 덮어쓴다. 그 목록에 없는 VLAN의 포트는 비활성이 된다. 새 스위치를 `vtp mode transparent`로 바꿔 리비전을 0으로 만든 뒤 `vtp mode client`로 바꾸고 연결한다.
5. `show interfaces <포트> switchport`의 `Access Mode VLAN`. `50 (Inactive)`이면 VLAN 50이 없다(VTP client라서 만들어지지 않았거나 지워졌다). 트렁크로 동작하는 포트도 목록에 없다.
6. 허용 목록이 40 하나로 바뀌어 VLAN 10·20·30이 끊긴다. `switchport trunk allowed vlan add 40`을 쳐야 했다.

## 참고 자료

- [1] IEEE 802.1Q, Bridges and Bridged Networks. https://standards.ieee.org/ieee/802.1Q/10323/
- [2] IEEE 802.1 Working Group. https://1.ieee802.org/
- [3] Cisco, "Understand VLAN Trunk Protocol (VTP)". https://www.cisco.com/c/en/us/support/docs/lan-switching/vtp/10558-21.html
- [4] Cisco, "Spanning Tree PVID- and Type-Inconsistencies". https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24063-pvid-inconsistency-24063.html
- [5] Cisco, Catalyst 2960 Series Switches 설치·설정 안내서 목록(VLAN·VTP 장). https://www.cisco.com/c/en/us/support/switches/catalyst-2960-series-switches/products-installation-and-configuration-guides-list.html

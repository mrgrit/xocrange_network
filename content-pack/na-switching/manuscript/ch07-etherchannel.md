# 7장. EtherChannel

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 3d22508). 화면 촬영 반영.

6장에서 누리마켓 본사의 두 분배 스위치 `HQ-D1`·`HQ-D2`를 Fa0/23 한 가닥으로 잇고 STP 비용을 맞췄다. 분배 스위치 사이로 VLAN 30·40의 트래픽과 VLAN 99 관리 트래픽이 모이면서 100 Mbps 한 가닥이 모자라게 되었다. 협력업체가 Fa0/24에 케이블을 한 가닥 더 깔았다. STP는 같은 두 스위치 사이의 두 번째 링크를 루프로 보고 막으므로 케이블만 늘려서는 대역폭이 늘지 않는다. 두 스위치 사이에 깐 링크 여러 개를 모두 쓰려면 어떻게 묶고 묶음이 제대로 되었는지 무엇으로 확인하는가?

## 학습 목표

1. 병렬 링크가 STP 때문에 하나만 쓰이는 이유를 6장의 포트 역할로 설명하고 링크 묶음이 이를 어떻게 해결하는지 말한다.
2. LACP(active·passive)와 PAgP(desirable·auto), `on` 모드의 조합마다 묶음이 생기는지 예측한다.
3. 멤버 포트에 `channel-group`을 설정하고 트렁크 설정은 Port-channel 인터페이스에서 한다.
4. `show etherchannel summary`의 플래그(S, U, D, P, I, s)를 읽어 묶음 상태와 실패 원인을 판단한다.
5. 묶은 뒤 STP가 Port-channel을 포트 하나로 보고 비용이 바뀌는 것을 확인한 뒤 Port-channel에 비용을 다시 준다.

![도식 7-1](images/ch07/diagram-07-01.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-01.mmd -->

**도식 7-1.** 7장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 스위치 창의 콘솔, PC 창의 「명령 프롬프트」 탭, 상단의 「시뮬레이션」 |
| 선행 조건 | 1~6장. 4장의 트렁크와 허용 VLAN, 6장의 루트 포트·대체 포트와 `spanning-tree cost` |
| 실습 랩 | `NA 7-1 — LACP·PAgP 이더채널`(na-07a-etherchannel), `NA 7-2 — 분배 스위치 사이 묶음 고치기`(na-07b-channel-mismatch) |
| 완료 기준 | 묶음 양 끝이 `Po1(SU)`, 멤버가 `(P)`로 보이고 `show interfaces trunk`에 멤버 대신 `Po1`이 trunking으로 나온다. 두 랩 채점 100%(22/22, 18/18점) |
| 남길 기록 | 표 7-2(모드 조합 결과)를 채운 것, `HQ-D1`·`HQ-D2`의 불일치 상태 `show etherchannel summary` 줄, 비용을 주기 전후의 `HQ-D2` VLAN 10 루트 포트와 `Po1` 비용 |
| 원상복구 | 랩 다시 불러오기. 8장은 새 랩으로 시작한다. 10장 종합 평가가 na-07b의 끝 상태를 요구사항으로 다시 만든다 |

## 7.1 병렬 링크와 STP

두 스위치 사이를 케이블 두 가닥으로 이으면 두 스위치를 지나는 고리가 하나 생긴다. 6장에서 본 2계층 루프와 같은 구조이다. STP는 링크마다 지정 포트를 하나 정한다. 루트가 아닌 스위치에서는 루트까지 비용이 가장 낮은 포트 하나를 루트 포트로 둔다. 같은 스위치로 가는 두 번째 포트는 루트 경로 비용과 상대 브리지 ID가 같으면 상대 포트 ID에서 져서 대체(Altn) 포트가 되고 막힌다(BLK). 링크를 두 가닥 깔아도 프레임은 한 가닥으로만 다닌다. 막힌 포트는 쓰던 링크가 끊길 때를 대비한 예비이다.

EtherChannel은 물리 링크 여러 개를 논리 링크 하나로 묶는 기능이다. 묶인 논리 인터페이스를 Port-channel, 그 아래에 묶인 물리 포트를 멤버 포트라 한다. STP·트렁크·MAC 주소 표는 멤버 포트 대신 Port-channel 하나를 포트로 다룬다. STP가 보는 포트가 하나이므로 막을 포트가 없다. 프레임은 멤버 가운데 하나를 골라 나간다(7.5). 멤버 하나가 끊기면 나머지 멤버로 계속 전달하고 Port-channel은 내려가지 않는다. 표준 이름은 링크 집성(Link Aggregation)이고 IEEE 802.1AX(옛 802.3ad)에 정의되어 있다[1]. EtherChannel은 Cisco가 쓰는 이름이다.

### 시뮬레이터에서 직접 확인

랩 `NA 7-1 — LACP·PAgP 이더채널`을 연다. 분배 스위치 HUB 아래에 1층 스위치 LIB-SW와 2층 스위치 GYM-SW가 있고 층마다 케이블이 두 가닥이다. 이 상태가 실습 7-1(7.3)의 시작 상태이므로 여기서는 보기만 하고 설정은 바꾸지 않는다.

**C7-01.** HUB 콘솔
```ios
HUB> enable
HUB# show cdp neighbors
```
- 목적: HUB의 어느 포트가 어느 스위치의 어느 포트와 이어졌는지 본다.

```
Device ID    Local Intrfce   Holdtme    Capability   Platform    Port ID
LIB-SW       Fa0/21          171        S            L2SW        Fa0/21
LIB-SW       Fa0/22          171        S            L2SW        Fa0/22
GYM-SW       Fa0/23          171        S            L2SW        Fa0/23
GYM-SW       Fa0/24          171        S            L2SW        Fa0/24

Total cdp entries displayed : 4
```

`Device ID`가 같은 줄이 둘씩 있다. HUB Fa0/21·Fa0/22는 LIB-SW Fa0/21·Fa0/22와, HUB Fa0/23·Fa0/24는 GYM-SW Fa0/23·Fa0/24와 이어져 있다. 스위치 사이 포트는 아직 설정하지 않아 4장에서 본 `dynamic auto`끼리 액세스 포트(VLAN 1)로 동작한다. 그래서 STP는 VLAN 1에서 본다.

**C7-02.** LIB-SW 콘솔
```ios
LIB-SW> enable
LIB-SW# show spanning-tree vlan 1
```
- 목적: 두 가닥 가운데 어느 포트가 막혔는지 본다.

```
VLAN0001
  Spanning tree enabled protocol ieee
  Root ID    Priority    32769
             Address     0006.79a4.f000
             Cost        19
             Port        21(FastEthernet0/21)
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/21           Root FWD 19        128.21   P2p
Fa0/22           Altn BLK 19        128.22   P2p
```

![화면 7-1](images/ch07/screen-07-01.png)

**화면 7-1.** 묶기 전 LIB-SW의 `show spanning-tree vlan 1`. HUB로 가는 두 포트 가운데 Fa0/22가 `Altn BLK`이다.
<!-- 촬영: na-07a 처음 상태, LIB-SW show spanning-tree vlan 1. shots/ch07.json 07-01 -->

루트 브리지는 MAC 주소가 가장 낮은 HUB(`0006.79a4.f000`)이다. LIB-SW에서 HUB로 가는 길은 Fa0/21과 Fa0/22 두 가지이고 비용이 모두 19이다. 비용과 상대 브리지 ID가 같으므로 상대 포트 ID가 작은 Fa0/21 쪽이 루트 포트가 되고 Fa0/22는 대체 포트로 막혔다. GYM-SW에서도 Fa0/24가 같은 이유로 막혀 있다. 두 가닥을 묶으면 STP가 보는 포트가 하나가 된다(도식 7-2).

![도식 7-2](images/ch07/diagram-07-02.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-02.mmd -->

**도식 7-2.** 묶기 전과 묶은 뒤 STP가 보는 포트. 묶기 전에는 Fa0/22가 막힌다. 묶은 뒤에는 Po1 하나만 남는다.

## 7.2 LACP와 PAgP

멤버 포트를 묶으려면 양 끝 스위치가 같은 링크들을 같은 묶음에 넣었는지 서로 확인해야 한다. 한쪽만 묶고 다른 쪽은 포트를 따로 쓰면, 묶은 쪽은 링크 두 가닥을 포트 하나로 보지만 상대는 포트 둘로 보아 루프와 프레임 중복이 생길 수 있다. 이 확인을 맡는 협상 프로토콜이 두 가지 있다.

LACP(Link Aggregation Control Protocol)는 IEEE 802.1AX에 정의된 표준 프로토콜이다. 제조사가 다른 장비 사이에서도 쓸 수 있다. PAgP(Port Aggregation Protocol)는 Cisco 전용 프로토콜이다. 두 프로토콜 모두 멤버 포트마다 제어 메시지를 주고받아 상대가 같은 장비의 같은 묶음인지 확인한 뒤에 포트를 묶는다.

**표 7-1.** LACP와 PAgP.

| 구분 | LACP | PAgP |
|---|---|---|
| 정의 | IEEE 802.1AX(옛 802.3ad) | Cisco 전용 |
| 협상을 시작하는 모드 | `active` | `desirable` |
| 응답만 하는 모드 | `passive` | `auto` |
| 다른 제조사 장비와 | 묶을 수 있다 | 묶을 수 없다 |
| `show etherchannel summary`의 `Protocol` 칸 | `LACP` | `PAgP` |

`active`와 `desirable`은 상대가 무엇이든 먼저 제어 메시지를 보낸다. `passive`와 `auto`는 상대의 메시지를 받았을 때만 응답한다. 양쪽이 모두 응답만 하는 모드이면 아무도 먼저 보내지 않아 묶음이 생기지 않는다. `on`은 협상 없이 묶는 모드이다. 제어 메시지를 보내지도 받지도 않으므로 상대도 `on`이어야 한다.

다음 표는 na-07a의 HUB Fa0/21·Fa0/22와 LIB-SW Fa0/21·Fa0/22에 모드 25가지 조합을 넣고 양쪽의 `show etherchannel summary`를 읽어 만들었다. 칸에는 HUB 쪽 결과를 먼저, LIB-SW 쪽 결과를 뒤에 적었다.

**표 7-2.** 모드 조합별 묶음 결과(시뮬레이터 실측, 왼쪽 열 HUB / 위쪽 행 LIB-SW).

| HUB \ LIB-SW | `on` | `active` | `passive` | `desirable` | `auto` |
|---|---|---|---|---|---|
| `on` | 묶임 P / P | 안 됨 s / I | 안 됨 s / I | 안 됨 s / I | 안 됨 s / I |
| `active` | 안 됨 I / s | 묶임 P / P | 묶임 P / P | 안 됨 I / I | 안 됨 I / I |
| `passive` | 안 됨 I / s | 묶임 P / P | 안 됨 I / I | 안 됨 I / I | 안 됨 I / I |
| `desirable` | 안 됨 I / s | 안 됨 I / I | 안 됨 I / I | 묶임 P / P | 묶임 P / P |
| `auto` | 안 됨 I / s | 안 됨 I / I | 안 됨 I / I | 묶임 P / P | 안 됨 I / I |

묶이는 조합은 다섯 가지이다. `on`–`on`, `active`–`active`, `active`–`passive`, `desirable`–`desirable`, `desirable`–`auto`. LACP와 PAgP는 서로 메시지를 알아듣지 못하므로 섞으면 묶이지 않는다. `passive`–`passive`와 `auto`–`auto`는 양쪽 모두 상대를 기다리기만 해서 묶이지 않는다. 묶이지 않은 협상 모드 포트는 `I`(개별 포트)로 남아 보통 포트로 프레임을 나른다. 시뮬레이터는 `on` 포트의 상대가 협상 모드이면 `on` 쪽 멤버를 `s`(일시 중단)로 두고 링크를 내린다. 실제 장비의 동작은 7.6에 적었다. 플래그의 뜻은 7.4에서 읽는다.

현장에서는 LACP를 쓴다. 표준이라 서버·방화벽·다른 제조사 스위치와도 묶인다. 협상하므로 반대편 설정이 빠지거나 다른 장비로 잘못 이어졌을 때 포트를 묶지 않는다. `on`은 상대가 협상을 하지 못하는 장비일 때만 쓴다. 누리마켓은 묶음을 LACP로 협상하는 것을 기준으로 정했다. 양 끝을 모두 `active`로 두거나 한쪽 `active`, 다른 쪽 `passive`로 둔다.

## 7.3 묶고 그 위에 트렁크

멤버 포트는 인터페이스 설정 모드에서 `channel-group <번호> mode <모드>`로 묶음에 넣는다. 번호는 Port-channel 인터페이스의 번호이다. 이 번호의 Port-channel이 없으면 IOS가 `interface Port-channel<번호>`를 만들고 `Creating a port-channel interface Port-channel 1` 메시지를 낸다. 번호는 그 스위치 안에서만 쓰인다. 양 끝 번호가 달라도 묶인다. 관리하기 쉽도록 양 끝에 같은 번호를 쓴다.

멤버 포트 여러 개에 같은 명령을 넣을 때는 4장에서 쓴 `interface range`를 쓴다. 프롬프트는 `(config-if-range)#`이다.

![도식 7-3](images/ch07/diagram-07-03.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-03.mmd -->

**도식 7-3.** Port-channel과 멤버 포트. 멤버에는 `channel-group`만, Port-channel에는 트렁크 설정을 넣는다.

묶은 뒤 트렁크·native VLAN·허용 VLAN은 `interface port-channel <번호>`에서 설정한다. 실제 장비는 Port-channel에 넣은 설정을 모든 멤버 포트에 복사한다. 멤버 포트 하나에만 설정을 넣으면 그 포트만 바뀐다. 그 결과 멤버 사이 설정이 달라지면 그 포트는 묶음에서 빠진다. 실제 장비가 멤버 사이에 같아야 한다고 검사하는 값은 다음과 같다.

**표 7-3.** 멤버 포트 사이에 같아야 하는 설정(Cisco Catalyst 2960-X 설정 안내서 [3]).

| 설정 | 조건 |
|---|---|
| 속도와 이중(duplex) | 모든 멤버가 같은 속도·같은 이중 모드 |
| 액세스·트렁크 | 모두 같은 액세스 VLAN이거나 모두 트렁크 |
| 트렁크 캡슐화 | 모두 같은 방식(802.1Q) |
| 허용 VLAN | 트렁크면 모든 멤버의 허용 VLAN 범위가 같음 |
| native VLAN | 모든 멤버가 같음. 다르면 묶이지 않음 |

시뮬레이터도 이 값을 검사한다. 멤버의 액세스·트렁크 설정, 액세스 VLAN, native VLAN, 허용 VLAN을 Port-channel과 비교하고, 속도·이중은 다른 멤버와 비교한다. 다른 멤버는 묶지 않고 `show etherchannel summary`에 `(s)`(suspended)로 보인다. LACP·PAgP로 협상하던 상대 쪽 포트는 묶을 짝이 없어 `(I)`가 된다. 설정을 Port-channel에서 하는 습관을 들이면 멤버 사이 설정이 어긋날 일이 적다.

### 실습 7-1. LACP·PAgP 이더채널과 Port-channel 트렁크 (약 40분)

- 목표: HUB–LIB-SW 두 가닥을 LACP로, HUB–GYM-SW 두 가닥을 PAgP로 묶고 네 Port-channel을 VLAN 10·20만 나르는 트렁크로 만든다.
- 랩: `NA 7-1 — LACP·PAgP 이더채널`(7.1에서 연 상태에서 이어서)
- 예제: `examples/ch07/`

과제 창의 묶음 계획은 다음과 같다. VLAN 10(SALES)·20(DEV)과 PC 포트는 이미 설정되어 있다.

**표 7-4.** na-07a의 묶음 계획.

| 묶음 | 포트 | 프로토콜과 모드 |
|---|---|---|
| Port-channel 1 | HUB Fa0/21-22 ↔ LIB-SW Fa0/21-22 | LACP. HUB `active`, LIB-SW `passive` |
| Port-channel 2 | HUB Fa0/23-24 ↔ GYM-SW Fa0/23-24 | PAgP. HUB `desirable`, GYM-SW `auto` |

PC는 LIB-T 10.20.10.11·GYM-T 10.20.10.12(VLAN 10), LIB-S 10.20.20.11·GYM-S 10.20.20.12(VLAN 20)이다.

1. HUB 쪽 Fa0/21·Fa0/22를 LACP `active`로 묶음 1에 넣는다.

**C7-03.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# configure terminal
HUB(config)# interface range FastEthernet0/21 - 22
HUB(config-if-range)# channel-group 1 mode active
HUB(config-if-range)# end
```
- 목적: 두 멤버를 묶음 1에 넣는다. Port-channel 1이 없으므로 IOS가 만든다.

```
HUB(config-if-range)#channel-group 1 mode active
Creating a port-channel interface Port-channel 1
HUB(config-if-range)#end
%SYS-5-CONFIG_I: Configured from console by console
```

![화면 7-2](images/ch07/screen-07-02.png)

**화면 7-2.** `channel-group 1 mode active`를 넣은 직후 HUB 콘솔. `Creating a port-channel interface Port-channel 1`이 Port-channel 1이 만들어졌다는 메시지이다.
<!-- 촬영: na-07a HUB, C7-03. shots/ch07.json 07-02 -->

`channel-group 1 mode active`에서 `1`은 묶음 번호, `mode active`는 LACP로 협상을 먼저 시작하는 모드이다. `range`로 잡은 두 포트에 한 번에 들어갔지만 메시지는 한 줄이다. 첫 포트를 넣을 때 Port-channel 1이 만들어지고 두 번째 포트는 있는 묶음에 들어간다.

**C7-04.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# show etherchannel summary
```
- 목적: 상대 쪽을 설정하기 전 묶음 상태를 본다.

```
Group  Port-channel  Protocol    Ports
------+-------------+-----------+----------------------------------------------
1      Po1(SD)           LACP     Fa0/21(I) Fa0/22(I)
```

`show etherchannel summary`는 묶음마다 한 줄을 보인다. `Po1(SD)`의 `D`는 Port-channel이 내려가 있다는 표시이다. 멤버 뒤의 `(I)`는 개별 포트라는 표시이다. HUB가 LACP 메시지를 보내도 LIB-SW가 응답하지 않으므로 묶이지 않았다. 출력 머리의 플래그 범례와 칸의 뜻은 7.4에서 읽는다.

2. LIB-SW 쪽을 `passive`로 넣는다.

**C7-05.** LIB-SW 콘솔, 특권 EXEC 모드
```ios
LIB-SW# configure terminal
LIB-SW(config)# interface range FastEthernet0/21 - 22
LIB-SW(config-if-range)# channel-group 1 mode passive
LIB-SW(config-if-range)# end
LIB-SW# show etherchannel summary
```
- 목적: 응답 모드로 묶음 1에 넣고 묶음이 생겼는지 본다.

```
LIB-SW(config-if-range)#channel-group 1 mode passive
Creating a port-channel interface Port-channel 1
...
Group  Port-channel  Protocol    Ports
------+-------------+-----------+----------------------------------------------
1      Po1(SU)           LACP     Fa0/21(P) Fa0/22(P)
```

`Po1(SU)`는 2계층(S) Port-channel이 사용 중(U)이라는 뜻이고 멤버가 모두 `(P)`(묶임)이다. HUB의 `active`가 보낸 메시지에 LIB-SW의 `passive`가 응답해 묶음이 생겼다(표 7-2).

3. STP가 묶음을 어떻게 보는지 확인한다.

**C7-06.** LIB-SW 콘솔, 특권 EXEC 모드
```ios
LIB-SW# show spanning-tree vlan 1
```
- 목적: C7-02에서 보인 두 포트가 어떻게 바뀌었는지 본다.

```
  Root ID    Priority    32769
             Address     0006.79a4.f000
             Cost        12
             Port        65(Port-channel1)
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Po1              Root FWD 12        128.65   P2p
```

Fa0/21·Fa0/22 두 줄이 사라지고 `Po1` 한 줄이 루트 포트로 남았다. 막힌 포트가 없다. 비용이 19에서 12로 바뀐 이유는 7.5에서 다룬다.

4. HUB 쪽 Fa0/23·Fa0/24를 PAgP `desirable`로 묶음 2에 넣는다.

**C7-07.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# configure terminal
HUB(config)# interface range FastEthernet0/23 - 24
HUB(config-if-range)# channel-group 2 mode desirable
HUB(config-if-range)# end
HUB# show etherchannel summary
```
- 목적: 묶음 2를 만들고 상대를 설정하기 전 상태를 본다.

```
HUB(config-if-range)#channel-group 2 mode desirable
Creating a port-channel interface Port-channel 2
...
1      Po1(SU)           LACP     Fa0/21(P) Fa0/22(P)
2      Po2(SD)           PAgP     Fa0/23(I) Fa0/24(I)
```

`Protocol` 칸이 `PAgP`이다. 모드 이름으로 프로토콜이 정해지므로 따로 고르지 않는다(`channel-protocol` 명령은 프로토콜을 고정할 때 쓴다). GYM-SW가 응답하지 않아 아직 `(I)`이다.

5. GYM-SW 쪽을 `auto`로 넣는다.

**C7-08.** GYM-SW 콘솔
```ios
GYM-SW> enable
GYM-SW# configure terminal
GYM-SW(config)# interface range FastEthernet0/23 - 24
GYM-SW(config-if-range)# channel-group 2 mode auto
GYM-SW(config-if-range)# end
GYM-SW# show etherchannel summary
```
- 목적: 묶음 2를 완성한다.

```
2      Po2(SU)           PAgP     Fa0/23(P) Fa0/24(P)
```

6. Port-channel 1이 지금 어떤 포트로 동작하는지 본다.

**C7-09.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# show interfaces port-channel 1 switchport
```
- 목적: 묶은 직후 Port-channel의 2계층 모드를 확인한다.

```
Name: Po1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
...
Access Mode VLAN: 1 (default)
```

Port-channel 1은 처음 멤버의 설정(아무것도 넣지 않은 `dynamic auto`)을 물려받아 VLAN 1의 액세스 포트로 동작한다. 이 상태로는 VLAN 10·20이 묶음을 지나가지 못한다. 트렁크는 Port-channel에 설정한다.

7. HUB의 두 Port-channel을 트렁크로 고정하고 허용 VLAN을 10·20으로 줄인다.

**C7-10.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# configure terminal
HUB(config)# interface port-channel 1
HUB(config-if)# switchport mode trunk
HUB(config-if)# switchport trunk allowed vlan 10,20
HUB(config-if)# interface port-channel 2
HUB(config-if)# switchport mode trunk
HUB(config-if)# switchport trunk allowed vlan 10,20
HUB(config-if)# end
HUB# show interfaces trunk
```
- 목적: 두 Port-channel을 트렁크로 만들고 트렁크 표에 무엇이 나오는지 본다. `interface port-channel 1`을 치면 프롬프트가 `HUB(config-if)#`로 바뀐다.

```
Port        Mode         Encapsulation  Status        Native vlan
Po1         on           802.1q         trunking      1
Po2         on           802.1q         trunking      1

Port        Vlans allowed on trunk
Po1         10,20
Po2         10,20

Port        Vlans allowed and active in management domain
Po1         10,20
Po2         10,20

Port        Vlans in spanning tree forwarding state and not pruned
Po1         10,20
Po2         10,20
```

![화면 7-3](images/ch07/screen-07-03.png)

**화면 7-3.** HUB의 `show interfaces trunk`. 트렁크 포트가 멤버 Fa0/21~Fa0/24가 아닌 `Po1`·`Po2`로 나온다.
<!-- 촬영: na-07a 정답 적용 뒤 HUB show interfaces trunk(C7-10 직후와 같은 출력). shots/ch07.json 07-03 -->

트렁크 표의 `Port` 칸에 멤버 포트는 하나도 없고 `Po1`·`Po2`만 있다. 4장에서 읽은 네 묶음은 같은 뜻이다. `Mode on`은 trunk로 고정했다는 뜻, 허용 VLAN은 10,20이다. LIB-SW·GYM-SW 쪽 Port-channel은 아직 `dynamic auto`인데 HUB가 trunk로 고정하자 DTP 협상으로 따라와 트렁크가 되었다(4.3). 4장의 기준대로 그쪽도 고정한다.

8. Port-channel과 멤버 포트의 설정이 어디에 들어갔는지 확인한다.

**C7-11.** HUB 콘솔, 특권 EXEC 모드
```ios
HUB# show running-config interface port-channel 1
HUB# show running-config interface FastEthernet0/21
```
- 목적: 트렁크 설정과 묶음 설정이 각각 어느 인터페이스에 있는지 본다.

```
interface Port-channel1
 switchport trunk allowed vlan 10,20
 switchport mode trunk
end
...
interface FastEthernet0/21
 channel-group 1 mode active
end
```

트렁크 설정은 `interface Port-channel1`에, 묶음 설정은 멤버 `FastEthernet0/21`에 있다. 실제 장비라면 Port-channel의 `switchport` 줄이 멤버 포트에도 복사되어 보인다. 시뮬레이터는 복사하지 않고 Port-channel 설정만으로 묶음을 처리한다(7.6).

9. LIB-SW와 GYM-SW의 Port-channel도 트렁크로 고정한다.

**C7-12.** LIB-SW 콘솔, 특권 EXEC 모드
```ios
LIB-SW# configure terminal
LIB-SW(config)# interface port-channel 1
LIB-SW(config-if)# switchport mode trunk
LIB-SW(config-if)# switchport trunk allowed vlan 10,20
LIB-SW(config-if)# end
LIB-SW# show interfaces trunk
```
- 목적: LIB-SW 쪽 Po1을 트렁크로 고정한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Po1         on           802.1q         trunking      1

Port        Vlans allowed on trunk
Po1         10,20
```

**C7-13.** GYM-SW 콘솔, 특권 EXEC 모드
```ios
GYM-SW# configure terminal
GYM-SW(config)# interface port-channel 2
GYM-SW(config-if)# switchport mode trunk
GYM-SW(config-if)# switchport trunk allowed vlan 10,20
GYM-SW(config-if)# end
GYM-SW# show spanning-tree vlan 10
```
- 목적: GYM-SW 쪽 Po2를 트렁크로 고정하고 VLAN 10의 STP에서 Po2가 루트 포트인지 본다.

```
             Cost        12
             Port        66(Port-channel2)
...
Fa0/1            Desg FWD 19        128.1    P2p
Po2              Root FWD 12        128.66   P2p
```

VLAN 10에서도 GYM-SW의 루트 포트는 `Po2` 하나이다. Fa0/1은 GYM-T가 연결된 액세스 포트이다.

10. 층 사이 통신과 VLAN 분리를 확인한다.

**C7-14.** LIB-T 명령 프롬프트
```cmd
C:\> ping 10.20.10.12
C:\> ping 10.20.20.12
```
- 목적: VLAN 10의 GYM-T는 되고 VLAN 20의 GYM-S는 되지 않는 것을 확인한다.

```
C:\>ping 10.20.10.12

Pinging 10.20.10.12 with 32 bytes of data:

Reply from 10.20.10.12: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
C:\>ping 10.20.20.12

Pinging 10.20.20.12 with 32 bytes of data:

Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

**C7-15.** LIB-S 명령 프롬프트
```cmd
C:\> ping 10.20.20.12
```
- 목적: VLAN 20끼리 묶음 두 개를 지나 통신되는지 본다.

```
Reply from 10.20.20.12: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

LIB-T → GYM-T는 Po1(LIB-SW → HUB)과 Po2(HUB → GYM-SW)를 지난다. VLAN 20인 GYM-S로는 VLAN이 달라 가지 못한다. 이 랩에는 VLAN 사이를 라우팅하는 장비가 없다.

「채점」을 누르면 12개 항목이 통과하고 `22 / 22점 (100%)`이 나온다.

#### 결과가 다를 때

- 한쪽이 `Po1(SD)`이고 멤버가 `(I)`이다: 반대편에 `channel-group`을 넣지 않았거나 모드 짝이 표 7-2의 묶이지 않는 칸이다. 양쪽에서 `show running-config interface FastEthernet0/21`로 모드를 비교한다.
- `Protocol` 칸이 양쪽에서 다르다(`LACP`와 `PAgP`): 한쪽은 `active`·`passive`, 다른 쪽은 `desirable`·`auto`를 넣었다. 두 프로토콜은 섞이지 않는다.
- 묶음은 `SU`인데 ping이 실패한다: `show interfaces trunk`에 `Po1`·`Po2`가 있는지 본다. 묶은 뒤에 트렁크를 멤버 포트에만 넣으면 Port-channel은 VLAN 1의 액세스 포트로 남아 트렁크 표에 아무것도 나오지 않는다.
- `Vlans allowed on trunk`에 10이나 20이 빠져 있다: Port-channel에서 `switchport trunk allowed vlan 10,20`을 다시 넣는다.

#### 원상복구

7.4의 C7-16을 본 뒤 랩을 다시 불러온다. 다시 할 때는 `examples/ch07/`의 `C07-03`(HUB)·`C07-05`(LIB-SW)·`C07-08`(GYM-SW) 파일을 붙여 넣는다.

## 7.4 `show etherchannel summary` 읽기

`show etherchannel summary`는 앞부분에 플래그 범례를, 뒤에 묶음마다 한 줄을 보인다. 묶음 줄은 네 칸이다. `Group`은 묶음 번호, `Port-channel`은 Port-channel 이름과 그 상태 플래그, `Protocol`은 협상 프로토콜(`LACP`, `PAgP`, `on`이면 `-`), `Ports`는 멤버 포트와 멤버마다의 상태 플래그이다.

**표 7-5.** `show etherchannel summary`의 주요 플래그.

| 플래그 | 붙는 곳 | 범례 | 뜻과 다음 판단 |
|---|---|---|---|
| `S` | Port-channel | Layer2 | 2계층(스위치 포트) Port-channel |
| `R` | Port-channel | Layer3 | 3계층(라우티드) Port-channel. NA에서는 쓰지 않는다 |
| `U` | Port-channel | in use | 묶음이 동작 중. 정상이면 `SU` |
| `D` | Port-channel·멤버 | down | 내려가 있음. Port-channel이 `D`이면 묶인 멤버가 하나도 없다. 멤버가 `D`이면 링크가 끊겼거나 `shutdown` |
| `P` | 멤버 | in port-channel | 묶임. 정상 멤버 |
| `I` | 멤버 | stand-alone | 개별 포트. 협상 상대가 없어 묶이지 않고 보통 포트로 동작. 반대편 모드를 확인한다 |
| `s` | 멤버 | suspended | 일시 중단. 묶음 조건이 맞지 않아 포트를 쓰지 않음. 양쪽 모드와 설정을 비교한다 |

범례에 있는 나머지(`H`, `f`, `u`, `w`, `d`)는 이 책의 실습에 나오지 않는다. 정상인 묶음은 Port-channel이 `SU`이고 멤버가 모두 `P`이다. 실습 7-1의 끝 상태에서 HUB의 출력을 읽는다.

**C7-16.** HUB 콘솔, 특권 EXEC 모드(실습 7-1 끝 상태)
```ios
HUB# show etherchannel summary
```
- 목적: 정상인 묶음 두 개의 출력을 칸마다 읽는다.

```
Flags:  D - down        P - in port-channel
        I - stand-alone s - suspended
        H - Hot-standby (LACP only)
        R - Layer3      S - Layer2
        U - in use      f - failed to allocate aggregator
        u - unsuitable for bundling
        w - waiting to be aggregated
        d - default port


Number of channel-groups in use: 2
Number of aggregators:           2

Group  Port-channel  Protocol    Ports
------+-------------+-----------+----------------------------------------------
1      Po1(SU)           LACP     Fa0/21(P) Fa0/22(P)
2      Po2(SU)           PAgP     Fa0/23(P) Fa0/24(P)
```

![화면 7-4](images/ch07/screen-07-04.png)

**화면 7-4.** 정상인 HUB의 `show etherchannel summary`. Po1은 LACP, Po2는 PAgP이고 둘 다 `SU`, 멤버는 모두 `(P)`이다.
<!-- 촬영: na-07a 정답 적용 뒤 HUB show etherchannel summary. shots/ch07.json 07-04 -->

`Number of channel-groups in use: 2`는 이 스위치에 묶음이 두 개 설정되었다는 뜻이다. 1번 줄은 `Po1`이 2계층·사용 중이고 LACP로 협상했으며 Fa0/21·Fa0/22가 묶였다는 뜻이다. 2번 줄은 같은 내용을 PAgP로 읽는다. 묶음 상태를 볼 때는 Port-channel의 `U`와 멤버의 `P`를 먼저 본다. 다르면 멤버 플래그(`I`, `s`, `D`)로 원인 범위를 좁힌다.

### 실습 7-2. 분배 스위치 사이 묶음 고치기 (약 20분)

- 목표: 모드 불일치로 묶이지 않은 `HQ-D1`–`HQ-D2` 묶음을 증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인 순서로 고친다.
- 랩: `NA 7-2 — 분배 스위치 사이 묶음 고치기`
- 예제: `examples/ch07/`

랩은 6장 실습 6-2(na-06b-root-cost)의 끝 상태에서 시작한다. Rapid-PVST, VLAN 10·20·99 루트 `HQ-D1`, VLAN 30·40 루트 `HQ-D2`, Fa0/23 양 끝 비용 4, 층 스위치 PC 포트의 PortFast·BPDU Guard가 들어 있다. 여기에 `HQ-D1` Fa0/24 ↔ `HQ-D2` Fa0/24 링크가 더해졌다. 협력업체가 두 링크를 Port-channel 1로 묶는 설정을 넣었다. 들어온 티켓은 다음과 같다.

> show etherchannel summary가 양쪽에서 다르게 나오고 분배 스위치 사이 링크를 늘렸는데 트래픽은 여전히 층 스위치를 거칩니다.

회사 기준은 LACP 협상이다. 협력업체가 `HQ-D2`에 넣은 설정은 기준에 맞으므로 `HQ-D2`의 멤버 포트 설정은 바꾸지 않는다.

1. 증상을 기록한다.

**C7-17.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show etherchannel summary
```
- 목적: `HQ-D1` 쪽 묶음 상태를 본다.

```
Group  Port-channel  Protocol    Ports
------+-------------+-----------+----------------------------------------------
1      Po1(SD)           -        Fa0/23(s) Fa0/24(s)
```

![화면 7-5](images/ch07/screen-07-05.png)

**화면 7-5.** na-07b 처음 상태의 `HQ-D1`. `Protocol` 칸이 `-`이고 멤버가 `(s)`이다.
<!-- 촬영: na-07b 처음 상태, HQ-D1 show etherchannel summary. shots/ch07.json 07-05 -->

`Po1(SD)`는 묶인 멤버가 없다는 뜻이고 멤버 둘이 `(s)` 일시 중단이다. `Protocol` 칸의 `-`는 협상 없이 묶는 `on` 모드라는 표시이다.

**C7-18.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# show etherchannel summary
```
- 목적: `HQ-D2` 쪽 묶음 상태를 본다.

```
Group  Port-channel  Protocol    Ports
------+-------------+-----------+----------------------------------------------
1      Po1(SD)           LACP     Fa0/23(I) Fa0/24(I)
```

![화면 7-6](images/ch07/screen-07-06.png)

**화면 7-6.** na-07b 처음 상태의 `HQ-D2`. 같은 묶음인데 `Protocol` 칸이 `LACP`이고 멤버가 `(I)`이다.
<!-- 촬영: na-07b 처음 상태, HQ-D2 show etherchannel summary. shots/ch07.json 07-06 -->

양쪽 모두 `SD`인데 멤버 플래그가 다르다. `HQ-D2` 멤버는 협상 상대를 찾지 못한 개별 포트(`I`)이다.

2. 첫 가설은 트렁크 설정이다. 묶음 조건에 트렁크 설정 일치가 있으므로(표 7-3) 멤버의 트렁크 상태를 먼저 본다.

**C7-19.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show interfaces trunk
```
- 목적: 멤버 포트의 트렁크 설정이 기준(native 999, 허용 10,20,30,40,99)과 다른지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Fa0/23      on           802.1q         trunking      999
Fa0/24      on           802.1q         trunking      999
Gi0/1       on           802.1q         trunking      999
Gi0/2       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Fa0/23      10,20,30,40,99
Fa0/24      10,20,30,40,99
...
```

Fa0/23과 Fa0/24의 native VLAN과 허용 VLAN이 같고 기준과도 같다. 트렁크 설정은 원인이 아니다. 표에 `Po1` 대신 멤버 두 개가 따로 나오는 것은 두 포트가 묶이지 않고 개별 포트로 동작한다는 표시이다. C7-18의 `(I)`와 맞는다.

3. 두 번째 가설은 모드 조합이다. 양쪽 멤버의 `channel-group` 줄을 본다.

**C7-20.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show running-config interface FastEthernet0/23
```
- 목적: `HQ-D1` 멤버의 묶음 모드를 본다.

```
interface FastEthernet0/23
 switchport trunk encapsulation dot1q
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,30,40,99
 switchport mode trunk
 switchport nonegotiate
 channel-group 1 mode on
 spanning-tree cost 4
end
```

**C7-21.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show running-config interface FastEthernet0/23
```
- 목적: `HQ-D2` 멤버의 묶음 모드를 본다.

```
 channel-group 1 mode passive
 spanning-tree cost 4
```

`HQ-D1`은 `on`, `HQ-D2`는 `passive`이다. 표 7-2의 `on`–`passive` 칸은 「안 됨 s / I」이고 관찰한 플래그와 맞는다. `on`은 LACP 메시지를 보내지 않고 `passive`는 받아야만 응답하므로 협상이 시작되지 않는다. 시뮬레이터는 협상 모드와 짝이 맞지 않는 `on` 쪽 멤버를 일시 중단한다. 원인은 `HQ-D1`의 모드이다. 6장에서 Fa0/23에 준 `spanning-tree cost 4`가 멤버 포트에 남아 있는 것도 기록해 둔다(7.5).

4. 조치: `HQ-D1` 멤버를 `active`로 바꾼다. `HQ-D2`가 `passive`이므로 `HQ-D1`은 협상을 시작하는 `active`여야 한다.

**C7-22.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface range FastEthernet0/23 - 24
HQ-D1(config-if-range)# channel-group 1 mode active
HQ-D1(config-if-range)# end
HQ-D1# show etherchannel summary
```
- 목적: 모드를 바꾸고 묶음이 생겼는지 본다. Port-channel 1이 이미 있으므로 `Creating` 메시지는 나오지 않는다.

```
HQ-D1(config-if-range)#channel-group 1 mode active
HQ-D1(config-if-range)#end
%SYS-5-CONFIG_I: Configured from console by console
...
1      Po1(SU)           LACP     Fa0/23(P) Fa0/24(P)
```

`channel-group`을 다시 넣으면 모드만 바뀐다. 먼저 `no channel-group`으로 빼지 않아도 된다.

**C7-23.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show etherchannel summary
```
- 목적: 반대편에서도 묶음이 생겼는지 본다.

```
1      Po1(SU)           LACP     Fa0/23(P) Fa0/24(P)
```

양쪽이 `Po1(SU) LACP`, 멤버 `(P)`가 되었다.

5. Port-channel 1이 회사 트렁크 기준을 따르는지 확인한다. 트렁크 설정은 협력업체가 Port-channel에 넣은 적이 없다.

**C7-24.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show running-config interface port-channel 1
```
- 목적: Port-channel 1에 들어 있는 설정을 본다.

```
interface Port-channel1
 switchport trunk encapsulation dot1q
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,30,40,99
 switchport mode trunk
 switchport nonegotiate
end
```

아무도 Port-channel 1에 설정을 넣지 않았는데 트렁크 기준 다섯 줄이 모두 있다. 협력업체가 `channel-group 1`을 넣을 때 Port-channel 1이 만들어지면서 첫 멤버 Fa0/23의 2계층 설정을 물려받았다. C7-09에서 HUB의 Po1이 `dynamic auto`를 물려받은 것과 같은 규칙이다. 빠진 줄이 없으므로 넣을 것은 없다.

**C7-25.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show interfaces port-channel 1 switchport
```
- 목적: `HQ-D2`의 Po1이 트렁크로 동작하고 협상이 꺼져 있는지 본다.

```
Name: Po1
Switchport: Enabled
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

`Operational Mode: trunk`, `Negotiation of Trunking: Off`(nonegotiate), native 999, 허용 10,20,30,40,99로 기준과 같다.

6. 재발 확인: 트렁크 표에서 Po1이 실제로 어떤 VLAN을 나르는지 본다.

**C7-26.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show interfaces trunk
```
- 목적: 멤버 대신 `Po1`이 trunking으로 나오는지, 네 번째 묶음에서 어떤 VLAN이 지나가는지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999
Gi0/2       on           802.1q         trunking      999
Po1         on           802.1q         trunking      999
...
Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,30,40,99
Gi0/2       30,40
Po1         30,40
```

트렁크 표에 Fa0/23·Fa0/24가 사라지고 `Po1`이 나온다. 그런데 네 번째 묶음에서 `Po1`은 VLAN 30·40만 나른다. VLAN 10·20·99에서는 STP가 `Po1`을 막고 있다. 티켓의 두 번째 증상(트래픽이 여전히 층 스위치를 거친다)이 남아 있다. 실습 7-3에서 이어서 고친다.

#### 결과가 다를 때

- `HQ-D1`을 `passive`로 바꿨다: 양쪽 `passive`라 둘 다 `(I)`로 남는다. 개별 포트가 된 Fa0/23·Fa0/24를 STP가 따로 보아 `HQ-D2`에서 Fa0/23이 루트 포트, Fa0/24가 `Altn BLK`가 된다. 7.1에서 본 묶기 전 상태이다. `active`로 바꾼다.
- `HQ-D2`를 `on`으로 바꿨다: 양쪽 `on`이면 묶이지만(`Protocol` 칸 `-`) 회사 기준(LACP 협상)과 다르다. 채점의 묶음 항목은 `LACP`를 요구한다.
- `HQ-D1`에서 `no channel-group`을 친 뒤 다시 넣었다: Port-channel 1이 이미 있으므로 새로 만들어지지 않고 설정도 바뀌지 않는다. C7-24로 Port-channel 1의 설정을 확인한다.

#### 원상복구

실습 7-3으로 이어서 한다.

## 7.5 묶음과 STP 비용, 부하 분산

### Port-channel의 STP 비용

STP는 Port-channel을 포트 하나로 다루고 비용도 Port-channel 하나에 대해 정한다. 비용을 따로 주지 않으면 묶음의 대역폭으로 기본 비용을 계산한다. 시뮬레이터는 Fa 멤버 두 개(200 Mbps)의 Port-channel에 12, 세 개 이상에 9, Gi 멤버 두 개에 3, 세 개 이상에 2를 쓴다. 멤버 하나에 6장에서 준 `spanning-tree cost`는 묶인 뒤 쓰이지 않는다. 비용을 정하려면 `interface port-channel 1`에서 `spanning-tree cost`를 다시 준다[6].

![도식 7-4](images/ch07/diagram-07-04.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-04.mmd -->

**도식 7-4.** VLAN 10에서 `HQ-D2`가 루트 `HQ-D1`까지 가는 두 길. Po1의 기본 비용은 12, `HQ-A1`을 거치는 길은 Gi 4 + 4 = 8이다.

### 실습 7-3. Port-channel 비용 다시 주기 (약 15분)

- 목표: 묶은 뒤 루트 포트가 층 스위치 쪽으로 옮겨 간 것을 발견하고 양쪽 Port-channel 1에 비용을 주어 바로잡는다. 멤버 하나가 끊겨도 Po1이 루트 포트로 남는지 확인한다.
- 랩: na-07b(실습 7-2에 이어서)
- 예제: `examples/ch07/`

1. 증상: `HQ-D2`의 VLAN 10 루트 포트를 본다.

**C7-27.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show spanning-tree vlan 10
```
- 목적: VLAN 10에서 `HQ-D2`의 루트 포트와 `Po1`의 역할·비용을 본다.

```
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     009a.1e00.a300
             Cost        8
             Port        25(GigabitEthernet0/1)
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
Po1              Altn BLK 12        128.65   P2p
```

![화면 7-7](images/ch07/screen-07-07.png)

**화면 7-7.** 묶은 직후 `HQ-D2`의 `show spanning-tree vlan 10`. 루트 포트가 Gi0/1(`HQ-A1` 쪽)이고 `Po1`은 비용 12로 `Altn BLK`이다.
<!-- 촬영: na-07b, HQ-D1 Fa0/23-24 channel-group 1 mode active 적용 뒤 HQ-D2 show spanning-tree vlan 10. shots/ch07.json 07-07 -->

루트 경로 비용(`Root ID`의 `Cost`)이 8이고 루트 포트가 Gi0/1이다. `HQ-A1`을 거치는 길(4 + 4 = 8)이 `Po1`(12)보다 싸다. 6장에서 Fa0/23에 비용 4를 주어 해결한 문제가 묶음 뒤에 다시 생겼다. Fa0/23의 비용 4는 멤버 포트에 남아 있지만(C7-21), STP가 보는 포트는 `Po1`이고 `Po1`에는 비용을 준 적이 없다.

**C7-28.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show spanning-tree vlan 30
```
- 목적: VLAN 30(루트 `HQ-D2`)에서 `HQ-D1` 쪽도 같은지 본다.

```
             Cost        8
             Port        25(GigabitEthernet0/1)
...
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
Po1              Altn BLK 12        128.65   P2p
```

VLAN 30에서는 방향만 바뀌어 같은 일이 일어났다.

2. 몇으로 줄여야 하는지 계산한다. `HQ-D2`의 루트 포트가 `Po1`이 되려면 `Po1` 쪽 루트 경로 비용이 8보다 작아야 한다(8이면 상대 브리지 ID가 낮은 `HQ-D1` 쪽이 이겨 `Po1`이 루트 포트가 되기는 한다). 6장 실습 6-2의 조건도 함께 맞아야 한다. 층 스위치에서 백업 루트 쪽 업링크(`HQ-A1` Gi0/2)가 대체 포트로 막히려면 `HQ-A1`–`HQ-D2` 링크의 지정 포트가 `HQ-D2` 쪽이어야 한다. `HQ-D2`의 루트 경로 비용이 `HQ-A1`의 루트 경로 비용 4보다 크면 `HQ-A1`이 지정 포트를 가져간다. 다음 표는 양쪽 Po1에 같은 비용을 넣고 잰 결과이다.

**표 7-6.** Po1 비용에 따른 VLAN 10의 포트 역할(시뮬레이터 실측).

| Po1 비용 | `HQ-D2` 루트 포트 | `HQ-D2` Gi0/1 | `HQ-A1` Gi0/2 | 판단 |
|---|---|---|---|---|
| 12(기본) | Gi0/1 | Root FWD | Desg FWD | 분배 스위치 사이 묶음이 막힘 |
| 6 또는 8 | Po1 | Altn BLK | Desg FWD | 묶음은 쓰지만 `HQ-D2` 쪽에서 층 스위치 업링크가 막힘 |
| 4 | Po1 | Desg FWD | Altn BLK | 6장 실습 6-2와 같은 배치 |

6장과 같은 값 4를 양쪽 Port-channel 1에 준다.

3. 조치: `HQ-D2` Port-channel 1에 비용 4를 준다.

**C7-29.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface port-channel 1
HQ-D2(config-if)# spanning-tree cost 4
HQ-D2(config-if)# end
HQ-D2# show spanning-tree vlan 10
```
- 목적: `Po1`의 비용을 4로 정하고 VLAN 10의 루트 포트가 `Po1`로 옮겨 가는지 본다.

```
             Cost        4
             Port        65(Port-channel1)
...
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
Po1              Root FWD 4         128.65   P2p
```

루트 경로 비용이 4, 루트 포트가 `Port-channel1`이 되었다. `HQ-D2`의 Gi0/1·Gi0/2가 지정 포트가 되었으므로 층 스위치 쪽에서 막힌다(C7-31).

**C7-30.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface port-channel 1
HQ-D1(config-if)# spanning-tree cost 4
HQ-D1(config-if)# end
HQ-D1# show spanning-tree vlan 30
```
- 목적: 반대편에도 같은 비용을 주어 VLAN 30에서 `HQ-D1`의 루트 포트를 `Po1`로 옮긴다.

```
             Cost        4
             Port        65(Port-channel1)
...
Po1              Root FWD 4         128.65   P2p
```

비용은 그 포트가 받는 BPDU에 더하는 값이라 양 끝에 따로 준다. `HQ-D2`에 준 비용은 VLAN 10(`HQ-D2`가 루트 방향으로 Po1을 쓰는 VLAN)에, `HQ-D1`에 준 비용은 VLAN 30에 작용한다.

4. 재발 확인: 층 스위치와 트렁크 표, 통신을 본다.

**C7-31.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show spanning-tree vlan 10
```
- 목적: VLAN 10에서 `HQ-A1`의 백업 루트 쪽 업링크 Gi0/2가 막혔는지 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p Edge
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

**C7-32.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show interfaces trunk
```
- 목적: `Po1`이 모든 VLAN을 나르는지 본다.

```
Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,30,40,99
Gi0/2       10,20,30,40,99
Po1         10,20,30,40,99
```

C7-26에서 30,40뿐이던 `Po1`이 다섯 VLAN을 모두 나른다.

**C7-33.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 층이 다른 VLAN 10끼리 통신되는지 본다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C7-34.** PC30-1 명령 프롬프트
```cmd
C:\> ping 10.20.20.22
```
- 목적: VLAN 30에서 VLAN 20으로 `HQ-D1`의 SVI를 거쳐 통신되는지 본다.

```
Request timed out.
Reply from 10.20.20.22: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 응답이 빠진 것은 게이트웨이가 상대 PC의 MAC 주소를 ARP로 찾는 동안 첫 요청을 버렸기 때문이다(2장). 다시 치면 4개가 모두 돌아온다. `TTL=127`은 라우팅을 한 번 거쳤다는 표시이다.

**C7-35.** PC10-2 명령 프롬프트
```cmd
C:\> ping 10.20.99.3
```
- 목적: `HQ-D2`의 관리 주소로 통신되는지 본다. 이 패킷은 `HQ-D1`에서 VLAN 99로 라우팅된 뒤 Po1을 지난다.

```
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

5. 멤버 하나가 끊겨도 Po1이 루트 포트로 남는지 확인한다.

**C7-36.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface FastEthernet0/23
HQ-D1(config-if)# shutdown
HQ-D1(config-if)# end
HQ-D1# show etherchannel summary
```
- 목적: 멤버 Fa0/23을 내리고 묶음 상태를 본다.

```
1      Po1(SU)           LACP     Fa0/23(D) Fa0/24(P)
```

Fa0/23이 `(D)`로 내려갔지만 Fa0/24가 `(P)`로 남아 `Po1(SU)`가 유지된다.

**C7-37.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show spanning-tree vlan 10
```
- 목적: 멤버가 하나 줄어든 뒤에도 `Po1`이 루트 포트인지 본다.

```
             Cost        4
             Port        65(Port-channel1)
...
Po1              Root FWD 4         128.65   P2p
```

**C7-38.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 멤버 하나가 끊긴 상태에서 통신을 확인한다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

비용을 4로 고정했으므로 멤버 수가 줄어도 `Po1`의 비용은 4이다. 비용을 주지 않았다면 남은 Fa 멤버 하나의 비용(19)으로 다시 계산된다. 실제 장비도 멤버 수가 바뀌면 기본 비용을 다시 계산하므로, 비용으로 경로를 정한 묶음에는 Port-channel에 비용을 고정한다.

**C7-39.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface FastEthernet0/23
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
HQ-D1# show etherchannel summary
```
- 목적: 내린 멤버를 되살리고 묶음에 돌아오는지 본다.

```
1      Po1(SU)           LACP     Fa0/23(P) Fa0/24(P)
```

6. 프레임이 어느 멤버로 지나가는지 시뮬레이션 모드로 본다. 상단의 「시뮬레이션」을 누르고 PC10-2 명령 프롬프트에서 친다.

**C7-40.** PC10-2 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.99.3
```
- 목적: `HQ-D1` → `HQ-D2` 구간의 프레임이 Po1의 어느 멤버로 나가는지 본다. `-n 1`은 요청을 하나만 보낸다.

```
    Packets: Sent = 1, Received = 1, Lost = 0 (0% loss),
```

이벤트 목록에서 4번 줄(`HQ-D1` → `HQ-D2`)을 누른다.

![화면 7-8](images/ch07/screen-07-08.png)

**화면 7-8.** 시뮬레이션 모드의 4번 이벤트. 구간이 `HQ-D1 Fa0/23 → HQ-D2 Port-channel1`이다. 보낸 쪽은 멤버 이름, 받은 쪽은 Port-channel 이름으로 나온다.
<!-- 촬영: na-07b 정답 적용, PC10-2 ping으로 ARP를 채운 뒤 시뮬레이션 켬, PC10-2 ping -n 1 10.20.99.3, 이벤트 4번 선택. shots/ch07.json 07-08 -->

보낸 `HQ-D1`은 멤버 Fa0/23으로 내보냈고 받은 `HQ-D2`는 Port-channel 1로 받았다. 6번 이벤트(응답)도 `HQ-D2 Fa0/23 → HQ-D1`로 같은 멤버를 쓴다. 「시뮬레이션」을 다시 눌러 실시간 모드로 돌아간다.

「채점」을 누르면 13개 항목이 통과하고 `18 / 18점 (100%)`이 나온다. 마지막 항목은 채점기가 `HQ-D1` Fa0/23을 내린 사본에서 C7-36~C7-38과 같은 확인을 한 결과이다.

![화면 7-9](images/ch07/screen-07-09.png)

**화면 7-9.** na-07b 채점 결과. 양쪽 묶음, Po1 트렁크, 두 VLAN의 Po1 루트 포트, 멤버가 끊긴 뒤의 확인까지 통과했다.
<!-- 촬영: na-07b 정답 적용 뒤 채점. shots/ch07.json 07-09 -->

#### 결과가 다를 때

- `HQ-D2`의 루트 포트는 `Po1`이 되었는데 `HQ-A1` Gi0/2가 `Desg FWD`이다: Po1 비용이 5~8이다(표 7-6). 4 이하로 준다.
- VLAN 10은 고쳐졌는데 VLAN 30에서 `HQ-D1`의 루트 포트가 Gi0/1이다: `HQ-D1` 쪽 Port-channel 1에 비용을 주지 않았다(C7-30).
- 비용을 멤버 Fa0/23·Fa0/24에 주었다: 멤버의 비용은 쓰이지 않는다. `interface port-channel 1`에서 준다.

#### 원상복구

랩을 다시 불러온다. 이 끝 상태(LACP Po1, Po1 비용 4)는 10장 종합 평가가 요구사항으로 다시 만든다.

### 부하 분산

EtherChannel은 프레임마다 멤버를 번갈아 고르지 않는다. 스위치는 프레임의 주소에서 해시 값을 계산하고 그 값으로 멤버 하나를 고른다. 주소가 같은 프레임은 해시 값도 같아 늘 같은 멤버로 나간다. 출발지와 목적지가 같은 프레임의 묶음을 흐름이라 하면, 흐름 하나는 멤버 하나만 쓴다. 같은 흐름의 프레임이 여러 멤버로 나뉘지 않으므로 받는 쪽에서 순서가 뒤바뀌지 않는다.

![도식 7-5](images/ch07/diagram-07-05.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-05.mmd -->

**도식 7-5.** 해시로 멤버를 고르는 부하 분산. 출발지 MAC이 다른 두 흐름이 서로 다른 멤버로 갈 수 있다. 한 흐름은 한 멤버로만 간다.

해시에 넣을 주소는 전역 설정 모드의 `port-channel load-balance <방식>`으로 정하고 `show etherchannel load-balance`로 확인한다. Catalyst 2960-X가 고를 수 있는 방식은 다음과 같다[3].

**표 7-7.** Catalyst 2960-X의 부하 분산 방식.

| 방식 | 해시에 넣는 값 | 맞는 경우 |
|---|---|---|
| `src-mac` | 출발지 MAC | 기본값. 출발지 장비가 많은 쪽 |
| `dst-mac` | 목적지 MAC | 목적지 장비가 많은 쪽 |
| `src-dst-mac` | 출발지와 목적지 MAC | 2계층 트래픽 일반 |
| `src-ip` | 출발지 IP | 라우터·L3 스위치를 지나 출발지 MAC이 하나로 모이는 쪽 |
| `dst-ip` | 목적지 IP | 목적지 IP가 많은 쪽 |
| `src-dst-ip` | 출발지와 목적지 IP | 3계층을 지나는 트래픽 일반 |

분배 스위치 사이 묶음에서는 라우팅한 패킷의 출발지 MAC이 SVI의 MAC 하나로 모인다. `src-mac`이면 라우팅된 트래픽이 모두 한 멤버로 가므로 `src-dst-ip`가 더 고르게 나뉜다. PC 한 대가 서버 한 대로 큰 파일을 보내면 어느 방식에서도 흐름이 하나라 멤버 하나의 속도(Fa면 100 Mbps)를 넘지 못한다. 멤버 수가 2, 4, 8개가 아니면 해시 값이 멤버에 고르게 나뉘지 않는다[4].

시뮬레이터에는 부하 분산이 없다. Port-channel로 나가는 프레임은 늘 묶인 멤버 가운데 첫 번째로 나간다. 화면 7-8의 Fa0/23이 그 결과이다. 실습 7-1의 Po1·Po2에서도 모든 프레임이 Fa0/21·Fa0/23으로 지나간다. `port-channel load-balance`와 `show etherchannel load-balance`는 `% Invalid input detected at '^' marker.`로 거부된다.

## 7.6 실제 장비와의 차이

- 부하 분산이 없다. Port-channel로 나가는 프레임은 늘 첫 번째로 묶인 멤버로 간다. `port-channel load-balance`, `show etherchannel load-balance`, 멤버별 통계가 없다.
- 시뮬레이터는 Port-channel 설정을 멤버에 복사하지 않으므로(아래 항목), 스위치포트 설정을 하나도 바꾸지 않은 멤버는 표 7-3의 액세스·트렁크·VLAN 항목을 Port-channel과 비교하지 않고 묶는다. 속도·이중은 그런 멤버도 비교한다.
- `on`과 협상 모드가 만나면 시뮬레이터는 `on` 쪽 멤버를 `(s)`로 두고 링크를 내린다(화면 7-5). 실제 장비에서 `on` 쪽은 협상하지 않으므로 포트를 묶은 것으로 본다. 협상 모드 쪽은 상대가 없어 개별 포트(`I`)로 남는다. 한쪽만 묶인 이 상태는 루프를 만들 수 있어, EtherChannel guard(`spanning-tree etherchannel guard misconfig`)가 켜진 장비는 묶은 쪽 포트를 err-disabled로 만든다[5].
- Port-channel에 넣은 설정이 멤버 포트에 복사되지 않는다(C7-11). 실제 장비는 Port-channel의 설정을 멤버에 적용하고 `show running-config`의 멤버 인터페이스에도 보인다.
- `show etherchannel`은 `summary`만 있고 `port-channel`·`detail`·`load-balance`가 없다. 묶음 줄의 칸 간격이 실제 장비와 다르다.
- 묶음 번호는 1~64를 받는다. Catalyst 2960-X는 1~24이다. Fa 멤버 4개의 Port-channel 비용을 시뮬레이터는 9로 계산한다(실제 장비는 8로 알려져 있다).

## 7.7 정리

- 같은 두 스위치 사이 병렬 링크는 STP가 하나만 남기고 막는다. na-07a LIB-SW에서 Fa0/22가 `Altn BLK`였다. 묶은 뒤에는 `Po1` 한 줄이 루트 포트로 남았다(화면 7-1, 도식 7-2).
- LACP는 `active`가, PAgP는 `desirable`이 협상을 시작하고 `passive`·`auto`는 응답만 한다. 양쪽이 응답 모드이거나 프로토콜이 섞이면 묶이지 않는다. `on`은 상대도 `on`이어야 한다(표 7-1, 표 7-2).
- 멤버에는 `channel-group`만 넣고 트렁크·허용 VLAN은 `interface port-channel`에서 설정했다. 처음 만들어진 Port-channel은 첫 멤버의 2계층 설정을 물려받았다(C7-09, C7-24). `show interfaces trunk`에는 멤버 대신 `Po1`·`Po2`가 나왔다(화면 7-3).
- 정상은 `Po1(SU)`와 멤버 `(P)`이다. na-07b에서 `on`–`passive` 불일치가 `(s)`와 `(I)`로 나타났고 `HQ-D1`을 `active`로 바꿔 고쳤다(표 7-5, 화면 7-5·7-6).
- 묶음의 기본 비용 12가 층 스위치를 거치는 길(8)보다 커서 루트 포트가 옮겨 갔다. 멤버에 남은 6장 비용은 쓰이지 않았다. 양쪽 Port-channel 1에 비용 4를 주어 바로잡았다(표 7-6, 화면 7-7). 남긴 기록: 표 7-2, 불일치 줄 두 개, `HQ-D2` 루트 포트 Gi0/1(비용 8) → Po1(비용 4).
- 부하 분산은 흐름마다 해시로 멤버 하나를 고른다. 흐름 하나는 멤버 하나의 속도를 넘지 못한다(도식 7-5, 표 7-7). 시뮬레이터는 첫 멤버로만 보낸다(화면 7-8).

## 7.8 확인 문제

1. 한쪽이 `active`, 다른 쪽이 `passive`이면 묶이는가? 양쪽이 `auto`이면? 한쪽이 `on`, 다른 쪽이 `desirable`이면?
2. `show etherchannel summary`에 `1      Po1(SD)           LACP     Fa0/23(I) Fa0/24(I)`가 보인다. 원인 후보 두 가지와 확인할 명령은 무엇인가?
3. 묶음의 트렁크 허용 VLAN을 멤버 포트 하나에서만 바꾸면 실제 장비에서 어떤 문제가 생기는가? 설정은 어디에서 해야 하는가?
4. Fa 멤버 두 개 묶음의 STP 비용이 12이고 층 스위치를 거치는 길의 비용이 8이다. 분배 스위치 사이 묶음이 루트 포트가 되고 층 스위치의 백업 업링크가 막히게 하려면 무엇을 어디에 몇으로 설정하는가?
5. PC 한 대가 서버 한 대로 큰 파일을 보낼 때 Fa 멤버 두 개 묶음에서도 속도가 100 Mbps를 넘지 못하는 이유는 무엇인가?

### 답

1. 묶인다(`active`가 시작하고 `passive`가 응답한다). 양쪽 `auto`는 아무도 시작하지 않아 묶이지 않는다. `on`–`desirable`도 묶이지 않는다. `on`은 PAgP 메시지를 주고받지 않는다.
2. 반대편에 `channel-group`이 없거나, 반대편 모드가 `passive`(양쪽 `passive`)이거나 PAgP 모드라 협상 상대가 없다. 반대편에서 `show etherchannel summary`와 `show running-config interface FastEthernet0/23`으로 모드와 `Protocol` 칸을 본다.
3. 그 멤버의 허용 VLAN이 다른 멤버와 달라져 실제 장비는 그 포트를 묶음에서 뺀다(`s` 또는 `I`). 트렁크 설정은 `interface port-channel`에서 한다. 실제 장비는 그 설정을 모든 멤버에 적용한다.
4. 양쪽 분배 스위치의 `interface port-channel 1`에 `spanning-tree cost 4`(4 이하)를 준다. 5~8이면 묶음은 루트 포트가 되지만 루트가 아닌 분배 스위치 쪽에서 층 스위치 업링크가 막힌다(표 7-6). 멤버 포트에 준 비용은 쓰이지 않는다.
5. 부하 분산은 흐름마다 해시로 멤버 하나를 고른다. PC 한 대와 서버 한 대 사이의 흐름은 주소가 같아 늘 같은 멤버로 가므로 멤버 하나의 속도를 넘지 못한다.

## 참고 자료

- [1] IEEE 802.1AX, Link Aggregation. https://standards.ieee.org/ieee/802.1AX/6768/
- [2] IEEE 802.1 Working Group, 802.1AX-2020 Link Aggregation. https://1.ieee802.org/tsn/802-1ax-rev/
- [3] Cisco, Layer 2 Configuration Guide, Cisco IOS Release 15.2(2)E (Catalyst 2960-X Switch), "Configuring EtherChannels". https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_0100.html
- [4] Cisco, "Understand EtherChannel Load Balance and Redundancy on Catalyst Switches". https://www.cisco.com/c/en/us/support/docs/lan-switching/etherchannel/12023-4.html
- [5] Cisco, Layer 2 Configuration Guide, Cisco IOS Release 15.2(2)E (Catalyst 2960-X Switch), "Configuring Optional Spanning-Tree Features"(EtherChannel guard). https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_011.html
- [6] Cisco, Layer 2 Configuration Guide, Cisco IOS Release 15.2(2)E (Catalyst 2960-X Switch), "Configuring Spanning Tree Protocol"(Port-channel 인터페이스의 경로 비용). https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_01.html

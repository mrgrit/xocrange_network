# 6장. 스패닝 트리

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 3d22508). 화면 촬영 반영.

누리마켓 본사에 두 번째 분배 스위치 `HQ-D2`가 들어왔다. 층 스위치 `HQ-A1`·`HQ-A2`는 이제 `HQ-D1`과 `HQ-D2`에 업링크를 하나씩 가지므로, 한쪽 분배 스위치가 멈춰도 다른 쪽으로 통신할 수 있다. 그 대신 스위치 네 대 사이에 프레임이 한 바퀴 돌아 제자리로 오는 길이 여러 개 생겼다. 이더넷 프레임에는 몇 번 전달됐는지 세는 칸이 없어서, 이 길을 막지 않으면 브로드캐스트 하나가 망 전체를 채울 수 있다. 스위치를 이중으로 이으면 생기는 루프를 STP는 어떻게 끊고, 어느 링크를 막을지를 관리자가 어떻게 정하는가?

## 학습 목표

1. 이중 연결된 2계층 망에서 루프가 브로드캐스트 폭주와 MAC 주소 표 흔들림을 일으키는 과정을 설명한다.
2. 브리지 ID(우선순위 + VLAN 번호 + MAC 주소)로 루트 브리지를 예측하고 `show spanning-tree vlan`의 `Root ID`·`Bridge ID`로 확인한다.
3. 경로 비용과 브리지 ID로 루트 포트·지정 포트·대체 포트를 정하고 포트 비용을 바꿔 막히는 링크를 옮긴다.
4. Rapid-PVST에서 VLAN마다 루트를 다르게 두어 두 업링크를 나눠 쓰게 설정한다.
5. PortFast와 BPDU Guard를 PC 포트에 설정하고 스위치가 꽂힌 포트가 err-disabled 되는 것을 확인한다.

![도식 6-1](images/ch06/diagram-06-01.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-01.mmd -->

**도식 6-1.** 6장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 스위치 창의 콘솔(CLI 탭), PC 창의 「명령 프롬프트」 탭, 캔버스의 링크 끝 점 |
| 선행 조건 | 1~5장. VLAN과 트렁크(4장), `HQ-D1`의 SVI 게이트웨이(5장) |
| 실습 랩 | `NA 6-1 — Rapid-PVST 루트 조정과 엣지 포트 보호`(na-06a-stp-tuning), `NA 6-2 — 누리마켓 본사 루트 배치와 링크 비용`(na-06b-root-cost) |
| 완료 기준 | VLAN마다 의도한 스위치가 루트이고 의도한 포트가 `Altn BLK`이다. PC 포트는 `Edge`로 표시되고 회의실 스위치가 꽂힌 `HQ-A1` Fa0/6은 `err-disabled`이다. na-06a 채점 19/19점, na-06b 채점 23/23점(각 100%) |
| 남길 기록 | 바꾸기 전 `HQ-A1`의 `show spanning-tree vlan 10`(층 스위치가 루트), 비용을 바꾸기 전·후 `HQ-D2`의 `show spanning-tree vlan 10`, `HQ-A1`의 `show logging` BPDU Guard 두 줄 |
| 원상복구 | 랩 다시 불러오기. 7장 `na-07b`는 na-06b의 끝 상태(정답 적용)에서 시작한다 |

## 6.1 이중 연결과 2계층 루프

스위치 한 대가 멈추거나 케이블 하나가 끊겨도 통신이 이어지게 하려면 스위치 사이를 두 갈래 이상으로 잇는다. 이것을 이중화라고 한다. 누리마켓 n1에서는 층 스위치마다 분배 스위치 두 대로 업링크를 하나씩 둔다. 분배 스위치끼리도 직접 잇는다(도식 6-3).

이중화한 2계층 망에는 루프가 생긴다. 루프는 프레임이 스위치 몇 대를 거쳐 출발한 스위치로 돌아올 수 있는 닫힌 길이다. 스위치는 브로드캐스트와 목적지를 모르는 유니캐스트를 받은 포트를 뺀 같은 VLAN의 모든 포트로 플러딩한다(2.3). 루프가 있으면 플러딩한 복사본이 다른 길로 돌아와 다시 플러딩된다.

![도식 6-2](images/ch06/diagram-06-02.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-02.mmd -->

**도식 6-2.** 스위치 세 대가 삼각형으로 이어진 루프에서 브로드캐스트 하나가 복제되는 단계. ④ 뒤에는 SW1이 A를 다시 SW2·SW3으로 플러딩한다.

도식 6-2의 단계는 다음과 같다. ① PC1이 ARP 요청(브로드캐스트)을 하나 보낸다. ② SW1은 받은 포트를 뺀 두 포트로 플러딩해 복사본 A·B가 생긴다. ③ SW2는 A를, SW3은 B를 받은 포트 밖으로 다시 플러딩한다. A는 SW3으로, B는 SW2로 간다. ④ A는 SW3을 지나 SW1로 돌아온다. SW1은 A를 처음 받은 것과 똑같이 플러딩한다. B도 반대 방향으로 같은 일을 겪는다. IP 패킷에는 라우터를 지날 때마다 1씩 줄고 0이 되면 버려지는 TTL 칸이 있지만 이더넷 프레임 머리글에는 그런 칸이 없다. 그래서 복사본은 사라지지 않는다. 새 브로드캐스트가 들어올 때마다 도는 프레임은 늘어난다.

**표 6-1.** 2계층 루프가 일으키는 현상.

| 현상 | 일어나는 과정 | 결과 |
|---|---|---|
| 브로드캐스트 폭주 | 브로드캐스트 복사본이 루프를 끝없이 돌고 새 브로드캐스트마다 더해진다 | 링크 대역폭과 스위치·PC의 처리 능력이 바닥나 정상 프레임이 지나가지 못한다 |
| MAC 주소 표 흔들림 | 같은 출발지 MAC의 복사본이 서로 다른 포트로 들어와, 스위치가 그 MAC의 포트를 계속 바꿔 적는다 | 유니캐스트가 엉뚱한 포트로 나가거나 플러딩된다 |
| 프레임 중복 | 목적지 PC가 같은 프레임을 두 길로 두 번 받는다 | 상위 계층이 중복을 처리해야 한다 |

STP(Spanning Tree Protocol, 스패닝 트리 프로토콜)는 루프를 이루는 포트 가운데 일부를 차단(blocking) 상태로 두어, 스위치 사이에 길이 하나씩만 남은 나무 모양(트리)의 논리 구성을 만든다. 차단된 포트는 사용자 프레임을 보내지도 받지도 않는다. 막힌 링크는 케이블과 포트가 살아 있으므로, 쓰던 길이 끊기면 STP가 다시 계산해 막아 둔 포트를 연다. 표준은 IEEE 802.1D이다[1].

xOC NetSim은 STP를 끈 상태에서도 루프에서 브로드캐스트 폭주를 재현하지 않는다. 플러딩을 계산할 때 장비·VLAN마다 한 번만 방문하기 때문이다(6.7). 시뮬레이션 모드의 이벤트 기록에도 STP가 주고받는 BPDU는 나오지 않는다. 그래서 루프의 피해는 도식으로 설명한다. 시뮬레이터에서는 STP가 계산한 결과(루트, 포트 역할, 차단된 포트)를 `show spanning-tree` 출력과 캔버스로 확인한다.

![도식 6-3](images/ch06/diagram-06-03.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-03.mmd -->

**도식 6-3.** 누리마켓 n1의 이중 업링크 구성. `HQ-D1`·`HQ-D2`는 L3 스위치, `HQ-A1`·`HQ-A2`는 층 스위치이다. 링크 이름표는 위쪽 장비의 포트 ↔ 아래쪽 장비의 포트이다.

도식 6-3에는 루프가 여러 개 있다. `HQ-D1`-`HQ-A1`-`HQ-D2`-`HQ-D1`, `HQ-D1`-`HQ-A2`-`HQ-D2`-`HQ-D1`, `HQ-D1`-`HQ-A1`-`HQ-D2`-`HQ-A2`-`HQ-D1`이다. 링크가 5개, 스위치가 4대이므로 트리를 만들려면 VLAN마다 링크 2개를 막아야 한다(스위치 n대의 트리는 링크 n-1개).

랩 `NA 6-2 — 누리마켓 본사 루트 배치와 링크 비용`을 열면 이 구성이 캔버스에 놓인다. 링크 끝의 점은 1장에서 본 초록(켜짐)·빨강(꺼짐) 외에 주황이 하나 더 있다. 주황 점은 그 포트가 어느 VLAN에서든 STP로 막혀 있다는 표시이다.

![화면 6-1](images/ch06/screen-06-01.png)

**화면 6-1.** na-06b를 연 직후의 캔버스. `HQ-D2` Fa0/23과 `HQ-A2` Gi0/2 끝에 주황 점이 있다. 나머지 업링크 끝은 초록이다.
<!-- 촬영: na-06b를 연 직후, 과제 창 닫음, 「전체 보기」 뒤 캔버스. shots/ch06.json 06-01 -->

주황 점은 두 개이다. 링크 5개 가운데 2개가 막혀 있으므로 트리가 이루어졌다. 다만 막힌 곳 하나가 분배 스위치 사이 Fa0/23이라서 `HQ-D1`과 `HQ-D2` 사이 트래픽이 층 스위치 `HQ-A1`을 거쳐 돈다. 어느 링크가 막힐지는 STP가 정한 규칙에 따른다. 6.2~6.3에서 그 규칙을 보고 6.6에서 이 구성을 바로잡는다.

## 6.2 루트 브리지 뽑기

STP는 먼저 루트 브리지 한 대를 고른다. 루트 브리지는 트리의 뿌리가 되는 스위치이다. 루트의 포트는 모두 전달 상태이다. 다른 스위치는 루트까지 가는 가장 싼 길 하나만 남기고 나머지를 막는다.

스위치는 BPDU(Bridge Protocol Data Unit)라는 제어 프레임을 주고받아 루트를 고른다. BPDU에는 보낸 스위치가 루트로 알고 있는 스위치의 브리지 ID, 그 루트까지의 비용, 보낸 스위치 자신의 브리지 ID와 포트 ID가 들어 있다. 스위치는 처음에 자기가 루트라고 BPDU를 보내다가, 더 낮은 브리지 ID가 적힌 BPDU를 받으면 그 스위치를 루트로 받아들인다. 브리지 ID가 가장 낮은 스위치가 루트가 된다. BPDU는 `Hello Time` 2초마다 나간다.

브리지 ID는 8바이트이다. 앞의 2바이트가 브리지 우선순위, 뒤의 6바이트가 스위치의 MAC 주소이다. VLAN마다 STP를 따로 돌리는 Cisco 스위치는 우선순위 2바이트를 다시 나눠, 위 4비트를 관리자가 정하는 우선순위로, 아래 12비트를 VLAN 번호(확장 시스템 ID, `sys-id-ext`)로 쓴다[3]. 관리자가 정하는 부분이 위 4비트이므로 우선순위는 4096 단위로만 정할 수 있다(0, 4096, …, 61440). 기본값은 32768이다. 출력에 보이는 우선순위는 이 값에 VLAN 번호를 더한 값이다. VLAN 10의 기본 우선순위는 32768 + 10 = 32778이다.

![도식 6-4](images/ch06/diagram-06-04.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-04.mmd -->

**도식 6-4.** 브리지 ID의 구성. 우선순위 4비트와 sys-id-ext 12비트가 2바이트를 이룬다.

두 스위치를 비교할 때는 우선순위를 먼저 보고 같으면 MAC 주소가 낮은 쪽이 이긴다. 모든 스위치가 기본값이면 우선순위가 같으므로 MAC 주소가 가장 낮은 스위치가 루트가 된다. MAC 주소는 제조 때 정해지므로, 기본값으로 두면 가장 오래된 장비나 층 구석의 작은 스위치가 루트가 될 수 있다. 그래서 루트로 쓸 스위치의 우선순위를 관리자가 직접 낮춘다.

**표 6-2.** 브리지 우선순위를 정하는 명령(전역 설정 모드).

| 명령 | 넣는 값 | 쓰임 |
|---|---|---|
| (기본값) | 32768 | 설정하지 않은 스위치 |
| `spanning-tree vlan <목록> priority <값>` | 4096의 배수 | 값을 직접 정한다 |
| `spanning-tree vlan <목록> root primary` | 24576(현재 루트가 그보다 낮으면 그보다 4096 작은 값) | 루트로 쓸 스위치 |
| `spanning-tree vlan <목록> root secondary` | 28672 | 루트가 멈추면 이어받을 백업 루트 |

`root primary`와 `root secondary`는 매크로이다. 매크로는 알맞은 우선순위를 골라 `spanning-tree vlan <목록> priority <값>` 줄을 대신 넣어 주는 명령이라서, running-config에는 `priority` 줄로 남는다.

### 실습 6-1. 기본값의 루트 브리지 찾기 (약 10분)

- 목표: 기본값에서 루트가 된 스위치를 출력으로 찾는다. `priority`와 `root primary`가 같은 결과를 내는지 비교한다.
- 랩: `NA 6-1 — Rapid-PVST 루트 조정과 엣지 포트 보호`. 부산 물류센터 작업동 설비망의 스위치 세 대(분배 `DIST-N`·`DIST-S`, 라인 스위치 `LINE-1`)가 Gi 링크로 삼각형을 이룬다. VLAN 200(MES)·201(QC)과 트렁크는 설정되어 있다.
- 예제: `examples/ch06/`

1. NetSim 상단의 「실습」에서 `NA 6-1 — Rapid-PVST 루트 조정과 엣지 포트 보호`를 연다. 캔버스 위쪽에 `DIST-N`·`DIST-S`, 아래에 `LINE-1`이 있고 서버 두 대와 PC 두 대가 붙어 있다.
2. `LINE-1` 콘솔에서 VLAN 200의 STP 상태를 본다.

**C6-01.** LINE-1 콘솔
```ios
LINE-1> enable
LINE-1# show spanning-tree vlan 200
```
- 목적: VLAN 200의 루트 브리지와 자기 브리지 ID, 포트 역할을 본다.

```
VLAN0200
  Spanning tree enabled protocol ieee
  Root ID    Priority    32968
             Address     0012.dc0d.0700
             This bridge is the root
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32968  (priority 32768 sys-id-ext 200)
             Address     0012.dc0d.0700
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

출력은 세 묶음이다. `Spanning tree enabled protocol ieee`는 802.1D 방식의 STP(Cisco 기본값 PVST)로 돈다는 표시이다(6.4에서 바뀐다). `Root ID` 묶음은 이 VLAN의 루트 브리지, `Bridge ID` 묶음은 이 스위치 자신이다. 두 묶음의 `Address`가 같고 `This bridge is the root`가 있으므로 `LINE-1`이 VLAN 200의 루트이다. `Bridge ID`의 `32968 (priority 32768 sys-id-ext 200)`은 기본 우선순위 32768에 VLAN 번호 200을 더한 값이다. 아래 표는 포트마다 역할(`Role`)과 상태(`Sts`)를 보인다. 루트의 포트는 모두 지정 포트(`Desg`)이고 전달(`FWD`) 상태이다.

![화면 6-2](images/ch06/screen-06-02.png)

**화면 6-2.** 기본값의 `LINE-1`에서 본 `show spanning-tree vlan 200`. `Root ID`와 `Bridge ID`의 `Address`가 같고 `This bridge is the root`가 보인다.
<!-- 촬영: na-06a를 연 직후 LINE-1 콘솔, enable 뒤 show spanning-tree vlan 200. shots/ch06.json 06-02 -->

**C6-02.** DIST-N 콘솔
```ios
DIST-N> enable
DIST-N# show spanning-tree vlan 200
```
- 목적: 루트가 아닌 스위치에서 같은 VLAN을 보고 루트까지의 비용과 루트 포트를 읽는다.

```
VLAN0200
  Spanning tree enabled protocol ieee
  Root ID    Priority    32968
             Address     0012.dc0d.0700
             Cost        4
             Port        26(GigabitEthernet0/2)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32968  (priority 32768 sys-id-ext 200)
             Address     00c2.45a1.3a00
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
```

`Root ID`의 `Address`가 `LINE-1`의 MAC `0012.dc0d.0700`이므로 `DIST-N`도 `LINE-1`을 루트로 알고 있다. `Cost 4`는 루트까지의 비용(루트 경로 비용), `Port 26(GigabitEthernet0/2)`은 루트로 가는 포트이다. 26은 포트 번호로, 아래 표 `Prio.Nbr` 칸의 `128.26`에서 점 뒤의 수와 같다.

**C6-03.** DIST-S 콘솔
```ios
DIST-S> enable
DIST-S# show spanning-tree vlan 200 | include Address
```
- 목적: `DIST-S`의 MAC 주소를 확인해 세 스위치의 브리지 ID를 비교한다.

```
             Address     0012.dc0d.0700
             Address     00da.a9ed.f700
```

첫 줄은 `Root ID`의 주소, 둘째 줄은 `DIST-S` 자신의 주소이다. 세 스위치의 브리지 ID를 모으면 표 6-3이 된다.

**표 6-3.** na-06a 세 스위치의 VLAN 200 브리지 ID(기본값).

| 스위치 | 우선순위 | MAC 주소 | 순위 |
|---|---|---|---|
| `LINE-1` | 32968 | `0012.dc0d.0700` | 1(루트) |
| `DIST-N` | 32968 | `00c2.45a1.3a00` | 2 |
| `DIST-S` | 32968 | `00da.a9ed.f700` | 3 |

우선순위가 모두 같으므로 MAC 주소를 앞자리부터 비교한다. `0012`가 가장 작아 `LINE-1`이 루트이다. 라인 스위치가 루트이면 분배 스위치 사이 트래픽도 라인 스위치를 거친다. VLAN 200의 루트를 `DIST-N`으로 옮긴다.

**C6-04.** DIST-N 콘솔, 특권 EXEC 모드
```ios
DIST-N# configure terminal
DIST-N(config)# spanning-tree vlan 200 priority 1000
```
- 목적: 4096의 배수가 아닌 우선순위를 넣고 거부되는 것을 본다.

```
% Bridge Priority must be in increments of 4096.
% Allowed values are:
  0     4096  8192  12288 16384 20480 24576 28672
  32768 36864 40960 45056 49152 53248 57344 61440
```

허용되는 값 16개가 나온다. 아래 12비트가 VLAN 번호에 쓰이므로 관리자가 고를 수 있는 값은 이것뿐이다.

**C6-05.** DIST-N 콘솔, 전역 설정 모드
```ios
DIST-N(config)# spanning-tree vlan 200 priority 24576
DIST-N(config)# end
DIST-N# show spanning-tree vlan 200 | include Priority|This bridge
```
- 목적: 우선순위를 24576으로 낮추고 루트가 되었는지 본다.

```
  Root ID    Priority    24776
             This bridge is the root
  Bridge ID  Priority    24776  (priority 24576 sys-id-ext 200)
```

24576 + 200 = 24776이 `LINE-1`의 32968보다 작으므로 `DIST-N`이 루트가 되었다. 우선순위가 다르면 MAC 주소는 비교하지 않는다.

**C6-06.** DIST-N 콘솔, 특권 EXEC 모드
```ios
DIST-N# configure terminal
DIST-N(config)# no spanning-tree vlan 200 priority
DIST-N(config)# spanning-tree vlan 200 root primary
DIST-N(config)# end
DIST-N# show spanning-tree vlan 200 | include Priority|This bridge
DIST-N# show running-config | include spanning-tree
```
- 목적: 직접 넣은 값을 지우고 `root primary` 매크로로 다시 루트를 만든 뒤, 결과와 running-config를 C6-05와 비교한다.

```
  Root ID    Priority    24776
             This bridge is the root
  Bridge ID  Priority    24776  (priority 24576 sys-id-ext 200)
DIST-N#show running-config | include spanning-tree
spanning-tree mode pvst
spanning-tree vlan 200 priority 24576
```

결과가 C6-05와 같다. running-config에도 매크로가 넣은 `spanning-tree vlan 200 priority 24576` 줄이 남고 `root primary`라는 낱말은 남지 않는다. 다른 스위치가 모두 기본값(32768)이면 `root primary`와 `priority 24576`은 같은 설정이다.

#### 결과가 다를 때

- C6-05 뒤에도 `This bridge is the root`가 없다: `spanning-tree vlan 200`의 VLAN 번호를 다른 번호로 쳤는지 `show running-config | include spanning-tree`로 확인한다. 우선순위는 VLAN마다 따로 들어간다.
- `Spanning tree instance(s) for vlan 200 does not exist.`: 그 스위치에 VLAN 200이 없거나 VLAN 200을 실어 나르는 포트가 하나도 없다. `show vlan brief`와 `show interfaces trunk`로 확인한다.

#### 원상복구

실습 6-2로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 6.3 포트 역할: 어느 포트를 막는가

루트가 정해지면 스위치마다 포트의 역할을 정한다. 역할은 세 가지이다[2].

- 루트 포트(Root Port, `Root`): 루트가 아닌 스위치에서 루트까지 비용이 가장 낮은 포트 하나. 루트 브리지에는 없다.
- 지정 포트(Designated Port, `Desg`): 링크마다 하나. 그 링크의 양 끝 가운데 루트에 더 가까운 스위치(루트 경로 비용이 낮은 쪽)의 포트이다. 그 링크 쪽으로 BPDU를 보내고 프레임을 전달한다. 루트 브리지의 포트와 PC가 붙은 포트는 모두 지정 포트이다.
- 대체 포트(Alternate Port, `Altn`): 루트 포트도 지정 포트도 아닌 포트. 차단(`BLK`) 상태로 둔다. 루트 포트가 끊기면 루트 포트 자리를 이어받는다.

루트 경로 비용은 루트에서 이 스위치까지 지나는 링크마다, 프레임을 받는 쪽 포트의 비용을 더한 값이다. 포트 비용은 포트 속도로 정해진다.

**표 6-4.** 포트 속도별 STP 기본 비용(802.1D-1998 값, Cisco 스위치 기본값)[3].

| 속도 | 비용 | 이 책의 포트 |
|---|---|---|
| 10 Mbit/s | 100 | 없음 |
| 100 Mbit/s | 19 | FastEthernet(Fa) |
| 1 Gbit/s | 4 | GigabitEthernet(Gi) |
| 10 Gbit/s | 2 | 없음 |

비용이 같은 길이 여럿이면 브리지 ID와 포트 ID로 순서를 가린다. 포트 ID는 포트 우선순위(기본 128)와 포트 번호를 이은 값으로, 출력의 `Prio.Nbr` 칸(`128.25`)이다.

**표 6-5.** 루트 포트와 지정 포트를 가리는 순서. 위에서부터 비교해 값이 낮은 쪽이 이긴다.

| 순서 | 비교하는 값 | 루트 포트를 고를 때 | 지정 포트를 고를 때(링크의 양 끝) |
|---|---|---|---|
| 1 | 루트 경로 비용 | 그 포트로 받은 BPDU의 비용 + 내 포트 비용 | 양 끝 스위치의 루트 경로 비용 |
| 2 | 상대(보낸 쪽) 브리지 ID | BPDU를 보낸 이웃 스위치의 브리지 ID | 양 끝 스위치의 브리지 ID |
| 3 | 상대 포트 ID | 이웃 스위치가 BPDU를 내보낸 포트의 ID | 양 끝 포트의 ID |
| 4 | 자기 포트 ID | 내 포트의 ID(같은 이웃에 두 링크로 붙었을 때) | — |

na-06a에 적용한다. 실습 6-1을 마친 상태에서 VLAN 200의 루트는 `DIST-N`(24776)이고 `DIST-S`와 `LINE-1`은 기본값 32968이다. 링크는 모두 Gi(비용 4)이다.

1. `LINE-1`: Gi0/1로 `DIST-N`에 직접 가면 4, Gi0/2로 `DIST-S`를 거치면 4 + 4 = 8이다. 루트 포트는 Gi0/1, 루트 경로 비용은 4이다.
2. `DIST-S`: Gi0/1로 직접 가면 4, `LINE-1`을 거치면 8이다. 루트 포트는 Gi0/1, 비용 4이다.
3. `DIST-N`의 Gi0/1·Gi0/2: 루트 브리지의 포트이므로 지정 포트이다.
4. `LINE-1` Gi0/2 ↔ `DIST-S` Gi0/2 링크: 양 끝의 루트 경로 비용이 4로 같다. 다음은 브리지 ID이다. 우선순위가 32968로 같으므로 MAC 주소를 보면 `LINE-1`(`0012.…`)이 `DIST-S`(`00da.…`)보다 낮다. 이 링크의 지정 포트는 `LINE-1` Gi0/2이고 `DIST-S` Gi0/2가 대체 포트로 막힌다.

과제는 VLAN 200에서 `LINE-1` Gi0/2가 막히기를 요구한다. 4번 비교에서 `DIST-S`가 이기려면 `DIST-S`의 브리지 ID가 `LINE-1`보다 낮아야 한다. 백업 루트 매크로 `root secondary`(28672)가 그 값을 만든다.

### 실습 6-2. 포트 역할 예측하고 확인하기 (약 10분)

- 목표: 위의 1~4번 예측을 출력으로 확인한다. 백업 루트를 정해 막히는 포트를 `LINE-1` 쪽으로 옮긴다.
- 랩: na-06a(실습 6-1에 이어서).

**C6-07.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# show spanning-tree vlan 200
```
- 목적: 루트가 `DIST-N`으로 바뀐 뒤 `LINE-1`의 루트 포트와 비용을 확인한다.

```
VLAN0200
  Spanning tree enabled protocol ieee
  Root ID    Priority    24776
             Address     00c2.45a1.3a00
             Cost        4
             Port        25(GigabitEthernet0/1)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32968  (priority 32768 sys-id-ext 200)
             Address     0012.dc0d.0700
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

`Root ID`의 주소가 `DIST-N`의 MAC으로 바뀌었다. `Cost 4`, `Port 25(GigabitEthernet0/1)`가 예측 1과 같다. Gi0/2는 예측 4대로 지정 포트이다. 포트 표의 `Cost` 칸은 그 포트 하나의 비용이다. 위쪽 `Root ID` 묶음의 `Cost`가 루트까지 더한 비용이다.

**C6-08.** DIST-S 콘솔, 특권 EXEC 모드
```ios
DIST-S# show spanning-tree vlan 200 | begin Interface
```
- 목적: 막힌 포트가 `DIST-S` Gi0/2인지 확인한다. `| begin Interface`는 `Interface`가 처음 나오는 줄부터 출력한다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

Gi0/2가 `Altn BLK`이다. 브리지 ID 비교에서 `LINE-1`에 졌기 때문이다. 이 상태에서는 `LINE-1`에서 `DIST-S`로 가는 VLAN 200 프레임이 `DIST-N`을 거쳐 간다.

**C6-09.** DIST-S 콘솔, 특권 EXEC 모드
```ios
DIST-S# configure terminal
DIST-S(config)# spanning-tree vlan 200 root secondary
DIST-S(config)# end
DIST-S# show spanning-tree vlan 200 | begin Interface
```
- 목적: `DIST-S`를 VLAN 200의 백업 루트로 정하고 포트 역할이 바뀌는 것을 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

`DIST-S`의 브리지 ID가 28872(28672 + 200)가 되어 `LINE-1`의 32968보다 낮아졌다. 루트 경로 비용은 둘 다 4로 같다. 다음 비교인 브리지 ID에서 `DIST-S`가 이겨 Gi0/2가 지정 포트가 되었다.

**C6-10.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# show spanning-tree vlan 200 | begin Interface
```
- 목적: 막힌 포트가 `LINE-1` Gi0/2로 옮겨 갔는지 확인한다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

`LINE-1` Gi0/2가 `Altn BLK`이다. 분배 스위치 사이 링크는 양쪽 모두 전달 상태가 되었다. 라인 스위치는 루트 쪽 업링크 하나만 쓴다. `DIST-N`이 멈추면 `DIST-S`가 루트를 이어받고 `LINE-1` Gi0/2가 루트 포트가 된다.

#### 결과가 다를 때

- C6-08에서 Gi0/2가 `Desg`이다: 실습 6-1을 건너뛰어 `LINE-1`이 아직 루트이다. C6-06을 먼저 한다.
- C6-09 뒤에도 `DIST-S` Gi0/2가 `Altn`이다: `root secondary`의 VLAN 번호를 확인한다. `show spanning-tree vlan 200 | include Bridge ID`가 `28872`여야 한다.

#### 원상복구

실습 6-3으로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 6.4 Rapid-PVST와 VLAN별 부하 분산

802.1D STP에서 차단 포트가 전달 상태가 되려면 듣기(listening) 15초, 학습(learning) 15초를 지나야 한다. `Forward Delay 15 sec`가 그 시간이다. 링크가 끊겨 대체 경로로 넘어갈 때는 상대의 BPDU가 끊긴 것을 알아차리는 `Max Age` 20초가 앞에 더해질 수 있다. 그동안 그 경로로는 프레임이 지나가지 못한다.

RSTP(Rapid Spanning Tree Protocol, IEEE 802.1w, 지금은 802.1D-2004에 들어감)는 타이머를 기다리지 않고 이웃 스위치와 직접 주고받아 상태를 바꾼다[1][2]. 지정 포트가 상대에게 제안(proposal)을 보내면, 받은 스위치는 자기의 다른 지정 포트를 잠시 막아 루프가 생기지 않게 한 뒤(sync) 동의(agreement)를 돌려준다. 제안한 포트는 동의를 받는 즉시 전달 상태가 된다. 루트 포트가 끊기면 대체 포트가 기다리지 않고 루트 포트가 된다. 잘 설계된 망에서 RSTP는 1초 안쪽으로 수렴한다.

**표 6-6.** 802.1D STP와 RSTP.

| 항목 | 802.1D STP | RSTP(802.1w) |
|---|---|---|
| 포트 상태 | 차단(blocking)·듣기·학습·전달, 꺼짐 | 버림(discarding)·학습·전달. Cisco 출력은 버림을 `BLK`로 표시 |
| 포트 역할 | 루트, 지정, (차단 포트) | 루트, 지정, 대체(`Altn`), 백업(`Back`) |
| 전달까지 걸리는 시간 | 듣기 15초 + 학습 15초 | 제안·동의를 주고받는 즉시 |
| 루트 포트가 끊길 때 | `Max Age` 뒤에 다시 계산 | 대체 포트가 즉시 루트 포트가 됨 |
| PC 포트 | PortFast를 켜야 즉시 전달 | 엣지 포트(Cisco 설정은 PortFast)는 즉시 전달 |
| Cisco의 VLAN별 방식 | PVST+(`spanning-tree mode pvst`, 출력 `ieee`) | Rapid-PVST+(`spanning-tree mode rapid-pvst`, 출력 `rstp`) |

백업 포트는 같은 스위치의 다른 포트가 이미 지정 포트인 같은 구간(허브 등)에 물린 포트이다. 스위치끼리 일대일로 잇는 이 책의 구성에는 나오지 않는다.

Cisco 스위치는 VLAN마다 STP를 하나씩 따로 돌린다(PVST+, Rapid-PVST+). 그래서 VLAN마다 루트를 다르게 정할 수 있다. VLAN 200은 `DIST-N`, VLAN 201은 `DIST-S`를 루트로 두면, `LINE-1`은 VLAN 200 프레임을 Gi0/1로, VLAN 201 프레임을 Gi0/2로 보낸다. 두 업링크가 모두 쓰이므로 부하가 나뉜다. 한쪽이 끊기면 그쪽 VLAN도 남은 업링크로 넘어간다. 여러 VLAN을 몇 개의 인스턴스로 묶는 MST는 NC 10장에서 다룬다.

![도식 6-5](images/ch06/diagram-06-05.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-05.mmd -->

**도식 6-5.** na-06a의 VLAN 200과 VLAN 201 논리 트리. 점선이 막힌 링크이다. 막히는 업링크가 VLAN마다 다르다.

xOC NetSim은 STP를 설정을 바꾸는 즉시 계산한다. 상태도 `FWD`·`BLK` 둘만 있다. 그래서 두 방식의 수렴 시간 차이는 화면으로 볼 수 없다. 출력에서는 `protocol` 줄의 `ieee`·`rstp`만 다르다(6.7).

### 실습 6-3. Rapid-PVST로 바꾸고 VLAN 201의 루트 반대로 두기 (약 10분)

- 목표: 세 스위치를 Rapid-PVST로 바꾼다. VLAN 201은 `DIST-S`가 루트, `DIST-N`이 백업 루트가 되게 한 뒤 두 VLAN의 막힌 포트를 비교한다.
- 랩: na-06a(실습 6-2에 이어서).

**C6-11.** DIST-N 콘솔, 특권 EXEC 모드
```ios
DIST-N# configure terminal
DIST-N(config)# spanning-tree mode rapid-pvst
DIST-N(config)# spanning-tree vlan 201 root secondary
DIST-N(config)# end
```
- 목적: STP 방식을 Rapid-PVST로 바꾸고 VLAN 201의 백업 루트가 된다.

**C6-12.** DIST-S 콘솔, 특권 EXEC 모드
```ios
DIST-S# configure terminal
DIST-S(config)# spanning-tree mode rapid-pvst
DIST-S(config)# spanning-tree vlan 201 root primary
DIST-S(config)# end
```
- 목적: STP 방식을 바꾸고 VLAN 201의 루트가 된다.

**C6-13.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# configure terminal
LINE-1(config)# spanning-tree mode rapid-pvst
LINE-1(config)# end
LINE-1# show spanning-tree vlan 200
```
- 목적: 마지막 스위치를 바꾸고 VLAN 200의 상태를 다시 본다.

```
VLAN0200
  Spanning tree enabled protocol rstp
  Root ID    Priority    24776
             Address     00c2.45a1.3a00
             Cost        4
             Port        25(GigabitEthernet0/1)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32968  (priority 32768 sys-id-ext 200)
             Address     0012.dc0d.0700
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

`protocol` 줄이 `rstp`로 바뀌었다. 루트와 포트 역할은 C6-10과 같다. 방식이 바뀌어도 루트와 포트 역할을 고르는 규칙(표 6-5)은 같기 때문이다. 바뀌는 것은 상태가 바뀔 때 걸리는 시간이다.

**C6-14.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# show spanning-tree vlan 201
```
- 목적: VLAN 201의 루트와 막힌 포트를 VLAN 200과 비교한다.

```
VLAN0201
  Spanning tree enabled protocol rstp
  Root ID    Priority    24777
             Address     00da.a9ed.f700
             Cost        4
             Port        26(GigabitEthernet0/2)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32969  (priority 32768 sys-id-ext 201)
             Address     0012.dc0d.0700
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/2            Desg FWD 19        128.2    P2p
Gi0/1            Altn BLK 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
```

VLAN 201의 루트는 `DIST-S`(24777 = 24576 + 201)이다. 루트 포트는 Gi0/2, 막힌 포트는 Gi0/1이다. VLAN 200과 반대이다. 포트 표에 Fa0/1 대신 Fa0/2가 있는 것은 VLAN 201의 PC(QC-PC)가 Fa0/2에 붙어 있기 때문이다. 포트 표에는 그 VLAN을 실어 나르는 포트만 나온다.

![화면 6-3](images/ch06/screen-06-03.png)

**화면 6-3.** Rapid-PVST로 바꾼 뒤 `LINE-1`의 `show spanning-tree vlan 201`. VLAN 200에서 막혔던 Gi0/2가 루트 포트이고 Gi0/1이 `Altn BLK`이다.
<!-- 촬영: na-06a에 C6-06·C6-09·C6-11~C6-13의 설정을 적용한 뒤 LINE-1 콘솔, enable 뒤 show spanning-tree vlan 201. shots/ch06.json 06-03 -->

**C6-15.** DIST-N 콘솔, 특권 EXEC 모드
```ios
DIST-N# show spanning-tree vlan 201 | include Priority
```
- 목적: VLAN 201의 백업 루트 우선순위를 확인한다.

```
  Root ID    Priority    24777
  Bridge ID  Priority    28873  (priority 28672 sys-id-ext 201)
```

`DIST-N`의 VLAN 201 브리지 우선순위는 28873(28672 + 201)이다. 같은 스위치가 VLAN 200에서는 24776(루트), VLAN 201에서는 28873(백업)이다.

#### 결과가 다를 때

- `protocol`이 `ieee`로 남은 스위치가 있다: 그 스위치에서 `show running-config | include mode`가 `spanning-tree mode rapid-pvst`인지 본다. 방식은 스위치마다 따로 바꾼다. 한 망에 두 방식이 섞여도 STP는 동작하지만 섞인 구간은 802.1D 속도로 수렴한다.
- VLAN 201에서도 Gi0/2가 막혔다: `DIST-S`에서 `root primary`의 VLAN 번호가 201인지 확인한다.

#### 원상복구

실습 6-4로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 6.5 PortFast와 BPDU Guard

PC가 붙은 포트는 다른 스위치로 이어지지 않으므로 루프를 만들지 않는다. 그런데 802.1D에서는 이 포트도 링크가 올라온 뒤 30초 동안 프레임을 전달하지 않는다. 그동안 PC가 DHCP로 주소를 받으려 하면 시간 초과로 실패할 수 있다. PortFast는 이런 포트를 링크가 올라오는 즉시 전달 상태로 두는 Cisco 설정이다[4]. RSTP의 엣지 포트(edge port)와 같은 뜻이다. PortFast를 켠 포트는 `show spanning-tree`의 `Type` 칸에 `Edge`가 붙는다.

PortFast 포트에 누군가 스위치를 꽂으면 루프가 생길 수 있다. 회의실 벽의 PC 포트에 작은 스위치를 꽂고 그 스위치의 다른 포트를 옆 벽 포트에 이으면 두 PC 포트 사이에 루프가 생긴다. BPDU Guard는 PortFast 포트로 BPDU가 들어오면 그 포트를 err-disabled 상태로 내리는 보호 기능이다[4][5]. 스위치는 BPDU를 보내고 PC는 보내지 않으므로, BPDU가 들어왔다는 것은 PC 자리에 스위치가 꽂혔다는 뜻으로 본다. err-disabled는 오류를 감지한 IOS가 포트를 끈 상태이다. 관리자가 친 `shutdown`과 달리 설정에는 아무것도 남지 않고 상태만 바뀐다.

**표 6-7.** PortFast와 BPDU Guard 설정 명령.

| 명령 | 모드 | 하는 일 |
|---|---|---|
| `spanning-tree portfast` | 인터페이스 | 그 포트를 엣지 포트로 둔다(액세스 포트에서만 효과) |
| `spanning-tree bpduguard enable` | 인터페이스 | 그 포트에 BPDU가 들어오면 err-disabled로 내린다 |
| `spanning-tree portfast default` | 전역 | 모든 액세스 포트에 PortFast를 켠다 |
| `spanning-tree portfast bpduguard default` | 전역 | PortFast가 켜진 모든 포트에 BPDU Guard를 켠다 |

err-disabled 포트를 되살리는 순서는 원인 장비를 먼저 치운 뒤 인터페이스에서 `shutdown`, `no shutdown`을 치는 것이다[5]. 원인이 남아 있으면 `no shutdown` 직후 BPDU가 다시 들어와 포트가 다시 err-disabled 된다(실습 6-5에서 확인한다).

### 실습 6-4. LINE-1 작업자 포트 보호 (약 15분)

- 목표: `LINE-1`의 PC 포트 Fa0/1·Fa0/2에 PortFast와 BPDU Guard를 켠다. `Edge` 표시와 PC 통신을 확인한 뒤 na-06a를 채점한다.
- 랩: na-06a(실습 6-3에 이어서).

**C6-16.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# configure terminal
LINE-1(config)# interface range FastEthernet0/1 - 2
LINE-1(config-if)# spanning-tree portfast
LINE-1(config-if)# spanning-tree bpduguard enable
LINE-1(config-if)# end
```
- 목적: 두 PC 포트에 한 번에 PortFast와 BPDU Guard를 켠다. `interface range`는 여러 인터페이스를 한꺼번에 설정하는 명령으로, `-` 앞뒤에 빈칸을 둔다.

```
%Warning: portfast should only be enabled on ports connected to a single
 host. Connecting hubs, concentrators, switches, bridges, etc... to this
 interface  when portfast is enabled, can cause temporary bridging loops.
 Use with CAUTION

%Portfast has been configured on Fa0/1, Fa0/2 but will only
 have effect when the interface is in a non-trunking mode.
```

경고문은 PortFast를 PC 한 대가 붙은 포트에만 켜라는 안내이다. 둘째 문단은 트렁크가 아닌 포트에서만 효과가 있다는 안내이다. 경고는 설정을 막지 않는다.

**C6-17.** LINE-1 콘솔, 특권 EXEC 모드
```ios
LINE-1# show spanning-tree vlan 200 | begin Interface
LINE-1# show spanning-tree vlan 201 | begin Interface
LINE-1# show running-config interface FastEthernet0/1
```
- 목적: 두 PC 포트가 `Edge`로 표시되는지, 설정 줄이 들어갔는지 확인한다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p Edge
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
LINE-1#show spanning-tree vlan 201 | begin Interface
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/2            Desg FWD 19        128.2    P2p Edge
Gi0/1            Altn BLK 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
LINE-1#show running-config interface FastEthernet0/1
Building configuration...

Current configuration : 120 bytes
!
interface FastEthernet0/1
 switchport access vlan 200
 switchport mode access
 spanning-tree portfast
 spanning-tree bpduguard enable
end
```

Fa0/1(VLAN 200)과 Fa0/2(VLAN 201)의 `Type` 칸이 `P2p Edge`이다. `P2p`는 상대가 하나뿐인 전이중 링크(point-to-point)라는 표시이다. BPDU Guard는 `show spanning-tree`에 나오지 않으므로 running-config의 `spanning-tree bpduguard enable` 줄로 확인한다.

**C6-18.** HMI-1 명령 프롬프트
```cmd
C:\> ping 10.30.200.10
```
- 목적: VLAN 200의 HMI-1에서 MES-SRV(`DIST-S` Fa0/1)로 통신되는지 확인한다.

```
Ping statistics for 10.30.200.10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

HMI-1의 프레임은 `LINE-1` Gi0/1 → `DIST-N` → `DIST-S`로 간다. `LINE-1` Gi0/2가 VLAN 200에서 막혀 있기 때문이다.

**C6-19.** QC-PC 명령 프롬프트
```cmd
C:\> ping 10.30.201.10
```
- 목적: VLAN 201의 QC-PC에서 QC-SRV(`DIST-N` Fa0/1)로 통신되는지 확인한다.

```
Ping statistics for 10.30.201.10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

QC-PC의 프레임은 반대로 `LINE-1` Gi0/2 → `DIST-S` → `DIST-N`으로 간다.

상단의 「채점」을 누른다. 13개 항목이 모두 통과하면 `채점 결과 19 / 19점 (100%)`이 나온다.

![화면 6-4](images/ch06/screen-06-04.png)

**화면 6-4.** na-06a 채점 결과. Rapid-PVST, VLAN별 루트·백업 루트, `LINE-1`의 막힌 포트, Edge, BPDU Guard, ping 두 쌍까지 13개 항목이 통과했다.
<!-- 촬영: na-06a 정답 적용 뒤 채점. shots/ch06.json 06-04 -->

#### 결과가 다를 때

- `Edge`가 붙지 않는다: 포트가 액세스 포트인지 `show running-config interface FastEthernet0/1`의 `switchport mode access`로 확인한다. 트렁크 포트에는 `spanning-tree portfast`가 효과가 없다.
- 채점의 「LINE-1 Fa0/1-2 BPDU Guard」만 실패한다: Fa0/2에도 `spanning-tree portfast`와 `spanning-tree bpduguard enable`이 있는지 본다. `interface range` 대신 Fa0/1 하나만 설정한 경우이다.
- 「VLAN 200 백업 루트 우선순위」가 실패한다: `DIST-S`의 VLAN 200 브리지 우선순위가 28872인지 C6-09로 확인한다.

#### 원상복구

랩을 다시 불러온다.

## 6.6 누리마켓 본사의 루트 배치와 링크 비용

6.2~6.5의 규칙을 누리마켓 n1(도식 6-3)에 적용한다. 계획은 표 6-8과 같다. 부서 VLAN을 두 분배 스위치에 나눠 루트로 두어, 층 스위치의 두 업링크가 모두 쓰이게 한다.

**표 6-8.** 누리마켓 n1의 STP 계획.

| VLAN | 루트 | 백업 루트 | 층 스위치에서 막힐 업링크 |
|---|---|---|---|
| 10(영업), 20(개발), 99(관리) | `HQ-D1` | `HQ-D2` | Gi0/2(`HQ-D2` 쪽) |
| 30(경영지원), 40(손님 무선) | `HQ-D2` | `HQ-D1` | Gi0/1(`HQ-D1` 쪽) |

n1에는 na-06a에 없던 차이가 하나 있다. 분배 스위치 사이 링크 Fa0/23은 100 Mbit/s라서 비용이 19이다. 스위치마다 Gi 포트가 둘뿐이고 둘 다 층 스위치 업링크에 쓰였기 때문이다. VLAN 10에서 `HQ-D1`이 루트일 때 `HQ-D2`의 루트 경로 비용을 계산하면 도식 6-6이 된다.

![도식 6-6](images/ch06/diagram-06-06.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-06.mmd -->

**도식 6-6.** VLAN 10에서 `HQ-D2`가 루트 `HQ-D1`까지 가는 두 길의 비용. `HQ-A2`를 거치는 길도 4 + 4 = 8이다.

Fa0/23로 직접 가면 0 + 19 = 19, `HQ-A1`을 거치면 `HQ-A1`의 루트 경로 비용 4에 `HQ-D2` Gi0/1의 비용 4를 더한 8이다. 8이 작으므로 `HQ-D2`의 루트 포트는 층 스위치 쪽 Gi0/1이 되고 Fa0/23은 막힌다. 루트만 옮겨서는 분배 스위치 사이 링크가 계속 막혀 있다. Fa0/23의 비용을 낮춰 이 길이 이기게 한다.

비용은 BPDU를 받는 쪽 포트에서 더해진다. VLAN 10에서는 `HQ-D2`가 Fa0/23으로 BPDU를 받으므로 `HQ-D2` Fa0/23의 비용이 쓰인다. VLAN 30에서는 `HQ-D1` Fa0/23의 비용이 쓰인다. 그래서 양 끝에 같은 값을 넣는다. 넣을 값은 표 6-9로 정한다. 표의 값은 시뮬레이터에서 `HQ-D2` Fa0/23 비용을 바꿔 가며 확인했다.

**표 6-9.** `HQ-D2` Fa0/23 비용에 따른 VLAN 10 포트 역할(루트 `HQ-D1`, 백업 루트 `HQ-D2`).

| Fa0/23 비용 | `HQ-D2` 루트 경로 비용 | `HQ-D2` Fa0/23 | `HQ-D2` Gi0/1·Gi0/2 | 층 스위치 Gi0/2 |
|---|---|---|---|---|
| 19(기본값), 9 | 8 | `Altn BLK` | Gi0/1 `Root`, Gi0/2 `Altn BLK` | `Desg FWD` |
| 8 | 8 | `Root FWD`(비용이 같아 보낸 쪽 브리지 ID에서 `HQ-D1`이 이김) | 둘 다 `Altn BLK` | `Desg FWD` |
| 5~7 | 5~7 | `Root FWD` | 둘 다 `Altn BLK` | `Desg FWD` |
| 4 이하 | 4 이하 | `Root FWD` | 둘 다 `Desg FWD` | `Altn BLK` |

비용이 5~8이면 분배 스위치 사이 링크는 살아난다. 그러나 층 스위치(루트 경로 비용 4)가 `HQ-D2`보다 루트에 가까워져 `HQ-D2`의 아래쪽 포트가 막힌다. 그러면 VLAN 10에서 `HQ-D2`에 붙은 층 스위치 업링크가 쓸모가 없어지고 과제의 요구(층 스위치 Gi0/2가 `Altn`)도 맞지 않는다. 비용이 4이면 층 스위치와 `HQ-D2`의 루트 경로 비용이 4로 같다. 브리지 ID에서 `HQ-D2`(28682)가 층 스위치(32778)를 이겨 층 스위치 Gi0/2가 막힌다. 이 책에서는 Gi 링크와 같은 4를 넣는다.

### 실습 6-5. 누리마켓 본사 루트 배치와 링크 비용 (약 40분)

- 목표: n1 네 스위치를 Rapid-PVST로 바꾸고 표 6-8대로 루트를 정한 뒤, Fa0/23 비용을 조정하고 층 스위치 PC 포트를 보호한다.
- 랩: `NA 6-2 — 누리마켓 본사 루트 배치와 링크 비용`. 5장 `na-05c-hq-svi`의 끝 상태에 `HQ-D2`(Vlan99 `10.20.99.3`), 새 트렁크 세 개, 회의실 스위치 MEET-SW(설정 없음, `HQ-A1` Fa0/6)와 그 아래 MEET-PC(`10.20.10.31`)를 더한 상태에서 시작한다.
- 예제: `examples/ch06/`

1. NetSim 상단의 「실습」에서 `NA 6-2 — 누리마켓 본사 루트 배치와 링크 비용`을 연다. 화면 6-1의 캔버스가 나온다.
2. 바꾸기 전의 상태를 기록한다.

**C6-20.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# show spanning-tree vlan 10
```
- 목적: 기본값에서 VLAN 10의 루트가 어느 스위치인지 기록한다.

```
VLAN0010
  Spanning tree enabled protocol ieee
  Root ID    Priority    32778
             Address     0052.d552.4900
             This bridge is the root
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32778  (priority 32768 sys-id-ext 10)
             Address     0052.d552.4900
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Fa0/6            Desg FWD 19        128.6    P2p
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

1층 스위치 `HQ-A1`이 VLAN 10의 루트이다. 네 스위치가 모두 기본 우선순위이고 `HQ-A1`의 MAC `0052.d552.4900`이 가장 낮기 때문이다(`HQ-A2` `006e.…`, `HQ-D1` `009a.…`, `HQ-D2` `00ee.…`). VLAN 20·30·40·99도 같은 이유로 `HQ-A1`이 루트이다.

**C6-21.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# show spanning-tree vlan 10
```
- 목적: 화면 6-1의 주황 점(`HQ-D2` Fa0/23)이 어떤 역할인지 확인한다.

```
VLAN0010
  Spanning tree enabled protocol ieee
  Root ID    Priority    32778
             Address     0052.d552.4900
             Cost        4
             Port        25(GigabitEthernet0/1)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    32778  (priority 32768 sys-id-ext 10)
             Address     00ee.1329.7800
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/23           Altn BLK 19        128.23   P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

`HQ-D2`는 루트 `HQ-A1`에 Gi0/1로 직접 붙어 있어 비용 4이다. Fa0/23은 `HQ-D1`(비용 4)과 `HQ-D2`(비용 4)의 비용이 같다. 브리지 ID에서 MAC이 낮은 `HQ-D1`이 이겨 `HQ-D2` 쪽이 `Altn BLK`이다. 운영팀이 지적한 「분배 스위치 사이 링크가 막혀 있다」가 이 줄이다.

3. 네 스위치를 Rapid-PVST로 바꾸고 표 6-8대로 루트를 정한다. VLAN 목록은 쉼표로 이어 한 줄에 쓸 수 있다.

**C6-22.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# spanning-tree mode rapid-pvst
HQ-D1(config)# spanning-tree vlan 10,20,99 root primary
HQ-D1(config)# spanning-tree vlan 30,40 root secondary
HQ-D1(config)# end
```
- 목적: `HQ-D1`을 VLAN 10·20·99의 루트, VLAN 30·40의 백업 루트로 정한다.

**C6-23.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# spanning-tree mode rapid-pvst
HQ-D2(config)# spanning-tree vlan 30,40 root primary
HQ-D2(config)# spanning-tree vlan 10,20,99 root secondary
HQ-D2(config)# end
```
- 목적: `HQ-D2`를 VLAN 30·40의 루트, VLAN 10·20·99의 백업 루트로 정한다.

**C6-24.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# spanning-tree mode rapid-pvst
HQ-A1(config)# end
```
- 목적: 1층 스위치의 STP 방식을 바꾼다. 층 스위치의 우선순위는 기본값으로 둔다.

**C6-25.** HQ-A2 콘솔
```ios
HQ-A2> enable
HQ-A2# configure terminal
HQ-A2(config)# spanning-tree mode rapid-pvst
HQ-A2(config)# end
```
- 목적: 2층 스위치의 STP 방식을 바꾼다.

4. 루트를 옮긴 뒤 `HQ-D2`의 VLAN 10을 다시 본다.

**C6-26.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show spanning-tree vlan 10
```
- 목적: 루트가 아닌 분배 스위치의 루트 포트가 어디로 잡혔는지 본다.

```
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     009a.1e00.a300
             Cost        8
             Port        25(GigabitEthernet0/1)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    28682  (priority 28672 sys-id-ext 10)
             Address     00ee.1329.7800
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/23           Altn BLK 19        128.23   P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

루트는 `HQ-D1`(24586 = 24576 + 10)로 바뀌었다. `HQ-D2`는 백업 루트(28682)이다. 그런데 `Cost 8`, `Port 25(GigabitEthernet0/1)`이다. 도식 6-6의 계산대로 `HQ-A1`을 거치는 8이 Fa0/23의 19보다 작아 루트 포트가 층 스위치 쪽으로 잡혔다. Gi0/2도 `HQ-A2`를 거치는 비용 8이다. 그러나 보낸 쪽 브리지 ID에서 `HQ-A1`(`0052.…`)이 `HQ-A2`(`006e.…`)보다 낮아 Gi0/1이 루트 포트가 되고 Gi0/2는 대체 포트이다. 이 상태에서 `HQ-D1`과 `HQ-D2` 사이 VLAN 10 프레임은 `HQ-A1`을 거친다.

![화면 6-5](images/ch06/screen-06-05.png)

**화면 6-5.** 루트만 옮긴 뒤 `HQ-D2`의 `show spanning-tree vlan 10`. 루트 경로 비용이 8이고 Fa0/23이 여전히 `Altn BLK`이다.
<!-- 촬영: na-06b에 C6-22~C6-25의 설정을 적용한 뒤 HQ-D2 콘솔, enable 뒤 show spanning-tree vlan 10. shots/ch06.json 06-05 -->

5. Fa0/23의 비용을 4로 바꾼다. 먼저 VLAN 10에서 쓰이는 `HQ-D2` 쪽이다.

**C6-27.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface FastEthernet0/23
HQ-D2(config-if)# spanning-tree cost 4
HQ-D2(config-if)# end
HQ-D2# show spanning-tree vlan 10
```
- 목적: `HQ-D2` Fa0/23의 STP 비용을 4로 정하고 루트 포트가 Fa0/23으로 바뀌는지 본다. `spanning-tree cost`는 그 포트의 비용을 모든 VLAN에 대해 바꾼다.

```
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     009a.1e00.a300
             Cost        4
             Port        23(FastEthernet0/23)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    28682  (priority 28672 sys-id-ext 10)
             Address     00ee.1329.7800
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/23           Root FWD 4         128.23   P2p
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

루트 경로 비용이 4, 루트 포트가 Fa0/23이다. Gi0/1·Gi0/2는 지정 포트가 되었다. 표 6-9의 마지막 줄과 같다.

**C6-28.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show spanning-tree vlan 30 | begin Interface
```
- 목적: `HQ-D2` 쪽만 바꾼 상태에서 VLAN 30의 `HQ-D1` 포트를 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/23           Altn BLK 19        128.23   P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

VLAN 30에서는 `HQ-D1`이 Fa0/23으로 BPDU를 받는 쪽이다. `HQ-D1` Fa0/23의 비용은 아직 19이므로 VLAN 10에서 본 문제가 VLAN 30에서 되풀이된다.

**C6-29.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface FastEthernet0/23
HQ-D1(config-if)# spanning-tree cost 4
HQ-D1(config-if)# end
HQ-D1# show spanning-tree vlan 30
```
- 목적: `HQ-D1` 쪽에도 같은 비용을 넣고 VLAN 30을 확인한다.

```
VLAN0030
  Spanning tree enabled protocol rstp
  Root ID    Priority    24606
             Address     00ee.1329.7800
             Cost        4
             Port        23(FastEthernet0/23)
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    28702  (priority 28672 sys-id-ext 30)
             Address     009a.1e00.a300
             Hello Time  2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  20

Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/23           Root FWD 4         128.23   P2p
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
```

VLAN 30의 루트는 `HQ-D2`(24606 = 24576 + 30)이고 `HQ-D1`은 백업 루트(28702)이다. `HQ-D1`의 루트 포트가 Fa0/23으로 바뀌었다.

**C6-30.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show spanning-tree vlan 10 | begin Interface
HQ-A1# show spanning-tree vlan 30 | begin Interface
```
- 목적: 층 스위치에서 VLAN마다 막힌 업링크가 표 6-8과 같은지 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
Fa0/6            Desg FWD 19        128.6    P2p
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
HQ-A1#show spanning-tree vlan 30 | begin Interface
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/13           Desg FWD 19        128.13   P2p
Gi0/1            Altn BLK 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
```

VLAN 10은 Gi0/2(`HQ-D2` 쪽), VLAN 30은 Gi0/1(`HQ-D1` 쪽)이 `Altn BLK`이다. `HQ-A2`도 같은 모양이다(채점 항목 「VLAN 30: HQ-A2 Gi0/1 Altn BLK」). VLAN 10에 회의실 포트 Fa0/6이 아직 `Desg FWD`로 남아 있다.

![도식 6-7](images/ch06/diagram-06-07.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-07.mmd -->

**도식 6-7.** 비용을 조정한 뒤의 VLAN 10·20·99와 VLAN 30·40 논리 트리. 분배 스위치 사이 링크는 두 트리 모두에서 쓰인다. 층 스위치는 VLAN마다 다른 업링크를 쓴다.

6. 층 스위치의 PC 포트 Fa0/1~Fa0/18에 PortFast와 BPDU Guard를 켠다. 회의실 포트 Fa0/6도 이 범위에 들어 있다.

**C6-31.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface range FastEthernet0/1 - 18
HQ-A1(config-if)# spanning-tree portfast
HQ-A1(config-if)# spanning-tree bpduguard enable
HQ-A1(config-if)# end
```
- 목적: 1층 PC 포트 18개에 PortFast와 BPDU Guard를 켠다.

```
%Warning: portfast should only be enabled on ports connected to a single
 host. Connecting hubs, concentrators, switches, bridges, etc... to this
 interface  when portfast is enabled, can cause temporary bridging loops.
 Use with CAUTION

...
 have effect when the interface is in a non-trunking mode.
```

생략한 줄에는 PortFast를 켠 포트 18개의 이름이 이어진다. BPDU Guard를 켜는 순간 MEET-SW가 보내는 BPDU가 Fa0/6에 들어와 포트가 내려간다. 콘솔 창에는 `spanning-tree bpduguard enable` 줄 뒤에 C6-33과 같은 로그 네 줄이 찍힌다. 결과를 두 명령으로 확인한다.

**C6-32.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show interfaces status | include connected|err
```
- 목적: 포트 상태 표에서 연결된 포트와 err-disabled 포트만 본다. `connected|err`는 두 낱말 가운데 하나가 들어간 줄을 고른다.

```
Fa0/1                        connected    10         auto    a-100  10/100BaseTX
Fa0/6                        err-disabled 10         auto    a-100  10/100BaseTX
Fa0/7                        connected    20         auto    a-100  10/100BaseTX
Fa0/13                       connected    30         auto    a-100  10/100BaseTX
Gi0/1                        connected    trunk      auto    a-1000 10/100/1000BaseTX
Gi0/2                        connected    trunk      auto    a-1000 10/100/1000BaseTX
```

`show interfaces status`는 포트마다 한 줄로 이름(`Name`), 상태(`Status`), VLAN, 이중 방식, 속도, 종류를 보인다. Fa0/6의 `Status`가 `err-disabled`이다. PC가 붙은 Fa0/1·Fa0/7·Fa0/13은 PortFast를 켠 뒤에도 `connected`이다. PC는 BPDU를 보내지 않기 때문이다.

![화면 6-6](images/ch06/screen-06-06.png)

**화면 6-6.** BPDU Guard를 켠 뒤 `HQ-A1`의 `show interfaces status | include connected|err`. Fa0/6만 `err-disabled`이다.
<!-- 촬영: na-06b 정답 적용 뒤 HQ-A1 콘솔, enable 뒤 show interfaces status | include connected|err. shots/ch06.json 06-06 -->

**C6-33.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show logging
```
- 목적: 포트를 내린 원인을 로그에서 찾는다.

```
Syslog logging: enabled (0 messages dropped, 0 flushes, 0 overruns)

    Console logging: level debugging, 4 messages logged
    Monitor logging: level debugging, 0 messages logged
    Buffer logging:  level debugging, 4 messages logged
    Timestamp logging messages: disabled

    Trap logging: level informational, 0 message lines logged

Log Buffer (8192 bytes):

%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port FastEthernet0/6 with BPDU Guard enabled. Disabling port.
%PM-4-ERR_DISABLE: bpduguard error detected on Fa0/6, putting Fa0/6 in err-disable state
%LINK-3-UPDOWN: Interface FastEthernet0/6, changed state to down
%LINEPROTO-5-UPDOWN: Line protocol on Interface FastEthernet0/6, changed state to down
```

`show logging`은 장비가 메모리에 쌓아 둔 로그(`Log Buffer`)를 보인다. 첫 줄 `%SPANTREE-2-BLOCK_BPDUGUARD`는 BPDU Guard가 켜진 Fa0/6에서 BPDU를 받아 포트를 끈다는 기록이다. 둘째 줄 `%PM-4-ERR_DISABLE`은 원인(`bpduguard`)과 함께 포트를 err-disable 상태로 둔다는 기록이다. `%` 뒤의 낱말은 기능 이름, 숫자는 심각도(0이 가장 심각)이다. 이어서 링크와 회선 프로토콜이 내려갔다는 기록이 나온다. err-disabled 포트를 찾으면 이 두 줄로 원인을 확인한다.

![화면 6-7](images/ch06/screen-06-07.png)

**화면 6-7.** `HQ-A1`의 `show logging`. BPDU Guard가 Fa0/6을 내린 두 줄과 링크가 내려간 두 줄이 있다.
<!-- 촬영: na-06b에 C6-22~C6-29와 HQ-A2 설정을 적용하고 HQ-A1 콘솔에서 C6-31을 친 뒤 show logging. shots/ch06.json 06-07 -->

**C6-34.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show interfaces FastEthernet0/6
```
- 목적: 한 포트의 자세한 상태에서 err-disabled 표시를 본다.

```
FastEthernet0/6 is down (err-disabled), line protocol is down (err-disabled)
  Hardware is Lance, address is 0052.d552.4906 (bia 0052.d552.4906)
```

첫 줄의 `(err-disabled)`가 관리자가 끈 `administratively down`과 구별되는 표시이다.

**C6-35.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# configure terminal
HQ-A2(config)# interface range FastEthernet0/1 - 18
HQ-A2(config-if)# spanning-tree portfast
HQ-A2(config-if)# spanning-tree bpduguard enable
HQ-A2(config-if)# end
HQ-A2# show spanning-tree vlan 30 | begin Interface
```
- 목적: 2층 PC 포트에도 같은 보호를 넣고 VLAN 30의 포트를 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/13           Desg FWD 19        128.13   P2p Edge
Gi0/1            Altn BLK 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
```

Fa0/13(PC30-2)이 `Edge`이다. 업링크는 VLAN 30에서 Gi0/1이 막히고 Gi0/2가 루트 포트이다. 2층에는 스위치가 꽂힌 포트가 없으므로 err-disabled 포트가 생기지 않는다.

7. PC 사이 통신을 확인한다.

**C6-36.** MEET-PC 명령 프롬프트
```cmd
C:\> ping 10.20.10.21
```
- 목적: 회의실 스위치 아래의 PC가 끊겼는지 확인한다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.10.21:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

MEET-PC는 같은 VLAN 10의 PC10-1(`10.20.10.21`)에도 닿지 않는다. Fa0/6이 내려가 MEET-SW가 망에서 떨어졌다.

**C6-37.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 같은 VLAN의 층 사이 통신(1층 PC10-1 → 2층 PC10-2)을 확인한다.

```
Ping statistics for 10.20.10.22:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C6-38.** PC30-2 명령 프롬프트
```cmd
C:\> ping 10.20.20.21
```
- 목적: 다른 VLAN 사이 통신(VLAN 30 → VLAN 20)이 `HQ-D1`의 SVI를 거쳐 되는지 확인한다.

```
Request timed out.
Ping statistics for 10.20.20.21:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 응답이 빠진 것은 `HQ-D1`이 PC20-1의 MAC을 ARP로 찾는 동안 첫 패킷을 버렸기 때문이다(2.5). 다시 치면 4개 모두 온다.

**C6-39.** PC20-2 명령 프롬프트
```cmd
C:\> ping 10.20.99.3
```
- 목적: `HQ-D2`의 관리 주소에 닿는지 확인한다.

```
Request timed out.
Ping statistics for 10.20.99.3:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

상단의 「채점」을 누른다. 20개 항목이 모두 통과하면 `채점 결과 23 / 23점 (100%)`이 나온다.

![화면 6-8](images/ch06/screen-06-08.png)

**화면 6-8.** 실습 6-5를 마친 캔버스. Fa0/23 양 끝이 초록이다. 층 스위치 업링크 네 끝은 주황, `HQ-A1` Fa0/6과 MEET-SW 사이는 빨강이다.
<!-- 촬영: na-06b 정답 적용 뒤, 「전체 보기」 뒤 캔버스. shots/ch06.json 06-08 -->

화면 6-8에서 층 스위치 업링크 네 끝이 모두 주황이다. 주황 점은 어느 VLAN에서든 막혀 있으면 켜지므로, VLAN 10에서 막힌 Gi0/2와 VLAN 30에서 막힌 Gi0/1이 함께 주황으로 보인다. 어느 VLAN에서 막혔는지는 C6-30의 출력으로 가린다.

![화면 6-9](images/ch06/screen-06-09.png)

**화면 6-9.** na-06b 채점 결과. 루트 배치, 분배 스위치 사이 루트 포트, 층 스위치 대체 포트, Edge, BPDU Guard, err-disabled, ping 세 쌍까지 20개 항목이 통과했다.
<!-- 촬영: na-06b 정답 적용 뒤 채점. shots/ch06.json 06-09 -->

8. 채점을 마친 뒤 err-disabled 포트를 되살리는 순서를 확인한다. 과제는 회의실 스위치를 철거할 때까지 포트를 내려 두라고 하므로, 이 단계를 하면 채점의 err-disabled 항목이 실패한다. 채점 뒤에만 한다.

**C6-40.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface FastEthernet0/6
HQ-A1(config-if)# shutdown
HQ-A1(config-if)# no shutdown
HQ-A1(config-if)# end
HQ-A1# show interfaces status | include Fa0/6
```
- 목적: 원인 장비(MEET-SW)를 연결한 채 포트를 다시 켜 본다.

```
Fa0/6                        err-disabled 10         auto    a-100  10/100BaseTX
```

`no shutdown`으로 포트가 켜지는 즉시 MEET-SW의 BPDU가 다시 들어와 err-disabled로 돌아간다. `show logging`에는 `%SPANTREE-2-BLOCK_BPDUGUARD`가 한 번 더 쌓인다.

9. 캔버스에서 `HQ-A1`과 MEET-SW 사이 케이블을 오른쪽 클릭하고 「연결 해제」를 누른다. 회의실 스위치를 뽑은 것과 같다.

**C6-41.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# configure terminal
HQ-A1(config)# interface FastEthernet0/6
HQ-A1(config-if)# shutdown
HQ-A1(config-if)# no shutdown
HQ-A1(config-if)# end
HQ-A1# show interfaces status | include Fa0/6
```
- 목적: 원인 장비를 치운 뒤 포트를 되살린다.

```
Fa0/6                        notconnect   10         auto    a-100  10/100BaseTX
```

Fa0/6이 `notconnect`가 되었다. err-disabled가 풀렸다. 케이블이 없으므로 연결 대기 상태이다. 회의실 벽 포트에 PC를 꽂으면 `connected`가 된다.

#### 결과가 다를 때

- C6-27 뒤에도 `HQ-D2` Fa0/23이 `Altn`이다: `spanning-tree cost`를 다른 인터페이스에 넣었는지 `show running-config interface FastEthernet0/23`으로 확인한다. 비용이 9 이상이면 층 스위치 쪽 8이 이긴다(표 6-9).
- Fa0/23은 `Root`인데 층 스위치 Gi0/2가 `Desg`이고 `HQ-D2` Gi0/1·Gi0/2가 `Altn`이다: 비용을 5~8로 넣었다. 4 이하로 바꾼다.
- VLAN 10은 맞는데 VLAN 30만 틀리다: `HQ-D1` 쪽 Fa0/23 비용을 넣지 않았다(C6-28의 상태). C6-29를 한다.
- 채점의 「HQ-D1·HQ-D2·HQ-A2 Rapid-PVST」가 실패한다: 이 항목은 `HQ-A2`의 `show spanning-tree vlan 30`에서 `rstp`를 본다. `HQ-A2`의 C6-25를 빠뜨렸는지 확인한다.
- Fa0/6이 err-disabled 되지 않는다: Fa0/6에 `spanning-tree bpduguard enable`이 있는지 `show running-config interface FastEthernet0/6`으로 본다. `interface range FastEthernet0/1 - 18`의 범위를 확인한다.

#### 원상복구

랩을 다시 불러온다. 7장 실습 `na-07b`는 이 랩의 정답 상태(루트 배치, Fa0/23 비용 4, PC 포트 보호)에서 Fa0/24 링크를 더해 시작한다.

## 6.7 실제 장비와의 차이

- STP는 설정을 바꾸는 즉시 다시 계산된다. 듣기·학습 상태와 Hello·Forward Delay·Max Age 타이머가 동작하지 않는다. 포트 상태는 `FWD`·`BLK` 둘뿐이다. 출력의 `Hello Time 2 sec Max Age 20 sec Forward Delay 15 sec` 줄은 기본값을 보일 뿐이다.
- `spanning-tree mode pvst`와 `rapid-pvst`의 차이는 출력의 `protocol` 줄(`ieee`·`rstp`)뿐이다. 수렴 시간 차이와 PortFast의 효과(링크가 올라온 뒤 전달까지 걸리는 시간)는 볼 수 없다.
- STP를 끈 루프에서도 브로드캐스트 폭주와 MAC 주소 표 흔들림이 일어나지 않는다. 플러딩이 장비·VLAN마다 한 번만 방문한다. 시뮬레이션 모드에는 BPDU 이벤트가 기록되지 않는다.
- `root primary`는 다른 스위치의 우선순위와 관계없이 항상 24576을 넣는다. 실제 장비는 현재 루트의 우선순위가 24576보다 낮으면 그보다 4096 작은 값을 넣는다[3].
- `show spanning-tree`의 `Type` 칸은 항상 `P2p`, `Aging Time`은 `20`으로 고정이다. 실제 장비는 링크 종류(`P2p`, `Shr`)를 따르고 `Aging Time  300 sec`로 단위를 붙인다. `show spanning-tree summary`·`root`·`interface`는 없다.
- `show spanning-tree`의 `Port` 줄은 `25(GigabitEthernet0/1)`로 붙여 쓴다. 실제 IOS는 번호와 괄호 사이에 빈칸이 있다.
- PortFast 경고문은 `interface range`로 여러 포트를 설정해도 한 번만 나오고 포트 이름을 줄여 쓴다(`Fa0/1, Fa0/2`). 실제 장비는 포트마다 경고를 찍는다.
- 인터페이스 `spanning-tree vlan <목록> port-priority`는 VLAN 목록을 무시하고 모든 VLAN의 포트 우선순위를 바꾼다. 실제 장비는 지정한 VLAN에만 적용한다.
- `| include`가 대소문자를 가리지 않는다. 실제 IOS의 출력 필터는 대소문자를 가린다.
- 스위치에 Gi 포트가 둘뿐이라 분배 스위치 사이를 Fa로 잇는다. 실제 설계에서는 분배 스위치 사이를 가장 빠른 링크로 잇고 이중으로 묶는다(7장).

## 6.8 정리

- 이중화한 2계층 망에는 루프가 생긴다. TTL이 없는 이더넷 프레임은 루프를 끝없이 돌아 브로드캐스트 폭주, MAC 주소 표 흔들림, 프레임 중복을 일으킨다(표 6-1). STP는 포트 일부를 막아 트리를 만든다. 캔버스의 주황 점이 막힌 포트이다.
- 브리지 ID가 가장 낮은 스위치가 루트이다. 우선순위는 4096 단위이고 출력에는 VLAN 번호가 더해져 보인다(32768 + 200 = 32968). 기본값에서는 MAC이 가장 낮은 `LINE-1`·`HQ-A1`이 루트였다. `root primary`(24576)와 `priority 24576`은 같은 running-config 줄을 남겼다(표 6-2).
- 루트 포트는 루트 경로 비용이 가장 낮은 포트, 지정 포트는 링크마다 루트에 가까운 쪽, 나머지는 대체 포트(`Altn BLK`)이다. 비용이 같으면 브리지 ID와 포트 ID로 가린다(표 6-5). na-06a에서 `root secondary`가 막히는 포트를 `DIST-S` Gi0/2에서 `LINE-1` Gi0/2로 옮겼다.
- Rapid-PVST는 제안·동의로 빠르게 수렴하고(표 6-6), VLAN마다 루트를 달리 두면 층 스위치가 VLAN마다 다른 업링크를 쓴다(도식 6-5, 6-7).
- n1에서는 Fa0/23(비용 19)이 층 스위치를 거치는 길(4 + 4 = 8)에 져서 루트만 옮겨도 막혀 있었다. Fa0/23 양 끝 비용을 4로 넣어 분배 스위치 사이 링크를 살리고 층 스위치 업링크를 막았다(표 6-9).
- PC 포트에 PortFast와 BPDU Guard를 켜자 회의실 스위치가 꽂힌 `HQ-A1` Fa0/6이 `err-disabled`가 되었다. 원인은 `show logging`의 `%SPANTREE-2-BLOCK_BPDUGUARD`로 찾는다. 원인을 치운 뒤 `shutdown`·`no shutdown`으로 되살렸다. 남긴 기록: 바꾸기 전 `HQ-A1`의 VLAN 10 출력, `HQ-D2`의 비용 조정 전·후 출력, BPDU Guard 로그.

## 6.9 확인 문제

1. `show spanning-tree vlan 30`에서 `Bridge ID Priority`가 `28702`이다. 설정한 우선순위 값과, 그 값을 넣었을 매크로 명령을 쓰라.
2. 스위치 A(우선순위 32768, MAC `00aa.0000.0001`), B(24576, `00bb.0000.0001`), C(32768, `0011.0000.0001`)가 Gi 링크(비용 4)로 삼각형을 이룬다. VLAN 1의 루트 브리지, A와 C의 루트 포트가 향하는 스위치, 막히는 포트를 고르라.
3. 층 스위치 PC 포트에 PortFast만 켜고 BPDU Guard를 켜지 않으면 어떤 위험이 남는가?
4. `show interfaces status`에서 Fa0/20이 `err-disabled`이다. 원인을 확인할 명령과 포트를 되살리는 순서를 쓰라.
5. VLAN 10과 VLAN 30의 루트를 서로 다른 분배 스위치에 두는 이유를 링크 사용 관점에서 쓰라.
6. 실습 6-5에서 Fa0/23 양 끝 비용을 6으로 넣었다. VLAN 10에서 `HQ-D2`의 Fa0/23, Gi0/1, Gi0/2와 `HQ-A1` Gi0/2의 역할을 쓰라.

### 답

1. 28672(28702 - 30). `spanning-tree vlan 30 root secondary`.
2. 루트는 B(우선순위가 가장 낮다). A와 C의 루트 포트는 모두 B로 직접 가는 포트(비용 4, C를 거치면 8)이다. A-C 링크에서 양 끝 비용이 4로 같으므로 브리지 ID를 비교하면 C(MAC `0011…`)가 A(`00aa…`)보다 낮다. C가 지정 포트를 가지고 A의 C 쪽 포트가 대체 포트로 막힌다.
3. 그 포트에 누군가 스위치를 꽂으면 포트가 즉시 전달 상태로 열려 루프가 생길 수 있다. BPDU Guard가 있으면 BPDU가 들어오는 순간 포트가 err-disabled 되어 루프가 생기지 않는다.
4. `show logging`에서 `%SPANTREE-2-BLOCK_BPDUGUARD`·`%PM-4-ERR_DISABLE`(원인 `bpduguard`)을 찾는다. 원인 장비를 치운 뒤 `interface FastEthernet0/20`에서 `shutdown`, `no shutdown`을 치고 `show interfaces status`로 `connected`(또는 장비가 없으면 `notconnect`)를 확인한다.
5. 루트가 하나이면 모든 VLAN에서 같은 업링크가 막혀 그 업링크는 장애 대비로만 남는다. VLAN마다 루트를 달리 두면 층 스위치가 VLAN 10·20·99는 `HQ-D1` 쪽, VLAN 30·40은 `HQ-D2` 쪽 업링크로 보내 두 업링크가 모두 트래픽을 나른다.
6. `HQ-D2` Fa0/23 `Root FWD`(루트 경로 비용 6), Gi0/1·Gi0/2 `Altn BLK`, `HQ-A1` Gi0/2 `Desg FWD`. 층 스위치의 루트 경로 비용 4가 `HQ-D2`의 6보다 낮아 층 스위치가 그 링크의 지정 포트를 가진다(표 6-9).

## 참고 자료

- [1] IEEE 802.1D-2004, IEEE Standard for Local and Metropolitan Area Networks: Media Access Control (MAC) Bridges(STP·RSTP, 현재는 IEEE 802.1Q로 대체). https://standards.ieee.org/ieee/802.1D/3387/
- [2] Cisco, "Understand Rapid Spanning Tree Protocol (802.1w)". https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24062-146.html
- [3] Cisco, Catalyst 2960 and 2960-S Software Configuration Guide 12.2(55)SE, "Configuring STP"(브리지 ID와 확장 시스템 ID, root primary·secondary, 기본 포트 비용). https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swstp.html
- [4] Cisco, Catalyst 2960 and 2960-S Software Configuration Guide 12.2(55)SE, "Configuring Optional Spanning-Tree Features"(PortFast, BPDU Guard). https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swstpopt.html
- [5] Cisco, "Recover Errdisable Port State on Cisco IOS Platforms". https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/69980-errdisable-recovery.html
- [6] Cisco, "Understand Spanning Tree PortFast and BPDU Guard Features". https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10586-65.html
- [7] IEEE 802.1 Working Group. https://1.ieee802.org/

# 3장. 링크 상태 라우팅과 단일 영역 OSPF

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim c0c57d5). 화면 촬영 반영.

누리마켓 본사는 1장에서 경계 라우터 `HQ-R1`과 분배 스위치 두 대를 정적 경로로 이었다. 곧 부산 물류센터가 붙고, 링크가 늘 때마다 장비마다 경로를 손으로 더하고 지워야 한다. 2장의 RIP은 경로를 자동으로 배우지만 홉 수만 세기 때문에 기가비트 두 구간을 두고 1544 Kbit/s 직렬 한 구간을 골랐다. OSPF는 라우터마다 자기 링크의 상태와 비용을 알려 모든 라우터가 같은 지도를 갖게 한다. 같은 지도를 가진 라우터들은 경로를 무엇으로 고르고, 서로의 이웃 관계는 무엇으로 정해지는가?

## 학습 목표

1. 링크 상태 방식이 이웃 맺기 → 링크 상태 교환 → 데이터베이스 → SPF 계산 → 라우팅 표 순서로 경로를 만드는 과정을 설명한다.
2. 라우터 ID, 와일드카드 마스크를 쓴 `network` 명령, passive-interface로 단일 영역 OSPF를 설정한다.
3. `show ip ospf neighbor`에서 이웃 상태와 DR/BDR 역할을 읽고, 우선순위로 DR/BDR을 정한다.
4. 참조 대역폭과 `ip ospf cost`로 경로 비용을 계산·조정하고 `show ip route ospf`의 `[110/비용]`으로 확인한다.
5. 이웃이 맺어지지 않을 때 `debug ip ospf hello`와 `show ip ospf interface`로 불일치 항목을 찾는다.

![도식 3-1](images/ch03/diagram-03-01.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-01.mmd -->

**도식 3-1.** 3장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·L3 스위치 창의 콘솔, PC 창의 「명령 프롬프트」 탭 |
| 선행 조건 | 1장(라우팅 표, 관리 거리, 기본 경로, ECMP), 2장(동적 라우팅, 거리 벡터, passive-interface, 기본 경로 전파) |
| 실습 랩 | `NB 2-2 — 홉 수만 보는 경로 선택`(nb-02b-rip-hopcount, 3.1 직접 확인), `NB 3-1 — 단일 영역 OSPF와 DR/BDR 제어`(nb-03a-ospf-single-area), `NB 3-2 — 점대점 링크와 OSPF 비용 조정`(nb-03b-ospf-cost-p2p), `NB 3-3 — 누리마켓 본사 OSPF`(nb-03c-ospf-migration) |
| 완료 기준 | nb-03a에서 NORTH의 이웃 2개가 `FULL`, EDGE에서 본 NORTH가 `FULL/DR`, PC-S → 203.0.113.99 ping 성공, 채점 19/19점. nb-03b 채점 25/25점. nb-03c에서 정적 경로를 지운 뒤 부서 PC가 `HQ-R1`의 바깥 주소 203.0.113.2에 닿고 채점 32/32점(각 100%) |
| 남길 기록 | nb-03a NORTH의 `show ip route ospf`(참조 대역폭 변경 전 `[110/2]`, 후 `[110/20]`), `debug ip ospf hello`의 불일치 세 줄, nb-03c `HQ-D1`의 정적 경로 삭제 전·후 `show ip route ospf` |
| 원상복구 | 랩 다시 불러오기. nb-03c의 끝 상태(정답 적용)가 4장 실습 4-2의 시작 상태이다 |

## 3.1 RIP이 고르지 못한 길

2장 실습 2-4(nb-02b)의 망에서 RIP은 R1에서 R3 LAN으로 가는 길로 직렬 회선 한 홉을 골랐다. 기가비트 회선으로 R2를 거치는 길은 두 홉이다. RIP의 메트릭은 홉 수뿐이라서 회선 속도는 경로 선택에 들어가지 않는다(2장 2.7). 같은 망에서 RIP을 끄고 OSPF를 켜면 어떤 길이 고르는지 먼저 본다.

### 시뮬레이터에서 직접 확인: 같은 망, 다른 프로토콜

NetSim 상단의 「실습」에서 `NB 2-2 — 홉 수만 보는 경로 선택`을 연다. 시작 상태는 네 라우터에 RIPv2가 켜져 있다.

**C3-01.** R1 콘솔
```ios
R1> enable
R1# show ip route rip
```
- 목적: RIP이 고른 R3 LAN(`10.80.10.0/24`) 경로를 확인한다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.80.10.0/24 [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
R       10.255.0.12/30 [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
                       [120/1] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

`10.80.10.0/24`는 `[120/1] via 10.255.0.18`, 출구 `Serial0/1/0`이다. 직렬 회선 한 홉이다. 이제 네 라우터에서 RIP을 지우고 OSPF를 켠다. 명령의 뜻은 3.2에서 한 줄씩 설명하고, 여기서는 따라 입력한다.

**C3-02.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# no router rip
R1(config)# router ospf 1
R1(config-router)# network 10.0.0.0 0.255.255.255 area 0
R1(config-router)# end
```
- 목적: RIP 프로세스를 지우고 OSPF 프로세스 1을 만든다. `10.`으로 시작하는 주소를 가진 인터페이스를 모두 영역 0에 넣는다.

R2·R3·R4 콘솔에서도 `enable` 뒤에 같은 다섯 줄을 넣는다. 네 대를 다 넣은 뒤 R1의 표를 본다.

**C3-03.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route ospf
```
- 목적: OSPF가 고른 R3 LAN 경로를 C3-01과 비교한다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
O       10.80.10.0/24 [110/3] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [110/3] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
O       10.255.0.4/30 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.255.0.12/30 [110/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

경로 코드가 `O`(OSPF)로 바뀌었다. `[110/3]`의 앞 수 110은 OSPF의 관리 거리(1장 1.5), 뒤 수 3은 OSPF의 메트릭인 비용이다. `10.80.10.0/24`의 다음 홉은 R2(`10.255.0.2`)와 R4(`10.255.0.10`) 두 개이다. 두 기가비트 경로의 비용이 3으로 같아 둘 다 표에 올랐다(1장 1.7의 ECMP). 직렬 회선 경로는 표에 없다.

**C3-04.** PC-1 「명령 프롬프트」 탭
```cmd
C:\> tracert 10.80.10.10
```
- 목적: PC-1에서 PC-3까지 실제로 지나는 라우터를 본다.

```
Tracing route to 10.80.10.10 over a maximum of 30 hops: 

  1   0 ms      0 ms      0 ms      10.30.10.1
  2   0 ms      0 ms      0 ms      10.255.0.2
  3   0 ms      0 ms      0 ms      10.255.0.6
  4   0 ms      0 ms      0 ms      10.80.10.10

Trace complete.
```

2홉이 R2의 `10.255.0.2`, 3홉이 R3의 `10.255.0.6`이다. 패킷이 기가비트 회선으로 R2를 거쳤다. NetSim은 같은 비용의 다음 홉 가운데 하나를 흐름마다 고르므로 PC에 따라 R4(`10.255.0.10`)를 거칠 수도 있다(1장 1.7).

OSPF가 직렬 회선을 피한 이유는 인터페이스마다 매긴 비용에 있다.

**C3-05.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf interface brief
```
- 목적: R1의 OSPF 인터페이스와 인터페이스별 비용을 본다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.30.10.1/24      1     DR    0/0
Gi0/1        1     0               10.255.0.1/30      1     DR    1/1
Gi0/2        1     0               10.255.0.9/30      1     DR    1/1
Se0/1/0      1     0               10.255.0.17/30     64    P2P   1/1
```

`Cost` 칸이 인터페이스의 OSPF 비용이다. 기가비트 인터페이스는 1, 직렬 인터페이스는 64이다. 직렬로 R3에 가는 길은 64(직렬) + 1(R3 LAN) = 65, R2를 거치는 길은 1 + 1 + 1 = 3이다. OSPF는 비용의 합이 가장 작은 길을 고른다. 비용 값이 어디서 나오는지는 3.5에서 계산한다. `PID`는 프로세스 번호, `Area`는 영역, `State`와 `Nbrs F/C`는 3.3~3.4에서 읽는다.

### 링크 상태 방식의 다섯 단계

2장의 거리 벡터 라우터는 이웃이 알려 준 "목적지까지의 거리"만 안다. 그 거리가 어떤 링크를 지나 만들어졌는지는 모른다. 링크 상태(link-state) 라우터는 목적지까지의 거리 대신 자기 링크의 목록(어느 네트워크에 붙어 있고, 어느 라우터와 이웃이며, 링크마다 비용이 얼마인지)을 알린다. 이 목록을 LSA(Link-State Advertisement, 링크 상태 광고)라고 한다. 모든 라우터가 모든 라우터의 LSA를 모으면 망 전체의 연결 상태를 그린 지도가 된다.

OSPF(Open Shortest Path First)는 IETF가 정한 링크 상태 라우팅 프로토콜이다. IPv4용 OSPF 버전 2는 RFC 2328에 정의되어 있다[1]. OSPF는 다섯 단계로 경로를 만든다(도식 3-2).

![도식 3-2](images/ch03/diagram-03-02.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-02.mmd -->

**도식 3-2.** 링크 상태 방식의 다섯 단계와 단계마다 결과를 보는 명령.

1. 이웃 맺기: 같은 링크의 OSPF 라우터끼리 hello 패킷을 주고받아 이웃을 찾는다(3.3).
2. 링크 상태 교환: 라우터마다 자기 LSA를 만들어 이웃에게 보낸다. 받은 라우터는 다른 이웃에게 다시 보낸다(플러딩). LSA는 영역 전체에 퍼진다.
3. LSDB: 라우터마다 모은 LSA를 링크 상태 데이터베이스(Link-State Database, LSDB)에 둔다. 같은 영역의 라우터는 모두 같은 LSDB를 갖는다.
4. SPF 계산: 라우터마다 LSDB를 그래프로 보고 자기를 뿌리로 하는 최단 경로 트리를 계산한다. 계산 방법은 다익스트라(Dijkstra) 알고리즘이고, OSPF에서는 SPF(Shortest Path First) 계산이라고 부른다.
5. 라우팅 표: 트리에서 목적지 네트워크마다 비용이 가장 작은 경로의 다음 홉을 라우팅 표에 `O` 경로로 넣는다.

영역(area)은 LSA를 함께 나누는 라우터의 묶음이다. 영역 0은 백본 영역이다. 이 장의 망은 모두 영역 0 하나로 된 단일 영역 OSPF이다. 영역을 여러 개로 나누는 설계와 LSA의 종류는 NC 1장에서 다룬다.

**표 3-1.** 거리 벡터와 링크 상태 비교.

| 항목 | 거리 벡터(RIP) | 링크 상태(OSPF) |
|---|---|---|
| 이웃에게 알리는 것 | 목적지별 거리(라우팅 표) | 자기 링크의 목록과 비용(LSA) |
| 라우터가 아는 범위 | 이웃이 알려 준 거리 | 영역 전체의 연결 상태(LSDB) |
| 경로 계산 | 받은 거리 + 1, 더 짧으면 바꿈(벨만-포드) | 각자 LSDB로 SPF(다익스트라) |
| 메트릭 | 홉 수(최대 15) | 비용(인터페이스 대역폭에서 계산) |
| 관리 거리 | 120 | 110 |

시뮬레이터에는 hello와 LSA를 주고받는 과정이 기록되지 않는다. NetSim은 설정을 바꾸는 즉시 다섯 단계가 끝난 상태를 계산하고, 시뮬레이션 모드에도 OSPF 패킷은 나오지 않는다. 그래서 교환 과정은 도식으로 보고, 시뮬레이터에서는 단계마다 남는 결과(이웃 표, LSDB, 라우팅 표)를 명령으로 확인한다. 3단계의 "모든 라우터가 같은 LSDB"를 R1과 R3에서 비교한다.

**C3-06.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf database
```
- 목적: R1의 LSDB에 들어 있는 LSA 목록을 본다.

```
            OSPF Router with ID (10.255.0.17) (Process ID 1)

                Router Link States (Area 0)

Link ID         ADV Router      Age         Seq#       Checksum Link count
10.255.0.17     10.255.0.17     42          0x80000003 0x000011 4
10.255.0.5      10.255.0.5      42          0x80000003 0x000005 2
10.255.0.18     10.255.0.18     42          0x80000003 0x000012 4
10.255.0.13     10.255.0.13     42          0x80000003 0x00000d 2

                Net Link States (Area 0)

Link ID         ADV Router      Age         Seq#       Checksum
10.255.0.1      10.255.0.17     42          0x80000001 0x00a1b2
10.255.0.9      10.255.0.17     42          0x80000001 0x00a1b2
10.255.0.6      10.255.0.18     42          0x80000001 0x00a1b2
10.255.0.14     10.255.0.18     42          0x80000001 0x00a1b2
```

첫 줄의 `Router with ID (10.255.0.17)`이 R1의 라우터 ID이다(3.2). `Router Link States`는 라우터마다 하나씩 만드는 라우터 LSA의 목록이다. `ADV Router`(광고한 라우터)가 네 개이므로 네 라우터의 LSA가 모두 R1에 들어와 있다. `Net Link States`는 이더넷처럼 여러 라우터가 붙을 수 있는 구간마다 그 구간의 대표 라우터(DR, 3.4)가 만드는 네트워크 LSA이다. 기가비트 링크 네 개에 하나씩 있다. `Age`·`Seq#`·`Checksum`은 LSA가 언제 만들어졌고 몇 번째 판인지 나타내는 값이다. NetSim에서는 고정값이다(3.8).

**C3-07.** R3 콘솔
```ios
R3> enable
R3# show ip ospf database
```
- 목적: R3의 LSDB를 C3-06과 비교한다.

```
            OSPF Router with ID (10.255.0.18) (Process ID 1)

                Router Link States (Area 0)

Link ID         ADV Router      Age         Seq#       Checksum Link count
10.255.0.17     10.255.0.17     42          0x80000003 0x000011 4
10.255.0.5      10.255.0.5      42          0x80000003 0x000005 2
10.255.0.18     10.255.0.18     42          0x80000003 0x000012 4
10.255.0.13     10.255.0.13     42          0x80000003 0x00000d 2
```

첫 줄의 라우터 ID만 R3 자신(`10.255.0.18`)으로 다르고, LSA 목록은 C3-06과 같다. 라우터 LSA 네 개와 네트워크 LSA 네 개가 같은 순서, 같은 값으로 들어 있다. 두 라우터가 같은 지도를 갖고 있고, 각자 그 지도에서 자기를 뿌리로 SPF를 계산해 서로 다른 라우팅 표를 만든다.

![화면 3-1](images/ch03/screen-03-01.png)

**화면 3-1.** OSPF로 바꾼 뒤 R3의 `show ip ospf database`. `ADV Router` 네 개가 C3-06의 R1과 같다.
<!-- 촬영: nb-02b를 연 뒤 R1~R4에 C3-02의 세 줄(no router rip, router ospf 1, network)을 적용, R3 콘솔 enable 뒤 show ip ospf database. shots/ch03.json 03-01 -->

이 확인이 끝나면 nb-02b는 더 쓰지 않는다. 2장의 RIP 상태로 돌아가려면 랩을 다시 불러온다.

## 3.2 OSPF 켜기: 프로세스, 라우터 ID, network와 와일드카드 마스크

OSPF를 켜는 설정은 세 가지를 정한다. 프로세스 번호, 라우터 ID, 그리고 어느 인터페이스를 어느 영역에 넣을지이다.

`router ospf <프로세스 번호>`는 OSPF 프로세스를 만들고 라우터 설정 모드(`(config-router)#`)로 들어간다. 프로세스 번호(1~65535)는 한 장비 안에서 OSPF 프로세스를 구분하는 값이다. 이웃에게 전달되지 않으므로 이웃끼리 번호가 달라도 이웃이 맺어진다. 이 책은 장비 안에서 혼동하지 않도록 같은 망의 장비에 같은 번호를 쓴다.

라우터 ID는 OSPF 영역 안에서 라우터 하나를 가리키는 32비트 값이다. IPv4 주소 형식으로 쓴다. LSA의 `ADV Router`, 이웃 표의 `Neighbor ID`가 라우터 ID이다. 영역 안에서 두 라우터의 라우터 ID가 같으면 이웃을 맺지 않는다. 라우터 ID는 도식 3-3의 순서로 정해진다.

![도식 3-3](images/ch03/diagram-03-03.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-03.mmd -->

**도식 3-3.** 라우터 ID를 정하는 순서. OSPF 프로세스가 처음 뜰 때 한 번 정하고, `clear ip ospf process`나 재부팅 때 다시 정한다.

C3-06에서 R1의 라우터 ID가 `10.255.0.17`이었던 것은 R1에 `router-id` 명령도 루프백도 없어서 물리 인터페이스 주소 가운데 가장 큰 `Serial0/1/0`의 `10.255.0.17`이 골라졌기 때문이다. 이렇게 정해진 라우터 ID는 인터페이스 주소를 바꾸거나 그 인터페이스가 내려가면 다음 재시작 때 달라질 수 있다. 그래서 `router-id`로 직접 지정하거나 내려가지 않는 루프백 인터페이스를 둔다. 누리마켓의 루프백 계획은 `10.0.20.n`이다(SERIES 5절).

`network <주소> <와일드카드 마스크> area <영역>`은 인터페이스 주소가 이 범위에 들어가는 인터페이스를 그 영역에 넣는다. 넣은 인터페이스는 hello를 보내 이웃을 찾고, 그 인터페이스의 네트워크가 LSA에 실린다. `network` 명령은 광고할 네트워크를 적는 명령이 아니라 OSPF를 켤 인터페이스를 고르는 명령이다.

와일드카드 마스크는 32비트 값으로, 비트가 0인 자리는 `network`의 주소와 같아야 하고 1인 자리는 무엇이든 된다는 뜻이다. 서브넷 마스크의 비트를 뒤집은 값과 같은 모양이다. `/28`의 서브넷 마스크 `255.255.255.240`을 뒤집으면 `0.0.0.15`이다. 계산은 255에서 서브넷 마스크의 옥텟을 빼면 된다(255 - 240 = 15).

**표 3-2.** 서브넷 마스크와 와일드카드 마스크 대조.

| 접두사 | 서브넷 마스크 | 와일드카드 마스크 | 마지막 옥텟 비트(서브넷 / 와일드카드) | 쓰임 |
|---|---|---|---|---|
| /32 | 255.255.255.255 | 0.0.0.0 | 11111111 / 00000000 | 주소 하나(루프백) |
| /30 | 255.255.255.252 | 0.0.0.3 | 11111100 / 00000011 | 라우터 간 링크 |
| /28 | 255.255.255.240 | 0.0.0.15 | 11110000 / 00001111 | nb-03a 백본 |
| /24 | 255.255.255.0 | 0.0.0.255 | 00000000(넷째 옥텟 전체) / 11111111 | 부서 LAN |
| /16 | 255.255.0.0 | 0.0.255.255 | 셋째·넷째 옥텟 전체 | 본사 전체 `10.20.0.0/16` |
| /8 | 255.0.0.0 | 0.255.255.255 | 둘째~넷째 옥텟 전체 | C3-02의 `10.0.0.0` |

`network 10.255.0.0 0.0.0.15 area 0`은 앞 28비트가 `10.255.0.0`과 같은 주소, 곧 `10.255.0.0`~`10.255.0.15`에 속한 인터페이스를 영역 0에 넣는다. 와일드카드 마스크는 6장 ACL에서도 같은 규칙으로 쓰인다.

### 실습 3-1. 단일 영역 OSPF와 DR/BDR 제어 (약 50분)

- 목표: 백본 스위치에 함께 물린 라우터 세 대를 OSPF 영역 0으로 묶고, LAN을 passive로 두고, DR/BDR과 비용을 계획대로 정한다. 3.2~3.5에 걸쳐 이어서 한다.
- 랩: `NB 3-1 — 단일 영역 OSPF와 DR/BDR 제어`. 누리마켓 본사 백본 스위치 SW-BB에 라우터 NORTH·SOUTH·EDGE가 붙어 있고, EDGE 위에 ISP가 있다(도식 3-4). 인터페이스 주소는 모두 설정되어 있고 OSPF는 없다. ISP는 수정하지 않는다.
- 예제: `examples/ch03/`

![도식 3-4](images/ch03/diagram-03-04.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-04.mmd -->

**도식 3-4.** nb-03a 구성. 백본 `10.255.0.0/28`에 세 라우터의 Gi0/0이 있다. NORTH·SOUTH의 Gi0/1은 각 LAN의 게이트웨이(`.1`)이다.

1. NetSim 상단의 「실습」에서 `NB 3-1 — 단일 영역 OSPF와 DR/BDR 제어`를 연다. 과제 창의 주소표가 도식 3-4와 같은지 본다.

![화면 3-2](images/ch03/screen-03-02.png)

**화면 3-2.** nb-03a를 연 직후의 캔버스. NORTH·SOUTH·EDGE의 Gi0/0이 SW-BB에 물려 있다.
<!-- 촬영: nb-03a를 연 직후, 과제 창 닫음, 「전체 보기」 뒤 캔버스. shots/ch03.json 03-02 -->

2. NORTH 콘솔에서 OSPF 프로세스 20을 만든다.

**C3-08.** NORTH 콘솔
```ios
NORTH> enable
NORTH# configure terminal
NORTH(config)# router ospf 20
```
- 목적: OSPF 프로세스 20을 만든다. 프롬프트가 `NORTH(config-router)#`로 바뀐다.

3. `router-id`를 넣기 전에 라우터 ID가 무엇으로 정해졌는지 본다. 설정 모드에서 `show` 명령을 치려면 앞에 `do`를 붙인다.

**C3-09.** NORTH 콘솔, 라우터 설정 모드
```ios
NORTH(config-router)# do show ip protocols
```
- 목적: 프로세스가 뜬 직후의 라우터 ID를 확인한다.

```
Routing Protocol is "ospf 20"
  Outgoing update filter list for all interfaces is not set
  Incoming update filter list for all interfaces is not set
  Router ID 10.255.0.1
  Maximum path: 4
  Routing for Networks:
  Routing Information Sources:
    Gateway         Distance      Last Update
  Distance: (default is 110)
```

`Router ID 10.255.0.1`이다. NORTH에는 루프백이 없으므로 물리 인터페이스 주소 `10.255.0.1`(Gi0/0)과 `10.20.10.1`(Gi0/1) 가운데 큰 값이 골라졌다(도식 3-3의 세 번째 칸). `Routing for Networks` 아래가 비어 있으므로 아직 OSPF에 들어간 인터페이스는 없다. `Maximum path: 4`는 같은 비용 경로를 표에 넷까지 올린다는 뜻이다.

4. 과제의 라우터 ID `10.0.20.1`을 지정한다.

**C3-10.** NORTH 콘솔, 라우터 설정 모드
```ios
NORTH(config-router)# router-id 10.0.20.1
NORTH(config-router)# do show ip protocols | include Router ID
```
- 목적: 라우터 ID를 직접 지정하고 바뀌었는지 본다.

```
  Router ID 10.0.20.1
```

NetSim에서는 아직 이웃이 하나도 없으므로 라우터 ID가 즉시 바뀌었다. 이웃이 이미 있는 상태에서 라우터 ID를 바꾸면 `clear ip ospf process`가 필요하다. 그 경우는 실습 3-2의 C3-48에서 본다.

5. 백본과 LAN 인터페이스를 영역 0에 넣는다. LAN 줄은 일부러 와일드카드 자리에 서브넷 마스크를 넣어 결과를 본다.

**C3-11.** NORTH 콘솔, 라우터 설정 모드
```ios
NORTH(config-router)# network 10.255.0.0 0.0.0.15 area 0
NORTH(config-router)# network 10.20.10.0 255.255.255.0 area 0
NORTH(config-router)# end
NORTH# show ip ospf interface brief
```
- 목적: 와일드카드 마스크 자리에 서브넷 마스크를 넣으면 어느 인터페이스가 OSPF에 들어가는지 본다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        20    0               10.255.0.1/28      1     DR    0/0
```

Gi0/0만 나오고 Gi0/1(`10.20.10.1`)이 없다. 와일드카드 `255.255.255.0`은 앞 세 옥텟을 보지 않고 넷째 옥텟만 `0`과 같은지 본다. `10.20.10.1`의 넷째 옥텟은 1이라서 맞지 않는다. 명령은 오류 없이 받아들여지므로 `show ip ospf interface brief`로 들어간 인터페이스를 꼭 확인한다.

**C3-12.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# show running-config | section router ospf
```
- 목적: 잘못 넣은 줄이 설정에 어떻게 저장되었는지 본다.

```
router ospf 20
 router-id 10.0.20.1
 log-adjacency-changes
 network 10.255.0.0 0.0.0.15 area 0
 network 0.0.0.0 255.255.255.0 area 0
```

넣은 줄은 `network 0.0.0.0 255.255.255.0 area 0`으로 저장되었다. IOS는 와일드카드가 1인 비트를 주소에서 0으로 바꿔 저장한다. 앞 세 옥텟이 모두 1인 와일드카드이므로 주소가 `0.0.0.0`이 되었다. 설정을 읽을 때 `network` 줄의 주소가 인터페이스 주소와 동떨어져 있으면 와일드카드 자리에 마스크를 넣었는지 확인한다. `log-adjacency-changes`는 이웃 상태가 바뀔 때 로그를 남기는 기본 설정이다(C3-23).

6. 잘못된 줄을 지우고 와일드카드 마스크로 다시 넣는다. `no network` 뒤에는 C3-12에 저장된 형태를 쓴다.

**C3-13.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# configure terminal
NORTH(config)# router ospf 20
NORTH(config-router)# no network 0.0.0.0 255.255.255.0 area 0
NORTH(config-router)# network 10.20.10.0 0.0.0.255 area 0
NORTH(config-router)# end
NORTH# show ip ospf interface brief
```
- 목적: LAN 인터페이스가 영역 0에 들어갔는지 확인한다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        20    0               10.255.0.1/28      1     DR    0/0
Gi0/1        20    0               10.20.10.1/24      1     DR    0/0
```

두 인터페이스가 프로세스 20, 영역 0에 있다. `Nbrs F/C`가 `0/0`인 것은 아직 이웃이 없다는 뜻이다(`F`는 Full 상태 이웃 수, `C`는 전체 이웃 수). 이웃은 3.3에서 SOUTH·EDGE를 켜면 생긴다.

`network` 명령 대신 인터페이스 설정 모드에서 `ip ospf 20 area 0`으로 그 인터페이스 하나를 OSPF에 넣을 수도 있다. 결과는 같다. 이 방식은 실습 3-2에서 쓴다.

#### 결과가 다를 때

- C3-13 뒤에도 Gi0/1이 없다: `show running-config | section router ospf`에서 `network` 줄의 주소와 와일드카드를 표 3-2와 대조한다. `0.0.0.255`가 아니라 `0.0.255.0`처럼 옥텟 자리를 바꿔 쓴 경우가 많다.
- `% Invalid input detected`: `router ospf 20`을 치지 않고 전역 설정 모드에서 `network`를 쳤다. 프롬프트가 `(config-router)#`인지 본다.

#### 원상복구

3.3으로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 `examples/ch03/C3-08-NORTH.txt`의 `router ospf 20` 묶음을 넣는다.

## 3.3 이웃과 인접

OSPF 라우터는 OSPF를 켠 인터페이스로 hello 패킷을 보낸다. 이더넷에서는 멀티캐스트 주소 `224.0.0.5`(모든 OSPF 라우터)로 hello 간격(기본 10초)마다 보낸다. hello를 받은 라우터는 hello에 실린 값이 자기 값과 맞는지 보고, 맞으면 보낸 라우터를 이웃으로 받아들인다. dead 간격(기본 40초, hello의 4배) 동안 이웃의 hello를 받지 못하면 이웃이 사라졌다고 판단한다.

**표 3-3.** hello 패킷에 실리는 값과 이웃이 되려면 맞아야 하는 값[1].

| hello의 값 | 이웃끼리 같아야 하는가 | 다르면 |
|---|---|---|
| 라우터 ID | 달라야 한다 | 같으면 `duplicate router-id`로 이웃을 맺지 않는다 |
| 영역 ID | 같아야 한다 | `mismatched area ID` |
| 서브넷 마스크(broadcast 구간) | 같아야 한다 | 이웃을 맺지 않는다 |
| hello 간격, dead 간격 | 같아야 한다 | `Mismatched hello parameters` |
| 인증 종류와 키 | 같아야 한다 | 인증 불일치 |
| stub 영역 표시 | 같아야 한다 | 이웃을 맺지 않는다(NC 1장) |
| 우선순위, DR·BDR 주소 | 달라도 된다 | DR/BDR 선출에 쓴다(3.4) |
| 이웃 목록 | 달라도 된다 | 상대가 나를 보았는지 확인하는 데 쓴다 |

같은 링크의 두 인터페이스는 같은 서브넷에 있어야 서로 hello를 받는다. hello가 맞은 뒤 데이터베이스를 맞추는 단계에서는 인터페이스 MTU도 같아야 한다.

이웃 관계는 도식 3-5의 상태를 차례로 지난다. 상대의 hello를 받으면 Init, 상대의 hello 이웃 목록에 내 라우터 ID가 있으면 2-Way이다. 2-Way가 되면 두 라우터는 서로를 이웃(neighbor)으로 안다. 이어서 ExStart·Exchange에서 LSDB 목록을 주고받고, Loading에서 빠진 LSA를 요청해 받는다. 두 LSDB가 같아지면 Full이다. Full까지 간 이웃을 인접(adjacency)이라고 한다. LSA는 인접한 이웃끼리만 주고받는다.

![도식 3-5](images/ch03/diagram-03-05.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-05.mmd -->

**도식 3-5.** OSPF 이웃 상태. 2-Way에서 이웃, Full에서 인접이 된다.

NetSim은 이웃 상태를 `FULL`과 `2WAY` 두 가지로만 보인다. 중간 상태는 계산하지 않고 조건이 맞는 즉시 `FULL`(또는 3.4의 `2WAY`)이 된다.

passive-interface는 2장에서 RIP에 쓴 것과 같은 뜻이다. OSPF에서는 그 인터페이스로 hello를 보내지 않고 받은 hello도 처리하지 않는다. 그 인터페이스에는 이웃이 생기지 않지만, 인터페이스의 네트워크는 LSA에 실려 광고된다. PC만 있는 LAN에 OSPF 패킷을 보낼 이유가 없고, LAN에 누군가 OSPF 라우터를 꽂아 경로를 흘려 넣는 것도 막는다.

### 실습 3-1 (이어서). 이웃 맺기와 hello 불일치

1. NORTH의 LAN 인터페이스를 passive로 둔다.

**C3-14.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# configure terminal
NORTH(config)# router ospf 20
NORTH(config-router)# passive-interface GigabitEthernet0/1
NORTH(config-router)# end
NORTH# show ip ospf interface GigabitEthernet0/1
```
- 목적: LAN 인터페이스에서 hello를 멈추고 인터페이스 상세에서 확인한다.

```
GigabitEthernet0/1 is up, line protocol is up
  Internet address is 10.20.10.1/24, Area 0
  Process ID 20, Router ID 10.0.20.1, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State DR, Priority 1
  Designated Router (ID) 10.0.20.1, Interface address 10.20.10.1
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
    No Hellos (Passive interface)
  Neighbor Count is 0, Adjacent neighbor count is 0
```

`No Hellos (Passive interface)` 줄이 passive 표시이다. 둘째 줄은 주소와 영역, 셋째 줄은 프로세스, 라우터 ID, 네트워크 유형(3.6), 비용이다. `Timer intervals configured` 줄은 hello 10초, dead 40초이다. 이 줄을 이웃과 비교하는 것이 hello 불일치를 찾는 방법이다(C3-22).

2. SOUTH에 같은 방법으로 OSPF를 켠다. 라우터 ID는 `10.0.20.2`이다.

**C3-15.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# router ospf 20
SOUTH(config-router)# router-id 10.0.20.2
SOUTH(config-router)# network 10.255.0.0 0.0.0.15 area 0
SOUTH(config-router)# network 10.20.20.0 0.0.0.255 area 0
SOUTH(config-router)# passive-interface GigabitEthernet0/1
SOUTH(config-router)# end
```
- 목적: SOUTH를 영역 0에 넣고 LAN을 passive로 둔다.

**C3-16.** NORTH 콘솔
```ios
NORTH> enable
NORTH# show ip ospf neighbor
```
- 목적: NORTH의 이웃 표에 SOUTH가 생겼는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
```

한 줄이 이웃 하나이다. `Neighbor ID`는 이웃의 라우터 ID, `Pri`는 이웃 인터페이스의 우선순위, `State`의 `/` 앞은 이웃 상태(`FULL`), 뒤는 그 이웃이 이 구간에서 맡은 역할(`DR`)이다. `Dead Time`은 이웃의 hello를 마지막으로 받은 뒤 dead 간격에서 남은 시간이다. 실제 장비에서는 hello를 받을 때마다 40초로 돌아가 줄어드는 값이고, NetSim에서는 고정값이다. `Address`는 이웃 인터페이스의 주소, `Interface`는 이 라우터 쪽 인터페이스이다.

3. EDGE에 OSPF를 켠다. EDGE의 Gi0/1(ISP 쪽)은 OSPF에 넣지 않으므로 `network` 줄은 백본 하나이다.

**C3-17.** EDGE 콘솔
```ios
EDGE> enable
EDGE# configure terminal
EDGE(config)# router ospf 20
EDGE(config-router)# router-id 10.0.20.3
EDGE(config-router)# network 10.255.0.0 0.0.0.15 area 0
EDGE(config-router)# end
```
- 목적: EDGE를 백본 구간만 영역 0에 넣는다.

**C3-18.** NORTH 콘솔
```ios
NORTH> enable
NORTH# show ip ospf neighbor
```
- 목적: 세 라우터가 서로 이웃이 되었는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/BDR        00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.3      GigabitEthernet0/0
```

이웃이 두 개이고 둘 다 `FULL`이다. 한 인터페이스(Gi0/0)에 이웃이 둘인 것은 세 라우터가 같은 스위치에 붙은 한 구간이기 때문이다. 역할이 C3-16의 `DR`에서 SOUTH는 `BDR`로, 새로 온 EDGE는 `DR`로 바뀌었다. 역할이 어떻게 정해지는지는 3.4에서 본다.

4. hello 간격이 다를 때를 본다. SOUTH의 백본 인터페이스만 hello 간격을 5초로 바꾼다.

**C3-19.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# interface GigabitEthernet0/0
SOUTH(config-if)# ip ospf hello-interval 5
SOUTH(config-if)# end
SOUTH# show ip ospf interface GigabitEthernet0/0
```
- 목적: SOUTH의 hello 간격을 바꾸고 타이머 줄을 본다.

```
GigabitEthernet0/0 is up, line protocol is up
  Internet address is 10.255.0.2/28, Area 0
  Process ID 20, Router ID 10.0.20.2, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State DR, Priority 1
  Designated Router (ID) 10.0.20.2, Interface address 10.255.0.2
  Timer intervals configured, Hello 5, Dead 20, Wait 20, Retransmit 5
  Neighbor Count is 0, Adjacent neighbor count is 0
```

`Hello 5, Dead 20`이다. dead 간격을 따로 정하지 않으면 hello의 4배가 된다. `Neighbor Count is 0`이므로 SOUTH는 이웃을 모두 잃었고, 이웃이 없는 구간에서 혼자 DR이 되었다(`State DR`).

**C3-20.** NORTH 콘솔
```ios
NORTH> enable
NORTH# show ip ospf neighbor
```
- 목적: NORTH 쪽에서 증상을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.3      GigabitEthernet0/0
```

SOUTH(`10.0.20.2`) 줄이 사라졌다. 증상은 "이웃 하나가 표에 없다"이다. 표 3-3의 항목 가운데 하나가 다르다고 가정한다. 어느 항목인지는 `debug ip ospf hello`가 알려 준다. `debug`는 그 기능이 처리하는 일을 콘솔에 찍게 하는 명령이고, `undebug all`로 끈다. 실제 장비에서는 debug 출력이 장비 처리 능력을 쓰므로 원인을 찾으면 곧 끈다.

**C3-21.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# debug ip ospf hello
NORTH# undebug all
```
- 목적: hello를 받으며 맞지 않은 항목을 찾고 debug를 끈다.

```
OSPF HELLO debugging is on
OSPF-20 HELLO Gi0/0: Rcv hello from 10.0.20.2 area 0 10.255.0.2
OSPF-20 HELLO Gi0/0: Mismatched hello parameters from 10.255.0.2
OSPF-20 HELLO Gi0/0: Dead R 20 C 40, Hello R 5 C 10 Mask R 255.255.255.240 C 255.255.255.240
NORTH#undebug all
All possible debugging has been turned off
```

첫 줄은 라우터 ID `10.0.20.2`, 영역 0, 주소 `10.255.0.2`에서 hello를 받았다는 기록이다. 둘째 줄이 그 hello를 버린 이유(`Mismatched hello parameters`)이다. 셋째 줄은 비교한 값을 `R`(Received, 받은 값)과 `C`(Configured, 내 설정)로 나란히 적는다. `Dead R 20 C 40`, `Hello R 5 C 10`으로 hello·dead 간격이 다르고, `Mask`는 둘 다 `255.255.255.240`으로 같다. 원인은 SOUTH의 hello 간격이다. 실제 장비는 hello를 받을 때마다 이 세 줄을 다시 찍는다. NetSim은 `debug`를 친 순간 한 번 찍는다.

**C3-22.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# show ip ospf interface GigabitEthernet0/0
```
- 목적: 내 쪽 타이머 줄을 C3-19의 SOUTH와 비교한다.

```
GigabitEthernet0/0 is up, line protocol is up
  Internet address is 10.255.0.1/28, Area 0
  Process ID 20, Router ID 10.0.20.1, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State BDR, Priority 1
  Designated Router (ID) 10.0.20.3, Interface address 10.255.0.3
  Backup Designated Router (ID) 10.0.20.1, Interface address 10.255.0.1
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
  Neighbor Count is 1, Adjacent neighbor count is 1
```

NORTH는 `Hello 10, Dead 40`, SOUTH는 `Hello 5, Dead 20`이다. debug를 켤 수 없는 장비에서도 양쪽의 이 줄을 비교하면 같은 결론이 나온다.

**C3-23.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# show logging | include OSPF
```
- 목적: 이웃이 생기고 사라진 기록을 로그에서 본다.

```
%OSPF-5-ADJCHG: Process 20, Nbr 10.0.20.2 on GigabitEthernet0/0 from LOADING to FULL, Loading Done
%OSPF-5-ADJCHG: Process 20, Nbr 10.0.20.3 on GigabitEthernet0/0 from LOADING to FULL, Loading Done
%OSPF-5-ADJCHG: Process 20, Nbr 10.0.20.2 on GigabitEthernet0/0 from FULL to DOWN, Neighbor Down: Interface down or detached
```

`%OSPF-5-ADJCHG`는 `log-adjacency-changes`(C3-12)가 남기는 이웃 상태 변경 로그이다. 앞 두 줄은 C3-15·C3-17에서 SOUTH·EDGE와 인접이 된 기록, 셋째 줄은 SOUTH와의 인접이 끊긴 기록이다. 실제 장비에서는 hello가 맞지 않으면 SOUTH의 hello를 받지 못한 채 dead 간격 40초가 지나 끊기므로 이유가 `Dead timer expired`로 찍힌다. NetSim은 이 경우에도 `Interface down or detached`로 찍는다(3.8).

5. SOUTH의 hello 간격을 기본값으로 되돌린다. 조치 뒤에는 증상이 사라졌는지 다시 확인한다.

**C3-24.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# interface GigabitEthernet0/0
SOUTH(config-if)# no ip ospf hello-interval
SOUTH(config-if)# end
SOUTH# show ip ospf neighbor
```
- 목적: hello 간격을 기본값(10초)으로 되돌리고 이웃이 돌아왔는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       1     FULL/DROTHER    00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.3      GigabitEthernet0/0
```

SOUTH가 NORTH·EDGE와 다시 `FULL`이 되었다. 고칠 때는 바꾼 쪽을 되돌리는 것이 원칙이다. NORTH·EDGE까지 5초로 맞춰도 이웃은 맺어지지만, 그러면 본사의 다른 OSPF 라우터와 다시 어긋난다.

#### 결과가 다를 때

- C3-18에서 이웃이 하나뿐이다: 빠진 라우터에서 `show ip ospf interface brief`로 Gi0/0이 영역 0에 있는지 본다. 없으면 `network` 줄(3.2)을 확인한다. 있으면 C3-21처럼 debug로 불일치 항목을 찾는다.
- debug 출력이 `OSPF HELLO debugging is on` 한 줄뿐이다: 지금 맞지 않는 이웃이 없다는 뜻이다. `show ip ospf neighbor`로 이웃이 모두 있는지 먼저 본다.
- 이웃 표에 백본 이웃 말고 LAN 쪽 이웃이 보인다: LAN 인터페이스의 passive가 빠졌다. `show ip protocols`의 `Passive Interface(s)` 목록을 본다.

#### 원상복구

3.4로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 예제의 NORTH·SOUTH·EDGE 파일에서 `router ospf 20` 묶음의 `router-id`·`network`·`passive-interface` 줄만 넣는다.

## 3.4 DR과 BDR

라우터 n대가 한 이더넷 구간에 붙어 있을 때 모두가 모두와 인접하면 인접은 n(n-1)/2개이다. 인접마다 LSA를 주고받으므로, 한 라우터의 링크가 바뀌면 같은 LSA가 구간 안에서 여러 번 오간다. OSPF는 broadcast 유형의 구간(이더넷)에서 대표 라우터 DR(Designated Router)과 예비 대표 BDR(Backup Designated Router)을 뽑는다. 나머지 라우터(DROTHER)는 DR·BDR하고만 인접(Full)이 되고, DROTHER끼리는 2-Way에서 멈춘다. DROTHER는 바뀐 LSA를 DR·BDR 주소 `224.0.0.6`으로 보내고, DR이 구간 전체(`224.0.0.5`)에 다시 보낸다. BDR은 DR과 같은 정보를 받아 두었다가 DR이 멈추면 DR을 이어받는다. C3-06의 `Net Link States`는 구간마다 DR이 만든 LSA이다.

![도식 3-6](images/ch03/diagram-03-06.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-06.mmd -->

**도식 3-6.** 라우터 네 대가 한 구간에 있을 때의 인접. 왼쪽은 모두가 모두와 인접(6개), 오른쪽은 DR·BDR 중심(인접 5개, DROTHER끼리는 2WAY).

**표 3-4.** 한 구간의 라우터 수에 따른 인접 수.

| 구간의 라우터 수 n | 모두가 모두와 인접 n(n-1)/2 | DR·BDR 중심 2(n-2)+1 |
|---|---|---|
| 3(nb-03a 백본) | 3 | 3 |
| 4 | 6 | 5 |
| 5 | 10 | 7 |
| 10 | 45 | 17 |

DR·BDR은 hello에 실린 우선순위와 라우터 ID로 뽑는다.

1. 인터페이스 우선순위(`ip ospf priority`, 0~255, 기본 1)가 가장 높은 라우터가 DR, 다음이 BDR이다.
2. 우선순위가 같으면 라우터 ID가 큰 쪽이 이긴다.
3. 우선순위 0인 라우터는 DR·BDR이 되지 않는다.

실제 장비의 선출은 선점하지 않는다. 인터페이스가 올라온 라우터는 wait 시간(dead 간격과 같은 40초) 동안 hello를 듣고, 이미 DR·BDR이 있으면 그대로 받아들인다. 나중에 우선순위가 더 높은 라우터가 들어오거나 우선순위를 바꿔도 DR은 바뀌지 않는다. 다시 뽑으려면 DR·BDR 라우터에서 `clear ip ospf process`로 OSPF를 다시 시작한다. 그래서 실제 장비에서 누가 DR이 되는지는 우선순위뿐 아니라 라우터가 켜진 순서에도 달려 있다. NetSim은 설정이 바뀔 때마다 우선순위와 라우터 ID로 다시 뽑는다(3.8). 아래 실습은 실제 장비의 절차대로 `clear ip ospf process`까지 하고, NetSim에서 결과가 언제 바뀌는지를 함께 적는다.

### 실습 3-1 (이어서). DR/BDR 우선순위

1. 우선순위가 모두 기본값(1)인 지금의 역할을 EDGE에서 본다.

**C3-25.** EDGE 콘솔
```ios
EDGE> enable
EDGE# show ip ospf neighbor
EDGE# show ip ospf interface brief
```
- 목적: EDGE가 본 이웃의 역할과 EDGE 자신의 역할을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       1     FULL/DROTHER    00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.2       1     FULL/BDR        00:00:32    10.255.0.2      GigabitEthernet0/0
EDGE#show ip ospf interface brief
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        20    0               10.255.0.3/28      1     DR    2/2
```

우선순위가 모두 1이므로 라우터 ID로 뽑혔다. 가장 큰 `10.0.20.3`(EDGE)이 DR이고(`State DR`), 다음인 `10.0.20.2`(SOUTH)가 BDR, NORTH는 DROTHER이다. 자기 역할은 이웃 표에 나오지 않으므로 `show ip ospf interface brief`의 `State` 칸으로 본다. 실제 장비에서는 NORTH가 혼자 먼저 켜져 있었다면(C3-13~C3-15 사이) NORTH가 DR이 되고, 이후 선출에서도 DR로 남는다.

과제는 DR을 NORTH, BDR을 SOUTH로 정하고 ISP 쪽 경계 라우터 EDGE는 선출에서 빼라고 한다. 인터넷 연결 처리를 맡는 경계 라우터에 DR 일을 더 얹지 않으려는 계획이다.

2. 세 라우터의 백본 인터페이스에 우선순위를 넣는다.

**C3-26.** NORTH 콘솔
```ios
NORTH> enable
NORTH# configure terminal
NORTH(config)# interface GigabitEthernet0/0
NORTH(config-if)# ip ospf priority 200
NORTH(config-if)# end
```
- 목적: NORTH의 백본 인터페이스 우선순위를 200으로 올린다.

**C3-27.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# interface GigabitEthernet0/0
SOUTH(config-if)# ip ospf priority 100
SOUTH(config-if)# end
```
- 목적: SOUTH의 백본 인터페이스 우선순위를 100으로 둔다.

**C3-28.** EDGE 콘솔
```ios
EDGE> enable
EDGE# configure terminal
EDGE(config)# interface GigabitEthernet0/0
EDGE(config-if)# ip ospf priority 0
EDGE(config-if)# end
EDGE# show ip ospf neighbor
```
- 목적: EDGE를 선출에서 빼고 역할이 바뀌었는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       200   FULL/DR         00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.2       100   FULL/BDR        00:00:32    10.255.0.2      GigabitEthernet0/0
```

NetSim에서는 이 시점에 이미 NORTH가 `FULL/DR`, SOUTH가 `FULL/BDR`이다. `Pri` 칸에 이웃의 새 우선순위 200·100이 보인다. 실제 장비라면 이 시점에도 EDGE가 DR, SOUTH가 BDR로 남아 있다. 선점하지 않기 때문이다.

3. 실제 장비 절차대로 OSPF를 다시 시작한다. `clear ip ospf process`는 그 장비의 모든 OSPF 이웃을 끊었다가 다시 맺게 하므로 확인을 묻는다. 운영 중인 망에서는 잠깐 경로가 빠지는 것을 감안하고 친다.

**C3-29.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# clear ip ospf process
Reset ALL OSPF processes? [no]: yes
EDGE# show ip ospf neighbor
```
- 목적: OSPF를 다시 시작해 선출을 다시 하고 결과를 확인한다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       200   FULL/DR         00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.2       100   FULL/BDR        00:00:32    10.255.0.2      GigabitEthernet0/0
```

결과는 C3-28과 같다. 실제 장비에서는 DR이던 EDGE를 다시 시작하면 BDR이던 SOUTH가 DR이 되고, 그 다음 선출에서 NORTH가 BDR이 된다. NORTH를 DR로 만들려면 SOUTH에서도 한 번 더 `clear ip ospf process`를 해야 한다. 계획한 역할이 나올 때까지 현재 DR·BDR 쪽부터 다시 시작한다.

![화면 3-3](images/ch03/screen-03-03.png)

**화면 3-3.** 우선순위를 넣은 뒤 EDGE의 `show ip ospf neighbor`. NORTH(`10.0.20.1`)가 `200 FULL/DR`, SOUTH(`10.0.20.2`)가 `100 FULL/BDR`이다.
<!-- 촬영: nb-03a 정답 적용, EDGE 콘솔 enable 뒤 show ip ospf neighbor. shots/ch03.json 03-03 -->

4. DROTHER끼리의 상태를 본다. SOUTH의 우선순위를 잠시 0으로 내리면 SOUTH와 EDGE가 둘 다 DROTHER가 된다.

**C3-30.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# interface GigabitEthernet0/0
SOUTH(config-if)# ip ospf priority 0
SOUTH(config-if)# end
```
- 목적: SOUTH를 선출에서 잠시 뺀다.

**C3-31.** EDGE 콘솔
```ios
EDGE> enable
EDGE# show ip ospf neighbor
```
- 목적: DROTHER인 EDGE에서 다른 DROTHER가 어떻게 보이는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       200   FULL/DR         00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.2       0     2WAY/DROTHER    00:00:32    10.255.0.2      GigabitEthernet0/0
```

SOUTH 줄이 `2WAY/DROTHER`이다. 두 라우터는 hello를 주고받는 이웃이지만 DROTHER끼리라서 인접(Full)으로 가지 않았다. 우선순위가 0보다 큰 라우터가 NORTH 하나뿐이라 BDR은 없다.

5. SOUTH의 우선순위를 100으로 되돌린다.

**C3-32.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# interface GigabitEthernet0/0
SOUTH(config-if)# ip ospf priority 100
SOUTH(config-if)# end
SOUTH# show ip ospf neighbor
```
- 목적: 계획한 우선순위로 되돌리고 SOUTH 쪽에서 역할을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       200   FULL/DR         00:00:31    10.255.0.1      GigabitEthernet0/0
10.0.20.3       0     FULL/DROTHER    00:00:33    10.255.0.3      GigabitEthernet0/0
```

SOUTH가 본 EDGE는 `FULL/DROTHER`이다. SOUTH 자신이 BDR이므로 DROTHER인 EDGE와 인접이다. 같은 EDGE가 C3-31에서는 SOUTH와 `2WAY`, 여기서는 `FULL`인 이유는 SOUTH의 역할이 DROTHER에서 BDR로 바뀌었기 때문이다. 실제 장비에서도 BDR이 비어 있던 구간이므로 SOUTH가 BDR이 된다.

#### 결과가 다를 때

- EDGE에서 본 NORTH가 `FULL/DR`이 아니다: NORTH에서 `show ip ospf interface GigabitEthernet0/0`의 `Priority` 값을 본다. 우선순위를 `router ospf` 아래가 아니라 인터페이스 설정 모드에서 넣었는지 확인한다.
- 실제 장비에서 우선순위를 넣었는데 DR이 바뀌지 않는다: 정상 동작이다. 현재 DR과 BDR에서 차례로 `clear ip ospf process`를 한다.

#### 원상복구

3.5로 이어서 한다.

## 3.5 비용과 참조 대역폭

OSPF 인터페이스의 비용은 다음 식으로 정해진다.

비용 = 참조 대역폭 ÷ 인터페이스 대역폭 (소수점 아래는 버리고, 1보다 작으면 1)

참조 대역폭의 기본값은 100 Mbit/s이다. 인터페이스 대역폭은 `show interfaces`의 `BW` 값이다(2장 2.7). 경로의 비용은 출발 라우터에서 목적지 네트워크까지 패킷이 나가는 인터페이스들의 비용을 더한 값이다. C3-03의 `[110/3]`은 R1 Gi0/1(1) + R2 Gi0/1(1) + R3 Gi0/0(1)이다.

기본값으로는 100 Mbit/s 이상의 인터페이스가 모두 비용 1이 된다. 고속 이더넷(100 Mbit/s)과 기가비트 이더넷이 같은 비용이라서 OSPF가 둘을 구별하지 못한다. `auto-cost reference-bandwidth <Mbit/s>`로 참조 대역폭을 키우면 빠른 인터페이스도 서로 다른 비용을 갖는다.

**표 3-5.** 인터페이스 대역폭별 OSPF 비용.

| 인터페이스 | 대역폭 | 참조 100 Mbit/s(기본) | 참조 10000 Mbit/s |
|---|---|---|---|
| 직렬(T1) | 1544 Kbit/s | 64 | 6476 |
| 이더넷 | 10 Mbit/s | 10 | 1000 |
| 고속 이더넷 | 100 Mbit/s | 1 | 100 |
| 기가비트 이더넷 | 1000 Mbit/s | 1 | 10 |
| 10기가비트 이더넷 | 10000 Mbit/s | 1 | 1 |

참조 대역폭은 영역 안 모든 라우터에서 같아야 한다. 라우터마다 다르면 같은 속도의 링크에 라우터마다 다른 비용이 매겨져 SPF 결과가 계획과 달라진다. 루프백 인터페이스의 비용은 참조 대역폭과 관계없이 1이다.

`ip ospf cost <값>`을 인터페이스에 넣으면 계산식 대신 그 값을 쓴다. 비용은 패킷이 나가는 방향에만 적용된다. 링크 양쪽 라우터가 각자 자기 인터페이스의 비용을 쓰므로, 링크 하나의 비용을 바꾸려면 양쪽에 넣는다(실습 3-2).

### 실습 3-1 (이어서). 참조 대역폭과 기본 경로 전파

1. 기본 참조 대역폭에서 NORTH가 본 남관 LAN의 비용을 확인한다.

**C3-33.** NORTH 콘솔
```ios
NORTH> enable
NORTH# show ip route ospf
```
- 목적: 참조 대역폭을 바꾸기 전의 비용을 남긴다.

```
     10.0.0.0/24 is subnetted, 1 subnets
O       10.20.20.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
```

`10.20.20.0/24 [110/2] via 10.255.0.2`이다. NORTH Gi0/0(1) + SOUTH Gi0/1(1) = 2이다. SOUTH의 LAN이 passive여도 네트워크는 광고되었다(3.3).

**C3-34.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# show ip ospf interface brief
```
- 목적: 기가비트 인터페이스의 기본 비용을 확인한다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        20    0               10.255.0.1/28      1     DR    2/2
Gi0/1        20    0               10.20.10.1/24      1     DR    0/0
```

두 기가비트 인터페이스 모두 `Cost 1`이다. Gi0/0의 `State DR`, `Nbrs F/C 2/2`는 3.4에서 정한 역할과 이웃 수이다.

2. NORTH에만 먼저 참조 대역폭 10000을 넣고 결과를 본다.

**C3-35.** NORTH 콘솔, 특권 EXEC 모드
```ios
NORTH# configure terminal
NORTH(config)# router ospf 20
NORTH(config-router)# auto-cost reference-bandwidth 10000
NORTH(config-router)# end
NORTH# show ip route ospf
```
- 목적: 참조 대역폭을 한 라우터에만 바꿨을 때의 비용을 본다.

```
% OSPF: Reference bandwidth is changed.
        Please ensure reference bandwidth is consistent across all routers.
NORTH(config-router)#end
%SYS-5-CONFIG_I: Configured from console by console
NORTH#show ip route ospf
     10.0.0.0/24 is subnetted, 1 subnets
O       10.20.20.0/24 [110/11] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
```

IOS가 모든 라우터의 참조 대역폭을 맞추라고 알린다. 비용은 `[110/11]`이다. NORTH Gi0/0은 새 참조로 10이 되었지만 SOUTH Gi0/1은 아직 옛 참조로 1이라서 10 + 1 = 11이다. 계획한 값 20이 아니다.

3. SOUTH와 EDGE에도 같은 값을 넣는다.

**C3-36.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# configure terminal
SOUTH(config)# router ospf 20
SOUTH(config-router)# auto-cost reference-bandwidth 10000
SOUTH(config-router)# end
```
- 목적: SOUTH의 참조 대역폭을 맞춘다. EDGE 콘솔에서도 `enable` 뒤에 같은 네 줄(프롬프트의 장비 이름만 EDGE)을 넣는다.

```
% OSPF: Reference bandwidth is changed.
        Please ensure reference bandwidth is consistent across all routers.
```

**C3-37.** NORTH 콘솔
```ios
NORTH> enable
NORTH# show ip route ospf
NORTH# show ip ospf | include Reference
NORTH# show ip ospf interface brief
```
- 목적: 세 라우터를 맞춘 뒤의 비용과 설정값을 확인한다.

```
     10.0.0.0/24 is subnetted, 1 subnets
O       10.20.20.0/24 [110/20] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
NORTH#show ip ospf | include Reference
 Reference bandwidth unit is 10000 mbps
NORTH#show ip ospf interface brief
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        20    0               10.255.0.1/28      10    DR    2/2
Gi0/1        20    0               10.20.10.1/24      10    DR    0/0
```

`[110/20]`이다. 기가비트 두 구간이 각각 10000 ÷ 1000 = 10이다. `show ip ospf`의 `Reference bandwidth unit is 10000 mbps` 줄이 설정값이고, `Cost` 칸이 10으로 바뀌었다.

![화면 3-4](images/ch03/screen-03-04.png)

**화면 3-4.** 참조 대역폭을 맞춘 NORTH. `Reference bandwidth unit is 10000 mbps`, `Cost` 10, `10.20.20.0/24 [110/20]`. 기본 경로 `O*E2`는 4단계에서 생긴다.
<!-- 촬영: nb-03a 정답 적용, NORTH 콘솔 enable 뒤 show ip ospf | include Reference, show ip ospf interface brief, show ip route ospf. shots/ch03.json 03-04 -->

4. EDGE에 ISP 쪽 정적 기본 경로를 넣고 OSPF로 광고한다. `default-information originate`는 2장 RIP에서와 같이 자기 라우팅 표의 기본 경로를 프로토콜에 싣는 명령이다. EDGE의 표에 기본 경로가 있어야 광고한다.

**C3-38.** EDGE 콘솔
```ios
EDGE> enable
EDGE# configure terminal
EDGE(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
EDGE(config)# router ospf 20
EDGE(config-router)# default-information originate
EDGE(config-router)# end
```
- 목적: EDGE의 정적 기본 경로를 OSPF로 퍼뜨린다. ISP 구간(Gi0/1)은 OSPF에 넣지 않는다.

**C3-39.** SOUTH 콘솔
```ios
SOUTH> enable
SOUTH# show ip route
```
- 목적: SOUTH가 OSPF로 받은 경로와 기본 경로를 확인한다.

```
Gateway of last resort is 10.255.0.3 to network 0.0.0.0

     10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks
O       10.20.10.0/24 [110/20] via 10.255.0.1, 00:00:12, GigabitEthernet0/0
C       10.20.20.0/24 is directly connected, GigabitEthernet0/1
L       10.20.20.1/32 is directly connected, GigabitEthernet0/1
C       10.255.0.0/28 is directly connected, GigabitEthernet0/0
L       10.255.0.2/32 is directly connected, GigabitEthernet0/0
O*E2    0.0.0.0/0 [110/1] via 10.255.0.3, 00:00:12, GigabitEthernet0/0
```

마지막 줄 `O*E2 0.0.0.0/0 [110/1] via 10.255.0.3`이 EDGE가 광고한 기본 경로이다. `*`는 기본 경로 후보, `E2`는 OSPF 바깥에서 들여온 외부 경로의 2형이다. E2 경로의 비용은 광고한 라우터가 붙인 값(기본 1)로 유지되고 OSPF 내부 비용을 더하지 않는다. E1·E2의 차이는 NC 2장에서 다룬다. `Gateway of last resort is 10.255.0.3`으로 기본 게이트웨이가 EDGE로 정해졌다.

5. PC에서 ping으로 끝을 확인한다.

**C3-40.** PC-S 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.99
```
- 목적: 남관 LAN에서 ISP의 시험 주소까지 닿는지 본다.

```
Request timed out.
Request timed out.
Reply from 203.0.113.99: bytes=32 time<1ms TTL=253
Reply from 203.0.113.99: bytes=32 time<1ms TTL=253
```

앞의 두 시간 초과는 경로의 라우터들이 다음 홉의 MAC 주소를 ARP로 찾는 동안 첫 패킷을 버렸기 때문이다(NA 2장). `TTL=253`은 ISP가 255로 보낸 응답이 EDGE와 SOUTH를 지나며 2 줄었다는 표시이다. 응답이 돌아온 것은 ISP에 `10.20.0.0/16`으로 돌아오는 정적 경로가 미리 들어 있기 때문이다.

**C3-41.** PC-N 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.20.10
```
- 목적: 북관 LAN과 남관 LAN 사이를 확인한다.

```
Request timed out.
Reply from 10.20.20.10: bytes=32 time<1ms TTL=126
Reply from 10.20.20.10: bytes=32 time<1ms TTL=126
Reply from 10.20.20.10: bytes=32 time<1ms TTL=126
```

`TTL=126`은 라우터 두 대(SOUTH, NORTH)를 지났다는 표시이다.

6. 상단의 「채점」을 누른다. 12개 항목 19점이 모두 맞아야 한다.

![화면 3-5](images/ch03/screen-03-05.png)

**화면 3-5.** nb-03a 채점 결과 19/19점. 라우터 ID, 이웃 수, DR·BDR·DROTHER, passive, 비용 20, `O*E2`, 참조 대역폭, ping 두 개.
<!-- 촬영: nb-03a 정답 적용 뒤 「채점」 대화 상자. shots/ch03.json 03-05 -->

#### 결과가 다를 때

- 비용이 20이 아니라 11이다: SOUTH의 참조 대역폭을 바꾸지 않았다. 세 라우터에서 `show ip ospf | include Reference`를 본다.
- SOUTH에 `O*E2`가 없다: EDGE의 `show ip route static`에 `S* 0.0.0.0/0`이 있는지 먼저 본다. 표에 기본 경로가 없으면 `default-information originate`는 광고하지 않는다(`always`를 붙이면 표에 없어도 광고한다).
- PC-S → 203.0.113.99가 모두 시간 초과이다: SOUTH의 기본 경로, EDGE의 정적 기본 경로 순서로 확인한다. ISP는 수정하지 않는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch03/`의 `C3-08-NORTH.txt`, `C3-15-SOUTH.txt`, `C3-17-EDGE.txt`를 각 콘솔에 붙여 넣으면 이 실습의 끝 상태가 된다.

## 3.6 점대점 링크

nb-03a의 백본처럼 라우터 여럿이 붙을 수 있는 이더넷 구간은 broadcast 네트워크 유형이고 DR·BDR을 뽑는다. 라우터 두 대만 잇는 이더넷 링크도 기본은 broadcast라서 둘 가운데 하나가 DR, 다른 하나가 BDR이 된다. 상대가 하나뿐인 링크에서 DR은 할 일이 없고, 선출을 기다리는 시간과 네트워크 LSA만 늘어난다.

`ip ospf network point-to-point`를 인터페이스에 넣으면 그 링크를 점대점 유형으로 다룬다. 점대점 링크에서는 DR·BDR을 뽑지 않는다. 두 라우터는 서로 인접(Full)이 된다. 직렬 인터페이스와 터널 인터페이스는 처음부터 점대점 유형이다. C3-05에서 R1의 `Se0/1/0`은 설정 없이도 `State`가 `P2P`였다. GRE 터널 위의 OSPF는 8장에서 다시 쓴다.

**표 3-6.** broadcast와 point-to-point 네트워크 유형.

| 항목 | broadcast | point-to-point |
|---|---|---|
| 기본으로 쓰는 인터페이스 | 이더넷 | 직렬, 터널 |
| DR·BDR 선출 | 한다 | 하지 않는다 |
| `show ip ospf neighbor`의 State | `FULL/DR`, `FULL/BDR`, `FULL/DROTHER`, `2WAY/DROTHER` | `FULL/  -` |
| `show ip ospf interface`의 Network Type | `BROADCAST` | `POINT_TO_POINT` |
| `show ip ospf interface brief`의 State | `DR`, `BDR`, `DROTH` | `P2P` |
| 네트워크 LSA | DR이 만든다 | 없다 |

링크 양 끝의 네트워크 유형은 같아야 한다. 한쪽만 바꾸면 hello 간격이 같아 이웃은 맺어질 수 있어도 두 라우터가 링크를 다르게 기술해 경로가 빠질 수 있다. 양쪽을 연달아 바꾼다.

### 실습 3-2. 점대점 링크와 비용으로 경로 고르기 (약 30분)

- 목표: 인터페이스 모드로 OSPF를 켜고, 라우터 ID가 루프백에서 정해지는 것을 확인하고, 세 링크를 점대점으로 바꾼 뒤 비용으로 임대 회선을 예비 경로로 돌린다.
- 랩: `NB 3-2 — 점대점 링크와 OSPF 비용 조정`. 사옥 세 동의 R1·R2·R3이 기가비트 이더넷으로 삼각형을 이룬다. R1–R3 링크는 다른 회사 건물을 지나는 임대 회선이라 평소에는 쓰지 않으려 한다(도식 3-7). 인터페이스 주소와 Loopback0만 설정되어 있다.
- 예제: `examples/ch03/`

![도식 3-7](images/ch03/diagram-03-07.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-07.mmd -->

**도식 3-7.** nb-03b 구성과 이 실습이 끝난 뒤의 링크 비용. 링크 주소는 R1–R2 `10.255.0.0/30`, R2–R3 `10.255.0.4/30`, R1–R3 `10.255.0.8/30`이다.

1. NetSim 상단의 「실습」에서 `NB 3-2 — 점대점 링크와 OSPF 비용 조정`을 연다.
2. R1에서 `network` 명령 없이 인터페이스마다 OSPF를 켠다. LAN(Gi0/0)은 passive로 둔다.

**C3-43.** R1 콘솔
```ios
R1> enable
R1# configure terminal
R1(config)# interface Loopback0
R1(config-if)# ip ospf 1 area 0
R1(config-if)# interface GigabitEthernet0/0
R1(config-if)# ip ospf 1 area 0
R1(config-if)# interface GigabitEthernet0/1
R1(config-if)# ip ospf 1 area 0
R1(config-if)# interface GigabitEthernet0/2
R1(config-if)# ip ospf 1 area 0
R1(config-if)# exit
R1(config)# router ospf 1
R1(config-router)# passive-interface GigabitEthernet0/0
R1(config-router)# end
```
- 목적: 네 인터페이스를 OSPF 프로세스 1, 영역 0에 넣는다. `ip ospf 1 area 0`이 프로세스 1을 함께 만든다.

`ip ospf <프로세스> area <영역>`은 그 인터페이스 하나를 직접 OSPF에 넣는다. `network`의 와일드카드 계산이 필요 없고, 설정을 읽을 때 인터페이스마다 OSPF 여부가 보인다.

**C3-44.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip protocols
```
- 목적: 인터페이스 모드로 켠 OSPF가 어떻게 보이는지, 라우터 ID가 무엇인지 확인한다.

```
Routing Protocol is "ospf 1"
  Outgoing update filter list for all interfaces is not set
  Incoming update filter list for all interfaces is not set
  Router ID 10.0.20.1
  Maximum path: 4
  Routing for Networks:
  Routing on Interfaces Configured Explicitly (Area 0):
    GigabitEthernet0/0
    GigabitEthernet0/1
    GigabitEthernet0/2
    Loopback0
  Passive Interface(s):
    GigabitEthernet0/0
```

`Routing for Networks` 아래는 비어 있고, 인터페이스 모드로 넣은 인터페이스는 `Routing on Interfaces Configured Explicitly (Area 0)` 아래에 나온다. `Router ID 10.0.20.1`은 `router-id` 명령이 없으므로 루프백 주소에서 정해졌다(도식 3-3의 두 번째 칸). 물리 인터페이스에 `10.255.0.9`처럼 더 큰 주소가 있어도 루프백이 먼저이다.

3. R2·R3에도 같은 설정을 넣는다.

**C3-45.** R2 콘솔
```ios
R2> enable
R2# configure terminal
R2(config)# interface Loopback0
R2(config-if)# ip ospf 1 area 0
R2(config-if)# interface GigabitEthernet0/0
R2(config-if)# ip ospf 1 area 0
R2(config-if)# interface GigabitEthernet0/1
R2(config-if)# ip ospf 1 area 0
R2(config-if)# interface GigabitEthernet0/2
R2(config-if)# ip ospf 1 area 0
R2(config-if)# exit
R2(config)# router ospf 1
R2(config-router)# passive-interface GigabitEthernet0/0
R2(config-router)# end
```
- 목적: R2를 R1과 같은 방식으로 켠다. R3 콘솔에서도 같은 줄(프롬프트의 장비 이름만 R3)을 넣는다.

**C3-46.** R1 콘솔
```ios
R1> enable
R1# show ip ospf neighbor
```
- 목적: 두 라우터만 있는 링크에서도 DR이 뽑히는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/1
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.10     GigabitEthernet0/2
```

링크마다 이웃이 하나인데도 상대가 `DR`이다. 우선순위가 같아 라우터 ID가 큰 쪽(R2, R3)이 DR이 되었다.

**C3-47.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf interface GigabitEthernet0/1
```
- 목적: R1–R2 링크의 네트워크 유형과 R1 자신의 역할을 본다.

```
GigabitEthernet0/1 is up, line protocol is up
  Internet address is 10.255.0.1/30, Area 0
  Process ID 1, Router ID 10.0.20.1, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State BDR, Priority 1
  Designated Router (ID) 10.0.20.2, Interface address 10.255.0.2
  Backup Designated Router (ID) 10.0.20.1, Interface address 10.255.0.1
```

`Network Type BROADCAST`이고 R1은 이 링크의 BDR이다.

4. 라우터 ID를 바꾸는 경우를 본다. 이웃이 맺어진 뒤에 R1에 `router-id`를 넣는다. 확인이 끝나면 지운다(과제는 `router-id` 명령을 쓰지 않는 것이다).

**C3-48.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# router ospf 1
R1(config-router)# router-id 10.0.20.11
R1(config-router)# end
R1# show ip protocols | include Router ID
```
- 목적: 이웃이 있는 상태에서 라우터 ID를 바꾸면 어떻게 되는지 본다.

```
R1(config-router)#router-id 10.0.20.11
% OSPF: Reload or use "clear ip ospf process" command, for this to take effect
R1(config-router)#end
%SYS-5-CONFIG_I: Configured from console by console
R1#show ip protocols | include Router ID
  Router ID 10.0.20.1
```

IOS는 재부팅하거나 `clear ip ospf process`를 해야 적용된다고 알리고, 라우터 ID는 `10.0.20.1`에서 바뀌지 않았다. 라우터 ID는 이웃 표와 LSDB의 모든 LSA에 들어 있는 값이므로 OSPF를 다시 시작해야 바꿀 수 있다.

**C3-49.** R1 콘솔, 특권 EXEC 모드
```ios
R1# clear ip ospf process
Reset ALL OSPF processes? [no]: yes
R1# show ip protocols | include Router ID
```
- 목적: OSPF를 다시 시작해 새 라우터 ID를 적용한다.

```
  Router ID 10.0.20.11
```

**C3-50.** R2 콘솔
```ios
R2> enable
R2# show ip ospf neighbor
```
- 목적: 이웃 쪽에서 R1의 새 라우터 ID를 확인한다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.11      1     FULL/DR         00:00:31    10.255.0.1      GigabitEthernet0/1
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/2
```

R2의 이웃 표에서 R1이 `10.0.20.11`로 바뀌었다. NetSim에서는 R1이 R2보다 큰 라우터 ID를 갖게 되자 R1–R2 링크의 DR도 R1로 바뀌었다. 실제 장비라면 R2가 DR로 남는다(3.4).

**C3-51.** R1 콘솔
```ios
R1> enable
R1# configure terminal
R1(config)# router ospf 1
R1(config-router)# no router-id
R1(config-router)# end
R1# clear ip ospf process
Reset ALL OSPF processes? [no]: yes
R1# show ip protocols | include Router ID
```
- 목적: `router-id`를 지우고 루프백 주소로 되돌린다.

```
  Router ID 10.0.20.1
```

5. 세 링크를 점대점으로 바꾼다. R1의 두 링크를 먼저 바꾸고 이어서 R2·R3을 바꾼다.

**C3-52.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip ospf network point-to-point
R1(config-if)# interface GigabitEthernet0/2
R1(config-if)# ip ospf network point-to-point
R1(config-if)# end
```
- 목적: R1의 두 링크를 점대점 유형으로 바꾼다.

**C3-53.** R2 콘솔
```ios
R2> enable
R2# configure terminal
R2(config)# interface GigabitEthernet0/1
R2(config-if)# ip ospf network point-to-point
R2(config-if)# interface GigabitEthernet0/2
R2(config-if)# ip ospf network point-to-point
R2(config-if)# end
```
- 목적: R2의 두 링크를 바꾼다. R3 콘솔에서도 같은 줄(프롬프트의 장비 이름만 R3)을 넣는다.

**C3-54.** R1 콘솔
```ios
R1> enable
R1# show ip ospf neighbor
R1# show ip ospf interface GigabitEthernet0/1
```
- 목적: 점대점으로 바꾼 뒤의 이웃 표와 네트워크 유형을 C3-46·C3-47과 비교한다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       0     FULL/  -        00:00:32    10.255.0.2      GigabitEthernet0/1
10.0.20.3       0     FULL/  -        00:00:33    10.255.0.10     GigabitEthernet0/2
R1#show ip ospf interface GigabitEthernet0/1
GigabitEthernet0/1 is up, line protocol is up
  Internet address is 10.255.0.1/30, Area 0
  Process ID 1, Router ID 10.0.20.1, Network Type POINT_TO_POINT, Cost: 1
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
  Neighbor Count is 1, Adjacent neighbor count is 1
```

`State`가 `FULL/  -`이다. `-`는 역할이 없다는 뜻이고, 점대점 이웃은 선출에 참여하지 않으므로 `Pri`가 0으로 나온다. 인터페이스 상세에서는 `Network Type POINT_TO_POINT`로 바뀌었고 `State`·`Priority`·`Designated Router` 줄이 없어졌다.

**C3-55.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf interface brief
```
- 목적: 인터페이스별 유형과 비용을 한 번에 본다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.20.10.1/24      1     DR    0/0
Gi0/1        1     0               10.255.0.1/30      1     P2P   1/1
Gi0/2        1     0               10.255.0.9/30      1     P2P   1/1
Lo0          1     0               10.0.20.1/32       1     LOOP  0/0
```

두 링크가 `P2P`, LAN(Gi0/0)은 broadcast 유형이라 혼자 `DR`, 루프백은 `LOOP`이다. 루프백은 `/32` 호스트 경로로 광고된다. 비용은 모두 1이다.

6. 비용을 바꾸기 전에 R1에서 R3 LAN으로 가는 경로를 본다.

**C3-56.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route ospf
```
- 목적: 모든 링크의 비용이 1일 때 R1이 고른 경로를 본다.

```
     10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks
O       10.0.20.2/32 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
O       10.20.20.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.20.30.0/24 [110/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
O       10.255.0.4/30 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [110/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

`10.20.30.0/24 [110/2] via 10.255.0.10`이다. 임대 회선(Gi0/2, 1) + R3 LAN(1) = 2로, R2를 거치는 길(1 + 1 + 1 = 3)보다 싸다. 평소에 임대 회선을 쓰고 있다. `10.255.0.4/30`(R2–R3 링크)은 두 길의 비용이 2로 같아 다음 홉이 두 개이다.

7. 임대 회선의 비용을 2로 올려 두 길의 비용을 같게 만들어 본다.

**C3-57.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface GigabitEthernet0/2
R1(config-if)# ip ospf cost 2
R1(config-if)# end
R1# show ip route ospf
```
- 목적: 비용이 같은 두 경로가 함께 표에 오르는 것을 본다.

```
O       10.0.20.3/32 [110/3] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
                     [110/3] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.20.20.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.20.30.0/24 [110/3] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
                      [110/3] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
```

`10.20.30.0/24`가 임대 회선(2 + 1 = 3)과 R2 경유(1 + 1 + 1 = 3) 두 줄로 올랐다. OSPF는 비용이 같은 경로를 `Maximum path`(C3-09의 4)까지 함께 쓴다.

8. 과제의 값 100을 넣는다.

**C3-58.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface GigabitEthernet0/2
R1(config-if)# ip ospf cost 100
R1(config-if)# end
R1# show ip route ospf
```
- 목적: 임대 회선을 예비 경로로 돌린다.

```
     10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks
O       10.0.20.2/32 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/3] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.20.20.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.20.30.0/24 [110/3] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
O       10.255.0.4/30 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
```

`10.20.30.0/24 [110/3] via 10.255.0.2`이다. R1에서 나가는 모든 경로가 R2(Gi0/1)를 거친다. 임대 회선(100 + 1 = 101)은 더 비싸서 표에서 빠졌다.

9. 반대 방향을 본다. R3에는 아직 비용을 넣지 않았다.

**C3-59.** R3 콘솔
```ios
R3> enable
R3# show ip route 10.20.10.0
```
- 목적: R3에서 R1 LAN으로 가는 경로를 확인한다.

```
Routing entry for 10.20.10.0/24
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.9, via GigabitEthernet0/2
```

R3은 여전히 임대 회선(`10.255.0.9`, Gi0/2)으로 R1 LAN에 간다. R1에 넣은 비용 100은 R1에서 나가는 방향에만 적용되었다. 이대로 두면 R1 → R3 트래픽은 R2를 거치고 R3 → R1 응답은 임대 회선으로 돌아오는 비대칭 경로가 된다.

**C3-60.** R3 콘솔, 특권 EXEC 모드
```ios
R3# configure terminal
R3(config)# interface GigabitEthernet0/2
R3(config-if)# ip ospf cost 100
R3(config-if)# end
R3# show ip route 10.20.10.0
```
- 목적: 임대 회선의 R3 쪽 비용도 100으로 올리고 경로를 다시 본다.

```
Routing entry for 10.20.10.0/24
  Known via "ospf 1", distance 110, metric 3
  Routing Descriptor Blocks:
  * 10.255.0.5, via GigabitEthernet0/1
```

다음 홉이 R2(`10.255.0.5`)로 바뀌었다. 양쪽 모두 R2를 거친다.

10. R1–R2 링크가 끊겼을 때 임대 회선이 쓰이는지 시험한다. 상태를 바꾸는 시험이므로 끝나면 되돌린다.

**C3-61.** R1 콘솔
```ios
R1> enable
R1# configure terminal
R1(config)# interface GigabitEthernet0/1
R1(config-if)# shutdown
R1(config-if)# end
R1# show ip route 10.20.30.0
```
- 목적: R1–R2 링크를 내리고 R3 LAN 경로가 임대 회선으로 넘어가는지 본다.

```
Routing entry for 10.20.30.0/24
  Known via "ospf 1", distance 110, metric 101
  Routing Descriptor Blocks:
  * 10.255.0.10, via GigabitEthernet0/2
```

`metric 101`, 다음 홉 `10.255.0.10`(임대 회선)이다. 비용 100은 경로를 더 비싸게 만들 뿐 막지는 않으므로, 싼 길이 없어지자 임대 회선이 쓰였다. NetSim에서는 즉시 넘어간다. 실제 장비에서는 인터페이스가 내려가는 것을 R1이 곧바로 알지만, 중간 장비 때문에 링크 끊김을 감지하지 못하면 dead 간격(40초)이 지나야 넘어간다.

**C3-62.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface GigabitEthernet0/1
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip route 10.20.30.0
```
- 목적: 링크를 되살리고 경로가 R2 경유로 돌아오는지 본다.

```
Routing entry for 10.20.30.0/24
  Known via "ospf 1", distance 110, metric 3
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
```

**C3-63.** PC-1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: PC-1에서 PC-3까지 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Reply from 10.20.30.10: bytes=32 time<1ms TTL=125
```

시간 초과 셋은 R1·R2·R3이 차례로 다음 홉의 ARP를 찾느라 버린 첫 패킷들이다. `TTL=125`는 라우터 세 대(R3, R2, R1)를 지났다는 표시이다. 한 번 더 치면 네 개 모두 응답한다.

11. 상단의 「채점」을 누른다. 16개 항목 25점이 모두 맞아야 한다. 채점기는 R1–R2 링크 장애를 망의 복사본에서 따로 시험하므로(C3-61과 같은 조작) 링크를 되살린 상태에서 채점한다.

![화면 3-6](images/ch03/screen-03-06.png)

**화면 3-6.** nb-03b를 마친 R1. 두 링크가 `P2P`, 임대 회선 Gi0/2의 `Cost`가 100, 이웃 두 개가 `FULL/  -`이다.
<!-- 촬영: nb-03b 정답 적용, R1 콘솔 enable 뒤 show ip ospf interface brief, show ip ospf neighbor. shots/ch03.json 03-06 -->

#### 결과가 다를 때

- `show ip protocols`의 Router ID가 `10.255.0.9` 같은 물리 주소이다: Loopback0이 없거나 내려가 있다. `show ip interface brief`로 Loopback0을 확인한 뒤 `clear ip ospf process`를 한다.
- 채점에서 `network 명령 없음`이 틀린다: 다른 방법으로 연습한 `network` 줄이 남았다. `show running-config | section router ospf`에서 찾아 `no network`로 지운다.
- R3 → R1 LAN이 임대 회선으로 간다: R3 Gi0/2의 `ip ospf cost 100`이 빠졌다(C3-59).

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `C3-43-R1.txt`, `C3-45-R2.txt`, `C3-45-R3.txt`를 붙여 넣는다.

## 3.7 누리마켓: 정적 경로를 OSPF로 바꾸기

1장 실습 1-3에서 누리마켓 본사는 정적 경로 세 묶음으로 이어졌다. `HQ-D1`·`HQ-D2`는 `HQ-R1` 쪽 기본 경로, `HQ-R1`은 본사 대역 `10.20.0.0/16`을 두 분배 스위치로 가리키는 요약 경로와 ISP1 쪽 기본 경로를 갖는다. 이 정적 경로를 OSPF로 바꾼다. 인터넷 쪽은 `HQ-R1`의 정적 기본 경로 하나만 남기고, 분배 스위치는 그 기본 경로를 OSPF로 받는다(도식 3-8).

![도식 3-8](images/ch03/diagram-03-08.png)
<!-- 도식 원본: diagrams/ch03/diagram-03-08.mmd -->

**도식 3-8.** 누리마켓 본사 OSPF 영역 0. `HQ-R1`의 Gi0/0·Gi0/1과 두 분배 스위치의 Gi0/1에서만 이웃을 맺는다. 라우터 ID는 각 장비의 Loopback0 주소이다.

설계에서 정할 것은 세 가지이다.

- 라우터 ID: 루프백 계획 `10.0.20.n`을 `router-id`로 지정한다. 루프백 네트워크도 OSPF로 광고한다. 4장에서 DHCP 릴레이 목적지로 `HQ-R1`의 루프백을 쓴다.
- passive: 분배 스위치에는 SVI가 다섯 개 있고, `HQ-D1`과 `HQ-D2`의 SVI는 같은 VLAN에 함께 있다. passive로 두지 않으면 두 스위치가 VLAN마다 이웃을 맺는다(이웃 다섯 개). `passive-interface default`로 모든 인터페이스를 passive로 둔 뒤 상향 링크만 `no passive-interface`로 연다.
- 정적 경로 정리: 같은 목적지에 정적 경로와 OSPF 경로가 함께 있으면 관리 거리가 작은 정적 경로(1)가 OSPF(110)를 이긴다(1장 1.5). OSPF를 켠 뒤 정적 경로를 지워야 OSPF 경로가 쓰인다.

**표 3-7.** 이 절에서 비교하는 경로 출처와 관리 거리(1장 표 1-3에서 발췌).

| 경로 출처 | 코드 | 관리 거리 |
|---|---|---|
| 연결 | `C` | 0 |
| 정적 | `S`, `S*` | 1 |
| OSPF | `O`, `O*E2` | 110 |
| RIP | `R` | 120 |

### 실습 3-3. 누리마켓 본사 OSPF (약 35분)

- 목표: `HQ-R1`·`HQ-D1`·`HQ-D2`를 OSPF 영역 0으로 묶고, 1장의 정적 경로를 지운 뒤에도 부서 PC가 `HQ-R1`의 바깥 주소에 닿게 한다.
- 랩: `NB 3-3 — 누리마켓 본사 OSPF`. 시작 상태는 1장 실습 1-3의 정답이다(정적 경로 포함). 세 장비의 Loopback0이 설정되어 있다. ISP1·INET은 수정하지 않는다.
- 예제: `examples/ch03/`

1. NetSim 상단의 「실습」에서 `NB 3-3 — 누리마켓 본사 OSPF`를 연다. 바꾸기 전의 정적 경로를 남긴다.

**C3-65.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip route static
```
- 목적: 1장에서 넣은 정적 경로를 확인한다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.20.0.0/16 [1/0] via 10.255.0.2
                     [1/0] via 10.255.0.6
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

요약 경로 `10.20.0.0/16`이 다음 홉 두 개, 기본 경로가 ISP1(`203.0.113.1`)이다.

2. `HQ-R1`에 OSPF를 켠다.

**C3-66.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# router-id 10.0.20.1
HQ-R1(config-router)# passive-interface default
HQ-R1(config-router)# no passive-interface GigabitEthernet0/0
HQ-R1(config-router)# no passive-interface GigabitEthernet0/1
HQ-R1(config-router)# network 10.255.0.0 0.0.0.3 area 0
HQ-R1(config-router)# network 10.255.0.4 0.0.0.3 area 0
HQ-R1(config-router)# network 10.0.20.1 0.0.0.0 area 0
HQ-R1(config-router)# end
```
- 목적: 두 링크(`/30`)와 루프백(`/32`, 와일드카드 `0.0.0.0`)을 영역 0에 넣고, 두 링크에서만 이웃을 맺게 한다. ISP1 쪽 Gi0/2(`203.0.113.2`)는 어느 `network` 줄에도 맞지 않아 OSPF에 들어가지 않는다.

3. `HQ-D1`에 OSPF를 켠다. 부서 VLAN 다섯 개는 `10.20.0.0 0.0.255.255` 한 줄로 넣는다.

**C3-67.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# router ospf 1
HQ-D1(config-router)# router-id 10.0.20.2
HQ-D1(config-router)# passive-interface default
HQ-D1(config-router)# no passive-interface GigabitEthernet0/1
HQ-D1(config-router)# network 10.255.0.0 0.0.0.3 area 0
HQ-D1(config-router)# network 10.20.0.0 0.0.255.255 area 0
HQ-D1(config-router)# network 10.0.20.2 0.0.0.0 area 0
HQ-D1(config-router)# end
```
- 목적: 상향 링크, 부서 VLAN SVI, 루프백을 영역 0에 넣고 상향 링크(Gi0/1)만 연다.

**C3-68.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# configure terminal
HQ-D2(config)# router ospf 1
HQ-D2(config-router)# router-id 10.0.20.3
HQ-D2(config-router)# passive-interface default
HQ-D2(config-router)# no passive-interface GigabitEthernet0/1
HQ-D2(config-router)# network 10.255.0.4 0.0.0.3 area 0
HQ-D2(config-router)# network 10.20.0.0 0.0.255.255 area 0
HQ-D2(config-router)# network 10.0.20.3 0.0.0.0 area 0
HQ-D2(config-router)# end
```
- 목적: `HQ-D2`를 같은 방식으로 켠다. 상향 링크 대역만 `10.255.0.4/30`으로 다르다.

4. 이웃을 확인한다.

**C3-69.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip ospf neighbor
```
- 목적: `HQ-R1`이 두 분배 스위치와 인접이 되었는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
```

이웃 두 개가 `FULL`이다. 두 링크는 `/30` 이더넷이라 broadcast 유형으로 DR을 뽑았고, 라우터 ID가 큰 분배 스위치가 DR이다. 3.6의 점대점 유형으로 바꾸면 선출이 없어진다. 이 랩의 과제에는 들어 있지 않다.

**C3-70.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip ospf neighbor
HQ-D1# show ip protocols
```
- 목적: SVI에 이웃이 생기지 않았는지, 어느 인터페이스가 passive인지 확인한다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.1       1     FULL/BDR        00:00:31    10.255.0.1      GigabitEthernet0/1
HQ-D1#show ip protocols
Routing Protocol is "ospf 1"
  Outgoing update filter list for all interfaces is not set
  Incoming update filter list for all interfaces is not set
  Router ID 10.0.20.2
  Maximum path: 4
  Routing for Networks:
    10.255.0.0 0.0.0.3 area 0
    10.20.0.0 0.0.255.255 area 0
    10.0.20.2 0.0.0.0 area 0
  Passive Interface(s):
    Loopback0
    Vlan10
    Vlan20
    Vlan30
    Vlan40
    Vlan99
  Routing Information Sources:
    Gateway         Distance      Last Update
    10.0.20.1       110           00:00:15
```

이웃은 Gi0/1의 `HQ-R1` 하나뿐이고 `HQ-D2`는 없다. `Passive Interface(s)`에 루프백과 SVI 다섯 개가 있다. `passive-interface default`가 없으면 `HQ-D2`의 이웃 표에 `HQ-D1`이 `Vlan10`~`Vlan99`로 다섯 번 나온다. `Routing Information Sources`는 경로를 알려 준 라우터의 라우터 ID와 관리 거리이다.

5. `HQ-R1`의 표를 본다. 정적 경로는 아직 지우지 않았다.

**C3-71.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip route ospf
```
- 목적: OSPF로 배운 본사 경로를 본다.

```
     10.0.0.0/8 is variably subnetted, 7 subnets, 2 masks
O       10.0.20.2/32 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
O       10.0.20.3/32 [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
O       10.20.10.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
                      [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
O       10.20.20.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
                      [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
O       10.20.30.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
                      [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
O       10.20.40.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
                      [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
O       10.20.99.0/24 [110/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/0
                      [110/2] via 10.255.0.6, 00:00:12, GigabitEthernet0/1
```

부서 VLAN 다섯 개가 `/24`로 올랐고 각각 다음 홉이 두 개이다. 두 분배 스위치가 같은 VLAN의 SVI를 갖고 비용도 같다(링크 1 + SVI 1). `HQ-R1`에서는 정적 `/16`이 남아 있어도 OSPF `/24`가 표에 올랐다. 둘은 목적지 접두사 길이가 다른 별개의 경로라서 관리 거리를 비교하지 않는다.

**C3-72.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip route 10.20.10.0
```
- 목적: 영업 VLAN으로 가는 패킷이 어느 경로를 쓰는지 확인한다.

```
Routing entry for 10.20.10.0/24
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/0
  * 10.255.0.6, via GigabitEthernet0/1
```

최장 일치(1장 1.4)로 `/16`보다 긴 OSPF `/24`가 쓰인다. 1장에서 같은 명령은 `Routing entry for 10.20.0.0/16`이었다.

6. `HQ-R1`이 자기 정적 기본 경로를 OSPF로 광고하게 한다.

**C3-73.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# default-information originate
HQ-R1(config-router)# end
```
- 목적: ISP1 쪽 기본 경로를 분배 스위치에 OSPF로 내린다.

7. `HQ-D1`의 표에서 기본 경로를 본다.

**C3-74.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip route static
HQ-D1# show ip route ospf
```
- 목적: OSPF 기본 경로가 표에 오르는지 본다.

```
S*      0.0.0.0/0 [1/0] via 10.255.0.1
HQ-D1#show ip route ospf
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
O       10.0.20.1/32 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/3] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.255.0.4/30 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
```

기본 경로는 여전히 1장의 정적 경로 `S* [1/0]`이고 `show ip route ospf`에 `O*E2`가 없다. 증상은 "광고했는데 표에 없다"이다. OSPF가 기본 경로를 받았는지부터 확인한다.

![화면 3-7](images/ch03/screen-03-07.png)

**화면 3-7.** 정적 기본 경로를 지우기 전 `HQ-D1`. 기본 경로는 `S* 0.0.0.0/0 [1/0]`이고 OSPF 경로에 `O*E2`가 없다.
<!-- 촬영: nb-03c에 C3-66~C3-68과 C3-73의 OSPF 설정만 적용(정적 경로 그대로), HQ-D1 콘솔 enable 뒤 show ip route static, show ip route ospf. shots/ch03.json 03-07 -->

**C3-75.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ip ospf database external
```
- 목적: `HQ-D1`의 LSDB에 기본 경로가 들어왔는지 본다.

```
            OSPF Router with ID (10.0.20.2) (Process ID 1)

                Type-5 AS External Link States

Link ID         ADV Router      Age         Seq#       Checksum Tag
0.0.0.0         10.0.20.1       42          0x80000001 0x00e5f6 0
```

`Link ID 0.0.0.0`, `ADV Router 10.0.20.1`(`HQ-R1`)인 외부 LSA가 있다. OSPF는 기본 경로를 받았다. 같은 `0.0.0.0/0`에 관리 거리 1인 정적 경로가 있어 관리 거리 110인 OSPF 경로가 표에 오르지 못했다. 1장의 정적 기본 경로를 지운다.

8. 분배 스위치의 정적 기본 경로를 지운다.

**C3-76.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# no ip route 0.0.0.0 0.0.0.0 10.255.0.1
HQ-D1(config)# end
HQ-D1# show ip route ospf
```
- 목적: 정적 기본 경로를 지우고 OSPF 기본 경로가 오르는지 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
O       10.0.20.1/32 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/3] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.255.0.4/30 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O*E2    0.0.0.0/0 [110/1] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
```

`O*E2 0.0.0.0/0 [110/1] via 10.255.0.1`이 올랐다. 다음 홉은 지운 정적 경로와 같은 `HQ-R1`이지만, 이제 `HQ-R1`의 기본 경로가 없어지면 이 경로도 함께 빠진다.

![화면 3-8](images/ch03/screen-03-08.png)

**화면 3-8.** 정적 경로를 지운 뒤 `HQ-D1`. `show ip route static`은 비어 있고 `O*E2 0.0.0.0/0 [110/1]`이 있다.
<!-- 촬영: nb-03c 정답 적용, HQ-D1 콘솔 enable 뒤 show ip route static, show ip route ospf. shots/ch03.json 03-08 -->

**C3-77.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# configure terminal
HQ-D2(config)# no ip route 0.0.0.0 0.0.0.0 10.255.0.5
HQ-D2(config)# end
HQ-D2# show ip route 0.0.0.0
```
- 목적: `HQ-D2`의 정적 기본 경로도 지우고 기본 경로의 출처를 확인한다.

```
Routing entry for 0.0.0.0/0
  Known via "ospf 1", distance 110, metric 1
  Routing Descriptor Blocks:
  * 10.255.0.5, via GigabitEthernet0/1
```

`Known via "ospf 1"`이다.

9. `HQ-R1`의 요약 정적 경로를 지운다. ISP1 쪽 기본 경로는 남긴다. 이 경로가 OSPF로 퍼지는 기본 경로의 출처이다.

**C3-78.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# no ip route 10.20.0.0 255.255.0.0 10.255.0.2
HQ-R1(config)# no ip route 10.20.0.0 255.255.0.0 10.255.0.6
HQ-R1(config)# end
HQ-R1# show ip route static
HQ-R1# show ip route 10.20.10.0
```
- 목적: 정적 경로가 기본 경로 하나만 남았는지, 본사 경로가 OSPF로 유지되는지 본다.

```
S*      0.0.0.0/0 [1/0] via 203.0.113.1
HQ-R1#show ip route 10.20.10.0
Routing entry for 10.20.10.0/24
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/0
  * 10.255.0.6, via GigabitEthernet0/1
```

정적 경로는 `S* 0.0.0.0/0` 하나이다. 요약 경로를 남겨 두면 OSPF에 없는 `10.20.x.0` 대역의 패킷도 분배 스위치로 보내게 되어, 지운 VLAN을 향한 트래픽이 버려지지 않고 오간다. 본사 경로는 OSPF가 VLAN별로 알려 주므로 요약 정적 경로는 더 필요 없다.

10. PC에서 확인한다.

**C3-79.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.2
```
- 목적: 영업 VLAN PC에서 `HQ-R1`의 바깥 주소까지 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
```

`TTL=254`는 `HQ-R1`이 255로 보낸 응답이 분배 스위치 하나를 지났다는 표시이다. 앞의 시간 초과는 ARP 때문이다. 다시 치면 네 개 모두 응답한다.

**C3-80.** PC-20 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.2
```
- 목적: 개발 VLAN PC에서도 같은 결과를 확인한다.

```
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
```

PC → INET(`203.0.113.200`)은 1장과 같이 여전히 실패한다. ISP1이 사설 대역 `10.20.0.0/16`으로 돌아오는 경로를 모르기 때문이고, 5장 NAT에서 해결한다.

11. 상단의 「채점」을 누른다. 19개 항목 32점이 모두 맞아야 한다.

![화면 3-9](images/ch03/screen-03-09.png)

**화면 3-9.** nb-03c 채점 결과 32/32점. 대화 상자 높이 때문에 아래쪽 세 항목(`HQ-R1 ISP1 쪽 정적 기본 경로 유지`, PC-10·PC-20 → 203.0.113.2)은 화면 밖에 있다.
<!-- 촬영: nb-03c 정답 적용 뒤 「채점」 대화 상자. shots/ch03.json 03-09 -->

#### 결과가 다를 때

- `HQ-R1`의 이웃이 하나이다: 빠진 분배 스위치에서 `show ip protocols`의 `Passive Interface(s)`에 Gi0/1이 있는지 본다. `passive-interface default` 뒤에 `no passive-interface GigabitEthernet0/1`이 빠졌다.
- `HQ-D2`의 이웃 표에 `HQ-D1`이 `Vlan10` 같은 SVI로 보인다: `passive-interface default`가 빠졌다. 채점의 `SVI에 OSPF 이웃 없음`이 틀린다.
- `HQ-D1`에 `O*E2`가 없다: C3-75로 외부 LSA가 있는지 본다. 있으면 정적 기본 경로가 남아 있고(C3-76), 없으면 `HQ-R1`의 `default-information originate`나 `HQ-R1`의 `S*` 경로를 확인한다.
- PC → 203.0.113.2가 실패한다: `HQ-R1`의 `show ip route 10.20.10.0`이 OSPF 경로인지, 분배 스위치의 기본 경로가 `O*E2`인지 차례로 본다.

#### 원상복구

이 실습의 끝 상태를 4장으로 넘긴다. 4장 실습 4-2(nb-04b-dhcp-relay)는 이 랩의 정답 상태에서 시작한다. 따로 다시 할 때는 랩을 다시 불러오고 `C3-66-HQ-R1.txt`, `C3-67-HQ-D1.txt`, `C3-68-HQ-D2.txt`를 붙여 넣는다.

## 3.8 실제 장비와의 차이

- DR·BDR 선출이 선점식이다. NetSim은 설정이 바뀔 때마다 우선순위와 라우터 ID로 다시 뽑는다. 우선순위를 바꾼 직후(C3-28), hello 불일치를 고친 직후(C3-24), 라우터 ID를 바꾼 직후(C3-50) 역할이 즉시 바뀐다. 실제 장비는 이미 뽑힌 DR·BDR을 바꾸지 않고, 결과가 장비가 켜진 순서에 달려 있다. 계획한 역할을 만들려면 현재 DR·BDR에서 `clear ip ospf process`를 한다.
- 이웃 상태는 `FULL`과 `2WAY`만 나온다. Init·ExStart·Exchange·Loading은 보이지 않는다. `Dead Time` 칸은 고정값이다. hello·LSA 교환과 수렴 시간이 없고, 시뮬레이션 모드에도 OSPF 패킷이 기록되지 않는다.
- `debug ip ospf hello`는 명령을 친 순간 불일치 줄을 한 번 찍는다. 실제 장비는 hello를 받을 때마다(기본 10초) 찍는다.
- hello 불일치로 이웃이 끊길 때 로그의 이유가 `Interface down or detached`이다. 실제 장비는 dead 간격이 지나 `Dead timer expired`로 끊긴다.
- `show ip ospf database`의 `Age`(42), `Seq#`, `Checksum`은 고정값이다. 라우터 LSA의 `Link count`는 OSPF 인터페이스 수로 나온다. 실제 장비는 링크 항목 수를 센다(점대점 링크는 항목 2개, 이웃 없는 broadcast 구간은 stub 항목 1개). C3-06의 R1은 실제 장비에서 5이다.
- 링크 양 끝의 네트워크 유형이 달라도(point-to-point와 broadcast) 이웃이 `FULL`이 되고 경로도 정상으로 나온다. 실제 장비에서는 경로가 빠질 수 있으므로 양쪽을 같이 바꾼다(3.6).
- 링크 장애 때 경로가 즉시 넘어간다(C3-61). 실제 장비는 인터페이스가 내려가면 곧바로, 중간 장비 때문에 끊김을 감지하지 못하면 dead 간격 뒤에 넘어간다.

## 3.9 정리

- 링크 상태 라우터는 자기 링크의 목록과 비용(LSA)을 영역 전체에 퍼뜨려 모두 같은 LSDB를 갖고, 각자 SPF로 최단 경로를 계산한다(도식 3-2, 표 3-1). nb-02b에서 R1과 R3의 `show ip ospf database`가 같았고, OSPF는 RIP이 고른 직렬 회선(비용 64) 대신 기가비트 경로 두 개(비용 3)를 골랐다.
- 라우터 ID는 `router-id` → 루프백 최대 주소 → 물리 인터페이스 최대 주소 순서로 정해지고(도식 3-3), 이웃이 있을 때 바꾸면 `clear ip ospf process`가 필요했다. `network`는 와일드카드 마스크로 OSPF를 켤 인터페이스를 고른다(표 3-2). 서브넷 마스크를 넣으면 LAN이 빠지고 `network 0.0.0.0 255.255.255.0`으로 저장되었다.
- 이웃은 hello의 영역·마스크·hello/dead 간격·인증이 맞아야 맺어진다(표 3-3). SOUTH의 hello 간격 5초는 `debug ip ospf hello`의 `Mismatched hello parameters`와 `Dead R 20 C 40, Hello R 5 C 10`, `show ip ospf interface`의 Timer 줄로 찾았다. passive 인터페이스는 `No Hellos (Passive interface)`로 표시된다.
- broadcast 구간은 우선순위·라우터 ID로 DR·BDR을 뽑는다. NORTH 200, SOUTH 100, EDGE 0으로 `FULL/DR`·`FULL/BDR`·`FULL/DROTHER`를 만들었고, DROTHER끼리는 `2WAY/DROTHER`였다. 실제 장비는 선점하지 않는다.
- 비용은 참조 대역폭 ÷ 대역폭이다(표 3-5). 참조 대역폭 10000을 한 라우터에만 넣으면 `[110/11]`, 셋 모두 넣으면 `[110/20]`이었다. `ip ospf cost`는 나가는 방향에만 적용되어 양쪽에 넣어야 했다. 비용이 같으면 경로 두 개가 함께 올랐다.
- 점대점 유형은 DR을 뽑지 않고 `FULL/  -`, `POINT_TO_POINT`로 보인다(표 3-6).
- 누리마켓 본사는 `passive-interface default`와 상향 링크 `no passive-interface`로 이웃을 링크 둘로 제한했다. 정적 기본 경로(관리 거리 1)가 남아 있으면 LSDB에 외부 LSA가 있어도 `O*E2`가 표에 오르지 않았다. 남길 기록: NORTH의 비용 변경 전·후 표, debug 세 줄, `HQ-D1`의 정적 경로 삭제 전·후 표.

## 3.10 확인 문제

1. 링크 상태 방식의 다섯 단계를 순서대로 쓰고, 이웃 맺기·LSDB·라우팅 표 단계의 결과를 보는 명령을 하나씩 짝지으라.
2. `10.20.20.0/24`의 인터페이스와 `10.255.0.4/30`의 인터페이스를 영역 0에 넣는 `network` 명령을 쓰라. `network 10.20.20.0 255.255.255.0 area 0`을 넣으면 어떻게 되는가?
3. 어떤 라우터의 `show ip ospf neighbor`가 다음과 같다. 이 라우터 자신의 역할을 쓰고 이유를 설명하라.
   `10.0.20.5  1  FULL/DR` / `10.0.20.6  1  FULL/BDR` / `10.0.20.7  1  2WAY/DROTHER` (모두 같은 GigabitEthernet0/0)
4. 참조 대역폭 10000 Mbit/s에서 기가비트 이더넷 두 구간과 고속 이더넷 한 구간을 나가는 경로의 비용을 계산하라. 같은 경로의 기본 참조 대역폭(100)에서의 비용도 쓰라.
5. `debug ip ospf hello`에 `Dead R 40 C 120, Hello R 10 C 30 Mask R 255.255.255.252 C 255.255.255.252`가 찍혔다. 이 라우터에서 고칠 설정을 명령으로 쓰라.
6. 정적 기본 경로가 있는 분배 스위치에서 OSPF 기본 경로가 표에 없다. `show ip ospf database external`에 `0.0.0.0` 항목이 있을 때 원인과 조치를 쓰라.

### 답

1. 이웃 맺기(hello) → 링크 상태 교환(LSA 플러딩) → LSDB → SPF 계산 → 라우팅 표. 이웃 맺기 `show ip ospf neighbor`, LSDB `show ip ospf database`, 라우팅 표 `show ip route ospf`.
2. `network 10.20.20.0 0.0.0.255 area 0`, `network 10.255.0.4 0.0.0.3 area 0`. 서브넷 마스크를 넣으면 넷째 옥텟이 0인 주소만 맞으므로 `10.20.20.1` 같은 인터페이스가 들어가지 않는다. 설정은 `network 0.0.0.0 255.255.255.0 area 0`으로 저장된다(C3-11·C3-12).
3. DROTHER이다. DR·BDR이 따로 있고, `10.0.20.7`과 `2WAY`에서 멈췄으므로 그 라우터와 이 라우터가 둘 다 DROTHER이다. DROTHER끼리는 인접하지 않는다(C3-31).
4. 10 + 10 + 100 = 120. 기본 참조에서는 1 + 1 + 1 = 3으로 기가비트와 고속 이더넷을 구별하지 못한다(표 3-5).
5. 이 라우터(`C`)의 hello가 30, dead가 120이고 이웃(`R`)은 10, 40이다. 해당 인터페이스에서 `no ip ospf hello-interval`을 넣는다(dead를 따로 넣었다면 `no ip ospf dead-interval`도). 설정된 값을 지워 기본값으로 되돌린다.
6. OSPF는 기본 경로를 받았지만 같은 `0.0.0.0/0`에 관리 거리 1인 정적 경로가 있어 관리 거리 110인 `O*E2`가 표에 오르지 못한다. 정적 기본 경로를 `no ip route 0.0.0.0 0.0.0.0 <다음 홉>`으로 지운다(C3-74~C3-76).

## 참고 자료

- [1] J. Moy, RFC 2328, "OSPF Version 2"(hello 패킷 형식과 이웃 조건, 이웃 상태, DR 선출, SPF). https://www.rfc-editor.org/rfc/rfc2328
- [2] Cisco, "OSPF Design Guide"(비용과 참조 대역폭, DR·BDR, 네트워크 유형). https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/7039-1.html
- [3] Cisco, "OSPF Neighbor States". https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html

이 장의 끝 상태(nb-03c 정답, 누리마켓 본사 OSPF 영역 0)가 4장 실습 4-2의 출발점이다.

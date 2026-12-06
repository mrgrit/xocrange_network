# 2장. 거리 벡터 라우팅과 RIPv2

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim c0c57d5). 화면 촬영 반영.

누리마켓이 소형 영업소 두 곳(A, B)을 인수했다. 영업소 라우터 R-A·R-B는 예전 회사가 쓰던 클래스 B 대역 172.16.0.0을 나눠 쓴다. 두 라우터는 본사 라우터 R-CORE와 직렬 회선으로 이어져 있다. R-CORE 위에는 인터넷으로 나가는 R-EDGE가 있다. 1장의 방식으로 이 망을 이으려면 라우터마다 다른 라우터 뒤의 대역을 정적 경로로 한 줄씩 넣어야 한다. 영업소가 하나 늘면 네 대를 모두 다시 고친다. 본사는 네 대를 라우팅 프로토콜 RIPv2로 묶기로 했다. 라우터들은 이웃에게 들은 거리만으로 망 전체의 경로를 어떻게 배우며 그 방식의 약점은 무엇인가?

## 학습 목표

1. 거리 벡터 방식이 경로를 배우는 순서(이웃에게 표를 알림 → 홉 수에 1을 더함 → 더 짧으면 바꿈)를 회차별 도식과 표로 설명한다.
2. RIPv2를 클래스 단위 `network` 명령으로 켜고 `show ip protocols`, `show ip route rip`으로 버전·광고 대상·갱신 상대·경로를 확인한다.
3. 불연속 네트워크에서 자동 요약이 일으키는 문제를 라우팅 표와 ping 결과로 보이고 `no auto-summary`로 해결한다.
4. passive-interface와 `default-information originate`의 효과를 `show ip protocols`의 Passive 목록과 `R*` 경로로 확인한다.
5. 홉 수 메트릭이 링크 속도를 보지 않아 느린 직렬 회선을 고르는 사례를 `tracert`와 BW 값으로 찾은 뒤 관리 거리로 경로를 바꾼다.

![도식 2-1](images/ch02/diagram-02-01.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-01.mmd -->

**도식 2-1.** 2장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터 창의 콘솔, PC·서버 창의 「명령 프롬프트」 탭 |
| 선행 조건 | NB 1장. 1.2의 `show ip route` 칸 읽기, 1.3의 정적 경로와 `show ip route <주소>`, 1.4의 최장 일치, 1.5의 관리 거리, 1.6의 기본 경로 |
| 실습 랩 | `NB 2-1 — RIPv2와 불연속 네트워크`(nb-02a-ripv2), `NB 2-2 — 홉 수만 보는 경로 선택`(nb-02b-rip-hopcount) |
| 완료 기준 | R-CORE의 `show ip route rip`에 `172.16.1.0/24`, `172.16.2.0/25`, `172.16.3.0/24`가 따로 보이고 R-A에 `R* 0.0.0.0/0`이 있다. PC-A1 → PC-B, PC-B → 198.51.100.1 ping이 성공한다. R1에서 `10.80.10.0/24`가 `Known via "static"`이다. 두 랩 채점 100%(22/22, 15/15점) |
| 남길 기록 | 표 2-2(회차별로 배운 경로), 자동 요약이 켜진 상태의 R-CORE `172.16.0.0/16` 줄과 SRV ping 결과, 실습 2-4의 직렬 회선 BW·기가비트 회선 BW와 정적 경로 전후의 `tracert` |
| 원상복구 | 랩 다시 불러오기. 3장은 새 랩으로 시작한다 |

## 2.1 정적 경로로 버티기 어려운 순간

1장에서는 라우팅 표를 관리자가 직접 채웠다. 라우터는 자기 인터페이스에 붙은 대역(`C` 경로)만 스스로 안다. 그 밖의 대역은 정적 경로가 있어야 갈 수 있다(1장 1.3). 라우터 수와 대역 수가 늘면 넣어야 할 줄이 함께 늘어난다.

nb-02a의 사내 대역은 일곱 개이다. 서버 LAN 10.20.100.0/24, 라우터 사이 링크 10.255.0.0/30·10.255.0.4/30·10.255.0.8/30, 영업소 LAN 172.16.1.0/24·172.16.2.0/25·172.16.3.0/24이다. 라우터마다 직접 붙지 않은 대역을 모두 정적 경로로 넣으면 R-EDGE 6줄, R-CORE 3줄, R-A 4줄, R-B 5줄로 18줄이다. 영업소 C를 하나 더 열어 R-CORE에 링크(10.255.0.12/30)와 LAN(172.16.4.0/24)이 붙으면 대역이 아홉 개가 된다. R-EDGE 8줄, R-CORE 4줄, R-A 6줄, R-B 7줄, 새 R-C 7줄로 모두 32줄이다. 14줄이 늘고 기존 라우터 네 대를 모두 고쳐야 한다. 끝 라우터(R-A, R-B, R-C)에 기본 경로를 쓰면 줄 수는 줄지만 R-CORE와 R-EDGE는 대역마다 한 줄씩 있어야 한다.

정적 경로의 더 큰 약점은 회선이 끊겼을 때이다. 정적 경로는 다음 홉이 사라져도 다른 길을 찾지 않는다. 1장 1.5의 플로팅 경로는 관리자가 미리 정한 예비 경로 하나로 넘어갈 뿐이다. 그 예비 경로마저 끊기면 통신이 멈춘다.

동적 라우팅은 라우터끼리 경로 정보를 주고받아 라우팅 표를 스스로 채우는 방식이다. 경로 정보를 주고받는 규칙을 라우팅 프로토콜이라 한다. 망이 바뀌면(회선 추가, 회선 장애) 라우터들이 정보를 다시 주고받아 표를 고친다. 모든 라우터의 표가 바뀐 망에 맞게 다시 안정된 상태를 수렴(convergence)이라 한다. 수렴까지 걸리는 시간이 수렴 시간이다.

**표 2-1.** 정적 경로와 동적 라우팅.

| 구분 | 정적 경로 | 동적 라우팅 |
|---|---|---|
| 경로를 넣는 주체 | 관리자 | 라우팅 프로토콜 |
| 대역이 늘 때 | 모든 라우터에 줄을 더 넣는다 | 새 대역이 붙은 라우터에서만 프로토콜에 넣는다 |
| 회선 장애 때 | 미리 넣은 플로팅 경로 하나로만 넘어간다 | 남은 길을 다시 계산한다 |
| 라우터가 쓰는 자원 | 없다 | 갱신 메시지 송수신, 계산 |
| 관리 거리(1장 1.5) | 1 | 프로토콜마다 다르다(RIP 120, OSPF 110) |
| 맞는 곳 | 길이 하나뿐인 끝 라우터, ISP 쪽 기본 경로 | 라우터가 여럿이고 길이 둘 이상인 사내망 |

라우팅 프로토콜은 라우터끼리 주고받는 정보의 종류로 나눈다. 거리 벡터(distance vector) 프로토콜은 목적지마다 「거리와 방향(다음 홉)」을 적은 표를 이웃에게만 알린다. 받은 라우터는 망 전체의 모양을 모른 채 이웃이 알려 준 거리만 보고 경로를 고른다. 링크 상태(link state) 프로토콜은 각 라우터가 자기 링크의 상태와 비용을 영역 안 모든 라우터에 퍼뜨린다. 모든 라우터가 같은 망 지도를 갖고 각자 최단 경로를 계산한다. RIP(Routing Information Protocol)은 거리 벡터, OSPF는 링크 상태 프로토콜이다(3장). 인터넷의 AS 사이에서 쓰는 BGP는 거쳐 온 AS 목록을 싣는 경로 벡터 프로토콜이다(NC 5장).

![도식 2-2](images/ch02/diagram-02-02.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-02.mmd -->

**도식 2-2.** 라우팅 표를 채우는 방법과 동적 라우팅 프로토콜의 분류.

### 시뮬레이터에서 직접 확인

랩 `NB 2-1 — RIPv2와 불연속 네트워크`를 연다. 인터페이스 주소만 들어 있고 경로는 하나도 없다. 이 상태가 실습 2-1(2.3)의 시작 상태이므로 여기서는 보기만 한다.

**C2-01.** R-CORE 콘솔
```ios
R-CORE> enable
R-CORE# show ip route
```
- 목적: 아무 경로도 넣지 않은 라우터의 표를 본다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 8 subnets, 3 masks
C       10.20.100.0/24 is directly connected, GigabitEthernet0/0
L       10.20.100.1/32 is directly connected, GigabitEthernet0/0
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.2/32 is directly connected, GigabitEthernet0/1
C       10.255.0.4/30 is directly connected, Serial0/1/0
L       10.255.0.5/32 is directly connected, Serial0/1/0
C       10.255.0.8/30 is directly connected, Serial0/1/1
L       10.255.0.9/32 is directly connected, Serial0/1/1
```

`C`·`L` 줄만 있다(1장 1.2). R-CORE는 직접 붙은 네 대역만 알고 영업소 LAN 172.16.x.x는 모른다.

**C2-02.** PC-A1 명령 프롬프트
```cmd
C:\> ping 172.16.3.10
```
- 목적: A 영업소 PC에서 B 영업소 PC로 가는 길이 없는 것을 본다.

```
Reply from 172.16.1.1: Destination host unreachable.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

응답을 보낸 172.16.1.1은 PC-A1의 게이트웨이 R-A이다. R-A의 표에 172.16.3.0으로 가는 경로가 없어 패킷을 버리고 「목적지에 갈 수 없다」는 ICMP 메시지를 돌려보냈다.

## 2.2 거리 벡터가 경로를 배우는 순서

거리 벡터 라우터는 정해진 때마다 자기 라우팅 표의 목적지와 거리를 이웃에게 보낸다. 이 메시지를 갱신(update)이라 한다. RIP이 쓰는 거리는 홉 수(hop count)이다. 목적지까지 지나야 하는 라우터의 수를 센다. 직접 붙은 대역은 0이다. 이웃이 거리 1로 알린 대역은 자기에게 2이다.

갱신을 받은 라우터는 목적지마다 다음 규칙을 적용한다.

1. 이웃이 알린 거리에 1(이웃까지의 홉)을 더한다.
2. 표에 없는 목적지이면 그 이웃을 다음 홉으로 넣는다.
3. 표에 있는 목적지이고 새 거리가 더 짧으면 바꾼다. 거리가 같으면 그 이웃도 다음 홉으로 함께 둔다(RIP은 4개까지).
4. 지금 다음 홉인 이웃이 거리를 바꿔 알리면 길어졌더라도 새 값을 받아들인다.

목적지 d까지의 거리를 D(d)라 하면 라우터는 이웃 n마다 「n까지의 비용 + n이 알린 D(d)」를 계산해 가장 작은 값을 고른다. 이 계산을 벨만-포드(Bellman-Ford) 계산이라 한다. RIP에서는 이웃까지의 비용이 늘 1이다[1][2].

라우터 네 대가 일렬로 이어진 망에서 R1의 LAN1이 퍼져 나가는 순서를 본다. 모든 라우터가 같은 때에 갱신을 보낸다고 가정한다. 한 번 주고받는 것을 한 회차로 센다.

![도식 2-3](images/ch02/diagram-02-03.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-03.mmd -->

**도식 2-3.** 일렬로 이어진 라우터 네 대에서 LAN1이 퍼지는 순서. 회차마다 한 홉씩 멀리 퍼지고 거리가 1씩 는다.

1회차에 R2는 R1이 알린 「LAN1 0」에 1을 더해 거리 1로 넣는다. R3은 1회차에 R2에게서 LAN1을 듣지 못한다. R2가 1회차 갱신을 보낼 때는 아직 LAN1을 몰랐기 때문이다. 2회차에 R3이, 3회차에 R4가 LAN1을 배운다. 망 전체의 대역을 같은 방법으로 따라가면 다음 표가 된다. 링크 대역은 R1–R2를 N12, R2–R3을 N23, R3–R4를 N34라 적고 R4의 LAN을 LAN4라 적었다.

**표 2-2.** 회차별로 새로 배운 경로(목적지 거리).

| 회차 | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| 0(연결만) | LAN1 0, N12 0 | N12 0, N23 0 | N23 0, N34 0 | N34 0, LAN4 0 |
| 1 | N23 1 | LAN1 1, N34 1 | N12 1, LAN4 1 | N23 1 |
| 2 | N34 2 | LAN4 2 | LAN1 2 | N12 2 |
| 3 | LAN4 3 | 없음 | 없음 | LAN1 3 |

3회차가 끝나면 모든 라우터가 다섯 대역을 모두 안다. 4회차에는 새로 배우는 것이 없다. 이 상태가 수렴이다. 일렬 망에서는 양 끝 라우터 사이의 홉 수만큼 회차가 필요하다. 실제 장비의 RIP은 30초마다 갱신을 보내므로 회차 하나가 길게는 30초이다. 라우터들의 갱신 때가 서로 어긋나 실제 수렴 시간은 이 계산과 다르다.

RIP은 갱신 주기 외에 경로를 지우는 시간도 정해 둔다. Cisco IOS의 기본값은 다음과 같다[3].

**표 2-3.** RIP 타이머(Cisco IOS 기본값).

| 타이머 | 기본값 | 동작 |
|---|---|---|
| 갱신(update) | 30초 | 자기 표 전체를 이웃에게 보내는 주기 |
| 무효(invalid) | 180초 | 이 시간 동안 갱신이 오지 않은 경로를 무효로 표시한다 |
| 홀드다운(hold down) | 180초 | 무효가 된 경로에 대해 더 나쁜 거리의 정보를 받아들이지 않고 기다린다(2.6) |
| 삭제(flush) | 240초 | 마지막 갱신 뒤 이 시간이 지나면 경로를 표에서 지운다 |

`show ip protocols`의 `Sending updates every 30 seconds`, `Invalid after 180 seconds, hold down 180, flushed after 240` 줄이 이 값이다(2.3).

xOC NetSim은 회차를 진행하지 않는다. 설정을 바꾸는 즉시 망 전체를 한 번에 계산해 수렴한 결과 표만 보인다. 시뮬레이션 모드에도 RIP 갱신은 기록되지 않는다. 그래서 회차별 변화는 도식 2-3과 표 2-2로 본다. 시뮬레이터에서는 마지막 회차의 거리가 `show ip route rip`의 `[120/n]`에 맞게 나오는지 확인한다. 실습 2-2의 C2-22에서 R-EDGE가 두 라우터 건너의 영업소 LAN을 `[120/2]`로 배운다. 표 2-2에서 R3이 LAN1을 2회차에 거리 2로 배운 것과 같은 위치 관계이다.

## 2.3 RIPv2 켜기

RIP은 전역 설정 모드의 `router rip`으로 켠다. 프롬프트는 `(config-router)#`로 바뀐다. 이 모드에서 버전과 광고 대상을 정한다.

- `version 2`: RIPv2만 보내고 받는다. 이 줄이 없으면 IOS는 RIPv1으로 보내고 v1·v2를 모두 받는다[3].
- `network <주소>`: 그 주소에 속한 인터페이스에서 RIP을 켠다. 켜진 인터페이스는 갱신을 보내고 받는다. 그 인터페이스의 대역이 갱신에 실린다. 주소는 클래스 단위(A 클래스 /8, B 클래스 /16, C 클래스 /24)로 쓴다. `network 172.16.1.0`처럼 서브넷을 써도 IOS는 클래스 단위인 `network 172.16.0.0`으로 바꿔 저장한다.

RIPv1(RFC 1058)과 RIPv2(RFC 2453)는 갱신에 마스크를 싣는지가 가장 크게 다르다.

**표 2-4.** RIPv1과 RIPv2[1][2].

| 구분 | RIPv1 | RIPv2 |
|---|---|---|
| 갱신에 서브넷 마스크 | 싣지 않는다(클래스 단위, classful) | 싣는다(클래스 없는, classless) |
| VLSM·불연속 네트워크 | 쓸 수 없다 | 쓸 수 있다(자동 요약을 끄면, 2.4) |
| 갱신을 보내는 주소 | 브로드캐스트 255.255.255.255 | 멀티캐스트 224.0.0.9 |
| 인증 | 없다 | 있다 |
| 공통 | UDP 520, 홉 수 메트릭, 최대 15홉(16은 도달 불가), 갱신 30초 | 같다 |
| IOS에서 `router rip`만 넣었을 때 | v1으로 보낸다 | v1·v2를 모두 받는다 |

RIPv1 라우터는 마스크 없이 받은 대역의 길이를 받은 인터페이스의 마스크나 클래스 경계로 짐작한다. 서브넷마다 길이가 다른 망(VLSM, NA 3장)을 RIPv1으로 나르면 172.16.2.0/25 같은 대역의 길이가 틀어진다. 실습은 모두 RIPv2로 한다.

### 실습 2-1. RIPv2 켜기 (약 15분)

- 목표: nb-02a의 라우터 네 대에 RIPv2를 켜고 `show ip protocols`로 광고 대상과 갱신 상대를, `show ip route rip`으로 배운 경로를 확인한다.
- 랩: `NB 2-1 — RIPv2와 불연속 네트워크`(2.1에서 연 상태에서 이어서)
- 예제: `examples/ch02/`

![도식 2-4](images/ch02/diagram-02-04.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-04.mmd -->

**도식 2-4.** nb-02a 구성도. 영업소 LAN(172.16.x.x) 둘 사이를 사내 링크 대역(10.255.0.x)이 가른다.

**표 2-5.** nb-02a의 주소(과제 창 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R-EDGE | Gi0/0 | 203.0.113.2/30 | INET 쪽. RIP에 넣지 않는다 |
| R-EDGE | Gi0/1 | 10.255.0.1/30 | R-CORE 쪽 |
| R-CORE | Gi0/1 | 10.255.0.2/30 | R-EDGE 쪽 |
| R-CORE | Gi0/0 | 10.20.100.1/24 | 서버 LAN(SRV 10.20.100.10) |
| R-CORE | Se0/1/0 | 10.255.0.5/30 | R-A 쪽 |
| R-CORE | Se0/1/1 | 10.255.0.9/30 | R-B 쪽 |
| R-A | Se0/1/0 | 10.255.0.6/30 | |
| R-A | Gi0/0 | 172.16.1.1/24 | PC-A1 172.16.1.10 |
| R-A | Gi0/1 | 172.16.2.1/25 | PC-A2 172.16.2.10 |
| R-B | Se0/1/0 | 10.255.0.10/30 | |
| R-B | Gi0/0 | 172.16.3.1/24 | PC-B 172.16.3.10 |
| INET | Lo0 | 198.51.100.1/32 | 인터넷 시험 주소. INET은 고치지 않는다 |

1. R-A에서 RIP을 켠다. R-A에는 10.0.0.0(Se0/1/0)과 172.16.0.0(Gi0/0, Gi0/1) 두 클래스 단위 네트워크가 붙어 있다.

**C2-03.** R-A 콘솔
```ios
R-A> enable
R-A# configure terminal
R-A(config)# router rip
R-A(config-router)# version 2
R-A(config-router)# network 10.0.0.0
R-A(config-router)# network 172.16.0.0
R-A(config-router)# end
```
- 목적: RIP 프로세스를 만들고 버전 2로 두 네트워크의 인터페이스에서 RIP을 켠다. `router rip`을 치면 프롬프트가 `R-A(config-router)#`로 바뀐다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C2-04.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# show ip protocols
```
- 목적: RIP이 어느 인터페이스에서 켜졌고 무엇을 광고하는지 본다.

```
Routing Protocol is "rip"
Sending updates every 30 seconds, next due in 12 seconds
Invalid after 180 seconds, hold down 180, flushed after 240
Default version control: send version 2, receive version 2
  Interface             Send  Recv  Triggered RIP  Key-chain
  GigabitEthernet0/0    2     2
  GigabitEthernet0/1    2     2
  Serial0/1/0           2     2
Automatic network summarization is in effect
Maximum path: 4
Routing for Networks:
	10.0.0.0
	172.16.0.0
Routing Information Sources:
	Gateway         Distance      Last Update
Distance: (default is 120)
```

`show ip protocols`는 켜진 라우팅 프로토콜마다 설정과 상태를 보인다. RIP 부분의 줄은 표 2-6으로 읽는다. 지금 R-A는 세 인터페이스에서 버전 2로 보내고 받는다. `Routing Information Sources` 아래가 비어 있다. 아직 RIP을 켠 이웃이 없어 갱신을 받은 곳이 없다.

**표 2-6.** `show ip protocols`의 RIP 부분.

| 줄 | 뜻과 다음 판단 |
|---|---|
| `Sending updates every 30 seconds, next due in 12 seconds` | 갱신 주기와 다음 갱신까지 남은 시간. 시뮬레이터에서 「12 seconds」는 고정 값이다 |
| `Invalid after 180 seconds, hold down 180, flushed after 240` | 표 2-3의 타이머 |
| `Default version control: send version 2, receive version 2` | 보내는 버전과 받는 버전. 이웃과 버전이 맞는지 여기서 본다 |
| `Interface` 아래 목록 | 갱신을 주고받는 인터페이스와 그 버전. passive 인터페이스는 빠진다(2.5) |
| `Automatic network summarization is in effect` | 자동 요약이 켜짐. `not in effect`이면 꺼짐(2.4) |
| `Maximum path: 4` | 같은 거리의 다음 홉을 몇 개까지 둘지 |
| `Routing for Networks:` | `network` 명령으로 넣은 클래스 단위 네트워크 |
| `Passive Interface(s):` | passive로 둔 인터페이스(2.5). 없으면 이 줄이 나오지 않는다 |
| `Routing Information Sources:` | 최근 갱신을 보내온 이웃의 주소(`Gateway`), 그 경로의 관리 거리, 마지막 갱신 뒤 지난 시간 |
| `Distance: (default is 120)` | RIP 경로의 관리 거리 |

2. R-CORE에서 RIP을 켠다. R-CORE의 인터페이스는 모두 10.0.0.0 안에 있으므로 `network` 한 줄이면 된다.

**C2-05.** R-CORE 콘솔
```ios
R-CORE> enable
R-CORE# configure terminal
R-CORE(config)# router rip
R-CORE(config-router)# version 2
R-CORE(config-router)# network 10.0.0.0
R-CORE(config-router)# end
R-CORE# show ip route rip
```
- 목적: R-CORE에서 RIP을 켜고 R-A에게서 배운 경로를 본다. `show ip route rip`은 표에서 RIP으로 배운 줄만 보인다.

```
R       172.16.0.0/16 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
```

RIP 경로 한 줄은 다음 순서로 읽는다. `R`은 RIP으로 배운 경로이다. `172.16.0.0/16`은 목적지, `[120/1]`의 앞 숫자는 관리 거리(1장 1.5), 뒤 숫자는 메트릭이다. RIP의 메트릭은 홉 수이므로 1은 라우터 하나(R-A)를 지나면 닿는다는 뜻이다. `via 10.255.0.6`은 다음 홉(R-A의 Se0/1/0 주소), `00:00:12`는 이 경로의 마지막 갱신 뒤 지난 시간, `Serial0/1/0`은 나가는 인터페이스이다.

R-A는 172.16.1.0/24와 172.16.2.0/25를 갖고 있는데 R-CORE에는 172.16.0.0/16 한 줄만 들어왔다. R-A가 두 서브넷을 클래스 단위 네트워크 하나로 묶어 보냈다. 이 동작(자동 요약)은 2.4에서 다룬다.

3. R-B에서 RIP을 켠다.

**C2-06.** R-B 콘솔
```ios
R-B> enable
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# version 2
R-B(config-router)# network 10.0.0.0
R-B(config-router)# network 172.16.0.0
R-B(config-router)# end
R-B# show ip route rip
```
- 목적: R-B가 R-CORE에게서 배운 경로를 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.20.100.0/24 [120/1] via 10.255.0.9, 00:00:12, Serial0/1/0
R       10.255.0.0/30 [120/1] via 10.255.0.9, 00:00:12, Serial0/1/0
R       10.255.0.4/30 [120/1] via 10.255.0.9, 00:00:12, Serial0/1/0
```

R-CORE에 직접 붙은 세 대역이 홉 1로 들어왔다. 10.0.0.0 안의 서브넷은 마스크(/24, /30)까지 따로 들어왔다. R-B와 R-CORE 사이 링크도 10.0.0.0 안에 있어 같은 주 네트워크 안에서는 요약하지 않는다(2.4). R-A의 172.16.x.x는 R-B 표에 없다. 이 문제도 2.4에서 다룬다.

4. R-EDGE에서 RIP을 켠다. INET 쪽 Gi0/0(203.0.113.0)은 회사 밖 대역이므로 `network`에 넣지 않는다.

**C2-07.** R-EDGE 콘솔
```ios
R-EDGE> enable
R-EDGE# configure terminal
R-EDGE(config)# router rip
R-EDGE(config-router)# version 2
R-EDGE(config-router)# network 10.0.0.0
R-EDGE(config-router)# end
R-EDGE# show ip route rip
```
- 목적: R-EDGE가 R-CORE를 거쳐 배운 경로를 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.20.100.0/24 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       10.255.0.8/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       172.16.0.0/16 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
```

R-CORE에 붙은 대역은 홉 1, R-A 뒤의 172.16.0.0/16은 홉 2이다. R-CORE는 R-A에게 홉 1로 들은 172.16.0.0/16을 자기 거리 1로 알렸고 R-EDGE가 1을 더했다. 2.2의 규칙이다.

5. 네 대가 서로를 갱신 상대로 보는지 R-CORE에서 확인한다.

**C2-08.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip protocols
```
- 목적: R-CORE가 갱신을 받는 이웃 셋을 확인한다.

```
Default version control: send version 2, receive version 2
  Interface             Send  Recv  Triggered RIP  Key-chain
  GigabitEthernet0/0    2     2
  GigabitEthernet0/1    2     2
  Serial0/1/0           2     2
  Serial0/1/1           2     2
Automatic network summarization is in effect
Maximum path: 4
Routing for Networks:
	10.0.0.0
Routing Information Sources:
	Gateway         Distance      Last Update
	10.255.0.1      120           00:00:12
	10.255.0.6      120           00:00:12
	10.255.0.10     120           00:00:12
Distance: (default is 120)
```

![화면 2-1](images/ch02/screen-02-01.png)

**화면 2-1.** 네 대에 RIPv2를 켠 뒤 R-CORE의 `show ip protocols`. `Routing Information Sources`에 R-EDGE(10.255.0.1), R-A(10.255.0.6), R-B(10.255.0.10)가 있다.
<!-- 촬영: nb-02a, apply로 네 라우터에 router rip·version 2·network만 넣은 상태(C2-07 직후와 같은 출력), R-CORE show ip protocols. shots/ch02.json 02-01 -->

`Routing Information Sources`의 세 주소가 R-CORE의 이웃이다. 각 이웃의 `network` 명령이 R-CORE와 이어진 인터페이스를 덮어야 하고 버전도 맞아야 이 목록에 오른다. RIP 경로가 기대와 다를 때 먼저 이 목록에서 이웃이 빠졌는지 본다.

6. 실제 장비에서 갱신을 눈으로 보는 명령을 쳐 본다.

**C2-09.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# debug ip rip
R-A# undebug all
```
- 목적: RIP 갱신 기록을 켜고 끈다.

```
RIP debugging is on
All possible debugging has been turned off
```

`debug ip rip`은 실제 장비에서 갱신을 보내고 받을 때마다 콘솔에 기록을 찍는다. 보낸 인터페이스와 주소(v2면 224.0.0.9), 실은 대역과 메트릭이 한 줄씩 나온다. 시뮬레이터는 갱신을 주고받지 않으므로 `RIP debugging is on` 한 줄만 낸다. `undebug all`은 켜 둔 debug를 모두 끈다. 실제 장비에서 debug는 CPU를 쓰므로 확인이 끝나면 곧 끈다.

7. 버전이 다른 이웃을 만들어 본다. R-B를 RIPv1으로 바꾼다.

**C2-10.** R-B 콘솔, 특권 EXEC 모드
```ios
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# version 1
R-B(config-router)# end
R-B# show ip protocols
```
- 목적: R-B의 보내는 버전·받는 버전이 1로 바뀌는 것을 본다.

```
Default version control: send version 1, receive version 1
  Interface             Send  Recv  Triggered RIP  Key-chain
  GigabitEthernet0/0    1     1
  Serial0/1/0           1     1
...
Routing Information Sources:
	Gateway         Distance      Last Update
Distance: (default is 120)
```

R-B는 v1만 받으므로 R-CORE가 보내는 v2 갱신을 버린다. 갱신 상대 목록이 비었다.

**C2-11.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: R-CORE 쪽에서도 R-B 경로가 사라졌는지 본다.

```
R       172.16.0.0/16 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
```

R-CORE는 v2만 받으므로 R-B의 v1 갱신을 버린다. 172.16.0.0/16의 다음 홉은 R-A 하나만 남았다. 버전이 어긋나면 링크와 주소가 멀쩡해도 양쪽이 서로의 경로를 배우지 못한다.

8. R-B를 버전 2로 되돌린다.

**C2-12.** R-B 콘솔, 특권 EXEC 모드
```ios
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# version 2
R-B(config-router)# end
```
- 목적: R-B를 버전 2로 되돌린다. 확인은 실습 2-2의 C2-13에서 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

#### 결과가 다를 때

- `show ip protocols`에 아무것도 나오지 않는다: `router rip`이 들어가지 않았다. `show running-config | section router rip`으로 설정을 본다.
- `Interface` 목록에 인터페이스가 빠졌다: 그 인터페이스의 주소가 `network`의 클래스 단위 네트워크에 속하지 않거나 인터페이스가 down이다. `show ip interface brief`로 주소와 상태를 본다.
- `Routing Information Sources`에 이웃이 없다: 이웃 라우터에 RIP이 없거나, 이웃의 `network`가 이 링크를 덮지 않거나, 버전이 다르다(C2-10). 양쪽의 `Default version control` 줄을 비교한다.
- R-EDGE 표에 203.0.113.0/30이 있다(R-CORE에서 확인): R-EDGE에 `network 203.0.113.0`을 넣었다. `router rip`에서 `no network 203.0.113.0`으로 뺀다.

#### 원상복구

실습 2-2로 이어서 한다. 다시 할 때는 `examples/ch02/`의 각 라우터 파일 가운데 `router rip`·`version 2`·`network` 줄까지만 붙여 넣는다.

## 2.4 자동 요약과 불연속 네트워크

IPv4 주소의 첫 옥텟으로 정해지는 클래스 A(/8), B(/16), C(/24) 단위의 네트워크를 주 네트워크(major network)라 한다. 주 네트워크 사이의 경계를 클래스 경계라 한다. 10.255.0.4/30은 주 네트워크 10.0.0.0/8에, 172.16.1.0/24는 172.16.0.0/16에 속한다.

자동 요약(auto-summary)이 켜진 RIP 라우터는 갱신을 다른 주 네트워크의 인터페이스로 보낼 때 서브넷들을 주 네트워크 하나로 묶어 보낸다. R-A는 172.16.1.0/24와 172.16.2.0/25를 10.0.0.0 대역의 Se0/1/0으로 보내므로 172.16.0.0/16 한 줄로 바꿔 보낸다. 같은 주 네트워크 안으로 보낼 때는 서브넷을 따로 보낸다(C2-06의 R-B 표).

자동 요약은 한 주 네트워크의 서브넷이 모두 한곳에 모여 있으면 표를 줄여 준다. 한 주 네트워크의 서브넷들 사이를 다른 주 네트워크가 가르는 구성을 불연속 네트워크(discontiguous network)라 한다. nb-02a의 172.16.0.0은 A 영업소와 B 영업소에 나뉘어 있고 그 사이를 10.0.0.0의 링크가 가른다. R-A와 R-B가 모두 172.16.0.0/16을 보내면 R-CORE는 같은 목적지를 두 방향에서 같은 거리로 듣는다.

![도식 2-5](images/ch02/diagram-02-05.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-05.mmd -->

**도식 2-5.** 불연속 네트워크에서 자동 요약. R-A와 R-B가 모두 172.16.0.0/16을 홉 1로 보내 R-CORE에 다음 홉이 둘인 경로 하나가 생긴다.

### 실습 2-2. 자동 요약 끄기 (약 10분)

- 목표: 자동 요약 때문에 영업소 사이 통신이 실패하는 것을 R-CORE 표와 ping으로 확인하고 네 라우터의 자동 요약을 끈다.
- 랩: nb-02a(실습 2-1에 이어서)
- 예제: `examples/ch02/`

1. 증상: R-CORE의 172.16 경로를 본다.

**C2-13.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
R-CORE# show ip route 172.16.3.10
```
- 목적: 172.16.0.0/16의 다음 홉과 B 영업소 PC 주소에 쓰이는 경로를 본다.

```
R       172.16.0.0/16 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
                      [120/1] via 10.255.0.10, 00:00:12, Serial0/1/1
Routing entry for 172.16.0.0/16
  Known via "rip", distance 120, metric 1
  Routing Descriptor Blocks:
  * 10.255.0.6, via Serial0/1/0
  * 10.255.0.10, via Serial0/1/1
```

![화면 2-2](images/ch02/screen-02-02.png)

**화면 2-2.** 자동 요약이 켜진 R-CORE. 172.16.0.0/16 한 줄에 다음 홉이 R-A(10.255.0.6)와 R-B(10.255.0.10) 둘이다.
<!-- 촬영: nb-02a, apply로 네 라우터에 router rip·version 2·network만 넣은 상태, R-CORE show ip route rip·show ip route 172.16.3.10(C2-13). shots/ch02.json 02-02 -->

C2-12에서 R-B를 버전 2로 되돌리자 두 번째 다음 홉이 돌아왔다. 172.16.3.10에 맞는 경로는 172.16.0.0/16 하나뿐이다(1장 1.4의 최장 일치). 이 경로는 홉 수가 같은 다음 홉 둘을 함께 가진 같은 비용 경로이다(1장 1.7). R-CORE는 172.16.3.10으로 가는 패킷을 R-A로 보낼 수도 있다. R-A에는 172.16.3.0이 없다.

2. 서버에서 두 영업소로 ping을 보낸다.

**C2-14.** SRV 명령 프롬프트
```cmd
C:\> ping 172.16.3.10
C:\> ping 172.16.1.10
```
- 목적: R-CORE가 같은 비용 경로 가운데 어느 쪽을 골랐는지 결과로 본다.

```
C:\>ping 172.16.3.10

Pinging 172.16.3.10 with 32 bytes of data:

Reply from 10.255.0.6: Destination host unreachable.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
C:\>ping 172.16.1.10
...
Reply from 172.16.1.10: bytes=32 time<1ms TTL=126
```

B 영업소 PC로 보낸 ping에 R-A(10.255.0.6)가 「갈 수 없다」고 답했다. R-CORE가 172.16.3.10으로 가는 흐름을 R-A 쪽 다음 홉으로 보냈다. R-A의 표에는 172.16.3.0이 없다. A 영업소 PC(172.16.1.10)는 R-A 쪽으로 가서 응답이 왔다. 시뮬레이터는 같은 비용 경로에서 흐름마다 다음 홉 하나를 고른다(1장 1.7). 어느 쪽으로 가느냐에 따라 같은 대역 안의 주소인데도 되는 곳과 안 되는 곳이 갈린다.

3. 원인을 확인한다. R-A의 자동 요약 상태를 본다.

**C2-15.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# show ip protocols | include summarization
```
- 목적: 자동 요약이 켜져 있는지 한 줄로 본다. `| include <문자열>`은 그 문자열이 있는 줄만 보인다.

```
Automatic network summarization is in effect
```

자동 요약이 켜져 있다. RIP 프로세스를 만들 때 따로 넣지 않으면 시뮬레이터는 자동 요약을 켠다.

4. 조치: R-A의 자동 요약을 끈다.

**C2-16.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# configure terminal
R-A(config)# router rip
R-A(config-router)# no auto-summary
R-A(config-router)# end
```
- 목적: R-A가 서브넷을 마스크와 함께 따로 보내게 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

**C2-17.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: R-A만 요약을 끈 상태의 R-CORE 표를 본다.

```
     172.16.0.0/16 is variably subnetted, 3 subnets, 3 masks
R       172.16.0.0/16 [120/1] via 10.255.0.10, 00:00:12, Serial0/1/1
R       172.16.1.0/24 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.2.0/25 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
```

R-A가 보낸 172.16.1.0/24와 172.16.2.0/25가 따로 들어왔다. R-B는 아직 요약을 켜 두어 172.16.0.0/16이 R-B 쪽으로만 남았다. 이 상태에서 172.16.1.10은 최장 일치로 /24를 따라 R-A로 간다. 172.16.3.10은 /16을 따라 R-B로 간다. 두 영업소 모두 바른 쪽으로 간다. 그러나 R-A에 172.16.4.0 같은 새 서브넷을 붙이면 /16을 따라 R-B로 잘못 간다. R-B도 요약을 끈다.

5. R-B의 자동 요약을 끈다.

**C2-18.** R-B 콘솔, 특권 EXEC 모드
```ios
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# no auto-summary
R-B(config-router)# end
```
- 목적: R-B도 서브넷을 따로 보내게 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

**C2-19.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: 영업소 서브넷 세 개가 따로 보이는지 본다.

```
     172.16.0.0/16 is variably subnetted, 3 subnets, 2 masks
R       172.16.1.0/24 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.2.0/25 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.3.0/24 [120/1] via 10.255.0.10, 00:00:12, Serial0/1/1
```

![화면 2-3](images/ch02/screen-02-03.png)

**화면 2-3.** R-A·R-B의 자동 요약을 끈 뒤 R-CORE의 `show ip route rip`. 172.16.0.0/16 요약 줄이 사라지고 서브넷 세 개가 각자의 다음 홉으로 들어왔다.
<!-- 촬영: nb-02a, apply로 네 라우터에 RIPv2를 넣고 R-A·R-B에만 no auto-summary를 넣은 상태(C2-19와 같은 상태), R-CORE show ip route rip. shots/ch02.json 02-03 -->

`172.16.0.0/16 is variably subnetted, 3 subnets, 2 masks`는 주 네트워크 172.16.0.0 아래 서브넷 세 개가 마스크 두 종류(/24, /25)로 있다는 머리 줄이다. 각 서브넷의 다음 홉이 그 서브넷이 붙은 영업소 라우터이다.

6. 요약은 경계에 선 모든 라우터에서 일어난다. R-EDGE의 표를 본다.

**C2-20.** R-EDGE 콘솔, 특권 EXEC 모드
```ios
R-EDGE# show ip route rip
```
- 목적: R-CORE를 한 번 더 거친 R-EDGE에 영업소 서브넷이 따로 들어왔는지 본다.

```
R       172.16.0.0/16 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
```

R-EDGE에는 아직 172.16.0.0/16 한 줄이다. R-CORE의 자동 요약이 켜져 있다. R-CORE는 172.16.x.x 서브넷을 10.0.0.0 대역의 Gi0/1로 보내면서 다시 묶었다. 자동 요약은 클래스 경계를 지나 갱신을 보내는 모든 라우터에서 꺼야 한다.

7. R-CORE와 R-EDGE의 자동 요약도 끈다.

**C2-21.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# configure terminal
R-CORE(config)# router rip
R-CORE(config-router)# no auto-summary
R-CORE(config-router)# end
```
- 목적: R-CORE가 172.16 서브넷을 R-EDGE에게 따로 알리게 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

**C2-22.** R-EDGE 콘솔, 특권 EXEC 모드
```ios
R-EDGE# configure terminal
R-EDGE(config)# router rip
R-EDGE(config-router)# no auto-summary
R-EDGE(config-router)# end
R-EDGE# show ip route rip
```
- 목적: 과제대로 네 대 모두 자동 요약을 끄고 R-EDGE 표를 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.20.100.0/24 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       10.255.0.8/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
     172.16.0.0/16 is variably subnetted, 3 subnets, 2 masks
R       172.16.1.0/24 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       172.16.2.0/25 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       172.16.3.0/24 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
```

R-EDGE에서 영업소 서브넷은 모두 홉 2이다. R-EDGE와 R-A 사이에는 R-CORE와 R-A, 라우터 둘이 있다. 도식 2-3에서 R3이 두 라우터 건너의 LAN1을 거리 2로 배운 것과 같다. R-EDGE가 받는 경로는 R-CORE의 요약 여부로 정해진다. C2-21 직후 R-EDGE의 표를 보면 `no auto-summary`를 넣기 전에도 서브넷 세 개가 이미 들어와 있다. R-EDGE의 자동 요약은 R-EDGE가 보내는 갱신에만 영향을 준다. R-EDGE의 RIP 인터페이스는 모두 10.0.0.0 안에 있어 지금은 요약할 일이 없다. 과제는 나중에 다른 대역이 붙어도 요약이 끼어들지 않도록 네 대 모두 끄라고 한다.

8. 영업소 사이 통신을 확인한다.

**C2-23.** PC-A1 명령 프롬프트
```cmd
C:\> ping 172.16.3.10
```
- 목적: C2-02에서 실패한 영업소 사이 ping이 되는지 본다.

```
Request timed out.
Reply from 172.16.3.10: bytes=32 time<1ms TTL=125
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 경로 위 라우터가 다음 장비의 MAC 주소를 ARP로 찾는 동안 버려졌다(NA 2장). 다시 치면 4개가 모두 돌아온다. `TTL=125`는 128에서 라우터 셋(R-A, R-CORE, R-B)을 지나 3이 줄었다는 표시이다.

> **실제 장비에서는** RIP의 자동 요약 기본값이 IOS 버전에 따라 다르다. Cisco RIP 설정 안내서는 RIPv2가 기본으로 자동 요약을 한다고 적는다[3]. 장비를 받으면 `show ip protocols`의 `Automatic network summarization` 줄로 확인하고 `no auto-summary`를 명시적으로 넣는다. 실제 장비의 R-CORE는 같은 비용 경로를 목적지별 또는 패킷별로 나눠 보내므로, 같은 PC에서 보낸 ping도 일부만 성공하는 모습이 나올 수 있다.

#### 결과가 다를 때

- R-CORE에 `172.16.0.0/16`이 남아 있다: `show ip route rip`에서 그 줄의 `via` 주소를 본다. 10.255.0.10이면 R-B, 10.255.0.6이면 R-A에 `no auto-summary`가 빠졌다. 각 라우터에서 `show ip protocols | include summarization`을 친다.
- R-CORE에는 서브넷이 보이는데 R-EDGE에는 `172.16.0.0/16`이다: R-CORE의 자동 요약이 켜져 있다(C2-20).
- `no auto-summary`를 전역 설정 모드에서 쳤다: `% Invalid input`이 나온다. `router rip`으로 들어가 `(config-router)#`에서 친다.

#### 원상복구

실습 2-3으로 이어서 한다.

## 2.5 passive-interface와 기본 경로 전파

### passive-interface

C2-04에서 R-A는 Gi0/0과 Gi0/1에서도 갱신을 보냈다. 두 인터페이스 뒤에는 PC만 있어 갱신을 받을 라우터가 없다. 그래도 R-A는 30초마다 LAN으로 갱신을 내보낸다. LAN의 PC가 RIP 갱신을 흉내 내 보내면 R-A가 그 경로를 받아들일 수도 있다.

passive-interface는 지정한 인터페이스로 갱신을 보내지 않는 설정이다. `router rip` 모드에서 `passive-interface <인터페이스>`로 넣는다. 그 인터페이스는 여전히 `network`에 속하므로 그 인터페이스의 대역은 다른 인터페이스로 보내는 갱신에 실린다. RIP의 passive 인터페이스는 갱신을 받기는 한다. 인터페이스가 많은 라우터에서는 `passive-interface default`로 모두 passive로 둔 뒤 갱신을 주고받을 인터페이스만 `no passive-interface <인터페이스>`로 연다[3].

**표 2-7.** RIP 인터페이스의 세 상태.

| 상태 | 갱신을 보낸다 | 갱신을 받는다 | 그 인터페이스의 대역이 다른 쪽 갱신에 실린다 |
|---|---|---|---|
| `network`에 속하고 passive가 아님 | 예 | 예 | 예 |
| `network`에 속하고 passive | 아니요 | 예 | 예 |
| `network`에 속하지 않음 | 아니요 | 아니요 | 아니요 |

### 기본 경로 전파

R-EDGE는 인터넷으로 나가는 유일한 출구이다. 사내 라우터마다 R-EDGE 쪽 기본 경로를 정적으로 넣는 대신, R-EDGE가 RIP 갱신에 기본 경로를 실어 보내게 할 수 있다. `router rip` 모드의 `default-information originate`가 그 명령이다. 기본 경로 0.0.0.0/0을 받은 라우터의 표에는 `R*` 줄이 생긴다. `*`는 기본 경로 후보(candidate default)라는 표시이다(1장 1.6). R-EDGE 자신은 받은 패킷을 인터넷으로 내보내야 하므로 INET 쪽 정적 기본 경로가 따로 있어야 한다.

### 실습 2-3. passive-interface와 기본 경로 전파 (약 15분)

- 목표: LAN 인터페이스를 passive로 두고 그 LAN이 계속 광고되는 것을 확인한다. R-EDGE의 기본 경로를 RIP으로 퍼뜨려 영업소 PC가 인터넷 시험 주소에 닿게 한다.
- 랩: nb-02a(실습 2-2에 이어서)
- 예제: `examples/ch02/`

1. passive를 넣기 전 R-A가 어느 인터페이스로 갱신을 보내는지 본다.

**C2-24.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# show ip protocols
```
- 목적: 갱신을 보내는 인터페이스 목록과 passive 목록을 본다.

```
  Interface             Send  Recv  Triggered RIP  Key-chain
  GigabitEthernet0/0    2     2
  GigabitEthernet0/1    2     2
  Serial0/1/0           2     2
Automatic network summarization is not in effect
...
Routing Information Sources:
	Gateway         Distance      Last Update
	10.255.0.5      120           00:00:12
```

PC LAN 두 개가 갱신 인터페이스 목록에 있고 `Passive Interface(s):` 줄은 없다. 자동 요약은 실습 2-2에서 꺼서 `not in effect`이다.

2. R-A의 LAN 인터페이스 두 개를 passive로 둔다.

**C2-25.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# configure terminal
R-A(config)# router rip
R-A(config-router)# passive-interface GigabitEthernet0/0
R-A(config-router)# passive-interface GigabitEthernet0/1
R-A(config-router)# end
R-A# show ip protocols
```
- 목적: 두 LAN이 갱신 목록에서 빠지고 passive 목록에 오르는지 본다.

```
  Interface             Send  Recv  Triggered RIP  Key-chain
  Serial0/1/0           2     2
Automatic network summarization is not in effect
Maximum path: 4
Routing for Networks:
	10.0.0.0
	172.16.0.0
Passive Interface(s):
	GigabitEthernet0/0
	GigabitEthernet0/1
```

갱신 인터페이스는 Se0/1/0 하나만 남았다. `Routing for Networks`에는 172.16.0.0이 남아 있다.

**C2-26.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: passive로 둔 R-A의 LAN이 R-CORE에 계속 광고되는지 본다.

```
R       172.16.1.0/24 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.2.0/25 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.3.0/24 [120/1] via 10.255.0.10, 00:00:12, Serial0/1/1
```

172.16.1.0/24와 172.16.2.0/25가 남아 있다. passive는 그 인터페이스로 보내는 갱신만 막는다. 그 인터페이스의 대역은 Se0/1/0으로 보내는 갱신에 계속 실린다(표 2-7의 두 번째 줄).

3. R-CORE의 서버 LAN을 passive로 둔다.

**C2-27.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# configure terminal
R-CORE(config)# router rip
R-CORE(config-router)# passive-interface GigabitEthernet0/0
R-CORE(config-router)# end
```
- 목적: 서버만 있는 Gi0/0으로 갱신을 보내지 않게 한다.

```
%SYS-5-CONFIG_I: Configured from console by console
```

4. R-B는 `passive-interface default`로 해 본다. 먼저 모두 passive로 둔다.

**C2-28.** R-B 콘솔, 특권 EXEC 모드
```ios
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# passive-interface default
R-B(config-router)# end
R-B# show ip protocols
```
- 목적: 모든 인터페이스가 passive가 된 상태를 본다.

```
  Interface             Send  Recv  Triggered RIP  Key-chain
Automatic network summarization is not in effect
...
Passive Interface(s):
	GigabitEthernet0/0
	Serial0/1/0
Routing Information Sources:
	Gateway         Distance      Last Update
	10.255.0.9      120           00:00:12
```

`Interface` 목록이 비었다. R-CORE로 가는 Se0/1/0까지 passive가 되었다. passive는 보내기만 막으므로 R-B는 R-CORE(`10.255.0.9`)의 갱신을 계속 받고, `Routing Information Sources`에 R-CORE가 남아 있다.

**C2-29.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: R-B가 갱신을 보내지 않을 때 R-CORE 표가 어떻게 되는지 본다.

```
     172.16.0.0/16 is variably subnetted, 2 subnets, 2 masks
R       172.16.1.0/24 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
R       172.16.2.0/25 [120/1] via 10.255.0.6, 00:00:12, Serial0/1/0
```

172.16.3.0/24가 사라졌다. 이웃 라우터로 가는 인터페이스를 passive로 두면 상대가 이쪽 경로를 배우지 못한다. `passive-interface default`를 쓸 때는 라우터 쪽 인터페이스를 반드시 다시 연다.

5. R-B의 Se0/1/0만 다시 연다.

**C2-30.** R-B 콘솔, 특권 EXEC 모드
```ios
R-B# configure terminal
R-B(config)# router rip
R-B(config-router)# no passive-interface Serial0/1/0
R-B(config-router)# end
R-B# show ip protocols
```
- 목적: Se0/1/0이 갱신 목록에 돌아오고 LAN만 passive로 남는지 본다.

```
  Interface             Send  Recv  Triggered RIP  Key-chain
  Serial0/1/0           2     2
...
Passive Interface(s):
	GigabitEthernet0/0
Routing Information Sources:
	Gateway         Distance      Last Update
	10.255.0.9      120           00:00:12
```

**C2-31.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip route rip
```
- 목적: 172.16.3.0/24가 돌아왔는지 본다.

```
R       172.16.3.0/24 [120/1] via 10.255.0.10, 00:00:12, Serial0/1/1
```

R-A는 LAN 두 개를 하나씩 passive로 넣었고 R-B는 모두 막은 뒤 하나를 열었다. 두 방식 모두 결과(LAN은 passive, 라우터 쪽은 갱신)가 같다. 인터페이스가 많고 라우터 쪽이 적은 장비는 `passive-interface default`가 줄 수가 적다.

6. 기본 경로가 없는 지금 상태를 본다.

**C2-32.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# show ip route | include Gateway
R-A# ping 198.51.100.1
```
- 목적: R-A에 기본 경로가 없고 인터넷 시험 주소에 닿지 않는 것을 본다.

```
Gateway of last resort is not set
...
Success rate is 0 percent (0/5)
```

7. R-EDGE에 INET 쪽 정적 기본 경로를 넣고 RIP으로 퍼뜨린다.

**C2-33.** R-EDGE 콘솔, 특권 EXEC 모드
```ios
R-EDGE# configure terminal
R-EDGE(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R-EDGE(config)# router rip
R-EDGE(config-router)# default-information originate
R-EDGE(config-router)# end
R-EDGE# show ip route static
R-EDGE# show running-config | section router rip
```
- 목적: R-EDGE 자신의 기본 경로(`S*`)를 넣고 RIP 설정에 기본 경로 전파를 더한다.

```
S*      0.0.0.0/0 [1/0] via 203.0.113.1
router rip
 version 2
 network 10.0.0.0
 default-information originate
 no auto-summary
```

`S*`는 R-EDGE의 정적 기본 경로이다(1장 1.6). `| section router rip`은 설정에서 `router rip` 구역만 보인다. 실습 2-1~2-3에서 R-EDGE에 넣은 RIP 설정이 모두 여기 있다.

8. R-A의 표에서 기본 경로를 확인한다.

**C2-34.** R-A 콘솔, 특권 EXEC 모드
```ios
R-A# show ip route
```
- 목적: RIP으로 받은 기본 경로 `R*`와 Gateway of last resort 줄을 본다.

```
Gateway of last resort is 10.255.0.5 to network 0.0.0.0

     10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks
R       10.20.100.0/24 [120/1] via 10.255.0.5, 00:00:12, Serial0/1/0
R       10.255.0.0/30 [120/1] via 10.255.0.5, 00:00:12, Serial0/1/0
C       10.255.0.4/30 is directly connected, Serial0/1/0
L       10.255.0.6/32 is directly connected, Serial0/1/0
R       10.255.0.8/30 [120/1] via 10.255.0.5, 00:00:12, Serial0/1/0
     172.16.0.0/16 is variably subnetted, 5 subnets, 3 masks
C       172.16.1.0/24 is directly connected, GigabitEthernet0/0
L       172.16.1.1/32 is directly connected, GigabitEthernet0/0
C       172.16.2.0/25 is directly connected, GigabitEthernet0/1
L       172.16.2.1/32 is directly connected, GigabitEthernet0/1
R       172.16.3.0/24 [120/2] via 10.255.0.5, 00:00:12, Serial0/1/0
R*      0.0.0.0/0 [120/2] via 10.255.0.5, 00:00:12, Serial0/1/0
```

![화면 2-4](images/ch02/screen-02-04.png)

**화면 2-4.** 실습 2-3 끝 상태의 R-A `show ip route`. 마지막 줄이 RIP으로 받은 기본 경로 `R* 0.0.0.0/0 [120/2]`이고 Gateway of last resort가 R-CORE(10.255.0.5)이다.
<!-- 촬영: nb-02a 정답 적용 뒤 R-A show ip route(C2-34와 같은 출력). shots/ch02.json 02-04 -->

`R* 0.0.0.0/0 [120/2]`는 R-EDGE가 만든 기본 경로가 R-CORE를 거쳐 홉 2로 왔다는 뜻이다. 다음 홉은 R-CORE(10.255.0.5)이고 `Gateway of last resort is 10.255.0.5 to network 0.0.0.0`가 그 결과이다. 172.16.3.0/24도 홉 2로 들어와 있다. R-A의 표에는 정적 경로가 한 줄도 없이 사내 대역 일곱 개와 기본 경로가 모두 있다.

9. B 영업소 PC에서 인터넷 시험 주소로 간다.

**C2-35.** PC-B 명령 프롬프트
```cmd
C:\> ping 198.51.100.1
C:\> tracert 198.51.100.1
```
- 목적: 기본 경로를 따라 R-EDGE를 거쳐 INET에 닿는지 본다.

```
Request timed out.
Request timed out.
Reply from 198.51.100.1: bytes=32 time<1ms TTL=252
...
  1   0 ms      0 ms      0 ms      172.16.3.1
  2   0 ms      0 ms      0 ms      10.255.0.9
  3   0 ms      0 ms      0 ms      10.255.0.1
  4   0 ms      0 ms      0 ms      198.51.100.1
```

처음 두 요청은 경로 위 라우터의 ARP 때문에 버려졌다. `tracert`는 R-B(172.16.3.1), R-CORE(10.255.0.9), R-EDGE(10.255.0.1)를 지나 INET의 Lo0에 닿는다. INET에는 사내 대역으로 돌아오는 정적 경로가 이미 있다.

「채점」을 누르면 17개 항목이 통과하고 `22 / 22점 (100%)`이 나온다.

![화면 2-5](images/ch02/screen-02-05.png)

**화면 2-5.** nb-02a 채점 결과. 버전, 자동 요약, R-CORE의 서브넷 세 줄, passive 세 대, 기본 경로, ping 항목이 통과했다(마지막 항목 PC-B → 198.51.100.1은 아래로 이어진다).
<!-- 촬영: nb-02a 정답 적용 뒤 채점. shots/ch02.json 02-05 -->

#### 결과가 다를 때

- R-A에 `R*`가 없다: R-EDGE에서 `show running-config | section router rip`에 `default-information originate`가 있는지 본다. R-EDGE의 Gi0/1이 passive이면 R-CORE에 아무것도 가지 않는다.
- R-A에는 `R*`가 있는데 PC-B → 198.51.100.1이 실패한다: R-EDGE의 `show ip route static`에 `S* 0.0.0.0/0`이 있는지 본다. R-EDGE는 RIP으로 기본 경로를 알리기만 하고 자기 표의 기본 경로가 없으면 받은 패킷을 버린다.
- passive 항목이 실패한다: passive를 Se0/1/0 같은 라우터 쪽에 넣었다. 상대 표에서 경로가 빠진다(C2-29). `no passive-interface`로 연다.

#### 원상복구

2.6의 C2-36을 본 뒤 랩을 다시 불러온다. 다시 할 때는 `examples/ch02/`의 `C02-03`(R-A)·`C02-05`(R-CORE)·`C02-06`(R-B)·`C02-07`(R-EDGE) 파일을 붙여 넣는다.

## 2.6 루프를 막는 장치들

거리 벡터 라우터는 이웃이 알린 거리를 믿는다. 이웃이 오래된 정보를 알리면 그 정보를 근거로 잘못된 경로를 만든다. 대표적인 현상이 무한대까지 세기(count to infinity)이다.

R1–R2–R3이 일렬로 있고 R3에 LAN X가 붙어 있다고 한다. 수렴한 상태에서 R2의 X 거리는 1, R1은 2이다. R3과 LAN X 사이가 끊기면 R2는 X를 표에서 지운다. 그런데 R2가 그 사실을 알리기 전에 R1의 정기 갱신이 R2에 먼저 도착하면, R2는 R1이 알린 「X 2」를 보고 R1을 거쳐 X로 가는 거리 3짜리 경로가 있다고 믿는다. R2의 다음 갱신을 받은 R1은 다음 홉 R2가 거리를 3으로 바꿨으므로 4로 고친다(2.2의 규칙 4). 둘은 서로를 다음 홉으로 가리킨다. 갱신을 주고받을 때마다 거리가 1씩 커진다. 그동안 X로 가는 패킷은 R1과 R2 사이를 오가다 TTL이 다해 버려진다.

![도식 2-6](images/ch02/diagram-02-06.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-06.mmd -->

**도식 2-6.** 무한대까지 세기. LAN X가 끊긴 뒤 R1과 R2가 옛 거리를 서로 믿고 숫자를 키운다. RIP에서는 16에 이르면 도달 불가로 지운다.

RIP은 다음 장치로 이 현상을 막거나 짧게 끝낸다[1][2].

**표 2-8.** RIP의 루프 방지 장치.

| 장치 | 동작 | 막는 것 |
|---|---|---|
| 최대 홉 | 메트릭 16을 도달 불가(무한대)로 정한다. 쓸 수 있는 경로는 15홉까지 | 숫자가 끝없이 커지는 것. 16에서 지운다 |
| 스플릿 호라이즌(split horizon) | 어떤 인터페이스로 배운 경로를 그 인터페이스로 다시 알리지 않는다 | 도식 2-6에서 R1이 R2에게서 배운 X를 R2에게 되돌려 알리는 것 |
| 경로 독살(route poisoning)·독살 역전(poison reverse) | 끊긴 경로를 지우는 대신 메트릭 16으로 알린다. 받은 쪽은 배운 인터페이스로 16을 되돌려 알린다 | 이웃이 끊긴 경로를 계속 살아 있다고 믿는 것 |
| 즉시 갱신(triggered update) | 경로가 바뀌면 30초를 기다리지 않고 즉시 알린다 | 옛 정보가 새 정보보다 먼저 도착하는 것 |
| 홀드다운(hold down) | 무효가 된 경로에 대해 180초 동안 더 나쁜 거리의 정보를 받지 않는다 | 끊긴 경로가 옛 정보로 되살아나는 것 |

도식 2-6의 처음 순간은 스플릿 호라이즌만으로 막힌다. R1은 X를 R2에게서 배웠으므로 R2 쪽으로 「X 2」를 알리지 않는다. 고리 모양의 망에서는 다른 방향으로 돌아온 옛 정보가 남을 수 있어 최대 홉과 홀드다운이 함께 필요하다. 이 장치들이 있어도 실제 장비의 RIP은 장애 뒤 수렴에 수십 초에서 몇 분이 걸릴 수 있다. 무효 180초와 홀드다운 180초가 그 시간의 대부분이다.

### 시뮬레이터에서 직접 확인

실습 2-3을 끝낸 nb-02a에서 본다.

**C2-36.** R-CORE 콘솔, 특권 EXEC 모드
```ios
R-CORE# show ip interface serial 0/1/0 | include Split
```
- 목적: 직렬 인터페이스에 스플릿 호라이즌이 켜져 있는지 본다.

```
  Split horizon is enabled
```

`show ip interface`는 인터페이스의 3계층 설정을 보인다. 그 가운데 `Split horizon is enabled`가 스플릿 호라이즌 상태이다. 이더넷과 HDLC 직렬 인터페이스에서는 기본으로 켜져 있다[3].

xOC NetSim은 RIP 경로를 회차 없이 망 전체로 한 번에 계산한다. 계산할 때 스플릿 호라이즌과 최대 홉 15를 적용하므로 결과는 늘 루프 없는 최단 홉 경로이다. 무한대까지 세기와 홀드다운 동안의 기다림은 재현되지 않는다. 링크를 끊으면 표가 즉시 남은 길로 바뀐다(실습 2-4의 C2-41). 실제 장비에서는 그 사이에 위의 타이머가 돈다.

## 2.7 홉 수 메트릭의 한계

RIP의 메트릭은 지나는 라우터의 수만 센다. 링크의 대역폭과 지연은 보지 않는다. 1 Gbit/s 링크 두 개를 지나는 길(홉 2)과 1.544 Mbit/s 직렬 회선 하나를 지나는 길(홉 1)이 있으면 RIP은 직렬 회선을 고른다. 링크 비용을 대역폭으로 정하는 프로토콜(3장 OSPF)은 이 경우 기가비트 쪽을 고른다.

RIP 설정은 바꾸지 않고 특정 대역만 다른 길로 보내려면 1장 1.5의 관리 거리를 쓴다. 같은 목적지에 정적 경로(관리 거리 1)를 넣으면 RIP 경로(120)를 이겨 표에 오른다.

### 실습 2-4. 홉 수만 보는 경로 선택 (약 30분)

- 목표: RIP이 기가비트 길을 두고 직렬 회선을 고르는 것을 `show ip route rip`·`tracert`·BW 값으로 확인한다. 같은 홉 수의 두 길이 함께 오르는 것을 본 뒤, 두 LAN 사이 트래픽만 정적 경로로 R2를 거치게 한다.
- 랩: `NB 2-2 — 홉 수만 보는 경로 선택`
- 예제: `examples/ch02/`

부산 물류센터(R1, LAN 10.30.10.0/24)와 물류 캠퍼스(R3, LAN 10.80.10.0/24)를 잇는 망이다. 두 곳 사이에는 R2를 거치는 기가비트 길, R4를 거치는 기가비트 길, 옛 직렬 회선이 있다. 모든 주소와 RIPv2(`no auto-summary`, LAN passive)가 설정되어 있다. 들어온 보고는 다음과 같다.

> 새로 깐 기가비트 회선이 있는데 두 LAN 사이 트래픽이 옛 직렬 회선으로 흐릅니다. RIP 설정은 바꾸지 말고 두 LAN 사이 트래픽만 R2를 거치게 해 주세요.

![도식 2-7](images/ch02/diagram-02-07.png)
<!-- 도식 원본: diagrams/ch02/diagram-02-07.mmd -->

**도식 2-7.** nb-02b 구성도. R1에서 R3까지 기가비트 길은 R2 경유와 R4 경유 모두 홉 2, 직렬 회선은 홉 1이다.

**표 2-9.** nb-02b의 링크(과제 창 기준).

| 링크 | 한쪽 | 다른 쪽 | 종류 |
|---|---|---|---|
| R1–R2 | R1 Gi0/1 10.255.0.1/30 | R2 Gi0/0 10.255.0.2/30 | 기가비트 |
| R2–R3 | R2 Gi0/1 10.255.0.5/30 | R3 Gi0/1 10.255.0.6/30 | 기가비트 |
| R1–R4 | R1 Gi0/2 10.255.0.9/30 | R4 Gi0/0 10.255.0.10/30 | 기가비트 |
| R4–R3 | R4 Gi0/1 10.255.0.13/30 | R3 Gi0/2 10.255.0.14/30 | 기가비트 |
| R1–R3 | R1 Se0/1/0 10.255.0.17/30 | R3 Se0/1/0 10.255.0.18/30 | 직렬(1544 Kbit/s) |
| LAN | R1 Gi0/0 10.30.10.1/24(PC-1 .10) | R3 Gi0/0 10.80.10.1/24(PC-3 .10) | |

1. 증상: R1의 RIP 경로를 본다.

**C2-37.** R1 콘솔
```ios
R1> enable
R1# show ip route rip
```
- 목적: R3 LAN으로 가는 경로의 홉 수와 다음 홉을 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.80.10.0/24 [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
R       10.255.0.12/30 [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
                       [120/1] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

10.80.10.0/24는 `[120/1] via 10.255.0.18`, R3의 직렬 주소로 간다. R3까지 직렬 회선은 홉 1, 기가비트 길은 R2나 R4를 하나 더 지나 홉 2이다. RIP은 홉 1인 직렬 쪽 하나만 표에 올렸다. 10.255.0.4/30(R2–R3 링크)은 R2로 가도 R3으로 가도 홉 1이라 다음 홉이 둘이다.

**C2-38.** PC-1 명령 프롬프트
```cmd
C:\> tracert 10.80.10.10
```
- 목적: 실제로 패킷이 지나는 라우터를 본다.

```
  1   0 ms      0 ms      0 ms      10.30.10.1
  2   0 ms      0 ms      0 ms      10.255.0.18
  3   *         0 ms      0 ms      10.80.10.10
```

![화면 2-6](images/ch02/screen-02-06.png)

**화면 2-6.** nb-02b 처음 상태에서 PC-1의 `tracert 10.80.10.10`. 두 번째 홉이 R3의 직렬 주소 10.255.0.18이다.
<!-- 촬영: nb-02b 처음 상태, PC-1 명령 프롬프트 tracert 10.80.10.10(C2-38). shots/ch02.json 02-06 -->

두 번째 홉 10.255.0.18은 R3의 Se0/1/0이다. 패킷은 R1에서 직렬 회선으로 R3에 갔다. 세 번째 줄 첫 칸의 `*`는 응답이 없던 요청이다. `tracert`는 홉마다 요청을 세 개 보내는데, R3이 PC-3의 MAC 주소를 ARP로 찾는 동안 첫 요청을 버렸다. 라우터는 ARP 응답을 기다리는 패킷을 버리므로 처음 지나는 길에서 이런 `*`가 하나씩 생긴다(NA 2장 2.2).

2. 두 길의 대역폭을 비교한다.

**C2-39.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show interfaces serial 0/1/0
R1# show interfaces gigabitethernet 0/1
```
- 목적: 직렬 회선과 R2 쪽 기가비트 회선의 BW 값을 본다.

```
Serial0/1/0 is up, line protocol is up
  Hardware is HD64570
  Internet address is 10.255.0.17/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
...
GigabitEthernet0/1 is up, line protocol is up
...
  Internet address is 10.255.0.1/30
  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec,
```

`BW`는 인터페이스의 대역폭 값이다. 직렬은 1544 Kbit/s, 기가비트는 1000000 Kbit/s로 약 650배 차이이다. `DLY`(지연)도 20000 usec와 10 usec로 크게 다르다. RIP은 두 값 모두 쓰지 않는다. BW는 라우팅 프로토콜이 비용을 계산할 때 쓰는 설정 값이고 실제 회선 속도와 다르게 줄 수도 있다. OSPF는 이 값으로 비용을 정한다(3장).

**C2-40.** R3 콘솔
```ios
R3> enable
R3# show ip route rip
R3# show interfaces serial 0/1/0
```
- 목적: 반대쪽 R3도 R1 LAN을 직렬로 가는지 본다.

```
R       10.30.10.0/24 [120/1] via 10.255.0.17, 00:00:12, Serial0/1/0
...
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
```

R3도 10.30.10.0/24를 직렬(10.255.0.17)로 간다. 갈 때와 올 때 모두 직렬 회선을 쓴다.

3. 직렬 회선을 내리고 경로를 다시 본다.

**C2-41.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface serial 0/1/0
R1(config-if)# shutdown
R1(config-if)# end
R1# show ip route rip
```
- 목적: 홉 1인 길이 사라졌을 때 RIP이 무엇을 고르는지 본다.

```
     10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks
R       10.80.10.0/24 [120/2] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [120/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
R       10.255.0.12/30 [120/1] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

10.80.10.0/24가 `[120/2]`로 바뀌고 다음 홉이 R2(10.255.0.2)와 R4(10.255.0.10) 둘이 되었다. 홉 수가 같은 두 길이 함께 올랐다. RIP은 같은 거리의 다음 홉을 4개까지 둔다(`Maximum path: 4`). 시뮬레이터에서 표는 설정 직후 즉시 바뀐다. 실제 장비에서는 R3 쪽 직렬 인터페이스가 내려갔음을 알아채고 즉시 갱신을 주고받는 동안 잠깐 경로가 비거나, 상대가 인터페이스 장애를 감지하지 못하면 무효 타이머(180초)를 기다린다.

**C2-42.** PC-1 명령 프롬프트
```cmd
C:\> tracert 10.80.10.10
```
- 목적: 두 길 가운데 어느 쪽으로 가는지 본다.

```
  1   0 ms      0 ms      0 ms      10.30.10.1
  2   *         0 ms      0 ms      10.255.0.2
  3   *         0 ms      0 ms      10.255.0.6
  4   0 ms      0 ms      0 ms      10.80.10.10
```

이 흐름은 R2(10.255.0.2)와 R3의 R2 쪽 주소(10.255.0.6)를 지났다. 2·3번 홉의 `*`는 R1과 R2가 새 다음 홉의 MAC 주소를 ARP로 찾는 동안 버린 첫 요청이다. 시뮬레이터는 같은 비용 경로에서 흐름마다 하나를 고른다(1장 1.7). 다른 흐름은 R4로 갈 수 있다.

4. 직렬 회선을 되돌린다. 보고는 직렬 회선을 끄라는 것이 아니다. 직렬 회선은 다른 대역의 백업으로 남긴다.

**C2-43.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# interface serial 0/1/0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip route 10.80.10.0
```
- 목적: 직렬 회선을 다시 올리고 R3 LAN 경로가 직렬로 돌아가는지 본다.

```
Routing entry for 10.80.10.0/24
  Known via "rip", distance 120, metric 1
  Routing Descriptor Blocks:
  * 10.255.0.18, via Serial0/1/0
```

`Known via "rip"`, 메트릭 1, 다음 홉 10.255.0.18로 처음 상태로 돌아왔다.

5. 조치: R1에 R3 LAN으로 가는 정적 경로를 R2 경유로 넣는다.

**C2-44.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip route 10.80.10.0 255.255.255.0 10.255.0.2
R1(config)# end
R1# show ip route 10.80.10.0
R1# show ip route rip
```
- 목적: 정적 경로(관리 거리 1)가 RIP 경로(120)를 이기는지 보고 다른 대역은 RIP으로 남는지 본다.

```
Routing entry for 10.80.10.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
     10.0.0.0/30 is subnetted, 2 subnets
R       10.255.0.4/30 [120/1] via 10.255.0.2, 00:00:12, GigabitEthernet0/1
                      [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
R       10.255.0.12/30 [120/1] via 10.255.0.18, 00:00:12, Serial0/1/0
                       [120/1] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

![화면 2-7](images/ch02/screen-02-07.png)

**화면 2-7.** 정적 경로를 넣은 뒤 R1. 10.80.10.0/24는 `Known via "static", distance 1`이고 링크 대역 두 개는 `R`로 남았다.
<!-- 촬영: nb-02b 정답 적용 뒤 R1 show ip route 10.80.10.0·show ip route rip(C2-44와 같은 출력. 정답에는 R3 정적 경로도 들어 있으나 R1 출력은 같다). shots/ch02.json 02-07 -->

10.80.10.0/24는 `Known via "static", distance 1`이 되어 `show ip route rip` 목록에서 빠졌다. R1은 RIP으로도 10.80.10.0/24를 계속 듣고 있지만 관리 거리 1인 정적 경로가 이겼다(1장 1.5). 링크 대역 10.255.0.4/30과 10.255.0.12/30은 여전히 RIP 경로이다. RIP 설정은 바뀌지 않았다.

**C2-45.** PC-1 명령 프롬프트
```cmd
C:\> tracert 10.80.10.10
```
- 목적: 갈 때 경로가 R2를 지나는지 본다.

```
  2   0 ms      0 ms      0 ms      10.255.0.2
  3   0 ms      0 ms      0 ms      10.255.0.6
  4   0 ms      0 ms      0 ms      10.80.10.10
```

6. 올 때 경로를 본다.

**C2-46.** PC-3 명령 프롬프트
```cmd
C:\> tracert 10.30.10.10
```
- 목적: R3에서 R1 LAN으로 돌아오는 경로를 본다.

```
  1   0 ms      0 ms      0 ms      10.80.10.1
  2   0 ms      0 ms      0 ms      10.255.0.17
  3   0 ms      0 ms      0 ms      10.30.10.10
```

PC-3에서 PC-1로 가는 길은 아직 직렬 회선(10.255.0.17)이다. R1의 정적 경로는 R1이 보내는 패킷에만 쓰인다. R3은 자기 표의 RIP 경로를 따른다. 갈 때와 올 때 경로가 다르면 응답 트래픽은 여전히 느린 회선을 지난다(1장 1.3의 갈 때·올 때 경로).

7. R3에도 R1 LAN으로 가는 정적 경로를 R2 경유로 넣는다.

**C2-47.** R3 콘솔, 특권 EXEC 모드
```ios
R3# configure terminal
R3(config)# ip route 10.30.10.0 255.255.255.0 10.255.0.5
R3(config)# end
R3# show ip route 10.30.10.0
```
- 목적: R3의 R1 LAN 경로를 R2(10.255.0.5) 경유 정적 경로로 바꾼다.

```
Routing entry for 10.30.10.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.5, via GigabitEthernet0/1
```

8. 재발 확인: 양방향 경로와 통신을 본다.

**C2-48.** PC-3 명령 프롬프트
```cmd
C:\> tracert 10.30.10.10
```
- 목적: 올 때 경로가 R2를 지나는지 본다.

```
  1   0 ms      0 ms      0 ms      10.80.10.1
  2   0 ms      0 ms      0 ms      10.255.0.5
  3   0 ms      0 ms      0 ms      10.255.0.1
  4   0 ms      0 ms      0 ms      10.30.10.10
```

**C2-49.** PC-1 명령 프롬프트
```cmd
C:\> ping 10.80.10.10
```
- 목적: 두 LAN 사이 통신을 확인한다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

「채점」을 누르면 8개 항목이 통과하고 `15 / 15점 (100%)`이 나온다.

![화면 2-8](images/ch02/screen-02-08.png)

**화면 2-8.** nb-02b 채점 결과. 양쪽 정적 경로, RIP 유지, 직렬 회선 되돌림, 양방향 `tracert`, ping이 통과했다.
<!-- 촬영: nb-02b 정답 적용 뒤 채점. shots/ch02.json 02-08 -->

정적 경로로 고친 방식에도 한계가 있다. R1의 정적 경로는 R1의 Gi0/1이 내려가 다음 홉 10.255.0.2에 닿을 수 없을 때만 표에서 빠진다. 그때는 RIP 경로(직렬)가 다시 오른다. R2와 R3 사이가 끊겨도 R1은 계속 R2로 보낸다. 정적 경로는 망의 변화를 따라가지 않는다(2.1). 목적지마다 정적 경로를 덧대는 방법은 대역이 늘면 1장의 문제로 돌아간다. 회선 속도를 비용으로 반영하는 프로토콜이 필요하다. 3장의 OSPF가 그 방법이다.

#### 결과가 다를 때

- R1의 `show ip route 10.80.10.0`이 여전히 `Known via "rip"`이다: 정적 경로의 다음 홉을 잘못 넣었다. `show running-config | include ip route`로 본다. 다음 홉이 R1과 같은 대역에 없으면 경로가 표에 오르지 않는다.
- PC-1 → PC-3 `tracert`는 R2를 지나는데 채점의 반대 방향 항목이 실패한다: R3의 정적 경로가 없다(C2-46).
- R1 Se0/1/0 항목이 실패한다: C2-43의 `no shutdown`을 빠뜨렸다. `show ip interface brief`에서 Se0/1/0이 `up up`인지 본다.
- RIP 항목이 실패한다: 경로를 바꾸려고 `router rip`의 `network`를 지웠다. RIP 설정은 남겨 두고 정적 경로만 넣는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch02/`의 `C02-44`(R1)·`C02-47`(R3) 파일을 붙여 넣고 C2-41~C2-43은 따로 친다.

## 2.8 실제 장비와의 차이

- RIP 갱신과 타이머가 돌지 않는다. 경로는 설정을 바꾸는 즉시 망 전체 계산으로 정해지고 시뮬레이션 모드에도 갱신이 기록되지 않는다. `show ip protocols`의 `next due in 12 seconds`와 경로 줄·`Routing Information Sources`의 `00:00:12`는 고정 값이다. 실제 장비에서는 0~30초 사이로 계속 바뀐다.
- 무한대까지 세기와 홀드다운이 재현되지 않는다. 계산 결과가 늘 루프 없는 최단 홉이다(2.6). 링크를 끊으면 표가 즉시 바뀐다(C2-41).
- `debug ip rip`은 `RIP debugging is on`만 출력한다(C2-09). `show ip rip database`는 `% Invalid input detected at '^' marker.`로 거부된다. 실제 장비에서는 두 명령으로 주고받은 갱신과 RIP이 아는 모든 경로를 본다.
- `show ip protocols`의 형식이 실제 IOS와 다르다. 실제 IOS는 프로토콜 이름 아래 줄을 두 칸 들여 쓰고 `Outgoing update filter list for all interfaces is not set`, `Redistributing: rip` 같은 줄이 더 있다. `Maximum path: 4`는 `maximum-paths`를 바꿔도 4로 남는다.
- `show ip route <주소>`에 `Last update from ...`, `Route metric is ...` 같은 줄이 없다. 실제 IOS는 RIP 경로에 갱신을 보낸 이웃과 지난 시간을 함께 보인다.
- `show ip route rip`·`show ip route static`의 주 네트워크 머리 줄(`10.0.0.0/30 is subnetted, 2 subnets`, C2-44)은 걸러 낸 줄만 세어 만든다. 실제 IOS는 표 전체를 기준으로 머리 줄을 쓰는 것으로 알려져 있다.
- `timers basic`, `ip rip authentication`, `offset-list`가 없다. `maximum-paths`는 받아들이지만 적용하지 않아 같은 홉 수의 경로가 모두 오른다.
- 같은 비용 경로에서 시뮬레이터는 흐름마다 다음 홉 하나를 고른다(C2-14, C2-42). 실제 장비는 CEF 설정에 따라 목적지별 또는 패킷별로 나눈다.

## 2.9 정리

- 동적 라우팅은 라우팅 프로토콜로 라우터끼리 경로 정보를 주고받아 표를 채운다. 거리 벡터는 목적지별 거리를 이웃에게만, 링크 상태는 링크의 상태와 비용을 모두에게 알린다. nb-02a의 대역 일곱 개를 정적 경로로 채우면 18줄, 영업소 하나를 더하면 32줄이다(표 2-1, 도식 2-2).
- 거리 벡터 라우터는 이웃이 알린 거리에 1을 더해 더 짧으면 바꾼다(벨만-포드). 일렬 네 대의 망은 3회차에 수렴했다. 실제 RIP은 30초마다 갱신하고 무효 180·홀드다운 180·삭제 240초 타이머를 쓴다(도식 2-3, 표 2-2, 표 2-3).
- RIPv2는 `router rip`, `version 2`, 클래스 단위 `network`로 켰다. `show ip protocols`의 `Routing Information Sources`로 이웃을, `show ip route rip`의 `[120/n]`으로 관리 거리와 홉 수를 읽었다. 버전이 다르면 서로 경로를 배우지 못했다(표 2-4, 표 2-6, 화면 2-1, C2-10·C2-11).
- 불연속 네트워크에서 자동 요약이 켜져 있으면 R-CORE에 172.16.0.0/16 한 줄이 다음 홉 둘로 들어왔고 SRV → PC-B ping이 R-A에서 막혔다. 클래스 경계에 선 네 라우터에서 `no auto-summary`를 넣어 서브넷 세 줄을 따로 받았다(도식 2-5, 화면 2-2·2-3).
- passive 인터페이스는 갱신을 보내지 않지만 그 대역은 계속 광고된다. 라우터 쪽 인터페이스를 passive로 두면 상대가 경로를 잃었다. R-EDGE의 `default-information originate`로 R-A에 `R* 0.0.0.0/0 [120/2]`가 생겼다(표 2-7, 화면 2-4·2-5).
- 스플릿 호라이즌·최대 홉 15·경로 독살·즉시 갱신·홀드다운이 무한대까지 세기를 막는다. 시뮬레이터는 이 과정 없이 결과만 계산한다(도식 2-6, 표 2-8).
- RIP은 홉 수만 보아 BW 1544 Kbit/s 직렬 회선(홉 1)을 기가비트 길(홉 2)보다 앞세웠다. 직렬을 내리면 홉 2인 두 길이 함께 올랐다. 관리 거리 1인 정적 경로를 R1·R3 양쪽에 넣어 갈 때·올 때 모두 R2를 지나게 했다(도식 2-7, 표 2-9, 화면 2-6~2-8). 남긴 기록: R-CORE `172.16.0.0/16` 두 줄과 SRV ping의 `Reply from 10.255.0.6`, 직렬 1544 Kbit/s·기가비트 1000000 Kbit/s, 정적 경로 전후의 `tracert` 두 번째 홉(10.255.0.18 → 10.255.0.2).

## 2.10 확인 문제

1. 라우터 R1–R2–R3–R4가 일렬로 있고 R4에 LAN4가 붙어 있다. 모든 라우터가 같은 때에 갱신을 보낸다고 할 때, R1·R2·R3이 LAN4를 각각 몇 회차에 거리 몇으로 배우는가?
2. 어떤 라우터의 `show ip protocols`에 `Routing for Networks:` 아래 `10.0.0.0`과 `172.16.0.0`, `Passive Interface(s):` 아래 `GigabitEthernet0/0`이 있다. 이 라우터는 Gi0/0으로 갱신을 보내는가? Gi0/0의 대역(172.16.1.0/24)은 다른 라우터에 광고되는가?
3. 도식 2-4의 구성에서 네 라우터 모두 자동 요약을 켠 채 RIPv2를 켰다. R-CORE의 `show ip route rip`에 172.16 대역이 어떻게 나오는가? 그 상태에서 SRV가 PC-B로 보낸 ping이 실패할 수 있는 이유는 무엇인가?
4. `passive-interface default`를 넣은 뒤 상대 라우터의 표에서 이 라우터의 LAN 경로가 사라졌다. 원인과 고칠 명령은 무엇인가?
5. 실습 2-4에서 RIP이 직렬 회선을 고른 이유를 `[120/1]`의 두 숫자로 설명하라. RIP 설정을 바꾸지 않고 경로를 기가비트 쪽으로 바꾸는 방법과, 라우팅 프로토콜을 바꾸는 방법을 하나씩 쓰라.

### 답

1. R3이 1회차에 거리 1, R2가 2회차에 거리 2, R1이 3회차에 거리 3으로 배운다(표 2-2와 반대 방향).
2. 보내지 않는다. Gi0/0은 passive이다. 172.16.1.0/24는 Gi0/0이 `network 172.16.0.0`에 속하므로 passive가 아닌 다른 인터페이스로 보내는 갱신에 실려 광고된다(표 2-7).
3. `R 172.16.0.0/16 [120/1]` 한 줄에 다음 홉이 R-A(10.255.0.6)와 R-B(10.255.0.10) 둘로 나온다. R-A와 R-B가 각자의 서브넷을 클래스 경계에서 172.16.0.0/16으로 요약해 보내기 때문이다. R-CORE가 PC-B(172.16.3.10)로 가는 흐름을 R-A 쪽으로 보내면 R-A에는 172.16.3.0이 없어 버려진다(C2-13, C2-14).
4. 이웃 라우터와 이어진 인터페이스까지 passive가 되어 갱신을 보내지 않는다. `router rip`에서 `no passive-interface <이웃 쪽 인터페이스>`로 연다(C2-28~C2-31).
5. 120은 RIP의 관리 거리, 1은 홉 수이다. 직렬 회선은 R3까지 홉 1, 기가비트 길은 홉 2라 RIP은 대역폭과 관계없이 직렬을 고른다. RIP을 둔 채 바꾸려면 관리 거리가 낮은 정적 경로를 R2 경유로 양쪽 라우터에 넣는다. 프로토콜을 바꾸려면 대역폭으로 비용을 정하는 OSPF(3장)를 쓴다.

실습 2-4의 nb-02b 구성(홉 수만 보아 직렬 회선을 고른 RIP 망)이 3장 3.1의 출발점이다. 3장은 같은 구성에 OSPF를 켜면 기가비트 길을 고르는 것부터 본다.

## 참고 자료

- [1] RFC 2453, RIP Version 2. https://www.rfc-editor.org/rfc/rfc2453
- [2] RFC 1058, Routing Information Protocol. https://www.rfc-editor.org/rfc/rfc1058
- [3] Cisco, IP Routing: RIP Configuration Guide, Cisco IOS XE Release 16, "Configuring Routing Information Protocol". https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_rip/configuration/xe-16/irr-xe-16-book/irr-cfg-info-prot.html

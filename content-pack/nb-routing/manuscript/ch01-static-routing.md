# 1장. 라우팅 표와 정적 경로

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim c0c57d5). 화면 촬영 반영.

NA 10장에서 누리마켓 본사망 n1을 완성했다. 부서 VLAN은 분배 L3 스위치 `HQ-D1`·`HQ-D2`의 SVI에서 서로 라우팅되고, 본사 밖으로 나가는 길은 아직 없다. 인터넷 회선을 받을 경계 라우터 `HQ-R1`이 들어왔고, 부산 물류센터와 본사를 잇는 전용선과 예비 직렬 회선 공사도 잡혔다. 장비가 늘면 라우터마다 목적지 네트워크가 여러 개 생기고 같은 목적지로 가는 길이 둘 이상인 경우도 생긴다. 라우터는 목적지 주소 하나를 보고 어느 인터페이스, 어느 다음 홉으로 패킷을 보낼지 어떻게 정하는가?

## 학습 목표

1. `show ip route` 출력에서 경로 코드, `[관리 거리/메트릭]`, 다음 홉, 출구 인터페이스를 읽어 설명한다.
2. 목적지 주소가 주어지면 최장 일치 규칙으로 쓰일 경로를 고르고 `show ip route <주소>`로 확인한다.
3. 다음 홉 지정·출구 인터페이스 지정 정적 경로, 요약 정적 경로, 기본 경로를 설정한다.
4. 관리 거리를 바꾼 플로팅 정적 경로로 예비 경로를 만들고, 주 회선을 내렸을 때 표가 바뀌는 것을 확인한다.
5. 갈 때 경로와 돌아올 때 경로를 따로 점검해 통신 실패 원인을 찾는다.

![도식 1-1](images/ch01/diagram-01-01.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-01.mmd -->

**도식 1-1.** 1장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·L3 스위치 창의 콘솔, PC 창의 「명령 프롬프트」 탭, 상단의 「시뮬레이션」 |
| 선행 조건 | NA 1장(IOS 모드, 설정 파일), NA 2장(ARP, 시뮬레이션 모드, 2.5의 게이트웨이와 TTL), NA 3장(`show ip route`의 `C`·`L`, 3.5의 요약 접두사), NA 5장(SVI, 라우티드 포트, 5.5의 기본 경로 한 줄) |
| 실습 랩 | `NB 1-1 — 라우팅 표 읽기와 최장 일치`(nb-01a-route-lookup), `NB 1-2 — 정적 경로와 플로팅 백업 경로`(nb-01b-static-routing), `NB 1-3 — 누리마켓 경계 라우터 붙이기`(nb-01c-hq-edge) |
| 완료 기준 | nb-01a 채점 15/15점, nb-01b 채점 19/19점(주 회선을 내렸을 때 `[20/0]`으로 넘어가는 것까지 확인), nb-01c 채점 20/20점. 부서 PC가 `HQ-R1`의 바깥 주소 `203.0.113.2`에 ping이 된다 |
| 남길 기록 | 표 1-3(목적지별 예측과 실제), HQ의 넘김 전후 `show ip route static` 줄, `HQ-R1`의 `show ip route 10.20.10.0` 설명 블록 두 개 |
| 원상복구 | 랩 다시 불러오기. nb-01c의 끝 상태는 3장 실습 3-3의 시작 상태에 들어 있다 |

## 1.1 라우터가 패킷을 받으면 하는 일

NA 2장 2.5에서 PC가 다른 네트워크로 갈 패킷을 기본 게이트웨이로 보내고, 라우터가 TTL을 1 줄인 뒤 새 이더넷 머리글을 붙여 내보내는 것을 보았다. 그때 라우터는 두 네트워크에 직접 연결되어 있어 나갈 인터페이스가 하나뿐이었다. 라우터에 인터페이스와 이웃 라우터가 여럿이면 패킷마다 나갈 곳을 골라야 한다. 이 선택에 쓰는 표가 라우팅 표(routing table)이다.

라우팅 표는 목적지 네트워크(접두사)마다 패킷을 어디로 보낼지 적어 둔 표이다. 한 줄을 경로(route)라 하고, 경로마다 다음 두 가지 가운데 하나 이상이 들어 있다.

- 다음 홉(next hop): 패킷을 넘겨줄 이웃 라우터의 주소. 다음 홉은 출구 인터페이스와 같은 네트워크에 있어야 한다.
- 출구 인터페이스(exit interface): 패킷을 내보낼 자기 인터페이스.

라우터는 패킷을 받을 때마다 IP 머리글의 목적지 주소 하나로 라우팅 표를 찾는다. 출발지 주소는 표를 찾을 때 쓰지 않는다. 표에서 고른 경로가 다음 홉을 알려 주면 그 주소의 MAC을 ARP 표에서 찾아 프레임을 만든다. 이 결정은 라우터마다 따로 한다. PC에서 출발한 패킷이 라우터 셋을 지나면 표 찾기도 세 번 일어나고, 앞 라우터는 뒤 라우터가 어디로 보낼지 모른다. 이 성질을 홉마다의 결정(hop-by-hop forwarding)이라 하고, 인터넷 라우터의 기본 동작으로 RFC 1812에 정리되어 있다[1].

### 시뮬레이터에서 직접 확인

랩 `NB 1-1 — 라우팅 표 읽기와 최장 일치`를 연다. 가운데 R1에 R2·R3·R4가 붙어 있고 라우터마다 LAN이 하나씩 있다. R3·R4 뒤에는 서버 대역이 함께 붙어 있다(도식 1-2). 이 상태가 실습 1-1(1.5)의 시작 상태이므로 여기서는 보기만 한다.

![도식 1-2](images/ch01/diagram-01-02.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-02.mmd -->

**도식 1-2.** nb-01a 토폴로지. R1과 R4 사이만 직렬 회선이다.

**C1-01.** R1 콘솔
```ios
R1> enable
R1# show ip route
```
- 목적: R1의 라우팅 표 전체를 본다.

```
Gateway of last resort is 10.255.0.2 to network 0.0.0.0

     10.0.0.0/8 is variably subnetted, 11 subnets, 6 masks
C       10.20.10.0/24 is directly connected, GigabitEthernet0/0
L       10.20.10.1/32 is directly connected, GigabitEthernet0/0
S       10.30.0.0/16 [1/0] via 10.255.0.2
S       10.30.4.0/22 [1/0] via 10.255.0.6
S       10.30.5.128/25 [1/0] via 10.255.0.10
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.1/32 is directly connected, GigabitEthernet0/1
C       10.255.0.4/30 is directly connected, GigabitEthernet0/2
L       10.255.0.5/32 is directly connected, GigabitEthernet0/2
C       10.255.0.8/30 is directly connected, Serial0/1/0
L       10.255.0.9/32 is directly connected, Serial0/1/0
S*      0.0.0.0/0 [1/0] via 10.255.0.2
```

맨 위의 `Codes:` 설명 줄은 생략했다. `C`·`L` 줄은 NA 3장에서 본 연결 경로와 로컬 경로이다. `S` 줄 네 개는 앞 담당자가 손으로 넣은 정적 경로이다. `S 10.30.0.0/16 [1/0] via 10.255.0.2`는 「`10.30.0.0/16`에 속하는 목적지는 `10.255.0.2`(R2)에게 넘긴다」로 읽는다. 칸마다의 뜻은 1.2에서 표로 정리한다.

PC-R1에서 R2 뒤의 PC-R2로 ping을 보내 R1이 이 표를 쓰는 장면을 본다.

**C1-02.** PC-R1 명령 프롬프트
```cmd
C:\> ping 10.30.1.10
```
- 목적: R1을 거쳐 R2 쪽 LAN까지 통신되는지 보고 경로의 ARP 표를 채운다.

```
Request timed out.
Request timed out.
Reply from 10.30.1.10: bytes=32 time<1ms TTL=126
Reply from 10.30.1.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
```

앞 두 요청은 R1과 R2가 다음 장비의 MAC을 ARP로 찾는 동안 버려졌다(NA 2장 2.2). `TTL=126`은 PC-R2가 보낸 응답(처음 TTL 128)이 라우터 두 대를 지나왔다는 뜻이다.

상단의 「시뮬레이션」을 눌러 시뮬레이션 모드를 켜고 같은 PC에서 요청을 하나만 보낸다.

**C1-03.** PC-R1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.30.1.10
```
- 목적: 요청 하나가 R1에서 어떤 결정을 거치는지 이벤트 상세로 본다.

```
Reply from 10.30.1.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 1, Received = 1, Lost = 0 (0% loss),
```

이벤트 목록에서 2번 줄(PC-R1 → R1)을 누른다.

![화면 1-1](images/ch01/screen-01-01.png)

**화면 1-1.** 2번 이벤트의 상세. 「장비 안 결정」 2번 줄이 R1이 라우팅 표를 찾은 결과이다.
<!-- 촬영: nb-01a 처음 상태, pre로 PC-R1 ping 10.30.1.10, 시뮬레이션 켬, PC-R1 ping -n 1 10.30.1.10, 이벤트 2번 선택. shots/ch01.json 01-01 -->

「장비 안 결정」은 세 줄이다. `TTL 128 → 127`은 R1이 TTL을 1 줄였다는 뜻이다. `라우팅 표에서 S 10.30.0.0/16 → Gi0/1, 다음 홉 10.255.0.2`는 목적지 `10.30.1.10`에 맞는 경로로 C1-01의 `S 10.30.0.0/16` 줄을 골랐고, 그 결과 출구 인터페이스가 Gi0/1, 다음 홉이 R2라는 뜻이다. `ARP 표: 10.255.0.2 → …`는 다음 홉의 MAC을 ARP 표에서 찾았다는 뜻이다. 「들어온 계층」과 「나간 계층」을 비교하면 L2의 출발·목적지 MAC과 L3의 TTL만 바뀌고 출발지·목적지 IP는 바뀌지 않는다. 3번 이벤트(R1 → R2)를 누르면 R2가 같은 과정을 거쳐 `10.30.1.0/24 직접 연결 → Gi0/1`로 결정한다. 확인한 뒤 「시뮬레이션」을 다시 눌러 실시간 모드로 돌아간다.

## 1.2 연결 경로와 로컬 경로

라우팅 표의 경로는 출처에 따라 코드가 붙는다. 인터페이스에 주소를 넣고 켜기만 해도 경로 두 줄이 생긴다. 이 두 줄을 랩 `NB 1-2 — 정적 경로와 플로팅 백업 경로`의 HQ 라우터에서 읽는다. HQ는 본사 LAN, 부산 물류센터(DC)로 가는 주 회선, ISP 쪽 회선에 주소가 들어 있고 정적 경로는 아직 없다. 이 상태가 실습 1-2(1.6)의 시작 상태이므로 바꾼 것은 이 절 안에서 되돌린다.

**C1-04.** HQ 콘솔
```ios
HQ> enable
HQ# show ip route
```
- 목적: 정적 경로가 없는 라우터의 첫 라우팅 표를 칸마다 읽는다.

```
Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area
       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2
       E1 - OSPF external type 1, E2 - OSPF external type 2, E - EGP
       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area
       * - candidate default, U - per-user static route, o - ODR
       P - periodic downloaded static route

Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks
C       10.20.10.0/24 is directly connected, GigabitEthernet0/0
L       10.20.10.1/32 is directly connected, GigabitEthernet0/0
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.1/32 is directly connected, GigabitEthernet0/1
     203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/2
L       203.0.113.2/32 is directly connected, GigabitEthernet0/2
```

![화면 1-2](images/ch01/screen-01-02.png)

**화면 1-2.** nb-01b 처음 상태의 HQ `show ip route`. 주소를 넣은 인터페이스 세 개마다 `C`·`L` 한 쌍이 있고 정적 경로는 없다.
<!-- 촬영: nb-01b 처음 상태, HQ show ip route. shots/ch01.json 01-02 -->

출력은 세 부분이다. 맨 위 `Codes:`는 경로 코드의 범례이다. 이 장에서 쓰는 코드는 `C`, `L`, `S`, `*`이고 `R`·`O`는 2·3장에서 나온다. 가운데 `Gateway of last resort` 줄은 기본 경로(1.4)의 다음 홉을 보인다. 아래가 경로 목록이다. 들여 쓴 머리 줄 `10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks`는 클래스 A 네트워크 `10.0.0.0/8` 안에 경로가 4개 있고 접두사 길이가 세 가지(`/24`, `/30`, `/32`)라는 묶음 표시이다. 경로 줄을 칸으로 나누면 다음과 같다.

**표 1-1.** `show ip route` 경로 줄의 칸.

| 칸 | 예 | 뜻 |
|---|---|---|
| 코드 | `C`, `L`, `S`, `S*` | 경로의 출처. `C` 연결, `L` 로컬, `S` 정적, `*`는 기본 경로 후보 |
| 목적지 접두사 | `10.30.0.0/16` | 이 경로가 덮는 주소 범위. 네트워크 주소와 접두사 길이 |
| `[관리 거리/메트릭]` | `[1/0]` | 앞 숫자는 경로 출처의 신뢰도(1.7), 뒤 숫자는 같은 출처 안에서 길의 비용. 정적 경로의 메트릭은 0 |
| 다음 홉 | `via 10.255.0.2` | 패킷을 넘길 이웃 라우터 주소 |
| 출구 인터페이스 | `is directly connected, GigabitEthernet0/1` | 패킷을 내보낼 자기 인터페이스. 연결 경로에는 다음 홉이 없다 |

`C` 경로(connected)는 인터페이스 주소와 마스크로 계산한 네트워크이다. 라우터는 이 네트워크의 목적지로 가는 패킷을 다음 홉 없이 목적지 장비의 MAC으로 직접 보낸다. `L` 경로(local)는 인터페이스 주소 하나를 가리키는 `/32`이다. 이 주소로 온 패킷은 라우터 자신이 받는다. 연결 경로의 관리 거리는 0이고 출력에 `[0/0]`을 적지 않는다.

두 경로는 인터페이스가 up/up일 때만 표에 있다. 주 회선 Gi0/1을 내려 확인한다.

**C1-05.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface GigabitEthernet0/1
HQ(config-if)# shutdown
HQ(config-if)# end
HQ# show ip route connected
```
- 목적: 인터페이스를 내리면 그 인터페이스의 `C`·`L` 줄이 사라지는지 본다. `show ip route connected`는 연결 경로만 보인다.

```
     10.0.0.0/8 is variably subnetted, 2 subnets, 2 masks
C       10.20.10.0/24 is directly connected, GigabitEthernet0/0
L       10.20.10.1/32 is directly connected, GigabitEthernet0/0
     203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/2
L       203.0.113.2/32 is directly connected, GigabitEthernet0/2
```

`10.255.0.0/30`과 `10.255.0.1/32` 두 줄이 사라졌다. 이 상태에서 HQ는 `10.255.0.2`(DC)가 어느 인터페이스 쪽에 있는지 모른다.

**C1-06.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show ip interface brief
```
- 목적: 경로가 사라진 원인이 인터페이스 상태인지 확인한다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.20.10.1      YES manual up                    up
GigabitEthernet0/1     10.255.0.1      YES manual administratively down down
GigabitEthernet0/2     203.0.113.2     YES manual up                    up
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
```

Gi0/1에는 주소 `10.255.0.1`이 남아 있고 상태는 `administratively down down`이다. 주소는 설정에 남고 경로는 인터페이스 상태를 따른다. 이 차이는 1.7의 플로팅 경로가 동작하는 근거이다.

**C1-07.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface GigabitEthernet0/1
HQ(config-if)# no shutdown
HQ(config-if)# end
HQ# show ip route connected
```
- 목적: 인터페이스를 되살려 실습 1-2의 시작 상태로 돌려놓는다.

```
     10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks
C       10.20.10.0/24 is directly connected, GigabitEthernet0/0
L       10.20.10.1/32 is directly connected, GigabitEthernet0/0
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.1/32 is directly connected, GigabitEthernet0/1
...
```

## 1.3 정적 경로와 재귀 조회

연결 경로만 있는 라우터는 직접 붙은 네트워크 사이만 전달한다. 한 홉 이상 떨어진 네트워크는 누군가 표에 넣어 주어야 한다. 관리자가 설정 명령으로 넣는 경로가 정적 경로(static route)이고 코드는 `S`이다. 라우터끼리 경로를 주고받아 표를 채우는 동적 라우팅은 2장에서 다룬다.

정적 경로는 전역 설정 모드의 `ip route` 명령으로 넣는다. 형식은 `ip route <목적지 네트워크> <서브넷 마스크> <다음 홉 주소>`, `ip route <목적지 네트워크> <서브넷 마스크> <출구 인터페이스> [<다음 홉 주소>]` 두 가지이고, 어느 쪽이든 끝에 `<관리 거리>`를 붙일 수 있다.

- 목적지 네트워크와 서브넷 마스크: 이 경로가 덮는 범위. 마스크는 점 네 개 형식으로 쓴다(`/22`는 `255.255.252.0`).
- 다음 홉 주소: 패킷을 넘길 이웃 라우터의 주소.
- 출구 인터페이스: 패킷을 내보낼 자기 인터페이스. 다음 홉과 함께 적을 수 있다.
- 관리 거리: 생략하면 1이다. 1.7에서 플로팅 경로를 만들 때 쓴다.

명령은 실행 즉시 running-config에 들어가고, 조건(다음 홉을 찾을 수 있거나 출구 인터페이스가 up)이 맞으면 라우팅 표에 오른다. 지울 때는 같은 줄 앞에 `no`를 붙인다.

### 재귀 조회

다음 홉만 적은 경로는 출구 인터페이스를 모른다. 라우터는 다음 홉 주소로 라우팅 표를 한 번 더 찾아 출구를 정한다. 이 두 번째 찾기를 재귀 조회(recursive lookup)라 한다. R1의 `S 10.30.4.0/22 [1/0] via 10.255.0.6` 경로로 확인한다. NB 1-1 랩의 R1 콘솔로 돌아간다.

**C1-08.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.30.6.20
```
- 목적: 목적지 하나에 어떤 경로가 쓰이는지 본다. `show ip route <주소>`는 그 주소에 맞는 경로 하나의 상세를 보인다.

```
Routing entry for 10.30.4.0/22
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.6, via GigabitEthernet0/2
```

`Routing entry for 10.30.4.0/22`는 목적지 `10.30.6.20`에 쓰이는 경로가 `/22`라는 뜻이다. `Known via "static", distance 1, metric 0`은 출처·관리 거리·메트릭이다. `Routing Descriptor Blocks:` 아래 줄 하나가 다음 홉 하나이다. `10.255.0.6, via GigabitEthernet0/2`에서 `via` 뒤의 Gi0/2는 설정에 없던 값이다. 재귀 조회로 찾은 출구이다.

**C1-09.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.255.0.6
```
- 목적: 다음 홉 주소 자체가 어느 경로에 맞는지 본다.

```
Routing entry for 10.255.0.4/30
  Known via "connected", distance 0, metric 0
  Routing Descriptor Blocks:
  * directly connected, via GigabitEthernet0/2
```

다음 홉 `10.255.0.6`은 연결 경로 `10.255.0.4/30`(Gi0/2)에 맞는다. R1은 목적지 `10.30.6.20`을 두 단계로 처리했다(도식 1-3). 다음 홉이 연결 경로에 맞지 않고 다른 정적 경로에 맞으면 찾기가 한 단계 더 이어진다. 어느 단계에서도 맞는 경로가 없으면 그 정적 경로는 표에 오르지 않는다.

![도식 1-3](images/ch01/diagram-01-03.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-03.mmd -->

**도식 1-3.** 재귀 조회 두 단계. 정적 경로로 다음 홉을 얻고, 다음 홉으로 표를 다시 찾아 출구를 얻는다.

### 출구 인터페이스를 적은 경로

같은 명령에 출구 인터페이스를 적으면 표시가 달라진다. 연습용 대역 두 개(`10.30.20.0/24`, `10.30.21.0/24`, 실제로 없는 대역)를 넣어 비교한 뒤 지운다.

**C1-10.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip route 10.30.20.0 255.255.255.0 Serial0/1/0
R1(config)# ip route 10.30.21.0 255.255.255.0 GigabitEthernet0/2 10.255.0.6
R1(config)# end
R1# show ip route static
```
- 목적: 출구 인터페이스만 적은 경로와 출구·다음 홉을 함께 적은 경로가 표에 어떻게 보이는지 본다.

```
     10.0.0.0/8 is variably subnetted, 5 subnets, 4 masks
S       10.30.0.0/16 [1/0] via 10.255.0.2
S       10.30.4.0/22 [1/0] via 10.255.0.6
S       10.30.5.128/25 [1/0] via 10.255.0.10
S       10.30.20.0/24 is directly connected, Serial0/1/0
S       10.30.21.0/24 [1/0] via 10.255.0.6
S*      0.0.0.0/0 [1/0] via 10.255.0.2
```

출구만 적은 `10.30.20.0/24`는 코드가 `S`인데 연결 경로와 같은 `is directly connected, Serial0/1/0` 형식으로 보인다. 라우터는 이 대역의 목적지를 Se0/1/0에 직접 붙은 것으로 다룬다.

**C1-11.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.30.20.1
R1# show ip route 10.30.21.1
```
- 목적: 두 경로의 설명 블록을 비교한다.

```
Routing entry for 10.30.20.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * directly connected, via Serial0/1/0
Routing entry for 10.30.21.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.6, via GigabitEthernet0/2
```

**C1-12.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# no ip route 10.30.20.0 255.255.255.0 Serial0/1/0
R1(config)# no ip route 10.30.21.0 255.255.255.0 GigabitEthernet0/2 10.255.0.6
R1(config)# end
R1# show running-config | include ip route
```
- 목적: 연습용 경로 두 줄을 지우고 처음 네 줄만 남았는지 본다. `| include ip route`는 출력에서 `ip route`가 든 줄만 남긴다.

```
ip route 10.30.0.0 255.255.0.0 10.255.0.2
ip route 10.30.4.0 255.255.252.0 10.255.0.6
ip route 10.30.5.128 255.255.255.128 10.255.0.10
ip route 0.0.0.0 0.0.0.0 10.255.0.2
```

세 형태를 표 1-2에 모았다.

**표 1-2.** 정적 경로의 세 형태.

| 형태 | 예 | 표 표시(시뮬레이터) | 출구를 정하는 방법 | 쓰는 곳 |
|---|---|---|---|---|
| 다음 홉 지정 | `ip route 10.30.4.0 255.255.252.0 10.255.0.6` | `[1/0] via 10.255.0.6` | 재귀 조회 | 이더넷 회선 일반 |
| 출구 인터페이스 지정 | `ip route 10.30.20.0 255.255.255.0 Serial0/1/0` | `is directly connected, Serial0/1/0` | 적은 인터페이스 | 점대점 직렬 회선 |
| 둘 다 지정 | `ip route 10.30.21.0 255.255.255.0 GigabitEthernet0/2 10.255.0.6` | `[1/0] via 10.255.0.6` | 적은 인터페이스(재귀 조회 없음) | 회선 장애 때 경로가 빠져야 하는 곳(1.7) |

이더넷 인터페이스에 출구만 적으면 라우터는 그 대역의 목적지마다 직접 ARP 요청을 보낸다. 상대 라우터가 프록시 ARP로 대신 답해야 통신이 되고, 목적지가 많으면 ARP 표가 커진다. Cisco는 이더넷 같은 다중 접근 인터페이스에 출구만 적는 형태를 권하지 않는다[3]. 직렬 회선은 상대가 하나뿐이라 출구만 적어도 된다.

## 1.4 최장 일치와 기본 경로

R1의 정적 경로는 서로 겹친다. `10.30.5.130`은 `10.30.0.0/16`에도, `10.30.4.0/22`(`10.30.4.0`~`10.30.7.255`)에도, `10.30.5.128/25`(`10.30.5.128`~`10.30.5.255`)에도 속한다. 목적지에 맞는 경로가 여럿이면 라우터는 접두사 길이가 가장 긴 경로를 쓴다. 이 규칙을 최장 일치(longest prefix match)라 한다[2]. 접두사가 길수록 덮는 범위가 좁고 목적지를 더 구체적으로 가리킨다. 표에 적힌 순서나 넣은 순서는 선택에 영향이 없다.

**C1-13.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.30.5.130
```
- 목적: 세 경로가 겹치는 목적지에서 어느 경로가 쓰이는지 본다.

```
Routing entry for 10.30.5.128/25
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.10, via Serial0/1/0
```

후보 `/16`, `/22`, `/25` 가운데 `/25`가 골라져 R4(`10.255.0.10`)로 간다. C1-08의 `10.30.6.20`은 `/16`과 `/22`에만 속하므로 `/22`(R3)였다.

기본 경로(default route) `0.0.0.0/0`은 접두사 길이가 0이다. 0비트를 비교하므로 모든 주소에 맞고, 최장 일치에서는 늘 가장 짧은 후보이다. 다른 경로가 하나도 맞지 않을 때만 쓰인다. 기본 경로가 있으면 `Gateway of last resort is <다음 홉> to network 0.0.0.0` 줄이 생기고 그 경로에 `*`(candidate default)가 붙는다. NA 5장 5.5에서 CORE1에 넣은 `ip route 0.0.0.0 0.0.0.0 10.255.0.1`이 이 경로이다.

R1의 경로 넷과 실습 1-1 과제 창의 목적지 다섯 개를 겹쳐 그리면 도식 1-4가 된다. 넓은 범위 안에 좁은 범위가 들어 있고 목적지는 자기를 덮는 가장 안쪽 범위의 경로를 쓴다.

![도식 1-4](images/ch01/diagram-01-04.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-04.mmd -->

**도식 1-4.** R1의 겹치는 경로와 목적지. 점선은 목적지가 쓰는 경로이다. `10.30.100.10`은 실습 1-1의 4단계 전까지 `10.30.0.0/16`을 쓴다.

**표 1-3.** 목적지별 후보 경로와 선택(실습 1-1 1단계에서 확인).

| 목적지 | 맞는 경로 | 고른 경로 | 다음 홉 |
|---|---|---|---|
| `10.30.5.130` | `/0`, `/16`, `/22`, `/25` | `10.30.5.128/25` | `10.255.0.10`(R4) |
| `10.30.6.20` | `/0`, `/16`, `/22` | `10.30.4.0/22` | `10.255.0.6`(R3) |
| `10.30.9.9` | `/0`, `/16` | `10.30.0.0/16` | `10.255.0.2`(R2) |
| `198.51.100.10` | `/0` | `0.0.0.0/0` | `10.255.0.2`(R2) |
| `10.30.100.10` | `/0`, `/16` | `10.30.0.0/16` | `10.255.0.2`(R2) |

## 1.5 갈 때 경로와 올 때 경로, 같은 비용 경로

### 두 방향은 따로 정해진다

ping이 성공하려면 에코 요청이 목적지에 닿고 에코 응답이 출발지로 돌아와야 한다. 요청은 목적지 주소로, 응답은 원래 출발지 주소로 라우팅 표를 찾는다. 1.1에서 본 홉마다의 결정은 방향마다 따로 일어난다. 갈 때 지난 라우터가 돌아올 때 경로를 알고 있다는 보장은 없다. 통신 실패를 조사할 때는 갈 때 경로(목적지 쪽 라우터들의 표에 목적지가 있는가)와 올 때 경로(출발지 쪽 라우터들의 표에 출발지가 있는가)를 나눠 확인한다.

PC의 ping 결과로 두 경우를 구별할 수 있다. 갈 때 경로가 없는 라우터는 요청을 버리고 ICMP 목적지 도달 불가를 출발지에 돌려보내 `Reply from <라우터 주소>: Destination host unreachable.`가 나온다. 올 때 경로가 없으면 응답이 중간에서 버려지고 알림도 돌아오지 않아 `Request timed out.`이 나온다. `traceroute`(라우터)와 `tracert`(PC)는 TTL을 1부터 늘리며 보낸 패킷에 대해 라우터가 돌려보내는 ICMP 시간 초과로 지나는 라우터를 한 줄씩 보인다. 시간 초과 메시지도 돌아오는 경로가 있어야 도착한다.

### 같은 비용 경로

같은 목적지에 관리 거리와 메트릭이 같은 경로가 둘 이상 있으면 라우터는 둘 다 표에 올리고 트래픽을 나눠 보낸다. 이를 같은 비용 경로(ECMP, Equal-Cost Multi-Path)라 한다[5]. 정적 경로는 같은 목적지에 다음 홉만 다른 `ip route` 줄을 두 번 넣으면 같은 비용 경로가 된다. 라우터는 패킷마다 번갈아 보내지 않고 출발지·목적지 주소로 계산한 값으로 다음 홉 하나를 고른다. 주소가 같은 패킷의 묶음(흐름)은 늘 같은 다음 홉으로 가므로 순서가 뒤바뀌지 않는다. NA 7장 7.5의 EtherChannel 해시와 같은 원리이다.

### 실습 1-1. 라우팅 표 읽기와 최장 일치 (약 30분)

- 목표: 목적지별 다음 홉을 예측해 확인하고, PC-R1 → PC-R3 ping 실패의 원인을 갈 때·올 때로 나눠 찾아 고친 뒤, 서버 대역에 같은 비용 경로 두 개를 넣는다.
- 랩: `NB 1-1 — 라우팅 표 읽기와 최장 일치`(1.1에서 연 상태에서 이어서)
- 예제: `examples/ch01/`

과제 창의 조건은 R1의 기존 경로 네 개를 지우거나 바꾸지 않는 것이다. SRV의 기본 게이트웨이는 R3(`10.30.100.2`)이다.

1. 표 1-3의 「고른 경로」 칸을 먼저 손으로 채운 뒤 R1에서 확인한다. `10.30.5.130`·`10.30.6.20`은 C1-13·C1-08에서 보았다.

**C1-14.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.30.9.9
R1# show ip route 198.51.100.10
R1# show ip route 10.30.100.10
```
- 목적: 나머지 세 목적지의 예측을 확인한다.

```
Routing entry for 10.30.0.0/16
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
% Network not in table
Routing entry for 10.30.0.0/16
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
```

`198.51.100.10`에는 `% Network not in table`이 나왔다. `show ip route <주소>`는 기본 경로 말고 그 주소에 맞는 경로가 없으면 이렇게 답한다. 실제로는 기본 경로로 전달된다. 기본 경로는 주소 `0.0.0.0`으로 따로 본다.

**C1-15.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 0.0.0.0
```
- 목적: `198.51.100.10`이 쓰는 기본 경로의 다음 홉을 확인한다.

```
Routing entry for 0.0.0.0/0
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
```

2. 증상을 기록한다.

**C1-16.** PC-R1 명령 프롬프트
```cmd
C:\> ping 10.30.4.10
```
- 목적: 보고된 증상을 재현한다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

결과는 `Request timed out.`뿐이다. 어느 라우터도 「경로 없음」을 알려 오지 않았다. 올 때 경로를 먼저 의심한다.

**C1-17.** PC-R1 명령 프롬프트
```cmd
C:\> tracert 10.30.4.10
```
- 목적: 응답이 어디까지 돌아오는지 본다.

```
Tracing route to 10.30.4.10 over a maximum of 30 hops:

  1   0 ms      0 ms      0 ms      10.20.10.1
  2   *         *         *         Request timed out.
  3   *         *         *         Request timed out.
...
Trace complete.
```

1번 줄은 R1이 보낸 시간 초과이다. 2번 줄부터 30번 줄까지 응답이 없다. 2번째 홉(R3)이 보낸 시간 초과가 PC-R1까지 돌아오지 못했다.

3. 갈 때 경로를 확인한다. R1이 직접 traceroute를 보내면 출발지 주소는 R1이 패킷을 내보내는 인터페이스의 주소(`10.255.0.5`)가 된다.

**C1-18.** R1 콘솔, 특권 EXEC 모드
```ios
R1# traceroute 10.30.4.10
```
- 목적: R1에서 PC-R3까지 갈 때 경로가 이어지는지 본다.

```
Type escape sequence to abort.
Tracing the route to 10.30.4.10
VRF info: (vrf in name/id, vrf out name/id)
  1 10.255.0.6 0 msec 0 msec 0 msec
  2 10.30.4.10 0 msec 0 msec 0 msec
```

R1 → R3 → PC-R3이 끝까지 보인다. 출발지 `10.255.0.5`는 R3에 직접 붙은 대역이라 R3이 답할 수 있다. 갈 때 경로는 정상이고 문제는 출발지가 `10.20.10.10`일 때의 올 때 경로이다.

4. 올 때 경로를 확인한다.

**C1-19.** R3 콘솔
```ios
R3> enable
R3# show ip route
```
- 목적: R3이 PC-R1 쪽 LAN `10.20.10.0/24`를 아는지 본다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 6 subnets, 3 masks
C       10.30.4.0/24 is directly connected, GigabitEthernet0/1
L       10.30.4.1/32 is directly connected, GigabitEthernet0/1
C       10.30.100.0/24 is directly connected, GigabitEthernet0/2
L       10.30.100.2/32 is directly connected, GigabitEthernet0/2
C       10.255.0.4/30 is directly connected, GigabitEthernet0/0
L       10.255.0.6/32 is directly connected, GigabitEthernet0/0
```

R3에는 연결 경로 셋뿐이고 기본 경로도 없다(`Gateway of last resort is not set`). `10.20.10.10`으로 가는 응답에 맞는 경로가 없다. 시뮬레이션 모드로 응답이 버려지는 지점을 확인한다. 「시뮬레이션」을 켜고 PC-R1에서 친다.

**C1-20.** PC-R1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.30.4.10
```
- 목적: 에코 요청과 에코 응답이 각각 어디까지 가는지 이벤트로 본다.

```
Request timed out.
...
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 목록에서 6번 줄을 누른다.

![화면 1-3](images/ch01/screen-01-03.png)

**화면 1-3.** 요청은 4번 이벤트에서 PC-R3에 도착했고, 응답은 6번 이벤트에서 R3이 버렸다. 「장비 안 결정」에 `라우팅 표에 10.20.10.10 경로 없음`이 있다.
<!-- 촬영: nb-01a 처음 상태, pre로 PC-R1 ping 10.30.4.10, 시뮬레이션 켬, PC-R1 ping -n 1 10.30.4.10, 이벤트 6번 선택. shots/ch01.json 01-03 -->

1~4번 이벤트가 갈 때(PC-R1 → R1 → R3 → PC-R3), 5·6번이 올 때이다. R3은 응답을 버리고 ICMP 목적지 도달 불가를 보내려 하지만 그 메시지도 `10.20.10.10`으로 가야 해서 보낼 곳이 없다. PC-R1에는 아무것도 돌아오지 않아 `Request timed out.`이 된다. 원인은 R3의 올 때 경로이다. 「시뮬레이션」을 다시 눌러 끈다.

5. 조치: R3에 `10.20.10.0/24`를 R1(`10.255.0.5`)로 보내는 경로를 넣는다.

**C1-21.** R3 콘솔, 특권 EXEC 모드
```ios
R3# configure terminal
R3(config)# ip route 10.20.10.0 255.255.255.0 10.255.0.5
R3(config)# end
R3# show ip route static
```
- 목적: 돌아오는 경로를 넣고 표에 올랐는지 본다.

```
R3(config)#ip route 10.20.10.0 255.255.255.0 10.255.0.5
R3(config)#end
%SYS-5-CONFIG_I: Configured from console by console
R3#show ip route static
     10.0.0.0/24 is subnetted, 1 subnets
S       10.20.10.0/24 [1/0] via 10.255.0.5
```

머리 줄이 `is subnetted, 1 subnets`이다. 이 묶음 안의 경로가 모두 같은 마스크(`/24`)이면 `variably`가 빠진다.

6. 재발 확인을 양방향으로 한다.

**C1-22.** PC-R1 명령 프롬프트
```cmd
C:\> ping 10.30.4.10
```
- 목적: 갈 때·올 때가 모두 이어졌는지 본다.

```
Reply from 10.30.4.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C1-23.** PC-R3 명령 프롬프트
```cmd
C:\> ping 10.20.10.10
```
- 목적: 반대 방향에서도 확인한다.

```
Reply from 10.20.10.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

7. 서버 대역으로 가는 길을 본다. 표 1-3에서 `10.30.100.10`은 `10.30.0.0/16`을 써 R2로 간다. 서버 대역은 R3·R4 뒤에 있다.

**C1-24.** PC-R1 명령 프롬프트
```cmd
C:\> tracert 10.30.100.10
```
- 목적: 서버 대역 경로가 없을 때 패킷이 어디로 가는지 본다.

```
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.2
  3   0 ms      0 ms      0 ms      10.255.0.1
  4   0 ms      0 ms      0 ms      10.255.0.2
  5   0 ms      0 ms      0 ms      10.255.0.1
...
 30   0 ms      0 ms      0 ms      10.255.0.2
```

R1(`10.255.0.1`)과 R2(`10.255.0.2`)가 번갈아 나온다. R1은 요약 경로 `10.30.0.0/16`으로 R2에 보내고, R2에는 `10.30.100.0/24`가 없어 기본 경로로 R1에 돌려보낸다. 패킷은 두 라우터 사이를 돌다가 TTL이 0이 되어 버려진다. 요약 경로나 기본 경로가 실제로 그 뒤에 없는 대역까지 덮으면 이런 라우팅 고리가 생긴다. 더 긴 접두사의 경로를 넣으면 최장 일치로 고리가 끊긴다.

8. 조치: R1에 `10.30.100.0/24`를 R3·R4 두 다음 홉으로 넣는다.

**C1-25.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip route 10.30.100.0 255.255.255.0 10.255.0.6
R1(config)# ip route 10.30.100.0 255.255.255.0 10.255.0.10
R1(config)# end
R1# show ip route static
```
- 목적: 같은 목적지에 다음 홉이 다른 경로 두 줄을 넣고 표에 어떻게 오르는지 본다.

```
     10.0.0.0/8 is variably subnetted, 4 subnets, 4 masks
S       10.30.0.0/16 [1/0] via 10.255.0.2
S       10.30.4.0/22 [1/0] via 10.255.0.6
S       10.30.5.128/25 [1/0] via 10.255.0.10
S       10.30.100.0/24 [1/0] via 10.255.0.6
                       [1/0] via 10.255.0.10
S*      0.0.0.0/0 [1/0] via 10.255.0.2
```

`10.30.100.0/24` 경로 하나에 `[1/0] via` 줄이 두 개 붙었다. 관리 거리·메트릭이 같아 두 다음 홉이 모두 표에 올랐다.

**C1-26.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.30.100.10
```
- 목적: 서버 주소에 쓰이는 경로와 다음 홉 수를 본다.

```
Routing entry for 10.30.100.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.6, via GigabitEthernet0/2
  * 10.255.0.10, via Serial0/1/0
```

![화면 1-4](images/ch01/screen-01-04.png)

**화면 1-4.** R1의 `show ip route 10.30.100.10`. 설명 블록이 두 개이다. R4 쪽은 직렬 회선 Se0/1/0으로 나간다.
<!-- 촬영: nb-01a 정답 적용 뒤 R1 show ip route 10.30.100.10(C1-26과 같은 출력). shots/ch01.json 01-04 -->

`Routing entry for 10.30.100.0/24`로 C1-14에서 `/16`이던 선택이 `/24`로 바뀌었다. 설명 블록 두 줄이 다음 홉 두 개이다.

**C1-27.** PC-R1 명령 프롬프트
```cmd
C:\> ping 10.30.100.10
C:\> tracert 10.30.100.10
```
- 목적: 서버까지 통신되는지, 이 흐름이 어느 다음 홉을 쓰는지 본다.

```
Request timed out.
Reply from 10.30.100.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
...
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.6
  3   0 ms      0 ms      0 ms      10.30.100.10
```

PC-R1 → SRV 흐름은 R3(`10.255.0.6`)으로 갔다. SRV의 응답은 기본 게이트웨이 R3을 거쳐 5단계에서 넣은 경로로 돌아온다. 출발지·목적지가 다른 흐름은 R4 쪽으로 갈 수 있다. 흐름마다 다음 홉이 갈리는 모습은 실습 1-4(1.8)에서 본다.

「채점」을 누르면 8개 항목이 통과하고 `15 / 15점 (100%)`이 나온다.

#### 결과가 다를 때

- C1-22가 여전히 `Request timed out.`이다: R3의 경로 다음 홉을 `10.255.0.1`(R2 쪽 주소)로 넣지 않았는지 `show ip route static`으로 본다. R3에서 다음 홉은 자기 Gi0/0과 같은 대역의 `10.255.0.5`여야 한다. 다음 홉을 찾지 못한 경로는 running-config에만 있고 표에는 없다.
- `show ip route 10.30.100.10`에 설명 블록이 하나뿐이다: 두 번째 `ip route` 줄의 다음 홉이 첫 줄과 같은지 `show running-config | include ip route`로 본다.
- PC-R1 → SRV만 실패한다: R3에 넣은 경로가 `10.20.10.0/24`인지 확인한다. SRV의 응답은 R3을 거쳐 돌아온다.
- 채점의 「R1의 기존 경로 네 개 유지」가 실패한다: 기존 경로를 지웠다가 다시 넣으면서 마스크를 바꾸지 않았는지 C1-12의 네 줄과 비교한다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch01/`의 `C1-21-R3.txt`·`C1-25-R1.txt`를 붙여 넣는다.

## 1.6 직렬 회선, 요약 정적 경로, 끝 라우터의 기본 경로

### 직렬 회선과 clock rate

본사와 부산 물류센터의 예비 회선은 직렬(serial) 회선이다. 직렬 회선은 비트를 하나의 선으로 차례로 보내는 WAN 회선이고, 송신과 수신 양쪽이 같은 박자(클록)에 맞춰야 비트를 구별할 수 있다. 클록을 내는 쪽을 DCE(Data Circuit-terminating Equipment), 클록을 받는 쪽을 DTE(Data Terminal Equipment)라 한다. 실제 회선에서는 통신사의 모뎀 장비(CSU/DSU)가 DCE이고 라우터는 DTE이다. 실습실에서 라우터 두 대를 직렬 케이블로 직접 이으면 케이블의 DCE 쪽 끝이 꽂힌 라우터가 클록을 내야 한다. 그 라우터의 인터페이스에 `clock rate <비트/초>`를 넣는다. 어느 쪽이 DCE인지는 `show controllers serial <번호>`로 확인한다. nb-01b에서는 HQ 쪽이 DCE이다. 직렬 회선의 캡슐화(HDLC·PPP)와 인증은 8장에서 다룬다.

### 요약 정적 경로

부산 물류센터에는 LAN이 둘이다. 설비망 `10.30.200.0/24`와 사무 LAN `10.30.30.0/24`이다. 두 대역을 경로 두 줄로 넣을 수도 있다. 누리마켓 주소 계획(SERIES 5절)에서 부산 사이트의 모든 대역은 `10.30.0.0/16` 안에 있다. NA 3장 3.6에서 계산한 대로 이 `/16` 하나가 부산의 모든 VLAN을 덮고 본사 `10.20.0.0/16`과 겹치지 않는다. 그래서 HQ에는 `10.30.0.0/16` 한 줄로 부산 전체를 가리킨다. 여러 경로를 덮는 짧은 접두사 하나로 넣은 정적 경로를 요약 정적 경로라 한다. 부산에 LAN이 늘어도 HQ의 경로는 바꾸지 않아도 된다.

요약 경로는 실습 1-1의 C1-24에서 본 고리를 만들 수 있다. HQ가 `10.30.0.0/16`을 DC로 보내고 DC에 그 안의 어떤 대역이 없으면, DC는 그 패킷을 기본 경로로 HQ에 돌려보낸다. 부산에 없는 대역은 쓰지 않는다는 주소 규칙이 요약의 전제이다.

### 끝 라우터의 기본 경로

DC는 바깥으로 나가는 길이 HQ 쪽 하나뿐이다(예비 회선도 HQ로 간다). 본사 대역, ISP, 인터넷 어디로 가든 다음 홉은 HQ이다. 이런 끝 라우터(stub router)에는 목적지를 하나씩 넣지 않고 기본 경로 한 줄을 넣는다. HQ는 사정이 다르다. 부산 쪽과 ISP 쪽 두 방향이 있으므로 부산은 요약 경로로, 나머지는 ISP 쪽 기본 경로로 보낸다(도식 1-5).

![도식 1-5](images/ch01/diagram-01-05.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-05.mmd -->

**도식 1-5.** nb-01b의 경로 방향. HQ는 요약 경로와 기본 경로, DC는 기본 경로 하나를 쓴다.

**표 1-4.** nb-01b의 경로 계획(실습 1-2·1-3).

| 장비 | 목적지 | 다음 홉 | 관리 거리 | 넣는 곳 |
|---|---|---|---|---|
| HQ | `10.30.0.0/16` | `10.255.0.2`(주 회선) | 1 | 실습 1-2 |
| HQ | `0.0.0.0/0` | `203.0.113.1`(ISP) | 1 | 실습 1-2 |
| DC | `0.0.0.0/0` | `10.255.0.1`(주 회선) | 1 | 실습 1-2 |
| HQ | `10.30.0.0/16` | `10.255.0.6`(예비 회선) | 20 | 실습 1-3 |
| DC | `0.0.0.0/0` | `10.255.0.5`(예비 회선) | 20 | 실습 1-3 |

### 실습 1-2. 직렬 회선과 요약·기본 경로 (약 25분)

- 목표: HQ–DC 예비 직렬 회선을 올리고, 요약 정적 경로와 기본 경로로 본사·부산·인터넷 사이를 통신시킨다.
- 랩: `NB 1-2 — 정적 경로와 플로팅 백업 경로`(1.2에서 연 상태에서 이어서. 랩을 다시 불러와도 된다)
- 예제: `examples/ch01/`

PC는 PC-HQ `10.20.10.10`(본사), PC-WH `10.30.200.10`(설비망), PC-OF `10.30.30.10`(사무 LAN)이고 게이트웨이는 각 LAN의 `.1`이다. 인터넷 서버 WEB은 `198.51.100.10`이다. ISP 라우터는 통신사 장비이므로 고치지 않는다.

1. HQ의 직렬 인터페이스에 주소와 클록을 넣는다.

**C1-28.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface Serial0/1/0
HQ(config-if)# ip address 10.255.0.5 255.255.255.252
HQ(config-if)# clock rate 128000
HQ(config-if)# no shutdown
HQ(config-if)# end
HQ# show ip interface brief
```
- 목적: DCE 쪽 직렬 인터페이스를 켠다. `clock rate 128000`은 초당 128,000비트의 클록을 낸다는 뜻이다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.20.10.1      YES manual up                    up
GigabitEthernet0/1     10.255.0.1      YES manual up                    up
GigabitEthernet0/2     203.0.113.2     YES manual up                    up
Serial0/1/0            10.255.0.5      YES manual down                  down
Serial0/1/1            unassigned      YES unset  administratively down down
```

Se0/1/0이 `down down`이다. `administratively`가 없으므로 `no shutdown`은 들어갔고 상대 DC 쪽이 아직 꺼져 있다.

2. DC 쪽을 켠다.

**C1-29.** DC 콘솔
```ios
DC> enable
DC# configure terminal
DC(config)# interface Serial0/1/0
DC(config-if)# ip address 10.255.0.6 255.255.255.252
DC(config-if)# no shutdown
DC(config-if)# end
DC# show ip interface brief
```
- 목적: DTE 쪽 직렬 인터페이스를 켜고 회선이 올라오는지 본다. DTE에는 `clock rate`를 넣지 않는다.

```
Serial0/1/0            10.255.0.6      YES manual up                    up
```

3. 어느 쪽이 클록을 내는지와 회선 양 끝 통신을 확인한다.

**C1-30.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show controllers serial 0/1/0
HQ# ping 10.255.0.6
```
- 목적: HQ가 DCE인지와 예비 회선 너머 DC 주소에 닿는지 본다.

```
Interface Serial0/1/0
Hardware is PowerQUICC MPC860
DCE V.35, clock rate 128000
...
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

**C1-31.** DC 콘솔, 특권 EXEC 모드
```ios
DC# show controllers serial 0/1/0
```
- 목적: 반대편이 DTE로 클록을 받는지 본다.

```
Interface Serial0/1/0
Hardware is PowerQUICC MPC860
DTE V.35 TX and RX clocks detected
```

HQ는 `DCE V.35, clock rate 128000`, DC는 `DTE V.35 TX and RX clocks detected`이다. V.35는 케이블 규격 이름이다. 라우터의 ping은 5개를 보내고 `!` 하나가 응답 하나이다.

4. HQ에 부산 요약 경로를 넣는다.

**C1-32.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip route 10.30.0.0 255.255.0.0 10.255.0.2
HQ(config)# end
HQ# show ip route static
HQ# show ip route 10.30.200.10
```
- 목적: 부산 대역 전체를 주 회선의 DC 주소로 보내는 경로를 넣고 설비망 PC 주소에 쓰이는지 본다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.30.0.0/16 [1/0] via 10.255.0.2
HQ#show ip route 10.30.200.10
Routing entry for 10.30.0.0/16
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/1
```

5. PC-HQ에서 설비망 PC로 ping 한다.

**C1-33.** PC-HQ 명령 프롬프트
```cmd
C:\> ping 10.30.200.10
```
- 목적: HQ에 경로를 넣은 것만으로 통신되는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

**C1-34.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# ping 10.30.200.10
```
- 목적: 같은 목적지에 HQ에서 보내면 어떻게 되는지 비교한다.

```
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

HQ의 ping은 성공하고 PC-HQ의 ping은 `Request timed out.`이다. HQ의 ping은 출발지가 출구 인터페이스 주소 `10.255.0.1`이고 이 대역은 DC에 직접 붙어 있다. PC-HQ의 출발지 `10.20.10.10`은 DC가 모른다. 실습 1-1과 같은 올 때 경로 문제이다.

**C1-35.** DC 콘솔, 특권 EXEC 모드
```ios
DC# show ip route
```
- 목적: DC의 표에 본사 LAN과 기본 경로가 있는지 본다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 8 subnets, 3 masks
C       10.30.30.0/24 is directly connected, GigabitEthernet0/2
L       10.30.30.1/32 is directly connected, GigabitEthernet0/2
C       10.30.200.0/24 is directly connected, GigabitEthernet0/0
L       10.30.200.1/32 is directly connected, GigabitEthernet0/0
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.2/32 is directly connected, GigabitEthernet0/1
C       10.255.0.4/30 is directly connected, Serial0/1/0
L       10.255.0.6/32 is directly connected, Serial0/1/0
```

6. DC에 HQ 쪽 기본 경로를 넣는다.

**C1-36.** DC 콘솔, 특권 EXEC 모드
```ios
DC# configure terminal
DC(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.1
DC(config)# end
DC# show ip route static
```
- 목적: 끝 라우터 DC의 모든 바깥 목적지를 주 회선의 HQ 주소로 보낸다.

```
S*      0.0.0.0/0 [1/0] via 10.255.0.1
```

**C1-37.** PC-HQ 명령 프롬프트
```cmd
C:\> ping 10.30.200.10
C:\> tracert 10.30.200.10
```
- 목적: 양방향 경로가 갖춰진 뒤 통신과 지나는 라우터를 본다.

```
Reply from 10.30.200.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.2
  3   0 ms      0 ms      0 ms      10.30.200.10
```

**C1-38.** PC-OF 명령 프롬프트
```cmd
C:\> ping 10.20.10.10
```
- 목적: 부산 사무 LAN에서 본사로 가는 방향을 확인한다. 이 방향은 DC의 기본 경로와 HQ의 요약 경로를 차례로 쓴다.

```
Reply from 10.20.10.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

7. 부산에서 인터넷으로 가는 길을 본다.

**C1-39.** PC-WH 명령 프롬프트
```cmd
C:\> ping 198.51.100.10
```
- 목적: HQ에 기본 경로가 없을 때 인터넷 서버로 가는 패킷이 어디서 멈추는지 본다.

```
Reply from 10.255.0.1: Destination host unreachable.
Reply from 10.255.0.1: Destination host unreachable.
Reply from 10.255.0.1: Destination host unreachable.
Reply from 10.255.0.1: Destination host unreachable.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`Destination host unreachable`을 보낸 곳이 `10.255.0.1`(HQ Gi0/1)이다. DC는 기본 경로로 HQ에 넘겼고, HQ의 표에는 `198.51.100.10`에 맞는 경로가 없다. 이번에는 갈 때 경로 문제이다.

8. HQ에 ISP 쪽 기본 경로를 넣는다.

**C1-40.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
HQ(config)# end
HQ# show ip route
```
- 목적: 부산 이외의 모든 목적지를 ISP로 보내고 라우팅 표 전체를 다시 읽는다.

```
Gateway of last resort is 203.0.113.1 to network 0.0.0.0

     10.0.0.0/8 is variably subnetted, 7 subnets, 4 masks
C       10.20.10.0/24 is directly connected, GigabitEthernet0/0
L       10.20.10.1/32 is directly connected, GigabitEthernet0/0
S       10.30.0.0/16 [1/0] via 10.255.0.2
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.1/32 is directly connected, GigabitEthernet0/1
C       10.255.0.4/30 is directly connected, Serial0/1/0
L       10.255.0.5/32 is directly connected, Serial0/1/0
     203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/2
L       203.0.113.2/32 is directly connected, GigabitEthernet0/2
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

`Gateway of last resort is 203.0.113.1 to network 0.0.0.0` 줄이 생겼다. C1-04와 비교하면 예비 회선의 `C`·`L` 한 쌍, 요약 경로, 기본 경로가 늘었다. HQ는 부산 대역을 `/16`으로, 본사 LAN과 회선 대역을 연결 경로로, 나머지 모두를 기본 경로로 처리한다.

**C1-41.** PC-WH 명령 프롬프트
```cmd
C:\> ping 198.51.100.10
C:\> tracert 198.51.100.10
```
- 목적: 부산 설비망에서 인터넷 서버까지 통신과 경로를 본다.

```
Request timed out.
Request timed out.
Reply from 198.51.100.10: bytes=32 time<1ms TTL=125
...
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
...
  1   0 ms      0 ms      0 ms      10.30.200.1
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   0 ms      0 ms      0 ms      203.0.113.1
  4   0 ms      0 ms      0 ms      198.51.100.10
```

앞 두 요청은 HQ와 ISP가 ARP를 처리하는 동안 버려졌다. `TTL=125`는 라우터 세 대(DC, HQ, ISP)를 지났다는 뜻이다. ISP에는 `10.0.0.0/8`을 HQ로 보내는 경로가 이미 들어 있어 응답이 돌아온다(누리마켓 랩의 ISP1은 이 경로가 없다. 1.8).

「채점」을 누르면 11개 항목 가운데 9개가 통과하고 `15 / 19점`이 나온다. 실패한 두 항목은 플로팅 경로이고 실습 1-3에서 넣는다.

#### 결과가 다를 때

- Se0/1/0이 양쪽에서 `down down`이다: 한쪽에 `no shutdown`이 빠졌다. `show ip interface brief`에서 `administratively down`인 쪽을 찾는다.
- C1-37이 여전히 `Request timed out.`이다: DC의 기본 경로 다음 홉을 확인한다. `10.255.0.1`(HQ Gi0/1)이어야 한다. DC 자기 주소 `10.255.0.2`를 넣으면 `%Invalid next hop address (it's this router)`로 거부되고 설정에 들어가지 않는다.
- PC-WH → WEB이 HQ에서 `Destination host unreachable`이다: HQ의 기본 경로가 없다(C1-39 상태). `show ip route`에 `Gateway of last resort`가 나오는지 본다.

#### 원상복구

실습 1-3으로 이어서 한다.

## 1.7 관리 거리와 플로팅 경로

### 관리 거리

같은 목적지 접두사에 출처가 다른 경로가 둘 있을 수 있다. 정적 경로와 OSPF가 같은 대역을 알려 주는 경우이다. 라우터는 이 가운데 하나만 표에 올린다. 그 기준이 관리 거리(administrative distance, AD)이다. 관리 거리는 경로 출처의 신뢰도를 0~255의 숫자로 나타내고 작을수록 우선한다. 255는 믿지 않는 출처라 표에 오르지 않는다[4].

**표 1-5.** IOS의 기본 관리 거리(Cisco 「Understand Administrative Distance」[4]).

| 경로 출처 | 관리 거리 | 이 책에서 |
|---|---|---|
| 연결 경로 | 0 | 1장 |
| 정적 경로 | 1 | 1장 |
| eBGP | 20 | NC 5장 |
| EIGRP 내부 | 90 | NC 3장 |
| OSPF | 110 | 3장 |
| RIP | 120 | 2장 |
| EIGRP 외부 | 170 | NC 3장 |
| iBGP | 200 | NC 5장 |
| 알 수 없음 | 255 | 표에 오르지 않음 |

관리 거리와 메트릭은 비교하는 대상이 다르다. 관리 거리는 출처가 다른 경로 사이에서 먼저 비교한다. 메트릭은 같은 출처(같은 라우팅 프로토콜)가 낸 경로 사이에서 길의 비용을 비교한다. OSPF 경로의 메트릭이 RIP 경로보다 크더라도 관리 거리 110이 120보다 작으므로 OSPF 경로가 오른다. 관리 거리를 비교하는 대상은 접두사가 같은 경로끼리이다. `/24`와 `/16`은 서로 다른 목적지로 보고 둘 다 표에 오른 뒤 최장 일치(1.4)가 고른다.

### 플로팅 정적 경로

정적 경로의 관리 거리는 `ip route` 끝에 숫자로 바꿀 수 있다. 주 경로(관리 거리 1)와 같은 목적지에 관리 거리를 크게 준 예비 경로를 넣으면, 평소에는 주 경로가 이겨 예비 경로가 표에 오르지 않는다. 주 경로가 표에서 빠지면 예비 경로가 올라온다. 평소에는 설정에만 있고 필요할 때 표에 떠오른다고 해서 플로팅 정적 경로(floating static route)라 한다. 주 경로가 빠지는 조건은 1.2·1.3에서 본 것이다. 출구 인터페이스가 내려가거나 다음 홉을 찾을 수 없게 되면 정적 경로는 표에서 빠진다.

예비 경로의 관리 거리는 주 경로보다 커야 하고, 나중에 동적 라우팅을 함께 쓸 계획이면 그 프로토콜과의 관계도 정한다. 20은 정적 경로(1)보다 크고 OSPF(110)보다 작다. OSPF를 켜도 이 예비 경로가 OSPF 경로보다 우선한다는 뜻이다. 3장에서 정적 경로를 OSPF로 바꿀 때 이 값을 다시 본다.

### 실습 1-3. 플로팅 경로와 넘김 시험 (약 20분)

- 목표: 예비 회선 쪽에 관리 거리 20의 플로팅 경로를 넣고, 주 회선을 내려 넘김이 일어나는지 시험한다. 넘어가지 않으면 원인을 찾아 고친다.
- 랩: `NB 1-2 — 정적 경로와 플로팅 백업 경로`(실습 1-2에 이어서)
- 예제: `examples/ch01/`

1. HQ에 예비 회선 쪽 요약 경로를 관리 거리 20으로 넣는다.

**C1-42.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip route 10.30.0.0 255.255.0.0 10.255.0.6 20
HQ(config)# end
HQ# show ip route static
HQ# show running-config | include ip route
```
- 목적: 플로팅 경로를 넣고 표와 설정을 비교한다. 끝의 `20`이 관리 거리이다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.30.0.0/16 [1/0] via 10.255.0.2
S*      0.0.0.0/0 [1/0] via 203.0.113.1
HQ#show running-config | include ip route
ip route 10.30.0.0 255.255.0.0 10.255.0.2
ip route 10.30.0.0 255.255.0.0 10.255.0.6 20
ip route 0.0.0.0 0.0.0.0 203.0.113.1
```

running-config에는 `10.30.0.0` 줄이 두 개 있고 라우팅 표에는 `[1/0] via 10.255.0.2` 하나만 있다. 관리 거리 20의 경로는 1에게 져서 표에 오르지 않았다. 플로팅 경로가 `show ip route`에 보이지 않는 것은 정상이다. 플로팅 경로가 들어갔는지는 running-config로 확인한다.

2. DC에 예비 회선 쪽 기본 경로를 관리 거리 20으로 넣는다.

**C1-43.** DC 콘솔, 특권 EXEC 모드
```ios
DC# configure terminal
DC(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.5 20
DC(config)# end
DC# show ip route static
```
- 목적: 반대 방향의 플로팅 경로를 넣는다.

```
S*      0.0.0.0/0 [1/0] via 10.255.0.1
```

이 시점에 「채점」을 누르면 11개 항목이 모두 통과하고 `19 / 19점 (100%)`이 나온다. 채점은 주 회선이 살아 있는 상태만 본다. 넘김은 직접 시험한다.

3. 주 회선을 내린다.

**C1-44.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface GigabitEthernet0/1
HQ(config-if)# shutdown
HQ(config-if)# end
HQ# show ip route static
```
- 목적: 주 회선이 끊긴 상황을 만들고 요약 경로가 예비 회선으로 바뀌는지 본다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.30.0.0/16 [1/0] via 10.255.0.2
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

증상: 표에는 `[1/0] via 10.255.0.2`가 남아 있고 예상한 `[20/0] via 10.255.0.6`은 없다. 주 경로가 표에서 빠지지 않았다.

4. 가설은 「주 경로의 다음 홉을 아직 찾을 수 있다」이다. C1-05에서 Gi0/1을 내리면 `10.255.0.0/30` 연결 경로가 사라지는 것을 보았다. 그런데도 다음 홉을 찾았다면 다른 경로로 찾은 것이다.

**C1-45.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show ip route 10.30.200.10
```
- 목적: 주 경로가 지금 어느 출구를 쓰는지 본다.

```
Routing entry for 10.30.0.0/16
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/2
```

![화면 1-5](images/ch01/screen-01-05.png)

**화면 1-5.** 주 회선을 내린 뒤 HQ. 요약 경로는 `[1/0] via 10.255.0.2`로 남았고 출구가 Gi0/2(ISP 쪽)로 바뀌었다.
<!-- 촬영: nb-01b 정답 적용 뒤 apply로 HQ Gi0/1 shutdown, HQ show ip route static·show ip route 10.30.200.10(C1-44·C1-45와 같은 출력). shots/ch01.json 01-05 -->

출구가 `GigabitEthernet0/2`, ISP 쪽이다. 재귀 조회가 다음 홉 `10.255.0.2`를 기본 경로 `0.0.0.0/0`으로 찾았다.

**C1-46.** PC-HQ 명령 프롬프트
```cmd
C:\> tracert 10.30.200.10
```
- 목적: 이 상태에서 부산으로 가는 패킷이 실제로 어디로 가는지 본다.

```
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      203.0.113.1
  3   0 ms      0 ms      0 ms      203.0.113.2
  4   0 ms      0 ms      0 ms      203.0.113.1
...
 30   0 ms      0 ms      0 ms      203.0.113.1
```

부산행 패킷이 ISP(`203.0.113.1`)로 나갔다가 HQ(`203.0.113.2`)로 돌아오기를 되풀이한다. ISP는 `10.0.0.0/8`을 HQ로 돌려보내고 HQ는 다시 ISP로 보낸다. C1-24와 같은 라우팅 고리이다.

**C1-47.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# show ip route 10.255.0.2
HQ# show ip route 0.0.0.0
```
- 목적: 다음 홉 `10.255.0.2`에 맞는 경로가 기본 경로뿐인지 확인한다.

```
% Network not in table
Routing entry for 0.0.0.0/0
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 203.0.113.1, via GigabitEthernet0/2
```

`10.255.0.2`에 맞는 경로는 기본 경로밖에 없다(C1-14에서 본 `% Network not in table`의 뜻). 원인: 다음 홉만 적은 정적 경로는 다음 홉을 어떤 경로로든 찾을 수 있으면 표에 남는다. 기본 경로도 그 「어떤 경로」에 들어간다. 실제 IOS도 정적 경로의 다음 홉을 재귀 조회로 찾고, 다른 경로로 찾을 수 있는 한 주 경로를 남겨 플로팅 경로가 올라오지 않는 사례를 Cisco가 설명한다[3].

5. 조치: 주 경로에 출구 인터페이스와 다음 홉을 함께 적는다(표 1-2의 세 번째 형태). 출구를 적은 경로는 재귀 조회를 하지 않고 그 인터페이스가 내려가면 표에서 빠진다.

**C1-48.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# no ip route 10.30.0.0 255.255.0.0 10.255.0.2
HQ(config)# ip route 10.30.0.0 255.255.0.0 GigabitEthernet0/1 10.255.0.2
HQ(config)# end
HQ# show ip route static
HQ# show running-config | include ip route
```
- 목적: 주 경로를 출구·다음 홉 형식으로 바꾸고 플로팅 경로가 올라오는지 본다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.30.0.0/16 [20/0] via 10.255.0.6
S*      0.0.0.0/0 [1/0] via 203.0.113.1
HQ#show running-config | include ip route
ip route 0.0.0.0 0.0.0.0 203.0.113.1
ip route 10.30.0.0 255.255.0.0 10.255.0.6 20
ip route 10.30.0.0 255.255.0.0 GigabitEthernet0/1 10.255.0.2
```

![화면 1-6](images/ch01/screen-01-06.png)

**화면 1-6.** 주 경로를 고친 뒤 HQ. Gi0/1이 내려가 있으므로 요약 경로가 `[20/0] via 10.255.0.6`(예비 회선)이다.
<!-- 촬영: nb-01b 정답 적용 뒤 apply로 HQ Gi0/1 shutdown과 주 경로 교체, HQ show ip route static·show running-config | include ip route(C1-48과 같은 출력). shots/ch01.json 01-06 -->

Gi0/1이 내려가 있어 주 경로가 빠지고 관리 거리 20의 예비 경로가 올라왔다. running-config에는 세 줄이 모두 있다.

**C1-49.** PC-HQ 명령 프롬프트
```cmd
C:\> ping 10.30.200.10
C:\> tracert 10.30.200.10
```
- 목적: 예비 회선으로 통신되는지 본다.

```
Reply from 10.30.200.10: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.6
  3   0 ms      0 ms      0 ms      10.30.200.10
```

2번째 홉이 `10.255.0.6`(DC Se0/1/0)으로 바뀌었다. 돌아오는 방향은 DC의 기본 경로가 처리한다. DC의 주 기본 경로는 다음 홉 `10.255.0.1`을 찾을 경로가 같은 `0.0.0.0/0`뿐이라 실제 장비에서는 HQ와 같은 문제가 생기지 않는다. 시뮬레이터는 이 경우에도 `[1/0] via 10.255.0.1`을 표에 남겨 둔다(1.9). 누리마켓은 회선 이중화에 쓰는 주 경로를 양쪽 모두 출구·다음 홉 형식으로 쓰기로 정한다. 이 형식이면 실제 장비와 시뮬레이터의 결과가 같다.

6. DC의 주 기본 경로도 같은 형식으로 바꾼다.

**C1-50.** DC 콘솔, 특권 EXEC 모드
```ios
DC# configure terminal
DC(config)# no ip route 0.0.0.0 0.0.0.0 10.255.0.1
DC(config)# ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/1 10.255.0.1
DC(config)# end
DC# show ip route static
```
- 목적: DC의 주 기본 경로를 출구·다음 홉 형식으로 바꾸고 예비 경로가 올라오는지 본다.

```
S*      0.0.0.0/0 [20/0] via 10.255.0.5
```

**C1-51.** PC-WH 명령 프롬프트
```cmd
C:\> tracert 10.20.10.10
```
- 목적: 부산 → 본사 방향도 예비 회선을 쓰는지 본다.

```
  1   0 ms      0 ms      0 ms      10.30.200.1
  2   0 ms      0 ms      0 ms      10.255.0.5
  3   0 ms      0 ms      0 ms      10.20.10.10
```

7. 주 회선을 되살리고 되돌아오는지 본다.

**C1-52.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface GigabitEthernet0/1
HQ(config-if)# no shutdown
HQ(config-if)# end
HQ# show ip route static
```
- 목적: 주 회선이 돌아오면 주 경로가 다시 이기는지 본다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.30.0.0/16 [1/0] via 10.255.0.2
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

**C1-53.** DC 콘솔, 특권 EXEC 모드
```ios
DC# show ip route static
```
- 목적: DC도 주 회선으로 돌아왔는지 본다.

```
S*      0.0.0.0/0 [1/0] via 10.255.0.1
```

두 라우터 모두 `[1/0]` 주 경로로 돌아왔다. 출구·다음 홉 형식의 주 경로도 표에는 `[1/0] via 10.255.0.2`로 보인다(표 1-2). 「채점」을 누르면 11개 항목이 통과하고 `19 / 19점 (100%)`이 나온다. 채점의 「요약 경로가 주 회선을 사용」은 표의 이 줄을 보므로 주 경로의 형식을 바꿔도 통과한다.

#### 결과가 다를 때

- C1-42 뒤 `show ip route static`에 `[20/0]` 줄이 보인다: 주 경로가 표에 없다. 주 회선 Gi0/1 상태와 주 경로의 다음 홉(`10.255.0.2`)을 확인한다.
- C1-48 뒤에도 `[1/0] via 10.255.0.2`이다: `no ip route 10.30.0.0 255.255.0.0 10.255.0.2`가 빠져 다음 홉만 적은 옛 줄이 남아 있다. running-config에 `10.30.0.0` 줄이 세 개면 옛 줄을 지운다.
- 출구를 `GigabitEthernet0/2`로 잘못 적었다: 다음 홉 `10.255.0.2`는 Gi0/2 대역이 아니다. 시뮬레이터는 이 줄을 표에 올리지만 패킷은 ISP 쪽으로 나간다. 출구는 다음 홉과 같은 대역의 인터페이스(Gi0/1)를 적는다.
- 플로팅 경로의 관리 거리를 1로 넣었다(숫자를 빠뜨림): 두 줄이 같은 비용 경로가 되어 표에 다음 홉이 둘 보인다. 끝에 `20`을 붙여 다시 넣는다. 같은 목적지·다음 홉의 줄을 다시 넣으면 관리 거리만 바뀐다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch01/`의 `C1-28-HQ.txt`·`C1-29-DC.txt`를 붙여 넣는다. 두 파일에는 주 경로가 출구·다음 홉 형식으로 들어 있다.

## 1.8 누리마켓 경계 라우터

누리마켓 본사에 경계 라우터 `HQ-R1`이 들어왔다. `HQ-D1`과 `HQ-D2`는 각자 라우티드 포트(NA 5장 5.4) Gi0/1로 `HQ-R1`에 이어져 있고, `HQ-R1`의 Gi0/2는 통신사 `ISP1`에 이어져 있다(도식 1-6). 부서 VLAN의 게이트웨이는 `HQ-D1`의 SVI `.1`이다. `HQ-D2`도 같은 VLAN에 실주소 `.3`의 SVI를 두고 있다(7장에서 HSRP로 바꾼다).

![도식 1-6](images/ch01/diagram-01-06.png)
<!-- 도식 원본: diagrams/ch01/diagram-01-06.mmd -->

**도식 1-6.** nb-01c의 누리마켓 본사와 경계 라우터. `HQ-D1`·`HQ-D2`는 L3 스위치이다.

경로는 두 방향으로 넣는다. 분배 스위치는 본사 밖의 모든 목적지를 `HQ-R1`로 보내면 되므로 1.6의 DC와 같은 끝 장비이고 기본 경로 한 줄을 넣는다. `HQ-R1`은 본사 쪽에서 `10.20.0.0/16` 하나로 모든 부서 VLAN을 가리킨다(NA 3장 3.6). `HQ-R1`에서 본사로 가는 길은 `HQ-D1`과 `HQ-D2` 두 갈래이고, 두 분배 스위치 모두 모든 부서 VLAN에 SVI가 있어 어느 쪽으로 보내도 PC에 닿는다. 그래서 다음 홉이 다른 `10.20.0.0/16` 경로 두 줄을 넣어 같은 비용 경로로 둘 다 쓴다. 본사 밖은 `ISP1` 쪽 기본 경로로 보낸다.

### 실습 1-4. 누리마켓 경계 라우터 붙이기 (약 35분)

- 목표: 분배 스위치의 기본 경로, `HQ-R1`의 본사 요약 경로(같은 비용 경로 두 개)와 ISP1 쪽 기본 경로를 넣어 부서 PC가 `HQ-R1`의 바깥 주소까지 닿게 한다.
- 랩: `NB 1-3 — 누리마켓 경계 라우터 붙이기`
- 예제: `examples/ch01/`

`HQ-R1`에는 인터페이스 주소와 Loopback0(`10.0.20.1`)만 있다. `ISP1`과 인터넷 시험 서버 `INET`(`203.0.113.200`)은 통신사 장비이므로 고치지 않는다. 과제 창은 VLAN별 `/24` 경로를 넣지 말라고 한다.

1. 시작 상태를 기록한다.

**C1-54.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip route
```
- 목적: `HQ-R1`이 본사 부서 대역을 아는지 본다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 6 subnets, 2 masks
C       10.0.20.1/32 is directly connected, Loopback0
L       10.0.20.1/32 is directly connected, Loopback0
C       10.255.0.0/30 is directly connected, GigabitEthernet0/0
L       10.255.0.1/32 is directly connected, GigabitEthernet0/0
C       10.255.0.4/30 is directly connected, GigabitEthernet0/1
L       10.255.0.5/32 is directly connected, GigabitEthernet0/1
     203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/2
L       203.0.113.2/32 is directly connected, GigabitEthernet0/2
```

연결 경로뿐이다. 루프백은 마스크가 `/32`라 `C`와 `L`이 같은 접두사로 보인다.

**C1-55.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: 부서 PC에서 `HQ-R1` 바깥 주소로 가는 패킷이 어디서 멈추는지 본다.

```
Reply from 10.20.10.1: Destination host unreachable.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

게이트웨이 `HQ-D1`(`10.20.10.1`)이 「경로 없음」을 돌려보냈다. 갈 때 경로가 첫 홉에서 끊겼다.

2. 분배 스위치 두 대에 `HQ-R1` 쪽 기본 경로를 넣는다. L3 스위치도 `ip routing`이 켜져 있으면 라우터와 같은 `ip route` 명령을 쓴다.

**C1-56.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.1
HQ-D1(config)# end
HQ-D1# show ip route 0.0.0.0
```
- 목적: `HQ-D1`의 기본 경로가 라우티드 포트 Gi0/1 너머 `HQ-R1`을 가리키는지 본다.

```
Routing entry for 0.0.0.0/0
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.1, via GigabitEthernet0/1
```

**C1-57.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# configure terminal
HQ-D2(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.5
HQ-D2(config)# end
HQ-D2# show ip route 0.0.0.0
```
- 목적: `HQ-D2`도 자기 링크 너머 `HQ-R1` 주소(`10.255.0.5`)를 가리키게 한다.

```
Routing entry for 0.0.0.0/0
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.5, via GigabitEthernet0/1
```

다음 홉이 두 스위치에서 다르다. 같은 `HQ-R1`이라도 각 스위치와 같은 대역에 있는 `HQ-R1`의 주소를 적는다.

**C1-58.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: 갈 때 경로를 넣은 뒤의 결과를 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`Destination host unreachable`이 `Request timed out.`으로 바뀌었다. 요청은 `HQ-R1`에 닿았고 응답이 돌아오지 못한다. `HQ-R1`에는 `10.20.10.21`에 맞는 경로가 없다(C1-54).

3. `HQ-R1`에 본사 요약 경로를 다음 홉 두 개로 넣는다.

**C1-59.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# ip route 10.20.0.0 255.255.0.0 10.255.0.2
HQ-R1(config)# ip route 10.20.0.0 255.255.0.0 10.255.0.6
HQ-R1(config)# end
HQ-R1# show ip route static
HQ-R1# show ip route 10.20.10.0
```
- 목적: 본사 대역 전체를 두 분배 스위치로 나눠 보내는 같은 비용 경로를 만든다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.20.0.0/16 [1/0] via 10.255.0.2
                     [1/0] via 10.255.0.6
HQ-R1#show ip route 10.20.10.0
Routing entry for 10.20.0.0/16
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/0
  * 10.255.0.6, via GigabitEthernet0/1
```

![화면 1-7](images/ch01/screen-01-07.png)

**화면 1-7.** `HQ-R1`의 본사 요약 경로. `[1/0] via` 줄이 두 개이고 설명 블록도 두 개이다.
<!-- 촬영: nb-01c 정답 적용 뒤 HQ-R1 show ip route static·show ip route 10.20.10.0. 기본 경로 줄은 C1-64 뒤의 상태. shots/ch01.json 01-07 -->

화면 1-7은 4단계의 기본 경로까지 넣은 끝 상태에서 찍어 `S*` 줄이 함께 보인다.

**C1-60.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: 양방향 경로가 갖춰졌는지 본다.

```
Request timed out.
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
...
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
```

**C1-61.** PC-20 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
C:\> ping 10.0.20.1
```
- 목적: 다른 VLAN에서도 `HQ-R1`의 바깥 주소와 루프백에 닿는지 본다.

```
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
...
Reply from 10.0.20.1: bytes=32 time<1ms TTL=254
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

첫 요청들은 ARP 처리로 버려졌다. `TTL=254`는 라우터가 처음 TTL 255로 보낸 응답이 장비 하나(분배 스위치)를 지났다는 뜻이다.

4. 같은 비용 경로가 흐름마다 다른 다음 홉을 쓰는지 본다. `traceroute`의 `source` 옵션은 출발지 주소를 정한 인터페이스의 주소로 바꾼다.

**C1-62.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# traceroute 10.20.10.21
HQ-R1# traceroute 10.20.10.21 source GigabitEthernet0/2
```
- 목적: 목적지가 같고 출발지가 다른 두 흐름이 어느 분배 스위치를 지나는지 비교한다.

```
Type escape sequence to abort.
Tracing the route to 10.20.10.21
VRF info: (vrf in name/id, vrf out name/id)
  1 10.255.0.2 0 msec 0 msec 0 msec
  2 10.20.10.21 0 msec 0 msec 0 msec
...
  1 10.255.0.6 0 msec 0 msec 0 msec
  2 10.20.10.21 0 msec 0 msec 0 msec
```

출발지가 `10.255.0.1`(Gi0/0 주소, 출구에서 정해짐)인 흐름은 `HQ-D1`(`10.255.0.2`)으로, `203.0.113.2`(Gi0/2)인 흐름은 `HQ-D2`(`10.255.0.6`)로 갔다. 다음 홉은 출발지·목적지 주소로 정해지므로 흐름마다 갈릴 수 있다.

PC의 ping에서도 확인한다. 「시뮬레이션」을 켜고 PC-20에서 친다.

**C1-63.** PC-20 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 203.0.113.2
```
- 목적: 요청과 응답이 같은 분배 스위치를 지나는지 이벤트 목록으로 본다.

```
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
...
    Packets: Sent = 1, Received = 1, Lost = 0 (0% loss),
```

![화면 1-8](images/ch01/screen-01-08.png)

**화면 1-8.** PC-20 → `HQ-R1` 에코의 이벤트 목록. 요청은 `HQ-D1`(3·4번), 응답은 `HQ-D2`(6·7번)를 지났다.
<!-- 촬영: nb-01c 정답 적용, pre로 PC-20 ping 203.0.113.2, 시뮬레이션 켬, PC-20 ping -n 1 203.0.113.2, 재생 끝까지. shots/ch01.json 01-08 -->

요청은 PC-20의 게이트웨이 `HQ-D1`을 거쳐 `HQ-R1`에 닿았다. 응답은 `HQ-R1`이 같은 비용 경로에서 `HQ-D2`를 골라 보냈다. `HQ-D2`도 VLAN 20에 SVI가 있으므로 PC-20에 직접 전달한다. 갈 때와 올 때가 다른 장비를 지나는 비대칭 경로이다. 경로가 모두 있으면 통신에는 문제가 없지만, 패킷을 한쪽 장비에서만 보는 장비(상태 기반 방화벽 등)를 두면 문제가 된다. 장애를 조사할 때 한 방향만 보면 원인을 놓친다. 「시뮬레이션」을 다시 눌러 끈다.

5. `HQ-R1`에 `ISP1` 쪽 기본 경로를 넣는다.

**C1-64.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
HQ-R1(config)# end
HQ-R1# show ip route static
```
- 목적: 본사 밖의 모든 목적지를 통신사로 보낸다.

```
     10.0.0.0/16 is subnetted, 1 subnets
S       10.20.0.0/16 [1/0] via 10.255.0.2
                     [1/0] via 10.255.0.6
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

6. 인터넷 시험 서버로 ping 한다.

**C1-65.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
C:\> tracert 203.0.113.200
```
- 목적: 부서 PC가 ISP 너머로 나가는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
...
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   *         *         *         Request timed out.
...
Trace complete.
```

`HQ-R1`(2번째 홉)까지는 보이고 3번째 홉 `ISP1`부터 응답이 없다. 실패이고 예상한 결과이다.

**C1-66.** ISP1 콘솔
```ios
ISP1> enable
ISP1# show ip route
```
- 목적: 통신사 라우터가 누리마켓 사설 대역을 아는지 본다.

```
Gateway of last resort is not set

     203.0.113.0/24 is variably subnetted, 4 subnets, 3 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/0
L       203.0.113.1/32 is directly connected, GigabitEthernet0/0
C       203.0.113.192/26 is directly connected, GigabitEthernet0/1
L       203.0.113.193/32 is directly connected, GigabitEthernet0/1
```

`ISP1`의 표에는 `203.0.113.x`뿐이고 `10.x` 경로가 없다. `INET`의 응답(목적지 `10.20.10.21`)은 `ISP1`에서 버려진다. `10.0.0.0/8`은 사설 주소(RFC 1918)라 인터넷의 라우터는 이 대역의 경로를 갖지 않는다. 통신사에 사설 대역 경로를 넣어 달라고 할 수도 없다. 사설 주소를 회사의 공인 주소로 바꿔 내보내는 NAT를 5장에서 `HQ-R1`에 건다.

「채점」을 누르면 12개 항목이 통과하고 `20 / 20점 (100%)`이 나온다. 마지막 항목은 `ISP1`에 사설 대역 경로를 넣지 않았는지 본다. PC-10 → INET 실패는 채점하지 않는다.

![화면 1-9](images/ch01/screen-01-09.png)

**화면 1-9.** nb-01c 채점 결과. 분배 스위치의 기본 경로, `HQ-R1`의 같은 비용 경로와 기본 경로, PC의 도달, `ISP1`을 고치지 않았는지까지 통과했다.
<!-- 촬영: nb-01c 정답 적용 뒤 채점. shots/ch01.json 01-09 -->

#### 결과가 다를 때

- C1-58 뒤에도 `Destination host unreachable`이다: `HQ-D1`의 기본 경로 다음 홉을 `10.255.0.5`로 넣었다. `HQ-D1`과 같은 대역의 `HQ-R1` 주소는 `10.255.0.1`이다. 다음 홉을 찾지 못한 경로는 표에 오르지 않는다.
- `show ip route 10.20.10.0`의 설명 블록이 하나이다: 두 번째 줄의 다음 홉이 `10.255.0.6`인지 본다. `HQ-D2`의 SVI 주소(`10.20.10.3`)를 다음 홉으로 적으면 `HQ-R1`이 그 주소를 찾지 못해 줄이 표에 오르지 않는다.
- 채점의 「VLAN별 /24 정적 경로 없음」이 실패한다: `10.20.10.0/24` 같은 줄을 따로 넣었다. 요약 경로가 모든 VLAN을 덮으므로 지운다.
- PC-10 → INET을 성공시키려고 `ISP1`에 `10.0.0.0/8` 경로를 넣었다: 채점의 마지막 항목이 실패한다. 통신사 장비는 고치지 않는다.

#### 원상복구

이 끝 상태(분배 스위치 기본 경로, `HQ-R1`의 같은 비용 요약 경로와 기본 경로)는 3장 실습 3-3의 시작 상태에 들어 있다. 랩을 다시 불러오고, 다시 할 때는 `examples/ch01/`의 `C1-56-HQ-D1.txt`·`C1-57-HQ-D2.txt`·`C1-59-HQ-R1.txt`를 붙여 넣는다.

## 1.9 실제 장비와의 차이

- 직렬 링크는 DCE 쪽 `clock rate`가 없어도 올라온다. nb-01b도 `clock rate`를 채점하지 않는다. 실제 장비에서는 DCE 쪽에 클록이 없으면 line protocol이 올라오지 않으므로 본문은 `clock rate`를 넣게 썼다. `clock rate` 없이 `show controllers`를 치면 시뮬레이터는 `DCE V.35, clock rate 2000000`을 보인다. 실제 장비는 `DCE V.35, no clock`으로 표시하는 것으로 알려져 있다.
- 시뮬레이터의 `show controllers serial`은 회선이 내려가 있으면(한쪽이 `shutdown`이거나 주소를 넣기 전) 케이블이 꽂혀 있어도 `No serial cable attached`를 보인다. 실제 장비는 케이블 종류(DCE·DTE)를 인터페이스 상태와 관계없이 보인다. 본문은 양 끝을 켠 뒤에 확인했다(C1-30·C1-31).
- 다음 홉만 적은 주 기본 경로와 플로팅 기본 경로가 함께 있을 때, 주 회선이 내려가면 시뮬레이터는 주 경로의 다음 홉을 플로팅 경로로 찾아 `[1/0] via 10.255.0.1`을 표에 남긴다(패킷은 예비 회선으로 나간다). 실제 장비는 주 경로를 빼고 `[20/0] via 10.255.0.5`를 올린다. 본문은 주 경로를 출구·다음 홉 형식으로 바꿔 두 환경의 결과를 맞췄다(C1-50).
- 플로팅 경로 넘김이 즉시 일어난다. 실제 장비에서는 인터페이스가 down으로 인식되는 시간이 있다. 이더넷 직결은 거의 즉시 감지하지만 중간에 스위치나 통신사 장비가 있으면 상대가 죽어도 자기 인터페이스는 up으로 남아 정적 경로가 빠지지 않는다. 이런 회선의 넘김은 NC 장의 IP SLA 추적이 맡는다.
- 출구·다음 홉을 함께 적은 경로를 시뮬레이터는 `[1/0] via 10.255.0.2`로 표시한다. 실제 IOS는 `[1/0] via 10.255.0.2, GigabitEthernet0/1` 형식으로 출구도 함께 보인다.
- `show ip route <주소>`의 설명 블록: 실제 IOS는 블록마다 `Route metric is 0, traffic share count is 1` 줄을 더 보이고, 같은 비용 경로에서는 `*`가 다음에 쓸 블록 하나에만 붙는다. 시뮬레이터는 모든 블록에 `*`를 붙이고 정적 경로에도 `, via <인터페이스>`를 붙인다.
- 같은 비용 경로의 다음 홉은 출발지·목적지 주소로 계산한 값으로 고른다. 실제 IOS의 CEF 부하 분산도 기본은 출발지·목적지 기준이지만 계산식이 달라 어느 흐름이 어느 다음 홉으로 갈지는 다를 수 있다. C1-62·화면 1-8의 경로 선택은 시뮬레이터의 결과이다.
- `ip route … permanent`는 받아들이고 저장하지만 동작에는 반영하지 않는다. 실제 장비에서 `permanent`를 붙인 경로는 출구 인터페이스가 내려가도 표에 남는다.

## 1.10 정리

- 라우터는 패킷마다 목적지 주소 하나로 라우팅 표를 찾고 다음 홉·출구를 정한다. 시뮬레이션 모드의 「장비 안 결정」 줄이 그 결과이다(화면 1-1).
- `C`·`L` 경로는 인터페이스가 up/up일 때만 표에 있다. HQ Gi0/1을 내리자 두 줄이 사라졌다(C1-05, 표 1-1).
- 정적 경로는 다음 홉, 출구, 둘 다의 세 형태로 넣는다. 다음 홉만 적으면 재귀 조회로 출구를 찾는다(표 1-2, 도식 1-3).
- 겹치는 경로에서는 접두사가 가장 긴 경로를 쓴다. `10.30.5.130`은 `/16`·`/22`·`/25` 가운데 `/25`로 갔다. 기본 경로는 다른 경로가 하나도 맞지 않을 때만 쓴다(표 1-3, 도식 1-4).
- 갈 때와 올 때 경로는 따로 정해진다. `Destination host unreachable`은 갈 때, `Request timed out.`은 올 때 경로를 먼저 의심한다. PC-R1 → PC-R3 실패의 원인은 R3의 올 때 경로였다(화면 1-3). 남긴 기록: 표 1-3.
- 요약·기본 경로가 실제로 없는 대역까지 덮으면 라우팅 고리가 생긴다(C1-24, C1-46).
- 플로팅 경로는 관리 거리를 키운 예비 경로로, running-config에는 있고 표에는 주 경로가 빠질 때만 오른다. 다음 홉만 적은 주 경로는 기본 경로로 다음 홉을 찾아 표에 남았고, 출구·다음 홉 형식으로 바꾸자 `[20/0] via 10.255.0.6`으로 넘어갔다(화면 1-5·1-6, 표 1-5). 남긴 기록: HQ의 넘김 전후 `show ip route static`.
- 같은 비용 경로는 흐름마다 다음 홉 하나를 고른다. `HQ-R1`의 `10.20.0.0/16`은 다음 홉이 둘이고, 요청과 응답이 다른 분배 스위치를 지났다(화면 1-7·1-8). 사설 대역은 ISP가 모르므로 5장의 NAT가 필요하다(C1-66).

## 1.11 확인 문제

1. 다음 줄의 코드, 관리 거리, 메트릭, 다음 홉을 각각 쓰라. `S       10.30.4.0/22 [1/0] via 10.255.0.6`
2. 라우터에 `10.1.0.0/16 via A`, `10.1.4.0/22 via B`, `10.1.5.128/25 via C`, `0.0.0.0/0 via D`가 있다. 목적지 `10.1.5.200`, `10.1.6.1`, `10.2.0.1`은 각각 어느 다음 홉으로 가는가?
3. `ip route 10.9.0.0 255.255.0.0 10.255.0.2`와 `ip route 10.9.0.0 255.255.0.0 GigabitEthernet0/1 10.255.0.2`는 Gi0/1이 내려갔을 때 어떻게 다르게 동작하는가? 라우터에 기본 경로가 있다고 하자.
4. 플로팅 경로를 넣었는데 `show ip route`에 보이지 않는다는 문의가 왔다. 정상인지 판단하는 데 쓸 명령 두 가지와 판단 기준을 쓰라.
5. PC A에서 PC B로 ping 하면 `Request timed out.`이 나오고, A의 게이트웨이 라우터에서 B로 하는 ping은 성공한다. 어느 장비의 무엇을 먼저 확인하는가?

### 답

1. 코드 `S`(정적), 관리 거리 1, 메트릭 0, 다음 홉 `10.255.0.6`.
2. `10.1.5.200`은 `/25`(`10.1.5.128`~`10.1.5.255`)에 속하므로 C. `10.1.6.1`은 `/16`과 `/22`(`10.1.4.0`~`10.1.7.255`)에 속하므로 B. `10.2.0.1`은 기본 경로만 맞으므로 D.
3. 다음 홉만 적은 줄은 재귀 조회로 `10.255.0.2`를 기본 경로로 찾아 표에 남고 패킷은 기본 경로의 출구로 나간다(C1-45). 출구를 함께 적은 줄은 Gi0/1이 내려가면 표에서 빠지고, 같은 목적지의 플로팅 경로가 있으면 그 경로가 오른다(C1-48).
4. `show running-config | include ip route`로 플로팅 경로 줄이 관리 거리와 함께 들어 있는지, `show ip route <목적지>`로 지금 쓰이는 경로가 관리 거리가 더 작은 주 경로인지 본다. 주 경로가 살아 있어 플로팅 경로가 표에 없으면 정상이다.
5. 게이트웨이 라우터의 ping은 출발지가 B 쪽에 가까운 인터페이스 주소이다. A의 대역으로 돌아오는 경로가 없을 가능성이 크다. B 쪽 라우터들(B의 게이트웨이부터)의 `show ip route`에서 A의 대역에 맞는 경로가 있는지 확인한다. 시뮬레이션 모드로 응답이 버려지는 장비를 찾을 수 있다.

## 참고 자료

- [1] RFC 1812, Requirements for IP Version 4 Routers. https://www.rfc-editor.org/rfc/rfc1812
- [2] RFC 4632, Classless Inter-domain Routing (CIDR): The Internet Address Assignment and Aggregation Plan. https://www.rfc-editor.org/rfc/rfc4632
- [3] Cisco, "Configure a Next Hop IP Address for Static Routes". https://www.cisco.com/c/en/us/support/docs/dial-access/floating-static-route/118263-technote-nexthop-00.html
- [4] Cisco, "Understand Administrative Distance". https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html
- [5] RFC 2992, Analysis of an Equal-Cost Multi-Path Algorithm. https://www.rfc-editor.org/rfc/rfc2992

1장의 끝 상태(정적 경로·관리 거리·기본 경로를 다룬 표 읽기)가 2장 거리 벡터 라우팅의 출발점이다. nb-01c의 누리마켓 끝 상태는 3장 실습 3-3이 이어받는다.

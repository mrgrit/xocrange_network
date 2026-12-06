# 7장. 기본 게이트웨이 이중화: HSRP

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim 3bd3aba). 화면 촬영 반영.

4장 4.6에서 `HQ-D1`의 VLAN 20 SVI를 멈추자 PC-20은 `HQ-D2`의 릴레이로 주소를 받았지만 인터넷에 나가지 못했다. DHCP가 준 기본 게이트웨이 `10.20.20.1`이 `HQ-D1` 한 대의 주소였기 때문이다. 지난주에는 점검 때문에 `HQ-D1`을 껐다가 본사 전체가 멈췄다. `HQ-D2`는 모든 부서 VLAN에 SVI를 두고 살아 있었지만 어느 PC도 `HQ-D2`를 게이트웨이로 쓰지 않았다. PC는 기본 게이트웨이 주소를 하나만 아는데, 그 주소의 장비가 멈춰도 PC 설정을 바꾸지 않고 통신이 이어지게 하려면 어떻게 하는가?

## 학습 목표

1. 기본 게이트웨이가 하나일 때 그 장비가 멈추면 통신이 끊기는 것을 시험으로 보이고 가상 IP·가상 MAC이 이 문제를 없애는 원리를 설명한다.
2. HSRP 버전·그룹·가상 IP를 설정하고 `show standby brief`에서 상태(Active·Standby), 우선순위, 상대 장비 주소, 가상 IP를 읽는다.
3. 우선순위와 preempt가 Active 선출과 복구 후 되찾기에 주는 영향을 시험으로 확인한다.
4. 인터페이스 추적으로 상향 회선이 끊겼을 때 Active가 넘어가게 하고 바뀐 우선순위를 계산한다.
5. VLAN마다 Active를 두 분배 스위치에 나눠 맡기고 한 장비의 상향 링크나 하향 트렁크가 끊겼을 때 넘김을 확인한다.

![도식 7-1](images/ch07/diagram-07-01.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-01.mmd -->

**도식 7-1.** 7장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·L3 스위치 창의 콘솔, PC 창의 「데스크톱」·「명령 프롬프트」 탭, 상단 「시뮬레이션」·「저장」·「열기」 |
| 선행 조건 | NA 2장 2.2의 ARP와 2.5의 다른 네트워크로 가는 첫 패킷, NA 5장 5.3의 SVI, NA 6장 6.4의 VLAN별 루트 배치, NB 1장 1.7의 플로팅 경로, NB 4장 4.6의 누리마켓 DHCP(기본 게이트웨이 옵션), NB 6장 6.7의 손님 VLAN ACL(실습 6-3의 끝 상태) |
| 실습 랩 | `NB 7-1 — HSRP로 기본 게이트웨이 이중화`(nb-07a-hsrp), `NB 7-2 — 누리마켓 분배 스위치 HSRP`(nb-07b-hsrp-svi) |
| 완료 기준 | nb-07a에서 GW-A `150 P Active`, GW-B `120 P Standby`, GW-A Gi0/1을 내리면 GW-B가 Active가 되고 PC1 → SRV ping이 이어진다. nb-07b에서 두 장비의 `show standby brief`가 표 7-7과 같고 `HQ-D1` 상향 링크를 내려도 PC-10 → INET ping이 된다. 두 랩 채점 100%(18/18, 30/30점) |
| 남길 기록 | C7-05(게이트웨이가 멈춘 PC1의 ping), 화면 7-2(가상 MAC으로 온 ARP 응답), C7-18(다시 연 뒤의 Active), C7-28과 C7-32(추적 전후의 GW-A), C7-43(실주소만 바꾼 동안의 ping), C7-54(넘김 뒤 `HQ-D2`의 `show standby brief`) |
| 원상복구 | nb-07a는 랩 다시 불러오기. nb-07b의 끝 상태(정답, 상향 링크와 하향 트렁크를 올린 상태)를 8장으로 넘긴다 |

## 7.1 게이트웨이 하나가 멈추면

PC는 목적지 주소가 자기 서브넷 밖이면 패킷을 기본 게이트웨이로 보낸다. 이때 프레임의 목적지 MAC은 ARP로 찾은 게이트웨이의 MAC이다(NA 2장 2.5). PC에는 게이트웨이 주소가 하나만 들어 있으므로, 그 주소를 가진 장비가 멈추면 같은 LAN에 다른 라우터가 살아 있어도 PC는 그 라우터를 쓰지 못한다. 한 장비가 멈추면 전체 서비스가 멈추는 지점을 단일 장애 지점(single point of failure)이라 한다.

xOC NetSim의 PC는 「데스크톱」 탭과 `ipconfig`에 게이트웨이 칸이 하나뿐이다. 실제 Windows는 고급 설정에서 게이트웨이를 여러 개 넣을 수 있지만 평소에는 하나만 쓰고 다른 게이트웨이로 옮겨 가는 판단은 TCP 연결의 재전송 실패에 기댄다. ping이나 UDP 통신은 옮겨 가지 못하고 옮겨 가는 데도 시간이 걸린다. 그래서 PC 쪽이 아닌 게이트웨이 쪽에서 이중화한다.

### 시뮬레이터에서 직접 확인

NetSim 상단의 「실습」에서 `NB 7-1 — HSRP로 기본 게이트웨이 이중화`를 연다. 누리마켓 본사 영업 LAN을 줄인 구성이다. 라우터 GW-A·GW-B가 같은 LAN(SW-LAN)과 위쪽 라우터 UP에 각각 물려 있다.

![화면 7-1](images/ch07/screen-07-01.png)

**화면 7-1.** nb-07a를 연 직후의 캔버스. GW-A와 GW-B의 Gi0/0이 SW-LAN에, Gi0/1이 UP에 물려 있다.
<!-- 촬영: nb-07a를 연 직후, 과제 창 닫음, 「전체 보기」 뒤 캔버스. shots/ch07.json 07-01 -->

![도식 7-2](images/ch07/diagram-07-02.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-02.mmd -->

**도식 7-2.** nb-07a 구성. 가상 IP `10.20.10.1`은 7.2부터 만든다.

**표 7-1.** nb-07a의 주소(과제 창 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW-A | Gi0/0 | 10.20.10.2/24 | 영업 LAN |
| GW-A | Gi0/1 | 10.255.0.2/30 | UP 쪽 상향 회선. 기본 경로 → 10.255.0.1 |
| GW-B | Gi0/0 | 10.20.10.3/24 | 영업 LAN |
| GW-B | Gi0/1 | 10.255.0.6/30 | UP 쪽 상향 회선. 기본 경로 → 10.255.0.5 |
| UP | Gi0/2 | 10.20.100.1/24 | 서버 대역. 영업 LAN 경로는 GW-A, 관리 거리 10의 플로팅 경로는 GW-B |
| SRV | Fa0 | 10.20.100.10/24 | 시험용 서버 |
| PC1, PC2 | Fa0 | 10.20.10.11, 10.20.10.12 /24 | PC1 게이트웨이 10.20.10.2(GW-A 실주소), PC2 게이트웨이 없음 |

**C7-01.** PC1 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: PC1의 기본 게이트웨이를 확인한다.

```
   IPv4 Address....................: 10.20.10.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.2
```

`Default Gateway`는 GW-A Gi0/0의 실주소 `10.20.10.2` 한 줄이다.

**C7-02.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
```
- 목적: 게이트웨이가 살아 있을 때 서버까지 닿는지 본다.

```
Request timed out.
Request timed out.
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126

Ping statistics for 10.20.100.10:
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
```

앞의 두 요청은 경로의 장비가 다음 장비의 MAC을 ARP로 찾는 동안 버려졌다(NA 2장 2.5). `TTL=126`은 SRV가 보낸 128에서 라우터 두 대(UP, GW-A)를 지나며 2가 줄어든 값이다.

**C7-03.** PC1 명령 프롬프트
```cmd
C:\> tracert 10.20.100.10
```
- 목적: 첫 홉이 어느 라우터인지 본다.

```
  1   0 ms      0 ms      0 ms      10.20.10.2
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   0 ms      0 ms      0 ms      10.20.100.10
```

첫 홉은 GW-A(`10.20.10.2`), 둘째 홉은 UP의 Gi0/0이다. `tracert`의 각 줄은 그 홉의 라우터가 돌려보낸 ICMP 메시지의 출발지 주소이다. 첫 홉 라우터는 PC 쪽 인터페이스의 실주소를 출발지로 쓰므로, 아래 실습에서는 첫 홉 주소로 패킷을 넘긴 라우터를 구분한다.

GW-A의 LAN 인터페이스를 내린다.

**C7-04.** GW-A 콘솔
```ios
GW-A> enable
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# shutdown
GW-A(config-if)# end
```
- 목적: PC1의 게이트웨이 장비를 LAN에서 뗀다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-05.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
```
- 목적: 게이트웨이가 멈춘 뒤의 통신을 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.100.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

**C7-06.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.10.3
```
- 목적: 같은 LAN의 GW-B가 살아 있는지 본다.

```
Reply from 10.20.10.3: bytes=32 time<1ms TTL=255
Reply from 10.20.10.3: bytes=32 time<1ms TTL=255
Reply from 10.20.10.3: bytes=32 time<1ms TTL=255
Reply from 10.20.10.3: bytes=32 time<1ms TTL=255
```

GW-B는 응답한다. GW-B에도 UP으로 가는 경로가 있지만 PC1은 게이트웨이 `10.20.10.2`의 MAC만 찾으므로 GW-B로 패킷을 보내지 않는다. GW-A가 이 LAN의 단일 장애 지점이다. GW-A를 되살린다.

**C7-07.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# no shutdown
GW-A(config-if)# end
```
- 목적: LAN 인터페이스를 되살린다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

## 7.2 가상 IP와 가상 MAC

FHRP(First Hop Redundancy Protocol, 첫 홉 이중화 프로토콜)는 같은 LAN의 라우터 여러 대가 가상 IP 주소 하나를 함께 맡게 하는 프로토콜 묶음이다. PC는 이 가상 IP를 기본 게이트웨이로 넣는다. 라우터 가운데 한 대가 가상 IP에 대한 ARP 요청에 가상 MAC으로 답하고 그 MAC으로 온 프레임을 라우팅한다. 그 라우터가 멈추면 다른 라우터가 같은 가상 IP와 같은 가상 MAC을 이어받는다. PC의 게이트웨이 주소와 ARP 표의 MAC이 바뀌지 않으므로 PC는 설정을 바꿀 필요가 없다(도식 7-3).

FHRP에는 Cisco의 HSRP(Hot Standby Router Protocol)[1], 표준 VRRP(Virtual Router Redundancy Protocol)[2], 여러 라우터가 트래픽을 나눠 받는 Cisco GLBP가 있다. VRRP·GLBP는 NC 10장에서 다룬다.

HSRP 그룹에서 가상 IP를 맡아 트래픽을 넘기는 라우터를 Active, Active가 멈추면 이어받을 라우터를 Standby라 한다. 그룹의 라우터는 hello 메시지를 멀티캐스트로 주고받으며(UDP 1985, 기본 3초 간격) 서로 살아 있는지 확인한다. Standby가 hold time(기본 10초) 동안 Active의 hello를 받지 못하면 Active가 된다. 새 Active는 가상 MAC을 출발지로 한 gratuitous ARP를 보내 스위치의 MAC 주소 표가 가상 MAC의 위치를 새 포트로 고치게 한다.

![도식 7-3](images/ch07/diagram-07-03.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-03.mmd -->

**도식 7-3.** 실주소 게이트웨이와 가상 게이트웨이. 위쪽은 7.1의 상태로, GW-B는 살아 있어도 쓰이지 않는다. 아래쪽에서 PC1은 가상 IP와 가상 MAC만 알고 어느 라우터가 Active인지 모른다.

가상 MAC은 HSRP 버전과 그룹 번호로 정해진다. 버전 1은 `0000.0c07.ac` 뒤에 그룹 번호를 16진수 두 자리로, 버전 2는 `0000.0c9f.f` 뒤에 16진수 세 자리로 붙인다. 그룹 10은 16진수 `a`이므로 버전 2의 가상 MAC은 `0000.0c9f.f00a`, 버전 1이면 `0000.0c07.ac0a`이다. Cisco 장비의 기본값은 버전 1이다.

**표 7-2.** HSRP 버전 1과 버전 2.

| 항목 | 버전 1 | 버전 2 |
|---|---|---|
| 그룹 번호 | 0~255 | 0~4095 |
| 가상 MAC | `0000.0c07.acXX`(XX = 그룹, 16진수 2자리) | `0000.0c9f.fXXX`(XXX = 그룹, 16진수 3자리) |
| hello 목적지 | 224.0.0.2(모든 라우터) | 224.0.0.102(HSRP 전용) |
| IPv6 | 없음 | 있음 |
| 서로 섞어 쓰기 | 버전이 다르면 서로의 hello를 알아듣지 못한다. 한 그룹의 장비는 버전을 맞춘다 | |

버전 2는 그룹 번호를 4095까지 쓸 수 있어 VLAN 번호를 그룹 번호로 쓰기 좋다. 7.6의 누리마켓도 VLAN 번호를 그룹 번호로 쓴다.

### 실습 7-1. HSRP로 기본 게이트웨이 이중화 (약 35분)

- 목표: GW-A·GW-B의 Gi0/0에 HSRP 버전 2, 그룹 10, 가상 IP `10.20.10.1`을 설정하고 PC 게이트웨이를 가상 IP로 바꾼다. 우선순위 150/120과 preempt, GW-A의 Gi0/1 추적(감소 60)을 넣어 상향 회선이 끊기면 GW-B가 넘겨받게 한다. 7.2~7.5에 걸쳐 이어서 한다.
- 랩: `NB 7-1 — HSRP로 기본 게이트웨이 이중화`(7.1에서 연 상태에서 이어서)
- 예제: `examples/ch07/`

1. GW-A의 LAN 인터페이스에 HSRP를 넣는다.

**C7-08.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# standby version 2
GW-A(config-if)# standby 10 ip 10.20.10.1
GW-A(config-if)# end
```
- 목적: 버전 2를 쓰고 그룹 10의 가상 IP를 `10.20.10.1`로 정한다. `standby` 명령은 인터페이스 설정 모드에서 넣는다. `standby <그룹> ip <가상 IP>`가 그룹을 만든다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-09.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# show standby brief
```
- 목적: 그룹이 생겼는지 본다.

```
                     P indicates configured to preempt.
                     |
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   100   Active   local           unknown         10.20.10.1
```

GW-A가 그룹 10의 Active이다. `Active` 칸의 `local`은 자기 자신, `Standby` 칸의 `unknown`은 이어받을 라우터가 아직 없다는 표시이다. 칸 읽는 법은 7.3에서 정리한다.

2. GW-B에도 같은 그룹을 넣는다.

**C7-10.** GW-B 콘솔
```ios
GW-B> enable
GW-B# configure terminal
GW-B(config)# interface GigabitEthernet0/0
GW-B(config-if)# standby version 2
GW-B(config-if)# standby 10 ip 10.20.10.1
GW-B(config-if)# end
```
- 목적: 같은 버전·그룹·가상 IP로 GW-B를 그룹에 넣는다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-11.** GW-B 콘솔, 특권 EXEC 모드
```ios
GW-B# show standby brief
```
- 목적: GW-B의 역할을 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   100   Standby  10.20.10.2      local           10.20.10.1
```

GW-B는 Standby이고 Active는 `10.20.10.2`(GW-A)이다. 우선순위가 둘 다 기본값 100이므로 먼저 Active가 된 GW-A가 자리를 지킨다.

3. PC2의 게이트웨이를 가상 IP로 넣고 ARP 응답을 시뮬레이션 모드로 본다. PC2 창의 「데스크톱」 탭에서 IP 주소 `10.20.10.12`, 서브넷 마스크 `255.255.255.0`은 두고 기본 게이트웨이에 `10.20.10.1`을 넣은 뒤 「적용」을 누른다. 상단 「시뮬레이션」을 누른다.

**C7-12.** PC2 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping 10.20.10.1
```
- 목적: 가상 IP의 MAC을 묻는 ARP와 그 응답을 기록한다.

```
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
```

**표 7-3.** C7-12의 이벤트 목록(앞 9개). 이어지는 10~30번은 ICMP 에코 요청·응답이다.

| 순번 | 시간(초) | 이전 장비 | 현재 장비 | 종류 | 내용 |
|---|---|---|---|---|---|
| 1 | 0.001 | - | PC2 | ICMP 생성 | ICMP 에코 요청 10.20.10.12 → 10.20.10.1 |
| 2 | 0.002 | PC2 | SW-LAN | ARP 플러딩 | ARP 요청 10.20.10.1의 MAC 주소? |
| 3 | 0.003 | SW-LAN | PC1 | ARP 버림 | ARP 요청 10.20.10.1의 MAC 주소? |
| 4 | 0.003 | SW-LAN | GW-A | ARP 전달 | ARP 요청 10.20.10.1의 MAC 주소? |
| 5 | 0.003 | SW-LAN | GW-B | ARP 버림 | ARP 요청 10.20.10.1의 MAC 주소? |
| 6 | 0.004 | GW-A | SW-LAN | ARP 전달 | ARP 응답 10.20.10.1 = 0000.0c9f.f00a |
| 7 | 0.005 | SW-LAN | PC2 | ARP 수신 | ARP 응답 10.20.10.1 = 0000.0c9f.f00a |
| 8 | 0.006 | PC2 | SW-LAN | ICMP 전달 | ICMP 에코 요청 10.20.10.12 → 10.20.10.1 |
| 9 | 0.007 | SW-LAN | GW-A | ICMP 수신 | ICMP 에코 요청 10.20.10.12 → 10.20.10.1 |

ARP 요청은 브로드캐스트라 GW-A와 GW-B에 모두 닿았다. GW-B(5번)는 버렸고 Active인 GW-A(4번)만 응답했다. 4번 줄을 누른다.

![화면 7-2](images/ch07/screen-07-02.png)

**화면 7-2.** GW-A가 가상 IP에 대한 ARP 요청에 답한 4번 이벤트의 상세. 나간 계층의 출발 MAC과 ARP 응답의 보낸 쪽 MAC이 `0000.0c9f.f00a`이다.
<!-- 촬영: nb-07a, apply로 PC2 게이트웨이 10.20.10.1, pre로 GW-A·GW-B 순서로 standby version 2·standby 10 ip, 시뮬레이션 켬, PC2에서 ping 10.20.10.1, 4번 줄 상세. shots/ch07.json 07-02 -->

```
ARP 4번 · 0.003초
SW-LAN Gi0/1 → GW-A Gi0/0
ARP 요청 10.20.10.1의 MAC 주소?
들어온 계층
L2 Ethernet II 출발 MAC 005a.4f71.3301 · 목적지 MAC ffff.ffff.ffff · 유형 ARP
L3 ARP ARP 요청 · 보낸 쪽 10.20.10.12 (005a.4f71.3301) · 대상 10.20.10.1 (0000.0000.0000)
나간 계층
L2 Ethernet II 출발 MAC 0000.0c9f.f00a · 목적지 MAC 005a.4f71.3301 · 유형 ARP
L3 ARP ARP 응답 · 보낸 쪽 10.20.10.1 (0000.0c9f.f00a) · 대상 10.20.10.12 (005a.4f71.3301)
장비 안 결정
1. 대상 IP가 자기 주소 → ARP 표에 10.20.10.12 기록 후 ARP 응답
```

GW-A는 `10.20.10.1`을 자기 주소로 보고 답했지만 응답에 실은 MAC은 Gi0/0의 MAC이 아닌 가상 MAC이다. 6번 상세의 장비 안 결정에는 SW-LAN이 `0000.0c9f.f00a`를 Gi0/1(GW-A 쪽)에서 배운 줄이 있다. 「×」를 눌러 시뮬레이션 모드를 끈다.

**C7-13.** PC2 명령 프롬프트
```cmd
C:\> arp -a
```
- 목적: PC2가 게이트웨이의 MAC으로 무엇을 기억하는지 본다.

```
  Internet Address      Physical Address      Type
  10.20.10.1            0000.0c9f.f00a        dynamic
  10.20.10.2            0066.f820.c601        dynamic
```

PC2는 게이트웨이 `10.20.10.1`을 가상 MAC `0000.0c9f.f00a`로 기억한다. GW-B가 Active가 되어도 이 줄은 바뀌지 않는다. 둘째 줄은 GW-A의 실주소와 Gi0/0 MAC이다. 시뮬레이터는 GW-A가 PC2에게 응답을 보낼 때 PC2의 ARP 표에도 GW-A 실주소 항목을 넣는다. 실제 PC에서는 이 줄이 생기지 않는다. GW-A는 PC2의 ARP 요청에서 PC2의 MAC을 이미 배웠으므로 따로 ARP 요청을 보내지 않는다.

4. PC1 창의 「데스크톱」 탭에서 기본 게이트웨이를 `10.20.10.2`에서 `10.20.10.1`로 바꾸고 「적용」을 누른다.

**C7-14.** PC1 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: PC1의 게이트웨이가 가상 IP로 바뀌었는지 본다.

```
   IPv4 Address....................: 10.20.10.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

## 7.3 HSRP 설정과 상태 읽기

HSRP는 인터페이스마다 설정한다. 같은 LAN의 라우터들이 한 그룹이 되려면 그룹 번호, 가상 IP, 버전이 같아야 한다. 그룹 번호는 인터페이스 안에서만 뜻이 있으므로, 한 라우터가 VLAN마다 다른 그룹을 둘 수 있다(7.6).

**표 7-4.** HSRP 인터페이스 설정 명령.

| 명령(인터페이스 설정 모드) | 뜻 |
|---|---|
| `standby version {1 \| 2}` | HSRP 버전. 기본값 1. 그 인터페이스의 모든 그룹에 적용된다 |
| `standby <그룹> ip <가상 IP>` | 그룹을 만들고 가상 IP를 정한다 |
| `standby <그룹> priority <0~255>` | 우선순위. 기본값 100. 높은 쪽이 Active가 된다(7.4) |
| `standby <그룹> preempt` | 자기 우선순위가 Active보다 높으면 Active를 가져온다(7.4) |
| `standby <그룹> track <인터페이스> <감소값>` | 추적 대상 인터페이스가 내려가면 우선순위를 감소값만큼 낮춘다(7.5) |

**C7-15.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# show standby brief
```
- 목적: 두 라우터가 모인 그룹의 요약을 읽는다.

```
                     P indicates configured to preempt.
                     |
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   100   Active   local           10.20.10.3      10.20.10.1
```

**표 7-5.** `show standby brief`의 칸(C7-15 기준).

| 칸 | 값 | 뜻 |
|---|---|---|
| `Interface` | `Gi0/0` | HSRP를 넣은 인터페이스 |
| `Grp` | `10` | 그룹 번호 |
| `Pri` | `100` | 지금 우선순위. 추적으로 깎이면 깎인 값이 나온다(7.5) |
| `P` | 빈칸 | preempt를 넣으면 `P`가 찍힌다. 머리 두 줄의 `P indicates configured to preempt.`가 이 칸의 설명이다 |
| `State` | `Active` | 이 라우터의 상태 |
| `Active` | `local` | Active 라우터의 실주소. `local`은 자기 자신 |
| `Standby` | `10.20.10.3` | Standby 라우터의 실주소. 없으면 `unknown` |
| `Virtual IP` | `10.20.10.1` | 가상 IP |

C7-09에서 `unknown`이던 `Standby` 칸에 GW-B의 실주소 `10.20.10.3`이 나온다. 이 칸이 `unknown`이면 이 라우터가 상대의 hello를 받지 못하고 있다.

**C7-16.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# show standby
```
- 목적: 그룹의 상세(가상 MAC, preempt, 우선순위)를 읽는다.

```
GigabitEthernet0/0 - Group 10 (version 2)
  State is Active
  Virtual IP address is 10.20.10.1
  Active virtual MAC address is 0000.0c9f.f00a
    Local virtual MAC address is 0000.0c9f.f00a (v2 default)
  Hello time 3 sec, hold time 10 sec
  Preemption disabled
  Active router is local
  Standby router is 10.20.10.3
  Priority 100 (configured 100)
  Group name is "hsrp-Gi0/0-10" (default)
```

![화면 7-3](images/ch07/screen-07-03.png)

**화면 7-3.** GW-A의 `show standby brief`와 `show standby`. GW-A가 그룹 10의 Active, GW-B(`10.20.10.3`)가 Standby이고 가상 MAC은 `0000.0c9f.f00a`이다.
<!-- 촬영: nb-07a, pre로 GW-A·GW-B 순서로 standby version 2·standby 10 ip(C7-15·C7-16 시점과 같은 출력), GW-A show standby brief·show standby. shots/ch07.json 07-03 -->

첫 줄의 `(version 2)`가 버전, `Active virtual MAC address`가 표 7-2의 규칙으로 만든 가상 MAC이다. 그 아래 `Local virtual MAC address`는 이 장비가 쓰는 가상 MAC이고, 괄호의 `v2 default`는 버전 2의 기본 규칙으로 만들었다는 뜻이다. `Hello time 3 sec, hold time 10 sec`는 기본 타이머(`standby 10 timers`로 바꾼다), `Preemption disabled`는 preempt가 꺼져 있다는 표시이다. `Priority 100 (configured 100)`에서 앞의 수는 지금 우선순위, 괄호 안은 설정한 값이다. 추적으로 깎이면 두 수가 달라진다(7.5). 마지막 줄은 그룹 이름이다. `standby 10 name`으로 이름을 주지 않으면 `hsrp-<인터페이스>-<그룹>` 형식의 기본 이름(`default`)이 붙는다.

**C7-17.** GW-B 콘솔, 특권 EXEC 모드
```ios
GW-B# show standby
```
- 목적: Standby 쪽에서 본 상세를 비교한다.

```
GigabitEthernet0/0 - Group 10 (version 2)
  State is Standby
  Virtual IP address is 10.20.10.1
  Active virtual MAC address is 0000.0c9f.f00a
    Local virtual MAC address is 0000.0c9f.f00a (v2 default)
  Hello time 3 sec, hold time 10 sec
  Preemption disabled
  Active router is 10.20.10.2
  Standby router is local
  Priority 100 (configured 100)
  Group name is "hsrp-Gi0/0-10" (default)
```

Standby도 같은 가상 IP와 가상 MAC을 알고 있다. Active가 되면 이 MAC으로 ARP에 답한다.

HSRP 라우터는 그룹에 들어올 때 여러 상태를 거친다. RFC 2281이 정한 상태는 표 7-6과 같다. xOC NetSim의 `show standby`에는 Init, Listen, Standby, Active만 나오고, 상태가 바뀔 때 남는 `%HSRP-5-STATECHANGE` 로그(`show logging`)에는 Speak도 나온다. 라우터가 세 대 이상인 그룹에서는 Active·Standby가 아닌 라우터가 Listen에 머문다.

**표 7-6.** HSRP 상태[1].

| 상태 | 뜻 |
|---|---|
| Initial(Init) | 시작 상태. 인터페이스가 막 올라왔거나 설정이 바뀌었다 |
| Learn | 가상 IP를 설정하지 않은 라우터가 Active의 hello에서 가상 IP를 배우기를 기다린다 |
| Listen | 가상 IP를 알지만 Active도 Standby도 아니다. hello를 듣기만 한다 |
| Speak | hello를 보내며 Active·Standby 선출에 참여한다 |
| Standby | Active가 멈추면 이어받을 다음 차례 |
| Active | 가상 IP·가상 MAC으로 오는 패킷을 넘긴다 |

#### 결과가 다를 때

- 두 라우터가 모두 `Active`이고 `Standby` 칸이 `unknown`이다: 두 장비의 그룹 번호(`Grp` 칸)와 가상 IP(`Virtual IP` 칸)를 비교한다. 시뮬레이터에서 GW-B에 `standby 11 ip 10.20.10.1`을 넣으면 GW-A는 그룹 10, GW-B는 그룹 11의 Active가 되어 서로를 모른다.
- `Active virtual MAC address`가 `0000.0c07.ac0a`이다: 그 장비에 `standby version 2`가 빠져 버전 1로 동작한다. 버전이 다르면 서로의 hello를 알아듣지 못해 두 장비가 모두 Active가 된다. 두 장비의 `show standby` 첫 줄에 `(version 2)`가 있는지 본다.
- PC2의 ping이 실패한다: PC2 「데스크톱」 탭의 기본 게이트웨이가 `10.20.10.1`인지 `ipconfig`로 본다.

## 7.4 우선순위와 preempt

HSRP는 그룹의 라우터 가운데 우선순위가 가장 높은 라우터를 Active, 그다음을 Standby로 뽑는다. 우선순위가 같으면 인터페이스 실주소가 큰 쪽이 이긴다[1]. 이 비교는 그룹을 처음 만들 때나 Active가 사라졌을 때 일어난다. 이미 Active가 있는 그룹에 우선순위가 더 높은 라우터가 들어오거나 다른 라우터의 우선순위가 올라가도 Active는 바뀌지 않는다. 우선순위가 높은 라우터가 Active를 가져오게 하려면 그 라우터에 preempt를 넣는다. preempt는 기본으로 꺼져 있다.

C7-11에서 우선순위가 같은데 실주소가 작은 GW-A가 Active였던 것은 GW-A가 먼저 그룹을 만들었기 때문이다. 두 장비가 함께 켜지면 실주소 비교가 쓰인다. 랩을 파일로 저장했다가 다시 열면 시뮬레이터는 모든 장비가 함께 켜진 것으로 계산한다.

### 실습 7-1 (이어서). 동점 규칙과 preempt

1. 상단 「저장」을 눌러 지금 랩을 JSON 파일로 받는다. 상단 「열기」를 누르고 받은 파일을 연다.

**C7-18.** GW-A 콘솔
```ios
GW-A> enable
GW-A# show standby brief
```
- 목적: 두 장비가 함께 켜진 뒤 누가 Active인지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   100   Standby  10.20.10.3      local           10.20.10.1
```

![화면 7-4](images/ch07/screen-07-04.png)

**화면 7-4.** 저장한 파일을 다시 연 뒤 GW-A의 `show standby brief`. 우선순위가 둘 다 100이라 실주소가 큰 GW-B(`10.20.10.3`)가 Active이다.
<!-- 촬영: nb-07a, apply로 GW-A·GW-B에 standby version 2·standby 10 ip(apply는 랩을 내보내 다시 불러오므로 「저장」→「열기」와 같음), GW-A show standby brief. shots/ch07.json 07-04 -->

GW-A가 Standby, GW-B가 Active가 되었다. 실주소 `10.20.10.3`이 `10.20.10.2`보다 크다.

2. GW-A의 우선순위를 150으로 올린다.

**C7-19.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# standby 10 priority 150
GW-A(config-if)# end
GW-A# show standby brief
```
- 목적: preempt 없이 우선순위만 올렸을 때 Active가 바뀌는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   150   Standby  10.20.10.3      local           10.20.10.1
```

`Pri`는 150이 되었지만 GW-A는 Standby에 머문다. GW-B(100)가 이미 Active이고 GW-A의 `P` 칸이 비어 있다.

**C7-20.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# standby 10 preempt
GW-A(config-if)# end
GW-A# show standby brief
```
- 목적: preempt를 넣어 GW-A가 Active를 가져오게 한다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   150 P Active   local           10.20.10.3      10.20.10.1
```

`P` 칸에 `P`가 찍히고 GW-A가 Active가 되었다. 평소 트래픽을 맡을 라우터를 정하려면 그 라우터에 높은 우선순위와 preempt를 함께 넣어야 한다(도식 7-4).

![도식 7-4](images/ch07/diagram-07-04.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-04.mmd -->

**도식 7-4.** preempt 유무에 따른 결과. 우선순위만 높으면 이미 Active인 라우터가 자리를 지킨다.

3. GW-B의 우선순위를 120으로 두고 preempt를 넣는다.

**C7-21.** GW-B 콘솔
```ios
GW-B> enable
GW-B# configure terminal
GW-B(config)# interface GigabitEthernet0/0
GW-B(config-if)# standby 10 priority 120
GW-B(config-if)# standby 10 preempt
GW-B(config-if)# end
GW-B# show standby brief
```
- 목적: 과제의 우선순위 계획(GW-A 150, GW-B 120, 둘 다 preempt)을 맞춘다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   120 P Standby  10.20.10.2      local           10.20.10.1
```

GW-B의 preempt는 7.5에서 쓰인다. GW-A의 우선순위가 깎여 GW-B보다 낮아질 때 GW-B가 Active를 가져오려면 GW-B에도 preempt가 있어야 한다.

4. GW-A의 LAN 인터페이스를 내렸다가 올린다.

**C7-22.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# shutdown
GW-A(config-if)# end
```
- 목적: Active가 멈춘 상황을 만든다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-23.** GW-B 콘솔, 특권 EXEC 모드
```ios
GW-B# show standby brief
```
- 목적: GW-B가 Active를 이어받았는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   120 P Active   local           unknown         10.20.10.1
```

GW-B가 Active가 되었고 Standby는 없다(`unknown`). 시뮬레이터는 넘김을 즉시 계산한다. 실제 장비에서는 GW-B가 hold time 10초 동안 GW-A의 hello를 받지 못한 뒤에 Active가 되고 그동안 PC의 패킷은 버려진다.

**C7-24.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
```
- 목적: 게이트웨이가 넘어간 뒤 서버까지 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.100.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

게이트웨이는 넘어갔는데 ping이 실패한다. 가는 길은 PC1 → GW-B(가상 MAC) → UP → SRV이다. 돌아오는 길을 UP의 라우팅 표에서 본다.

**C7-25.** UP 콘솔
```ios
UP> enable
UP# show ip route static
```
- 목적: SRV의 응답이 영업 LAN으로 돌아갈 경로를 본다.

```
S       10.20.10.0/24 [1/0] via 10.255.0.2
```

UP은 영업 LAN으로 가는 패킷을 여전히 GW-A(`10.255.0.2`)로 보낸다. GW-A의 Gi0/1은 살아 있으므로 이 정적 경로가 남는다. 관리 거리 10의 플로팅 경로(GW-B 쪽)는 GW-A 쪽 링크가 끊겨야 쓰인다(1장 1.7). GW-A는 LAN 인터페이스가 내려가 영업 LAN 경로가 없으므로 응답을 기본 경로로 UP에 되돌린다. HSRP는 PC가 나가는 첫 홉만 이중화한다. 돌아오는 길은 라우팅이 맡는다. 7.6의 누리마켓은 OSPF가 돌아오는 길을 바꾼다.

**C7-26.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/0
GW-A(config-if)# no shutdown
GW-A(config-if)# end
GW-A# show standby brief
```
- 목적: GW-A가 돌아오면 Active를 되찾는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   150 P Active   local           10.20.10.3      10.20.10.1
```

GW-A(150, preempt)가 GW-B(120)에게서 Active를 되찾았다. GW-A에 preempt가 없었다면 C7-19와 같이 GW-B가 Active로 남는다.

#### 결과가 다를 때

- C7-18에서 GW-A가 Active이다: 「열기」 대신 「실습」으로 랩을 다시 불러왔으면 HSRP 설정이 없어진다. C7-08·C7-10을 다시 넣으면 먼저 넣은 장비가 Active가 된다. 「저장」으로 받은 파일을 「열기」로 연다.
- C7-20 뒤에도 GW-A가 Standby이다: `show standby`의 `Preemption enabled` 줄과 `Priority 150` 줄을 본다. 둘 중 하나가 빠졌다.

## 7.5 상향 회선을 추적하기

GW-A가 고장 나는 곳은 LAN 인터페이스만이 아니다. GW-A의 상향 회선 Gi0/1이 끊기면 GW-A는 LAN 쪽이 살아 있어 hello를 계속 보내고 Active로 남는다. PC의 패킷은 여전히 GW-A로 가지만 GW-A에는 나갈 길이 없다.

인터페이스 추적(interface tracking)은 지정한 인터페이스의 line protocol이 내려가면 HSRP 우선순위를 정한 값만큼 낮춘다. `standby 10 track GigabitEthernet0/1 60`은 Gi0/1이 내려가면 그룹 10의 우선순위를 60 낮춘다. 감소값을 빼면 기본값 10이다. 깎인 우선순위가 Standby보다 낮아지면 preempt를 넣은 Standby가 Active를 가져온다. GW-A 150 − 60 = 90이 GW-B 120보다 작아지므로 GW-B가 Active가 된다. 감소값은 깎인 값이 상대보다 작아지도록 정한다. 감소값이 20이면 130이 남아 GW-A가 Active에 남는다. IP SLA 결과를 추적하는 `track` 객체는 NC 8장에서 다룬다.

### 실습 7-1 (이어서). 추적 없는 상향 회선 장애와 추적 넣기

1. 추적 없이 GW-A의 상향 회선을 끊는다.

**C7-27.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/1
GW-A(config-if)# shutdown
GW-A(config-if)# end
GW-A# show standby brief
```
- 목적: 상향 회선이 끊겨도 GW-A가 Active로 남는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   150 P Active   local           10.20.10.3      10.20.10.1
```

**C7-28.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
```
- 목적: Active가 나갈 길을 잃었을 때 PC가 받는 결과를 본다.

```
Reply from 10.20.10.2: Destination host unreachable.
Reply from 10.20.10.2: Destination host unreachable.
Reply from 10.20.10.2: Destination host unreachable.
Reply from 10.20.10.2: Destination host unreachable.

Ping statistics for 10.20.100.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`Destination host unreachable`을 보낸 장비는 `10.20.10.2`, GW-A이다. GW-A가 패킷을 받았지만 SRV로 가는 경로가 없어 ICMP 도달 불가 메시지를 돌려보냈다.

**C7-29.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# show ip route 0.0.0.0
```
- 목적: GW-A의 기본 경로가 남아 있는지 본다.

```
% Network not in table
```

기본 경로의 다음 홉 `10.255.0.1`은 Gi0/1의 대역에 있다. Gi0/1이 내려가 연결 경로가 사라지자 기본 경로도 라우팅 표에서 빠졌다(1장 1.3의 재귀 조회).

2. Gi0/1을 되살리고 추적을 넣는다.

**C7-30.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/1
GW-A(config-if)# no shutdown
GW-A(config-if)# interface GigabitEthernet0/0
GW-A(config-if)# standby 10 track GigabitEthernet0/1 60
GW-A(config-if)# end
```
- 목적: Gi0/1이 내려가면 그룹 10의 우선순위를 60 낮추게 한다. 추적은 HSRP를 넣은 Gi0/0에 설정하고 추적 대상으로 Gi0/1을 적는다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-31.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# show standby
```
- 목적: 추적이 들어갔는지 본다.

```
  State is Active
  Preemption enabled
  Active router is local
  Standby router is 10.20.10.3
  Priority 150 (configured 150)
    Track interface GigabitEthernet0/1 state Up decrement 60
```

마지막 줄이 추적 항목이다. 추적 대상 Gi0/1이 `Up`이므로 우선순위는 설정값과 같은 150이다.

3. 다시 상향 회선을 끊는다.

**C7-32.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/1
GW-A(config-if)# shutdown
GW-A(config-if)# end
GW-A# show standby
```
- 목적: 추적이 우선순위를 깎아 Active가 넘어가는지 본다.

```
  State is Standby
  Active router is 10.20.10.3
  Standby router is local
  Priority 90 (configured 150)
    Track interface GigabitEthernet0/1 state Down decrement 60
```

![화면 7-5](images/ch07/screen-07-05.png)

**화면 7-5.** 추적을 넣은 뒤 Gi0/1을 끊은 GW-A의 `show standby`. `Priority 90 (configured 150)`과 `Track interface GigabitEthernet0/1 state Down decrement 60`이 보인다.
<!-- 촬영: nb-07a 정답 적용, pre로 GW-A interface GigabitEthernet0/1 shutdown, GW-A show standby(C7-32와 같은 출력). shots/ch07.json 07-05 -->

`Priority 90 (configured 150)`은 150 − 60 = 90이다. 90은 GW-B의 120보다 작으므로 preempt를 넣은 GW-B가 Active를 가져왔고 GW-A는 Standby가 되었다.

**C7-33.** GW-B 콘솔, 특권 EXEC 모드
```ios
GW-B# show standby brief
```
- 목적: GW-B 쪽에서 넘김을 확인한다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   120 P Active   local           10.20.10.2      10.20.10.1
```

**C7-34.** PC1 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
C:\> tracert 10.20.100.10
```
- 목적: 넘김 뒤의 통신과 첫 홉을 본다.

```
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
...
  1   0 ms      0 ms      0 ms      10.20.10.3
  2   0 ms      0 ms      0 ms      10.255.0.5
  3   0 ms      0 ms      0 ms      10.20.100.10
```

첫 홉이 C7-03의 `10.20.10.2`에서 `10.20.10.3`(GW-B)으로 바뀌었다. PC1의 게이트웨이 설정과 ARP 표의 MAC은 바뀌지 않았다. 돌아오는 길은 UP의 플로팅 경로가 맡는다. GW-A 쪽 링크가 끊겨 UP의 주 경로가 빠지고 관리 거리 10의 GW-B 쪽 경로가 라우팅 표에 올랐다.

![도식 7-5](images/ch07/diagram-07-05.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-05.mmd -->

**도식 7-5.** 추적이 있을 때 GW-A Gi0/1이 끊긴 뒤의 경로. 굵은 선이 PC1 → SRV 경로이다. 추적이 없으면 GW-A가 150으로 Active에 남아 PC1의 패킷을 받고 기본 경로가 없어 버린다(C7-28).

4. 상향 회선을 되살린다.

**C7-35.** GW-A 콘솔, 특권 EXEC 모드
```ios
GW-A# configure terminal
GW-A(config)# interface GigabitEthernet0/1
GW-A(config-if)# no shutdown
GW-A(config-if)# end
GW-A# show standby brief
```
- 목적: 우선순위가 150으로 돌아와 GW-A가 Active를 되찾는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Gi0/0       10   150 P Active   local           10.20.10.3      10.20.10.1
```

**C7-36.** PC2 명령 프롬프트
```cmd
C:\> ping 10.20.100.10
```
- 목적: PC2도 가상 게이트웨이로 서버에 닿는지 본다.

```
Request timed out.
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
Reply from 10.20.100.10: bytes=32 time<1ms TTL=126
```

5. 상단 「채점」을 누른다. 11개 항목이 모두 통과하고 `18 / 18점 (100%)`이 나온다.

![화면 7-6](images/ch07/screen-07-06.png)

**화면 7-6.** nb-07a 채점 결과. 두 라우터의 상태·우선순위·preempt, 버전 2와 가상 MAC, 추적, PC 두 대의 게이트웨이와 ping이 통과했다.
<!-- 촬영: nb-07a 정답 적용 뒤 「채점」 대화 상자. shots/ch07.json 07-06 -->

채점은 지금 상태만 본다. 상향 회선을 내렸을 때 GW-B가 넘겨받는지는 C7-32~C7-34의 출력으로 확인한 것이 근거이다. 채점 항목의 「GW-A가 Gi0/1을 추적(감소 60)」은 설정 줄을 본다.

#### 결과가 다를 때

- C7-32에서 `Priority 90`인데 GW-A가 Active로 남는다: GW-B의 `show standby brief`에 `P`가 있는지 본다. 깎인 Active를 밀어내는 쪽은 Standby이므로 GW-B에 preempt가 없으면 넘김이 일어나지 않는다.
- `Track interface` 줄이 없다: 추적을 Gi0/1 인터페이스 모드에서 넣었다. HSRP가 있는 Gi0/0 모드에서 넣는다.
- 우선순위가 140이다: 감소값을 빠뜨려 기본값 10이 쓰였다. `standby 10 track GigabitEthernet0/1 60`을 다시 넣는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch07/`의 `C7-08-GW-A-hsrp.txt`·`C7-10-GW-B-hsrp.txt`를 붙여 넣고 PC1·PC2의 기본 게이트웨이를 `10.20.10.1`로 바꾼다.

## 7.6 누리마켓: VLAN마다 Active 나누기

누리마켓 본사는 1~6장 동안 `HQ-D1`의 SVI 주소 `.1`을 부서 VLAN의 게이트웨이로 썼고 `HQ-D2`의 SVI는 `.3`이었다. 4장의 DHCP 풀은 `default-router`로 `.1`을 나눠 준다. HSRP를 넣으면서 `HQ-D1`의 실주소를 `.2`로 옮기고 `.1`을 가상 IP로 만든다. PC와 DHCP 풀은 계속 `.1`을 쓰므로 바꿀 필요가 없다.

한 장비가 모든 VLAN의 Active이면 다른 장비는 평소에 트래픽을 받지 않는다. VLAN마다 Active를 나누면 두 분배 스위치와 두 상향 링크가 모두 쓰인다. 어느 VLAN을 어느 장비에 맡길지는 STP 루트 배치에 맞춘다. 층 스위치의 업링크 가운데 한쪽이 STP로 막히는 망(NA 6장 6.6의 n1)에서 VLAN 10의 루트가 `HQ-D2`이고 Active가 `HQ-D1`이면, VLAN 10 프레임은 `HQ-D2` 쪽 업링크로 올라가 분배 스위치 사이 링크를 건너 `HQ-D1`에 닿는다. 루트와 Active를 같은 장비에 두면 층 스위치에서 Active까지 한 구간으로 간다. nb-07b의 시작 설정은 VLAN 10·30·99의 루트가 `HQ-D1`, 20·40이 `HQ-D2`이다(C7-39·C7-40). NA 6장 표 6-8과 VLAN 20·30의 배치가 다르므로 이 랩의 루트 배치를 따른다.

**표 7-7.** 누리마켓 VLAN별 HSRP 계획(그룹 번호 = VLAN 번호, 버전 2).

| VLAN | 가상 IP | `HQ-D1` 실주소 | `HQ-D2` 실주소 | 평소 Active | Active 쪽 우선순위·추적 | Standby 쪽 |
|---|---|---|---|---|---|---|
| 10 영업 | 10.20.10.1 | .2 | .3 | `HQ-D1` | 110, Gi0/1 감소 20 | 100 |
| 20 개발 | 10.20.20.1 | .2 | .3 | `HQ-D2` | 110, Gi0/1 감소 20 | 100 |
| 30 경영지원 | 10.20.30.1 | .2 | .3 | `HQ-D1` | 110, Gi0/1 감소 20 | 100 |
| 40 손님 | 10.20.40.1 | .2 | .3 | `HQ-D2` | 110, Gi0/1 감소 20 | 100 |
| 99 관리 | 10.20.99.1 | .2 | .3 | `HQ-D1` | 110, Gi0/1 감소 20 | 100 |

모든 그룹의 양쪽에 preempt를 넣는다. 상향 링크가 끊긴 Active는 110 − 20 = 90이 되어 상대(100)보다 낮아진다. 상대의 preempt로 넘어가고 링크가 돌아오면 자기 preempt로 되찾는다.

![도식 7-6](images/ch07/diagram-07-06.png)
<!-- 도식 원본: diagrams/ch07/diagram-07-06.mmd -->

**도식 7-6.** 누리마켓 VLAN별 Active와 STP 루트 배치. PC의 게이트웨이는 VLAN과 상관없이 `.1`이고 그 `.1`에 답하는 장비가 VLAN마다 다르다.

### 무중단 주소 이전 순서

`HQ-D1` SVI의 `.1`은 지금 PC들이 쓰는 게이트웨이이다. 실주소와 가상 IP를 옮기는 순서에 따라 통신이 끊기는 시간이 달라진다.

**표 7-8.** 주소를 옮기는 순서 판단.

| 순서 | 일어나는 일 | 판단 |
|---|---|---|
| (가) `HQ-D2`에 먼저 HSRP를 넣는다 | `HQ-D2`가 혼자 그룹을 만들어 Active가 되고 `.1`에 답한다. `HQ-D1` SVI도 아직 `.1`이다. 한 대역에 `.1`의 주인이 둘이 되어 주소 충돌이 난다 | 쓰지 않는다 |
| (나) `HQ-D1` 실주소를 `.2`로 바꾸고 나중에 HSRP를 넣는다 | 두 작업 사이에 `.1`에 답하는 장비가 없다. 그동안 PC는 다른 대역에 나가지 못한다(C7-43) | 쓰지 않는다 |
| (다) `HQ-D1`의 같은 인터페이스 모드에서 실주소 변경과 HSRP 줄을 이어서 넣고 `HQ-D1`이 Active인 것을 확인한 뒤 `HQ-D2`를 넣는다 | `.1`이 비는 시간이 두 줄 사이로 줄어든다. `HQ-D2`는 Active가 있는 그룹에 Standby로 들어간다 | 쓴다 |

(가)의 `HQ-D2`는 `HQ-D1`이 HSRP를 모르므로 hello를 받지 못해 혼자 Active가 된다. 가상 IP를 먼저 준비하는 장비는 지금 `.1`을 쓰는 `HQ-D1`이어야 한다. 아래 실습에서는 VLAN 10에서 (나)의 끊김을 한 번 확인하고 HSRP를 넣은 뒤, 나머지 VLAN을 (다)로 옮긴다.

### 실습 7-2. 누리마켓 분배 스위치 HSRP (약 40분)

- 목표: `HQ-D1`·`HQ-D2`의 SVI 10·20·30·40·99에 HSRP 버전 2를 넣어 표 7-7대로 VLAN마다 Active를 나누고 상향 링크를 추적해 넘김과 되찾기를 확인한다.
- 랩: `NB 7-2 — 누리마켓 분배 스위치 HSRP`(nb-07b-hsrp-svi). 시작 상태는 6장 실습 6-3의 정답이다. `HQ-D1` SVI가 `.1`, `HQ-D2` SVI가 `.3`이고 PC는 DHCP로 받은 게이트웨이 `.1`을 쓴다.
- 예제: `examples/ch07/`

1. 시작 상태를 확인한다.

**C7-37.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip interface brief | include Vlan
```
- 목적: SVI의 실주소를 기록한다.

```
Vlan10                 10.20.10.1      YES manual up                    up
Vlan20                 10.20.20.1      YES manual up                    up
Vlan30                 10.20.30.1      YES manual up                    up
Vlan40                 10.20.40.1      YES manual up                    up
Vlan99                 10.20.99.1      YES manual up                    up
```

**C7-38.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show running-config | include pool|default-router
```
- 목적: DHCP 풀이 PC에게 주는 게이트웨이를 본다.

```
ip dhcp pool VLAN10
 default-router 10.20.10.1
ip dhcp pool VLAN20
 default-router 10.20.20.1
ip dhcp pool VLAN30
 default-router 10.20.30.1
ip dhcp pool VLAN40
 default-router 10.20.40.1
```

네 풀 모두 `.1`이다. `.1`이 가상 IP가 되어도 풀은 고치지 않는다. 마지막 줄의 `ip nat pool HQ-POOL`은 5장의 NAT 풀이다.

**C7-39.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show spanning-tree vlan 10 | include root
HQ-D1# show spanning-tree vlan 30 | include root
HQ-D1# show spanning-tree vlan 99 | include root
```
- 목적: `HQ-D1`이 루트인 VLAN을 확인한다.

```
             This bridge is the root
```

세 명령 모두 `This bridge is the root`를 낸다. `HQ-D1`은 VLAN 10·30·99의 루트이다.

**C7-40.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# show spanning-tree vlan 20 | include root
HQ-D2# show spanning-tree vlan 40 | include root
```
- 목적: `HQ-D2`가 루트인 VLAN을 확인한다.

```
             This bridge is the root
```

두 명령 모두 같은 줄을 낸다. 표 7-7의 평소 Active는 이 루트 배치를 따른다.

**C7-41.** PC-10 명령 프롬프트
```cmd
C:\> tracert 203.0.113.200
```
- 목적: 바꾸기 전의 첫 홉을 기록한다.

```
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   *         0 ms      0 ms      203.0.113.1
  4   *         0 ms      0 ms      203.0.113.200
```

첫 홉 `10.20.10.1`은 지금 `HQ-D1` SVI의 실주소이다. 3·4홉 첫 칸의 `*`는 `HQ-R1`과 `ISP1`이 다음 장비의 MAC을 ARP로 찾는 동안 버린 첫 요청이다.

2. 표 7-8의 (나)를 VLAN 10에서 확인한다. `HQ-D1` Vlan10의 실주소만 `.2`로 바꾼다.

**C7-42.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# ip address 10.20.10.2 255.255.255.0
HQ-D1(config-if)# end
```
- 목적: 실주소를 가상 IP보다 먼저 옮긴다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-43.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
C:\> arp -a
```
- 목적: `.1`이 빈 동안의 통신을 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
...
  Internet Address      Physical Address      Type
  10.20.10.3            00ee.1329.7881        dynamic
```

ping이 모두 실패하고 ARP 표에 `10.20.10.1` 항목이 없다. `10.20.10.1`의 MAC을 묻는 ARP 요청에 답하는 장비가 없다. 남은 `10.20.10.3`은 `HQ-D2` SVI이다. C7-41의 `tracert` 응답 가운데 `HQ-D2`를 거쳐 돌아온 것이 있었고, 그때 `HQ-D2`가 PC-10의 MAC을 ARP로 물으면서 PC-10도 `HQ-D2`의 MAC을 배웠다.

3. 같은 SVI에 HSRP를 넣는다.

**C7-44.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 10 ip 10.20.10.1
HQ-D1(config-if)# standby 10 priority 110
HQ-D1(config-if)# standby 10 preempt
HQ-D1(config-if)# standby 10 track GigabitEthernet0/1 20
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: VLAN 10의 가상 IP `.1`을 만들고 표 7-7의 우선순위·preempt·추적을 넣는다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   110 P Active   local           unknown         10.20.10.1
```

그룹 10에 `HQ-D1`만 있으므로 Active이고 Standby는 `unknown`이다.

**C7-45.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
```
- 목적: 가상 IP가 생긴 뒤 통신이 돌아왔는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
```

> **실제 장비에서는** C7-42 직후에도 PC-10의 ARP 캐시에 `10.20.10.1` → `HQ-D1` SVI MAC 항목이 남아 있는 동안은 통신이 이어질 수 있다. `HQ-D1`은 자기 MAC으로 온 프레임을 계속 라우팅하기 때문이다. 캐시가 만료된 PC와 새로 켠 PC는 `.1`의 응답을 받지 못한다. 시뮬레이터는 주소가 바뀌면 PC의 ARP 표에서 그 항목을 즉시 지운다. HSRP가 Active가 되면 실제 장비는 gratuitous ARP로 PC의 캐시를 가상 MAC으로 고친다.

4. 나머지 SVI를 (다) 순서로 옮긴다. 한 인터페이스 모드 안에서 실주소 줄 다음에 HSRP 줄을 이어서 넣는다. VLAN 20·40은 `HQ-D2`가 Active이므로 `HQ-D1` 쪽에는 우선순위와 추적을 넣지 않는다.

**C7-46.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 20
HQ-D1(config-if)# ip address 10.20.20.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 20 ip 10.20.20.1
HQ-D1(config-if)# standby 20 preempt
HQ-D1(config-if)# interface vlan 30
HQ-D1(config-if)# ip address 10.20.30.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 30 ip 10.20.30.1
HQ-D1(config-if)# standby 30 priority 110
HQ-D1(config-if)# standby 30 preempt
HQ-D1(config-if)# standby 30 track GigabitEthernet0/1 20
HQ-D1(config-if)# interface vlan 40
HQ-D1(config-if)# ip address 10.20.40.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 40 ip 10.20.40.1
HQ-D1(config-if)# standby 40 preempt
HQ-D1(config-if)# interface vlan 99
HQ-D1(config-if)# ip address 10.20.99.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 99 ip 10.20.99.1
HQ-D1(config-if)# standby 99 priority 110
HQ-D1(config-if)# standby 99 preempt
HQ-D1(config-if)# standby 99 track GigabitEthernet0/1 20
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: `HQ-D1`의 나머지 SVI를 옮기고 가상 IP를 만든다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   110 P Active   local           unknown         10.20.10.1
Vl20        20   100 P Active   local           unknown         10.20.20.1
Vl30        30   110 P Active   local           unknown         10.20.30.1
Vl40        40   100 P Active   local           unknown         10.20.40.1
Vl99        99   110 P Active   local           unknown         10.20.99.1
```

다섯 그룹 모두 `HQ-D1` 혼자이므로 Active이다. VLAN 20·40은 `HQ-D2`가 들어오면 넘어간다.

5. `HQ-D2`의 SVI에 HSRP를 넣는다. 실주소 `.3`은 바꾸지 않는다.

**C7-47.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface vlan 10
HQ-D2(config-if)# standby version 2
HQ-D2(config-if)# standby 10 ip 10.20.10.1
HQ-D2(config-if)# standby 10 preempt
HQ-D2(config-if)# interface vlan 20
HQ-D2(config-if)# standby version 2
HQ-D2(config-if)# standby 20 ip 10.20.20.1
HQ-D2(config-if)# standby 20 priority 110
HQ-D2(config-if)# standby 20 preempt
HQ-D2(config-if)# standby 20 track GigabitEthernet0/1 20
HQ-D2(config-if)# interface vlan 30
HQ-D2(config-if)# standby version 2
HQ-D2(config-if)# standby 30 ip 10.20.30.1
HQ-D2(config-if)# standby 30 preempt
HQ-D2(config-if)# interface vlan 40
HQ-D2(config-if)# standby version 2
HQ-D2(config-if)# standby 40 ip 10.20.40.1
HQ-D2(config-if)# standby 40 priority 110
HQ-D2(config-if)# standby 40 preempt
HQ-D2(config-if)# standby 40 track GigabitEthernet0/1 20
HQ-D2(config-if)# interface vlan 99
HQ-D2(config-if)# standby version 2
HQ-D2(config-if)# standby 99 ip 10.20.99.1
HQ-D2(config-if)# standby 99 preempt
HQ-D2(config-if)# end
HQ-D2# show standby brief
```
- 목적: 표 7-7의 `HQ-D2` 쪽 설정을 넣는다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   100 P Standby  10.20.10.2      local           10.20.10.1
Vl20        20   110 P Active   local           10.20.20.2      10.20.20.1
Vl30        30   100 P Standby  10.20.30.2      local           10.20.30.1
Vl40        40   110 P Active   local           10.20.40.2      10.20.40.1
Vl99        99   100 P Standby  10.20.99.2      local           10.20.99.1
```

VLAN 20·40은 `HQ-D2`(110, preempt)가 `HQ-D1`(100)에게서 Active를 가져왔다. VLAN 10·30·99는 `HQ-D1`이 Active이고 `HQ-D2`가 Standby로 들어갔다.

**C7-48.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show standby brief
```
- 목적: `HQ-D1` 쪽에서 표 7-7과 맞춰 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   110 P Active   local           10.20.10.3      10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   110 P Active   local           10.20.30.3      10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   110 P Active   local           10.20.99.3      10.20.99.1
```

![화면 7-7](images/ch07/screen-07-07.png)

**화면 7-7.** `HQ-D1`의 `show standby brief`. VLAN 10·30·99는 `110 P Active`, VLAN 20·40은 `100 P Standby`이고 상대 주소는 모두 `HQ-D2`의 `.3`이다.
<!-- 촬영: nb-07b 정답 적용, HQ-D1 show standby brief(C7-48과 같은 출력). shots/ch07.json 07-07 -->

`Interface` 칸의 `Vl10`은 `Vlan10`의 줄임이다. 두 장비의 출력이 표 7-7과 같다.

**C7-49.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show standby vlan 10
```
- 목적: VLAN 10 그룹만 골라 가상 MAC과 추적을 본다.

```
Vlan10 - Group 10 (version 2)
  State is Active
  Virtual IP address is 10.20.10.1
  Active virtual MAC address is 0000.0c9f.f00a
    Local virtual MAC address is 0000.0c9f.f00a (v2 default)
  Hello time 3 sec, hold time 10 sec
  Preemption enabled
  Active router is local
  Standby router is 10.20.10.3
  Priority 110 (configured 110)
    Track interface GigabitEthernet0/1 state Up decrement 20
  Group name is "hsrp-Vl10-10" (default)
```

`show standby` 뒤에 인터페이스를 붙이면 그 인터페이스의 그룹만 나온다. 그룹 번호를 더 붙이면(`show standby vlan 10 10`) 그 그룹 하나만, 끝에 `brief`를 붙이면 요약 형식으로 나온다. 그룹 10의 가상 MAC은 7.2의 nb-07a와 같은 `0000.0c9f.f00a`이다. 가상 MAC은 그룹 번호로 정해지므로 다른 LAN에서 같은 그룹 번호를 써도 된다.

**C7-50.** PC-10 명령 프롬프트
```cmd
C:\> tracert 203.0.113.200
```
- 목적: VLAN 10의 첫 홉이 `HQ-D1`인지 본다.

```
  1   0 ms      0 ms      0 ms      10.20.10.2
  2   0 ms      0 ms      0 ms      10.255.0.1
```

**C7-51.** PC-20 명령 프롬프트
```cmd
C:\> tracert 203.0.113.200
```
- 목적: VLAN 20의 첫 홉이 `HQ-D2`인지 본다.

```
  1   0 ms      0 ms      0 ms      10.20.20.3
  2   0 ms      0 ms      0 ms      10.255.0.5
```

PC-10은 `HQ-D1`(`.2`)과 그 상향 링크(`HQ-R1` Gi0/0 `10.255.0.1`)로, PC-20은 `HQ-D2`(`.3`)와 그 상향 링크(`HQ-R1` Gi0/1 `10.255.0.5`)로 나간다. 두 PC의 게이트웨이는 모두 `.1`이다.

6. `HQ-D1`의 상향 링크를 끊는다.

**C7-52.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# shutdown
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: 추적이 `HQ-D1`의 Active 그룹 우선순위를 깎는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   90  P Standby  10.20.10.3      local           10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   90  P Standby  10.20.30.3      local           10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   90  P Standby  10.20.99.3      local           10.20.99.1
```

추적을 넣은 VLAN 10·30·99의 우선순위가 110 − 20 = 90이 되어 Standby로 내려갔다. 추적이 없는 VLAN 20·40은 100에서 바뀌지 않았다.

**C7-53.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show standby vlan 10
```
- 목적: 깎인 우선순위와 추적 상태를 본다.

```
  State is Standby
  Active router is 10.20.10.3
  Standby router is local
  Priority 90 (configured 110)
    Track interface GigabitEthernet0/1 state Down decrement 20
```

**C7-54.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show standby brief
```
- 목적: `HQ-D2`가 다섯 그룹을 모두 맡았는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   100 P Active   local           10.20.10.2      10.20.10.1
Vl20        20   110 P Active   local           10.20.20.2      10.20.20.1
Vl30        30   100 P Active   local           10.20.30.2      10.20.30.1
Vl40        40   110 P Active   local           10.20.40.2      10.20.40.1
Vl99        99   100 P Active   local           10.20.99.2      10.20.99.1
```

![화면 7-8](images/ch07/screen-07-08.png)

**화면 7-8.** `HQ-D1` 상향 링크를 끊은 뒤 `HQ-D2`의 `show standby brief`. 다섯 그룹이 모두 Active이고 Standby는 `HQ-D1`의 `.2`이다.
<!-- 촬영: nb-07b 정답 적용, pre로 HQ-D1 interface GigabitEthernet0/1 shutdown, HQ-D2 show standby brief(C7-54와 같은 출력). shots/ch07.json 07-08 -->

**C7-55.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
C:\> tracert 203.0.113.200
```
- 목적: VLAN 10 PC가 `HQ-D2`를 거쳐 인터넷에 닿는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
...
  1   0 ms      0 ms      0 ms      10.20.10.3
  2   0 ms      0 ms      0 ms      10.255.0.5
  3   0 ms      0 ms      0 ms      203.0.113.1
  4   0 ms      0 ms      0 ms      203.0.113.200
```

첫 홉이 `HQ-D2`(`.3`)로 바뀌었다. 돌아오는 길은 OSPF가 바꾼다. `HQ-D1`의 상향 링크가 끊기면 `HQ-R1`은 `HQ-D1`을 거치는 경로를 잃고 `HQ-D2` 쪽 경로(3장 3.7)로만 보낸다. 7.4의 nb-07a에서 정적 경로가 돌아오는 길을 막았던 것과 다르다.

7. 상향 링크를 되살린다.

**C7-56.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: `HQ-D1`이 preempt로 VLAN 10·30·99의 Active를 되찾는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   110 P Active   local           10.20.10.3      10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   110 P Active   local           10.20.30.3      10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   110 P Active   local           10.20.99.3      10.20.99.1
```

8. 4장 4.6의 실험을 다시 한다. 이번에는 `HQ-D1`의 하향 트렁크를 끊어 `HQ-D1`의 SVI가 모두 내려가게 한다.

**C7-57.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/2
HQ-D1(config-if)# shutdown
HQ-D1(config-if)# end
```
- 목적: `HQ-D1`이 부서 VLAN에서 사라진 상황을 만든다. Gi0/2는 `HQ-A1`로 가는 유일한 트렁크라 끊으면 VLAN에 올라온 포트가 없어 SVI가 모두 내려간다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C7-58.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show standby brief
```
- 목적: `HQ-D2`가 모든 그룹을 맡았는지 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   100 P Active   local           unknown         10.20.10.1
Vl20        20   110 P Active   local           unknown         10.20.20.1
Vl30        30   100 P Active   local           unknown         10.20.30.1
Vl40        40   110 P Active   local           unknown         10.20.40.1
Vl99        99   100 P Active   local           unknown         10.20.99.1
```

Standby가 모두 `unknown`이다. `HQ-D1`의 hello가 VLAN에 닿지 않는다.

**C7-59.** PC-10 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
```
- 목적: 영업 PC가 인터넷을 쓰는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
```

**C7-60.** PC-30 명령 프롬프트
```cmd
C:\> ping 203.0.113.200
```
- 목적: 경영지원 PC도 같은지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
```

4장 C4-37에서 실패했던 「게이트웨이 장비가 멈춘 VLAN의 PC → 밖」이 이제 성공한다. PC-10·PC-30의 게이트웨이 `.1`을 `HQ-D2`가 이어받았다.

**C7-61.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/2
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: 트렁크를 되살려 평소 배치로 돌린다.

```
Vl10        10   110 P Active   local           10.20.10.3      10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   110 P Active   local           10.20.30.3      10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   110 P Active   local           10.20.99.3      10.20.99.1
```

**C7-62.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show running-config interface Vlan10
```
- 목적: VLAN 10 SVI의 최종 설정을 확인한다.

```
interface Vlan10
 ip address 10.20.10.2 255.255.255.0
 ip helper-address 10.0.20.1
 standby version 2
 standby 10 ip 10.20.10.1
 standby 10 priority 110
 standby 10 preempt
 standby 10 track GigabitEthernet0/1 20
end
```

4장의 릴레이(`ip helper-address`)는 남아 있다. 릴레이 요청의 giaddr은 SVI의 실주소이므로 이제 `HQ-D1`은 `10.20.10.2`를 giaddr로 쓴다. HQ-R1의 풀 VLAN10은 `10.20.10.0/24` 대역이므로 같은 풀이 쓰인다. 손님 VLAN 40의 ACL `GUEST-IN`은 6장 6.7에서 두 장비의 SVI 40에 모두 걸었으므로 Active가 `HQ-D2`여도 정책이 유지된다.

9. 상단 「채점」을 누른다. 18개 항목이 모두 통과하고 `30 / 30점 (100%)`이 나온다.

![화면 7-9](images/ch07/screen-07-09.png)

**화면 7-9.** nb-07b 채점 결과 30/30점. 넘김 항목 네 개(상향 링크 장애 두 가지, 하향 트렁크 장애, 되찾기)가 통과했다. 대화 상자 높이 때문에 아래쪽 두 항목(PC-40 → PC-10 차단, PC-40 → INET)은 화면 밖에 있다.
<!-- 촬영: nb-07b 정답 적용 뒤 「채점」 대화 상자. shots/ch07.json 07-09 -->

넘김 항목은 지금 망을 복사한 뒤 복사본에서 장애를 넣고 결과를 본다. 「HQ-D1 상향 링크 장애」는 C7-52의 `shutdown`을 넣고 `HQ-D2`의 VLAN 10·30 Active와 PC-10 → INET ping을, 「HQ-D2 상향 링크 장애」는 반대로 `HQ-D1`의 VLAN 20 Active와 PC-20 → INET을 본다. 「HQ-D1이 멈춰도」는 C7-57, 「되찾음」은 C7-52 뒤 C7-56을 넣고 `HQ-D1`의 VLAN 10이 `110 P Active`인지 본다. 추적과 preempt 설정 줄은 채점하지 않고 이 넘김 결과로 판단한다. 학습자의 망은 바뀌지 않는다.

#### 결과가 다를 때

- `show standby brief`에서 `HQ-D2`의 VLAN 20이 Standby이다: `HQ-D2` Vlan20에 `standby 20 priority 110`과 `standby 20 preempt`가 모두 있는지 본다. 우선순위가 같으면 시뮬레이터는 먼저 Active가 된 `HQ-D1`을 유지한다.
- 넘김 항목 「HQ-D1 상향 링크 장애」만 실패한다: `HQ-D1` 그룹 10·30의 `show standby vlan 10`에 `Track interface GigabitEthernet0/1`이 있는지, 감소값이 20 이상인지 본다. 감소값이 10이면 110 − 10 = 100으로 `HQ-D2`(100)와 같아져 넘어가지 않는다. `HQ-D2`의 그룹 10·30에 preempt가 있는지도 본다.
- 「되찾음」만 실패한다: `HQ-D1` 그룹 10의 `P` 칸을 본다.
- PC-10 → INET이 실패하고 `HQ-D1` Vlan10이 `.1`이다: C7-42가 빠져 실주소와 가상 IP가 같다. 실주소를 `.2`로 바꾼다.

#### 원상복구

이 실습의 끝 상태(정답, 상향 링크와 하향 트렁크를 올린 상태)를 8장으로 넘긴다. 8장 실습 8-2(nb-08b-branch-gre)는 이 랩의 정답 상태에서 시작한다. 따로 다시 할 때는 랩을 다시 불러오고 `examples/ch07/`의 `C7-42-HQ-D1-hsrp.txt`(HQ-D1), `C7-47-HQ-D2-hsrp.txt`(HQ-D2)를 차례로 붙여 넣는다.

## 7.7 실제 장비와의 차이

- Active 넘김이 즉시 일어난다(C7-23, C7-32, C7-54). 실제 장비는 Active가 멈춘 뒤 hold time(기본 10초) 동안 hello를 받지 못해야 넘기므로 그동안 PC의 ping이 몇 개 실패한다. 추적이나 preempt로 넘길 때는 Active가 스스로 물러나므로 더 짧다.
- `standby timers`, `standby authentication`은 설정과 `show standby` 출력에만 반영되고 동작(hello 주기, 인증 불일치)에는 반영되지 않는다. 실제 `show standby`에는 다음 hello 시각, Standby 라우터의 우선순위와 만료 시간 같은 줄이 더 있다.
- `show standby`의 상태는 Init·Listen·Standby·Active만 나온다. 상태가 바뀔 때의 로그(`%HSRP-5-STATECHANGE`)에는 Speak 단계가 나오지만 Learn은 나오지 않고, 단계 사이의 시간도 없다. `debug standby`는 `STANDBY debugging is on` 한 줄만 낸다.
- 시뮬레이션 모드에 HSRP hello, 넘김 때의 gratuitous ARP가 기록되지 않는다. 넘긴 직후 스위치의 `show mac address-table`에는 가상 MAC이 옛 Active 쪽 포트로 남아 있고 다음 프레임부터 새 Active 쪽으로 전달된다.
- 우선순위가 같을 때 장비가 함께 켜지면 실주소가 큰 쪽이 Active가 된다(C7-18). 설정을 하나씩 넣을 때는 먼저 Active가 된 쪽이 남는다(C7-11).
- 가상 IP의 주인이 둘이어도(표 7-8의 (가)) 주소 충돌 로그가 나오지 않는다. 시뮬레이터에서 인터페이스 실주소와 같은 가상 IP도 경고 없이 받아들인다. 실제 장비에서는 가상 IP로 대역 안의 비어 있는 주소를 쓴다.
- PC가 가상 게이트웨이와 통신하면 PC의 ARP 표에 Active 라우터의 실주소 항목이 함께 생긴다(C7-13). 인터페이스 주소를 바꾸면 PC의 ARP 표에서 그 항목이 즉시 지워진다(C7-43).

## 7.8 정리

- PC는 기본 게이트웨이 주소 하나의 MAC으로 다른 대역 패킷을 보낸다. 그 장비가 멈추면 같은 LAN의 다른 라우터가 살아 있어도 통신이 끊긴다(C7-05·C7-06, 도식 7-3 위쪽).
- FHRP는 라우터 여러 대가 가상 IP 하나를 함께 맡는다. HSRP에서는 Active가 가상 IP에 대한 ARP에 가상 MAC으로 답한다. 버전 2, 그룹 10의 가상 MAC은 `0000.0c9f.f00a`이다. Active가 바뀌어도 PC의 게이트웨이와 ARP 표는 바뀌지 않는다(표 7-2, 표 7-3, 화면 7-2, C7-13).
- `standby version 2`, `standby <그룹> ip <가상 IP>`로 그룹을 만들고 `show standby brief`의 `Pri`·`P`·`State`·`Active`·`Standby`·`Virtual IP` 칸으로 상태를 읽는다. 같은 그룹 번호·가상 IP·버전이어야 한 그룹이 된다(표 7-4, 표 7-5, 화면 7-3).
- 우선순위가 높은 쪽이 Active가 되고 같으면 실주소가 큰 쪽이 이긴다. 이미 Active가 있으면 preempt가 있어야 우선순위가 높은 라우터가 Active를 가져온다(C7-18~C7-20, 도식 7-4, 화면 7-4). HSRP는 나가는 첫 홉만 이중화하고 돌아오는 길은 라우팅이 맡는다(C7-24·C7-25).
- `standby <그룹> track <인터페이스> <감소값>`은 상향 회선이 끊기면 우선순위를 깎는다. GW-A 150 − 60 = 90 < GW-B 120이 되어 preempt를 넣은 GW-B가 넘겨받았다(C7-28, C7-32~C7-34, 도식 7-5, 화면 7-5).
- 누리마켓은 `HQ-D1` SVI를 `.2`로 옮기고 `.1`을 가상 IP로 만들어 VLAN 10·30·99는 `HQ-D1`, 20·40은 `HQ-D2`가 Active를 맡는다(STP 루트와 같은 배치). `HQ-D1`의 상향 링크나 하향 트렁크가 끊겨도 PC는 `HQ-D2`를 거쳐 인터넷에 닿았다(표 7-7, 표 7-8, 도식 7-6, 화면 7-7~7-9). 남긴 기록: C7-05, 화면 7-2, C7-18, C7-28·C7-32, C7-43, C7-54.

## 7.9 확인 문제

1. HSRP 그룹 25의 가상 MAC을 버전 1과 버전 2로 각각 쓰라.
2. 어떤 라우터의 `show standby brief`에 다음 줄이 나온다. 이 라우터의 상태, 지금 Active 라우터의 주소, preempt 설정 여부, 이 라우터의 실주소가 `10.20.30.2`인지 `10.20.30.3`인지 쓰라.
   `Vl30        30   90  P Standby  10.20.30.3      local           10.20.30.1`
3. 우선순위 100인 R1이 Active이고 R2는 Standby이다. R2에 `standby 1 priority 200`만 넣었더니 R2가 Standby로 남았다. 이유를 쓰고 R2가 Active가 되게 하는 명령을 쓰라.
4. Active 라우터의 우선순위가 110, 추적 감소값이 20, Standby의 우선순위가 100이고 두 장비 모두 preempt가 있다. Active의 상향 회선이 끊긴 뒤 두 장비의 우선순위와 Active를 쓰라. 감소값이 10이면 어떻게 되는지도 쓰라.
5. 분배 스위치 사이 링크가 있고 층 스위치의 업링크 한쪽이 STP로 막히는 망(NA 6장 6.6의 n1)에서 VLAN 10의 STP 루트가 `HQ-D2`이고 HSRP Active가 `HQ-D1`이다. VLAN 10 PC가 인터넷으로 보낸 프레임이 지나는 장비를 차례로 쓰고 고치는 방법을 쓰라.

### 답

1. 25는 16진수 `19`이다. 버전 1 `0000.0c07.ac19`, 버전 2 `0000.0c9f.f019`(표 7-2).
2. 상태 Standby, Active는 `10.20.30.3`, preempt 설정됨(`P`). `Standby` 칸이 `local`이므로 이 라우터는 Standby이고 Active 칸의 `10.20.30.3`은 상대 주소이다. 이 라우터의 실주소는 `10.20.30.2`이다. `Pri` 90은 추적으로 깎인 값일 수 있으므로 `show standby vlan 30`의 `Priority 90 (configured ...)`로 확인한다(C7-52).
3. 이미 Active가 있는 그룹에서는 우선순위가 더 높아도 preempt가 없으면 Active를 가져오지 않는다. R2의 인터페이스 설정 모드에서 `standby 1 preempt`를 넣는다(C7-19·C7-20).
4. 110 − 20 = 90 < 100이므로 상대가 Active(100), 원래 Active는 Standby(90)가 된다. 감소값이 10이면 100 = 100으로 같다. 우선순위가 높아야 preempt가 일어나므로 원래 Active가 남는다. 감소값은 깎인 값이 상대보다 작아지도록 정한다(C7-52, 7.6 「결과가 다를 때」).
5. PC → 층 스위치 → `HQ-D2`(VLAN 10에서 층 스위치의 `HQ-D1` 쪽 업링크가 막힘) → 분배 스위치 사이 링크 → `HQ-D1`(가상 MAC의 주인, 라우팅) → `HQ-R1`. `spanning-tree vlan 10 root primary`(또는 우선순위)로 VLAN 10의 루트를 `HQ-D1`로 옮기거나, HSRP 우선순위를 바꿔 Active를 `HQ-D2`로 옮겨 둘을 같은 장비에 둔다(7.6, NA 6장 6.6).

이 장의 끝 상태(nb-07b 정답, `HQ-D1`·`HQ-D2`가 VLAN별 HSRP Active를 나눠 맡은 누리마켓 본사)가 8장 실습 8-2의 출발점이다.

## 참고 자료

- [1] RFC 2281, Cisco Hot Standby Router Protocol (HSRP). https://www.rfc-editor.org/rfc/rfc2281
- [2] RFC 5798, Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6. https://www.rfc-editor.org/rfc/rfc5798

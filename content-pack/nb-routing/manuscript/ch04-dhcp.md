# 4장. DHCP와 DHCP 릴레이

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim bfba665). 화면 촬영 반영.

누리마켓 본사는 3장에서 경계 라우터 HQ-R1과 분배 스위치 HQ-D1·HQ-D2를 OSPF로 묶었다. 부서 PC의 주소는 아직 사람이 한 대씩 넣는다. 지난주 영업팀에 PC를 새로 들이면서 이미 쓰던 주소를 다시 넣어 두 PC가 번갈아 통신이 끊겼다. 네트워크 팀은 주소를 장비가 나눠 주게 하기로 했다. 그런데 주소를 받을 PC는 주소가 없는 상태에서 첫 패킷을 보내야 하고 주소를 나눠 줄 HQ-R1은 PC와 다른 대역에 있다. 주소가 없는 PC는 어떻게 주소·게이트웨이·DNS를 받아 오며 라우터를 넘지 못하는 그 요청은 어떻게 다른 대역의 서버까지 가는가?

## 학습 목표

1. DHCP 4단계 교환(DISCOVER·OFFER·REQUEST·ACK)을 시뮬레이션 모드에서 단계별로 찾아 각 메시지의 출발지·목적지 주소와 포트를 설명한다.
2. 라우터에 제외 범위와 DHCP 풀(네트워크, 기본 게이트웨이, DNS 서버)을 설정하고 `show ip dhcp binding`, `show ip dhcp pool`로 임대를 확인한다.
3. `ip helper-address`로 릴레이를 설정하고 릴레이가 요청을 서버에 넘길 때 쓰는 주소(giaddr)가 풀 선택에 어떻게 쓰이는지 설명한다.
4. 서버 장비의 「서비스」 탭에서 DHCP 풀과 DNS 레코드를 설정하고 PC의 `ipconfig /all`, `nslookup`으로 확인한다.
5. PC가 169.254로 시작하는 주소를 받았을 때 서버·릴레이·풀 순서로 원인을 좁혀 확인한다.

![도식 4-1](images/ch04/diagram-04-01.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-01.mmd -->

**도식 4-1.** 4장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·L3 스위치 창의 콘솔, PC 창의 「데스크톱」·「명령 프롬프트」 탭, 서버 창의 「서비스」 탭, 상단 「시뮬레이션」 |
| 선행 조건 | NA 2장 2.1의 시뮬레이션 모드 조작과 2.4의 브로드캐스트 도메인, NA 5장 5.3의 SVI, NB 3장 3.2의 루프백·라우터 ID, 3.7의 누리마켓 OSPF(실습 3-3의 끝 상태) |
| 실습 랩 | `NB 4-1 — 라우터 DHCP와 DHCP 릴레이`(nb-04a-dhcp), `NB 4-2 — 누리마켓 중앙 풀과 두 분배 스위치의 릴레이`(nb-04b-dhcp-relay) |
| 완료 기준 | nb-04a의 PC 네 대가 DHCP 주소를 받고 GW `show ip dhcp binding`의 첫 줄이 `10.20.10.21`이며 PC-B1에서 `ping intra.nurimarket.example`이 된다. nb-04b의 HQ-R1 `show ip dhcp binding`에 대역마다 `.11`이 있다. 두 랩 채점 100%(18/18, 22/22점) |
| 남길 기록 | 표 4-5(PC-A2의 DORA 이벤트), 일찍 받은 임대의 `ipconfig /all`(게이트웨이 `0.0.0.0`), 릴레이 이벤트의 giaddr, HQ-D1 Vlan20을 멈췄을 때 PC-20의 `DHCP Servers`와 ping 결과, 169.254 주소를 받은 PC-30의 `ipconfig /all` |
| 원상복구 | nb-04a는 랩 다시 불러오기. nb-04b의 끝 상태(정답)를 5장으로 넘긴다 |

## 4.1 주소가 없는 PC의 첫 패킷

PC가 다른 대역과 통신하려면 값 네 개가 있어야 한다. 자기 IP 주소와 서브넷 마스크, 다른 네트워크로 보낼 때 쓰는 기본 게이트웨이, 이름을 주소로 바꿀 때 묻는 DNS 서버이다. NA 팩에서는 이 값을 PC의 「데스크톱」 탭에 손으로 넣었다(고정 주소). PC가 수십 대가 되면 손으로 넣는 방식은 같은 주소를 두 번 넣거나 게이트웨이를 틀리게 넣는 실수를 낳는다.

DHCP(Dynamic Host Configuration Protocol, 동적 호스트 구성 프로토콜)는 서버가 주소와 설정 값을 클라이언트에게 일정 기간 빌려주는 프로토콜이다[1]. 빌려준 주소와 그 기간을 임대(lease)라 한다. DHCP 메시지는 UDP에 실리고 클라이언트는 UDP 68번, 서버는 UDP 67번 포트를 쓴다. 이 두 포트 번호는 DHCP의 바탕이 된 BOOTP의 것을 이어 쓴다. 게이트웨이·DNS 같은 설정 값은 메시지 끝의 옵션 칸에 번호를 붙여 싣는다[2].

주소가 없는 PC는 출발지 주소로 쓸 값이 없고 서버의 주소도 모른다. 그래서 첫 메시지는 출발지 `0.0.0.0`, 목적지 `255.255.255.255`(제한된 브로드캐스트), 목적지 MAC `ffff.ffff.ffff`로 보낸다. 같은 브로드캐스트 도메인(NA 2장 2.4)의 모든 장비가 이 프레임을 받고 DHCP 서버만 응답한다. 주소 하나를 받는 데 메시지 네 개가 오가며 첫 글자를 따서 DORA라 부른다.

**표 4-1.** DHCP 4단계 교환[1]. 주소는 실습 4-1에서 PC-A2가 GW에게 받을 때의 값이다.

| 단계 | 보내는 쪽 | 출발지 → 목적지 IP | UDP 포트 | 내용 |
|---|---|---|---|---|
| DISCOVER | 클라이언트 | `0.0.0.0` → `255.255.255.255` | 68 → 67 | 주소를 줄 서버를 찾는다 |
| OFFER | 서버 | `10.20.10.1` → `10.20.10.22` | 67 → 68 | 줄 수 있는 주소와 옵션(게이트웨이, DNS, 임대 시간)을 제안한다 |
| REQUEST | 클라이언트 | `0.0.0.0` → `255.255.255.255` | 68 → 67 | 제안 하나를 골라 그 주소와 고른 서버를 적어 요청한다 |
| ACK | 서버 | `10.20.10.1` → `10.20.10.22` | 67 → 68 | 임대를 확정한다. 클라이언트는 이때 주소를 붙인다 |

OFFER와 ACK의 목적지는 클라이언트가 DISCOVER에 붙인 브로드캐스트 플래그에 따라 제안 주소(유니캐스트) 또는 `255.255.255.255`가 된다. xOC NetSim은 제안 주소로 보낸다. REQUEST가 다시 브로드캐스트인 이유는 서버가 여럿일 때를 위해서이다. 브로드캐스트 도메인에 서버가 둘 있으면 PC는 OFFER를 두 개 받는다. PC는 하나를 골라 REQUEST에 그 서버의 식별자(옵션 54)와 요청 주소(옵션 50)를 적어 모두에게 알린다. 고른 서버는 ACK를 보내고 고르지 않은 서버는 제안했던 주소를 다시 비어 있는 주소로 돌린다. REQUEST를 보낼 때 PC는 아직 주소를 확정하지 않았으므로 출발지는 여전히 `0.0.0.0`이다.

![도식 4-2](images/ch04/diagram-04-02.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-02.mmd -->

**도식 4-2.** DHCP 4단계 교환(DORA). 실선은 클라이언트가 보내는 브로드캐스트, 점선은 서버의 응답이다.

### 시뮬레이터에서 직접 확인

랩 `NB 4-1 — 라우터 DHCP와 DHCP 릴레이`를 연다. GW에는 인터페이스 주소만 있고 DHCP 풀이 없다. PC 네 대는 고정 IP 모드에 주소가 비어 있다.

**C4-01.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 주소를 넣지 않은 PC의 상태를 본다.

```
FastEthernet0 Connection:(default port)

   Connection-specific DNS Suffix..:
   Physical Address................: 00-66-86-39-C2-01
   IPv4 Address....................: 0.0.0.0
   Subnet Mask.....................: 0.0.0.0
   Default Gateway.................: 0.0.0.0
   DHCP Servers....................: 0.0.0.0
   DNS Servers.....................: ::
                                     0.0.0.0
```

`ipconfig /all`은 `ipconfig`가 보이는 주소·마스크·게이트웨이에 더해 MAC 주소(`Physical Address`), 주소를 준 DHCP 서버(`DHCP Servers`), DNS 서버(`DNS Servers`)를 보인다. `DNS Servers`의 첫 줄 `::`는 IPv6 DNS 칸, 둘째 줄이 IPv4 DNS 칸이다. 모든 칸이 `0.0.0.0`이다.

PC-A1 창의 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」을 누른다. 주소 칸이 잠기고 아래 줄에 「DHCP 서버 응답 없음 — 자동 사설 주소(APIPA) 사용 중」이 나온다.

**C4-02.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: DHCP로 바꾼 뒤 PC가 붙인 주소를 본다.

```
   IPv4 Address....................: 169.254.148.201
   Subnet Mask.....................: 255.255.0.0
   Default Gateway.................: 0.0.0.0
   DHCP Servers....................: 0.0.0.0
```

PC-A1은 DHCP 서버에게서 답을 받지 못하고 `169.254.148.201/16`을 스스로 붙였다. 이 주소의 뜻은 4.3에서 다룬다. 요청이 어디까지 갔는지 시뮬레이션 모드로 본다. 상단 「시뮬레이션」을 누른다.

**C4-03.** PC-A1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ipconfig /renew
```
- 목적: DHCP 요청을 다시 보내고 그 기록을 이벤트 창에서 본다. `ipconfig /renew`는 DHCP 주소를 새로 요청하는 명령이다.

```
DHCP request failed.
```

**표 4-2.** C4-03의 이벤트 목록.

| 순번 | 시간(초) | 이전 장비 | 현재 장비 | 종류 |
|---|---|---|---|---|
| 1 | 0.001 | - | PC-A1 | DHCP 생성 |
| 2 | 0.002 | PC-A1 | SW-A | DHCP 플러딩 |
| 3 | 0.003 | SW-A | PC-A2 | DHCP 버림 |
| 4 | 0.003 | SW-A | GW | DHCP 버림 |
| 5 | 0.004 | - | PC-A1 | DHCP 버림 |

목록에서 1번 줄을 누른다.

![화면 4-1](images/ch04/screen-04-01.png)

**화면 4-1.** PC-A1이 만든 DHCP DISCOVER(1번)의 상세. 출발 IP `0.0.0.0`, 목적지 IP `255.255.255.255`, UDP 68 → 67이다.
<!-- 촬영: nb-04a, PC-A1 DHCP 적용(apply), 시뮬레이션 켬, PC-A1에서 ipconfig /renew, 1번 줄 상세. shots/ch04.json 04-01 -->

```
DHCP 1번 · 0.001초
PC-A1 Fa0 (장비 안)
DHCP DISCOVER
들어온 계층
없음
나간 계층
L2 Ethernet II 출발 MAC 0066.8639.c201 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
장비 안 결정
1. DHCP DISCOVER 브로드캐스트 (주소 요청)
```

L2부터 L4까지 표 4-1의 DISCOVER 줄과 같다. SW-A는 이 브로드캐스트를 PC-A2와 GW 쪽 포트로 플러딩했다(2번). 4번 줄을 누른다.

```
DHCP 4번 · 0.003초
SW-A Gi0/1 → GW Gi0/0
DHCP DISCOVER
들어온 계층
L2 Ethernet II 출발 MAC 0066.8639.c201 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
나간 계층
없음
장비 안 결정
1. DHCP 서버가 아님 → 버림
```

DISCOVER는 GW의 Gi0/0까지 닿았다. GW에는 Gi0/0 대역(`10.20.10.0/24`)을 맡는 풀이 없어 버렸다. 5번은 PC-A1 안에서 「DHCP 응답 없음」을 기록한 줄이다. 이벤트 창 오른쪽 위 「×」를 눌러 시뮬레이션 모드를 끈다. PC-A1은 DHCP로 둔 채 4.2로 넘어간다. 4.2에서 풀을 만들면서 PC-A1에 생기는 일은 4.3에서 본다.

## 4.2 라우터를 DHCP 서버로

Cisco IOS 라우터와 L3 스위치에는 DHCP 서버 기능이 들어 있고 기본으로 켜져 있다(`service dhcp`). 관리자는 나눠 줄 주소 묶음인 풀(pool)을 만들고 나눠 주지 않을 주소를 제외 범위로 뺀다.

**표 4-3.** IOS DHCP 서버 설정 명령.

| 명령(모드) | 뜻 |
|---|---|
| `ip dhcp excluded-address <시작> [<끝>]`(전역 설정) | 풀에서 나눠 주지 않을 주소 범위. 게이트웨이, 서버, 프린터처럼 고정 주소를 쓰는 장비 몫이다 |
| `ip dhcp pool <이름>`(전역 설정) | 풀을 만들고 `(dhcp-config)#` 모드로 들어간다 |
| `network <네트워크> <마스크>`(dhcp-config) | 이 풀이 나눠 줄 대역 |
| `default-router <주소>`(dhcp-config) | 받는 장비의 기본 게이트웨이(옵션 3) |
| `dns-server <주소>`(dhcp-config) | 받는 장비의 DNS 서버(옵션 6) |
| `domain-name <이름>`(dhcp-config) | 받는 장비의 DNS 접미사(옵션 15) |
| `lease <일> [<시> [<분>]]`(dhcp-config) | 임대 시간(옵션 51). IOS 기본값은 1일이다 |

라우터는 요청이 들어온 인터페이스의 주소를 보고 그 주소가 속한 `network`의 풀을 고른다. GW Gi0/0(`10.20.10.1`)으로 들어온 DISCOVER에는 `network 10.20.10.0 255.255.255.0`인 풀이 쓰인다. 풀 안에서는 제외 범위와 이미 빌려준 주소를 건너뛰고 가장 낮은 주소부터 제안한다. 옵션 43(무선 컨트롤러 주소)은 NA 8장 8.5에서, 옵션 150(전화기 설정 서버)은 9장에서 쓴다.

### 실습 4-1. 라우터 DHCP와 DHCP 릴레이 (약 35분)

- 목표: GW에 LAN-A용 풀을, SRV에 LAN-B용 풀과 DNS 레코드를 만들고 GW의 LAN-B 인터페이스에 릴레이를 설정해 PC 네 대가 DHCP 주소를 받게 한다. 4.2~4.5에 걸쳐 이어서 한다.
- 랩: `NB 4-1 — 라우터 DHCP와 DHCP 릴레이`(4.1에서 연 상태에서 이어서. PC-A1은 DHCP 모드)
- 예제: `examples/ch04/`

![도식 4-3](images/ch04/diagram-04-03.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-03.mmd -->

**도식 4-3.** nb-04a 구성도. 1층 LAN-A는 GW가, 2층 LAN-B는 서버 대역의 SRV가 주소를 나눠 준다.

**표 4-4.** nb-04a의 주소(과제 창 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW | Gi0/0 | 10.20.10.1/24 | LAN-A(1층, 영업 VLAN 10 대역) |
| GW | Gi0/1 | 10.20.20.1/24 | LAN-B(2층, 개발 VLAN 20 대역) |
| GW | Gi0/2 | 10.20.100.1/24 | 서버 대역 |
| SRV | Fa0 | 10.20.100.5/24, 게이트웨이 10.20.100.1 | DHCP·DNS 서버 |
| PC-A1, PC-A2 | Fa0 | DHCP | LAN-A. `10.20.10.1`~`.20`은 장비용으로 남긴다 |
| PC-B1, PC-B2 | Fa0 | DHCP | LAN-B. SRV 풀 `10.20.20.100`부터 50개 |

1. GW에 제외 범위와 풀 FLOOR1을 만든다.

**C4-04.** GW 콘솔
```ios
GW> enable
GW# configure terminal
GW(config)# ip dhcp excluded-address 10.20.10.1 10.20.10.20
GW(config)# ip dhcp pool FLOOR1
GW(dhcp-config)# network 10.20.10.0 255.255.255.0
GW(dhcp-config)# default-router 10.20.10.1
GW(dhcp-config)# dns-server 10.20.100.5
GW(dhcp-config)# end
```
- 목적: LAN-A의 `.1`~`.20`을 빼고 나머지를 나눠 주는 풀을 만든다. `ip dhcp pool FLOOR1`을 치면 프롬프트가 `GW(dhcp-config)#`로 바뀐다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-05.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show running-config | section dhcp
```
- 목적: 들어간 DHCP 설정을 한곳에 모아 본다.

```
ip dhcp excluded-address 10.20.10.1 10.20.10.20
ip dhcp pool FLOOR1
 network 10.20.10.0 255.255.255.0
 default-router 10.20.10.1
 dns-server 10.20.100.5
```

`| section dhcp`는 `dhcp`가 들어간 줄과 그 아래 들여 쓴 줄을 함께 보인다. 제외 범위는 전역 설정 줄이라 풀 밖에 있다. 풀 하나에 제외 범위가 따로 묶이지 않으므로, 제외 범위는 라우터의 모든 풀에 적용된다.

2. 임대 목록을 본다.

**C4-06.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip dhcp binding
```
- 목적: GW가 나눠 준 주소를 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.21      0066.8639.C201          --                      Automatic
```

PC를 하나도 건드리지 않았는데 임대가 하나 있다. `0066.8639.C201`은 C4-01에서 본 PC-A1의 MAC 주소(`00-66-86-39-C2-01`)이다. PC-A1은 4.1에서 DHCP 모드로 두었다. APIPA 주소를 쓰는 PC는 DHCP 요청을 계속 다시 보내므로, 풀이 생기자 PC-A1이 주소를 받았다. 첫 주소가 `.21`인 것은 제외 범위 `.1`~`.20`을 건너뛰었기 때문이다. `Lease expiration`은 임대가 끝나는 시각, `Type`의 `Automatic`은 풀에서 자동으로 나간 임대를 표시한다. 시뮬레이터에는 임대 시간이 흐르지 않아 만료 칸이 `--`이다.

**C4-07.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip dhcp pool
```
- 목적: 풀의 크기와 사용량을 본다.

```
Pool FLOOR1 :
 Utilization mark (high/low)    : 100 / 0
 Subnet size (first/next)       : 0 / 0
 Total addresses                : 254
 Leased addresses               : 1
 Excluded addresses             : 20
 Pending event                  : none
 1 subnet is currently in the pool :
 Current index        IP address range                    Leased/Excluded/Total
 10.20.10.1           10.20.10.1        - 10.20.10.254    1 / 20 / 254
```

`Total addresses`는 `/24`에서 네트워크·브로드캐스트 주소를 뺀 254개, `Excluded addresses`는 제외 범위에 든 20개, `Leased addresses`는 지금 빌려준 1개이다. 나눠 줄 수 있는 주소는 254 − 20 = 234개이고 지금 233개가 남았다. 마지막 줄의 `IP address range`는 풀의 대역, `Leased/Excluded/Total`은 위 세 값을 한 줄에 모아 보인다. 풀이 바닥나 PC가 주소를 받지 못할 때 이 줄을 먼저 본다.

3. PC-A2가 주소를 받는 과정을 시뮬레이션 모드로 본다. 상단 「시뮬레이션」을 누른 뒤 PC-A2 창의 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」을 누른다. 이벤트 12개가 기록된다.

**표 4-5.** PC-A2를 DHCP로 바꿨을 때의 이벤트 목록.

| 순번 | 시간(초) | 이전 장비 | 현재 장비 | 종류 | 메시지 |
|---|---|---|---|---|---|
| 1 | 0.001 | - | PC-A2 | DHCP 생성 | DISCOVER |
| 2 | 0.002 | PC-A2 | SW-A | DHCP 플러딩 | DISCOVER |
| 3 | 0.003 | SW-A | PC-A1 | DHCP 버림 | DISCOVER |
| 4 | 0.003 | SW-A | GW | DHCP 전달 | DISCOVER |
| 5 | 0.004 | GW | SW-A | DHCP 전달 | OFFER |
| 6 | 0.005 | SW-A | PC-A2 | DHCP 수신 | OFFER |
| 7 | 0.006 | - | PC-A2 | DHCP 생성 | REQUEST |
| 8 | 0.007 | PC-A2 | SW-A | DHCP 플러딩 | REQUEST |
| 9 | 0.008 | SW-A | PC-A1 | DHCP 버림 | REQUEST |
| 10 | 0.008 | SW-A | GW | DHCP 전달 | REQUEST |
| 11 | 0.009 | GW | SW-A | DHCP 전달 | ACK |
| 12 | 0.010 | SW-A | PC-A2 | DHCP 수신 | ACK |

![화면 4-2](images/ch04/screen-04-02.png)

**화면 4-2.** PC-A2의 DHCP 교환을 단계 3에서 멈춘 화면. DISCOVER 복사본이 PC-A1(버림)과 GW(전달)에 닿아 있고 목록에 DORA 네 메시지의 12개 이벤트가 있다.
<!-- 촬영: nb-04a, apply로 GW 풀과 PC-A1·PC-A2 DHCP를 넣은 상태, 시뮬레이션 켬, PC-A2에서 ipconfig /release·/renew(표 4-5와 같은 12개), 4번 줄을 눌렀다가 상세 닫음. shots/ch04.json 04-02 -->

브로드캐스트인 DISCOVER(2번)와 REQUEST(8번)는 SW-A에서 플러딩되어 PC-A1에도 닿고 버려진다. OFFER(5번)와 ACK(11번)는 GW에서 SW-A를 거쳐 PC-A2에게만 간다. 4번 줄을 누른다.

```
DHCP 4번 · 0.003초
SW-A Gi0/1 → GW Gi0/0
DHCP DISCOVER
들어온 계층
L2 Ethernet II 출발 MAC 003a.3e4f.7501 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
나간 계층
L2 Ethernet II 출발 MAC 00f2.122c.0801 · 목적지 MAC 003a.3e4f.7501 · 유형 IPv4
L3 IPv4 출발 10.20.10.1 · 목적지 10.20.10.22 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 68
L7 DHCP DHCP OFFER · 제안 주소 10.20.10.22
장비 안 결정
1. DHCP 서버: 풀 FLOOR1에서 10.20.10.22 제안 (OFFER)
```

4.1의 C4-03과 달리 GW가 DISCOVER를 받아 OFFER를 만들었다. 들어온 계층이 DISCOVER, 나간 계층이 OFFER이다. `.21`은 PC-A1이 쓰고 있어 `.22`를 제안했다. OFFER의 목적지 MAC은 DISCOVER의 출발 MAC(PC-A2), 목적지 IP는 제안 주소이다. 7번 줄은 PC-A2가 만든 REQUEST이다.

```
DHCP 7번 · 0.006초
PC-A2 Fa0 (장비 안)
DHCP REQUEST
들어온 계층
없음
나간 계층
L2 Ethernet II 출발 MAC 003a.3e4f.7501 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP REQUEST · 요청 주소 10.20.10.22
장비 안 결정
1. DHCP REQUEST 브로드캐스트 (요청 주소 10.20.10.22)
```

OFFER로 `10.20.10.22`를 알았지만 출발지는 아직 `0.0.0.0`이고 목적지는 다시 브로드캐스트이다. 12번 줄에서 PC-A2가 ACK를 받는다.

```
DHCP 12번 · 0.010초
SW-A Fa0/2 → PC-A2 Fa0
DHCP ACK
들어온 계층
L2 Ethernet II 출발 MAC 00f2.122c.0801 · 목적지 MAC 003a.3e4f.7501 · 유형 IPv4
L3 IPv4 출발 10.20.10.1 · 목적지 10.20.10.22 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 68
L7 DHCP DHCP ACK · 10.20.10.22/24
나간 계층
없음
장비 안 결정
1. DHCP ACK 수신 → IP 10.20.10.22/24, 기본 게이트웨이 10.20.10.1, DNS 10.20.100.5 설정
```

장비 안 결정에 PC-A2가 붙인 값 넷이 모두 있다. 「×」를 눌러 시뮬레이션 모드를 끈다.

4. PC-A2의 설정을 확인한다.

**C4-08.** PC-A2 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 받은 값이 풀 설정의 어느 줄에서 왔는지 맞춰 본다.

```
   Physical Address................: 00-3A-3E-4F-75-01
   IPv4 Address....................: 10.20.10.22
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
   DHCP Servers....................: 10.20.10.1
   DNS Servers.....................: ::
                                     10.20.100.5
```

**표 4-6.** 풀 설정 줄과 PC `ipconfig /all` 칸의 대응.

| 풀 설정 줄 | DHCP 옵션 | `ipconfig /all` 칸 | C4-08의 값 |
|---|---|---|---|
| `network 10.20.10.0 255.255.255.0` | (주소 칸, 옵션 1 서브넷 마스크) | `IPv4 Address`, `Subnet Mask` | `10.20.10.22`, `255.255.255.0` |
| `default-router 10.20.10.1` | 3 | `Default Gateway` | `10.20.10.1` |
| `dns-server 10.20.100.5` | 6 | `DNS Servers`(둘째 줄) | `10.20.100.5` |
| `domain-name <이름>` | 15 | `Connection-specific DNS Suffix` | 비어 있음(넣지 않음) |
| (서버 자신) | 54 서버 식별자 | `DHCP Servers` | `10.20.10.1`(풀이 있는 GW 인터페이스) |

**C4-09.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip dhcp binding
```
- 목적: 두 번째 임대가 PC-A2의 MAC으로 올랐는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.21      0066.8639.C201          --                      Automatic
10.20.10.22      003A.3E4F.7501          --                      Automatic
```

![화면 4-3](images/ch04/screen-04-03.png)

**화면 4-3.** GW의 `show ip dhcp binding`과 `show ip dhcp pool`. 임대 두 개(`.21` PC-A1, `.22` PC-A2)와 `2 / 20 / 254`가 보인다.
<!-- 촬영: nb-04a, apply로 GW 풀과 PC-A1·PC-A2 DHCP를 넣은 상태(C4-09 시점과 같은 출력), GW show ip dhcp binding·show ip dhcp pool. shots/ch04.json 04-03 -->

> **실제 장비에서는** IOS DHCP 서버가 풀 대역의 모든 주소를 나눠 줄 수 있는 주소로 본다. 라우터 자신의 인터페이스 주소와 고정 주소 장비는 `ip dhcp excluded-address`로 빼야 한다. xOC NetSim은 제외 범위가 없어도 라우터 자신의 주소와 `default-router` 주소는 나눠 주지 않는다. 그래서 제외 범위를 빠뜨린 풀의 첫 임대가 시뮬레이터에서는 `10.20.10.2`이다. 실제 IOS는 주소를 제안하기 전에 그 주소로 ping을 보내 쓰는 장비가 있는지 확인하고 응답이 오면 충돌로 기록한다(`show ip dhcp conflict`). 시뮬레이터에는 이 확인이 없다.

## 4.3 일찍 받은 임대와 169.254 주소

### 일찍 받은 임대

PC-A1은 C4-06에서 이미 `.21`을 받았다. 그 임대에 게이트웨이와 DNS가 들어 있는지 본다.

5. PC-A1의 설정을 본다.

**C4-10.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 풀을 만드는 도중에 받은 임대의 내용을 본다.

```
   IPv4 Address....................: 10.20.10.21
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 0.0.0.0
   DHCP Servers....................: 10.20.10.1
   DNS Servers.....................: ::
                                     0.0.0.0
```

주소와 마스크는 있는데 게이트웨이와 DNS가 `0.0.0.0`이다. PC-A1은 C4-04의 `network` 줄이 들어간 순간 그 풀에서 주소를 받았다. `default-router`와 `dns-server` 줄은 그 뒤에 들어갔다. 이미 끝난 임대는 풀 설정이 바뀌어도 고쳐지지 않는다. 실제 PC는 임대 시간의 절반(T1)이 지나면 서버에 유니캐스트 REQUEST를 보내 임대를 갱신하고 그때 풀의 현재 옵션을 받는다[1]. 시뮬레이터에는 임대 시간이 흐르지 않아 T1이 오지 않는다.

**C4-11.** PC-A1 명령 프롬프트
```cmd
C:\> ping 10.20.100.5
```
- 목적: 게이트웨이가 없는 PC가 다른 대역에 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.100.5:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`10.20.100.5`는 PC-A1의 대역(`10.20.10.0/24`) 밖에 있어 게이트웨이로 보내야 하는데 게이트웨이가 없다. 임대를 버리고 다시 받는다.

**C4-12.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /release
```
- 목적: DHCP로 받은 주소를 내려놓는다.

```
   IP Address......................: 0.0.0.0
   Subnet Mask.....................: 0.0.0.0
   Default Gateway.................: 0.0.0.0
   DNS Server......................: 0.0.0.0
```

**C4-13.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /renew
```
- 목적: 풀의 현재 옵션으로 임대를 다시 받는다.

```
   IPv4 Address....................: 10.20.10.21
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

같은 주소 `.21`에 게이트웨이가 실렸다. 서버는 같은 클라이언트(MAC)가 다시 요청하면 전에 빌려준 주소를 다시 준다.

**C4-14.** PC-A1 명령 프롬프트
```cmd
C:\> ping 10.20.100.5
```
- 목적: 게이트웨이를 받은 뒤 서버 대역에 닿는지 본다.

```
Request timed out.
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
```

첫 요청은 GW가 SRV의 MAC을 ARP로 찾는 동안 버려졌다(NA 2장 2.5). `TTL=127`은 SRV가 보낸 128에서 GW를 지나며 1이 줄었다는 표시이다. 풀은 `network`, `default-router`, `dns-server`를 모두 넣은 뒤 PC를 DHCP로 바꾼다. 순서가 어긋났으면 `ipconfig /release`와 `ipconfig /renew`로 다시 받는다.

### 169.254 주소

C4-02에서 PC-A1은 서버를 찾지 못하고 `169.254.148.201/16`을 붙였다. DHCP 클라이언트가 응답을 받지 못했을 때 링크 로컬 대역 `169.254.0.0/16`에서 스스로 고르는 주소를 IPv4 링크 로컬 주소라 하고 Windows는 이 기능을 APIPA(Automatic Private IP Addressing)라 부른다[4]. 앞뒤 256개(`169.254.0.x`, `169.254.255.x`)를 뺀 `169.254.1.0`~`169.254.254.255`에서 하나를 골라, 같은 링크에서 쓰는 장비가 없는지 ARP로 확인한 뒤 붙인다. 게이트웨이가 없으므로 같은 링크의 장비끼리만 통신한다. PC는 이 주소를 쓰는 동안에도 DHCP 요청을 주기적으로 다시 보내고 서버가 답하면 받은 주소로 바꾼다. C4-06에서 PC-A1이 손대지 않았는데 주소를 받은 것이 이 동작이다.

PC에 169.254 주소가 보이면 「DHCP 응답이 오지 않았다」로 읽는다. 요청이 서버에 닿고 답이 돌아오기까지 거치는 곳을 원인이 흔한 순서로 확인한다.

![도식 4-4](images/ch04/diagram-04-04.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-04.mmd -->

**도식 4-4.** PC가 169.254 주소를 받았을 때 확인 순서.

**표 4-7.** 169.254 주소의 세 가지 원인과 확인 방법(서버가 다른 대역에 있는 경우).

| 원인 | 확인 명령·화면 | 시뮬레이션 모드에서 보이는 것 |
|---|---|---|
| 서버의 DHCP 서비스가 꺼짐 | 서버 「서비스」 탭의 「DHCP 서버 사용」, IOS는 `show running-config \| section dhcp` | 중계 메시지가 서버에 닿은 뒤 OFFER가 없고 PC에 「DHCP 응답 없음」 |
| 릴레이 없음, 또는 helper 주소까지 경로 없음 | PC 쪽 게이트웨이의 `show ip interface <인터페이스>`(`Helper address`), `show ip route <helper 주소>` | DISCOVER가 게이트웨이에서 「DHCP 서버가 아님 → 버림」, 중계 메시지 없음(4.4의 C4-16) |
| giaddr 대역의 풀이 없음(대역 오타), 풀 바닥 | 서버의 풀 시작 주소·마스크, IOS는 `show ip dhcp pool`의 `Leased/Excluded/Total` | 서비스가 꺼진 경우와 같은 기록 |

서버가 PC와 같은 대역에 있으면(LAN-A의 GW) 릴레이는 확인하지 않는다. 그때는 서버 → 풀 순서로 본다.

## 4.4 서버 장비의 DHCP와 DNS

DHCP 서버는 라우터만 맡는 것이 아니다. 사내 서버의 운영 체제에 DHCP 서비스를 두면 여러 대역의 풀을 서버 한 곳에서 관리하고 DNS·디렉터리 서비스와 함께 운영할 수 있다. xOC NetSim의 서버 장비는 「서비스」 탭에서 풀을 표로 입력한다. IOS 풀이 대역 전체에서 제외 범위를 빼는 방식이라면, 서버 풀은 시작 주소와 최대 수로 나눠 줄 범위를 정한다. 시작 `10.20.20.100`, 최대 50이면 `10.20.20.100`~`10.20.20.149`를 나눠 준다.

DNS 서버는 이름과 주소의 대응(레코드)을 갖고 있다가 질의에 답한다. 이름 하나에 IPv4 주소 하나를 대응시키는 레코드가 A 레코드, 이름에 다른 이름을 대응시키는 레코드가 CNAME 레코드이다. PC는 DHCP로 받은 DNS 서버(옵션 6)에게 이름을 묻는다.

6. SRV 창을 열고 「서비스」 탭을 고른다. 표 4-8의 값을 넣는다. DNS 레코드는 아래 빈 줄에 이름·유형·주소를 넣고 「추가」를 누른다. DHCP 풀은 빈 줄의 칸을 지우고 새로 넣은 뒤 「추가」를 누른다. 빈 줄에는 「serverPool」, 「255.255.255.0」, 「100」이 미리 들어 있으므로 풀 이름과 최대 수를 바꿔야 한다.

**표 4-8.** SRV 「서비스」 탭 입력값.

| 묶음 | 칸 | 값 |
|---|---|---|
| DNS | DNS 서버 사용 | 켬 |
| DNS | 이름 / 유형 / 주소 → 「추가」 | intra.nurimarket.example / A / 10.20.100.5 |
| DHCP | DHCP 서버 사용 | 켬 |
| DHCP | 풀 이름 / 게이트웨이 / DNS | FLOOR2 / 10.20.20.1 / 10.20.100.5 |
| DHCP | 시작 IP / 마스크 / 최대 → 「추가」 | 10.20.20.100 / 255.255.255.0 / 50 |

![화면 4-4](images/ch04/screen-04-04.png)

**화면 4-4.** SRV 「서비스」 탭. DNS 레코드 `intra.nurimarket.example → 10.20.100.5`와 DHCP 풀 FLOOR2가 표에 올랐다. 맨 아래 줄은 다음 풀을 넣는 빈 줄이다.
<!-- 촬영: nb-04a 정답 적용, SRV 창 서비스 탭. shots/ch04.json 04-04 -->

「WLC(옵션 43)」 칸은 무선 AP용 옵션이라 비워 둔다(NA 8장 8.5). 서버 풀에는 대역을 직접 적는 칸이 없다. 서버는 시작 IP와 마스크로 풀의 대역(`10.20.20.0/24`)을 정하고 그 대역에 속한 요청에 이 풀을 쓴다.

7. PC-B1 창의 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」을 누른다.

**C4-15.** PC-B1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: SRV에 풀이 생긴 뒤 LAN-B의 PC가 주소를 받는지 본다.

```
   IPv4 Address....................: 169.254.134.141
   Subnet Mask.....................: 255.255.0.0
   Default Gateway.................: 0.0.0.0
   DHCP Servers....................: 0.0.0.0
```

SRV의 서비스는 켜져 있고 풀도 있는데 PC-B1은 169.254 주소를 받았다. 도식 4-4의 첫 단계(서버)는 화면 4-4로 확인했다. 둘째 단계를 보기 위해 상단 「시뮬레이션」을 누른다.

**C4-16.** PC-B1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ipconfig /renew
```
- 목적: LAN-B의 DISCOVER가 어디서 멈추는지 본다.

```
DHCP request failed.
```

이벤트는 다섯 개로 C4-03과 같은 모양이다(PC-B1 → SW-B 플러딩 → PC-B2 버림·GW 버림 → 응답 없음). 4번 줄을 누른다.

```
DHCP 4번 · 0.003초
SW-B Gi0/1 → GW Gi0/1
DHCP DISCOVER
들어온 계층
L2 Ethernet II 출발 MAC 0002.0d89.5701 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
나간 계층
없음
장비 안 결정
1. DHCP 서버가 아님 → 버림
```

DISCOVER는 GW의 Gi0/1에서 끝났다. 라우터는 브로드캐스트를 다른 인터페이스로 넘기지 않는다(NA 2장 2.4). `255.255.255.255`로 보낸 패킷은 LAN-B 브로드캐스트 도메인 밖으로 나가지 않으므로 서버 대역의 SRV에는 닿지 않는다. GW에는 Gi0/1 대역의 풀도 없어 답할 장비가 없다. 「×」를 눌러 시뮬레이션 모드를 끈다.

## 4.5 라우터를 넘지 못하는 요청과 릴레이

PC와 DHCP 서버 사이에 라우터가 있으면 그 라우터가 요청을 대신 서버에게 넘겨야 한다. 이 일을 하는 장비를 DHCP 릴레이 에이전트(relay agent)라 한다[3]. 릴레이 에이전트는 PC 쪽 인터페이스로 들어온 DHCP 브로드캐스트를 받아, 설정된 서버 주소로 보내는 유니캐스트 패킷으로 바꿔 라우팅한다. IOS에서는 PC 쪽 인터페이스에 `ip helper-address <서버 주소>`를 넣는다.

릴레이 에이전트는 넘기는 메시지의 giaddr(gateway IP address) 칸에 요청을 받은 인터페이스의 주소를 적는다. giaddr은 서버에게 두 가지를 알린다.

- 풀 선택: 서버는 giaddr이 속한 대역의 풀에서 주소를 고른다. 여러 대역의 요청이 한 서버로 모여도 각 대역의 주소를 줄 수 있다.
- 응답 대상: 서버는 응답을 giaddr로 보낸다. 릴레이 에이전트가 그 응답을 받아 PC 쪽 인터페이스로 내보낸다.

서버와 릴레이 사이 메시지는 양쪽 모두 UDP 67번 포트를 쓴다. `ip helper-address`는 DHCP 말고도 몇 가지 UDP 브로드캐스트를 함께 넘긴다. Cisco IOS의 기본 목록은 TFTP(69), DNS(53), Time(37), NetBIOS 이름(137)·데이터그램(138), TACACS(49), BOOTP·DHCP(67·68) 여덟 가지이다.

![도식 4-5](images/ch04/diagram-04-05.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-05.mmd -->

**도식 4-5.** GW가 PC-B1의 DISCOVER를 SRV로 중계하는 순서. GW는 giaddr에 Gi0/1 주소 `10.20.20.1`을 적고 SRV는 그 대역의 풀 FLOOR2에서 주소를 고른다.

8. GW Gi0/1의 릴레이 설정을 본다.

**C4-17.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip interface GigabitEthernet0/1
```
- 목적: 릴레이를 넣기 전의 `Helper address` 줄을 본다.

```
GigabitEthernet0/1 is up, line protocol is up
  Internet address is 10.20.20.1/24
  Broadcast address is 255.255.255.255
  Address determined by setup command
  MTU is 1500 bytes
  Helper address is not set
  Directed broadcast forwarding is disabled
  Outgoing access list is not set
  Inbound  access list is not set
...
```

`show ip interface`는 인터페이스의 IP 관련 설정을 모두 보인다. `show ip interface brief`(NA 1장)가 주소와 상태만 한 줄로 보이는 것과 다르다. `Helper address is not set`이 도식 4-4의 둘째 단계에서 찾던 원인이다. `Inbound access list`는 6장의 ACL이 걸렸는지 보는 줄이다. 들어오는 ACL이 DHCP 요청을 막아도 PC는 169.254 주소를 받는다.

9. 릴레이를 넣는다.

**C4-18.** GW 콘솔, 특권 EXEC 모드
```ios
GW# configure terminal
GW(config)# interface GigabitEthernet0/1
GW(config-if)# ip helper-address 10.20.100.5
GW(config-if)# end
```
- 목적: LAN-B 쪽 인터페이스로 들어온 DHCP 요청을 SRV(`10.20.100.5`)로 넘긴다. helper는 PC 쪽 인터페이스에 넣는다. 서버 쪽 Gi0/2에 넣으면 아무 일도 하지 않는다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-19.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip interface GigabitEthernet0/1 | include Helper
```
- 목적: 릴레이 주소가 들어갔는지 한 줄로 본다.

```
  Helper address is 10.20.100.5
```

**C4-20.** PC-B1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 릴레이를 넣은 뒤 PC-B1이 주소를 받았는지 본다.

```
   IPv4 Address....................: 10.20.20.100
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.20.1
   DHCP Servers....................: 10.20.100.5
   DNS Servers.....................: ::
                                     10.20.100.5
```

PC-B1은 169.254 주소 상태에서 요청을 다시 보내 SRV 풀의 첫 주소 `10.20.20.100`을 받았다. `DHCP Servers`는 GW가 아닌 SRV(`10.20.100.5`)이다. 게이트웨이와 DNS는 표 4-8에서 넣은 값이다.

10. 중계 과정을 시뮬레이션 모드로 본다. 상단 「시뮬레이션」을 누르고 이전 기록이 있으면 「지우기」를 누른다.

**C4-21.** PC-B1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
```
- 목적: 주소를 내려놓고 다시 받아 릴레이를 거친 DORA를 기록한다.

```
   IPv4 Address....................: 10.20.20.100
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.20.1
```

**표 4-9.** C4-21의 이벤트 목록.

| 순번 | 시간(초) | 이전 장비 | 현재 장비 | 종류 | 메시지 |
|---|---|---|---|---|---|
| 1 | 0.001 | - | PC-B1 | DHCP 생성 | DISCOVER |
| 2 | 0.002 | PC-B1 | SW-B | DHCP 플러딩 | DISCOVER |
| 3 | 0.003 | SW-B | PC-B2 | DHCP 버림 | DISCOVER |
| 4 | 0.003 | SW-B | GW | DHCP 전달 | DISCOVER |
| 5 | 0.004 | - | GW | DHCP 생성 | 중계 메시지 10.20.20.1 → 10.20.100.5 |
| 6 | 0.005 | GW | SRV | DHCP 수신 | 중계 메시지 10.20.20.1 → 10.20.100.5 |
| 7 | 0.006 | - | SRV | DHCP 생성 | 중계 메시지 10.20.100.5 → 10.20.20.1 |
| 8 | 0.007 | SRV | GW | DHCP 수신 | 중계 메시지 10.20.100.5 → 10.20.20.1 |
| 9 | 0.008 | GW | SW-B | DHCP 전달 | OFFER |
| 10 | 0.009 | SW-B | PC-B1 | DHCP 수신 | OFFER |
| 11 | 0.010 | - | PC-B1 | DHCP 생성 | REQUEST |
| 12 | 0.011 | PC-B1 | SW-B | DHCP 플러딩 | REQUEST |
| 13 | 0.012 | SW-B | PC-B2 | DHCP 버림 | REQUEST |
| 14 | 0.012 | SW-B | GW | DHCP 전달 | REQUEST |
| 15 | 0.013 | GW | SW-B | DHCP 전달 | ACK |
| 16 | 0.014 | SW-B | PC-B1 | DHCP 수신 | ACK |

표 4-5와 비교하면 5~8번이 늘었다. GW와 SRV 사이의 중계 구간이다. 4번 줄을 누른다.

![화면 4-5](images/ch04/screen-04-05.png)

**화면 4-5.** GW가 PC-B1의 DISCOVER를 받은 이벤트(4번)의 상세. 장비 안 결정에 `ip helper-address 10.20.100.5`와 `giaddr 10.20.20.1`이 나온다.
<!-- 촬영: nb-04a 정답 적용, 시뮬레이션 켬, PC-B1에서 ipconfig /release·/renew, 4번 줄 상세. shots/ch04.json 04-05 -->

```
DHCP 4번 · 0.003초
SW-B Gi0/1 → GW Gi0/1
DHCP DISCOVER
들어온 계층
L2 Ethernet II 출발 MAC 0002.0d89.5701 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
나간 계층
L2 Ethernet II 출발 MAC 00f2.122c.0802 · 목적지 MAC 0002.0d89.5701 · 유형 IPv4
L3 IPv4 출발 10.20.20.1 · 목적지 10.20.20.100 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 68
L7 DHCP DHCP OFFER · 제안 주소 10.20.20.100
장비 안 결정
1. ip helper-address 10.20.100.5 → 서버로 유니캐스트 중계 (giaddr 10.20.20.1)
```

C4-16의 「DHCP 서버가 아님 → 버림」이 「서버로 유니캐스트 중계」로 바뀌었다. giaddr은 DISCOVER가 들어온 Gi0/1의 주소 `10.20.20.1`이다. 나간 계층에는 중계가 끝난 뒤 GW가 PC-B1에게 내보낸 OFFER가 함께 표시된다(9번 이벤트의 프레임). 5번 줄은 GW가 만든 중계 메시지이다.

```
DHCP 5번 · 0.004초
GW (장비 안)
DHCP 중계 메시지 10.20.20.1 → 10.20.100.5
들어온 계층
없음
나간 계층
L2 Ethernet II 출발 MAC 00f2.122c.0803 · 목적지 MAC 003a.396c.1101 · 유형 IPv4
L3 IPv4 출발 10.20.20.1 · 목적지 10.20.100.5 · TTL 255 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 67
L7 DHCP DHCP 중계 메시지
장비 안 결정
1. 패킷 생성: DHCP 중계 메시지 10.20.20.1 → 10.20.100.5
2. 라우팅 표에서 10.20.100.0/24 직접 연결 → Gi0/2
3. ARP 표: 10.20.100.5 → 003a.396c.1101
```

브로드캐스트였던 요청이 목적지 `10.20.100.5`인 유니캐스트가 되었다. 결정 2에서 보듯 이 패킷은 보통 패킷과 같이 라우팅 표를 따라간다. 서버가 멀리 있으면 서버까지 경로가 있어야 하고 서버가 giaddr로 답할 경로도 있어야 한다. 출발 MAC `00f2.122c.0803`은 GW Gi0/2의 MAC이다. 7번 줄은 SRV의 응답이다.

```
DHCP 7번 · 0.006초
SRV (장비 안)
DHCP 중계 메시지 10.20.100.5 → 10.20.20.1
들어온 계층
없음
나간 계층
L2 Ethernet II 출발 MAC 003a.396c.1101 · 목적지 MAC 00f2.122c.0803 · 유형 IPv4
L3 IPv4 출발 10.20.100.5 · 목적지 10.20.20.1 · TTL 255 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 67
L7 DHCP DHCP 중계 메시지
장비 안 결정
1. 패킷 생성: DHCP 중계 메시지 10.20.100.5 → 10.20.20.1
2. 목적지 10.20.20.1: 다른 네트워크 → 기본 게이트웨이 10.20.100.1로 보냄
3. ARP 표: 10.20.100.1 → 00f2.122c.0803
```

SRV는 giaddr `10.20.20.1`로 답했다. `10.20.20.1`은 SRV의 대역 밖이라 SRV의 기본 게이트웨이(GW Gi0/2)로 보낸다. SRV가 고른 풀은 giaddr `10.20.20.1`이 속한 `10.20.20.0/24`의 FLOOR2이고 그 풀의 첫 주소 `10.20.20.100`이 PC-B1에게 갔다. 14번 줄을 누른다.

```
DHCP 14번 · 0.012초
SW-B Gi0/1 → GW Gi0/1
DHCP REQUEST
들어온 계층
L2 Ethernet II 출발 MAC 0002.0d89.5701 · 목적지 MAC ffff.ffff.ffff · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP REQUEST · 요청 주소 10.20.20.100
나간 계층
L2 Ethernet II 출발 MAC 00f2.122c.0802 · 목적지 MAC 0002.0d89.5701 · 유형 IPv4
L3 IPv4 출발 10.20.20.1 · 목적지 10.20.20.100 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 68
L7 DHCP DHCP ACK · 10.20.20.100/24
장비 안 결정
1. 중계 → 서버 확인
```

시뮬레이터는 REQUEST와 ACK의 중계 구간(GW ↔ SRV)을 따로 기록하지 않고 「중계 → 서버 확인」 한 줄로 줄인다. 실제 릴레이 에이전트는 REQUEST도 DISCOVER와 같이 giaddr을 적어 서버로 넘기고 서버의 ACK를 받아 PC에게 내보낸다(도식 4-5의 아래 주석). 「×」를 눌러 시뮬레이션 모드를 끈다.

11. PC-B2 창의 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」을 누른다.

**C4-22.** PC-B2 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: 같은 LAN-B의 두 번째 PC가 다음 주소를 받는지 본다.

```
   IPv4 Address....................: 10.20.20.101
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.20.1
```

12. PC-B1에서 DNS를 확인한다.

**C4-23.** PC-B1 명령 프롬프트
```cmd
C:\> nslookup intra.nurimarket.example
```
- 목적: DHCP로 받은 DNS 서버(SRV)에게 이름을 묻는다. `nslookup`은 DNS 서버에 이름을 질의하고 받은 답을 보이는 명령이다.

```
Server: [10.20.100.5]
Address:  10.20.100.5

Non-authoritative answer:
Name:   intra.nurimarket.example
Address:  10.20.100.5
```

`Server`와 첫 `Address`는 질의를 받은 DNS 서버, 아래 `Name`·`Address`가 답이다. 표 4-8의 A 레코드가 돌아왔다.

**C4-24.** PC-B1 명령 프롬프트
```cmd
C:\> ping intra.nurimarket.example
```
- 목적: 이름으로 서버에 닿는지 본다.

```
Pinging intra.nurimarket.example [10.20.100.5] with 32 bytes of data:

Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127
Reply from 10.20.100.5: bytes=32 time<1ms TTL=127

Ping statistics for 10.20.100.5:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

첫 줄의 `[10.20.100.5]`가 DNS로 바꾼 주소이다. DHCP(주소·게이트웨이·DNS 서버)와 DNS(이름 → 주소)가 함께 동작했다.

**C4-25.** GW 콘솔, 특권 EXEC 모드
```ios
GW# show ip dhcp binding
```
- 목적: LAN-B의 임대가 GW 목록에 오르는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.21      0066.8639.C201          --                      Automatic
10.20.10.22      003A.3E4F.7501          --                      Automatic
```

LAN-A의 두 줄만 있다. LAN-B의 임대(`.100`, `.101`)는 주소를 준 SRV가 갖는다. GW는 중계만 했다. 릴레이를 거쳐 받은 PC의 임대를 찾을 때는 `ipconfig /all`의 `DHCP Servers`에 나온 서버를 본다.

13. 상단 「채점」을 누른다. 12개 항목이 모두 통과하고 `18 / 18점 (100%)`이 나온다.

![화면 4-6](images/ch04/screen-04-06.png)

**화면 4-6.** nb-04a 채점 결과. 제외 범위, 풀, PC 네 대의 DHCP 주소, 첫 임대 `10.20.10.21`, 릴레이, SRV 풀, DNS, 이름 ping이 통과했다.
<!-- 촬영: nb-04a 정답 적용 뒤 채점. shots/ch04.json 04-06 -->

#### 결과가 다를 때

- 첫 임대가 `10.20.10.21`이 아니다: `show running-config | section dhcp`에서 제외 범위의 끝 주소를 본다. `10.20.10.1 10.20.10.20`이어야 한다. 이미 잘못 나간 임대는 PC에서 `ipconfig /release`·`/renew`를 해도 같은 주소를 다시 받으므로 랩을 다시 불러온다.
- PC-A1·PC-A2의 게이트웨이나 DNS가 `0.0.0.0`이다: 풀이 완성되기 전에 받은 임대이다(C4-10). `ipconfig /release`, `ipconfig /renew`를 친다.
- PC-B1이 계속 169.254 주소이다: 도식 4-4 순서로 본다. 화면 4-4의 「DHCP 서버 사용」 확인란, C4-19의 `Helper address`(Gi0/1에 넣었는지, 주소가 `10.20.100.5`인지), 표 4-8의 시작 IP(`10.20.20.100`, giaddr과 같은 대역인지)이다.
- PC-B1의 주소가 `10.20.20.100`~`.149` 밖이다: SRV 풀의 시작 IP·최대 칸을 본다. 최대를 바꾸지 않았으면 100개가 된다.
- `ping intra.nurimarket.example`이 이름을 찾지 못한다: PC-B1 `ipconfig /all`의 `DNS Servers`가 `10.20.100.5`인지, SRV의 「DNS 서버 사용」이 켜져 있고 레코드 이름에 오타가 없는지 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch04/C04-04-GW-dhcp.txt`를 GW에 붙여 넣고 표 4-8을 SRV에 넣은 뒤 PC 네 대를 DHCP로 바꾼다.

## 4.6 누리마켓: 부서 VLAN을 중앙 풀로

누리마켓 본사의 부서 VLAN 10·20·30·40은 HQ-D1·HQ-D2의 SVI가 게이트웨이이다(NA 5장 5.6, 1~6장은 HQ-D1이 `.1`, HQ-D2가 `.3`). 풀을 둘 곳은 세 가지를 생각할 수 있다. 분배 스위치마다 풀을 두면 두 스위치가 같은 대역을 나눠 주어 주소가 겹친다. 사내 서버에 두면 서버 장비를 새로 들여야 한다. 누리마켓은 경계 라우터 HQ-R1에 네 VLAN의 풀을 모으고 두 분배 스위치가 릴레이를 맡게 한다.

helper 주소로는 HQ-R1의 루프백 `10.0.20.1`(3장 3.2)을 쓴다. HQ-R1의 물리 인터페이스 주소 `10.255.0.1`(HQ-D1 쪽)이나 `10.255.0.5`(HQ-D2 쪽)를 쓰면 그 링크가 끊길 때 그 주소에 닿지 못한다. 루프백은 라우터가 켜져 있는 동안 내려가지 않고 OSPF로 광고되어 있으므로 남은 링크로 닿는다. 루프백을 서비스 주소로 쓰려면 릴레이를 하는 스위치의 라우팅 표에 그 루프백 경로가 있어야 한다.

두 분배 스위치는 모든 부서 VLAN에 SVI를 갖고 있고 HQ-A1과 트렁크로 이어져 있다. PC의 DISCOVER 브로드캐스트는 VLAN 안에서 HQ-D1과 HQ-D2의 SVI에 모두 닿는다. 두 SVI에 helper를 넣으면 한쪽이 멈춰도 다른 쪽이 중계한다. 이때 HQ-D1이 중계하면 giaddr이 `10.20.30.1`, HQ-D2가 중계하면 `10.20.30.3`이지만 둘 다 `10.20.30.0/24` 안이라 HQ-R1은 같은 풀 VLAN30을 고른다.

![도식 4-6](images/ch04/diagram-04-06.png)
<!-- 도식 원본: diagrams/ch04/diagram-04-06.mmd -->

**도식 4-6.** 누리마켓 본사 DHCP 흐름(VLAN 30). 두 분배 스위치의 SVI가 HQ-R1 루프백으로 중계하고 giaddr이 달라도 같은 풀이 쓰인다.

**표 4-10.** 누리마켓 본사 DHCP 풀 계획.

| VLAN | 풀 이름 | 대역 | 제외 범위 | 게이트웨이(옵션 3) | DNS(옵션 6) |
|---|---|---|---|---|---|
| 10 영업 | VLAN10 | 10.20.10.0/24 | .1 ~ .10 | 10.20.10.1 | 203.0.113.200 |
| 20 개발 | VLAN20 | 10.20.20.0/24 | .1 ~ .10 | 10.20.20.1 | 203.0.113.200 |
| 30 경영지원 | VLAN30 | 10.20.30.0/24 | .1 ~ .10 | 10.20.30.1 | 203.0.113.200 |
| 40 손님 | VLAN40 | 10.20.40.0/24 | .1 ~ .10 | 10.20.40.1 | 203.0.113.200 |

제외 범위 `.1`~`.10`은 게이트웨이 `.1`, HQ-D2의 `.3`, 7장 HSRP에서 HQ-D1이 옮겨 갈 `.2`를 미리 남기고 남은 `.4`~`.10`은 프린터·서버 같은 고정 주소 장비 몫이다. DNS `203.0.113.200`은 ISP1 뒤의 인터넷 시험 서버 INET이다.

### 실습 4-2. 누리마켓 중앙 풀과 두 분배 스위치의 릴레이 (약 35분)

- 목표: HQ-R1에 부서 VLAN 풀 네 개를 만들고 HQ-D1·HQ-D2의 SVI 10·20·30·40에 HQ-R1 루프백으로 가는 릴레이를 넣어 부서 PC를 DHCP로 바꾼다. 한 분배 스위치가 멈췄을 때와 두 스위치의 릴레이를 모두 뺐을 때를 확인한다.
- 랩: `NB 4-2 — 누리마켓 중앙 풀과 두 분배 스위치의 릴레이`(nb-04b-dhcp-relay). 시작 상태는 3장 실습 3-3의 정답에 경영지원(PC-30)·손님(PC-40) PC를 더한 상태이다. PC 네 대는 고정 주소 `.21`을 쓰고 있다.
- 예제: `examples/ch04/`

1. 릴레이할 분배 스위치에서 HQ-R1 루프백까지 경로를 확인한다.

**C4-26.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip route 10.0.20.1
```
- 목적: helper 주소로 쓸 루프백에 갈 경로가 있는지 본다.

```
Routing entry for 10.0.20.1/32
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.1, via GigabitEthernet0/1
```

HQ-R1의 루프백 `/32` 경로를 OSPF로 배웠다(3장 3.7). 다음 홉은 HQ-R1의 Gi0/0 주소이다.

**C4-27.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# show ip route 10.0.20.1
```
- 목적: 두 번째 릴레이 스위치에서도 같은 경로를 본다.

```
Routing entry for 10.0.20.1/32
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.5, via GigabitEthernet0/1
```

HQ-D2는 자기 상향 링크(HQ-R1 Gi0/1 `10.255.0.5`)로 간다. 두 스위치가 서로 다른 링크로 같은 루프백에 닿는다.

2. HQ-R1에 제외 범위와 풀 네 개를 만든다. 풀 하나를 끝내면 `exit`로 전역 설정 모드로 나와 다음 풀을 만든다.

**C4-28.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# ip dhcp excluded-address 10.20.10.1 10.20.10.10
HQ-R1(config)# ip dhcp excluded-address 10.20.20.1 10.20.20.10
HQ-R1(config)# ip dhcp excluded-address 10.20.30.1 10.20.30.10
HQ-R1(config)# ip dhcp excluded-address 10.20.40.1 10.20.40.10
HQ-R1(config)# ip dhcp pool VLAN10
HQ-R1(dhcp-config)# network 10.20.10.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.10.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# exit
HQ-R1(config)# ip dhcp pool VLAN20
HQ-R1(dhcp-config)# network 10.20.20.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.20.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# exit
HQ-R1(config)# ip dhcp pool VLAN30
HQ-R1(dhcp-config)# network 10.20.30.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.30.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# exit
HQ-R1(config)# ip dhcp pool VLAN40
HQ-R1(dhcp-config)# network 10.20.40.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.40.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# end
```
- 목적: 표 4-10의 풀 네 개를 만든다. HQ-R1에는 `10.20.x.0` 대역의 인터페이스가 없으므로 이 풀들은 릴레이로 온 요청에만 쓰인다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-29.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show running-config | section dhcp
```
- 목적: 제외 범위 네 줄과 풀 네 개를 확인한다.

```
ip dhcp excluded-address 10.20.10.1 10.20.10.10
ip dhcp excluded-address 10.20.20.1 10.20.20.10
ip dhcp excluded-address 10.20.30.1 10.20.30.10
ip dhcp excluded-address 10.20.40.1 10.20.40.10
ip dhcp pool VLAN10
 network 10.20.10.0 255.255.255.0
 default-router 10.20.10.1
 dns-server 203.0.113.200
ip dhcp pool VLAN20
...
ip dhcp pool VLAN40
 network 10.20.40.0 255.255.255.0
 default-router 10.20.40.1
 dns-server 203.0.113.200
```

3. HQ-D1의 SVI 네 개에 릴레이를 넣는다. `interface vlan 20`을 치면 다른 인터페이스 모드로 곧장 옮겨 간다.

**C4-30.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface vlan 20
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface vlan 30
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface vlan 40
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# end
HQ-D1# show running-config | include interface Vlan|helper
```
- 목적: 부서 VLAN SVI마다 HQ-R1 루프백을 helper로 넣고 SVI와 helper 줄만 골라 본다. `include` 뒤의 `|`는 「또는」이다.

```
interface Vlan1
interface Vlan10
 ip helper-address 10.0.20.1
interface Vlan20
 ip helper-address 10.0.20.1
interface Vlan30
 ip helper-address 10.0.20.1
interface Vlan40
 ip helper-address 10.0.20.1
interface Vlan99
```

관리 VLAN 99에는 helper를 넣지 않는다. 관리 장비는 고정 주소를 쓴다.

**C4-31.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface vlan 10
HQ-D2(config-if)# ip helper-address 10.0.20.1
HQ-D2(config-if)# interface vlan 20
HQ-D2(config-if)# ip helper-address 10.0.20.1
HQ-D2(config-if)# interface vlan 30
HQ-D2(config-if)# ip helper-address 10.0.20.1
HQ-D2(config-if)# interface vlan 40
HQ-D2(config-if)# ip helper-address 10.0.20.1
HQ-D2(config-if)# end
HQ-D2# show ip interface vlan 30 | include Helper
```
- 목적: 두 번째 분배 스위치에도 같은 릴레이를 넣는다.

```
  Helper address is 10.0.20.1
```

4. PC-10·PC-20·PC-30·PC-40 창의 「데스크톱」 탭에서 차례로 「DHCP」를 고르고 「적용」을 누른다.

**C4-32.** PC-30 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 경영지원 PC가 VLAN 30 풀의 값을 받았는지 본다.

```
   IPv4 Address....................: 10.20.30.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.30.1
   DHCP Servers....................: 10.0.20.1
   DNS Servers.....................: ::
                                     203.0.113.200
```

고정 주소 `.21` 대신 제외 범위 다음 주소 `.11`을 받았다. `DHCP Servers`가 HQ-R1 루프백이다.

**C4-33.** PC-30 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: DHCP로 받은 게이트웨이로 HQ-R1의 ISP 쪽 주소까지 닿는지 본다.

```
Request timed out.
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254

Ping statistics for 203.0.113.2:
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
```

앞의 두 요청은 경로의 장비가 다음 장비의 MAC을 ARP로 찾는 동안 버려졌다(NA 2장 2.5).

**C4-34.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip dhcp binding
```
- 목적: 대역마다 첫 임대가 `.11`인지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.11      0086.3202.FB01          --                      Automatic
10.20.20.11      0086.B0D5.FE01          --                      Automatic
10.20.30.11      00C6.0556.A101          --                      Automatic
10.20.40.11      00B2.C2FA.A401          --                      Automatic
```

![화면 4-7](images/ch04/screen-04-07.png)

**화면 4-7.** HQ-R1의 `show ip dhcp binding`. 네 VLAN의 PC가 각자 대역의 `.11`을 받았다.
<!-- 촬영: nb-04b 정답 적용, HQ-R1 show ip dhcp binding(C4-34와 같은 출력). shots/ch04.json 04-07 -->

HQ-R1 한 대가 네 대역의 주소를 나눠 주었다. 각 요청의 giaddr이 서로 다른 대역에 있어 서로 다른 풀이 쓰였다.

5. 분배 스위치 하나가 멈춘 경우를 본다. HQ-D1의 VLAN 20 SVI를 내린다.

**C4-35.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 20
HQ-D1(config-if)# shutdown
HQ-D1(config-if)# end
```
- 목적: VLAN 20의 게이트웨이이자 릴레이인 HQ-D1 SVI를 멈춘다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

상단 「시뮬레이션」을 누른다.

**C4-36.** PC-20 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
```
- 목적: HQ-D1 SVI가 멈춘 상태에서 PC-20이 주소를 다시 받는 경로를 기록한다.

```
   IPv4 Address....................: 10.20.20.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.20.1
```

![화면 4-8](images/ch04/screen-04-08.png)

**화면 4-8.** HQ-D1 Vlan20을 멈춘 뒤 PC-20의 DHCP 교환을 단계 4에서 멈춘 화면. 3번에서 HQ-D1이 DISCOVER를 버리고 5~8번에서 HQ-D2가 HQ-R1과 중계 메시지를 주고받는다.
<!-- 촬영: nb-04b 정답 적용, apply로 HQ-D1 interface Vlan20 shutdown, 시뮬레이션 켬, PC-20에서 ipconfig /release·/renew, 5번 줄을 눌렀다가 상세 닫음. shots/ch04.json 04-08 -->

이벤트는 16개이다. 3번(HQ-A1 → HQ-D1)과 13번은 「버림」, 4번(HQ-A1 → HQ-D2) 다음부터 HQ-D2가 중계한다. 3번 줄을 누른다.

```
DHCP 3번 · 0.003초
HQ-A1 Gi0/1 → HQ-D1 Gi0/2
DHCP DISCOVER
들어온 계층
L2 Ethernet II 출발 MAC 0086.b0d5.fe01 · 목적지 MAC ffff.ffff.ffff · 802.1Q 태그 VLAN 20 · 유형 IPv4
L3 IPv4 출발 0.0.0.0 · 목적지 255.255.255.255 · TTL 128 · 프로토콜 UDP
L4 UDP 출발 포트 68 · 목적지 포트 67
L7 DHCP DHCP DISCOVER
나간 계층
없음
장비 안 결정
1. VLAN 20에 내보낼 다른 포트가 없음 → 버림
```

DISCOVER는 트렁크(`802.1Q 태그 VLAN 20`)로 HQ-D1에 닿았지만 VLAN 20 SVI가 내려가 있어 받을 L3 인터페이스가 없고 VLAN 20에 다른 포트도 없어 버려졌다. 5번 줄을 누른다.

```
DHCP 5번 · 0.004초
HQ-D2 (장비 안)
DHCP 중계 메시지 10.20.20.3 → 10.0.20.1
들어온 계층
없음
나간 계층
L2 Ethernet II 출발 MAC 00ee.1329.7819 · 목적지 MAC 00ce.b470.c902 · 유형 IPv4
L3 IPv4 출발 10.20.20.3 · 목적지 10.0.20.1 · TTL 255 · 프로토콜 UDP
L4 UDP 출발 포트 67 · 목적지 포트 67
L7 DHCP DHCP 중계 메시지
장비 안 결정
1. 패킷 생성: DHCP 중계 메시지 10.20.20.3 → 10.0.20.1
2. 라우팅 표에서 O 10.0.20.1/32 → Gi0/1, 다음 홉 10.255.0.5
3. ARP 표: 10.255.0.5 → 00ce.b470.c902
```

HQ-D2가 자기 SVI 주소 `10.20.20.3`을 giaddr로 적어 C4-27에서 본 OSPF 경로로 중계했다. HQ-R1은 `10.20.20.3`이 속한 풀 VLAN20에서 PC-20의 기존 임대 `.11`을 다시 주었다. 「×」를 눌러 시뮬레이션 모드를 끈다.

**C4-37.** PC-20 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: 주소를 받은 PC-20이 밖으로 나갈 수 있는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 203.0.113.2:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

주소는 받았지만 통신은 되지 않는다. PC-20의 게이트웨이는 풀의 `default-router`인 `10.20.20.1`, 곧 방금 멈춘 HQ-D1의 SVI이다. 릴레이는 HQ-D2가 이어받았지만 게이트웨이는 이어받는 장비가 없다. 이 문제를 7장의 HSRP가 푼다. 두 스위치가 가상 주소 `.1`을 함께 맡고 한쪽이 멈추면 다른 쪽이 그 주소로 응답한다.

**C4-38.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 20
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
```
- 목적: 멈췄던 SVI를 되살린다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-39.** PC-20 명령 프롬프트
```cmd
C:\> ping 203.0.113.2
```
- 목적: 게이트웨이가 돌아온 뒤 통신을 확인한다.

```
Request timed out.
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
Reply from 203.0.113.2: bytes=32 time<1ms TTL=254
```

6. 한 VLAN의 릴레이를 한쪽에서 빼고 이어서 양쪽에서 모두 뺀다. 먼저 HQ-D1에서만 VLAN 30의 helper를 지운다.

**C4-40.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 30
HQ-D1(config-if)# no ip helper-address 10.0.20.1
HQ-D1(config-if)# end
```
- 목적: VLAN 30의 릴레이를 HQ-D2 한 곳에만 남긴다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-41.** PC-30 명령 프롬프트
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
```
- 목적: 릴레이가 한 곳만 남았을 때 주소를 받는지 본다.

```
   IPv4 Address....................: 10.20.30.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.30.1
```

HQ-D2가 giaddr `10.20.30.3`으로 중계해 같은 주소를 받았다. HQ-D1 SVI는 살아 있으므로 게이트웨이 `10.20.30.1`도 계속 쓸 수 있다.

**C4-42.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface vlan 30
HQ-D2(config-if)# no ip helper-address 10.0.20.1
HQ-D2(config-if)# end
```
- 목적: VLAN 30의 릴레이를 모두 없앤다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-43.** PC-30 명령 프롬프트
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
C:\> ipconfig /all
```
- 목적: 릴레이가 없는 VLAN의 PC가 받는 주소를 본다.

```
DHCP request failed.
...
   IPv4 Address....................: 169.254.65.149
   Subnet Mask.....................: 255.255.0.0
   Default Gateway.................: 0.0.0.0
   DHCP Servers....................: 0.0.0.0
```

![화면 4-9](images/ch04/screen-04-09.png)

**화면 4-9.** VLAN 30의 릴레이를 모두 뺀 뒤 PC-30의 「데스크톱」 탭. 주소 칸이 `169.254.65.149`, `255.255.0.0`이고 아래 줄에 「DHCP 서버 응답 없음 — 자동 사설 주소(APIPA) 사용 중」이 나온다. 게이트웨이·DNS 칸의 흐린 글자는 빈 칸에 보이는 입력 예시이다.
<!-- 촬영: nb-04b 정답 적용, apply로 HQ-D1·HQ-D2 interface Vlan30에 no ip helper-address 10.0.20.1, PC-30 데스크톱 탭. shots/ch04.json 04-09 -->

도식 4-4로 원인을 좁힌다. 서버(HQ-R1)의 풀은 바뀌지 않았고 다른 VLAN의 PC는 주소를 받는다. VLAN 30의 게이트웨이 두 곳 모두 `Helper address is not set`이므로 DISCOVER가 VLAN 30 밖으로 나가지 못했다. 한쪽만 빼면(C4-41) 다른 쪽이 중계하므로, 릴레이를 두 곳에 두는 이유가 여기서 드러난다.

**C4-44.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip dhcp binding
```
- 목적: 주소를 내려놓은 PC-30의 임대가 서버에 남았는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.11      0086.3202.FB01          --                      Automatic
10.20.20.11      0086.B0D5.FE01          --                      Automatic
10.20.30.11      00C6.0556.A101          --                      Automatic
10.20.40.11      00B2.C2FA.A401          --                      Automatic
```

시뮬레이터에서는 `ipconfig /release` 뒤에도 `10.20.30.11` 임대가 남는다. 실제 Windows는 `ipconfig /release` 때 서버에 DHCPRELEASE를 보내고 서버는 그 임대를 지운다. C4-43과 같이 PC가 서버에 닿지 못하는 상태라면 실제 장비에서도 임대는 만료될 때까지 남는다.

7. VLAN 30의 릴레이를 두 스위치에 되돌린다.

**C4-45.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 30
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# end
```
- 목적: HQ-D1 VLAN 30 릴레이를 되돌린다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-46.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface vlan 30
HQ-D2(config-if)# ip helper-address 10.0.20.1
HQ-D2(config-if)# end
```
- 목적: HQ-D2 VLAN 30 릴레이를 되돌린다.

```
Enter configuration commands, one per line.  End with CNTL/Z.
%SYS-5-CONFIG_I: Configured from console by console
```

**C4-47.** PC-30 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: 169.254 주소를 쓰던 PC-30이 주소를 다시 받았는지 본다.

```
   IPv4 Address....................: 10.20.30.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.30.1
```

PC-30은 다시 보낸 요청으로 `.11`을 받았다. 받지 못했으면 `ipconfig /renew`를 친다.

8. 상단 「채점」을 누른다. 11개 항목이 모두 통과하고 `22 / 22점 (100%)`이 나온다.

![화면 4-10](images/ch04/screen-04-10.png)

**화면 4-10.** nb-04b 채점 결과. PC 네 대의 DHCP 주소, 대역별 첫 임대 `.11`, PC-30의 옵션, 두 스위치의 릴레이, HQ-D1 SVI 20이 멈춘 복사본에서의 HQ-D2 릴레이, ping이 통과했다.
<!-- 촬영: nb-04b 정답 적용 뒤 채점. shots/ch04.json 04-10 -->

채점의 「HQ-D1 SVI 20이 멈춰도 PC-20이 HQ-D2 릴레이로 주소를 받음」은 지금 망을 복사한 뒤 복사본에서 C4-35·C4-36을 실행해 PC-20의 주소를 본다. 학습자의 망은 바뀌지 않는다.

> **실제 장비에서는** 두 분배 스위치에 모두 helper가 있으면 DISCOVER 하나가 두 번 중계되어 HQ-R1에 두 번 닿는다. HQ-R1은 같은 클라이언트에게 같은 주소를 제안하는 OFFER를 두 릴레이로 각각 보내고 PC는 먼저 온 것을 골라 REQUEST를 보낸다. 시뮬레이터는 먼저 답을 받은 릴레이 하나만 중계한 것으로 계산한다. 그래서 두 스위치가 모두 살아 있을 때 시뮬레이션 모드를 보면 HQ-D2 쪽 DISCOVER에 「DHCP 서버가 아님 → 버림」이 나오고 종류 칸이 비어 있다.

#### 결과가 다를 때

- PC가 169.254 주소이다: 도식 4-4 순서로 본다. HQ-R1의 `show running-config | section dhcp`(그 VLAN의 풀과 `network`), 그 VLAN SVI의 `show ip interface vlan <번호> | include Helper`(두 스위치 모두), 릴레이 스위치의 `show ip route 10.0.20.1`(C4-26)이다.
- `show ip route 10.0.20.1`이 `% Network not in table`이거나 `0.0.0.0/0`으로만 간다: HQ-R1의 `router ospf 1`에 `network 10.0.20.1 0.0.0.0 area 0`이 있는지 본다(3장 3.7). 기본 경로로도 HQ-R1에 닿기는 하지만 루프백을 OSPF로 광고하는 것이 3장의 설계이다.
- 첫 임대가 `.11`이 아니다: 제외 범위의 끝 주소를 본다. 이미 나간 임대는 같은 PC에 다시 나가므로 랩을 다시 불러와 처음부터 한다.
- PC-30의 게이트웨이가 `10.20.30.3`이다: VLAN30 풀의 `default-router`에 HQ-D2 주소를 넣었다. 1~6장의 게이트웨이는 HQ-D1(`.1`)이다. 풀을 고친 뒤 PC에서 `ipconfig /release`·`/renew`를 친다.
- 채점의 HQ-D2 릴레이 항목만 실패한다: HQ-D2의 VLAN 20 SVI에 helper가 빠졌다(C4-31).

#### 원상복구

이 실습의 끝 상태(VLAN 30 릴레이를 되돌린 정답 상태)를 5장으로 넘긴다. 5장의 두 실습(nb-05a, nb-05b)은 이 랩의 정답 상태에서 시작한다. 따로 다시 할 때는 랩을 다시 불러오고 `examples/ch04/`의 `C04-28`(HQ-R1), `C04-30`(HQ-D1), `C04-31`(HQ-D2)을 붙여 넣은 뒤 PC 네 대를 DHCP로 바꾼다.

## 4.7 실제 장비와의 차이

- 임대 시간이 흐르지 않는다. `lease` 명령은 저장만 하고 `show ip dhcp binding`의 `Lease expiration`은 `--`이다. 실제 장비는 만료 날짜·시각을 보이고 PC는 임대의 50%(T1)에 갱신하며 만료된 임대를 서버가 회수한다. 풀을 고친 뒤에는 PC에서 `ipconfig /renew`를 해야 새 옵션을 받는다(C4-10~C4-13).
- 주소를 제안하기 전의 충돌 검사(ping)와 `show ip dhcp conflict`가 없다. 라우터 자신의 인터페이스 주소와 `default-router` 주소는 제외 범위가 없어도 나눠 주지 않는다. 고정 주소 PC와 같은 주소를 나눠 줄 수 있다.
- `show ip dhcp binding`의 `Client-ID/Hardware address` 칸에 MAC 주소만 나온다. 실제 IOS는 Windows 클라이언트의 Client-ID(`01` + MAC, 예 `0100.6686.39c2.01`)를 보인다. `show ip dhcp binding <주소>`는 받아들이지 않는다.
- `show ip dhcp pool <이름>`이 이름을 무시하고 모든 풀을 보인다. `Current index`가 풀의 첫 주소로 고정되어 있다. 실제 IOS는 다음에 나눠 줄 주소를 보인다.
- `debug ip dhcp server events`는 `DHCP SERVER EVENTS debugging is on` 한 줄만 낸다. `show ip dhcp server statistics`가 없다.
- `ipconfig /release`가 서버에 DHCPRELEASE를 보내지 않아 서버의 임대가 남는다(C4-44). `ipconfig /release`·`/renew`의 출력 형식이 Windows와 다르다. 169.254 주소를 쓰는 PC의 `ipconfig /all`에 Windows의 `Autoconfiguration IPv4 Address` 칸 이름이 나오지 않는다.
- 169.254 주소를 쓰는 PC는 망이 바뀔 때마다 즉시 DHCP 요청을 다시 보낸다(C4-06, C4-20, C4-47). 실제 Windows는 몇 분 간격으로 다시 보낸다.
- 시뮬레이션 모드가 릴레이 구간을 줄여 기록한다. REQUEST·ACK의 중계 구간은 「중계 → 서버 확인」 한 줄이고 중계 메시지의 L7 칸에 메시지 종류와 giaddr이 나오지 않는다(giaddr은 릴레이 장비의 결정 줄에만 나온다). 서버가 풀을 찾지 못하거나 DHCP 서비스가 꺼져 있어도 서버 → 릴레이 중계 메시지가 기록된다. 실제 서버는 답하지 않는다.
- helper가 여러 곳(두 SVI, 또는 한 인터페이스의 helper 여러 개)이면 먼저 답한 서버의 임대 하나만 쓴다. 실제로는 모든 helper로 요청이 가고 PC가 OFFER 하나를 고른다.
- `show ip dhcp ?`의 `pool` 줄에 설명이 없다.

## 4.8 정리

- DHCP는 서버가 주소와 옵션을 임대로 빌려준다. 클라이언트 UDP 68, 서버 UDP 67. 주소가 없는 PC는 DISCOVER를 `0.0.0.0` → `255.255.255.255`로 보내고 서버의 OFFER를 받아 REQUEST를 다시 브로드캐스트하며 ACK를 받은 뒤 주소를 붙인다(표 4-1, 도식 4-2, 화면 4-1·4-2, 표 4-5).
- IOS DHCP 서버는 `ip dhcp excluded-address`와 `ip dhcp pool`(`network`, `default-router`, `dns-server`)로 설정한다. 요청이 들어온 인터페이스의 대역으로 풀을 고르고 제외 범위 다음 주소부터 준다. GW의 첫 임대는 `10.20.10.21`이었다(표 4-3, 표 4-6, 화면 4-3).
- 풀을 다 만들기 전에 받은 임대는 게이트웨이·DNS가 비어 있었고 `ipconfig /release`·`/renew`로 고쳤다. DHCP 응답이 없으면 PC는 169.254.0.0/16 주소를 붙인다. 이 주소를 보면 서버 → 릴레이 → 풀 순서로 확인한다(도식 4-4, 표 4-7).
- 서버 장비의 「서비스」 탭에서 시작 IP·최대 수로 풀 FLOOR2를, A 레코드로 `intra.nurimarket.example`을 넣었다. 다른 대역의 PC-B1은 브로드캐스트가 GW에서 멈춰 주소를 받지 못했다(표 4-8, 화면 4-4, C4-16).
- `ip helper-address`는 PC 쪽 인터페이스의 DHCP 브로드캐스트를 서버로 가는 유니캐스트로 바꾼다. giaddr(받은 인터페이스 주소)로 서버가 풀을 고르고 응답할 곳을 정한다. PC-B1은 giaddr `10.20.20.1`의 풀에서 `10.20.20.100`을 받았다(도식 4-5, 표 4-9, 화면 4-5).
- 누리마켓은 HQ-R1 루프백 `10.0.20.1`에 부서 VLAN 풀 네 개를 두고 HQ-D1·HQ-D2의 SVI가 모두 릴레이한다. 대역마다 `.11`이 나갔다. HQ-D1 SVI가 멈추면 HQ-D2가 giaddr `10.20.20.3`으로 중계해 주소는 받지만 게이트웨이 `.1`이 없어 통신이 끊겼다(7장 HSRP). 두 릴레이를 모두 빼면 169.254 주소가 되었다(도식 4-6, 표 4-10, 화면 4-7~4-10). 남긴 기록: 표 4-5, C4-10의 `Default Gateway 0.0.0.0`, 화면 4-5의 giaddr, C4-36·C4-37, C4-43.

## 4.9 확인 문제

1. DHCP 4단계 교환의 네 메시지에 대해 출발지 IP, 목적지 IP, 출발지·목적지 UDP 포트를 쓰라(PC는 처음 주소를 받는 중이고 서버 `10.20.10.1`이 `10.20.10.22`를 준다. OFFER·ACK는 제안 주소로 보낸다고 한다).
2. 시뮬레이터에서 어떤 라우터의 `show ip dhcp binding` 첫 줄이 `10.20.10.2`이다. 과제는 `.1`~`.20`을 장비용으로 남기라고 했다. 빠진 설정 한 줄을 쓰고 이미 `.2`를 받은 PC를 어떻게 처리할지 쓰라.
3. 실습 4-1에서 SRV에 `10.20.20.0/24`용 풀과 `10.20.30.0/24`용 풀이 함께 있다고 하자. PC-B1의 DISCOVER를 GW가 중계했을 때 SRV가 `10.20.20.0/24` 풀을 고르는 근거를 메시지의 칸 이름으로 설명하라.
4. 다른 대역의 서버에게서 주소를 받는 PC가 169.254 주소를 받았다. (가) 서버의 DHCP 서비스가 꺼짐, (나) PC 쪽 게이트웨이에 helper 없음, (다) 서버 풀의 시작 주소가 다른 대역으로 잘못 들어감 세 경우를 무엇으로 구분하는지 쓰라.
5. 누리마켓에서 helper 주소로 HQ-R1의 Gi0/0 주소 `10.255.0.1` 대신 루프백 `10.0.20.1`을 쓰는 이유를 쓰라. HQ-D1 SVI 20이 멈췄을 때 PC-20이 주소는 받는데 인터넷에 나가지 못한 이유도 쓰라.

### 답

1. DISCOVER `0.0.0.0` → `255.255.255.255`, UDP 68 → 67. OFFER `10.20.10.1` → `10.20.10.22`, 67 → 68. REQUEST `0.0.0.0` → `255.255.255.255`, 68 → 67. ACK `10.20.10.1` → `10.20.10.22`, 67 → 68(표 4-1).
2. `ip dhcp excluded-address 10.20.10.1 10.20.10.20`. 시뮬레이터는 라우터 자신의 주소 `.1`은 주지 않아 첫 임대가 `.2`가 되었다. 제외 범위를 넣은 뒤에도 같은 PC가 다시 요청하면 전에 받은 `.2`가 다시 나가므로 랩을 다시 불러오거나 그 PC의 주소를 바꿔야 한다. 실제 장비에서는 `clear ip dhcp binding <주소>`로 임대를 지운 뒤 PC에서 다시 받는다.
3. GW가 중계 메시지의 giaddr 칸에 DISCOVER가 들어온 Gi0/1의 주소 `10.20.20.1`을 적는다. SRV는 giaddr이 속한 대역 `10.20.20.0/24`의 풀을 고른다(C4-21 4번 이벤트, 도식 4-5).
4. (나)는 시뮬레이션 모드에서 DISCOVER가 PC 쪽 게이트웨이에서 「DHCP 서버가 아님 → 버림」으로 끝나고 중계 메시지가 없으며 `show ip interface`가 `Helper address is not set`이다. (가)와 (다)는 중계 메시지가 서버까지 가지만 OFFER가 오지 않는다. 둘은 서버의 설정 화면(「DHCP 서버 사용」 확인란, 풀의 시작 IP·마스크)으로 구분한다(표 4-7).
5. 물리 인터페이스 주소는 그 링크가 끊기면 닿지 못한다. 루프백은 라우터가 켜져 있는 동안 내려가지 않고 OSPF로 광고되어 HQ-D1·HQ-D2가 각자 다른 링크로 닿는다(C4-26·C4-27). PC-20은 HQ-D2의 릴레이로 주소를 받았지만 풀이 준 게이트웨이 `10.20.20.1`이 멈춘 HQ-D1 SVI의 주소라 패킷을 내보낼 곳이 없었다(C4-37). 7장의 HSRP로 두 스위치가 가상 게이트웨이 주소를 함께 맡게 해 해결한다.

이 장의 끝 상태(nb-04b 정답, 누리마켓 본사 부서 VLAN의 HQ-R1 중앙 DHCP와 두 분배 스위치의 릴레이)가 5장의 출발점이다.

## 참고 자료

- [1] RFC 2131, Dynamic Host Configuration Protocol. https://www.rfc-editor.org/rfc/rfc2131
- [2] RFC 2132, DHCP Options and BOOTP Vendor Extensions. https://www.rfc-editor.org/rfc/rfc2132
- [3] RFC 1542, Clarifications and Extensions for the Bootstrap Protocol. https://www.rfc-editor.org/rfc/rfc1542
- [4] RFC 3927, Dynamic Configuration of IPv4 Link-Local Addresses. https://www.rfc-editor.org/rfc/rfc3927

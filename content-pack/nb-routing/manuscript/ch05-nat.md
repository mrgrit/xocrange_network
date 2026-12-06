# 5장. NAT와 PAT

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim bff949b). 화면 촬영 반영.

누리마켓 본사의 부서 PC는 4장에서 `HQ-R1`의 중앙 풀로부터 `10.20.v.0/24` 주소를 받았다. 사내 통신은 된다. 그러나 1장 실습 1-4부터 PC → INET(`203.0.113.200`) ping은 한 번도 성공하지 못했다. 회사가 통신사에서 받은 공인 주소는 `HQ-R1`의 바깥 주소 하나와 `192.0.2.0/28` 블록 열여섯 개뿐이고, 부서 PC는 수십 대이다. 사내 웹 서버 하나는 바깥에서 들어와 접속할 수도 있어야 한다. 인터넷에서 라우팅되지 않는 사설 주소의 PC들은 공인 주소 몇 개로 어떻게 인터넷에 나가고, 바깥에서는 안쪽 서버에 어떻게 들어오는가?

## 학습 목표

1. 사설 주소 대역 세 개를 쓰고, ISP가 사설 대역 경로를 갖지 않아 생기는 통신 실패를 라우팅 표와 시뮬레이션 모드로 설명한다.
2. NAT의 inside·outside 인터페이스를 지정하고, 내부 로컬·내부 글로벌 주소를 구분해 `show ip nat translations`의 칸을 읽는다.
3. 정적 NAT와 PAT(overload)를 설정하고 각각 변환 항목이 언제 생기는지 확인한다.
4. 동적 NAT 풀이 바닥났을 때의 증상을 `show ip nat statistics`로 확인하고 PAT로 바꾼다.
5. 포트 포워딩(정적 PAT)으로 안쪽 웹 서버 하나를 공인 주소의 TCP 80으로 공개하고, 같은 주소로 보낸 ping의 결과와 비교한다.

![도식 5-1](images/ch05/diagram-05-01.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-01.mmd -->

**도식 5-1.** 5장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터 창의 콘솔, PC·서버 창의 「명령 프롬프트」 탭, 상단 「시뮬레이션」 단추와 오른쪽 이벤트 창 |
| 선행 조건 | 1장(기본 경로, 1.8의 누리마켓 경계 라우터), 3장(3.2의 와일드카드 마스크, 3.7의 누리마켓 OSPF), 4장(누리마켓 중앙 DHCP와 제외 범위), NA 2장(시뮬레이션 모드) |
| 실습 랩 | `NB 5-2 — 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지`(nb-05b-pat-portforward, 5.1 직접 확인과 실습 5-2), `NB 5-1 — 정적 NAT와 PAT(overload)`(nb-05a-nat, 실습 5-1) |
| 완료 기준 | nb-05a에서 PC1·PC2 → REMOTE ping 성공, REMOTE → `192.0.2.20` 성공·`10.20.10.80` 실패, 채점 18/18점. nb-05b에서 공인 주소 두 개짜리 풀로 세 번째 PC가 실패하는 것을 `Misses`로 확인한 뒤 PAT로 바꿔 부서 PC가 INET에 닿고, INET에서 `telnet 192.0.2.10 80`이 `Open`, 채점 22/22점(각 100%) |
| 남길 기록 | nb-05a BORDER의 `show ip nat translations`(정적 항목과 PAT 항목), 시뮬레이션 모드 BORDER 이벤트의 NAT 줄. nb-05b `HQ-R1`의 풀 소진 때 `show ip nat statistics`와 PAT·포트 포워딩 뒤 `show ip nat translations` |
| 원상복구 | 랩 다시 불러오기. nb-05b의 끝 상태(정답 적용)가 6장 실습 6-3의 시작 상태이다 |

## 5.1 사설 주소는 왜 돌아오지 못하는가

1장 실습 1-4에서 누리마켓 PC의 INET ping은 시간 초과로 끝났고, `ISP1`의 라우팅 표에 `10.x` 경로가 없었다(C1-66). 3장과 4장을 거치며 사내 라우팅과 주소 배분은 바뀌었지만 이 실패는 남아 있다. 패킷이 어디까지 가고 어디서 버려지는지 시뮬레이션 모드로 확인한다.

### 시뮬레이터에서 직접 확인: 요청은 가고 응답은 버려진다

NetSim 상단의 「실습」에서 `NB 5-2 — 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지`를 연다. 시작 상태는 4장 실습 4-2의 정답이다. 부서 PC는 DHCP로 `.11` 주소를 받아 두었다.

**C5-01.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 영업 VLAN PC에서 INET까지 닿는지 본다. 지나는 장비들의 ARP 표도 이 ping으로 채워 둔다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`Destination host unreachable` 같은 알림 없이 네 개 모두 시간 초과이다. PC-10은 실패 이유를 알 수 없다.

상단의 「시뮬레이션」을 누른다. 오른쪽에 이벤트 창이 열린다.

**C5-02.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ping -n 1 203.0.113.200
```
- 목적: 에코 요청 하나만 보내 시뮬레이션 모드에 기록한다. `-n 1`은 보낼 요청 수를 1로 정하는 Windows `ping`의 옵션이다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.

Ping statistics for 203.0.113.200:
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 창에 `이벤트 8개`가 기록된다. C5-01에서 ARP가 끝났으므로 ARP 이벤트는 없다.

**표 5-1.** PC-10 → INET 에코 요청 하나의 이벤트.

| 순번 | 이전 장비 | 현재 장비 | 종류 | 패킷 |
|---|---|---|---|---|
| 1 | - | PC-10 | ICMP 생성 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 2 | PC-10 | HQ-A1 | ICMP 전달 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 3 | HQ-A1 | HQ-D1 | ICMP 전달 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 4 | HQ-D1 | HQ-R1 | ICMP 전달 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 5 | HQ-R1 | ISP1 | ICMP 전달 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 6 | ISP1 | INET | ICMP 수신 | 에코 요청 10.20.10.11 → 203.0.113.200 |
| 7 | - | INET | ICMP 생성 | 에코 응답 203.0.113.200 → 10.20.10.11 |
| 8 | INET | ISP1 | ICMP 버림 | 에코 응답 203.0.113.200 → 10.20.10.11 |

에코 요청은 INET까지 갔다(이벤트 6의 `수신`). INET은 응답을 만들어 출발지였던 `10.20.10.11`로 보냈고, 그 응답이 `ISP1`에서 버려졌다(이벤트 8). 목록에서 8번 줄을 눌러 상세를 연다.

![화면 5-1](images/ch05/screen-05-01.png)

**화면 5-1.** 이벤트 8의 상세. 들어온 계층의 목적지가 `10.20.10.11`이고, 장비 안 결정이 `라우팅 표에 10.20.10.11 경로 없음 → 버리고 ICMP 목적지 도달 불가를 보냄`이다.
<!-- 촬영: nb-05b를 연 뒤 PC-10에서 ping 203.0.113.200(보이지 않게), 시뮬레이션 켬, PC-10 ping -n 1 203.0.113.200, 장비 창 닫고 8번 줄 상세. shots/ch05.json 05-01 -->

「나간 계층」은 `없음`이다. `ISP1`은 응답을 어디로도 보내지 않았다. 목적지 도달 불가 알림은 응답을 보낸 INET에게 가므로 PC-10은 시간 초과만 본다. 「시뮬레이션」을 다시 눌러 시뮬레이션 모드를 끈다.

**C5-03.** ISP1 콘솔
```ios
ISP1> enable
ISP1# show ip route | begin Gateway
```
- 목적: `ISP1`의 라우팅 표를 머리 줄의 경로 코드 설명 없이 본다. `| begin Gateway`는 `Gateway`가 처음 나오는 줄부터 출력한다.

```
Gateway of last resort is not set

     192.0.2.0/28 is subnetted, 1 subnets
S       192.0.2.0/28 [1/0] via 203.0.113.2
     203.0.113.0/24 is variably subnetted, 4 subnets, 3 masks
C       203.0.113.0/30 is directly connected, GigabitEthernet0/0
L       203.0.113.1/32 is directly connected, GigabitEthernet0/0
C       203.0.113.192/26 is directly connected, GigabitEthernet0/1
L       203.0.113.193/32 is directly connected, GigabitEthernet0/1
```

1장의 C1-66과 비교하면 `S 192.0.2.0/28 [1/0] via 203.0.113.2` 한 줄이 늘었다. 통신사가 누리마켓에 내준 공인 블록 `192.0.2.0/28`을 `HQ-R1`의 바깥 주소 `203.0.113.2`로 보내는 경로이다. `10.20.0.0` 대역의 경로는 여전히 없고 기본 경로도 없다.

**C5-04.** ISP1 콘솔, 특권 EXEC 모드
```ios
ISP1# show ip route 10.20.10.11
```
- 목적: PC-10 주소로 가는 경로가 있는지 주소 하나로 조회한다.

```
% Network not in table
```

맞는 경로가 하나도 없다. 이 표로는 응답을 버리는 수밖에 없다.

![도식 5-2](images/ch05/diagram-05-02.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-02.mmd -->

**도식 5-2.** 사설 주소를 출발지로 단 패킷의 갈 때와 올 때. 갈 때는 목적지 `203.0.113.200`의 경로만 있으면 되지만, 올 때는 `ISP1`이 `10.20.10.11`의 경로를 알아야 한다.

### 사설 주소와 공인 주소

RFC 1918은 조직 안에서만 쓰도록 IPv4 주소 대역 세 개를 남겨 두었다(표 5-2)[1]. 이 대역은 누구에게도 할당되지 않으므로 여러 조직이 같은 대역을 동시에 쓴다. 누리마켓의 `10.20.0.0/16`을 다른 회사도 쓰고 있을 수 있다. 그래서 인터넷의 라우터는 사설 대역의 경로를 서로 알리지 않고, ISP는 고객이 보낸 사설 대역 광고를 받아들이지 않는다. C5-04의 `% Network not in table`이 그 결과이다.

**표 5-2.** RFC 1918 사설 주소 대역.

| 대역 | 접두사 | 주소 범위 | 이 과정에서 |
|---|---|---|---|
| `10.0.0.0/8` | /8 | 10.0.0.0 ~ 10.255.255.255 | 누리마켓 사내 대역 `10.s.v.0/24`, 링크 `10.255.0.0/16` |
| `172.16.0.0/12` | /12 | 172.16.0.0 ~ 172.31.255.255 | NC 9장 협력사 VRF |
| `192.168.0.0/16` | /16 | 192.168.0.0 ~ 192.168.255.255 | 쓰지 않음 |

`172.16.0.0/12`는 둘째 옥텟 16~31까지이다. `172.32.0.1`은 사설 주소가 아니다.

공인 주소(public address)는 지역 인터넷 레지스트리와 ISP가 한 조직에만 할당하는 주소로, 인터넷 전체에서 경로가 하나로 정해진다. 이 책은 실제 회사의 주소를 쓰지 않으려고 RFC 5737이 문서용으로 남겨 둔 `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`를 공인 주소 자리에 쓴다[3]. 이 대역도 실제 인터넷에서는 라우팅되지 않는다. 시뮬레이터 안에서는 ISP 장비가 이 대역의 경로를 가지므로 공인 주소처럼 동작한다.

사설 주소의 PC가 인터넷과 통신하려면 패킷이 회사를 떠나는 자리에서 출발지를 공인 주소로 바꾸고, 응답이 들어올 때 목적지를 원래 사설 주소로 되돌려야 한다. 이 일을 하는 것이 NAT이다.

이 확인이 끝나면 nb-05b는 5.6에서 다시 연다.

## 5.2 NAT가 주소를 바꾸는 자리

NAT(Network Address Translation, 네트워크 주소 변환)는 라우터가 패킷의 IP 머리글에 있는 주소를 다른 주소로 바꿔 쓰는 기능이다. 사설망과 인터넷의 경계에서 출발지 주소를 바꾸는 방식을 RFC 3022는 기존 NAT(Traditional NAT)라고 부른다[2]. 바꾼 짝은 라우터의 NAT 변환 표(translation table)에 남기고, 돌아오는 패킷은 이 표를 거꾸로 찾아 원래 주소로 되돌린다.

Cisco IOS의 NAT는 인터페이스에 붙인 두 표시로 방향을 정한다. `ip nat inside`는 사설망 쪽, `ip nat outside`는 인터넷 쪽 인터페이스이다. inside 인터페이스로 들어와 outside 인터페이스로 나가는 패킷은 출발지 주소를 바꾼다. outside로 들어와 inside로 나가는 패킷은 목적지 주소를 바꾼다. 두 표시 가운데 하나라도 빠지면 변환하지 않는다.

변환 표의 주소에는 네 가지 이름이 있다(표 5-3, 도식 5-3)[4]. 「내부·외부」는 장비가 inside 쪽에 있는지 outside 쪽에 있는지, 「로컬·글로벌」은 그 주소가 inside 쪽에서 보이는 값인지 outside 쪽에서 보이는 값인지를 가리킨다.

**표 5-3.** NAT 주소의 네 가지 이름과 `show ip nat translations`의 칸.

| 이름 | 칸 | 뜻 | 실습 5-1의 예 |
|---|---|---|---|
| 내부 로컬(inside local) | `Inside local` | 안쪽 장비에 실제로 설정된 주소. 보통 사설 주소 | WEB-IN `10.20.10.80` |
| 내부 글로벌(inside global) | `Inside global` | 바깥에서 보이는 안쪽 장비의 주소. 공인 주소 | `192.0.2.20` |
| 외부 로컬(outside local) | `Outside local` | 안쪽에서 보이는 바깥 장비의 주소 | REMOTE `198.51.100.10` |
| 외부 글로벌(outside global) | `Outside global` | 바깥 장비에 실제로 설정된 주소 | REMOTE `198.51.100.10` |

이 과정의 NAT는 안쪽 장비의 주소만 바꾼다. 바깥 장비의 주소는 바꾸지 않으므로 외부 로컬과 외부 글로벌은 늘 같은 값이고, 읽을 칸은 앞의 두 칸이다.

![도식 5-3](images/ch05/diagram-05-03.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-03.mmd -->

**도식 5-3.** 실습 5-1의 BORDER에서 본 네 가지 주소 이름과 변환 순서.

변환이 일어나는 순서도 방향마다 다르다[5]. inside → outside 패킷은 라우팅 표로 출구를 먼저 정하고, 출구가 outside 인터페이스이면 출발지를 바꾼다. outside → inside 패킷은 목적지를 먼저 내부 로컬로 되돌린 뒤 그 주소로 라우팅한다. 들어오는 패킷의 목적지는 공인 주소인데 라우터의 표에는 사설 대역 경로만 있으므로, 변환을 먼저 해야 출구를 찾을 수 있다.

### 실습 5-1. 정적 NAT와 PAT (약 35분)

- 목표: 경계 라우터 BORDER에 inside·outside를 지정한다. 사내 웹 서버는 정적 NAT로 공개하고 나머지 PC는 바깥 인터페이스 주소 하나로 PAT 한다. 5.2~5.5에 걸쳐 이어서 한다.
- 랩: `NB 5-1 — 정적 NAT와 PAT(overload)`. 누리마켓 본사 LAN 하나(`10.20.10.0/24`)가 BORDER 뒤에 있고, BORDER는 ISP와 `203.0.113.0/30`으로 이어져 있다. 서버 공개용 공인 블록 `192.0.2.16/29`는 ISP가 BORDER 쪽으로 라우팅해 준다(도식 5-4). 인터페이스와 PC 주소는 모두 설정되어 있다. ISP와 REMOTE는 수정하지 않는다.
- 예제: `examples/ch05/`

![도식 5-4](images/ch05/diagram-05-04.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-04.mmd -->

**도식 5-4.** nb-05a 구성. PC와 서버의 게이트웨이는 BORDER Gi0/0의 `10.20.10.1`이다.

1. NetSim 상단의 「실습」에서 `NB 5-1 — 정적 NAT와 PAT(overload)`를 연다. BORDER의 기본 경로부터 넣는다.

**C5-05.** BORDER 콘솔
```ios
BORDER> enable
BORDER# show ip route | include Gateway
```
- 목적: 기본 경로가 있는지 사전 확인한다.

```
Gateway of last resort is not set
```

기본 경로가 없다. 이 상태에서 PC가 REMOTE로 ping 하면 BORDER가 `Destination host unreachable`로 답한다.

**C5-06.** BORDER 콘솔, 특권 EXEC 모드
```ios
BORDER# configure terminal
BORDER(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
BORDER(config)# end
BORDER# show ip route static
```
- 목적: ISP(`203.0.113.1`) 쪽 기본 경로를 넣고 표에 올랐는지 본다(1장 1.4).

```
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

2. NAT 없이 PC1에서 REMOTE로 ping 한다.

**C5-07.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: 기본 경로만 있을 때의 결과를 본다.

```
Pinging 198.51.100.10 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 198.51.100.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

5.1의 누리마켓과 같은 증상이다. 요청은 REMOTE까지 가고 응답이 ISP에서 버려진다.

**C5-08.** ISP 콘솔
```ios
ISP> enable
ISP# show ip route static
ISP# show ip route 10.20.10.11
```
- 목적: ISP가 BORDER 쪽으로 라우팅해 주는 대역을 확인한다.

```
     192.0.2.0/29 is subnetted, 1 subnets
S       192.0.2.16/29 [1/0] via 203.0.113.2
ISP#show ip route 10.20.10.11
% Network not in table
```

ISP는 `192.0.2.16/29`(`192.0.2.16`~`192.0.2.23`)를 BORDER(`203.0.113.2`)로 보낸다. 사설 대역의 경로는 없다. 공인 블록이 BORDER 쪽으로 라우팅되어야 바깥에서 그 블록의 주소로 보낸 패킷이 BORDER에 도착한다. NAT 설정은 BORDER에만 넣는다. ISP의 이 경로는 통신사가 회사에 블록을 내줄 때 넣는다.

3. BORDER의 Gi0/0을 inside, Gi0/1을 outside로 지정한다.

**C5-09.** BORDER 콘솔
```ios
BORDER> enable
BORDER# configure terminal
BORDER(config)# interface GigabitEthernet0/0
BORDER(config-if)# ip nat inside
BORDER(config-if)# exit
BORDER(config)# interface GigabitEthernet0/1
BORDER(config-if)# ip nat outside
BORDER(config-if)# end
BORDER# show ip nat statistics
```
- 목적: NAT의 방향을 정하고 어느 인터페이스가 inside·outside인지 확인한다.

```
Total translations: 0 (0 static, 0 dynamic, 0 extended)
Outside Interfaces: GigabitEthernet0/1
Inside Interfaces: GigabitEthernet0/0
Hits: 0  Misses: 0
```

`show ip nat statistics`는 NAT 전체의 요약이다. `Outside Interfaces`와 `Inside Interfaces` 줄이 C5-09에서 지정한 인터페이스와 같은지 먼저 본다. 반대로 넣으면 변환이 일어나지 않는다. `Total translations`는 변환 표의 항목 수, `Hits`는 변환 표를 써서 주소를 바꾼 횟수, `Misses`는 바꿔야 하는데 바꿀 주소를 얻지 못한 횟수이다(5.6). 아직 변환 규칙이 없으므로 모두 0이다.

4. WEB-IN을 공인 주소 `192.0.2.20`으로 정적 NAT 한다.

**C5-10.** BORDER 콘솔, 특권 EXEC 모드
```ios
BORDER# configure terminal
BORDER(config)# ip nat inside source static 10.20.10.80 192.0.2.20
BORDER(config)# end
BORDER# show ip nat translations
```
- 목적: 내부 로컬 `10.20.10.80`과 내부 글로벌 `192.0.2.20`을 고정으로 짝짓고 변환 표를 본다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.20            10.20.10.80           ---                   ---
```

`ip nat inside source static <내부 로컬> <내부 글로벌>`은 inside 쪽 장비의 출발지 주소를 바꾸는(`inside source`) 정적 규칙이다. 아직 WEB-IN이 아무 패킷도 보내지 않았지만 표에 한 줄이 있다. `Pro`(프로토콜) 칸과 외부 주소 칸이 `---`인 이 줄이 정적 항목이다. 주소만 짝지은 항목이라 프로토콜·포트·상대 주소가 정해져 있지 않다.

5. 상단의 「시뮬레이션」을 누른다. WEB-IN에서 REMOTE로 요청 하나를 보낸다.

**C5-11.** WEB-IN 「명령 프롬프트」 탭
```cmd
C:\> ping -n 1 198.51.100.10
```
- 목적: 정적 NAT를 거치는 왕복 하나를 시뮬레이션 모드에 기록한다.

```
Pinging 198.51.100.10 with 32 bytes of data:

Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
```

응답이 왔다. 이벤트 창에 `이벤트 16개`가 기록된다. 2~7번은 WEB-IN이 게이트웨이 `10.20.10.1`의 MAC을 찾는 ARP이다. ICMP 이벤트만 모으면 표 5-4가 된다.

**표 5-4.** WEB-IN → REMOTE ping의 ICMP 이벤트. 이벤트 9와 14에서 주소가 바뀐다.

| 순번 | 이전 장비 | 현재 장비 | 종류 | 패킷 |
|---|---|---|---|---|
| 1 | - | WEB-IN | ICMP 생성 | 에코 요청 10.20.10.80 → 198.51.100.10 |
| 8 | WEB-IN | SW-IN | ICMP 전달 | 에코 요청 10.20.10.80 → 198.51.100.10 |
| 9 | SW-IN | BORDER | ICMP 전달 | 에코 요청 10.20.10.80 → 198.51.100.10 |
| 10 | BORDER | ISP | ICMP 전달 | 에코 요청 192.0.2.20 → 198.51.100.10 |
| 11 | ISP | REMOTE | ICMP 수신 | 에코 요청 192.0.2.20 → 198.51.100.10 |
| 12 | - | REMOTE | ICMP 생성 | 에코 응답 198.51.100.10 → 192.0.2.20 |
| 13 | REMOTE | ISP | ICMP 전달 | 에코 응답 198.51.100.10 → 192.0.2.20 |
| 14 | ISP | BORDER | ICMP 전달 | 에코 응답 198.51.100.10 → 192.0.2.20 |
| 15 | BORDER | SW-IN | ICMP 전달 | 에코 응답 198.51.100.10 → 10.20.10.80 |
| 16 | SW-IN | WEB-IN | ICMP 수신 | 에코 응답 198.51.100.10 → 10.20.10.80 |

BORDER에 들어가기 전(이벤트 9)과 나온 뒤(이벤트 10)의 출발지가 다르다. REMOTE가 받은 요청의 출발지는 `192.0.2.20`이고, REMOTE는 그 주소로 응답했다. 목록에서 9번 줄을 누른다. 상세의 내용은 다음과 같다.

```
ICMP 9번 · 0.007초
SW-IN Gi0/1 → BORDER Gi0/0
ICMP 에코 요청 10.20.10.80 → 198.51.100.10
들어온 계층
L2 Ethernet II 출발 MAC 00de.9338.1601 · 목적지 MAC 00e6.b00f.9401 · 유형 IPv4
L3 IPv4 출발 10.20.10.80 · 목적지 198.51.100.10 · TTL 128 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 5
나간 계층
L2 Ethernet II 출발 MAC 00e6.b00f.9402 · 목적지 MAC 002a.e84e.bc01 · 유형 IPv4
L3 IPv4 출발 192.0.2.20 · 목적지 198.51.100.10 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 5
장비 안 결정
1. TTL 128 → 127
2. 라우팅 표에서 S* 0.0.0.0/0 → Gi0/1, 다음 홉 203.0.113.1
3. NAT: 10.20.10.80 → 192.0.2.20 (내부 로컬 → 내부 글로벌)
4. ARP 표: 203.0.113.1 → 002a.e84e.bc01
```

![화면 5-2](images/ch05/screen-05-02.png)

**화면 5-2.** 이벤트 9(BORDER)의 상세. 들어온 계층 L3의 출발은 `10.20.10.80`, 나간 계층 L3의 출발은 `192.0.2.20`이고, 장비 안 결정 3이 NAT 줄이다.
<!-- 촬영: nb-05a에 기본 경로·inside·outside·정적 NAT 적용, PC1 ping 198.51.100.10(보이지 않게), 시뮬레이션 켬, WEB-IN ping -n 1 198.51.100.10, 장비 창 닫고 9번 줄 상세. shots/ch05.json 05-02 -->

들어온 계층과 나간 계층의 L3 줄을 비교한다. 목적지·프로토콜은 같고 출발지만 `10.20.10.80`에서 `192.0.2.20`으로 바뀌었다. TTL이 1 줄고 L2의 MAC이 바뀐 것은 NAT와 상관없이 라우터를 지날 때마다 일어나는 일이다. 장비 안 결정의 순서는 TTL → 라우팅 표(결정 2) → NAT(결정 3)이다. 출구가 outside인 Gi0/1로 정해진 뒤에 출발지를 바꿨다. 목록에서 14번 줄을 누른다.

```
ICMP 14번 · 0.012초
ISP Gi0/0 → BORDER Gi0/1
ICMP 에코 응답 198.51.100.10 → 192.0.2.20
들어온 계층
L2 Ethernet II 출발 MAC 002a.e84e.bc01 · 목적지 MAC 00e6.b00f.9402 · 유형 IPv4
L3 IPv4 출발 198.51.100.10 · 목적지 192.0.2.20 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 응답 · 식별자 5
나간 계층
L2 Ethernet II 출발 MAC 00e6.b00f.9401 · 목적지 MAC 00de.9338.1601 · 유형 IPv4
L3 IPv4 출발 198.51.100.10 · 목적지 10.20.10.80 · TTL 126 · 프로토콜 ICMP
L4 ICMP 에코 응답 · 식별자 5
장비 안 결정
1. NAT: 목적지 192.0.2.20 → 10.20.10.80 (내부 글로벌 → 내부 로컬)
2. TTL 127 → 126
3. 라우팅 표에서 10.20.10.0/24 직접 연결 → Gi0/0
4. ARP 표: 10.20.10.80 → 00de.9338.1601
```

응답은 목적지가 바뀌었다. 이번에는 NAT가 결정 1이고 라우팅 표가 결정 3이다. 목적지를 `10.20.10.80`으로 되돌린 뒤에야 직접 연결 경로 `10.20.10.0/24`가 맞는다. `식별자`는 에코 요청마다 붙는 번호로, 그때까지 보낸 ping 수에 따라 값이 다르다. 「시뮬레이션」을 다시 눌러 끈다.

6. 변환 표를 다시 본다.

**C5-12.** BORDER 콘솔
```ios
BORDER> enable
BORDER# show ip nat translations
```
- 목적: 트래픽이 지나간 뒤 변환 표에 생긴 항목을 읽는다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.20            10.20.10.80           ---                   ---
icmp 192.0.2.20:5          10.20.10.80:5         198.51.100.10:5       198.51.100.10:5
```

`icmp`로 시작하는 줄이 늘었다. C5-11의 왕복 하나를 기록한 흐름 항목이다. 네 칸이 모두 `주소:번호` 형태이고, ICMP의 번호는 포트 대신 C5-11의 식별자 5이다. 칸을 표 5-3에 맞춰 읽으면 내부 로컬 `10.20.10.80`이 바깥에서 `192.0.2.20`으로 보였고, 상대는 `198.51.100.10`이다. 외부 로컬과 외부 글로벌은 같은 값이다.

#### 결과가 다를 때

- C5-11이 시간 초과이고 9번 이벤트에 NAT 줄이 없다: C5-09의 `show ip nat statistics`에서 `Inside Interfaces`가 Gi0/0인지 본다. inside와 outside를 바꿔 넣으면 WEB-IN → REMOTE도, REMOTE → `192.0.2.20`도 시간 초과가 된다. 잘못 넣은 인터페이스에서 `ip nat inside`·`ip nat outside`를 다시 넣으면 앞의 표시가 바뀐다.
- 이벤트가 생기지 않는다: 상단 「시뮬레이션」 단추가 눌린 색인지 본다.
- 이벤트 수가 16개와 다르다: C5-07 전에 다른 ping을 보냈으면 ARP 이벤트 수가 달라진다. ICMP 이벤트의 순서와 주소는 같다.

#### 원상복구

5.3으로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 C5-06·C5-09·C5-10을 넣는다.

## 5.3 정적 NAT로 서버 공개하기

정적 NAT(static NAT)는 내부 로컬 주소 하나와 내부 글로벌 주소 하나를 설정으로 고정해 짝짓는 방식이다. 짝이 설정에 있으므로 C5-10에서 본 것처럼 트래픽이 없어도 변환 표에 항목이 있다. 그래서 안쪽 장비가 먼저 패킷을 보낸 적이 없어도 바깥에서 내부 글로벌 주소로 먼저 연결을 시작할 수 있다. 바깥에 공개할 서버에 정적 NAT를 쓰는 이유이다. 정적 NAT에는 공인 주소가 서버 수만큼 필요하다.

### 실습 5-1 (이어서). 바깥에서 공개 서버로

1. REMOTE에서 WEB-IN의 공인 주소와 사설 주소로 각각 ping 한다.

**C5-13.** REMOTE 「명령 프롬프트」 탭
```cmd
C:\> ping 192.0.2.20
C:\> ping 10.20.10.80
```
- 목적: 바깥에서 공개 서버에 공인 주소로는 닿고 사설 주소로는 닿지 않는지 본다.

```
Pinging 192.0.2.20 with 32 bytes of data:

Reply from 192.0.2.20: bytes=32 time<1ms TTL=126
Reply from 192.0.2.20: bytes=32 time<1ms TTL=126
Reply from 192.0.2.20: bytes=32 time<1ms TTL=126
Reply from 192.0.2.20: bytes=32 time<1ms TTL=126

Ping statistics for 192.0.2.20:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
C:\>ping 10.20.10.80

Pinging 10.20.10.80 with 32 bytes of data:

Reply from 198.51.100.1: Destination host unreachable.
Reply from 198.51.100.1: Destination host unreachable.
Reply from 198.51.100.1: Destination host unreachable.
Reply from 198.51.100.1: Destination host unreachable.

Ping statistics for 10.20.10.80:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`192.0.2.20`은 네 개 모두 응답했다. `TTL=126`은 WEB-IN이 128로 보낸 응답이 BORDER와 ISP 두 라우터를 지났다는 표시이다. REMOTE는 WEB-IN의 사설 주소를 모르고, `192.0.2.20`이 WEB-IN이라는 것만 안다. `10.20.10.80`으로 보낸 요청은 ISP(`198.51.100.1`)가 경로 없음으로 돌려보냈다(C5-08). 사설 주소는 바깥에서 쓸 수 없는 주소이다.

2. 변환 표에 흐름 항목이 쌓인 것을 본 뒤 동적 항목을 모두 지운다.

**C5-14.** BORDER 콘솔
```ios
BORDER> enable
BORDER# show ip nat translations
BORDER# clear ip nat translation *
BORDER# show ip nat translations
```
- 목적: 동적으로 생긴 흐름 항목을 지워도 정적 항목은 남는지 확인한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.20            10.20.10.80           ---                   ---
icmp 192.0.2.20:5          10.20.10.80:5         198.51.100.10:5       198.51.100.10:5
icmp 192.0.2.20:6          10.20.10.80:6         198.51.100.10:6       198.51.100.10:6
icmp 192.0.2.20:7          10.20.10.80:7         198.51.100.10:7       198.51.100.10:7
icmp 192.0.2.20:8          10.20.10.80:8         198.51.100.10:8       198.51.100.10:8
icmp 192.0.2.20:9          10.20.10.80:9         198.51.100.10:9       198.51.100.10:9
BORDER#clear ip nat translation *
BORDER#show ip nat translations
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.20            10.20.10.80           ---                   ---
```

REMOTE가 먼저 보낸 ping 네 개(식별자 6~9)도 흐름 항목으로 남았다. 바깥에서 시작한 연결도 정적 항목을 거쳐 같은 모양의 항목을 만든다. `clear ip nat translation *`는 변환 표의 동적 항목을 모두 지운다. `*`는 전부라는 뜻이다. 정적 항목은 설정에서 나오므로 지워지지 않는다.

3. PC1에서 다시 REMOTE로 ping 한다.

**C5-15.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: 정적 NAT가 다른 PC에도 적용되는지 본다.

```
Pinging 198.51.100.10 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 198.51.100.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

C5-07과 같은 실패이다. 정적 규칙은 출발지가 `10.20.10.80`인 패킷만 바꾸므로, PC1(`10.20.10.11`)의 패킷은 사설 주소를 단 채 나가고 응답이 ISP에서 버려진다. PC마다 공인 주소를 하나씩 정적으로 주려면 공인 블록 `192.0.2.16/29`의 주소 여섯 개로는 모자란다. 나머지 PC는 5.4~5.5에서 바깥 인터페이스 주소 하나를 함께 쓰게 한다.

#### 결과가 다를 때

- REMOTE → `192.0.2.20`이 시간 초과이다: C5-10의 줄에서 두 주소의 순서를 본다. `ip nat inside source static` 뒤에는 내부 로컬, 내부 글로벌 순서로 쓴다. 순서를 바꾸면 변환 표에 `Inside global 10.20.10.80`이 나온다.
- C5-14 뒤 정적 항목까지 없다: C5-10의 줄이 설정에 없다. `show running-config | include ip nat`으로 확인한다.

#### 원상복구

5.4로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 C5-06·C5-09·C5-10을 넣는다.

## 5.4 변환할 주소를 고르는 표준 ACL

PC 여러 대를 한 번에 변환하려면 "사내 LAN `10.20.10.0/24`에서 나가는 패킷"처럼 주소의 범위를 장비에 알려야 한다. IOS는 이 범위를 ACL(Access Control List, 접근 제어 목록)로 적는다. ACL은 주소 조건을 한 줄씩 적은 목록이고, 6장에서는 인터페이스에 걸어 패킷을 통과시키거나 버리는 데 쓴다. 이 장에서는 NAT가 변환할 출발지를 고르는 목록으로만 쓴다.

번호 1~99의 ACL은 출발지 주소 하나만 보는 표준 ACL(standard ACL)이다. 한 줄의 형식은 `access-list <번호> permit <주소> <와일드카드 마스크>`이다.

와일드카드 마스크는 3장 3.2의 OSPF `network` 명령과 같은 규칙이다(3장 표 3-2). 비트가 0인 자리는 주소와 같아야 하고 1인 자리는 무엇이든 된다. `access-list 1 permit 10.20.10.0 0.0.0.255`는 앞 세 옥텟이 `10.20.10`인 출발지, 곧 `10.20.10.0/24`를 고른다. NAT 규칙은 이 목록에 `permit`으로 맞는 출발지만 변환하고, 맞지 않는 패킷은 변환하지 않고 내보낸다. ACL의 줄 순서와 목록 끝의 규칙, `deny` 줄은 6장에서 다룬다.

### 실습 5-1 (이어서). 변환할 대역 고르기

**C5-16.** BORDER 콘솔
```ios
BORDER> enable
BORDER# configure terminal
BORDER(config)# access-list 1 permit 10.20.10.0 0.0.0.255
BORDER(config)# end
BORDER# show access-lists
```
- 목적: 사내 LAN을 고르는 표준 ACL 1을 만들고 저장된 모양을 본다.

```
Standard IP access list 1
    10 permit 10.20.10.0, wildcard bits 0.0.0.255
```

`Standard IP access list 1`이 표준 ACL 1이다. 줄 앞의 `10`은 IOS가 붙인 순서 번호이고(6장), `wildcard bits 0.0.0.255`가 와일드카드 마스크이다. ACL을 만든 것만으로는 아무것도 바뀌지 않는다. 다음 단계에서 NAT 규칙이 이 목록을 가리킬 때 쓰인다.

#### 결과가 다를 때

- `permit 10.20.10.0, wildcard bits 0.0.0.255` 대신 다른 주소가 보인다: 와일드카드 자리에 서브넷 마스크 `255.255.255.0`을 넣으면 넷째 옥텟만 보는 목록이 된다(3장 C3-11과 같은 실수). `no access-list 1`로 목록을 지우고 다시 넣는다.

#### 원상복구

5.5로 이어서 한다.

## 5.5 PAT: 주소 하나를 포트로 나눠 쓰기

공인 주소 하나를 여러 PC가 동시에 쓰려면 같은 내부 글로벌 주소로 나간 패킷의 응답이 어느 PC의 것인지 구별할 값이 있어야 한다. TCP와 UDP는 출발지 포트 번호가 연결마다 다르다. PAT(Port Address Translation, 포트 주소 변환)는 출발지 주소와 함께 출발지 포트까지 변환 표에 적어, 「공인 주소:포트」 하나가 「사설 주소:포트」 하나에 대응하게 한다. 응답의 목적지 포트로 표를 찾으면 원래 PC가 나온다. 포트가 없는 ICMP는 에코 요청의 식별자(query ID)를 포트 자리에 쓴다. RFC 3022는 이 방식을 NAPT(Network Address Port Translation)라고 부르고[2], IOS에서는 NAT 규칙 끝에 `overload`를 붙여 켠다. 바깥 인터페이스 주소로 PAT 하는 규칙의 형식은 `ip nat inside source list <ACL> interface <바깥 인터페이스> overload`이다.

`list 1`은 C5-16의 ACL 1로 출발지를 고른다는 뜻이고, `interface GigabitEthernet0/1`은 내부 글로벌 주소로 그 인터페이스의 주소(`203.0.113.2`)를 쓴다는 뜻이다. ISP에서 받은 회선 주소 하나만 있어도 PAT를 걸 수 있다. 회선 주소가 바뀌어도 설정을 고칠 필요가 없다.

![도식 5-5](images/ch05/diagram-05-05.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-05.mmd -->

**도식 5-5.** PC1·PC2가 BORDER의 바깥 주소 하나를 함께 쓰는 PAT. 흐름마다 다른 번호(여기서는 ICMP 식별자)로 구별한다. 번호는 C5-20의 첫 항목이다.

### 실습 5-1 (이어서). 바깥 인터페이스 주소로 PAT

1. ACL 1의 출발지를 Gi0/1 주소로 PAT 한다.

**C5-17.** BORDER 콘솔, 특권 EXEC 모드
```ios
BORDER# configure terminal
BORDER(config)# ip nat inside source list 1 interface GigabitEthernet0/1 overload
BORDER(config)# end
BORDER# show running-config | include ip nat
```
- 목적: PAT 규칙을 넣고 NAT 설정 줄을 모아 본다.

```
 ip nat inside
 ip nat outside
ip nat inside source static 10.20.10.80 192.0.2.20
ip nat inside source list 1 interface GigabitEthernet0/1 overload
```

앞에 공백이 있는 두 줄은 인터페이스 아래의 inside·outside 표시이고, 나머지 두 줄은 전역 설정의 변환 규칙이다. 정적 규칙과 PAT 규칙이 함께 있다. WEB-IN의 패킷은 정적 규칙에 먼저 맞아 `192.0.2.20`으로 나가고, 나머지 `10.20.10.0/24` PC는 PAT로 `203.0.113.2`를 쓴다.

2. PC1과 PC2에서 REMOTE로 ping 한다.

**C5-18.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: PAT로 PC1이 인터넷에 나가는지 본다.

```
Pinging 198.51.100.10 with 32 bytes of data:

Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126

Ping statistics for 198.51.100.10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C5-19.** PC2 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: 두 번째 PC도 같은 공인 주소로 나가는지 본다.

```
Pinging 198.51.100.10 with 32 bytes of data:

Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126
Reply from 198.51.100.10: bytes=32 time<1ms TTL=126

Ping statistics for 198.51.100.10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

둘 다 응답이 왔다.

3. 변환 표와 통계를 본다.

**C5-20.** BORDER 콘솔
```ios
BORDER> enable
BORDER# show ip nat translations
BORDER# show ip nat statistics
```
- 목적: PC 두 대가 같은 내부 글로벌 주소를 쓰면서 번호로 구별되는지 확인한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.20            10.20.10.80           ---                   ---
icmp 203.0.113.2:18        10.20.10.11:18        198.51.100.10:18      198.51.100.10:18
icmp 203.0.113.2:19        10.20.10.11:19        198.51.100.10:19      198.51.100.10:19
icmp 203.0.113.2:20        10.20.10.11:20        198.51.100.10:20      198.51.100.10:20
icmp 203.0.113.2:21        10.20.10.11:21        198.51.100.10:21      198.51.100.10:21
icmp 203.0.113.2:22        10.20.10.12:22        198.51.100.10:22      198.51.100.10:22
icmp 203.0.113.2:23        10.20.10.12:23        198.51.100.10:23      198.51.100.10:23
icmp 203.0.113.2:24        10.20.10.12:24        198.51.100.10:24      198.51.100.10:24
icmp 203.0.113.2:25        10.20.10.12:25        198.51.100.10:25      198.51.100.10:25
BORDER#show ip nat statistics
Total translations: 9 (1 static, 8 dynamic, 8 extended)
Outside Interfaces: GigabitEthernet0/1
Inside Interfaces: GigabitEthernet0/0
Hits: 13  Misses: 0
```

`Inside global` 칸이 모두 `203.0.113.2`이다. `Inside local` 칸의 PC1(`10.20.10.11`)과 PC2(`10.20.10.12`)는 뒤의 번호로 구별된다. REMOTE가 `203.0.113.2:22`로 응답하면 BORDER는 이 표에서 `10.20.10.12:22`를 찾아 PC2에게 보낸다. 안쪽 번호와 바깥 번호가 같은 것은 IOS가 안쪽 포트를 가능하면 바꾸지 않고 쓰기 때문이다. 이미 다른 흐름이 쓰고 있는 번호이면 다른 번호를 골라 그 칸에 적는다.

NetSim은 에코 요청마다 새 식별자를 붙이므로 ping 한 번에 항목이 네 줄 생긴다(5.8). 번호 자체는 그때까지 보낸 ping 수에 따라 달라진다. 통계의 `8 extended`는 포트(번호)까지 적은 항목 수이다. 정적 항목 1개는 `static`으로 따로 센다.

![화면 5-3](images/ch05/screen-05-03.png)

**화면 5-3.** 실습 5-1을 마친 BORDER의 변환 표. 정적 항목 한 줄 아래에 `203.0.113.2:번호` 항목 여덟 줄이 있다.
<!-- 촬영: nb-05a에서 C5-06~C5-19의 명령을 보이지 않게 넣은 뒤 BORDER 콘솔 enable, show ip nat translations. shots/ch05.json 05-03 -->

4. 상단의 「채점」을 누른다. 11개 항목 18점이 모두 맞아야 한다.

![화면 5-4](images/ch05/screen-05-04.png)

**화면 5-4.** nb-05a 채점 결과 18/18점.
<!-- 촬영: nb-05a 정답 적용 뒤 「채점」 대화 상자. shots/ch05.json 05-04 -->

#### 결과가 다를 때

- PC1 → REMOTE가 여전히 시간 초과이다: `show ip nat statistics`의 `Hits`가 늘었는지 본다. 늘지 않았으면 C5-17 규칙의 `list` 번호와 C5-16의 ACL 번호가 같은지, `show access-lists`의 주소·와일드카드가 PC1 주소를 고르는지 차례로 본다.
- 변환 표에 PC 항목이 `192.0.2.20`으로 나온다: 정적 규칙에 PC 주소를 넣었다. C5-10의 내부 로컬이 `10.20.10.80`인지 확인한다.
- 채점의 `ACL 1 + overload(Gi0/1)`이 틀린다: 규칙 끝의 `overload`가 빠졌다. `no ip nat inside source list 1 interface GigabitEthernet0/1`로 지우고 `overload`를 붙여 다시 넣는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch05/C5-06-BORDER.txt`를 BORDER 콘솔에 붙여 넣는다.

## 5.6 동적 NAT 풀과 풀이 바닥날 때

공인 주소를 여러 개 받았으면 그 주소들을 풀(pool)로 묶어 두고 PC가 나갈 때마다 하나씩 빌려 줄 수 있다. 이 방식이 동적 NAT(dynamic NAT)이다. 정적 NAT와 같이 주소 하나에 주소 하나를 짝짓지만 짝이 설정에 고정되어 있지 않고, ACL에 맞는 출발지가 처음 나갈 때 풀에서 비어 있는 주소를 골라 짝을 만든다. `overload`가 없으면 포트는 바꾸지 않으므로 공인 주소 하나를 한 번에 PC 한 대만 쓴다.

동적 NAT는 두 줄로 설정한다. `ip nat pool <풀 이름> <첫 주소> <끝 주소> netmask <서브넷 마스크>`로 풀을 만들고, `ip nat inside source list <ACL> pool <풀 이름>`으로 ACL에 맞는 출발지를 그 풀의 주소로 바꾼다.

`netmask`는 풀 주소가 속한 공인 블록의 마스크이다. 누리마켓의 블록 `192.0.2.0/28`이면 `255.255.255.240`이다. 빌려 준 주소는 그 PC의 변환 항목이 남아 있는 동안 반납되지 않는다. 실제 장비는 항목을 일정 시간 쓰지 않으면 지우는데, 동적 NAT 항목의 기본 시간은 24시간이다(5.8). 풀의 주소보다 많은 PC가 동시에 나가려 하면 남는 PC는 주소를 받지 못하고, 라우터는 그 패킷을 버린다. 이것이 풀 소진이다.

### 실습 5-2. 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지 (약 40분)

- 목표: `HQ-R1`에서 공인 주소 두 개짜리 풀로 동적 NAT를 걸어 세 번째 PC가 실패하는 것을 확인하고, 바깥 인터페이스 주소의 PAT로 바꾼 뒤 사내 웹 서버 `WEB-HQ`의 TCP 80을 `192.0.2.10`으로 공개한다. 5.6~5.7에 걸쳐 이어서 한다.
- 랩: `NB 5-2 — 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지`. 시작 상태는 4장 실습 4-2의 정답이고, 경영지원 VLAN 30에 웹 서버 `WEB-HQ`(`10.20.30.5/24`, `HQ-A1` Fa0/5)가 더해졌다. `ISP1`에는 `192.0.2.0/28 → HQ-R1` 정적 경로가 있다(C5-03). `ISP1`·`INET`은 수정하지 않는다.
- 예제: `examples/ch05/`

![도식 5-6](images/ch05/diagram-05-06.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-06.mmd -->

**도식 5-6.** 누리마켓 NAT 구성(실습 5-2의 끝 상태). inside는 두 분배 스위치 쪽 링크 둘, outside는 `ISP1` 쪽 링크 하나이다.

1. NetSim 상단의 「실습」에서 `NB 5-2 — 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지`를 연다. 5.1에서 연 적이 있으면 다시 불러와 시작 상태로 돌린다. 사전 확인으로 PC-10에서 INET에 ping 한다.

**C5-21.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: NAT를 걸기 전의 결과를 확인한다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

C5-01과 같은 실패이다.

2. `HQ-R1`의 inside·outside를 지정한다. 분배 스위치 두 대로 가는 Gi0/0·Gi0/1이 inside, `ISP1` 쪽 Gi0/2가 outside이다.

**C5-22.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# interface GigabitEthernet0/0
HQ-R1(config-if)# ip nat inside
HQ-R1(config-if)# interface GigabitEthernet0/1
HQ-R1(config-if)# ip nat inside
HQ-R1(config-if)# interface GigabitEthernet0/2
HQ-R1(config-if)# ip nat outside
HQ-R1(config-if)# end
HQ-R1# show ip nat statistics
```
- 목적: inside 두 곳과 outside 한 곳을 지정한다. 인터페이스 설정 모드에서 `interface`를 치면 다음 인터페이스의 설정 모드로 옮겨 간다.

```
Total translations: 0 (0 static, 0 dynamic, 0 extended)
Outside Interfaces: GigabitEthernet0/2
Inside Interfaces: GigabitEthernet0/0, GigabitEthernet0/1
Hits: 0  Misses: 0
```

`Inside Interfaces`에 두 링크가 모두 있다. 부서 VLAN의 패킷은 OSPF의 같은 비용 경로(3장 3.7)에 따라 `HQ-D1`·`HQ-D2` 어느 쪽으로도 들어올 수 있으므로 두 링크를 모두 inside로 둔다. 하나만 두면 다른 쪽으로 들어온 패킷은 변환되지 않는다.

3. 사내 대역 전체를 고르는 ACL 1과 공인 주소 두 개짜리 풀을 만들고 동적 NAT를 건다. `overload`는 붙이지 않는다.

**C5-23.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# access-list 1 permit 10.20.0.0 0.0.255.255
HQ-R1(config)# ip nat pool HQ-POOL 192.0.2.1 192.0.2.2 netmask 255.255.255.240
HQ-R1(config)# ip nat inside source list 1 pool HQ-POOL
HQ-R1(config)# end
```
- 목적: 본사 대역 `10.20.0.0/16`의 출발지를 풀 `HQ-POOL`(`192.0.2.1`~`192.0.2.2`)의 주소로 하나씩 바꾼다. 와일드카드 `0.0.255.255`는 앞 두 옥텟만 본다.

4. PC-10, PC-20, PC-30 순서로 INET에 ping 한다.

**C5-24.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 첫 번째 PC가 풀 주소를 받아 나가는지 본다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Request timed out.
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss),
```

세 번째 요청부터 응답이 왔다. 앞의 시간 초과 둘은 응답이 처음 돌아오는 길의 장비들이 다음 홉의 MAC을 ARP로 찾는 동안 버린 패킷이다. `TTL=125`는 INET의 응답이 `ISP1`·`HQ-R1`·분배 스위치 세 대를 지났다는 표시이다. 한 번 더 치면 네 개 모두 응답한다.

**C5-25.** PC-20 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 두 번째 PC가 풀의 두 번째 주소를 받는지 본다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C5-26.** PC-30 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 세 번째 PC의 결과를 본다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

PC-30만 네 개 모두 시간 초과이다. PC-30에서는 C5-21과 구별되지 않는 증상이므로 원인은 `HQ-R1`에서 찾는다.

5. `HQ-R1`의 변환 표와 통계를 본다.

**C5-27.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip nat translations
HQ-R1# show ip nat statistics
```
- 목적: 풀 주소가 누구에게 나갔는지, 변환에 실패한 횟수가 있는지 본다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.1             10.20.10.11           ---                   ---
icmp 192.0.2.1:5           10.20.10.11:5         203.0.113.200:5       203.0.113.200:5
icmp 192.0.2.1:6           10.20.10.11:6         203.0.113.200:6       203.0.113.200:6
icmp 192.0.2.1:7           10.20.10.11:7         203.0.113.200:7       203.0.113.200:7
icmp 192.0.2.1:8           10.20.10.11:8         203.0.113.200:8       203.0.113.200:8
---  192.0.2.2             10.20.20.11           ---                   ---
icmp 192.0.2.2:9           10.20.20.11:9         203.0.113.200:9       203.0.113.200:9
icmp 192.0.2.2:10          10.20.20.11:10        203.0.113.200:10      203.0.113.200:10
icmp 192.0.2.2:11          10.20.20.11:11        203.0.113.200:11      203.0.113.200:11
icmp 192.0.2.2:12          10.20.20.11:12        203.0.113.200:12      203.0.113.200:12
HQ-R1#show ip nat statistics
Total translations: 10 (0 static, 10 dynamic, 8 extended)
Outside Interfaces: GigabitEthernet0/2
Inside Interfaces: GigabitEthernet0/0, GigabitEthernet0/1
Hits: 8  Misses: 4
```

`---`로 시작하는 줄이 두 개이다. 정적 항목과 모양은 같지만 이번에는 동적 NAT가 빌려 준 주소의 짝이다. `192.0.2.1`은 PC-10(`10.20.10.11`), `192.0.2.2`는 PC-20(`10.20.20.11`)에게 나갔다. 흐름 항목의 `Inside global`도 `192.0.2.1:5`처럼 번호가 안쪽과 같다. `overload`가 없으므로 번호를 바꾸지 않았다. 풀에 남은 주소가 없으므로 PC-30(`10.20.30.11`)의 줄은 없다.

통계의 `Misses: 4`가 PC-30의 에코 요청 네 개이다. ACL 1에 맞아 변환해야 했지만 풀에서 주소를 얻지 못해 버린 패킷 수이다. 풀 소진은 `Misses`가 늘어나는 것으로 확인한다.

![화면 5-5](images/ch05/screen-05-05.png)

**화면 5-5.** 풀 소진 상태의 `HQ-R1`. 풀 주소 두 개가 PC-10·PC-20에 나갔고 `Misses: 4`이다.
<!-- 촬영: nb-05b에서 C5-21~C5-26의 명령을 보이지 않게 넣은 뒤 HQ-R1 콘솔 enable, show ip nat translations, show ip nat statistics. shots/ch05.json 05-05 -->

6. PC-30에서 한 번 더 ping 한 뒤 통계를 본다.

**C5-28.** PC-30 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 시간이 지나도 PC-30이 주소를 얻지 못하는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
```

**C5-29.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip nat statistics
```
- 목적: `Misses`가 다시 늘었는지 본다.

```
Total translations: 10 (0 static, 10 dynamic, 8 extended)
Outside Interfaces: GigabitEthernet0/2
Inside Interfaces: GigabitEthernet0/0, GigabitEthernet0/1
Hits: 8  Misses: 8
```

`Misses`가 4에서 8이 되었다. PC-10·PC-20은 ping을 마쳤지만 변환 항목이 남아 있으므로 두 주소는 반납되지 않았다. NetSim의 변환 항목에는 시간 제한이 없어서 이 상태가 계속된다(5.8).

7. 변환 항목을 지우고 PC-30에서 다시 ping 한다.

**C5-30.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# clear ip nat translation *
HQ-R1# show ip nat translations
```
- 목적: 동적 항목을 지워 풀 주소를 반납시킨다.

```
Pro  Inside global         Inside local          Outside local         Outside global
```

머리 줄만 남았다.

**C5-31.** PC-30 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 반납된 주소를 PC-30이 받는지 본다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125

Ping statistics for 203.0.113.200:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 응답이 PC-30 쪽으로 처음 돌아오는 길의 ARP 때문에 버려졌고, 나머지는 응답했다.

**C5-32.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip nat translations
```
- 목적: PC-30이 받은 주소를 확인한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
---  192.0.2.1             10.20.30.11           ---                   ---
icmp 192.0.2.1:21          10.20.30.11:21        203.0.113.200:21      203.0.113.200:21
icmp 192.0.2.1:22          10.20.30.11:22        203.0.113.200:22      203.0.113.200:22
icmp 192.0.2.1:23          10.20.30.11:23        203.0.113.200:23      203.0.113.200:23
icmp 192.0.2.1:24          10.20.30.11:24        203.0.113.200:24      203.0.113.200:24
```

PC-30이 `192.0.2.1`을 받았다. 이제 PC-10과 PC-20이 다시 나가면 둘 가운데 하나가 실패한다. 공인 주소 두 개로는 동시에 두 대까지만 나간다. 부서 PC 전체를 내보내려면 주소 하나를 포트로 나눠 쓰는 PAT가 필요하다.

### 실습 5-2 (이어서). 풀 규칙을 PAT로 바꾸기

8. 변환 항목을 지우고, 풀을 쓰는 규칙을 지운 뒤 같은 ACL 1을 Gi0/2 주소의 PAT로 건다.

**C5-33.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# clear ip nat translation *
HQ-R1# configure terminal
HQ-R1(config)# no ip nat inside source list 1 pool HQ-POOL
HQ-R1(config)# ip nat inside source list 1 interface GigabitEthernet0/2 overload
HQ-R1(config)# end
HQ-R1# show running-config | include ip nat
```
- 목적: 동적 NAT 규칙을 PAT 규칙으로 바꾸고 설정 줄을 확인한다.

```
 ip nat inside
 ip nat inside
 ip nat outside
ip nat pool HQ-POOL 192.0.2.1 192.0.2.2 netmask 255.255.255.240
ip nat inside source list 1 interface GigabitEthernet0/2 overload
```

변환 규칙은 PAT 한 줄이다. 풀 정의 `ip nat pool HQ-POOL`은 남아 있지만 이 풀을 가리키는 규칙이 없으므로 쓰이지 않는다. 사용 중인 동적 규칙을 지우면 실제 장비는 남은 항목을 지울지 묻는다. `clear ip nat translation *`를 먼저 하는 이유이다(5.8).

9. PC-30과 PC-40에서 INET에 ping 한다.

**C5-34.** PC-30 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: PAT로 바꾼 뒤 PC-30이 나가는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
```

**C5-35.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 손님 VLAN PC도 같은 공인 주소로 나가는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
```

PC-10·PC-20에서 쳐도 같은 결과가 나온다. 채점할 때 채점기가 네 PC의 ping을 다시 보낸다.

**C5-36.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip nat translations
HQ-R1# show ip nat statistics
```
- 목적: PAT 항목과 통계를 확인한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.2:25        10.20.30.11:25        203.0.113.200:25      203.0.113.200:25
icmp 203.0.113.2:26        10.20.30.11:26        203.0.113.200:26      203.0.113.200:26
icmp 203.0.113.2:27        10.20.30.11:27        203.0.113.200:27      203.0.113.200:27
icmp 203.0.113.2:28        10.20.30.11:28        203.0.113.200:28      203.0.113.200:28
icmp 203.0.113.2:29        10.20.40.11:29        203.0.113.200:29      203.0.113.200:29
icmp 203.0.113.2:30        10.20.40.11:30        203.0.113.200:30      203.0.113.200:30
icmp 203.0.113.2:31        10.20.40.11:31        203.0.113.200:31      203.0.113.200:31
icmp 203.0.113.2:32        10.20.40.11:32        203.0.113.200:32      203.0.113.200:32
HQ-R1#show ip nat statistics
Total translations: 8 (0 static, 8 dynamic, 8 extended)
Outside Interfaces: GigabitEthernet0/2
Inside Interfaces: GigabitEthernet0/0, GigabitEthernet0/1
Hits: 20  Misses: 8
```

`---` 줄이 없어지고 모든 항목이 `203.0.113.2:번호`이다. PAT는 주소 짝을 따로 만들지 않고 흐름마다 항목을 만든다. 서로 다른 VLAN의 PC-30(`10.20.30.11`)과 PC-40(`10.20.40.11`)이 한 주소를 함께 썼다. `Misses`는 8에서 늘지 않았다. `Hits`와 `Misses`는 변환 항목을 지워도 0으로 돌아가지 않는 누적 값이다.

#### 결과가 다를 때

- C5-26에서 PC-30도 성공한다: 풀의 끝 주소가 `192.0.2.2`보다 크거나 규칙에 `overload`가 붙었다. `show running-config | include ip nat`으로 C5-23의 두 줄과 비교한다.
- 풀 소진 단계에서 PC-10이 실패하고 `Misses`가 늘었다: 5.1이나 앞 시도의 변환 항목이 남아 있다. `clear ip nat translation *` 뒤에 C5-24부터 다시 한다.
- C5-34가 실패한다: `show running-config | include ip nat`에서 PAT 규칙이 `GigabitEthernet0/2`를 가리키는지, inside가 Gi0/0·Gi0/1 두 곳인지 본다.

#### 원상복구

5.7로 이어서 한다.

## 5.7 포트 포워딩과 누리마켓 인터넷 연결

PAT는 안쪽에서 바깥으로 먼저 나간 흐름에만 항목을 만든다. 바깥에서 `203.0.113.2`로 먼저 들어온 패킷은 맞는 항목이 없어 안쪽의 누구에게 보낼지 정할 수 없다. 바깥에서 사내 웹 서버에 접속하게 하려면 「공인 주소의 TCP 80으로 들어오면 `WEB-HQ`의 TCP 80으로 보낸다」는 항목을 미리 정해 둔다. 주소와 포트를 함께 고정한 정적 NAT를 정적 PAT라고 하고, 쓰임에 따라 포트 포워딩(port forwarding)이라고도 부른다.

형식은 `ip nat inside source static tcp <내부 로컬> <포트> <내부 글로벌> <포트>`이다. `tcp` 자리에는 `udp`도 쓸 수 있다. 정적 NAT(5.3)는 주소의 모든 포트와 ICMP를 한 장비로 보내지만, 포트 포워딩은 지정한 프로토콜과 포트 하나만 보낸다. 공인 주소 하나의 포트들을 서버 여러 대에 나눠 줄 수도 있다(표 5-5).

**표 5-5.** 이 장의 변환 방식 비교.

| 방식 | IOS 규칙 | 짝 | 항목이 생기는 때 | 바깥에서 먼저 연결 | 공인 주소 수 |
|---|---|---|---|---|---|
| 정적 NAT | `ip nat inside source static <로컬> <글로벌>` | 주소 1:1 | 설정하는 즉시 | 됨(모든 포트·ICMP) | 장비 수만큼 |
| 동적 NAT | `... source list <ACL> pool <풀>` | 주소 1:1 | 첫 패킷이 나갈 때 | 안 됨 | 동시에 나갈 장비 수만큼 |
| PAT | `... source list <ACL> interface <인터페이스> overload` | 주소:포트 n:1 | 흐름마다 | 안 됨 | 1개 |
| 포트 포워딩(정적 PAT) | `... source static tcp <로컬> <포트> <글로벌> <포트>` | 주소:포트 1:1 | 설정하는 즉시 | 됨(그 포트만) | 공인 주소 하나를 다른 용도와 나눠 쓸 수 있음 |

`WEB-HQ`는 경영지원 VLAN 30에 고정 주소 `10.20.30.5`를 쓴다. 포트 포워딩 규칙은 이 주소를 가리키므로 서버 주소가 바뀌면 안 된다. `10.20.30.5`는 4장의 DHCP 제외 범위(`.1`~`.10`) 안에 있어 DHCP 풀이 PC에 나눠 줄 일이 없다. 서버처럼 주소가 고정되어야 하는 장비는 제외 범위 안의 주소를 손으로 넣는다.

### 실습 5-2 (이어서). WEB-HQ를 TCP 80으로 공개

10. INET에서 사전 확인한다. INET은 서버 장비이고 장비 창에 「명령 프롬프트」 탭이 있다.

**C5-37.** INET 「명령 프롬프트」 탭
```cmd
C:\> telnet 192.0.2.10 80
```
- 목적: 포트 포워딩 전에 `192.0.2.10`의 TCP 80에 연결되는지 본다. `telnet <주소> <포트>`는 그 포트로 TCP 연결을 열어 보는 시험에 쓴다.

```
Trying 192.0.2.10 ...
% Connection timed out; remote host not responding
```

연결되지 않는다. `ISP1`은 `192.0.2.10`을 `HQ-R1`로 보내지만, `HQ-R1`에는 이 주소를 안쪽으로 보낼 규칙이 없다.

11. 포트 포워딩 규칙을 넣는다.

**C5-38.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80
HQ-R1(config)# end
HQ-R1# show ip nat translations | include tcp
```
- 목적: `192.0.2.10`의 TCP 80을 `WEB-HQ`의 TCP 80으로 잇고 정적 항목을 확인한다.

```
tcp  192.0.2.10:80         10.20.30.5:80         ---                   ---
```

`Pro` 칸이 `tcp`이고 두 주소 칸에 포트 `:80`이 붙은 정적 항목이다. 5.3의 정적 NAT 항목은 `Pro`가 `---`이고 포트가 없었다.

12. INET에서 다시 접속하고, 같은 주소로 ping도 보낸다.

**C5-39.** INET 「명령 프롬프트」 탭
```cmd
C:\> telnet 192.0.2.10 80
C:\> ping 192.0.2.10
```
- 목적: TCP 80만 공개되었는지 본다.

```
Trying 192.0.2.10 ...Open

[Connection to 192.0.2.10 closed by foreign host]
C:\>ping 192.0.2.10

Pinging 192.0.2.10 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 192.0.2.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

`Open`은 `WEB-HQ`의 TCP 80과 연결이 열렸다는 뜻이다. NetSim의 `telnet`은 연결이 열리는지만 시험한 뒤 닫는다. 같은 주소로 보낸 ping은 모두 시간 초과이다. ICMP는 `tcp ... :80` 항목에 맞지 않으므로 `HQ-R1`은 목적지를 바꾸지 않는다.

![화면 5-6](images/ch05/screen-05-06.png)

**화면 5-6.** INET에서 본 포트 포워딩. `telnet 192.0.2.10 80`은 `Open`, `ping 192.0.2.10`은 시간 초과이다.
<!-- 촬영: nb-05b 정답 적용, INET 「명령 프롬프트」 탭에서 telnet 192.0.2.10 80, ping 192.0.2.10. shots/ch05.json 05-06 -->

**C5-40.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip nat translations
```
- 목적: 본사 PC의 PAT 항목과 웹 서버 공개 항목이 함께 있는 변환 표를 읽는다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.2:25        10.20.30.11:25        203.0.113.200:25      203.0.113.200:25
icmp 203.0.113.2:26        10.20.30.11:26        203.0.113.200:26      203.0.113.200:26
icmp 203.0.113.2:27        10.20.30.11:27        203.0.113.200:27      203.0.113.200:27
icmp 203.0.113.2:28        10.20.30.11:28        203.0.113.200:28      203.0.113.200:28
icmp 203.0.113.2:29        10.20.40.11:29        203.0.113.200:29      203.0.113.200:29
icmp 203.0.113.2:30        10.20.40.11:30        203.0.113.200:30      203.0.113.200:30
icmp 203.0.113.2:31        10.20.40.11:31        203.0.113.200:31      203.0.113.200:31
icmp 203.0.113.2:32        10.20.40.11:32        203.0.113.200:32      203.0.113.200:32
tcp  192.0.2.10:80         10.20.30.5:80         ---                   ---
tcp  192.0.2.10:80         10.20.30.5:80         203.0.113.200:1059    203.0.113.200:1059
```

마지막 줄이 C5-39의 TCP 연결이다. INET의 출발지 포트 1059에서 `192.0.2.10:80`으로 들어온 연결이 `10.20.30.5:80`으로 갔다. 위의 `icmp` 줄은 안쪽에서 시작한 흐름(PAT), 아래 두 `tcp` 줄은 바깥에서 시작할 수 있게 열어 둔 항목(포트 포워딩)과 그 항목을 거친 흐름이다. INET의 출발지 포트는 연결마다 다르다.

13. ping이 어디로 갔는지 시뮬레이션 모드로 본다. 상단의 「시뮬레이션」을 누른다.

**C5-41.** INET 「명령 프롬프트」 탭
```cmd
C:\> ping -n 1 192.0.2.10
```
- 목적: 포트 포워딩에 맞지 않는 ICMP가 `HQ-R1`에서 어떻게 처리되는지 기록한다.

```
Pinging 192.0.2.10 with 32 bytes of data:

Request timed out.
```

이벤트 창에 `이벤트 65개`가 기록된다. 3번 이후는 `ISP1`과 `HQ-R1` 사이를 오가는 같은 에코 요청이다.

![화면 5-7](images/ch05/screen-05-07.png)

**화면 5-7.** INET → `192.0.2.10` 에코 요청 하나의 이벤트. 3번 이후 이전 장비·현재 장비 칸에 `ISP1`과 `HQ-R1`이 번갈아 나온다.
<!-- 촬영: nb-05b 정답 적용, INET ping 192.0.2.10(보이지 않게), 시뮬레이션 켬, INET ping -n 1 192.0.2.10, 장비 창 닫고 재생 중 전체 화면. shots/ch05.json 05-07 -->

**표 5-6.** 이벤트 3·4의 장비 안 결정.

| 순번 | 구간 | TTL | 장비 안 결정 |
|---|---|---|---|
| 3 | `ISP1` Gi0/0 → `HQ-R1` Gi0/2 | 127 → 126 | 라우팅 표에서 `S* 0.0.0.0/0` → Gi0/2, 다음 홉 203.0.113.1 |
| 4 | `HQ-R1` Gi0/2 → `ISP1` Gi0/0 | 126 → 125 | 라우팅 표에서 `S 192.0.2.0/28` → Gi0/0, 다음 홉 203.0.113.2 |

`HQ-R1`의 결정에 NAT 줄이 없다. 목적지 `192.0.2.10`은 바뀌지 않았다. `HQ-R1`의 표에서 이 주소에 맞는 경로는 기본 경로뿐이라 패킷을 다시 `ISP1`로 보냈다. `ISP1`은 `192.0.2.0/28`을 `HQ-R1`로 보내므로 패킷은 두 장비 사이를 오가다가 사라진다. 바깥에서 볼 때 `192.0.2.10`은 TCP 80에만 응답하는 주소이다. 「시뮬레이션」을 다시 눌러 끈다.

> **실제 장비에서는** 두 라우터를 오가는 패킷은 TTL이 0이 될 때 버려지고, 버린 라우터가 INET에 ICMP 시간 초과를 보낸다. INET의 ping은 `Reply from 203.0.113.x: TTL expired in transit.` 같은 줄을 보인다. NetSim은 64번 오간 뒤 기록을 멈추고 시간 초과로 끝낸다(5.8). 공인 블록 가운데 쓰지 않는 주소로 오는 패킷이 이렇게 오가지 않게 하려면 경계 라우터에 그 블록을 Null0으로 보내는 정적 경로를 두는 방법이 쓰인다. 이 실습의 과제에는 들어 있지 않다.

14. 상단의 「채점」을 누른다. 14개 항목 22점이 모두 맞아야 한다.

![화면 5-8](images/ch05/screen-05-08.png)

**화면 5-8.** nb-05b 채점 결과 22/22점. 마지막 항목이 `192.0.2.10`의 ping 실패를 확인한다.
<!-- 촬영: nb-05b 정답 적용 뒤 「채점」 대화 상자. shots/ch05.json 05-08 -->

#### 결과가 다를 때

- C5-39의 `telnet`이 시간 초과이다: `show ip nat translations | include tcp`에 `192.0.2.10:80  10.20.30.5:80` 줄이 있는지 본다. 있으면 `WEB-HQ`의 주소가 `10.20.30.5`인지 `WEB-HQ` 「명령 프롬프트」의 `ipconfig`로 확인한다.
- 채점의 `192.0.2.10은 TCP 80만 공개`가 틀린다: `tcp`와 포트 없이 `ip nat inside source static 10.20.30.5 192.0.2.10`을 넣었다. 이 규칙은 주소 전체를 공개하므로 ping에도 응답한다. `no`로 지우고 C5-38의 줄을 넣는다.
- 채점의 `풀을 쓰는 규칙을 남기지 않음`이 틀린다: C5-33의 `no ip nat inside source list 1 pool HQ-POOL`이 빠졌다.

#### 원상복구

이 실습의 끝 상태를 6장으로 넘긴다. 6장 실습 6-3(nb-06c-guest-acl)은 이 랩의 정답 상태에서 시작한다. 따로 다시 할 때는 랩을 다시 불러오고 `examples/ch05/C5-22-HQ-R1.txt`를 `HQ-R1` 콘솔에 붙여 넣는다.

## 5.8 실제 장비와의 차이

- 변환 항목에 시간 제한이 없다. 동적 항목은 `clear ip nat translation *`로만 지워진다. 실제 장비는 쓰지 않는 항목을 지운다. 기본값은 동적 항목 24시간(`ip nat translation timeout`), UDP 5분, ICMP 1분 등 종류마다 다르다. NetSim은 `ip nat translation timeout`을 받아들이기만 한다. 실제 장비에서는 C5-29처럼 풀 주소가 영영 묶이지 않고 시간이 지나면 반납된다.
- ping 한 번에 PAT 항목이 네 줄 생긴다(C5-20). NetSim의 PC는 에코 요청마다 새 식별자를 쓴다. Windows의 ping은 에코 요청 네 개에 같은 식별자를 쓰고 순서 번호만 늘리므로 실제 장비의 변환 표에는 ping 한 번에 한 줄이 생긴다.
- 사용 중인 동적 규칙을 `no ip nat inside source list 1 pool HQ-POOL`로 지우면 NetSim은 묻지 않고 지우고, 남은 변환 항목은 표에 둔다. 실제 장비는 `%Dynamic mapping in use, do you want to delete all entries? [no]:`처럼 확인을 묻는다. 본문은 `clear ip nat translation *`를 먼저 하게 썼다(C5-33).
- `show ip nat statistics`는 네 줄만 나온다. 실제 장비는 머리 줄이 `Total active translations`이고, 동적 규칙과 풀마다 주소 수·할당 비율·실패 수를 따로 보이는 줄이 더 있다. `Hits`는 NetSim에서 inside → outside 변환만 센다.
- `show ip nat translations verbose`는 일반 출력과 같다. `debug ip nat`은 `debugging is on`만 나온다.
- 풀에 `overload`를 붙인 PAT는 풀의 첫 주소만 쓴다. 실제 장비는 포트가 모자라면 다음 주소로 넘어간다. 이 장은 풀 PAT를 쓰지 않았다.
- `ip nat inside source list … interface …`는 `overload`가 없어도 PAT로 동작한다. 본문은 `overload`를 항상 붙였다.
- 라우팅 루프에 빠진 패킷은 64번 전달된 뒤 기록이 멈추고 ping은 시간 초과로 끝난다(C5-41). 실제 장비에서는 TTL이 0이 된 자리에서 ICMP 시간 초과가 나온다.

## 5.9 정리

- 사설 주소(RFC 1918의 `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`)는 인터넷 라우터가 경로를 갖지 않는다(표 5-2). 누리마켓 PC의 에코 요청은 INET까지 갔고, 응답이 `ISP1`에서 `라우팅 표에 10.20.10.11 경로 없음`으로 버려졌다(표 5-1, 화면 5-1).
- NAT는 inside → outside 패킷의 출발지를, outside → inside 패킷의 목적지를 바꾼다. 나갈 때는 라우팅 뒤에, 들어올 때는 라우팅 앞에 변환한다(도식 5-3). 시뮬레이션 모드의 BORDER 이벤트에서 `NAT: 10.20.10.80 → 192.0.2.20 (내부 로컬 → 내부 글로벌)` 줄과 들어온·나간 계층의 출발지 차이로 확인했다(화면 5-2).
- `show ip nat translations`의 `Inside local`은 안쪽 장비의 실제 주소, `Inside global`은 바깥에서 보이는 주소이다(표 5-3). 정적 항목은 `---` 줄로 늘 표에 있고 `clear ip nat translation *`로 지워지지 않았다.
- 정적 NAT는 바깥에서 먼저 연결할 수 있게 했다(REMOTE → `192.0.2.20` 성공, `10.20.10.80` 실패). 변환할 출발지는 표준 ACL `access-list 1 permit <주소> <와일드카드>`로 골랐다.
- PAT(`overload`)는 공인 주소 하나를 `주소:번호`로 나눠 PC 여러 대가 함께 썼다(화면 5-3). 두 주소짜리 동적 NAT 풀은 세 번째 PC에서 `Misses`가 늘며 바닥났고(화면 5-5), 같은 ACL을 바깥 인터페이스 PAT로 바꿔 해결했다.
- 포트 포워딩(`static tcp`)은 `192.0.2.10:80`만 `WEB-HQ`로 이었다. `telnet 192.0.2.10 80`은 `Open`이고 ping은 응답이 없었다(화면 5-6, 표 5-5). 남길 기록: BORDER의 변환 표, `HQ-R1`의 풀 소진 통계와 끝 상태 변환 표.

## 5.10 확인 문제

1. `172.31.5.1`, `172.32.0.1`, `192.168.255.1`, `10.255.0.1` 가운데 사설 주소를 모두 고르고, 사설 주소를 출발지로 단 ping이 인터넷에서 응답을 받지 못하는 이유를 라우팅 표로 설명하라.
2. 다음 변환 표 한 줄의 네 칸이 각각 어느 장비의 어떤 주소인지 쓰라. `icmp 203.0.113.2:40  10.20.20.11:40  203.0.113.200:40  203.0.113.200:40`
3. BORDER에 `ip nat inside source static 10.20.10.80 192.0.2.20`만 있을 때 PC1(`10.20.10.11`)이 인터넷에 나가지 못하는 이유를 쓰라.
4. `show ip nat statistics`의 `Misses`가 ping을 칠 때마다 4씩 늘어난다. 동적 NAT 풀을 쓰는 라우터에서 생각할 수 있는 원인과 조치 두 가지를 쓰라.
5. 웹 서버를 `ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80`으로 공개할 때와 `ip nat inside source static 10.20.30.5 192.0.2.10`으로 공개할 때 바깥에서 보이는 차이를 쓰라.
6. NAT의 inside와 outside 인터페이스를 반대로 지정하면 어떤 증상이 나오고 무엇으로 확인하는가?

### 답

1. `172.31.5.1`(172.16.0.0/12 안), `192.168.255.1`, `10.255.0.1`. `172.32.0.1`은 `172.16.0.0/12`(172.16~172.31) 밖이다. 요청은 목적지 경로만 있으면 가지만, 응답의 목적지가 사설 주소이고 ISP의 라우팅 표에 그 경로가 없어 버려진다(C5-04, 화면 5-1).
2. `Inside global` `203.0.113.2:40`: 경계 라우터의 바깥 인터페이스 주소(PAT). `Inside local` `10.20.20.11:40`: 안쪽 PC(개발 VLAN)의 실제 주소. `Outside local`·`Outside global` `203.0.113.200:40`: 상대 INET의 주소. 바깥 주소는 바꾸지 않으므로 둘이 같다. `:40`은 ICMP 식별자이다.
3. 정적 규칙은 출발지가 `10.20.10.80`인 패킷만 바꾼다. PC1의 패킷은 사설 주소를 단 채 나가고 응답이 ISP에서 버려진다(C5-15). ACL로 PC 대역을 고르고 PAT 규칙을 더해야 한다(C5-16·C5-17).
4. 풀의 주소가 모두 다른 PC의 변환 항목에 묶여 있다(풀 소진, C5-27). 조치: 같은 ACL을 `overload`가 붙은 PAT 규칙으로 바꾼다(C5-33). 또는 풀 주소를 늘리거나, 당장 묶인 주소를 풀려면 `clear ip nat translation *`를 한다(C5-30). 실제 장비에서는 항목 시간 제한이 지나면 주소가 반납된다.
5. `static tcp`는 `192.0.2.10`의 TCP 80만 서버로 보낸다. 다른 포트와 ICMP는 변환되지 않아 ping에 응답이 없다(C5-39). 주소 전체 정적 NAT는 모든 포트와 ICMP를 서버로 보내 ping에도 응답하고, 서버의 다른 서비스도 바깥에 드러난다.
6. 안쪽에서 나가는 패킷도 바깥에서 들어오는 패킷도 변환되지 않아 PC → 인터넷과 바깥 → 공개 서버가 모두 시간 초과가 된다. `show ip nat statistics`의 `Inside Interfaces`·`Outside Interfaces` 줄과, 시뮬레이션 모드 이벤트 상세에 NAT 줄이 없는 것으로 확인한다(5.2 「결과가 다를 때」).

## 참고 자료

- [1] Y. Rekhter 외, RFC 1918, "Address Allocation for Private Internets"(사설 주소 대역 세 개). https://www.rfc-editor.org/rfc/rfc1918
- [2] P. Srisuresh, K. Egevang, RFC 3022, "Traditional IP Network Address Translator (Traditional NAT)"(기존 NAT, NAPT). https://www.rfc-editor.org/rfc/rfc3022
- [3] J. Arkko 외, RFC 5737, "IPv4 Address Blocks Reserved for Documentation"(문서용 주소 대역). https://www.rfc-editor.org/rfc/rfc5737
- [4] Cisco, "Configure Network Address Translation"(inside·outside, 네 가지 주소 이름, 정적·동적 NAT와 overload 설정 예). https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/13772-12.html
- [5] Cisco, "NAT Order of Operation"(inside → outside와 outside → inside의 변환·라우팅 순서). https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/6209-5.html

이 장의 끝 상태(nb-05b 정답, 누리마켓 `HQ-R1`의 PAT와 `WEB-HQ` 포트 포워딩)가 6장 실습 6-3의 출발점이다.

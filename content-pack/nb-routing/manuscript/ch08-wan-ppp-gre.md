# 8장. 지사 연결: PPP와 GRE 터널

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim 701d335). 화면 촬영 반영.

7장에서 누리마켓 본사의 부서 VLAN 게이트웨이를 `HQ-D1`·`HQ-D2` 두 대로 이중화했다. 이번에는 부산 물류센터가 문을 연다. 통신사 `ISP1`은 부산 라우터 `BS-R1`까지 직렬 회선을 깔아 주면서 캡슐화는 PPP, 인증은 CHAP으로 하라는 조건과 시험용 암호를 알려 주었다. 부산 PC는 `10.30.10.0/24`, 본사 PC는 `10.20.v.0/24`를 쓰고, 5장에서 확인한 대로 `ISP1`은 사설 대역을 라우팅하지 않는다. 회선 위에서 라우터는 상대가 약속한 장비인지 어떻게 확인하고, 사설 주소를 단 패킷은 공인망을 어떻게 건너가는가?

## 학습 목표

1. 직렬 회선의 캡슐화(HDLC·PPP)가 양쪽에서 맞아야 line protocol이 올라온다는 것을 `show interfaces serial`의 `Encapsulation` 줄로 확인한다.
2. PPP CHAP 인증을 양방향으로 설정하고 `LCP Open`으로 성립을 확인한다. PAP와 CHAP의 차이와, CHAP에 `username … secret`을 쓸 수 없는 이유를 설명한다.
3. GRE 터널 인터페이스를 출발지·목적지로 설정하고, 시뮬레이션 모드에서 바깥 IP 헤더와 안쪽 패킷을 구분한다.
4. 터널 위로 정적 경로 또는 OSPF를 보내 두 사설 LAN을 잇고, `tracert`에 ISP 주소가 보이지 않는 이유를 설명한다.
5. 터널 목적지를 터널로 배우면 생기는 재귀 경로를 설명하고, OSPF에 광고할 대역과 뺄 대역을 정한다.

![도식 8-1](images/ch08/diagram-08-01.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-01.mmd -->

**도식 8-1.** 8장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터 창의 콘솔, PC 창의 「명령 프롬프트」 탭, 상단 「시뮬레이션」 단추와 오른쪽 이벤트 창 |
| 선행 조건 | 1장(1.4 기본 경로, 1.6 직렬 회선과 `clock rate`), 3장(3.2 라우터 ID와 `network`, 3.3 passive-interface, 3.6 점대점 링크), 5장(5.1 사설 주소, 5.5 PAT), 7장 실습 7-2의 결과(누리마켓 HSRP) |
| 실습 랩 | `NB 8-1 — PPP CHAP 인증과 GRE 터널로 지사 연결`(nb-08a-ppp-chap-gre, 실습 8-1), `NB 8-2 — 누리마켓 부산 물류센터 연결`(nb-08b-branch-gre, 실습 8-2) |
| 완료 기준 | nb-08a에서 HQ Se0/1/0이 `LCP Open`·line protocol up, HQ → `10.255.0.2` ping 성공, PC-HQ ↔ PC-BR ping 성공, ISP에 사설 경로 없음, 채점 13항목 20/20점. nb-08b에서 `BS-R1` Se0/1/0 `LCP Open`, `HQ-R1`의 OSPF 이웃 3개, 부산 PC → 본사 PC·INET ping 성공, 채점 20항목 30/30점(각 100%) |
| 남길 기록 | nb-08a HQ의 `show interfaces serial 0/1/0`(`LCP Listen`과 `LCP Open`), `show interfaces tunnel 0`, 시뮬레이션 모드의 GRE 이벤트, PC-HQ의 `tracert`. nb-08b `HQ-R1`의 `show ip ospf neighbor`, `HQ-D1`의 `show ip route ospf`, PC-BS1의 `tracert 10.20.30.5` |
| 원상복구 | 랩 다시 불러오기. nb-08b의 끝 상태(정답 적용)로 누리마켓 n2의 본사–부산 연결이 끝난다 |

## 8.1 지사를 잇는 두 가지 길

멀리 떨어진 사이트를 잇는 망을 WAN(Wide Area Network, 광역 통신망)이라 한다. 회사는 WAN 구간의 선로를 직접 깔지 않고 통신사의 망을 빌린다. 본사와 지사를 잇는 방법은 크게 두 가지다.

전용 회선(leased line)은 통신사가 두 지점 사이에 점대점 회선을 내주는 방식이다. 회선의 대역폭은 그 회사만 쓴다. 요금은 거리와 속도에 따라 정해진다. 라우터 쪽에서는 1장 1.6의 직렬 인터페이스로 보이며 상대는 회선 건너편의 장비 하나뿐이다. 인터넷 위 터널은 사이트마다 인터넷 회선을 받은 뒤 사이트의 라우터끼리 인터넷을 지나는 가상의 점대점 링크를 만드는 방식이다. 회선 요금은 인터넷 회선 값뿐이지만 중간 구간의 대역폭과 지연은 통신사 망의 상태를 따른다(표 8-1).

**표 8-1.** 본사와 지사를 잇는 두 방식.

| 항목 | 전용 회선 | 인터넷 위 터널 |
|---|---|---|
| 통신사가 주는 것 | 두 지점 사이의 점대점 회선 | 사이트마다 인터넷 회선과 공인 주소 |
| 라우터에서 보이는 모양 | 직렬 인터페이스, 상대 하나 | 터널 인터페이스, 상대 하나(가상) |
| 사설 주소 전달 | 회선 양 끝이 회사 장비이므로 그대로 실림 | 공인 주소 헤더로 감싸야 지나감 |
| 비용 | 거리·속도에 비례 | 인터넷 회선 요금 |
| 대역폭·지연 | 계약한 값으로 보장 | 인터넷 구간의 상태를 따름 |
| 이 장의 실습 | 직렬 회선의 PPP·CHAP(8.2~8.3) | GRE 터널(8.4~8.6) |

누리마켓은 두 방식을 겹쳐 쓴다. 통신사와 각 사이트 사이의 접속 구간은 직렬 회선이나 이더넷이다. 그 위에서 본사와 부산은 공인망을 지나는 터널로 이어진다. 회선 구간에서는 통신사 장비와 회사 라우터가 서로를 확인해야 한다. 터널 구간에서는 사설 패킷을 공인 패킷 안에 싣는 일이 필요하다. 실습 8-1의 랩은 이 구성을 장비 다섯 대로 줄여 놓았다(도식 8-2).

![도식 8-2](images/ch08/diagram-08-02.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-02.mmd -->

**도식 8-2.** nb-08a 구성. 본사(HQ)와 통신사(ISP)는 직렬 회선, 부산(BR)과 통신사는 이더넷이다. 굵은 화살표가 8.5에서 만들 GRE 터널이다.

### 실습 8-1. PPP CHAP 인증과 GRE 터널로 지사 연결 (약 45분)

- 목표: HQ의 직렬 회선을 통신사 조건(PPP, 양방향 CHAP)대로 올리고, HQ와 BR 사이에 GRE 터널을 만들어 두 사설 LAN을 잇는다. 8.1~8.6에 걸쳐 이어서 한다.
- 랩: `NB 8-1 — PPP CHAP 인증과 GRE 터널로 지사 연결`. 인터페이스 주소는 모두 설정되어 있다. ISP는 통신사 장비이므로 수정하지 않는다. 통신사가 알려 준 조건은 랩의 과제 창에 있다. ISP의 호스트 이름은 `ISP`이고, ISP에는 `username HQ password chapLink7`이 등록되어 있다. `chapLink7`은 이 랩의 시험용 암호이다.
- 예제: `examples/ch08/`

1. NetSim 상단의 「실습」에서 `NB 8-1 — PPP CHAP 인증과 GRE 터널로 지사 연결`을 연다. 통신사 라우터의 표부터 본다.

**C8-01.** ISP 콘솔
```ios
ISP> enable
ISP# show ip route | begin Gateway
```
- 목적: 통신사 라우터가 어떤 대역을 아는지 본다.

```
Gateway of last resort is not set

     203.0.113.0/24 is variably subnetted, 2 subnets, 2 masks
C       203.0.113.4/30 is directly connected, GigabitEthernet0/0
L       203.0.113.5/32 is directly connected, GigabitEthernet0/0
```

ISP의 표에는 BR 쪽 이더넷 링크 `203.0.113.4/30` 하나뿐이다. `10.20.10.0/24`, `10.30.10.0/24` 같은 사설 대역은 없고 기본 경로도 없다. 이 랩에서 ISP는 끝까지 이 상태로 둔다. 사설 대역을 통신사에 라우팅해 달라고 할 수 없다는 조건(5장 5.1)에서 두 LAN을 잇는 것이 이 실습의 과제이다. HQ 쪽 직렬 링크 `203.0.113.0/30`도 표에 없다.

**C8-02.** ISP 콘솔, 특권 EXEC 모드
```ios
ISP# show ip interface brief
```
- 목적: HQ 쪽 직렬 링크가 표에 없는 이유를 인터페이스 상태로 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     203.0.113.5     YES manual up                    up
GigabitEthernet0/1     unassigned      YES unset  administratively down down
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            203.0.113.1     YES manual up                    down
Serial0/1/1            unassigned      YES unset  administratively down down
```

`Serial0/1/0`의 `Status`는 `up`, `Protocol`은 `down`이다. 물리 회선은 연결되어 있지만 데이터 링크 계층이 성립하지 않았다. line protocol이 down인 인터페이스의 대역은 연결 경로(C)로 표에 오르지 않는다(1장 1.2). 원인은 8.2에서 찾는다.

#### 결과가 다를 때

- C8-01에 `203.0.113.0/30`이 보인다: 랩을 연 뒤 HQ에 설정을 넣었다. 랩을 다시 불러온다.

#### 원상복구

8.2로 이어서 한다.

## 8.2 직렬 회선의 캡슐화: HDLC와 PPP

직렬 회선은 비트를 차례로 보낼 뿐 프레임의 경계, 실은 패킷의 종류, 오류 검사 방법을 정하지 않는다. 이것을 정하는 데이터 링크 계층 규약을 직렬 회선의 캡슐화(encapsulation)라 한다. 이더넷 인터페이스는 이더넷 프레임 하나만 쓰지만 직렬 인터페이스는 캡슐화를 골라야 하고, 회선 양 끝이 같은 캡슐화를 써야 프레임을 해석할 수 있다.

Cisco 라우터의 직렬 인터페이스 기본값은 HDLC(High-Level Data Link Control)이다. HDLC는 ISO 표준이지만 표준 프레임에는 실은 패킷의 프로토콜을 적는 칸이 없다. Cisco는 이 칸을 더한 자체 형식을 쓰므로 Cisco HDLC는 다른 제조사 장비와 통하지 않는다. PPP(Point-to-Point Protocol)는 RFC 1661로 정한 점대점 링크의 표준 캡슐화이다[1]. 제조사가 달라도 통하고, 인증과 링크 품질 확인 같은 기능이 들어 있어 통신사 회선에 쓴다.

PPP는 두 단계로 링크를 연다. 먼저 LCP(Link Control Protocol)가 링크 자체를 협상한다. 프레임 최대 크기, 인증 방식, 루프 감지용 번호를 주고받는다. 인증을 쓰기로 했으면 LCP 단계에서 인증도 마친다. LCP가 끝나면 NCP(Network Control Protocol)가 그 링크로 실을 3계층 프로토콜마다 따로 열린다. IPv4를 싣는 NCP는 IPCP(IP Control Protocol)이고[5], CDP 정보를 싣는 NCP는 CDPCP이다. Cisco 라우터는 LCP가 열리고 IPCP까지 열려야 line protocol을 up으로 표시한다.

**표 8-2.** 직렬 회선의 두 캡슐화.

| 항목 | Cisco HDLC | PPP |
|---|---|---|
| 규격 | ISO HDLC에 Cisco의 프로토콜 칸을 더한 형식 | RFC 1661 표준 |
| 다른 제조사와 연결 | 안 됨 | 됨 |
| Cisco 직렬 인터페이스 기본값 | 예 | 아니요(`encapsulation ppp`) |
| 인증 | 없음 | PAP, CHAP(8.3) |
| 링크 협상 | 없음(keepalive만) | LCP, 그 위에 NCP(IPCP 등) |
| `show interfaces serial`의 줄 | `Encapsulation HDLC` | `Encapsulation PPP, LCP Open`과 `Open: IPCP` |

### 실습 8-1 (이어서). 캡슐화 맞추기

1. HQ와 ISP의 직렬 인터페이스를 비교한다.

**C8-03.** HQ 콘솔
```ios
HQ> enable
HQ# show interfaces serial 0/1/0
```
- 목적: HQ 직렬 인터페이스의 상태와 캡슐화를 본다.

```
Serial0/1/0 is up, line protocol is down
  Hardware is HD64570
  Internet address is 203.0.113.2/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation HDLC, loopback not set, keepalive set (10 sec)
  Last input 00:00:08, output 00:00:05, output hang never
  5 minute input rate 0 bits/sec, 0 packets/sec
  5 minute output rate 0 bits/sec, 0 packets/sec
```

첫 줄의 앞쪽 `Serial0/1/0 is up`은 물리 계층, 뒤쪽 `line protocol is down`은 데이터 링크 계층의 상태이다. `Encapsulation HDLC`가 현재 캡슐화이다. HQ에는 캡슐화 설정이 없으므로 기본값 HDLC이다. `BW 1544 Kbit/sec`는 직렬 인터페이스의 기본 대역폭 값으로, OSPF 비용 계산(3장 3.5)에 쓰인다.

**C8-04.** ISP 콘솔
```ios
ISP> enable
ISP# show interfaces serial 0/1/0
```
- 목적: 통신사 쪽의 캡슐화를 본다.

```
Serial0/1/0 is up, line protocol is down
  Hardware is HD64570
  Internet address is 203.0.113.1/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation PPP, LCP Listen
  loopback not set
  Keepalive set (10 sec)
```

ISP는 `Encapsulation PPP`이다. 한쪽이 HDLC, 다른 쪽이 PPP이면 서로의 프레임을 해석하지 못해 양쪽 모두 line protocol이 down이다. `LCP Listen`은 ISP의 LCP가 상대의 LCP 요청을 기다리는 상태라는 표시이다. HDLC를 쓰는 HQ는 LCP를 보내지 않는다.

2. HQ의 캡슐화를 PPP로 바꾼다.

**C8-05.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface Serial0/1/0
HQ(config-if)# encapsulation ppp
HQ(config-if)# end
HQ# show interfaces serial 0/1/0
```
- 목적: 캡슐화를 맞춘 뒤의 상태를 본다. `encapsulation ppp`는 인터페이스 설정 모드에서 그 직렬 인터페이스의 캡슐화를 PPP로 바꾼다.

```
Serial0/1/0 is up, line protocol is down
  Hardware is HD64570
  Internet address is 203.0.113.2/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation PPP, LCP Listen
  loopback not set
  Keepalive set (10 sec)
```

HQ도 `Encapsulation PPP`가 되었지만 line protocol은 여전히 down이고 `LCP Listen`이다. 캡슐화는 맞았다. ISP의 `ppp authentication chap`이 HQ에게 CHAP 인증을 요구하는데, HQ에는 인증에 답할 암호가 없다. LCP는 인증 단계에서 멈추고 IPCP는 열리지 않는다.

#### 결과가 다를 때

- `encapsulation ppp`에서 `% Invalid input detected`가 나온다: 프롬프트가 `HQ(config-if)#`인지 본다. 전역 설정 모드에서는 이 명령을 받지 않는다.
- HQ가 `LCP Open`이 되었다: ISP에 인증 설정이 없는 랩을 열었다. 랩 이름을 확인하고 다시 불러온다.

#### 원상복구

8.3으로 이어서 한다.

## 8.3 PPP 인증: PAP와 CHAP

PPP 인증은 회선 건너편 장비가 약속한 상대인지 LCP 단계에서 확인하는 절차이다. 통신사는 회선에 다른 장비가 붙는 것을 막는다. 회사는 다른 장비가 통신사 행세를 하는 것을 막는다. PPP의 인증 방식은 PAP와 CHAP 두 가지이다.

PAP(Password Authentication Protocol)는 인증받는 쪽이 사용자 이름과 암호를 담은 요청을 보내고, 인증하는 쪽이 자기 목록과 비교해 수락·거부를 돌려주는 2단계 방식이다[3]. 암호가 평문으로 회선을 지나고, 인증은 링크를 열 때 한 번만 한다.

CHAP(Challenge Handshake Authentication Protocol)은 암호를 회선에 싣지 않는 3단계 방식이다(도식 8-3)[2]. 인증하는 쪽이 식별자와 매번 새로 만든 난수를 담은 Challenge를 보낸다. 인증받는 쪽은 식별자, 공유 암호, 난수를 이어 붙인 값의 MD5 해시를 Response로 돌려준다. 인증하는 쪽은 자기가 가진 같은 암호로 같은 계산을 해서 받은 값과 비교하고 Success나 Failure를 보낸다. 회선에는 난수와 해시 값만 지나간다. 난수가 매번 달라 지난 응답을 다시 보내도 통하지 않는다. RFC 1994는 링크가 열린 뒤에도 Challenge를 다시 보낼 수 있게 정한다.

![도식 8-3](images/ch08/diagram-08-03.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-03.mmd -->

**도식 8-3.** ISP가 HQ를 인증하는 CHAP 3단계. 양방향 CHAP이면 HQ가 ISP를 인증하는 같은 교환이 반대 방향으로 한 번 더 일어난다.

Cisco IOS에서 CHAP의 암호는 `username <상대 호스트 이름> password <공유 암호>`로 넣는다. Challenge와 Response에는 보낸 장비의 호스트 이름이 실리고, 받은 쪽은 그 이름의 `username` 항목에서 암호를 꺼낸다. 그래서 HQ에는 `username ISP …`, ISP에는 `username HQ …`가 있어야 하고 두 암호가 같아야 한다. 호스트 이름을 바꾸면 상대의 `username` 항목도 바꿔야 한다. 상대를 인증하려면 인터페이스에 `ppp authentication chap`을 넣는다. 이 줄이 없는 쪽은 인증을 요구하지 않고 받기만 한다.

**표 8-3.** PAP와 CHAP.

| 항목 | PAP | CHAP |
|---|---|---|
| 규격 | RFC 1334 | RFC 1994 |
| 교환 | 2단계(요청 → 수락·거부) | 3단계(Challenge → Response → Success·Failure) |
| 회선에 실리는 암호 | 평문 암호 | 없음(난수와 MD5 해시 값) |
| 다시 인증 | 링크를 열 때 한 번 | 링크가 열린 뒤에도 할 수 있음 |
| 시작하는 쪽 | 인증받는 쪽 | 인증하는 쪽 |
| IOS 설정 | `ppp authentication pap`, 인증받는 쪽은 `ppp pap sent-username <이름> password <암호>` | `ppp authentication chap`, 양쪽에 `username <상대 이름> password <공유 암호>` |

### 실습 8-1 (이어서). CHAP 암호와 양방향 인증

1. 먼저 암호를 `secret` 형식으로 넣어 본다. `username`에는 암호 형식이 두 가지이다. `password`는 암호를 설정에 되돌릴 수 있는 형태로 두고, `secret`은 MD5 같은 단방향 해시로 바꿔 둔다.

**C8-06.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# username ISP secret chapLink7
HQ(config)# end
HQ# show interfaces serial 0/1/0 | include line protocol|Encapsulation
HQ# show running-config | include username
```
- 목적: `secret` 형식으로는 CHAP 응답을 만들 수 없다는 것을 확인한다. `| include A|B`는 A나 B가 들어 있는 줄만 보인다.

```
Serial0/1/0 is up, line protocol is down
  Encapsulation PPP, LCP Listen
HQ#show running-config | include username
username ISP secret 5 $1$KjQ/$fP6S8B.WTz/lEYBwVms9xw
```

회선은 여전히 `LCP Listen`이다. 설정에는 `secret 5` 뒤에 해시 값만 남았다. `5`는 MD5 해시라는 형식 번호이다. CHAP Response를 계산하려면 식별자·난수와 함께 공유 암호 원문이 필요하다. 해시 값에서는 원문을 되살릴 수 없으므로 HQ는 응답을 만들지 못한다. 해시 값의 글자는 넣을 때마다 달라진다.

2. `secret` 항목을 지우고 `password` 형식으로 다시 넣는다.

**C8-07.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# no username ISP
HQ(config)# username ISP password chapLink7
HQ(config)# end
HQ# show interfaces serial 0/1/0
```
- 목적: 공유 암호를 원문 형식으로 넣고 회선이 올라오는지 본다.

```
Serial0/1/0 is up, line protocol is up
  Hardware is HD64570
  Internet address is 203.0.113.2/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation PPP, LCP Open
  Open: IPCP, CDPCP, loopback not set
  Keepalive set (10 sec)
```

line protocol이 up이 되었다. `LCP Open`은 링크 협상과 인증이 끝났다는 표시이고, `Open: IPCP, CDPCP`는 IPv4와 CDP를 싣는 NCP가 열렸다는 표시이다. 지금은 ISP가 HQ를 인증하는 한 방향만 있다.

![화면 8-1](images/ch08/screen-08-01.png)

**화면 8-1.** CHAP이 성립한 HQ의 `show interfaces serial 0/1/0`. `line protocol is up`, `Encapsulation PPP, LCP Open`, `Open: IPCP, CDPCP` 세 곳을 C8-05의 출력과 비교한다.
<!-- 촬영: nb-08a에 HQ username ISP password chapLink7, Se0/1/0 encapsulation ppp·ppp authentication chap 적용, HQ 콘솔 enable(보이지 않게), show interfaces serial 0/1/0. shots/ch08.json 08-01 -->

3. HQ도 ISP를 인증하게 한다.

**C8-08.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface Serial0/1/0
HQ(config-if)# ppp authentication chap
HQ(config-if)# end
HQ# show running-config interface Serial0/1/0
HQ# show interfaces serial 0/1/0 | include line protocol|Encapsulation
```
- 목적: 양방향 CHAP을 걸고 회선이 유지되는지 본다. `show running-config interface <이름>`은 그 인터페이스의 설정만 보인다.

```
interface Serial0/1/0
 encapsulation ppp
 ppp authentication chap
 ip address 203.0.113.2 255.255.255.252
end
HQ#show interfaces serial 0/1/0 | include line protocol|Encapsulation
Serial0/1/0 is up, line protocol is up
  Encapsulation PPP, LCP Open
```

HQ도 ISP에게 Challenge를 보내고, ISP는 자기 설정의 `username HQ password chapLink7`로 응답한다. 같은 공유 암호를 양쪽이 쓰므로 회선은 `LCP Open`으로 남는다. 통신사 조건의 「HQ도 ISP를 인증」이 이 줄이다.

4. 인증 과정을 디버그로 보려고 하면 다음과 같다.

**C8-09.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# debug ppp authentication
HQ# undebug all
```
- 목적: 시뮬레이터에서 PPP 인증 디버그가 무엇을 보이는지 확인하고 끈다. `undebug all`은 켜 둔 디버그를 모두 끈다.

```
PPP AUTHENTICATION debugging is on
HQ#undebug all
All possible debugging has been turned off
```

NetSim은 디버그를 켰다는 줄만 보이고 CHAP 교환을 출력하지 않는다. 시뮬레이션 모드에도 LCP·CHAP 패킷은 기록되지 않는다. 인증의 성공·실패는 `show interfaces serial`의 `LCP` 줄과 line protocol로 확인한다.

> **실제 장비에서는** `debug ppp authentication`을 켠 채 인터페이스를 내렸다 올리면 콘솔에 CHAP 패킷이 하나씩 찍힌다. 보낸 방향(`O`)과 받은 방향(`I`), 패킷 종류(CHALLENGE, RESPONSE, SUCCESS, FAILURE), 식별자, 실린 호스트 이름을 읽어 도식 8-3의 단계 가운데 어디서 멈췄는지 찾는다. 암호가 틀리면 FAILURE가 오고 LCP가 처음부터 다시 협상한다. 디버그는 CPU를 쓰므로 운영 중인 장비에서는 확인이 끝나는 대로 끈다.

5. 회선 건너편까지 ping 하고 ISP의 표를 다시 본다.

**C8-10.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# ping 203.0.113.1
```
- 목적: 직렬 회선으로 IP 패킷이 오가는지 본다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 203.0.113.1, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

다섯 개 모두 응답했다. 직렬 점대점 링크에는 ARP가 없어 첫 패킷부터 성공한다.

**C8-11.** ISP 콘솔
```ios
ISP> enable
ISP# show ip route | begin Gateway
```
- 목적: 회선이 올라온 뒤 통신사 라우터의 표를 C8-01과 비교한다.

```
Gateway of last resort is not set

     203.0.113.0/24 is variably subnetted, 4 subnets, 2 masks
C       203.0.113.0/30 is directly connected, Serial0/1/0
L       203.0.113.1/32 is directly connected, Serial0/1/0
C       203.0.113.4/30 is directly connected, GigabitEthernet0/0
L       203.0.113.5/32 is directly connected, GigabitEthernet0/0
```

`203.0.113.0/30`의 C·L 경로가 생겼다. ISP는 이제 HQ와 BR의 공인 주소에 모두 닿는다. 사설 대역 경로는 여전히 없다.

#### 결과가 다를 때

- C8-07 뒤에도 `LCP Listen`이다: `show running-config | include username`으로 이름과 형식을 본다. 이름은 상대의 호스트 이름 `ISP`(대소문자 구별)이고 형식은 `password`여야 한다. 암호 오타도 같은 증상이다.
- C8-08 뒤에 회선이 내려갔다: ISP를 인증하려면 ISP가 `username HQ`의 암호로 응답해야 한다. 이 랩의 ISP는 이 항목을 갖고 있다. HQ의 `username ISP` 암호가 `chapLink7`인지 다시 본다.

#### 원상복구

8.4로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 C8-05·C8-07·C8-08을 넣는다.

## 8.4 사설망을 공인망 위로: 터널과 GRE

회선이 올라왔으니 HQ와 BR에 ISP 쪽 기본 경로를 넣으면 두 라우터의 공인 주소끼리는 통한다. 사설 LAN끼리도 통하는지 확인한다.

### 실습 8-1 (이어서). 기본 경로와 사설 주소의 한계

1. HQ와 BR에 기본 경로를 넣는다.

**C8-12.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
HQ(config)# end
HQ# show ip route static
```
- 목적: ISP(`203.0.113.1`) 쪽 기본 경로를 넣는다(1장 1.4).

```
S*      0.0.0.0/0 [1/0] via 203.0.113.1
```

**C8-13.** BR 콘솔
```ios
BR> enable
BR# configure terminal
BR(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.5
BR(config)# end
BR# ping 203.0.113.2
```
- 목적: BR에 ISP(`203.0.113.5`) 쪽 기본 경로를 넣고 HQ의 공인 주소에 닿는지 본다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 203.0.113.2, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

첫 `.`은 BR이 ISP의 MAC 주소를 ARP로 찾는 동안 버려진 요청이다. 나머지 네 개는 응답했다. 두 라우터의 공인 주소는 ISP를 거쳐 서로 닿는다.

2. PC-HQ에서 PC-BR로 ping 한다.

**C8-14.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.10.10
```
- 목적: 기본 경로만으로 사설 LAN끼리 통하는지 본다.

```
Pinging 10.30.10.10 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.30.10.10:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

3. 상단의 「시뮬레이션」을 누르고 요청 하나를 보낸다.

**C8-15.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> ping -n 1 10.30.10.10
```
- 목적: 에코 요청이 어디서 버려지는지 시뮬레이션 모드에 기록한다.

```
Pinging 10.30.10.10 with 32 bytes of data:

Request timed out.

Ping statistics for 10.30.10.10:
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 창에 `이벤트 4개`가 기록된다(표 8-4).

**표 8-4.** 터널 없이 보낸 PC-HQ → PC-BR 에코 요청의 이벤트.

| 순번 | 이전 장비 | 현재 장비 | 종류 | 패킷 |
|---|---|---|---|---|
| 1 | - | PC-HQ | ICMP 생성 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 2 | PC-HQ | HQ | ICMP 전달 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 3 | HQ | ISP | ICMP 버림 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 4 | - | ISP | ICMP 버림 | 목적지 도달 불가 203.0.113.1 → 10.20.10.10 |

HQ는 `10.30.10.10`을 기본 경로로 ISP에 넘겼다. 목록에서 3번 줄을 누르면 상세가 다음과 같다.

```
ICMP 3번 · 0.003초
HQ Se0/1/0 → ISP Se0/1/0
ICMP 에코 요청 10.20.10.10 → 10.30.10.10
들어온 계층
L2 PPP PPP 프레임 (직렬 링크, MAC 주소 없음)
L3 IPv4 출발 10.20.10.10 · 목적지 10.30.10.10 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 15
나간 계층
없음
장비 안 결정
1. 라우팅 표에 10.30.10.10 경로 없음 → 버리고 ICMP 목적지 도달 불가를 보냄
```

들어온 계층의 L2가 `PPP 프레임`이다. 직렬 링크에는 MAC 주소가 없다. ISP는 목적지 `10.30.10.10`의 경로가 없어 요청을 버렸고, 4번 이벤트에서 만든 목적지 도달 불가도 출발지 `10.20.10.10`의 경로가 없어 보내지 못했다. 사설 주소는 목적지로도 출발지로도 공인망을 지나지 못한다. 5장의 PAT는 출발지만 공인 주소로 바꾸므로 목적지가 상대 회사의 사설 주소인 이 경우를 해결하지 못한다. 「시뮬레이션」을 다시 눌러 끈다.

### 터널과 캡슐화

터널(tunnel)은 한 프로토콜의 패킷을 다른 패킷의 데이터 칸에 통째로 넣어 보내는 방식이다. 넣는 일을 캡슐화(encapsulation), 받는 쪽에서 바깥 포장을 벗겨 안쪽 패킷을 꺼내는 일을 역캡슐화(decapsulation)라 한다. 사설 패킷을 공인망 너머로 보내려면 HQ가 사설 패킷 앞에 출발지 `203.0.113.2`, 목적지 `203.0.113.6`의 새 IP 헤더를 붙인다. ISP는 바깥 헤더의 공인 주소만 보고 BR로 전달하고, BR은 바깥 헤더를 벗겨 안쪽 사설 패킷을 자기 LAN으로 라우팅한다. 공인망은 안쪽 주소를 볼 일이 없다. 터널 양 끝의 공인 주소를 바깥 주소(전송 주소), 안쪽 패킷의 주소를 안쪽 주소라고 부른다.

GRE(Generic Routing Encapsulation)는 RFC 2784로 정한 터널 프로토콜이다[4]. 바깥 IP 헤더의 프로토콜 번호는 47이고, 그 뒤에 4바이트 GRE 헤더가 붙는다. GRE 헤더의 프로토콜 유형 칸이 안쪽에 무엇이 실렸는지 알린다(IPv4는 `0x0800`). IPv4뿐 아니라 IPv6나 다른 프로토콜도 실을 수 있어 「Generic」이라 한다. GRE는 암호화를 하지 않는다. 안쪽 패킷은 공인망에서 읽을 수 있는 상태로 지나가며, 암호화를 더한 GRE over IPsec은 NH 6장에서 다룬다.

![도식 8-4](images/ch08/diagram-08-04.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-04.mmd -->

**도식 8-4.** HQ가 직렬 회선으로 내보내는 GRE 패킷의 구조. 안쪽 IP 패킷 앞에 바깥 IP 헤더와 GRE 헤더 24바이트가 붙는다.

포장이 붙는 만큼 패킷이 커진다. 바깥 IPv4 헤더 20바이트와 GRE 헤더 4바이트를 더해 24바이트이다. 공인망 링크의 MTU가 1500바이트이면 터널로 실을 수 있는 안쪽 패킷은 1476바이트까지이고, 이보다 큰 안쪽 패킷은 조각나거나(DF 비트가 없을 때) 버려진다(DF 비트가 있을 때). 실제 장비에서는 터널 인터페이스의 IP MTU를 1476 이하로 잡고 TCP의 최대 세그먼트 크기를 함께 줄이는 설정(`ip tcp adjust-mss`)을 쓰는 경우가 많다. NetSim은 MTU와 조각화를 다루지 않으므로 여기서는 설명만 한다(8.8).

#### 원상복구

8.5로 이어서 한다.

## 8.5 터널 인터페이스 만들기

Cisco IOS에서 GRE 터널은 논리 인터페이스 `Tunnel<번호>`로 만든다. 다른 인터페이스와 같이 IP 주소를 받고 라우팅 표의 출구가 된다. 터널 인터페이스에 필요한 설정은 세 가지이다.

- `ip address`: 터널 안쪽 링크의 주소. 터널 양 끝은 같은 서브넷(여기서는 `10.255.0.0/30`)을 쓴다. 이 주소는 사설 주소여도 된다. 공인망에는 바깥 주소만 보인다.
- `tunnel source <인터페이스 | 주소>`: 바깥 헤더의 출발지. 인터페이스 이름을 적으면 그 인터페이스의 주소를 쓴다.
- `tunnel destination <주소>`: 바깥 헤더의 목적지. 상대 라우터의 공인 주소이다.

터널 모드의 기본값은 GRE(`tunnel mode gre ip`)라 따로 넣지 않는다. 한쪽의 `tunnel destination`은 상대의 `tunnel source` 주소와 같아야 하고, 반대도 같아야 한다. 바깥 헤더가 목적지까지 가려면 `tunnel destination`으로 가는 경로가 라우팅 표에 있어야 한다. 이 경로를 전송 경로라 하고, 실습 8-1에서는 8.4의 기본 경로가 그 역할을 한다.

### 실습 8-1 (이어서). Tunnel0 만들기

1. HQ에 Tunnel0을 만들고 주소만 넣는다.

**C8-16.** HQ 콘솔
```ios
HQ> enable
HQ# configure terminal
HQ(config)# interface Tunnel0
HQ(config-if)# ip address 10.255.0.1 255.255.255.252
HQ(config-if)# end
HQ# show interfaces tunnel 0
```
- 목적: 출발지·목적지가 없는 터널의 상태를 본다. `interface Tunnel0`은 없던 터널 인터페이스를 만들고 그 설정 모드로 들어간다.

```
Tunnel0 is up, line protocol is down
  Hardware is Tunnel, address is 0096.e3de.876a (bia 0096.e3de.876a)
  Internet address is 10.255.0.1/30
  MTU 1500 bytes, BW 100 Kbit/sec, DLY 50000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation TUNNEL, loopback not set
  Tunnel source UNKNOWN, destination UNKNOWN
  Tunnel protocol/transport GRE/IP
```

`Tunnel source UNKNOWN, destination UNKNOWN`이고 line protocol은 down이다. 어디서 어디로 보낼지 모르는 터널은 패킷을 실을 수 없다. `Tunnel protocol/transport GRE/IP`는 GRE로 싸서 IP로 보내는 모드를 가리킨다.

2. 출발지와 목적지를 넣는다.

**C8-17.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# interface Tunnel0
HQ(config-if)# tunnel source Serial0/1/0
HQ(config-if)# tunnel destination 203.0.113.6
HQ(config-if)# end
HQ# show interfaces tunnel 0
```
- 목적: 바깥 헤더의 출발지를 직렬 인터페이스로, 목적지를 BR의 공인 주소로 정한다.

```
Tunnel0 is up, line protocol is up
  Hardware is Tunnel, address is 0096.e3de.876a (bia 0096.e3de.876a)
  Internet address is 10.255.0.1/30
  MTU 1500 bytes, BW 100 Kbit/sec, DLY 50000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation TUNNEL, loopback not set
  Tunnel source 203.0.113.2 (Serial0/1/0), destination 203.0.113.6
  Tunnel protocol/transport GRE/IP
  Last input 00:00:08, output 00:00:05, output hang never
  5 minute input rate 0 bits/sec, 0 packets/sec
  5 minute output rate 0 bits/sec, 0 packets/sec
```

line protocol이 up이 되었다. 표 8-5의 순서로 읽는다.

**표 8-5.** `show interfaces tunnel 0`에서 읽을 줄.

| 줄 | 값 | 뜻 |
|---|---|---|
| 첫 줄 | `Tunnel0 is up, line protocol is up` | 터널이 패킷을 실을 수 있는 상태 |
| `Internet address is` | `10.255.0.1/30` | 터널 안쪽 링크의 주소 |
| `MTU`, `BW` | `1500 bytes`, `100 Kbit/sec` | 터널 인터페이스의 값. BW는 OSPF 비용 계산에 쓰인다(8.6) |
| `Tunnel source` | `203.0.113.2 (Serial0/1/0)` | 바깥 헤더의 출발지와 그 주소를 가진 인터페이스 |
| `destination` | `203.0.113.6` | 바깥 헤더의 목적지 |
| `Tunnel protocol/transport` | `GRE/IP` | 터널 모드 |

![화면 8-2](images/ch08/screen-08-02.png)

**화면 8-2.** 설정을 마친 HQ의 `show interfaces tunnel 0`. `Tunnel source`·`destination` 줄이 바깥 헤더의 두 주소이다.
<!-- 촬영: nb-08a 정답 적용, HQ 콘솔 enable(보이지 않게), show interfaces tunnel 0. shots/ch08.json 08-02 -->

3. 터널 건너편 주소로 ping 한다. BR에는 아직 터널이 없다.

**C8-18.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# ping 10.255.0.2
```
- 목적: 한쪽에만 터널이 있을 때의 결과를 본다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.255.0.2, timeout is 2 seconds:
.....
Success rate is 0 percent (0/5)
```

HQ의 Tunnel0은 up/up인데 ping은 모두 실패한다. 터널 인터페이스의 up/up은 상대 터널이 있는지를 확인하지 않는다. GRE에는 상대와 주고받는 확인 메시지가 없으므로(keepalive를 따로 켜지 않는 한) 터널의 동작은 건너편 주소 ping으로 확인한다.

4. BR에 터널을 만든다. 목적지를 ISP의 직렬 주소 `203.0.113.1`로 잘못 넣은 경우를 먼저 본다.

**C8-19.** BR 콘솔
```ios
BR> enable
BR# configure terminal
BR(config)# interface Tunnel0
BR(config-if)# ip address 10.255.0.2 255.255.255.252
BR(config-if)# tunnel source GigabitEthernet0/0
BR(config-if)# tunnel destination 203.0.113.1
BR(config-if)# end
BR# show ip interface brief | include Tunnel
```
- 목적: 목적지가 틀린 터널의 상태를 본다.

```
Tunnel0                10.255.0.2      YES manual up                    up
```

BR의 Tunnel0도 up/up이다.

**C8-20.** HQ 콘솔
```ios
HQ> enable
HQ# ping 10.255.0.2
```
- 목적: 목적지가 틀린 상태에서 터널 건너편에 닿는지 본다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.255.0.2, timeout is 2 seconds:
.....
Success rate is 0 percent (0/5)
```

BR의 터널은 `203.0.113.1`과 주고받는 터널로 설정되었다. 실제 장비에서는 HQ가 보낸 GRE 패킷(바깥 출발지 `203.0.113.2`)이 BR까지 가지만 BR의 어느 터널에도 맞지 않아 버려지고, BR의 응답은 `203.0.113.1`로 간다. NetSim은 HQ에서 출발지·목적지가 맞물리는 상대 터널을 찾지 못하면 패킷을 GRE로 싸지 않고 HQ에서 버린다. 이때 시뮬레이션 모드의 장비 안 결정에는 `ARP 요청에 응답이 없음 → 버림`이 적힌다(8.8). 어느 쪽이든 양쪽 인터페이스 상태가 모두 up/up이라 `show ip interface brief`로는 이 오류를 찾을 수 없다.

5. BR의 목적지를 고친다.

**C8-21.** BR 콘솔
```ios
BR> enable
BR# show interfaces tunnel 0 | include Tunnel source
BR# configure terminal
BR(config)# interface Tunnel0
BR(config-if)# tunnel destination 203.0.113.2
BR(config-if)# end
BR# show interfaces tunnel 0 | include Tunnel source
```
- 목적: 상대의 `Tunnel source` 주소와 내 `destination`이 같은지 비교하고 고친다.

```
  Tunnel source 203.0.113.6 (GigabitEthernet0/0), destination 203.0.113.1
BR#configure terminal
...
BR#show interfaces tunnel 0 | include Tunnel source
  Tunnel source 203.0.113.6 (GigabitEthernet0/0), destination 203.0.113.2
```

**C8-22.** HQ 콘솔
```ios
HQ> enable
HQ# ping 10.255.0.2
```
- 목적: 터널 건너편에 닿는지 확인한다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.255.0.2, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

다섯 개 모두 응답했다. HQ의 `source 203.0.113.2 / destination 203.0.113.6`과 BR의 `source 203.0.113.6 / destination 203.0.113.2`가 서로 맞물렸다. 터널 안쪽은 점대점 링크라 ARP가 필요 없다. ISP–BR 구간의 ARP는 C8-13에서 끝났으므로 첫 패킷부터 성공한다.

> **실제 장비에서는** GRE 터널 인터페이스의 line protocol이 `tunnel destination`으로 가는 경로가 라우팅 표에 있고 `tunnel source` 인터페이스가 up일 때만 up이 된다. 기본 경로를 넣기 전(C8-12 전)에 터널을 만들었다면 실제 장비의 Tunnel0은 down이다. NetSim은 출발지와 목적지가 있으면 경로와 관계없이 up/up이므로 전송 경로 문제도 건너편 주소 ping으로 찾는다. C8-19처럼 목적지 주소가 틀려도 그 주소로 가는 경로가 있으면 실제 장비에서도 up/up이다. 상대 터널이 살아 있는지를 line protocol에 반영하려면 터널 인터페이스에 `keepalive`를 넣는다. NetSim에는 GRE keepalive가 없다(8.8).

#### 결과가 다를 때

- C8-17 뒤에도 line protocol이 down이다: `show interfaces tunnel 0`의 `Tunnel source`·`destination` 줄에 `UNKNOWN`이 남았는지 본다. `tunnel source`에 주소가 없는 인터페이스를 적으면 출발지가 정해지지 않는다.
- C8-22가 실패한다: 양쪽의 `show interfaces tunnel 0 | include Tunnel source`를 나란히 놓고 주소가 엇갈려 맞는지 본다. 맞으면 HQ·BR의 기본 경로(C8-12·C8-13)를 `show ip route static`으로 본다.

#### 원상복구

8.6으로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 `examples/ch08/`의 두 파일에서 C8-23·C8-24의 정적 경로 줄을 뺀 나머지를 넣는다.

## 8.6 터널 위로 경로 보내기와 재귀 경로

터널은 HQ와 BR 사이에 `10.255.0.0/30` 점대점 링크를 하나 더한 것과 같다. 두 LAN을 잇는 방법도 일반 링크와 같아서, 정적 경로의 다음 홉을 터널 건너편 주소로 주거나 터널 인터페이스에서 라우팅 프로토콜을 돌린다.

### 실습 8-1 (이어서). 정적 경로로 두 LAN 잇기

1. HQ에 부산 LAN 경로를 넣는다.

**C8-23.** HQ 콘솔, 특권 EXEC 모드
```ios
HQ# configure terminal
HQ(config)# ip route 10.30.10.0 255.255.255.0 10.255.0.2
HQ(config)# end
HQ# show ip route 10.30.10.0
```
- 목적: 부산 LAN의 다음 홉을 터널 건너편 주소로 정한다.

```
Routing entry for 10.30.10.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.2, via Tunnel0
```

다음 홉 `10.255.0.2`는 터널 서브넷의 주소라 재귀 조회(1장 1.3)로 출구가 `Tunnel0`으로 정해졌다. `* 10.255.0.2, via Tunnel0`이 채점 항목의 줄이다.

**C8-24.** BR 콘솔
```ios
BR> enable
BR# configure terminal
BR(config)# ip route 10.20.10.0 255.255.255.0 10.255.0.1
BR(config)# end
BR# show ip route 10.20.10.0
```
- 목적: 돌아오는 방향의 경로를 넣는다(1장 1.5).

```
Routing entry for 10.20.10.0/24
  Known via "static", distance 1, metric 0
  Routing Descriptor Blocks:
  * 10.255.0.1, via Tunnel0
```

2. PC 사이에 ping 한다.

**C8-25.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.10.10
```
- 목적: 터널로 두 LAN이 이어졌는지 본다.

```
Pinging 10.30.10.10 with 32 bytes of data:

Request timed out.
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126

Ping statistics for 10.30.10.10:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 BR이 PC-BR의 MAC 주소를 ARP로 찾는 동안 버려졌다. `TTL=126`은 PC-BR이 128로 보낸 응답이 라우터 두 대(BR, HQ)를 지났다는 표시이다. 패킷은 ISP도 지났지만 ISP는 안쪽 패킷의 TTL을 줄이지 않는다.

3. 상단의 「시뮬레이션」을 누르고 요청 하나를 보낸다.

**C8-26.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> ping -n 1 10.30.10.10
```
- 목적: 터널을 지나는 왕복 하나를 시뮬레이션 모드에 기록한다.

```
Pinging 10.30.10.10 with 32 bytes of data:

Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
```

이벤트 창에 `이벤트 14개`가 기록된다(표 8-6). 종류 칸에 `GRE`가 나오는 줄이 바깥 패킷, `ICMP`가 나오는 줄이 안쪽 패킷이다. 이벤트 창 위쪽의 필터에서 GRE만 남기면 3·4·5·10·11·12번 여섯 줄이 남는다.

**표 8-6.** PC-HQ → PC-BR ping의 이벤트. GRE 줄의 주소는 바깥 헤더, ICMP 줄의 주소는 안쪽 패킷이다.

| 순번 | 이전 장비 | 현재 장비 | 종류 | 패킷 |
|---|---|---|---|---|
| 1 | - | PC-HQ | ICMP 생성 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 2 | PC-HQ | HQ | ICMP 전달 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 3 | - | HQ | GRE 생성 | GRE 203.0.113.2 → 203.0.113.6 |
| 4 | HQ | ISP | GRE 전달 | GRE 203.0.113.2 → 203.0.113.6 |
| 5 | ISP | BR | GRE 수신 | GRE 203.0.113.2 → 203.0.113.6 |
| 6 | HQ | BR | ICMP 전달 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 7 | BR | PC-BR | ICMP 수신 | 에코 요청 10.20.10.10 → 10.30.10.10 |
| 8 | - | PC-BR | ICMP 생성 | 에코 응답 10.30.10.10 → 10.20.10.10 |
| 9 | PC-BR | BR | ICMP 전달 | 에코 응답 10.30.10.10 → 10.20.10.10 |
| 10 | - | BR | GRE 생성 | GRE 203.0.113.6 → 203.0.113.2 |
| 11 | BR | ISP | GRE 전달 | GRE 203.0.113.6 → 203.0.113.2 |
| 12 | ISP | HQ | GRE 수신 | GRE 203.0.113.6 → 203.0.113.2 |
| 13 | BR | HQ | ICMP 전달 | 에코 응답 10.30.10.10 → 10.20.10.10 |
| 14 | HQ | PC-HQ | ICMP 수신 | 에코 응답 10.30.10.10 → 10.20.10.10 |

ICMP 줄에는 ISP가 한 번도 나오지 않는다. 6번 줄의 이전 장비는 HQ, 현재 장비는 BR이다. 안쪽 패킷에게 HQ와 BR은 터널 링크 하나로 이웃해 있다. 목록에서 2번 줄을 누른다.

```
ICMP 2번 · 0.002초
PC-HQ Fa0 → HQ Gi0/0
ICMP 에코 요청 10.20.10.10 → 10.30.10.10
들어온 계층
L2 Ethernet II 출발 MAC 000a.3f28.5101 · 목적지 MAC 0096.e3de.8701 · 유형 IPv4
L3 IPv4 출발 10.20.10.10 · 목적지 10.30.10.10 · TTL 128 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 35
나간 계층
L2 GRE Tu0 터널 · 외부 IP 헤더 203.0.113.2 → 203.0.113.6
L3 IPv4 출발 10.20.10.10 · 목적지 10.30.10.10 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 35
장비 안 결정
1. TTL 128 → 127
2. 라우팅 표에서 S 10.30.10.0/24 → Tu0, 다음 홉 10.255.0.2
3. Tu0: GRE로 캡슐화해 터널 목적지 203.0.113.6로 보냄
```

장비 안 결정 2에서 C8-23의 정적 경로가 출구 `Tu0`을 골랐고, 결정 3에서 터널 인터페이스가 패킷을 GRE로 쌌다. 나간 계층의 L2 자리에 이더넷 대신 `GRE Tu0 터널 · 외부 IP 헤더 203.0.113.2 → 203.0.113.6`이 있다. 안쪽 패킷에게 터널은 2계층 링크 역할을 한다. 3번 줄에서 HQ가 만든 바깥 패킷은 장비 안 결정 `라우팅 표에서 S* 0.0.0.0/0 → Se0/1/0, 다음 홉 203.0.113.1`로 기본 경로를 따라 나간다. 목록에서 4번 줄을 누른다.

![화면 8-3](images/ch08/screen-08-03.png)

**화면 8-3.** 이벤트 4(ISP)의 상세. L3는 바깥 헤더(`203.0.113.2 → 203.0.113.6`, 프로토콜 GRE)이고, L4 줄에 안쪽 패킷 `ICMP 에코 요청 10.20.10.10 → 10.30.10.10`이 있다.
<!-- 촬영: nb-08a 정답 적용, PC-HQ ping 10.30.10.10(보이지 않게), 시뮬레이션 켬, PC-HQ ping -n 1 10.30.10.10, 장비 창 닫고 4번 줄 상세. shots/ch08.json 08-03 -->

ISP의 결정은 바깥 헤더의 TTL을 255에서 254로 줄이고, 목적지 `203.0.113.6`을 직접 연결 경로 `203.0.113.4/30`으로 보낸 것뿐이다. ISP의 라우팅 표에 사설 경로가 없어도 패킷은 지나간다. 목록에서 6번 줄을 누른다.

```
ICMP 6번 · 0.006초
HQ Tu0 → BR Tu0
ICMP 에코 요청 10.20.10.10 → 10.30.10.10
들어온 계층
L2 GRE Tu0 터널 · 외부 IP 헤더 203.0.113.2 → 203.0.113.6
L3 IPv4 출발 10.20.10.10 · 목적지 10.30.10.10 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 35
나간 계층
L2 Ethernet II 출발 MAC 005a.d143.3202 · 목적지 MAC 00ee.2ccb.0001 · 유형 IPv4
L3 IPv4 출발 10.20.10.10 · 목적지 10.30.10.10 · TTL 126 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 35
장비 안 결정
1. GRE 역캡슐화 → 내부 패킷을 Tu0에서 받은 것으로 처리
2. TTL 127 → 126
3. 라우팅 표에서 10.30.10.0/24 직접 연결 → Gi0/1
4. ARP 표: 10.30.10.10 → 00ee.2ccb.0001
```

5번 줄에서 BR은 바깥 목적지가 자기 주소라 GRE 패킷을 받았고(`GRE 패킷 수신 → 역캡슐화해 터널 인터페이스로 넘김`), 6번 줄에서 꺼낸 안쪽 패킷을 `Tu0`에서 받은 것으로 처리했다. 안쪽 TTL은 HQ를 지나며 127, BR을 지나며 126이 되었다. ISP를 지날 때는 바깥 TTL만 줄었다. `식별자`는 그때까지 보낸 ping 수에 따라 달라진다. 「시뮬레이션」을 다시 눌러 끈다.

4. PC-HQ에서 경로를 추적한다.

**C8-27.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> tracert 10.30.10.10
```
- 목적: 안쪽 패킷이 지나는 홉을 본다.

```
Tracing route to 10.30.10.10 over a maximum of 30 hops:

  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      10.255.0.2
  3   0 ms      0 ms      0 ms      10.30.10.10

Trace complete.
```

`tracert`는 TTL을 1부터 하나씩 늘린 패킷을 보낸다. TTL이 0이 된 라우터가 돌려보내는 ICMP 시간 초과의 출발지로 홉을 찾는다. 1번 홉은 HQ(`10.20.10.1`), 2번 홉은 BR의 터널 주소 `10.255.0.2`, 3번이 PC-BR이다. ISP의 `203.0.113.x` 주소는 없다. TTL이 2인 패킷은 HQ에서 1이 되어 GRE에 실리고, ISP는 바깥 헤더만 보므로 안쪽 TTL을 줄이지 않는다. 안쪽 TTL은 BR에서 0이 되며 BR이 터널 주소로 시간 초과를 보낸다. 안쪽 패킷에게 ISP는 보이지 않는 구간이다.

![화면 8-4](images/ch08/screen-08-04.png)

**화면 8-4.** PC-HQ의 `tracert 10.30.10.10`. 홉 세 개 가운데 통신사 주소가 없다.
<!-- 촬영: nb-08a 정답 적용, PC-HQ ping 10.30.10.10(보이지 않게), PC-HQ 「명령 프롬프트」 탭에서 tracert 10.30.10.10. shots/ch08.json 08-04 -->

**C8-28.** PC-BR 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.10
```
- 목적: 반대 방향도 통하는지 본다.

```
Pinging 10.20.10.10 with 32 bytes of data:

Reply from 10.20.10.10: bytes=32 time<1ms TTL=126
Reply from 10.20.10.10: bytes=32 time<1ms TTL=126
Reply from 10.20.10.10: bytes=32 time<1ms TTL=126
Reply from 10.20.10.10: bytes=32 time<1ms TTL=126

Ping statistics for 10.20.10.10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C8-29.** ISP 콘솔
```ios
ISP> enable
ISP# show ip route 10.30.10.10
ISP# show ip route 10.20.10.10
```
- 목적: 두 LAN이 이어진 뒤에도 통신사 라우터가 사설 대역을 모르는지 본다.

```
% Network not in table
ISP#show ip route 10.20.10.10
% Network not in table
```

ISP의 표는 C8-11과 같다. 통신사 장비를 바꾸지 않고 두 사설 LAN을 이었다.

5. 상단의 「채점」을 누른다. 13개 항목 20점이 모두 맞아야 한다.

![화면 8-5](images/ch08/screen-08-05.png)

**화면 8-5.** nb-08a 채점 결과 20/20점. 마지막 항목이 ISP에 사설 경로가 없는지를 본다.
<!-- 촬영: nb-08a 정답 적용 뒤 「채점」 대화 상자. shots/ch08.json 08-05 -->

### 다른 정답: 터널 위 OSPF

과제는 정적 경로와 OSPF 가운데 하나를 고르게 한다. 터널 인터페이스는 OSPF에서 점대점 네트워크 유형이다(3장 3.6). DR·BDR 선출 없이 두 라우터가 인접이 된다. 정적 경로를 지우고 OSPF로 바꿔 본다.

**C8-30.** HQ 콘솔
```ios
HQ> enable
HQ# configure terminal
HQ(config)# no ip route 10.30.10.0 255.255.255.0 10.255.0.2
HQ(config)# router ospf 1
HQ(config-router)# passive-interface GigabitEthernet0/0
HQ(config-router)# network 10.20.10.0 0.0.0.255 area 0
HQ(config-router)# network 10.255.0.0 0.0.0.3 area 0
HQ(config-router)# end
```
- 목적: 정적 경로를 지우고 본사 LAN과 터널만 OSPF 영역 0에 넣는다. 공인 대역 `203.0.113.0/30`은 넣지 않는다.

**C8-31.** BR 콘솔
```ios
BR> enable
BR# configure terminal
BR(config)# no ip route 10.20.10.0 255.255.255.0 10.255.0.1
BR(config)# router ospf 1
BR(config-router)# passive-interface GigabitEthernet0/1
BR(config-router)# network 10.30.10.0 0.0.0.255 area 0
BR(config-router)# network 10.255.0.0 0.0.0.3 area 0
BR(config-router)# end
BR# show ip ospf neighbor
```
- 목적: BR도 같은 방식으로 바꾸고 터널 위의 이웃을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
203.0.113.2     0     FULL/  -        00:00:38    10.255.0.1      Tunnel0
```

이웃이 `Tunnel0`에서 `FULL/  -`로 맺어졌다. `-`는 점대점이라 DR·BDR 역할이 없다는 표시이다. Neighbor ID가 `203.0.113.2`인 것은 HQ에 루프백도 `router-id`도 없어 up 상태 인터페이스 주소 가운데 가장 큰 값을 라우터 ID로 골랐기 때문이다(3장 3.2). OSPF hello는 멀티캐스트 패킷이지만 터널 안쪽 패킷이므로 GRE에 싸여 공인망을 지난다. 공인망 위에서는 이더넷 LAN에서 하던 멀티캐스트 이웃 찾기를 할 수 없어서, 공인망을 사이에 둔 두 라우터가 OSPF로 이웃을 맺으려면 터널이 필요하다.

**C8-32.** HQ 콘솔
```ios
HQ> enable
HQ# show ip route 10.30.10.0
HQ# show ip ospf interface tunnel 0
```
- 목적: 부산 LAN 경로의 출처와 터널의 OSPF 네트워크 유형·비용을 본다.

```
Routing entry for 10.30.10.0/24
  Known via "ospf 1", distance 110, metric 1001
  Routing Descriptor Blocks:
  * 10.255.0.2, via Tunnel0
HQ#show ip ospf interface tunnel 0
Tunnel0 is up, line protocol is up
  Internet address is 10.255.0.1/30, Area 0
  Process ID 1, Router ID 203.0.113.2, Network Type POINT_TO_POINT, Cost: 1000
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
  Neighbor Count is 1, Adjacent neighbor count is 1
```

경로의 출처가 `Known via "ospf 1"`로 바뀌었고 다음 홉은 C8-23과 같은 `10.255.0.2, via Tunnel0`이다. `Network Type POINT_TO_POINT`가 표 3-6의 점대점 유형이다. `Cost: 1000`은 참조 대역폭 100Mbit/s를 터널의 BW 100Kbit/s로 나눈 값이다(3장 3.5). 터널은 비용이 큰 링크로 계산되므로, 같은 목적지로 가는 다른 길이 있으면 OSPF는 그 길을 고른다. 비용을 바꾸려면 터널 인터페이스에 `bandwidth`나 `ip ospf cost`를 넣는다. `metric 1001`은 터널 비용 1000에 BR LAN의 비용 1을 더한 값이다.

**C8-33.** PC-HQ 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.10.10
```
- 목적: OSPF로 바꾼 뒤에도 두 LAN이 통하는지 본다.

```
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
Reply from 10.30.10.10: bytes=32 time<1ms TTL=126
```

다시 「채점」을 눌러도 20/20점이다. 채점은 다음 홉이 터널인지를 보고 경로의 출처는 보지 않는다.

**표 8-7.** 터널 위로 경로를 보내는 두 방법.

| 항목 | 정적 경로 | 터널 위 OSPF |
|---|---|---|
| 설정 | 양쪽에 상대 LAN마다 `ip route <대역> <마스크> <터널 건너편 주소>` | 양쪽 `router ospf`에 터널과 LAN만 `network` |
| LAN이 늘 때 | 양쪽에 경로를 더 넣음 | 새 LAN을 `network`에 넣으면 상대가 배움 |
| `show ip route`의 코드 | `S` | `O`, 비용은 터널 1000 + LAN |
| 넣으면 안 되는 것 | 터널 목적지를 터널로 보내는 경로 | 공인 대역(터널 목적지가 속한 대역) |

### 재귀 경로

OSPF에 넣을 대역을 고를 때 지켜야 할 조건이 있다. 터널 목적지로 가는 경로는 터널 밖의 공인망 경로여야 한다. 공인 대역까지 OSPF에 넣으면 이 조건이 깨진다(도식 8-5).

![도식 8-5](images/ch08/diagram-08-05.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-05.mmd -->

**도식 8-5.** 재귀 경로가 생기는 과정(실습 8-2의 장비 이름). 점선은 실제 장비에서 경로가 사라졌다 다시 생기며 ②~⑤가 되풀이되는 것을 뜻한다.

HQ-R1이 자기 공인 링크 `203.0.113.0/30`을 OSPF로 광고하면, 터널 건너편 BS-R1은 이 대역을 터널 너머 OSPF 경로 `O 203.0.113.0/30 via Tunnel0`으로 배운다. BS-R1에서 터널 목적지 `203.0.113.2`에 맞는 경로는 정적 기본 경로 `0.0.0.0/0`과 OSPF 경로 `/30` 두 개가 된다. 관리 거리는 정적 경로가 1, OSPF가 110이지만 최장 일치(1장 1.4)가 먼저 적용되므로 `/30`이 이긴다. 이제 바깥 GRE 패킷의 출구가 터널 자신이다. 터널에 실을 패킷을 그 터널로 다시 보내야 하는 이 상태를 재귀 경로(recursive routing)라 한다. 1장 1.3의 재귀 조회는 다음 홉 주소를 다시 찾는 정상 절차이고, 재귀 경로는 터널의 전송 경로가 터널을 가리키는 오류이다. 전송 경로가 없으니 터널 위 OSPF 인접이 끊기고 OSPF 경로가 빠진다. 실제 장비에서는 경로가 빠지면 전송 경로가 기본 경로로 돌아와 인접이 다시 맺어진다. 그러면 다시 `/30`을 배워 끊어지기를 되풀이한다. 실습 8-2에서 이 상황을 만들어 본다.

#### 결과가 다를 때

- C8-25가 모두 실패한다: HQ·BR에서 `show ip route 10.30.10.0`·`show ip route 10.20.10.0`의 다음 홉이 터널 건너편 주소인지 본다. 다음 홉을 자기 터널 주소(`10.255.0.1`을 HQ에)로 넣으면 경로가 표에 오르지 않는다.
- C8-31에서 이웃이 없다: 두 라우터의 `network 10.255.0.0 0.0.0.3 area 0`과 영역 번호를 본다. 터널 인터페이스를 `passive-interface`에 넣었으면 hello를 보내지 않는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch08/C8-07-HQ.txt`를 HQ 콘솔에, `C8-13-BR.txt`를 BR 콘솔에 붙여 넣는다. OSPF 정답은 그 뒤에 `C8-30-HQ-OSPF.txt`, `C8-31-BR-OSPF.txt`를 넣는다.

## 8.7 누리마켓: 부산 물류센터 연결

실습 8-1의 구성을 누리마켓에 옮긴다. 차이는 세 가지이다. 첫째, 직렬 회선은 본사가 아니라 부산 `BS-R1`에 있고 본사 `HQ-R1`은 5장부터 쓰던 이더넷 Gi0/2로 `ISP1`에 붙어 있다. 둘째, 본사에는 3장에서 만든 OSPF 영역 0이 이미 돌고 있다. 터널과 부산 LAN을 그 영역에 넣으면 `HQ-D1`·`HQ-D2`까지 부산 경로가 퍼지므로 정적 경로를 장비마다 넣을 필요가 없다. 셋째, 부산 PC의 인터넷 출구를 정해야 한다.

부산 PC가 INET에 갈 때 터널로 본사를 거쳐 `HQ-R1`의 PAT로 나가게 할 수도 있다. 이렇게 하면 인터넷 출구가 한 곳이라 정책을 한 장비에서 관리하지만, 부산의 인터넷 트래픽이 터널을 두 번 지나며(부산 → 본사 → 인터넷) 본사 회선을 함께 쓴다. 누리마켓은 부산 PC의 인터넷을 `BS-R1`에서 직접 PAT로 내보낸다(5장 5.5). 터널에는 사내 통신만 싣는다. 이 판단에 따라 `BS-R1`의 기본 경로는 `ISP1`을 가리키고, OSPF로는 본사 경로만 받는다. `HQ-R1`이 광고하는 기본 경로(`default-information originate`, 3장)는 `BS-R1`의 정적 기본 경로보다 관리 거리가 커서 쓰이지 않는다.

![도식 8-6](images/ch08/diagram-08-06.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-06.mmd -->

**도식 8-6.** 누리마켓 본사–부산 구성(실습 8-2의 끝 상태). 터널은 `HQ-R1` Gi0/2와 `BS-R1` Se0/1/0의 공인 주소 사이에 있고, 그 위에서 OSPF 영역 0이 본사와 부산을 잇는다. INET(`203.0.113.200`)은 `ISP1` 뒤에 있다.

### 실습 8-2. 누리마켓 부산 물류센터 연결 (약 45분)

- 목표: `BS-R1`의 직렬 회선을 PPP·양방향 CHAP으로 올리고 부산 LAN을 PAT로 인터넷에 내보낸다. `HQ-R1`과 `BS-R1` 사이에 GRE 터널(`10.255.1.0/30`)을 만들어 본사 OSPF 영역 0에 터널과 부산 LAN을 넣는다. 끝에 재귀 경로를 만들었다가 되돌린다.
- 랩: `NB 8-2 — 누리마켓 부산 물류센터 연결`. 시작 상태는 7장 실습 7-2의 정답에 부산 라우터 `BS-R1`, 접근 스위치 `BS-A1`, 부산 PC 두 대(PC-BS1 `10.30.10.21`, PC-BS2 `10.30.10.22`, 게이트웨이 `10.30.10.1`)가 더해진 구성이다. `BS-R1`에는 호스트 이름과 인터페이스 주소(Se0/1/0 `203.0.113.6/30`, Gi0/0 `10.30.10.1/24`, Loopback0 `10.0.30.1/32`)만 있다. `ISP1`의 Se0/1/0(`203.0.113.5`)이 DCE이고, `ISP1`에는 `username BS-R1 password nuriBusan30`과 `ppp authentication chap`이 들어 있다. `nuriBusan30`은 이 랩의 시험용 암호이다. `ISP1`·`INET`은 수정하지 않는다.
- 예제: `examples/ch08/`

1. NetSim 상단의 「실습」에서 `NB 8-2 — 누리마켓 부산 물류센터 연결`을 연다. `BS-R1`의 회선 상태부터 본다.

**C8-34.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show interfaces serial 0/1/0 | include line protocol|Encapsulation
```
- 목적: 회선의 사전 상태를 본다.

```
Serial0/1/0 is up, line protocol is down
  Encapsulation HDLC, loopback not set, keepalive set (10 sec)
```

C8-03과 같은 상태이다. 캡슐화가 HDLC이고 line protocol이 down이다.

2. PPP와 양방향 CHAP을 넣는다.

**C8-35.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# configure terminal
BS-R1(config)# username ISP1 password nuriBusan30
BS-R1(config)# interface Serial0/1/0
BS-R1(config-if)# encapsulation ppp
BS-R1(config-if)# ppp authentication chap
BS-R1(config-if)# end
BS-R1# show interfaces serial 0/1/0
```
- 목적: 통신사 조건대로 회선을 올린다. `username` 뒤의 이름은 상대의 호스트 이름 `ISP1`이다.

```
Serial0/1/0 is up, line protocol is up
  Hardware is HD64570
  Internet address is 203.0.113.6/30
  MTU 1500 bytes, BW 1544 Kbit/sec, DLY 20000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation PPP, LCP Open
  Open: IPCP, CDPCP, loopback not set
  Keepalive set (10 sec)
```

`LCP Open`과 line protocol up이다. 회선 양 끝에서 서로를 인증했다.

**C8-36.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# ping 203.0.113.5
```
- 목적: 회선 건너편 `ISP1`에 닿는지 본다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 203.0.113.5, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

3. 기본 경로와 부산 LAN의 PAT를 넣는다.

**C8-37.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# configure terminal
BS-R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.5
BS-R1(config)# interface GigabitEthernet0/0
BS-R1(config-if)# ip nat inside
BS-R1(config-if)# interface Serial0/1/0
BS-R1(config-if)# ip nat outside
BS-R1(config-if)# exit
BS-R1(config)# access-list 1 permit 10.30.10.0 0.0.0.255
BS-R1(config)# ip nat inside source list 1 interface Serial0/1/0 overload
BS-R1(config)# end
BS-R1# show ip route static
```
- 목적: 부산 LAN을 직렬 인터페이스 주소 `203.0.113.6`으로 PAT 한다(5장 5.4·5.5). 인터페이스 설정 모드에서 `interface Serial0/1/0`을 치면 전역 설정 모드를 거치지 않고 다른 인터페이스로 옮겨 간다.

```
S*      0.0.0.0/0 [1/0] via 203.0.113.5
```

**C8-38.** PC-BS1 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
```
- 목적: 부산 PC가 `BS-R1`에서 직접 인터넷에 나가는지 본다.

```
Pinging 203.0.113.200 with 32 bytes of data:

Request timed out.
Reply from 203.0.113.200: bytes=32 time<1ms TTL=126
Reply from 203.0.113.200: bytes=32 time<1ms TTL=126
Reply from 203.0.113.200: bytes=32 time<1ms TTL=126
```

첫 요청은 `BS-R1`의 ARP로 버려졌다. `TTL=126`은 INET이 보낸 응답이 `ISP1`과 `BS-R1` 두 라우터를 지났다는 뜻이다. 본사를 거치지 않았다.

**C8-39.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show ip nat translations
```
- 목적: 부산 PC의 PAT 항목을 확인한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.6:6         10.30.10.21:6         203.0.113.200:6       203.0.113.200:6
icmp 203.0.113.6:7         10.30.10.21:7         203.0.113.200:7       203.0.113.200:7
icmp 203.0.113.6:8         10.30.10.21:8         203.0.113.200:8       203.0.113.200:8
icmp 203.0.113.6:9         10.30.10.21:9         203.0.113.200:9       203.0.113.200:9
```

`Inside global`이 `203.0.113.6:번호`이다. 첫 요청(식별자 5)은 ARP 단계에서 버려져 항목이 없다. 번호는 그때까지 보낸 ping 수에 따라 달라진다.

4. 두 라우터에 터널을 만든다.

**C8-40.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# interface Tunnel0
HQ-R1(config-if)# ip address 10.255.1.1 255.255.255.252
HQ-R1(config-if)# tunnel source GigabitEthernet0/2
HQ-R1(config-if)# tunnel destination 203.0.113.6
HQ-R1(config-if)# end
```
- 목적: 본사 쪽 터널의 바깥 출발지를 `ISP1` 쪽 Gi0/2(`203.0.113.2`)로, 목적지를 `BS-R1`의 직렬 주소로 정한다.

**C8-41.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# configure terminal
BS-R1(config)# interface Tunnel0
BS-R1(config-if)# ip address 10.255.1.2 255.255.255.252
BS-R1(config-if)# tunnel source Serial0/1/0
BS-R1(config-if)# tunnel destination 203.0.113.2
BS-R1(config-if)# end
BS-R1# show interfaces tunnel 0
```
- 목적: 부산 쪽 터널을 만들고 출발지·목적지가 본사와 엇갈려 맞는지 본다.

```
Tunnel0 is up, line protocol is up
  Hardware is Tunnel, address is 008a.75ce.596b (bia 008a.75ce.596b)
  Internet address is 10.255.1.2/30
  MTU 1500 bytes, BW 100 Kbit/sec, DLY 50000 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation TUNNEL, loopback not set
  Tunnel source 203.0.113.6 (Serial0/1/0), destination 203.0.113.2
  Tunnel protocol/transport GRE/IP
```

**C8-42.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# ping 10.255.1.2
```
- 목적: 터널 건너편에 닿는지 확인한다.

```
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.255.1.2, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

5. 두 라우터의 OSPF에 터널을 넣는다.

**C8-43.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# network 10.255.1.0 0.0.0.3 area 0
HQ-R1(config-router)# end
HQ-R1# show ip ospf interface brief
```
- 목적: 본사 쪽 터널을 OSPF 영역 0에 넣는다. 공인 링크 `203.0.113.0/30`은 넣지 않는다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.255.0.1/30      1     BDR   1/1
Gi0/1        1     0               10.255.0.5/30      1     BDR   1/1
Lo0          1     0               10.0.20.1/32       1     LOOP  0/0
Tu0          1     0               10.255.1.1/30      1000  P2P   0/0
```

`Tu0`이 비용 1000, 상태 `P2P`로 들어왔다. `Nbrs F/C`는 `0/0`이다. 부산은 아직 OSPF를 켜지 않았다.

**C8-44.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# configure terminal
BS-R1(config)# router ospf 1
BS-R1(config-router)# router-id 10.0.30.1
BS-R1(config-router)# passive-interface GigabitEthernet0/0
BS-R1(config-router)# network 10.255.1.0 0.0.0.3 area 0
BS-R1(config-router)# network 10.30.10.0 0.0.0.255 area 0
BS-R1(config-router)# network 10.0.30.1 0.0.0.0 area 0
BS-R1(config-router)# end
BS-R1# show ip ospf neighbor
```
- 목적: 부산의 OSPF를 켠다. 라우터 ID는 루프백 주소 `10.0.30.1`로 고정하고, 부산 LAN은 광고하되 이웃은 맺지 않게 passive로 둔다. 공인 대역은 넣지 않는다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
```

이웃이 없다. 머리 줄만 나온다.

6. 이웃이 없는 원인을 `HQ-R1`에서 찾는다.

**C8-45.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show ip ospf interface tunnel 0
HQ-R1# show running-config | include passive
```
- 목적: 본사 쪽 터널이 hello를 보내는지 본다.

```
Tunnel0 is up, line protocol is up
  Internet address is 10.255.1.1/30, Area 0
  Process ID 1, Router ID 10.0.20.1, Network Type POINT_TO_POINT, Cost: 1000
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5
    No Hellos (Passive interface)
  Neighbor Count is 0, Adjacent neighbor count is 0
HQ-R1#show running-config | include passive
 passive-interface default
 no passive-interface GigabitEthernet0/0
 no passive-interface GigabitEthernet0/1
```

`No Hellos (Passive interface)`이다. 3장 실습 3-3에서 `HQ-R1`에 `passive-interface default`를 넣고 분배 스위치 쪽 Gi0/0·Gi0/1만 풀었다. 새로 만든 Tunnel0도 기본값에 따라 passive가 되었다. 과제의 「HQ-R1은 Tunnel0에서도 이웃을 맺게 한다」가 이 설정이다.

**C8-46.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# no passive-interface Tunnel0
HQ-R1(config-router)# end
HQ-R1# show ip ospf neighbor
```
- 목적: Tunnel0의 passive를 풀고 이웃을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
10.0.30.1       0     FULL/  -        00:00:31    10.255.1.2      Tunnel0
```

이웃이 세 개이다. `HQ-D1`(`10.0.20.2`), `HQ-D2`(`10.0.20.3`)에 더해 `BS-R1`(`10.0.30.1`)이 `Tunnel0`에서 `FULL/  -`이다. 분배 스위치와의 이웃은 이더넷이라 `FULL/DR`이고 터널은 점대점이라 `-`이다. Pri `0`은 점대점 이웃의 표시이다.

![화면 8-6](images/ch08/screen-08-06.png)

**화면 8-6.** `HQ-R1`의 `show ip ospf neighbor`. 세 번째 줄이 터널 너머 `BS-R1`이다.
<!-- 촬영: nb-08b 정답 적용, HQ-R1 콘솔 enable(보이지 않게), show ip ospf neighbor. shots/ch08.json 08-06 -->

7. 경로가 양쪽에 퍼졌는지 본다.

**C8-47.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show ip route ospf
BS-R1# show ip protocols
```
- 목적: 부산이 터널 너머에서 본사 경로를 배웠는지와 OSPF 설정 요약을 본다.

```
     10.0.0.0/8 is variably subnetted, 10 subnets, 3 masks
O       10.0.20.1/32 [110/1001] via 10.255.1.1, 00:00:12, Tunnel0
O       10.0.20.2/32 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.0.20.3/32 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.10.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.20.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.30.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.40.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.99.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.255.0.0/30 [110/1001] via 10.255.1.1, 00:00:12, Tunnel0
O       10.255.0.4/30 [110/1001] via 10.255.1.1, 00:00:12, Tunnel0
BS-R1#show ip protocols
Routing Protocol is "ospf 1"
  Outgoing update filter list for all interfaces is not set
  Incoming update filter list for all interfaces is not set
  Router ID 10.0.30.1
  Maximum path: 4
  Routing for Networks:
    10.255.1.0 0.0.0.3 area 0
    10.30.10.0 0.0.0.255 area 0
    10.0.30.1 0.0.0.0 area 0
  Passive Interface(s):
    GigabitEthernet0/0
```

본사 VLAN 다섯 개, 본사 장비 루프백 세 개, 본사 내부 링크 두 개가 모두 `via 10.255.1.1, … Tunnel0`이다. 비용 1002는 터널 1000에 본사 안쪽 링크 1과 VLAN 1을 더한 값이다. `HQ-R1`이 광고하는 `O*E2` 기본 경로는 보이지 않는다. `BS-R1`에는 관리 거리 1인 정적 기본 경로(C8-37)가 있어 OSPF 기본 경로(관리 거리 110)가 표에 오르지 않는다. 부산의 인터넷 출구를 `BS-R1`에 둔 설계가 표에 드러난다. `show ip protocols`에서 `Router ID 10.0.30.1`과 `Passive Interface(s)` 아래의 `GigabitEthernet0/0`을 확인한다.

**C8-48.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip route 10.30.10.0
HQ-D1# show ip route ospf
```
- 목적: 터널과 직접 관계없는 본사 분배 스위치까지 부산 경로가 퍼졌는지 본다.

```
Routing entry for 10.30.10.0/24
  Known via "ospf 1", distance 110, metric 1002
  Routing Descriptor Blocks:
  * 10.255.0.1, via GigabitEthernet0/1
HQ-D1#show ip route ospf
     10.0.0.0/8 is variably subnetted, 6 subnets, 3 masks
O       10.0.20.1/32 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/3] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.0.30.1/32 [110/1002] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.30.10.0/24 [110/1002] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.255.0.4/30 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.255.1.0/30 [110/1001] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O*E2    0.0.0.0/0 [110/1] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
```

`HQ-D1`은 부산 LAN `10.30.10.0/24`, `BS-R1` 루프백 `10.0.30.1/32`, 터널 서브넷 `10.255.1.0/30`을 OSPF로 배웠다. 다음 홉은 모두 `HQ-R1`(`10.255.0.1`)이다. `HQ-D1`에 터널 설정은 없다. 터널은 `HQ-R1`과 `BS-R1` 두 장비만의 일이고, 본사의 나머지 장비는 OSPF가 알려 준 경로로 `HQ-R1`까지만 보낸다.

8. 부산 PC와 본사 PC 사이를 시험한다.

**C8-49.** PC-BS1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.11
C:\> tracert 10.20.30.5
```
- 목적: 부산 PC가 영업 VLAN의 PC-10에 닿는지, 경영지원 VLAN의 `WEB-HQ`까지 어떤 홉을 지나는지 본다.

```
Pinging 10.20.10.11 with 32 bytes of data:

Request timed out.
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
...
C:\>tracert 10.20.30.5

Tracing route to 10.20.30.5 over a maximum of 30 hops:

  1   0 ms      0 ms      0 ms      10.30.10.1
  2   0 ms      0 ms      0 ms      10.255.1.1
  3   0 ms      0 ms      0 ms      10.255.0.2
  4   0 ms      0 ms      0 ms      10.20.30.5

Trace complete.
```

`TTL=125`는 응답이 라우터 세 대(`HQ-D1`, `HQ-R1`, `BS-R1`)를 지났다는 표시이다. `tracert`의 홉은 `BS-R1`(`10.30.10.1`), `HQ-R1`의 터널 주소(`10.255.1.1`), `HQ-D1`의 `HQ-R1` 쪽 주소(`10.255.0.2`), `WEB-HQ` 순서이다. 2번 홉이 터널 주소이고 `203.0.113.`으로 시작하는 주소는 없다. 8.6의 C8-27과 같은 이유이다.

![화면 8-7](images/ch08/screen-08-07.png)

**화면 8-7.** PC-BS1의 `tracert 10.20.30.5`. 네 홉 가운데 통신사 주소가 없다.
<!-- 촬영: nb-08b 정답 적용, PC-BS1 ping 10.20.30.5(보이지 않게), PC-BS1 「명령 프롬프트」 탭에서 tracert 10.20.30.5. shots/ch08.json 08-07 -->

**C8-50.** PC-20 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.10.22
```
- 목적: 본사 개발 VLAN에서 부산 PC-BS2로 가는 방향을 본다.

```
Pinging 10.30.10.22 with 32 bytes of data:

Request timed out.
Reply from 10.30.10.22: bytes=32 time<1ms TTL=125
Reply from 10.30.10.22: bytes=32 time<1ms TTL=125
Reply from 10.30.10.22: bytes=32 time<1ms TTL=125
```

**C8-51.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show ip nat translations
```
- 목적: 터널로 간 사내 통신이 PAT를 거쳤는지 본다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.6:6         10.30.10.21:6         203.0.113.200:6       203.0.113.200:6
icmp 203.0.113.6:7         10.30.10.21:7         203.0.113.200:7       203.0.113.200:7
icmp 203.0.113.6:8         10.30.10.21:8         203.0.113.200:8       203.0.113.200:8
icmp 203.0.113.6:9         10.30.10.21:9         203.0.113.200:9       203.0.113.200:9
```

C8-39의 INET 항목 네 줄뿐이다. PC-BS1 → PC-10 패킷은 출구가 `Tunnel0`이라 outside 인터페이스를 지나지 않았고, 이 패킷을 실은 GRE 패킷은 출발지가 `203.0.113.6`이라 ACL 1에 맞지 않는다. 사내 통신은 사설 주소를 단 채 터널 안으로 간다.

9. 재귀 경로를 만든다. `HQ-R1`의 공인 링크를 OSPF에 넣는다.

**C8-52.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# network 203.0.113.0 0.0.0.3 area 0
HQ-R1(config-router)# end
HQ-R1# show ip ospf interface brief
HQ-R1# show ip ospf neighbor
HQ-R1# show ip interface brief | include Tunnel
```
- 목적: 공인 대역을 광고했을 때 터널 위 이웃과 터널 상태를 본다.

```
Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C
Gi0/0        1     0               10.255.0.1/30      1     BDR   1/1
Gi0/1        1     0               10.255.0.5/30      1     BDR   1/1
Gi0/2        1     0               203.0.113.2/30     1     DR    0/0
Lo0          1     0               10.0.20.1/32       1     LOOP  0/0
Tu0          1     0               10.255.1.1/30      1000  P2P   0/0
HQ-R1#show ip ospf neighbor

Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
HQ-R1#show ip interface brief | include Tunnel
Tunnel0                10.255.1.1      YES manual up                    up
```

`Gi0/2`가 OSPF 인터페이스 목록에 들어왔다(`passive-interface default`로 hello는 보내지 않지만 대역은 광고된다). `Tu0`의 `Nbrs F/C`가 `0/0`이 되었고, 이웃 목록에서 `BS-R1`(`10.0.30.1`)이 사라졌다. Tunnel0은 여전히 up/up이다.

**C8-53.** BS-R1 콘솔
```ios
BS-R1> enable
BS-R1# show ip route ospf
BS-R1# show logging | include OSPF
```
- 목적: 부산 쪽의 경로와 인접 변화 기록을 본다.

```
BS-R1#show logging | include OSPF
%OSPF-5-ADJCHG: Process 1, Nbr 10.0.20.1 on Tunnel0 from LOADING to FULL, Loading Done
%OSPF-5-ADJCHG: Process 1, Nbr 10.0.20.1 on Tunnel0 from FULL to DOWN, Neighbor Down: Interface down or detached
```

`show ip route ospf`는 아무 줄도 내지 않는다. C8-47의 본사 경로 열 개가 모두 빠졌다. 기록의 마지막 줄이 터널 위 인접이 `FULL`에서 `DOWN`으로 바뀐 시점이다. 도식 8-5의 ②~⑤가 일어났다. `BS-R1`이 `203.0.113.0/30`을 터널 너머에서 배우는 순간 터널 목적지 `203.0.113.2`로 가는 전송 경로가 터널 자신이 된다. 터널이 바깥 패킷을 보내지 못해 인접이 끊어졌다.

**C8-54.** PC-BS1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.11
```
- 목적: 재귀 경로 상태에서 부산 → 본사 통신을 본다.

```
Pinging 10.20.10.11 with 32 bytes of data:

Reply from 203.0.113.5: Destination host unreachable.
Reply from 203.0.113.5: Destination host unreachable.
Reply from 203.0.113.5: Destination host unreachable.
Reply from 203.0.113.5: Destination host unreachable.

Ping statistics for 10.20.10.11:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

본사 경로가 빠진 `BS-R1`은 `10.20.10.11`을 기본 경로로 `ISP1`에 보냈다. 이 패킷은 outside인 Se0/1/0으로 나가므로 PAT가 출발지를 `203.0.113.6`으로 바꾼다. 사설 목적지의 경로가 없는 `ISP1`(`203.0.113.5`)이 목적지 도달 불가를 돌려보냈다. 터널의 up/up만 보면 문제가 드러나지 않는다. 증상은 터널 위 OSPF 이웃의 소멸과 사설 목적지 ping의 `Destination host unreachable`로 나타난다.

10. 공인 링크를 OSPF에서 뺀다.

**C8-55.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# no network 203.0.113.0 0.0.0.3 area 0
HQ-R1(config-router)# end
HQ-R1# show ip ospf neighbor
```
- 목적: 재귀 경로를 없애고 이웃이 돌아오는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
10.0.30.1       0     FULL/  -        00:00:31    10.255.1.2      Tunnel0
```

**C8-56.** PC-BS1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.11
```
- 목적: 부산 → 본사 통신이 돌아왔는지 본다.

```
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
```

> **실제 장비에서는** 재귀 경로가 생기면 터널 쪽 라우터가 `%TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing` 메시지를 내고 Tunnel0의 line protocol을 내린다. 터널이 내려가면 터널 너머에서 배운 `/30`이 빠지고, 전송 경로가 기본 경로로 돌아오면 터널이 다시 올라와 인접을 맺고 다시 `/30`을 배운다. 이 되풀이(터널 플랩) 동안 `show ip ospf neighbor`의 터널 이웃이 나타났다 사라지고, 로그에 `RECURDOWN`과 `ADJCHG`가 반복해서 찍힌다. NetSim은 터널을 up/up으로 둔 채 인접만 끊긴 상태에 머문다(C8-52·C8-53).

11. 상단의 「채점」을 누른다. 20개 항목 30점이 모두 맞아야 한다.

![화면 8-8](images/ch08/screen-08-08.png)

**화면 8-8.** nb-08b 채점 결과 30/30점. 대화 상자를 아래로 내리면 PC 간 ping, `tracert`, `ISP1`의 사설 경로 검사 네 항목이 더 있다.
<!-- 촬영: nb-08b 정답 적용 뒤 「채점」 대화 상자. shots/ch08.json 08-08 -->

#### 결과가 다를 때

- C8-35 뒤에도 `LCP Listen`이다: `username` 뒤의 이름이 `ISP1`인지 본다. 8.3의 HQ는 상대가 `ISP`였지만 이 랩의 통신사 라우터 이름은 `ISP1`이다. 암호 형식이 `password`인지도 본다.
- C8-38이 모두 시간 초과이다: `show ip nat translations`가 비어 있으면 `ip nat inside`·`ip nat outside`의 위치와 ACL 1의 대역을 본다(5장 5.2 「결과가 다를 때」).
- C8-46 뒤에도 `BS-R1` 이웃이 없다: `BS-R1`의 `show ip ospf interface brief`에 `Tu0`이 있는지, 두 터널의 출발지·목적지가 엇갈려 맞는지(C8-41), `HQ-R1` → `10.255.1.2` ping이 되는지 차례로 본다.
- 채점의 `HQ-R1 공인 링크(Gi0/2)는 OSPF에 넣지 않음`이 틀린다: C8-55의 `no network` 줄이 빠졌다. `show running-config | section router ospf`로 확인한다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch08/C8-35-BS-R1.txt`를 `BS-R1` 콘솔에, `C8-40-HQ-R1.txt`를 `HQ-R1` 콘솔에 붙여 넣는다. 이 실습의 끝 상태(정답)로 누리마켓 n2의 라우팅이 완성된다. 같은 구성은 10장 실습 10-3에서 요구사항 문서만 보고 처음부터 다시 짓는다.

## 8.8 실제 장비와의 차이

- GRE 터널 인터페이스는 `tunnel source`(인터페이스 또는 주소)와 `tunnel destination`만 있으면 up/up이다. 목적지로 가는 경로가 없어도, 출발지 인터페이스가 down이어도 up/up이다. 실제 장비는 전송 경로가 없거나 출발지 인터페이스가 down이면 line protocol이 down이다. 본문은 터널 상태를 건너편 주소 ping으로 확인했다(C8-18·C8-22).
- 양 끝의 출발지·목적지가 맞물리지 않으면 NetSim은 패킷을 보내는 라우터에서 GRE로 싸지 않고 버린다. 시뮬레이션 모드의 결정 줄은 `ARP 요청에 응답이 없음 → 버림`이다. 실제 장비에서는 GRE 패킷이 상대 라우터까지 가서 맞는 터널이 없어 버려진다(C8-20). 결과(ping 실패)는 같다.
- GRE keepalive(터널 인터페이스의 `keepalive`)가 없다. 실제 장비는 keepalive를 켜면 상대 터널이 응답하지 않을 때 line protocol을 내린다.
- 재귀 경로는 터널을 up/up으로 둔 채 터널 위 OSPF 인접만 끊는다(C8-52·C8-53). 실제 장비의 `%TUN-5-RECURDOWN` 메시지와 터널이 내려갔다 올라오는 되풀이는 재현되지 않는다.
- MTU와 조각화를 다루지 않는다. 터널 인터페이스의 MTU가 1500으로 표시되고(C8-17), 바깥 헤더 24바이트를 더해도 패킷이 조각나거나 버려지지 않는다. 실제 장비는 터널의 IP MTU를 1476바이트로 잡고 `show interfaces tunnel`에 터널 전송 MTU, 터널 TTL, keepalive 상태 같은 줄을 더 보인다.
- PPP의 LCP·CHAP 교환은 시뮬레이션 모드에 기록되지 않는다. `debug ppp authentication`, `debug ppp negotiation`은 디버그를 켰다는 줄만 나온다(C8-09). 인증은 설정 비교로 즉시 성립·실패하고, 실패한 쪽의 `LCP` 줄은 `Listen`으로 표시된다. 실제 장비는 협상 단계에 따라 다른 상태 이름을 보일 수 있고, 인증 실패 동안 LCP 협상을 되풀이한다.
- 직렬 링크는 DCE 쪽 `clock rate`가 없어도 올라온다(1장 1.9). 두 랩의 ISP 쪽 DCE에는 `clock rate 128000`이 들어 있다.
- 첫 ping의 `Request timed out.`은 ARP 해석 중 첫 패킷이 버려지는 동작이다. 터널 안쪽(점대점)과 직렬 링크에는 ARP가 없어 터널 건너편 주소 ping은 첫 패킷부터 성공했다(C8-22).

## 8.9 정리

- 직렬 회선은 양 끝의 캡슐화가 같아야 line protocol이 올라온다. Cisco 기본값은 HDLC, 통신사 회선의 표준은 PPP이고(표 8-2), `show interfaces serial`의 `Encapsulation` 줄로 비교했다(C8-03·C8-04).
- PPP는 LCP로 링크와 인증을 협상한 뒤 IPCP 같은 NCP를 연다. 성립하면 `LCP Open`과 `Open: IPCP`가 나온다(화면 8-1).
- CHAP은 Challenge → Response → Success의 3단계로 암호를 회선에 싣지 않고 확인한다(도식 8-3, 표 8-3). `username <상대 호스트 이름> password <공유 암호>`를 양쪽에 두고, 상대를 인증하는 쪽은 `ppp authentication chap`을 넣는다. `secret`으로 넣은 암호로는 응답을 계산하지 못해 `LCP Listen`에 머물렀다(C8-06).
- 사설 주소의 패킷은 목적지도 출발지도 공인망을 지나지 못한다(표 8-4). GRE는 사설 패킷 앞에 공인 주소의 바깥 IP 헤더와 4바이트 GRE 헤더를 붙여 보낸다(도식 8-4). 시뮬레이션 모드에서 GRE 줄은 바깥 헤더, ICMP 줄은 안쪽 패킷이었고, ISP는 바깥 헤더만 보고 전달했다(표 8-6, 화면 8-3).
- 터널 인터페이스는 주소, `tunnel source`, `tunnel destination`으로 만든다. 양 끝의 출발지·목적지가 엇갈려 맞아야 하고, 목적지가 틀려도 상태는 up/up이므로 건너편 주소 ping으로 확인했다(C8-19~C8-22, 표 8-5).
- 터널 위로 정적 경로나 OSPF를 보내 두 LAN을 이었다(표 8-7). 안쪽 패킷의 TTL은 터널 양 끝에서만 줄어 `tracert`에 통신사 주소가 나오지 않았다(화면 8-4, 화면 8-7).
- 공인 대역을 OSPF에 넣으면 터널 목적지를 터널로 배우는 재귀 경로가 생긴다(도식 8-5). NetSim에서는 터널 위 이웃이 사라지고 사설 목적지 ping이 실패했다(C8-52~C8-54). OSPF에는 터널과 사설 LAN만 넣는다.
- 누리마켓은 부산의 인터넷을 `BS-R1`의 PAT로 직접 내보내고, 사내 통신만 터널 위 OSPF로 본사와 주고받는다(도식 8-6). 남길 기록: HQ의 `LCP Open`, `show interfaces tunnel 0`, GRE 이벤트, 두 `tracert`, `HQ-R1`의 이웃 3개.

## 8.10 확인 문제

1. R1의 직렬 인터페이스는 `encapsulation ppp`, R2는 설정이 없다. 두 라우터의 `show interfaces serial`에서 첫 줄과 `Encapsulation` 줄이 어떻게 나오는지 쓰라.
2. 라우터 BR-A가 통신사 라우터 TEL과 CHAP으로 연결된다. BR-A의 `username` 줄에 들어갈 이름은 무엇이고, 암호를 `secret` 형식으로 넣으면 왜 회선이 올라오지 않는지 쓰라.
3. 실습 8-1의 PC-BR이 PC-HQ에 보낸 에코 응답이 BR–ISP 구간을 지날 때, 바깥 헤더의 출발지·목적지와 안쪽 패킷의 출발지·목적지를 쓰라.
4. 실습 8-2에서 PC-BS1이 `tracert 10.20.30.5`를 하면 홉이 몇 개 나오고 각각 어느 장비의 주소인지 쓰라. ISP 주소가 나오지 않는 이유도 쓰라.
5. 실습 8-2에서 `HQ-R1`에 `network 203.0.113.0 0.0.0.3 area 0`을 넣었을 때 `BS-R1`에서 일어나는 일을 순서대로 쓰고, NetSim과 실제 장비에서 보이는 증상의 차이를 쓰라.
6. 터널의 한쪽 `tunnel destination`을 잘못 넣었을 때 `show ip interface brief`로 오류를 찾을 수 없는 이유와, 대신 확인할 명령 두 가지를 쓰라.

### 답

1. R1은 `Serial0/1/0 is up, line protocol is down`, `Encapsulation PPP, LCP Listen`(실제 장비는 협상 단계에 따라 다른 LCP 상태). R2는 `Serial0/1/0 is up, line protocol is down`, `Encapsulation HDLC`. 물리 계층은 up이지만 서로의 프레임을 해석하지 못해 양쪽 모두 line protocol이 down이다(C8-03·C8-04).
2. 상대의 호스트 이름 `TEL`. 형식은 `username TEL password <공유 암호>`이다. CHAP 응답은 식별자·공유 암호 원문·난수의 MD5 해시라 원문이 있어야 계산할 수 있는데, `secret`은 암호를 단방향 해시로 저장해 원문을 되살릴 수 없다(C8-06).
3. 바깥 헤더 출발지 `203.0.113.6`(BR), 목적지 `203.0.113.2`(HQ), 프로토콜 GRE. 안쪽 패킷 출발지 `10.30.10.10`(PC-BR), 목적지 `10.20.10.10`(PC-HQ)(표 8-6의 11번 줄).
4. 네 개. `10.30.10.1`(BS-R1 Gi0/0), `10.255.1.1`(HQ-R1 Tunnel0), `10.255.0.2`(HQ-D1의 HQ-R1 쪽 링크), `10.20.30.5`(WEB-HQ). `ISP1`은 GRE 바깥 헤더의 TTL만 줄이고 안쪽 패킷의 TTL은 줄이지 않으므로 `ISP1`에서는 안쪽 TTL이 0이 되지 않고 시간 초과도 나오지 않는다(C8-49, 화면 8-7).
5. ① `BS-R1`이 `203.0.113.0/30`을 터널 너머 OSPF 경로로 배운다. ② 터널 목적지 `203.0.113.2`의 최장 일치가 기본 경로 `/0`에서 `/30 via Tunnel0`으로 바뀐다. ③ 바깥 GRE 패킷을 터널로 보내야 하는 재귀 경로가 되어 전송 경로가 없어진다. ④ 터널 위 OSPF 인접이 끊기고 OSPF 경로가 빠진다(도식 8-5). NetSim은 터널이 up/up인 채 이웃만 사라지고 사설 목적지 ping이 `Destination host unreachable`로 실패한다(C8-52~C8-54). 실제 장비는 `%TUN-5-RECURDOWN`과 함께 터널이 내려갔다 올라오기를 되풀이한다.
6. 목적지로 가는 경로가 있으면 실제 장비에서도 터널은 up/up이고(NetSim은 경로와 관계없이 up/up), 인터페이스 상태는 상대 터널과 맞는지 확인하지 않는다. 터널 건너편 주소로 `ping`하고, 양쪽 `show interfaces tunnel 0`의 `Tunnel source`·`destination` 줄을 나란히 비교한다(C8-20·C8-21).

## 참고 자료

- [1] W. Simpson, RFC 1661, "The Point-to-Point Protocol (PPP)"(LCP, NCP, 링크 단계). https://www.rfc-editor.org/rfc/rfc1661
- [2] W. Simpson, RFC 1994, "PPP Challenge Handshake Authentication Protocol (CHAP)"(3단계 교환, MD5 응답). https://www.rfc-editor.org/rfc/rfc1994
- [3] B. Lloyd, W. Simpson, RFC 1334, "PPP Authentication Protocols"(PAP). https://www.rfc-editor.org/rfc/rfc1334
- [4] D. Farinacci 외, RFC 2784, "Generic Routing Encapsulation (GRE)"(GRE 헤더, 프로토콜 번호 47). https://www.rfc-editor.org/rfc/rfc2784
- [5] G. McGregor, RFC 1332, "The PPP Internet Protocol Control Protocol (IPCP)". https://www.rfc-editor.org/rfc/rfc1332

이 장의 끝 상태(nb-08b 정답, 누리마켓 본사–부산의 PPP 회선과 GRE 터널 위 OSPF)가 9장의 출발점이다. 9장은 이 누리마켓 n2 망에 IP 전화를 얹을 설계에서 시작하고, 실습은 본사 영업팀을 줄인 별도 토폴로지(nb-09a)로 한다.

# 9장. IPv6 기초와 이중 스택

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 33c93fe). 화면 촬영 반영.

5장에서 누리마켓 본사 부서 VLAN의 게이트웨이를 `HQ-D1`의 SVI로 옮긴 뒤 본사망은 IPv4로 문제없이 돌고 있다. 이번에는 거래처 한 곳이 IPv6로만 접속할 수 있는 주문 시스템을 내놓겠다고 알려 왔다. IPv4를 끄고 바꿀 수는 없으므로 같은 VLAN과 같은 SVI에 IPv6를 함께 올리기로 했다. 부서 PC는 서른 대가 넘고 앞으로 더 늘어난다. PC마다 주소를 손으로 넣지 않으려면 PC가 스스로 주소를 만들어야 한다. 이미 IPv4로 잘 돌아가는 사무실에 IPv6를 함께 올리려면 주소를 어떻게 읽고 나누며 PC는 어떻게 스스로 주소와 게이트웨이를 알아내는가?

## 학습 목표

1. IPv6 주소를 줄임 규칙(앞 0 생략, `::` 한 번)에 따라 쓰고 원래 형태로 펼친다.
2. 전역 유니캐스트·링크 로컬·멀티캐스트 주소를 접두사로 구별하고 사이트 `/48`에서 서브넷 `/64`를 나눈다.
3. L3 스위치 SVI와 라우터 인터페이스에 IPv6 주소와 링크 로컬 주소를 설정하고 `show ipv6 interface brief`로 확인한다.
4. NDP의 이웃 요청(NS)·이웃 광고(NA)가 ARP를 대신하는 것을 시뮬레이션 모드에서 보이고 SLAAC로 PC가 접두사와 게이트웨이를 받는 과정을 설명한다.
5. MAC 주소에서 EUI-64 인터페이스 ID를 계산하고 이중 스택에서 IPv4와 IPv6가 서로 독립으로 동작하는 것을 확인한다.

![도식 9-1](images/ch09/diagram-09-01.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-01.mmd -->

**도식 9-1.** 9장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 CLI 탭, PC·서버 창의 「데스크톱」·「명령 프롬프트」 탭, 상단 「시뮬레이션」 패널 |
| 선행 조건 | 2장(ARP, 시뮬레이션 모드), 3장(접두사 계산), 5장(SVI, `ip routing`, `HQ-D1`의 VLAN 10·20·30 게이트웨이) |
| 실습 랩 | `NA 9-1 — 누리마켓 본사 SVI에 IPv6 올리기`(na-09a-slaac-linklocal), `NA 9-2 — IPv6 듀얼 스택과 정적 경로`(na-09b-ipv6) |
| 완료 기준 | SLAAC PC가 `2001:db8:20:v::/64` 주소를 받고 VLAN 사이 IPv6 ping과 IPv4 ping이 함께 성공한다. na-09a 채점 18/18점, na-09b 채점 18/18점(각 100%) |
| 남길 기록 | `HQ-D1`의 `show ipv6 interface brief`(Vlan10·20·30 줄), PC10-1의 `ipv6config`와 `ipconfig /all`의 물리 주소, 표 9-5의 EUI-64 계산, 표 9-6의 이벤트 비교 |
| 원상복구 | 랩 다시 불러오기. 두 랩 모두 다음 장으로 넘길 상태가 없다 |

## 9.1 IPv6 주소 읽고 쓰기

IPv4 주소는 32비트라서 만들 수 있는 주소가 2<sup>32</sup>개(약 43억 개)뿐이다. 인터넷에 붙는 장비가 이 수를 넘어선 지 오래이다. 지역 인터넷 등록 기관에 나눠 줄 IPv4 주소 블록은 2011년에 IANA에서 바닥났다. IPv4는 사설 주소와 NAT로 버티고 있다. IPv6(Internet Protocol version 6)는 주소를 128비트로 늘린 IP이다. 패킷 형식과 기본 동작은 RFC 8200에, 주소 구조는 RFC 4291에 정의되어 있다[1][2].

![도식 9-2](images/ch09/diagram-09-02.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-02.mmd -->

**도식 9-2.** IPv4와 IPv6 주소의 길이와 표기.

IPv6 주소는 128비트를 16비트씩 여덟 묶음으로 나누고 묶음마다 16진수 네 자리로 써서 콜론(`:`)으로 잇는다. 16진수 한 자리가 4비트이므로 한 묶음은 네 자리이다. 줄이지 않으면 39자이므로 RFC 4291과 RFC 5952가 정한 두 규칙으로 줄여 쓴다[2][3].

1. 묶음마다 앞쪽의 0을 생략한다. `0db8`은 `db8`, `0020`은 `20`, `0000`은 `0`이 된다. 뒤쪽의 0은 생략하지 않는다(`2001`은 `2001`이다).
2. 값이 0인 묶음이 연달아 있으면 그 자리를 `::`로 바꾼다. `::`는 주소 하나에 한 번만 쓴다.

**표 9-1.** `2001:0db8:0020:0010:0000:0000:0000:0001`을 줄이는 단계.

| 단계 | 표기 | 바뀐 곳 |
|---|---|---|
| 원래 형태 | `2001:0db8:0020:0010:0000:0000:0000:0001` | 16비트 묶음 여덟 개 |
| 1. 앞 0 생략 | `2001:db8:20:10:0:0:0:1` | `0db8`→`db8`, `0020`→`20`, `0010`→`10`, `0000`→`0`, `0001`→`1` |
| 2. 연속된 0 묶음을 `::`로 | `2001:db8:20:10::1` | 다섯째~일곱째 묶음 `0:0:0`을 `::` 하나로 |

줄인 주소를 펼칠 때는 남아 있는 묶음 수를 센다. `2001:db8:20:10::1`에는 묶음이 다섯 개(`2001`, `db8`, `20`, `10`, `1`) 있으므로 `::`는 0 묶음 세 개를 나타낸다. `::`를 두 번 쓰면 이 계산이 되지 않는다. `2001:db8::1::1`은 묶음 네 개가 남아 생략된 0 묶음이 넷인데, 두 `::`가 각각 몇 개씩 나눠 가졌는지 알 수 없다. `2001:db8:0:1:0:0:0:1`로도, `2001:db8:0:0:0:1:0:1`로도 읽힌다. 그래서 `::`는 한 번만 허용된다.

RFC 5952는 사람이 읽기 쉽게 표기를 하나로 정하는 권고도 둔다[3]. 0 묶음이 한 개뿐이면 `::`를 쓰지 않고 `0`으로 쓴다. 0 묶음이 이어진 곳이 둘 이상이면 가장 긴 곳을 `::`로 쓰고 길이가 같으면 앞쪽을 줄인다. 16진수 글자는 소문자로 쓴다. 이 책의 본문과 설정 명령도 소문자로 쓴다. 입력할 때 대소문자는 구별하지 않는다. NetSim과 Cisco IOS는 출력에서 주소를 대문자로 보인다. `2001:db8:20:10::1`을 넣으면 출력에는 `2001:DB8:20:10::1`로 나온다.

## 9.2 접두사와 주소 종류

IPv6도 IPv4처럼 주소의 앞부분이 네트워크를, 뒷부분이 그 네트워크 안의 장비를 가리킨다. 앞부분의 길이는 `/48`, `/64`처럼 접두사 길이로 적는다. IPv6에는 서브넷 마스크 표기가 없고 접두사 길이만 쓴다. 3장의 접두사 계산과 같은 방식인데, 묶음 하나가 16비트이므로 `/16`, `/32`, `/48`, `/64`가 묶음 경계와 맞는다. `/64`면 앞의 네 묶음이 네트워크, 뒤의 네 묶음이 장비 부분이다.

IPv6 주소의 뒤 64비트를 인터페이스 ID라고 부른다. RFC 4291은 일부 예외를 빼고 유니캐스트 주소의 인터페이스 ID를 64비트로 정한다[2]. 이더넷에서 PC가 주소를 스스로 만드는 SLAAC(9.5)도 64비트 인터페이스 ID를 쓴다. 그래서 PC가 있는 LAN 서브넷은 늘 `/64`로 만든다. IPv4에서 호스트 수에 맞춰 `/26`, `/27`로 나누던 계산(3장)을 IPv6 LAN에서는 하지 않는다.

주소의 종류는 앞부분 비트로 정해진다. IPv6에는 브로드캐스트 주소가 없다[2]. IPv4에서 브로드캐스트로 하던 일(ARP 요청 등)은 멀티캐스트로 한다.

**표 9-2.** IPv6 주소 종류와 접두사(RFC 4291[2], RFC 3849[6]).

| 종류 | 접두사 | 예 | 쓰임 |
|---|---|---|---|
| 전역 유니캐스트 | `2000::/3`(현재 할당 범위) | `2001:db8:20:10::1` | 인터넷 전체에서 하나뿐인 주소. 라우터가 다른 네트워크로 넘긴다 |
| 문서용 | `2001:db8::/32` | `2001:db8:20::/48` | 책·문서의 예시 전용. 인터넷에 경로가 없다. 이 책의 모든 전역 주소 |
| 링크 로컬 | `fe80::/10` | `fe80::1` | 링크(VLAN 하나, 케이블 하나) 안에서만 쓴다. 라우터가 넘기지 않는다. IPv6를 켠 모든 인터페이스에 생긴다 |
| 멀티캐스트 | `ff00::/8` | `ff02::1`(링크의 모든 노드), `ff02::2`(링크의 모든 라우터) | 한 묶음의 장비에 보낸다. `ff02::`는 링크 범위이다 |
| 미지정 | `::` | `::` | 주소가 없음을 나타낸다. PC 출력의 `IPv6 Address ...: ::`가 그 뜻이다 |
| 루프백 | `::1` | `::1` | 자기 자신(IPv4의 `127.0.0.1`) |

링크 로컬 주소는 같은 링크에 있는 장비끼리 주소 설정 없이 통신할 때 쓴다. 라우터는 출발지나 목적지가 링크 로컬인 패킷을 다른 링크로 넘기지 않는다. 그래서 VLAN이 다르면 같은 링크 로컬 주소를 써도 충돌하지 않는다. 9.3에서 `HQ-D1`의 SVI 세 개에 모두 `fe80::1`을 주는 근거이다. 9.4의 이웃 탐색과 9.5의 라우터 광고도 링크 로컬 주소로 오간다.

누리마켓은 본사 사이트 접두사로 `2001:db8:20::/48`을 쓴다. `/48`에서 `/64`까지 남는 16비트(넷째 묶음)가 서브넷 ID이다. 16비트이므로 서브넷을 2<sup>16</sup> = 65,536개 만들 수 있다. 서브넷 ID에는 3장의 IPv4 계획 `10.20.v.0/24`와 같이 VLAN 번호를 넣는다.

![도식 9-3](images/ch09/diagram-09-03.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-03.mmd -->

**도식 9-3.** 누리마켓 IPv6 주소 `2001:db8:20:10::1`의 묶음별 뜻.

VLAN 번호는 10진수로 적은 숫자를 넷째 묶음에 옮겨 쓴다. VLAN 10의 서브넷은 `2001:db8:20:10::/64`이다. 넷째 묶음의 `10`은 16진수이므로 값으로는 10진 16이다. VLAN 번호와 값이 다르지만 주소만 보고 VLAN을 알 수 있어 운영에 편하다. 10진 숫자 0~9는 16진 숫자이기도 하므로 VLAN 번호(최대 4094)는 어느 것이든 16진 묶음 하나에 들어간다. 서브넷 ID를 계산할 때는 16진 값으로 계산한다. VLAN 10의 서브넷 `2001:db8:20:10::/64`는 `2001:db8:20::/48` 안의 `/64`를 0부터 셀 때 16번(0x10)이다.

**표 9-3.** na-09a의 VLAN별 IPv4·IPv6 주소(과제 창 기준).

| VLAN | IPv4 서브넷 | IPv6 접두사 | `HQ-D1` SVI(IPv6) | 링크 로컬 | 장비(포트) |
|---|---|---|---|---|---|
| 10 SALES | `10.20.10.0/24` | `2001:db8:20:10::/64` | `2001:db8:20:10::1/64` | `fe80::1` | PC10-1(`HQ-A1` Fa0/1), PC10-2(`HQ-A2` Fa0/1), SLAAC |
| 20 DEV | `10.20.20.0/24` | `2001:db8:20:20::/64` | `2001:db8:20:20::1/64` | `fe80::1` | PC20-1(`HQ-A1` Fa0/7), PC20-2(`HQ-A2` Fa0/7), SLAAC |
| 30 ADMIN | `10.20.30.0/24` | `2001:db8:20:30::/64` | `2001:db8:20:30::1/64` | `fe80::1` | PC30-1(`HQ-A1` Fa0/13), PC30-2(`HQ-A2` Fa0/13), SLAAC. FS1(`HQ-A2` Fa0/14) `10.20.30.10/24`, `2001:db8:20:30::10/64` 고정 |

IPv4 주소는 5장 끝 상태에 들어 있다. VLAN 40·99에는 이 장에서 IPv6를 올리지 않는다.

## 9.3 인터페이스에 IPv6 주소 주기

Cisco IOS 라우터와 L3 스위치에서 IPv6 주소는 인터페이스 설정 모드의 `ipv6 address <주소>/<접두사 길이>`로 준다. 인터페이스에 IPv6 주소가 하나라도 생기면 그 인터페이스의 IPv6가 켜지고 링크 로컬 주소가 자동으로 함께 생긴다. 자동 링크 로컬 주소는 `fe80::/64` 뒤에 인터페이스 MAC에서 만든 인터페이스 ID(EUI-64, 9.5)를 붙인 값이다.

인터페이스에 주소를 주는 것과 장비가 IPv6 패킷을 라우팅하는 것은 따로 켠다. 전역 설정 `ipv6 unicast-routing`이 없으면 장비는 자기 주소로 온 IPv6 패킷에만 응답하고 다른 네트워크로 가는 IPv6 패킷은 넘기지 않는다. 라우터 광고(RA)도 보내지 않는다. RA가 없으면 PC가 접두사와 게이트웨이를 받지 못하므로 SLAAC가 동작하지 않는다(9.5). 5장의 `ip routing`이 IPv4 라우팅을 켰듯이 `ipv6 unicast-routing`이 IPv6 라우팅을 켠다. 두 설정은 서로 관계가 없어서 하나만 켤 수도 있다.

자동 링크 로컬 주소는 길고 장비마다 다르다. PC는 게이트웨이를 링크 로컬 주소로 기억하므로(9.5), 장애를 볼 때 게이트웨이 주소를 구별하기 어렵다. 그래서 게이트웨이 인터페이스에는 `ipv6 address fe80::1 link-local`로 링크 로컬 주소를 직접 정하는 관행이 있다. 링크 로컬은 링크 안에서만 쓰이므로 VLAN마다 같은 `fe80::1`을 써도 된다(9.2). 어느 VLAN의 PC든 IPv6 게이트웨이가 `fe80::1`로 보인다.

### 실습 9-1. HQ-D1 SVI에 IPv6 주소 주기 (약 10분)

- 목표: `HQ-D1` Vlan10·20·30에 전역 주소와 링크 로컬 `fe80::1`을 주고 `ipv6 unicast-routing` 전후의 인터페이스 상태를 비교한다.
- 랩: `NA 9-1 — 누리마켓 본사 SVI에 IPv6 올리기`(na-09a-slaac-linklocal). 5장 na-05c의 끝 상태에 경영지원 VLAN 30의 파일 서버 FS1(`HQ-A2` Fa0/14, `10.20.30.10`)을 더한 랩이다. IPv4는 모두 동작하고 IPv6 설정은 없다. PC의 IPv6는 꺼져 있다.
- 예제: `examples/ch09/`

1. NetSim 상단의 「실습」에서 `NA 9-1 — 누리마켓 본사 SVI에 IPv6 올리기`를 연다. 과제 창은 닫아 둔다.
2. `HQ-D1` 콘솔을 열고 시작 상태를 확인한다.

**C9-01.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ipv6 interface brief
```
- 목적: 사전 확인. 인터페이스마다 IPv6 상태와 주소를 본다. `show ip interface brief`의 IPv6판이다.

```
Vlan1                  [administratively down/down]
    unassigned
Vlan10                 [up/up]
    unassigned
Vlan20                 [up/up]
    unassigned
Vlan30                 [up/up]
    unassigned
Vlan40                 [up/up]
    unassigned
Vlan99                 [up/up]
    unassigned
```

인터페이스 이름 뒤의 `[up/up]`은 IPv4 출력의 `Status`·`Protocol` 두 칸과 같은 뜻이다. 그 아래 줄에 IPv6 주소가 하나씩 나온다. 모두 `unassigned`이므로 IPv6가 켜진 인터페이스가 없다. L3 스위치에서는 SVI만 나오고 스위치 포트(Fa0/1 등)는 나오지 않는다.

3. Vlan10에 전역 주소를 넣는다.

**C9-02.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# ipv6 address 2001:db8:20:10::1/64
HQ-D1(config-if)# end
HQ-D1# show ipv6 interface brief
```
- 목적: 전역 주소 하나를 넣고 링크 로컬 주소가 함께 생기는지 본다. 주소와 접두사 길이를 `/`로 붙여 쓴다.

```
Vlan1                  [administratively down/down]
    unassigned
Vlan10                 [up/up]
    FE80::29A:1EFF:FE00:A380
    2001:DB8:20:10::1
Vlan20                 [up/up]
    unassigned
...
```

Vlan10 아래에 주소가 두 줄 생겼다. 위 줄 `FE80::29A:1EFF:FE00:A380`이 자동으로 생긴 링크 로컬 주소이고 아래 줄이 넣은 전역 주소이다. 링크 로컬 주소의 뒤쪽 묶음 가운데에 `FF:FE`가 보인다. EUI-64로 만든 인터페이스 ID의 표시이다.

**C9-03.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show interfaces vlan 10 | include address
```
- 목적: Vlan10의 MAC 주소를 확인해 링크 로컬 주소와 비교한다.

```
  Hardware is CPU Interface, address is 009a.1e00.a380 (bia 009a.1e00.a380)
  Internet address is 10.20.10.1/24
```

MAC 주소 `009a.1e00.a380`을 반으로 나눈 `009a.1e`와 `00.a380` 사이에 `FFFE`를 넣고 첫 바이트 `00`을 `02`로 바꾸면 `029A:1EFF:FE00:A380`이다. 앞 0을 생략하면 C9-02의 링크 로컬 주소 뒤쪽 `29A:1EFF:FE00:A380`과 같다. 계산 규칙은 9.5에서 다룬다.

4. 링크 로컬 주소를 `fe80::1`로 바꾸고 Vlan20·30에도 같은 방식으로 주소를 넣는다.

**C9-04.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# ipv6 address fe80::1 link-local
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 20
HQ-D1(config-if)# ipv6 address 2001:db8:20:20::1/64
HQ-D1(config-if)# ipv6 address fe80::1 link-local
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 30
HQ-D1(config-if)# ipv6 address 2001:db8:20:30::1/64
HQ-D1(config-if)# ipv6 address fe80::1 link-local
HQ-D1(config-if)# end
```
- 목적: 세 SVI의 링크 로컬 주소를 `fe80::1`로 정하고 Vlan20·30에 전역 주소를 준다. `link-local` 키워드는 접두사 길이 없이 주소만 받는다. 오류 없이 프롬프트만 돌아오면 들어갔다.

**C9-05.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ipv6 interface brief
```
- 목적: 세 SVI의 링크 로컬 주소와 전역 주소를 확인한다.

```
Vlan1                  [administratively down/down]
    unassigned
Vlan10                 [up/up]
    FE80::1
    2001:DB8:20:10::1
Vlan20                 [up/up]
    FE80::1
    2001:DB8:20:20::1
Vlan30                 [up/up]
    FE80::1
    2001:DB8:20:30::1
Vlan40                 [up/up]
    unassigned
Vlan99                 [up/up]
    unassigned
```

![화면 9-1](images/ch09/screen-09-01.png)

**화면 9-1.** `HQ-D1`의 `show ipv6 interface brief`. Vlan10·20·30마다 링크 로컬 `FE80::1`과 전역 주소가 한 줄씩 있다.
<!-- 촬영: na-09a, HQ-D1 설정(C9-02·C9-04·C9-07) 적용 뒤 show ipv6 interface brief. shots/ch09.json 09-01 -->

자동 링크 로컬 주소가 사라지고 `FE80::1`이 그 자리에 있다. 인터페이스마다 링크 로컬 주소는 하나이므로 `link-local`로 정한 주소가 자동 주소를 대신한다. 세 SVI에 같은 `FE80::1`이 있어도 VLAN마다 다른 링크이므로 문제가 없다. 채점의 「HQ-D1 Vlan10 링크 로컬 FE80::1과 전역 주소」는 Vlan10 아래 두 줄을 본다.

5. `ipv6 unicast-routing`을 넣기 전에 Vlan10의 IPv6 상태를 자세히 본다.

**C9-06.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ipv6 interface vlan 10
```
- 목적: 라우팅을 켜기 전 Vlan10이 가입한 멀티캐스트 그룹과 RA 관련 줄을 본다.

```
Vlan10 is up, line protocol is up
  IPv6 is enabled, link-local address is FE80::1
  No Virtual link-local address(es):
  Global unicast address(es):
    2001:DB8:20:10::1, subnet is 2001:DB8:20:10::/64
  Joined group address(es):
    FF02::1
    FF02::1:FF00:1
  MTU is 1500 bytes
  ICMP error messages limited to one every 100 milliseconds
  ICMP redirects are enabled
  ICMP unreachables are sent
  ND DAD is enabled, number of DAD attempts: 1
  ND reachable time is 30000 milliseconds (using 30000)
```

`Global unicast address(es):` 아래 줄은 전역 주소와 그 접두사 `2001:DB8:20:10::/64`이다. `Joined group address(es):`는 이 인터페이스가 받는 멀티캐스트 주소이다. `FF02::1`은 링크의 모든 노드 그룹이다. `FF02::1:FF00:1`은 주소 끝 24비트(`00:0001`)로 만든 요청 노드 멀티캐스트 그룹으로, 9.4의 이웃 요청이 이 주소로 온다. `FE80::1`과 `2001:DB8:20:10::1`은 끝 24비트가 같아 그룹 하나를 함께 쓴다. 모든 라우터 그룹 `FF02::2`가 없고 RA에 관한 줄도 없다. 이 SVI는 아직 라우터로 동작하지 않는다.

6. IPv6 라우팅을 켜고 같은 명령으로 다시 본다.

**C9-07.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# ipv6 unicast-routing
HQ-D1(config)# end
HQ-D1# show ipv6 interface vlan 10
```
- 목적: `ipv6 unicast-routing` 뒤에 바뀐 줄을 찾는다.

```
Vlan10 is up, line protocol is up
  IPv6 is enabled, link-local address is FE80::1
  No Virtual link-local address(es):
  Global unicast address(es):
    2001:DB8:20:10::1, subnet is 2001:DB8:20:10::/64
  Joined group address(es):
    FF02::1
    FF02::2
    FF02::1:FF00:1
  MTU is 1500 bytes
  ICMP error messages limited to one every 100 milliseconds
  ICMP redirects are enabled
  ICMP unreachables are sent
  ND DAD is enabled, number of DAD attempts: 1
  ND reachable time is 30000 milliseconds (using 30000)
  ND advertised reachable time is 0 (unspecified)
  ND advertised retransmit interval is 0 (unspecified)
  ND router advertisements are sent every 200 seconds
  ND router advertisements live for 1800 seconds
  ND advertised default router preference is Medium
  Hosts use stateless autoconfig for addresses.
```

바뀐 곳은 두 군데이다. 가입 그룹에 `FF02::2`(모든 라우터)가 더해졌다. 아래에 `ND router advertisements are sent every 200 seconds`부터 여섯 줄이 생겼다. 이 SVI가 200초마다 RA를 보내고 RA를 받은 PC는 이 라우터를 1800초 동안 기본 라우터로 쓴다는 뜻이다. 마지막 줄 `Hosts use stateless autoconfig for addresses.`는 RA에서 PC에게 SLAAC로 주소를 만들라고 알린다는 표시이다. 9.5에서 PC가 이 RA를 받아 주소를 만든다.

**C9-08.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ipv6 route
```
- 목적: IPv6 라우팅 표에 세 SVI의 연결 경로가 생겼는지 확인한다.

```
IPv6 Routing Table - default - 7 entries
Codes: C - Connected, L - Local, S - Static, U - Per-user Static route
       B - BGP, R - RIP, D - EIGRP, EX - EIGRP external, ND - ND Default
       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2
C   2001:DB8:20:10::/64 [0/0]
     via Vlan10, directly connected
L   2001:DB8:20:10::1/128 [0/0]
     via Vlan10, receive
C   2001:DB8:20:20::/64 [0/0]
     via Vlan20, directly connected
L   2001:DB8:20:20::1/128 [0/0]
     via Vlan20, receive
C   2001:DB8:20:30::/64 [0/0]
     via Vlan30, directly connected
L   2001:DB8:20:30::1/128 [0/0]
     via Vlan30, receive
L   FF00::/8 [0/0]
     via Null0, receive
```

IPv4의 `show ip route`와 같이 `C`(연결)·`L`(로컬) 경로가 SVI마다 한 쌍씩 있다. `L` 경로는 SVI 자신의 주소를 가리키는 `/128`이다. IPv4의 `/32`에 해당한다. 경로마다 둘째 줄 `via`에 나가는 인터페이스가 있다. 마지막 `L FF00::/8`은 멀티캐스트 범위 전체를 장비 자신이 받는다는 항목이다. IPv4 라우팅 표(`show ip route`)는 바뀌지 않았다. 두 표는 따로 있다.

#### 결과가 다를 때

- `ipv6 address ... link-local`에서 오류가 난다: 링크 로컬 주소 뒤에 `/64`를 붙였는지 본다. `link-local`은 주소만 받는다.
- `show ipv6 interface brief`에 자동 링크 로컬(`FE80::...FF:FE...`)이 남아 있다: 그 SVI에서 `ipv6 address fe80::1 link-local`이 빠졌다. 채점에서는 그 VLAN의 「링크 로컬 FE80::1과 전역 주소」 항목이 실패한다.
- C9-07 뒤에도 `FF02::2`와 RA 줄이 없다: `show running-config | include ipv6 unicast-routing`으로 전역 설정이 있는지 확인한다. 인터페이스 설정 모드에서 `ipv6 unicast-routing`을 쳐도 전역 설정으로 받아들여지고 프롬프트가 `HQ-D1(config)#`로 바뀐다. 이어서 친 인터페이스 명령은 전역 설정 모드에서 거부되므로 `interface vlan <번호>`로 다시 들어간다.

#### 원상복구

실습 9-2에서 이 상태를 이어 쓴다. 다시 불러온 뒤 이 상태가 필요하면 `examples/ch09/C09-02-HQ-D1.txt`를 `HQ-D1` 콘솔의 특권 EXEC 모드에 붙여 넣는다.

## 9.4 NDP: ARP 없는 이웃 찾기

같은 링크의 장비에 프레임을 보내려면 상대의 MAC 주소를 알아야 한다. IPv4는 이 일을 ARP로 했다(2장). ARP 요청은 브로드캐스트(`ffff.ffff.ffff`)라서 VLAN의 모든 장비가 받아 열어 본다. IPv6는 ARP를 쓰지 않는다. 같은 일을 ICMPv6 메시지로 하는 NDP(Neighbor Discovery Protocol, 이웃 탐색 프로토콜)가 맡는다[4]. NDP는 이웃의 MAC 주소 찾기, 링크의 라우터와 접두사 알아내기, 주소 중복 확인을 한 프로토콜 안에서 한다.

**표 9-4.** 이 장에서 쓰는 NDP 메시지(RFC 4861[4]).

| 메시지 | ICMPv6 유형 | 보내는 쪽 → 목적지 주소 | 쓰임 | NetSim 시뮬레이션 기록 |
|---|---|---|---|---|
| RS(Router Solicitation, 라우터 요청) | 133 | 호스트 → `ff02::2`(모든 라우터) | 링크의 라우터에게 RA를 즉시 보내 달라고 요청 | 없음 |
| RA(Router Advertisement, 라우터 광고) | 134 | 라우터의 링크 로컬 → `ff02::1`(모든 노드) | 접두사, 기본 라우터로 써도 되는 시간, 주소 구성 방법을 알림. 주기적으로, 그리고 RS에 응답해 보냄 | 없음 |
| NS(Neighbor Solicitation, 이웃 요청) | 135 | 찾는 쪽 → 대상 주소의 요청 노드 멀티캐스트 | 대상 IPv6 주소의 MAC 주소를 물음. ARP 요청에 해당 | `ND` 이벤트 |
| NA(Neighbor Advertisement, 이웃 광고) | 136 | 대상 → NS를 보낸 쪽(유니캐스트) | 자기 MAC 주소를 알림. ARP 응답에 해당 | `ND` 이벤트 |

NS가 ARP 요청과 다른 점은 목적지이다. NS는 VLAN의 모든 장비 대신 대상 주소로 정해지는 요청 노드 멀티캐스트 주소로 간다. 요청 노드 멀티캐스트 주소는 `ff02::1:ff`에 대상 주소의 끝 24비트를 붙인 값이다. `2001:db8:20:30::1`을 찾는 NS의 목적지는 `ff02::1:ff00:1`이다. IPv6 멀티캐스트를 이더넷으로 보낼 때 목적지 MAC은 `33:33` 뒤에 IPv6 주소의 끝 32비트를 붙여 만든다[8]. `ff02::1:ff00:1`이면 `3333.ff00.0001`이다. 끝 24비트가 같은 주소를 가진 장비만 이 그룹에 가입해 있으므로, 나머지 장비는 NIC에서 프레임을 걸러 버린다.

![도식 9-4](images/ch09/diagram-09-04.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-04.mmd -->

**도식 9-4.** ARP와 NDP의 주소 찾기. 요청의 목적지가 브로드캐스트에서 요청 노드 멀티캐스트로 바뀌었다. 응답은 둘 다 유니캐스트이다.

NS와 NA로 알아낸 IPv6 주소와 MAC 주소의 짝은 ND 캐시(neighbor cache, 이웃 캐시)에 들어간다. IPv4의 ARP 표에 해당한다. Cisco IOS에서는 `show ipv6 neighbors`로 보고 `clear ipv6 neighbors`로 비운다. ARP 표와 ND 캐시는 서로 다른 표이다.

### 실습 9-2. ARP와 NS·NA 비교 (약 10분)

- 목표: 같은 링크(VLAN 30)에서 FS1이 게이트웨이를 찾는 ARP와 NS·NA를 시뮬레이션 이벤트로 비교하고 `HQ-D1`의 ND 캐시를 읽는다.
- 랩: 실습 9-1에 이어서

1. FS1 창을 열고 「데스크톱」 탭에서 「IPv6 고정」을 고른다. 「IPv6 주소/접두사」 칸에 `2001:db8:20:30::10/64`, 「IPv6 게이트웨이」 칸에 `fe80::1`을 넣고 「적용」을 누른다. IPv4 칸은 바꾸지 않는다.

**C9-09.** FS1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: FS1의 IPv6 설정을 확인한다. `ipv6config`는 NetSim PC·서버의 IPv6 전용 명령이다(9.7).

```
FastEthernet0 Connection:(default port)

   Autoconfiguration...............: Disabled
   Link-local IPv6 Address.........: FE80::29A:2BFF:FE06:7C01
   IPv6 Address....................: 2001:DB8:20:30::10/64
   Default Gateway.................: FE80::1
```

`Autoconfiguration`이 `Disabled`이면 고정 주소이다. 링크 로컬 주소는 넣지 않았는데도 생겨 있다. IPv6를 켜면 모든 인터페이스에 링크 로컬 주소가 생긴다(9.2). 게이트웨이는 넣은 `FE80::1`이다.

**C9-10.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ipv6 neighbors
```
- 목적: 사전 확인. `HQ-D1`의 ND 캐시가 비어 있는지 본다.

```
IPv6 Address                              Age Link-layer Addr State Interface
```

머리글만 있고 항목이 없다. 칸은 차례로 IPv6 주소, 마지막 확인 뒤 지난 시간(분), MAC 주소, 상태, 인터페이스이다.

2. 상단의 「시뮬레이션」을 눌러 이벤트 창을 연다. 먼저 IPv4로 게이트웨이를 찾는다.

**C9-11.** FS1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.30.1
```
- 목적: 같은 VLAN의 게이트웨이(`HQ-D1` Vlan30)로 IPv4 에코 요청 하나를 보내고 ARP 이벤트를 남긴다.

```
Reply from 10.20.30.1: bytes=32 time<1ms TTL=255
```

이벤트는 13개이다. 2~8번이 ARP이다. 2번 줄을 누른다.

```
ARP 2번 · 0.002초
FS1 Fa0 → HQ-A2 Fa0/14
ARP 요청 10.20.30.1의 MAC 주소?
들어온 계층
L2 Ethernet II 출발 MAC 009a.2b06.7c01 · 목적지 MAC ffff.ffff.ffff · 유형 ARP
L3 ARP ARP 요청 · 보낸 쪽 10.20.30.10 (009a.2b06.7c01) · 대상 10.20.30.1 (0000.0000.0000)
```

2장에서 본 ARP 요청이다. 목적지 MAC이 브로드캐스트 `ffff.ffff.ffff`이다. `HQ-A2`는 VLAN 30의 다른 포트(Fa0/13, Gi0/1)로 플러딩한다.

3. 이벤트 창의 「지우기」를 누르고 같은 게이트웨이에 IPv6로 ping을 보낸다.

**C9-12.** FS1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 2001:db8:20:30::1
```
- 목적: IPv6 에코 요청 하나를 보내고 NS·NA 이벤트를 남긴다. 대상은 Vlan30의 전역 주소이다.

```
Reply from 2001:DB8:20:30::1: time<1ms
```

IPv6 ping의 응답 줄에는 `TTL` 칸이 없다. 이벤트 목록은 다음과 같다.

```
1     0.001     -          FS1        ICMPv6 생성  | ICMPv6 에코 요청 2001:DB8:20:30::10 → 2001:DB8:20:30::1
2     0.002     FS1        HQ-A2      ND 플러딩  | NS 2001:DB8:20:30::1의 MAC 주소?
3     0.003     HQ-A2      PC30-2     ND 버림  | NS 2001:DB8:20:30::1의 MAC 주소?
4     0.003     HQ-A2      HQ-D1      ND 전달  | NS 2001:DB8:20:30::1의 MAC 주소?
5     0.004     HQ-D1      HQ-A1      ND 플러딩  | NS 2001:DB8:20:30::1의 MAC 주소?
6     0.005     HQ-A1      PC30-1     ND 버림  | NS 2001:DB8:20:30::1의 MAC 주소?
7     0.006     HQ-D1      HQ-A2      ND 전달  | NA 2001:DB8:20:30::1 = 009a.1e00.a382
8     0.007     HQ-A2      FS1        ND 수신  | NA 2001:DB8:20:30::1 = 009a.1e00.a382
```

![화면 9-2](images/ch09/screen-09-02.png)

**화면 9-2.** FS1 → `2001:db8:20:30::1` IPv6 ping의 이벤트 목록. 2~8번이 `ND`, 나머지가 `ICMPv6`이다.
<!-- 촬영: na-09a, HQ-D1 설정과 FS1 IPv6 고정 적용, FS1에서 ping -n 1 10.20.30.1을 먼저 보냄, 시뮬레이션 켬, ping -n 1 2001:db8:20:30::1, 재생 끝. shots/ch09.json 09-02 -->

이벤트 수(13개)와 지나는 장비가 C9-11의 ARP와 같다. 종류 칸만 `ARP`에서 `ND`로 바뀌었다. 1번 줄을 눌러 FS1의 판단을 본다.

```
ICMPv6 1번 · 0.001초
FS1 (장비 안)
ICMPv6 에코 요청 2001:DB8:20:30::10 → 2001:DB8:20:30::1
장비 안 결정
1. 패킷 생성: ICMPv6 에코 요청 2001:DB8:20:30::10 → 2001:DB8:20:30::1
2. 목적지 2001:DB8:20:30::1: 같은 네트워크 → 직접 보냄 (Fa0)
3. ND 캐시에 2001:DB8:20:30::1 없음 → 이웃 요청(NS) 멀티캐스트
```

결정 2는 목적지가 FS1의 `/64` 안에 있다는 판단이다. 결정 3이 ARP를 대신하는 단계이다. IPv4라면 「ARP 표에 없음 → ARP 요청 브로드캐스트」였을 자리이다. 2번 줄을 누른다.

```
ND 2번 · 0.002초
FS1 Fa0 → HQ-A2 Fa0/14
NS 2001:DB8:20:30::1의 MAC 주소?
들어온 계층
L2 Ethernet II 출발 MAC 009a.2b06.7c01 · 목적지 MAC 3333.ff00.0001 · 유형 IPv6
L3 IPv6 출발 2001:DB8:20:30::10 · 목적지 FF02::1:FF00:1 (요청 노드 멀티캐스트) · 홉 제한 255
L4 ICMPv6 이웃 요청(NS) · 대상 2001:DB8:20:30::1
장비 안 결정
1. 멀티캐스트 → VLAN 30의 다른 포트로 플러딩 (Fa0/13, Gi0/1)
```

![화면 9-3](images/ch09/screen-09-03.png)

**화면 9-3.** NS 이벤트(2번)의 상세. 목적지 MAC `3333.ff00.0001`, 목적지 주소 `FF02::1:FF00:1`, 대상 `2001:DB8:20:30::1`이다.
<!-- 촬영: 화면 9-2와 같은 상태, 2번 줄 상세. shots/ch09.json 09-03 -->

L2 목적지 MAC이 `ffff.ffff.ffff` 대신 `3333.ff00.0001`이다. L3 목적지는 대상 `2001:DB8:20:30::1`의 끝 24비트로 만든 요청 노드 멀티캐스트 `FF02::1:FF00:1`이다. 출발 주소는 NS를 보내게 만든 에코 요청의 출발 주소, 곧 FS1의 전역 주소 `2001:DB8:20:30::10`이다. RFC 4861은 그 패킷의 출발 주소가 NS를 내보내는 인터페이스의 주소이면 그 주소를 NS의 출발 주소로 쓰도록 권한다[4]. `홉 제한 255`는 IPv4의 TTL에 해당하는 칸이다. RFC 4861은 NDP 메시지의 홉 제한이 255가 아니면 받는 쪽이 버리도록 정한다[4]. 라우터를 하나라도 지나면 값이 줄어드므로, 다른 링크에서 꾸며 보낸 NDP 메시지를 막는다.

장비 안 결정이 「멀티캐스트 → 플러딩」이다. 스위치는 이 멀티캐스트 프레임을 브로드캐스트와 같이 VLAN 30의 모든 포트로 보낸다. 3번·6번 이벤트에서 PC30-2와 PC30-1이 버리고 4번에서 `HQ-D1`이 응답한다. 4번 줄의 나간 계층이 NA이다.

```
L2 Ethernet II 출발 MAC 009a.1e00.a382 · 목적지 MAC 009a.2b06.7c01 · 802.1Q 태그 VLAN 30 · 유형 IPv6
L3 IPv6 출발 2001:DB8:20:30::1 · 목적지 2001:DB8:20:30::10 · 홉 제한 255
L4 ICMPv6 이웃 광고(NA) · 대상 2001:DB8:20:30::1 · 링크 계층 주소 009a.1e00.a382
```

NA는 NS의 출발 주소(FS1의 `2001:DB8:20:30::10`)로 가는 유니캐스트이다. `링크 계층 주소 009a.1e00.a382`가 찾던 MAC 주소이고 C9-11의 ARP 응답 `10.20.30.1 = 009a.1e00.a382`와 같은 값이다. Vlan30 SVI 하나가 IPv4와 IPv6에 같은 MAC으로 응답했다. 8번에서 FS1이 NA를 받은 뒤 9번부터 에코 요청이 이 MAC으로 간다. 「시뮬레이션」을 다시 눌러 끈다.

4. `HQ-D1`의 ND 캐시와 ARP 표를 본다.

**C9-13.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ipv6 neighbors
HQ-D1# show ip arp
```
- 목적: NS를 받은 `HQ-D1`에 FS1의 항목이 생겼는지, ARP 표와 따로 있는지 본다.

```
HQ-D1#show ipv6 neighbors
IPv6 Address                              Age Link-layer Addr State Interface
FE80::29A:2BFF:FE06:7C01                    0 009a.2b06.7c01  REACH Vl30
2001:DB8:20:30::10                          0 009a.2b06.7c01  REACH Vl30
HQ-D1#show ip arp
Protocol  Address          Age (min)  Hardware Addr   Type   Interface
...
Internet  10.20.30.10      0          009a.2b06.7c01  ARPA   Vlan30
...
```

ND 캐시에 FS1의 주소 두 개(링크 로컬과 전역)가 같은 MAC `009a.2b06.7c01`로 있다. `State`의 `REACH`(reachable)는 최근에 상대가 응답해 도달할 수 있다고 확인된 상태이다. ARP 표에는 C9-11에서 생긴 `10.20.30.10` 항목이 따로 있다. 같은 FS1이 두 표에 한 번씩 들어 있다. 채점의 「HQ-D1 IPv6 이웃 표에 FS1」은 `2001:DB8:20:30::10` 줄을 본다.

**C9-14.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# clear ipv6 neighbors
HQ-D1# show ipv6 neighbors
```
- 목적: ND 캐시를 비우고 확인한다.

```
IPv6 Address                              Age Link-layer Addr State Interface
```

**C9-15.** FS1 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:30::1
```
- 목적: FS1이 다시 IPv6 패킷을 보낸다.

```
Reply from 2001:DB8:20:30::1: time<1ms
Reply from 2001:DB8:20:30::1: time<1ms
Reply from 2001:DB8:20:30::1: time<1ms
Reply from 2001:DB8:20:30::1: time<1ms
```

**C9-16.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ipv6 neighbors
```
- 목적: 비웠던 ND 캐시에 항목이 다시 생겼는지 본다.

```
IPv6 Address                              Age Link-layer Addr State Interface
FE80::29A:2BFF:FE06:7C01                    0 009a.2b06.7c01  REACH Vl30
2001:DB8:20:30::10                          0 009a.2b06.7c01  REACH Vl30
```

FS1의 두 항목이 다시 생겼다. ND 캐시는 통신이 있으면 다시 채워지므로 `clear ipv6 neighbors`는 잘못 배운 항목을 지울 때 쓴다. NetSim은 FS1이 보낸 패킷을 받을 때 FS1의 항목을 `HQ-D1`에 다시 넣는다. 실제 장비는 응답을 보내려는 `HQ-D1`이 FS1에 NS를 보내고 NA를 받아 항목을 만든다(9.7).

#### 결과가 다를 때

- C9-12에서 ND 이벤트가 없다: FS1의 ND 캐시에 이미 항목이 있다. 같은 ping을 시뮬레이션 모드 전에 보냈다면 랩을 다시 불러와 실습 9-1부터 한다.
- FS1의 IPv6 ping이 `PING: transmit failed. General failure.`이다: FS1의 IPv6가 꺼져 있다. 「데스크톱」 탭에서 「IPv6 고정」이 골라져 있는지, 「적용」을 눌렀는지 `ipv6config`로 확인한다.
- FS1의 IPv6 ping이 시간 초과이다: C9-05에서 Vlan30에 `2001:DB8:20:30::1`이 있는지, FS1의 접두사가 `/64`인지 본다. 접두사를 `/48` 등으로 잘못 넣으면 채점의 「FS1 고정 IPv6 주소와 게이트웨이」가 실패한다.

#### 원상복구

실습 9-3에서 이 상태를 이어 쓴다.

## 9.5 SLAAC와 EUI-64

SLAAC(Stateless Address Autoconfiguration, 상태 비저장 주소 자동 구성)는 호스트가 라우터 광고의 접두사와 자기 인터페이스 ID를 합쳐 주소를 스스로 만드는 방식이다[5]. 주소를 나눠 주는 서버가 없고 어느 호스트가 어느 주소를 쓰는지 기록하는 곳도 없어서 「상태 비저장」이라고 부른다. 과정은 다음 순서이다.

1. 호스트는 IPv6를 켜면 `fe80::/64`에 자기 인터페이스 ID를 붙여 링크 로컬 주소를 만든다. 같은 주소를 쓰는 장비가 링크에 없는지 NS로 확인한다(DAD, Duplicate Address Detection).
2. 호스트는 RS를 모든 라우터 그룹 `ff02::2`로 보낸다. 다음 주기의 RA를 기다리지 않고 즉시 받기 위해서이다.
3. 라우터는 RA를 보낸다. RA의 출발 주소는 라우터 인터페이스의 링크 로컬 주소이다[4]. RA에는 그 링크의 접두사(`2001:db8:20:10::/64`)와 「이 접두사로 주소를 스스로 만들어도 된다」는 표시가 들어 있다.
4. 호스트는 접두사 64비트 뒤에 자기 인터페이스 ID 64비트를 붙여 전역 주소를 만들고 RA를 보낸 라우터의 링크 로컬 주소를 기본 게이트웨이로 쓴다.

![도식 9-5](images/ch09/diagram-09-05.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-05.mmd -->

**도식 9-5.** SLAAC에서 RS·RA가 오가는 순서. NetSim은 RS·RA를 즉시 계산하고 시뮬레이션 이벤트로 남기지 않는다.

게이트웨이가 링크 로컬 주소인 이유가 3번에 있다. 호스트는 RA의 출발 주소를 게이트웨이로 기억하는데, RA는 늘 링크 로컬 주소에서 나온다. `HQ-D1`의 SVI 링크 로컬을 `fe80::1`로 정했으므로(C9-04) 모든 VLAN의 PC가 게이트웨이를 `fe80::1`로 갖는다. 링크 로컬이 다른 링크로 넘어가지 않으므로 PC는 같은 `fe80::1`을 자기 VLAN의 SVI로만 찾는다.

주소를 나눠 주는 서버가 필요하면 DHCPv6를 쓴다[9]. RA의 플래그로 호스트에게 DHCPv6를 쓰라고 알릴 수 있다. NetSim에는 DHCPv6가 없다(9.7).

인터페이스 ID를 만드는 방법 가운데 하나가 EUI-64이다. RFC 4291 부록 A는 48비트 MAC 주소로 64비트 인터페이스 ID를 만드는 방법을 다음과 같이 정한다[2].

1. MAC 주소를 앞 24비트(제조사 번호)와 뒤 24비트로 나눈다.
2. 가운데에 16비트 `FFFE`를 넣어 64비트로 만든다.
3. 첫 바이트의 왼쪽에서 7번째 비트(U/L 비트, 값 `0x02`)를 반전한다.

U/L 비트는 MAC 주소가 제조사가 정한 전역 고유 주소인지(0) 관리자가 정한 로컬 주소인지(1)를 나타낸다. 수정 EUI-64는 이 비트의 뜻을 뒤집어 전역 고유일 때 1이 되게 한다. 첫 바이트가 `00`이면 `02`, `02`면 `00`, `0C`이면 `0E`가 된다.

![도식 9-6](images/ch09/diagram-09-06.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-06.mmd -->

**도식 9-6.** PC10-1의 MAC `00-EE-D9-F1-B8-01`에서 EUI-64 인터페이스 ID와 SLAAC 주소를 만드는 단계.

라우터 쪽에서는 `ipv6 address <접두사>/64 eui-64`로 접두사만 주고 인터페이스 ID를 EUI-64로 채우게 할 수 있다. 실습 9-5의 EAST Gi0/0이 이 방식을 쓴다.

### 실습 9-3. SLAAC로 PC 주소 받기 (약 10분)

- 목표: 부서 PC를 IPv6 자동(SLAAC)으로 바꾸고 받은 주소의 인터페이스 ID를 물리 주소에서 EUI-64로 계산해 맞춘다. RA가 없을 때의 증상도 본다.
- 랩: 실습 9-2에 이어서

1. PC10-1 창을 열고 「데스크톱」 탭에서 「IPv6 자동(SLAAC)」을 고른 뒤 「적용」을 누른다. IPv4 칸은 바꾸지 않는다.

![화면 9-4](images/ch09/screen-09-04.png)

**화면 9-4.** PC10-1의 「데스크톱」 탭. 「IPv6 자동(SLAAC)」을 적용하자 「IPv6 주소/접두사」와 「IPv6 게이트웨이」 칸에 받은 값이 회색(읽기 전용)으로 채워졌다.
<!-- 촬영: na-09a, HQ-D1 설정·FS1 고정·PC10-1 IPv6 자동 적용 뒤 PC10-1 데스크톱 탭. shots/ch09.json 09-04 -->

**C9-17.** PC10-1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: SLAAC로 받은 주소와 게이트웨이를 확인한다.

```
FastEthernet0 Connection:(default port)

   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::2EE:D9FF:FEF1:B801
   IPv6 Address....................: 2001:DB8:20:10:2EE:D9FF:FEF1:B801/64
   Default Gateway.................: FE80::1
```

`Autoconfiguration`이 `Enabled`이다. `IPv6 Address`의 앞 네 묶음 `2001:DB8:20:10`은 Vlan10의 RA가 알린 접두사이다. 뒤 네 묶음 `2EE:D9FF:FEF1:B801`이 PC10-1의 인터페이스 ID이고 링크 로컬 주소의 뒤 네 묶음과 같다. `Default Gateway`는 RA를 보낸 Vlan10 SVI의 링크 로컬 `FE80::1`이다. 채점의 「PC10-1 SLAAC(EUI-64) 주소」는 이 줄에서 접두사와 가운데 `FF:FE`를 본다.

**C9-18.** PC10-1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 물리 주소(MAC)를 확인하고 IPv4·IPv6 설정이 한 화면에 함께 있는 것을 본다.

```
FastEthernet0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   Physical Address................: 00-EE-D9-F1-B8-01
   Link-local IPv6 Address.........: FE80::2EE:D9FF:FEF1:B801
   IPv6 Address....................: 2001:DB8:20:10:2EE:D9FF:FEF1:B801
   IPv4 Address....................: 10.20.10.21
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: FE80::1
                                     10.20.10.1
...
```

![화면 9-5](images/ch09/screen-09-05.png)

**화면 9-5.** PC10-1의 `ipv6config`와 `ipconfig /all`. 물리 주소 `00-EE-D9-F1-B8-01`과 인터페이스 ID `2EE:D9FF:FEF1:B801`을 비교한다.
<!-- 촬영: 화면 9-4와 같은 상태, PC10-1 명령 프롬프트에서 ipv6config, ipconfig /all. shots/ch09.json 09-05 -->

`Default Gateway` 칸이 두 줄이다. 위가 IPv6 게이트웨이, 아래가 IPv4 게이트웨이이다. 물리 주소로 인터페이스 ID를 계산하면 표 9-5와 같다.

**표 9-5.** PC10-1의 EUI-64 계산(파이썬 `ipaddress`로 검산, NetSim 출력과 같음).

| 단계 | 값 |
|---|---|
| 물리 주소 | `00-EE-D9-F1-B8-01` |
| 앞 24비트 \| 뒤 24비트 | `00EED9` \| `F1B801` |
| 가운데에 `FFFE` | `00EE:D9FF:FEF1:B801` |
| 첫 바이트 `00`(2진 `0000 0000`)의 7번째 비트 반전 | `02`(2진 `0000 0010`) |
| 인터페이스 ID | `02EE:D9FF:FEF1:B801` |
| 앞 0 생략 | `2EE:D9FF:FEF1:B801` |
| SLAAC 주소(접두사 `2001:DB8:20:10::/64`) | `2001:DB8:20:10:2EE:D9FF:FEF1:B801` |

계산한 값이 C9-17의 주소와 같다. PC10-1의 인터페이스 ID는 MAC 주소에서 나왔다. 링크 로컬 주소도 같은 인터페이스 ID를 `fe80::/64` 뒤에 붙인 값이다.

2. RA가 없으면 어떻게 되는지 본다. `HQ-D1`에서 IPv6 라우팅을 잠시 끈다.

**C9-19.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# no ipv6 unicast-routing
HQ-D1(config)# end
```
- 목적: 한 가지 변경. IPv6 라우팅을 끄면 RA도 멈춘다(9.3).

**C9-20.** PC10-1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: RA가 없을 때 SLAAC PC의 상태를 본다.

```
FastEthernet0 Connection:(default port)

   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::2EE:D9FF:FEF1:B801
   IPv6 Address....................: ::
   Default Gateway.................: ::

   No router advertisement received.
```

링크 로컬 주소는 남아 있다. 링크 로컬은 라우터 없이 PC가 만들기 때문이다. 전역 주소와 게이트웨이는 미지정 주소 `::`이고 마지막 줄 `No router advertisement received.`가 원인을 알린다. SVI에 주소를 다 넣었는데 PC가 접두사를 받지 못하면 `ipv6 unicast-routing`부터 확인한다. 이 상태에서 채점하면 `ipv6 unicast-routing`, PC의 SLAAC 주소와 게이트웨이, 부서 PC가 보내는 IPv6 ping 항목이 실패해 8/18점이다. 같은 VLAN의 PC30-2 → FS1도 실패한다. PC30-2에 전역 주소가 없기 때문이다. 고정 주소를 쓰는 FS1의 ping은 성공한다.

**C9-21.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# ipv6 unicast-routing
HQ-D1(config)# end
```
- 목적: 원상복구. IPv6 라우팅을 다시 켠다.

**C9-22.** PC10-1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: 상태 확인. RA를 다시 받아 주소와 게이트웨이가 돌아왔는지 본다.

```
   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::2EE:D9FF:FEF1:B801
   IPv6 Address....................: 2001:DB8:20:10:2EE:D9FF:FEF1:B801/64
   Default Gateway.................: FE80::1
```

인터페이스 ID가 MAC에서 나오므로 다시 만든 주소도 C9-17과 같다.

3. PC20-1, PC30-1, PC10-2, PC20-2, PC30-2도 각 창의 「데스크톱」 탭에서 「IPv6 자동(SLAAC)」을 고르고 「적용」을 누른다.

**C9-23.** PC30-1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: 다른 VLAN의 PC가 자기 VLAN의 접두사와 같은 게이트웨이 주소를 받았는지 확인한다.

```
   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::222:27FF:FE2B:3A01
   IPv6 Address....................: 2001:DB8:20:30:222:27FF:FE2B:3A01/64
   Default Gateway.................: FE80::1
```

접두사는 VLAN 30의 `2001:DB8:20:30`이고 게이트웨이는 PC10-1과 같은 `FE80::1`이다. 같은 `FE80::1`이지만 PC30-1에게는 Vlan30 SVI, PC10-1에게는 Vlan10 SVI이다. PC30-1의 물리 주소 `00-22-27-2B-3A-01`로 계산한 인터페이스 ID `0222:27FF:FE2B:3A01`도 출력과 같다.

#### 결과가 다를 때

- `IPv6 Address`가 `::`이고 `No router advertisement received.`가 보인다: `HQ-D1`의 `ipv6 unicast-routing`(C9-19의 상태), 그 VLAN SVI의 전역 주소가 `/64`인지 차례로 본다. NetSim의 SVI는 접두사 길이가 `/64`인 주소만 RA로 알린다.
- `Autoconfiguration`이 `Disabled`이다: 「데스크톱」 탭에서 「IPv6 고정」이 골라져 있다. 「IPv6 자동(SLAAC)」을 고르고 「적용」을 누른다.
- `IPv6 is disabled on this interface.`가 나온다: 「IPv6 끔」 상태이다. 채점에서는 그 PC의 SLAAC 항목과 그 PC에서 시작하는 IPv6 ping이 실패한다.

#### 원상복구

실습 9-4에서 이 상태를 이어 쓴다.

## 9.6 이중 스택 확인

한 인터페이스에 IPv4 주소와 IPv6 주소를 함께 두고 두 프로토콜을 각각 동작시키는 방식을 이중 스택(dual stack)이라고 부른다[10]. `HQ-D1`의 Vlan10에는 `10.20.10.1`과 `2001:db8:20:10::1`이 함께 있고 PC10-1에도 두 주소가 함께 있다. 두 스택은 주소, 라우팅 표(`show ip route`와 `show ipv6 route`), 주소 찾기 표(ARP 표와 ND 캐시)를 따로 쓴다. 목적지 주소가 IPv4이면 IPv4 스택이, IPv6이면 IPv6 스택이 처리한다. 프레임을 나르는 이더넷과 스위치, VLAN, 트렁크는 두 스택이 함께 쓴다.

IPv4만 있는 구간을 IPv6 패킷이 지나가게 하는 터널 방식, IPv6만 쓰는 호스트가 IPv4 서버에 닿게 주소를 바꿔 주는 변환 방식도 있다. 이 책은 이중 스택만 쓴다.

### 실습 9-4. 같은 PC의 IPv4·IPv6 ping 비교 (약 10분)

- 목표: PC10-1에서 FS1로 IPv4와 IPv6 ping을 차례로 보내 ARP와 NS가 따로 일어나는 것을 보고 IPv6를 꺼도 IPv4가 동작하는 것을 확인한 뒤 채점한다.
- 랩: 실습 9-3에 이어서

1. 상단의 「시뮬레이션」을 켠다.

**C9-24.** PC10-1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.30.10
```
- 목적: 다른 VLAN의 FS1로 IPv4 에코 요청 하나를 보낸다.

```
Reply from 10.20.30.10: bytes=32 time<1ms TTL=127
```

이벤트는 16개이다. 앞부분은 다음과 같다.

```
1     0.001     -          PC10-1     ICMP 생성  | ICMP 에코 요청 10.20.10.21 → 10.20.30.10
2     0.002     PC10-1     HQ-A1      ARP 플러딩  | ARP 요청 10.20.10.1의 MAC 주소?
...
7     0.007     HQ-A1      PC10-1     ARP 수신  | ARP 응답 10.20.10.1 = 009a.1e00.a380
8     0.008     PC10-1     HQ-A1      ICMP 전달  | ICMP 에코 요청 10.20.10.21 → 10.20.30.10
```

PC10-1은 목적지가 다른 네트워크라서 게이트웨이 `10.20.10.1`의 MAC을 ARP로 찾았다(2~7번). 8~11번에서 요청이 `HQ-D1`을 지나 FS1에 닿고 12~16번에서 응답이 돌아온다. `HQ-D1`은 실습 9-2에서 FS1의 MAC을 이미 배웠으므로 ARP를 하지 않는다.

2. 이벤트 창의 「지우기」를 누르고 같은 FS1에 IPv6로 보낸다.

**C9-25.** PC10-1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 2001:db8:20:30::10
```
- 목적: 같은 PC, 같은 목적지 장비로 IPv6 에코 요청 하나를 보내고 C9-24와 비교한다.

```
Reply from 2001:DB8:20:30::10: time<1ms
```

이벤트는 16개이다.

```
1     0.001     -          PC10-1     ICMPv6 생성  | ICMPv6 에코 요청 2001:DB8:20:10:2EE:D9FF:FEF1:B801 → 2001:DB8:20:30::10
2     0.002     PC10-1     HQ-A1      ND 플러딩  | NS FE80::1의 MAC 주소?
...
7     0.007     HQ-A1      PC10-1     ND 수신  | NA FE80::1 = 009a.1e00.a380
8     0.008     PC10-1     HQ-A1      ICMPv6 전달  | ICMPv6 에코 요청 2001:DB8:20:10:2EE:D9FF:FEF1:B801 → 2001:DB8:20:30::10
```

![화면 9-6](images/ch09/screen-09-06.png)

**화면 9-6.** PC10-1 → FS1 IPv6 ping의 이벤트 목록(16개). 2~7번이 게이트웨이 `FE80::1`을 찾는 NS·NA이다. 재생이 15단계까지 진행된 상태이다.
<!-- 촬영: na-09a, HQ-D1 설정·FS1 고정·PC10-1 자동 적용, FS1 ping -n 1 10.20.30.1·ping -n 1 2001:db8:20:30::1과 PC10-1 ping -n 1 10.20.30.10을 먼저 보냄, 시뮬레이션 켬, PC10-1 ping -n 1 2001:db8:20:30::10. shots/ch09.json 09-06 -->

1번 줄의 상세에서 PC10-1의 판단을 본다.

```
장비 안 결정
1. 패킷 생성: ICMPv6 에코 요청 2001:DB8:20:10:2EE:D9FF:FEF1:B801 → 2001:DB8:20:30::10
2. 목적지 2001:DB8:20:30::10: 다른 네트워크 → 기본 게이트웨이 FE80::1로 보냄
3. ND 캐시에 FE80::1 없음 → 이웃 요청(NS) 멀티캐스트
```

PC10-1은 직전의 IPv4 ping에서 게이트웨이 MAC `009a.1e00.a380`을 ARP로 배웠다. 그런데 IPv6 ping에서는 결정 3에서 ND 캐시에 `FE80::1`이 없다며 NS를 다시 보낸다. ARP 표와 ND 캐시가 따로이기 때문이다. NS가 찾는 대상은 RA로 받은 게이트웨이 `FE80::1`이다. NA(6번)의 계층 정보는 다음과 같다.

```
L2 Ethernet II 출발 MAC 009a.1e00.a380 · 목적지 MAC 00ee.d9f1.b801 · 802.1Q 태그 VLAN 10 · 유형 IPv6
L3 IPv6 출발 FE80::1 · 목적지 2001:DB8:20:10:2EE:D9FF:FEF1:B801 · 홉 제한 255
L4 ICMPv6 이웃 광고(NA) · 대상 FE80::1 · 링크 계층 주소 009a.1e00.a380
```

**표 9-6.** 같은 PC에서 FS1로 보낸 IPv4·IPv6 ping의 시뮬레이션 비교(C9-24·C9-25).

| 항목 | IPv4 (`ping -n 1 10.20.30.10`) | IPv6 (`ping -n 1 2001:db8:20:30::10`) |
|---|---|---|
| 이벤트 수 | 16 | 16 |
| PC가 찾은 게이트웨이 | `10.20.10.1` | `FE80::1`(링크 로컬) |
| 주소 찾기 메시지 | ARP 요청·응답(2~7번) | NS·NA(2~7번) |
| 요청의 목적지 MAC | `ffff.ffff.ffff` | `3333.ff00.0001` |
| 찾은 MAC | `009a.1e00.a380` | `009a.1e00.a380` |
| 결과가 들어간 표 | ARP 표 | ND 캐시 |
| 응답 줄 | `TTL=127` | `TTL` 칸 없음 |

찾은 MAC은 같은 Vlan10 SVI의 `009a.1e00.a380`이다. 같은 장비, 같은 MAC을 두 스택이 각자의 방법으로 한 번씩 찾았다. 「시뮬레이션」을 끈다.

3. 다른 VLAN과 같은 VLAN의 PC, FS1에서 IPv6 ping을 보낸다.

**C9-26.** PC20-2 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:30::10
```
- 목적: VLAN 20 → VLAN 30 IPv6 통신을 확인한다.

```
Reply from 2001:DB8:20:30::10: time<1ms
Reply from 2001:DB8:20:30::10: time<1ms
Reply from 2001:DB8:20:30::10: time<1ms
Reply from 2001:DB8:20:30::10: time<1ms

Ping statistics for 2001:DB8:20:30::10:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C9-27.** PC30-2 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:30::10
```
- 목적: 같은 VLAN 30 안의 IPv6 통신을 확인한다. 라우팅 없이 NS·NA만으로 통한다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C9-28.** FS1 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:10::1
```
- 목적: FS1에서 다른 VLAN의 SVI 주소(Vlan10)로 IPv6 ping을 보낸다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

4. 두 스택이 독립인지 확인한다. PC10-1 창의 「데스크톱」 탭에서 「IPv6 끔」을 고르고 「적용」을 누른다.

**C9-29.** PC10-1 명령 프롬프트
```cmd
C:\> ipconfig
C:\> ping 2001:db8:20:30::10
C:\> ping 10.20.30.10
```
- 목적: IPv6를 끈 PC에서 IPv6와 IPv4 통신을 각각 확인한다.

```
C:\>ipconfig

FastEthernet0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   IPv4 Address....................: 10.20.10.21
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
C:\>ping 2001:db8:20:30::10

Pinging 2001:DB8:20:30::10 with 32 bytes of data:

PING: transmit failed. General failure.
C:\>ping 10.20.30.10

Pinging 10.20.30.10 with 32 bytes of data:

Reply from 10.20.30.10: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

`ipconfig`에서 IPv6 줄이 모두 사라지고 IPv4 줄만 남았다. IPv6 ping은 보낼 인터페이스가 없어 `General failure`로 끝난다. IPv4 ping은 네 번 모두 응답이 온다. IPv6 설정을 지워도 IPv4는 영향을 받지 않는다.

5. 「데스크톱」 탭에서 다시 「IPv6 자동(SLAAC)」을 고르고 「적용」을 누른다.

**C9-30.** PC10-1 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: SLAAC 주소가 다시 생겼는지 확인한다.

```
   IPv6 Address....................: 2001:DB8:20:10:2EE:D9FF:FEF1:B801/64
   Default Gateway.................: FE80::1
```

**C9-31.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ipv6 neighbors
```
- 목적: 실습 동안 `HQ-D1`의 ND 캐시에 생긴 항목을 본다.

```
IPv6 Address                              Age Link-layer Addr State Interface
FE80::29A:2BFF:FE06:7C01                    0 009a.2b06.7c01  REACH Vl30
2001:DB8:20:30::10                          0 009a.2b06.7c01  REACH Vl30
FE80::2EE:D9FF:FEF1:B801                    0 00ee.d9f1.b801  REACH Vl10
2001:DB8:20:10:2EE:D9FF:FEF1:B801           0 00ee.d9f1.b801  REACH Vl10
FE80::206:95FF:FE45:6601                    0 0006.9545.6601  REACH Vl20
2001:DB8:20:20:206:95FF:FE45:6601           0 0006.9545.6601  REACH Vl20
```

FS1(Vl30), PC10-1(Vl10), PC20-2(Vl20)의 항목이 있다. 모두 `HQ-D1`을 거쳐 VLAN을 넘은 장비이다. 같은 VLAN 안에서만 통신한 PC30-2의 항목은 없다. C9-27의 패킷은 `HQ-D1`을 지나지 않았다.

6. 상단의 「채점」을 누른다. 15개 항목이 모두 통과하면 `채점 결과 18 / 18점 (100%)`이다.

![화면 9-7](images/ch09/screen-09-07.png)

**화면 9-7.** na-09a 채점 결과 18/18점.
<!-- 촬영: na-09a 정답 적용 뒤 채점. shots/ch09.json 09-07 -->

#### 결과가 다를 때

- C9-25에서 NS 이벤트가 없다: PC10-1이 앞에서 IPv6 통신을 이미 했다. 이벤트 수는 10개로 줄고 1번 결정 3이 `ND 캐시: FE80::1 → 009a.1e00.a380`으로 나온다. 결과는 맞다. NS를 다시 보려면 랩을 다시 불러온다.
- VLAN 사이 IPv6 ping만 실패하고 같은 VLAN은 된다: `HQ-D1`의 `ipv6 unicast-routing`(C9-07), 실패하는 VLAN SVI의 전역 주소(C9-05)를 확인한다.
- 채점에서 「PC10-2 IPv6 게이트웨이 FE80::1」만 실패한다: PC10-2를 「IPv6 자동(SLAAC)」으로 바꾸지 않았거나, Vlan10의 링크 로컬이 자동 주소로 남아 게이트웨이가 `FE80::29A:1EFF:FE00:A380`으로 잡혔다.

#### 원상복구

랩을 다시 불러온다. 이 랩의 끝 상태를 이어 쓰는 장은 없다.

### 실습 9-5. 두 사이트의 IPv6 이중 스택과 정적 경로 (약 40분)

- 목표: 본사(WEST)와 부산 물류센터(EAST) 라우터에 IPv6를 올리고 서로 다른 라우터 너머의 IPv6 네트워크로 가는 경로를 정적 경로로 넣어 네 PC 사이 IPv6 통신과 IPv4 통신을 함께 확인한다.
- 랩: `NA 9-2 — IPv6 듀얼 스택과 정적 경로`(na-09b-ipv6)
- 예제: `examples/ch09/`

na-09a는 L3 스위치 한 대가 모든 VLAN에 직접 붙어 있어 연결 경로만으로 충분했다. 라우터가 둘이면 각 라우터는 상대 라우터 너머의 네트워크를 모른다. 그 네트워크로 가는 경로를 관리자가 직접 넣는 것이 정적 경로이다. 이 실습은 IPv6 정적 경로를 과제대로 따라 입력하고 라우팅 표의 `S` 줄만 읽는다. 정적 경로와 기본 경로의 원리는 NB 1장에서 다룬다.

![도식 9-7](images/ch09/diagram-09-07.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-07.mmd -->

**도식 9-7.** na-09b의 구성과 IPv6 주소. 연결 구간은 `2001:db8:ff::/64`이다.

**표 9-7.** na-09b의 IPv6 주소(과제 창 기준). IPv4는 이미 설정되어 있다.

| 장비 | 인터페이스 | IPv6 주소 | 링크 로컬 | IPv4(설정됨) |
|---|---|---|---|---|
| WEST | Gi0/0(본사 영업 LAN) | `2001:db8:20:10::1/64` | `fe80::1` | `10.20.10.1/24` |
| WEST | Gi0/1(연결 구간) | `2001:db8:ff::1/64` | 자동 | `10.255.0.1/30` |
| WEST | Lo0(본사 서버 대역) | `2001:db8:20:100::1/64` | 자동 | - |
| EAST | Gi0/1(연결 구간) | `2001:db8:ff::2/64` | 자동 | `10.255.0.2/30` |
| EAST | Gi0/0(부산 영업 LAN) | `2001:db8:30:10::/64` `eui-64` | `fe80::1` | `10.30.10.1/24` |
| PC-W1 | | SLAAC | | `10.20.10.10/24` |
| PC-W2 | | `2001:db8:20:10::50/64`, 게이트웨이 `fe80::1` | | `10.20.10.50/24` |
| PC-E1 | | SLAAC | | `10.30.10.10/24` |
| PC-E2 | | `2001:db8:30:10::99/64`, 게이트웨이 `fe80::1` | | `10.30.10.99/24` |

부산의 사이트 접두사는 `2001:db8:30::/48`이다. 본사 서버 대역 `2001:db8:20:100::/64`은 WEST의 루프백 인터페이스 Lo0으로 대신한다. 서브넷 ID `100`도 VLAN 번호 규칙(9.2)을 따른 값이다.

1. 「실습」에서 `NA 9-2 — IPv6 듀얼 스택과 정적 경로`를 연다. IPv4가 동작하는지 먼저 본다.

**C9-32.** PC-W1 명령 프롬프트
```cmd
C:\> ping 10.30.10.99
```
- 목적: 사전 확인. 본사 PC에서 부산 PC-E2로 IPv4 통신이 되는지 본다.

```
Request timed out.
Request timed out.
Reply from 10.30.10.99: bytes=32 time<1ms TTL=126
Reply from 10.30.10.99: bytes=32 time<1ms TTL=126
```

앞의 두 요청은 WEST와 EAST가 각각 다음 장비의 MAC을 ARP로 찾는 동안 버려졌다(5.2의 C5-19와 같다). `TTL=126`은 라우터 둘을 지났다는 표시이다.

2. WEST에 IPv6를 올린다.

**C9-33.** WEST 콘솔
```ios
WEST> enable
WEST# configure terminal
WEST(config)# ipv6 unicast-routing
WEST(config)# interface GigabitEthernet0/0
WEST(config-if)# ipv6 address fe80::1 link-local
WEST(config-if)# ipv6 address 2001:db8:20:10::1/64
WEST(config-if)# exit
WEST(config)# interface GigabitEthernet0/1
WEST(config-if)# ipv6 address 2001:db8:ff::1/64
WEST(config-if)# exit
WEST(config)# interface Loopback0
WEST(config-if)# ipv6 address 2001:db8:20:100::1/64
WEST(config-if)# end
```
- 목적: IPv6 라우팅을 켜고 표 9-7의 WEST 주소를 넣는다. LAN 쪽 Gi0/0만 링크 로컬을 `fe80::1`로 정한다. `interface Loopback0`은 Lo0이 없으면 새로 만든다.

**C9-34.** WEST 콘솔, 특권 EXEC 모드
```ios
WEST# show ipv6 interface brief
```
- 목적: 세 인터페이스의 IPv6 주소를 확인한다.

```
GigabitEthernet0/0     [up/up]
    FE80::1
    2001:DB8:20:10::1
GigabitEthernet0/1     [up/up]
    FE80::272:F4FF:FE95:BB02
    2001:DB8:FF::1
GigabitEthernet0/2     [administratively down/down]
    unassigned
...
Loopback0              [up/up]
    FE80::272:F4FF:FE95:BB6A
    2001:DB8:20:100::1
```

Gi0/1과 Lo0은 링크 로컬을 정하지 않았으므로 EUI-64로 만든 자동 주소(`FF:FE`가 있는 주소)를 쓴다.

3. EAST에 IPv6를 올린다. LAN 쪽 Gi0/0은 `eui-64`로 인터페이스 ID를 채운다.

**C9-35.** EAST 콘솔
```ios
EAST> enable
EAST# configure terminal
EAST(config)# ipv6 unicast-routing
EAST(config)# interface GigabitEthernet0/0
EAST(config-if)# ipv6 address fe80::1 link-local
EAST(config-if)# ipv6 address 2001:db8:30:10::/64 eui-64
EAST(config-if)# exit
EAST(config)# interface GigabitEthernet0/1
EAST(config-if)# ipv6 address 2001:db8:ff::2/64
EAST(config-if)# end
```
- 목적: EAST의 주소를 넣는다. `eui-64`를 붙이면 주소 자리에는 접두사(`2001:db8:30:10::`)만 쓰고 뒤 64비트는 인터페이스 MAC으로 채운다.

**C9-36.** EAST 콘솔, 특권 EXEC 모드
```ios
EAST# show ipv6 interface brief
EAST# show interfaces GigabitEthernet0/0 | include address
```
- 목적: EUI-64로 만든 Gi0/0의 전역 주소와 MAC 주소를 비교한다.

```
EAST#show ipv6 interface brief
GigabitEthernet0/0     [up/up]
    FE80::1
    2001:DB8:30:10:2B6:BFF:FE4D:3101
GigabitEthernet0/1     [up/up]
    FE80::2B6:BFF:FE4D:3102
    2001:DB8:FF::2
...
EAST#show interfaces GigabitEthernet0/0 | include address
  Hardware is CN Gigabit Ethernet, address is 00b6.0b4d.3101 (bia 00b6.0b4d.3101)
  Internet address is 10.30.10.1/24
```

![화면 9-8](images/ch09/screen-09-08.png)

**화면 9-8.** EAST의 `show ipv6 interface brief`와 Gi0/0의 MAC 주소. Gi0/0 전역 주소의 뒤 네 묶음이 MAC `00b6.0b4d.3101`에서 나왔다.
<!-- 촬영: na-09b 정답 적용 뒤 EAST show ipv6 interface brief, show interfaces GigabitEthernet0/0 | include address. shots/ch09.json 09-08 -->

MAC `00b6.0b4d.3101`을 `00b60b`와 `4d3101`로 나누고 `FFFE`를 넣으면 `00B6:0BFF:FE4D:3101`, 첫 바이트를 반전하면 `02B6:0BFF:FE4D:3101`이다. 앞 0을 생략하면 `2B6:BFF:FE4D:3101`이다. 출력의 `2001:DB8:30:10:2B6:BFF:FE4D:3101`과 같다. 채점의 「EAST Gi0/0 EUI-64 주소」는 Gi0/0 아래 줄의 가운데 `FF:FE`를 본다.

**C9-37.** EAST 콘솔, 특권 EXEC 모드
```ios
EAST# show ipv6 interface GigabitEthernet0/0
```
- 목적: EUI-64 주소의 표시를 자세히 본다.

```
GigabitEthernet0/0 is up, line protocol is up
  IPv6 is enabled, link-local address is FE80::1
  No Virtual link-local address(es):
  Global unicast address(es):
    2001:DB8:30:10:2B6:BFF:FE4D:3101, subnet is 2001:DB8:30:10::/64 [EUI]
  Joined group address(es):
    FF02::1
    FF02::2
    FF02::1:FF00:1
    FF02::1:FF4D:3101
```

전역 주소 줄 끝의 `[EUI]`가 EUI-64로 만든 주소라는 표시이다. 가입 그룹에 요청 노드 그룹이 둘이다. `FF02::1:FF00:1`은 링크 로컬 `FE80::1`의 것이고 `FF02::1:FF4D:3101`은 전역 주소의 끝 24비트 `4D:3101`에서 나왔다.

4. WEST에 부산 LAN으로 가는 정적 경로를 넣는다.

**C9-38.** WEST 콘솔, 특권 EXEC 모드
```ios
WEST# configure terminal
WEST(config)# ipv6 route 2001:db8:30:10::/64 2001:db8:ff::2
WEST(config)# end
WEST# show ipv6 route static
```
- 목적: 「`2001:db8:30:10::/64`로 가는 패킷은 다음 홉 `2001:db8:ff::2`(EAST Gi0/1)로 보낸다」는 경로를 넣고 확인한다. `ipv6 route <목적지 접두사> <다음 홉>` 형식이다.

```
IPv6 Routing Table - default - 8 entries
Codes: C - Connected, L - Local, S - Static, U - Per-user Static route
       B - BGP, R - RIP, D - EIGRP, EX - EIGRP external, ND - ND Default
       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2
S   2001:DB8:30:10::/64 [1/0]
     via 2001:DB8:FF::2
```

`show ipv6 route static`은 라우팅 표에서 `S`(정적) 경로만 보인다. 첫 줄의 `8 entries`는 표 전체의 항목 수이다. `[1/0]`의 1은 정적 경로의 관리 거리이다. 채점의 「WEST → 부산 LAN 정적 경로」는 이 두 줄을 본다.

5. EAST에는 WEST 쪽으로 가는 기본 경로를 넣는다.

**C9-39.** EAST 콘솔, 특권 EXEC 모드
```ios
EAST# configure terminal
EAST(config)# ipv6 route ::/0 2001:db8:ff::1
EAST(config)# end
EAST# show ipv6 route
```
- 목적: 「모르는 목적지는 모두 WEST(`2001:db8:ff::1`)로 보낸다」는 기본 경로를 넣는다. `::/0`은 모든 IPv6 주소를 뜻하는 접두사로, IPv4의 `0.0.0.0/0`에 해당한다.

```
IPv6 Routing Table - default - 6 entries
Codes: C - Connected, L - Local, S - Static, U - Per-user Static route
       B - BGP, R - RIP, D - EIGRP, EX - EIGRP external, ND - ND Default
       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2
S   ::/0 [1/0]
     via 2001:DB8:FF::1
C   2001:DB8:30:10::/64 [0/0]
     via GigabitEthernet0/0, directly connected
L   2001:DB8:30:10:2B6:BFF:FE4D:3101/128 [0/0]
     via GigabitEthernet0/0, receive
C   2001:DB8:FF::/64 [0/0]
     via GigabitEthernet0/1, directly connected
L   2001:DB8:FF::2/128 [0/0]
     via GigabitEthernet0/1, receive
L   FF00::/8 [0/0]
     via Null0, receive
```

EAST는 자기 LAN과 연결 구간만 직접 알고 나머지(본사 LAN, 본사 서버 대역)는 `S ::/0`으로 WEST에 넘긴다. `L` 경로에 EUI-64로 만든 Gi0/0 주소가 `/128`로 있다.

6. PC를 설정한다. PC-W1과 PC-E1은 「데스크톱」 탭에서 「IPv6 자동(SLAAC)」을 적용한다. PC-W2는 「IPv6 고정」으로 `2001:db8:20:10::50/64`와 게이트웨이 `fe80::1`, PC-E2는 `2001:db8:30:10::99/64`와 게이트웨이 `fe80::1`을 넣고 적용한다.

**C9-40.** PC-E1 명령 프롬프트
```cmd
C:\> ipv6config /all
```
- 목적: PC-E1이 EAST의 RA로 부산 접두사를 받았는지 확인한다. `/all`은 물리 주소 줄을 더한다.

```
FastEthernet0 Connection:(default port)

   Physical Address................: 00-BA-4C-29-8E-01
   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::2BA:4CFF:FE29:8E01
   IPv6 Address....................: 2001:DB8:30:10:2BA:4CFF:FE29:8E01/64
   Default Gateway.................: FE80::1
```

EAST Gi0/0의 전역 주소는 EUI-64로 만들었지만 RA가 알리는 것은 접두사 `2001:DB8:30:10::/64`이다. PC-E1은 그 접두사에 자기 인터페이스 ID `2BA:4CFF:FE29:8E01`(물리 주소 `00-BA-4C-29-8E-01`에서 계산)을 붙였다. 게이트웨이는 EAST Gi0/0의 링크 로컬 `FE80::1`이다.

7. 사이트 사이 IPv6 통신을 확인한다.

**C9-41.** PC-W2 명령 프롬프트
```cmd
C:\> ping 2001:db8:30:10::99
```
- 목적: 본사 PC-W2에서 부산 PC-E2로 IPv6 ping을 보낸다. WEST의 정적 경로와 EAST의 기본 경로가 모두 있어야 성공한다.

```
Reply from 2001:DB8:30:10::99: time<1ms
Reply from 2001:DB8:30:10::99: time<1ms
Reply from 2001:DB8:30:10::99: time<1ms
Reply from 2001:DB8:30:10::99: time<1ms
```

첫 요청부터 응답이 온다. 이 경로에도 라우터가 다음 홉의 MAC을 ND로 찾아야 하는 자리가 세 곳(WEST → `2001:db8:ff::2`, EAST → PC-E2, 응답 길의 EAST → `2001:db8:ff::1`) 있다. IPv6 노드는 주소 해석이 끝날 때까지 그 이웃으로 갈 패킷을 작은 대기열에 보관했다가 NA를 받으면 보낸다(RFC 4861 7.2.2)[4]. 그래서 C9-32의 IPv4 ping처럼 첫 요청이 버려지지 않는다.

**C9-42.** PC-W2 명령 프롬프트
```cmd
C:\> tracert 2001:db8:30:10::99
```
- 목적: IPv6 패킷이 지나는 라우터를 확인한다.

```
Tracing route to 2001:DB8:30:10::99 over a maximum of 30 hops: 

  1   0 ms      0 ms      0 ms      2001:DB8:20:10::1
  2   0 ms      0 ms      0 ms      2001:DB8:FF::2
  3   0 ms      0 ms      0 ms      2001:DB8:30:10::99

Trace complete.
```

첫째 홉은 WEST Gi0/0(`2001:DB8:20:10::1`), 둘째 홉은 EAST Gi0/1(`2001:DB8:FF::2`)이다. 라우터는 패킷을 받은 인터페이스의 전역 주소로 응답했다. PC-W2의 게이트웨이는 링크 로컬 `fe80::1`이지만 경로 추적에는 WEST의 전역 주소가 나온다.

**C9-43.** PC-E1 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:10::50
```
- 목적: 부산 SLAAC PC에서 본사 고정 주소 PC로 반대 방향 통신을 확인한다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C9-44.** PC-E2 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:100::1
```
- 목적: EAST의 기본 경로로 본사 서버 대역(WEST Lo0)에 닿는지 확인한다. EAST에는 `2001:db8:20:100::/64` 경로가 따로 없다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C9-45.** PC-W1 명령 프롬프트
```cmd
C:\> ipv6config
C:\> ping 2001:db8:20:100::1
C:\> ping 10.30.10.99
```
- 목적: 본사 SLAAC PC의 주소, 본사 서버 대역 IPv6 ping, 부산 PC-E2로 IPv4 ping을 한 번에 확인한다.

```
C:\>ipv6config

FastEthernet0 Connection:(default port)

   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::2DA:DFFF:FED5:6C01
   IPv6 Address....................: 2001:DB8:20:10:2DA:DFFF:FED5:6C01/64
   Default Gateway.................: FE80::1
...
C:\>ping 10.30.10.99

Pinging 10.30.10.99 with 32 bytes of data:

Reply from 10.30.10.99: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

IPv6를 올린 뒤에도 IPv4 통신은 C9-32와 같은 경로(`TTL=126`)로 동작한다. 이번에는 ARP가 끝나 있어 네 번 모두 응답이 온다.

8. 상단의 「채점」을 누른다. 12개 항목이 모두 통과하면 `채점 결과 18 / 18점 (100%)`이다.

#### 결과가 다를 때

- PC-W2 → PC-E2만 계속 실패하고 PC-W2 → `2001:db8:ff::1`은 된다: WEST의 `show ipv6 route static`에 `S 2001:DB8:30:10::/64`가 있는지, EAST의 `show ipv6 route`에 `S ::/0`이 있는지 본다. 한쪽 경로만 있으면 요청은 가도 응답이 돌아오지 못한다.
- `ipv6 route`를 넣었는데 `show ipv6 route static`에 나오지 않는다: 다음 홉 `2001:db8:ff::2`가 WEST의 연결 경로(`C 2001:DB8:FF::/64`) 안에 있는지 본다. 다음 홉으로 갈 길을 모르는 정적 경로는 라우팅 표에 오르지 않는다.
- EAST Gi0/0 전역 주소가 `2001:DB8:30:10::`로 끝나고 `FF:FE`가 없다: `eui-64`를 빼고 넣었다. `no ipv6 address 2001:db8:30:10::/64`로 지우고 C9-35를 다시 넣는다. 채점의 「EAST Gi0/0 EUI-64 주소」가 실패한다.
- PC-E1의 `ipv6config`에 `No router advertisement received.`가 보인다: EAST의 `ipv6 unicast-routing`을 확인한다.

#### 원상복구

랩을 다시 불러온다. 다른 장으로 넘길 상태는 없다.

## 9.7 실제 장비와의 차이

- SLAAC 인터페이스 ID: NetSim의 PC는 늘 MAC에서 EUI-64로 인터페이스 ID를 만든다. Windows는 기본으로 임의 인터페이스 ID와 임시 주소를 쓴다. Windows 11에서 `netsh interface ipv6 show global`의 `Randomize Identifiers : enabled`, `netsh interface ipv6 show privacy`의 `Use Temporary Addresses : enabled`가 그 설정이다. 그래서 실제 Windows PC의 링크 로컬·전역 주소에서는 `FF:FE`와 MAC을 찾을 수 없고 전역 접두사를 받으면 `ipconfig`에 `Temporary IPv6 Address` 줄이 더 나온다. MAC을 주소에 넣으면 장비를 추적할 수 있어 RFC 8064는 고정 인터페이스 ID에 EUI-64를 쓰지 않도록 권하고 RFC 8981은 주기적으로 바뀌는 임시 주소를 정한다[7][11]. 라우터의 `eui-64` 주소와 자동 링크 로컬 주소는 실제 IOS도 EUI-64이다.
- RS·RA: NetSim은 RS·RA를 즉시 계산하고 시뮬레이션 이벤트로 남기지 않는다. 기록되는 것은 NS·NA와 ICMPv6이다. `show ipv6 interface`의 `sent every 200 seconds`는 실제 IOS의 기본값을 보이지만 NetSim에서 시간에 따라 RA가 오가지는 않는다.
- DAD와 DHCPv6: NetSim에는 중복 주소 검출(DAD)과 DHCPv6가 없다. `show ipv6 interface`의 `ND DAD is enabled` 줄은 표시뿐이다. `ipv6 nd managed-config-flag`·`other-config-flag`는 받아들이기만 하고 동작은 바뀌지 않는다.
- ND 캐시: NetSim의 `show ipv6 neighbors`는 `Age`가 늘 0, `State`가 늘 `REACH`이다. 실제 IOS는 `REACH`, `STALE`, `DELAY`, `PROBE` 등으로 바뀌고 `Age`가 분 단위로 는다. NetSim은 상대가 패킷을 보낼 때 그 상대의 링크 로컬·출발 주소를 ND 캐시에 넣는다. 실제 장비는 NS·NA를 주고받아 항목을 만든다. C9-16에서 비운 항목이 NS 없이 다시 생긴 것이 이 차이이다.
- 멀티캐스트 걸러 내기: NetSim은 NS를 VLAN의 모든 PC까지 보내고 PC에서 「대상 주소가 자기 주소가 아님 → 버림」으로 끝낸다. 실제 PC는 가입하지 않은 멀티캐스트 MAC의 프레임을 NIC에서 걸러 낸다. MLD 스누핑을 켠 스위치는 가입한 포트로만 보낸다.
- PC 명령: `ipv6config`는 NetSim 전용 명령이다. 실제 Windows는 `ipconfig`에 IPv6 주소를 함께 보이고(NetSim의 `ipconfig`도 IPv6 줄을 보인다), 링크 로컬 주소 뒤에 `%12`처럼 인터페이스 번호(영역 ID)를 붙인다. 실제 Windows의 ND 캐시는 `netsh interface ipv6 show neighbors`로 본다. NetSim PC에는 ND 캐시를 보거나 지우는 명령이 없다.
- L3 스위치의 IPv6: Catalyst 3560·3750 계열 일부 모델은 SDM 템플릿을 IPv6를 지원하는 것(`sdm prefer dual-ipv4-and-ipv6 ...`)으로 바꾸고 다시 시작해야 SVI에 IPv6 주소를 넣을 수 있다. NetSim의 L3 스위치는 처음부터 IPv6를 받는다.

## 9.8 정리

- IPv6 주소는 128비트를 16비트씩 여덟 묶음의 16진수로 쓴다. 묶음 앞의 0을 생략하고 연속된 0 묶음을 `::`로 한 번 줄인다. `::`가 두 번이면 생략된 묶음 수를 정할 수 없다(표 9-1). 출력은 대문자, 권장 표기는 소문자이다.
- 주소 종류는 접두사로 가른다. 전역 유니캐스트(`2000::/3`), 문서용 `2001:db8::/32`, 링크 로컬 `fe80::/10`, 멀티캐스트 `ff00::/8`(표 9-2). IPv6에는 브로드캐스트가 없다. 누리마켓은 `2001:db8:20::/48`의 넷째 묶음에 VLAN 번호를 넣어 `/64` 서브넷을 만들었다(표 9-3).
- `HQ-D1` SVI에 `ipv6 address`로 전역 주소를 넣자 EUI-64 링크 로컬이 함께 생겼고 `ipv6 address fe80::1 link-local`로 세 VLAN의 링크 로컬을 `FE80::1`로 맞췄다(화면 9-1). `ipv6 unicast-routing` 뒤에 `FF02::2` 가입과 RA 줄이 생겼다(C9-07).
- FS1의 게이트웨이 찾기를 ARP와 NS·NA로 비교했다. NS는 요청 노드 멀티캐스트 `FF02::1:FF00:1`(MAC `3333.ff00.0001`)로 가고 NA가 유니캐스트로 MAC을 알린다(화면 9-3). 결과는 `show ipv6 neighbors`의 ND 캐시에 들어가고 ARP 표와 따로 있다(C9-13).
- SLAAC PC는 RA의 접두사에 EUI-64 인터페이스 ID를 붙여 주소를 만들고 RA를 보낸 SVI의 링크 로컬 `FE80::1`을 게이트웨이로 썼다. PC10-1의 MAC `00-EE-D9-F1-B8-01`에서 `2EE:D9FF:FEF1:B801`을 계산해 맞췄다(표 9-5). `ipv6 unicast-routing`을 빼면 `No router advertisement received.`이다(C9-20).
- 같은 PC의 IPv4·IPv6 ping은 같은 게이트웨이 MAC을 ARP와 NS로 한 번씩 찾았다(표 9-6). IPv6를 꺼도 IPv4 ping은 성공했다(C9-29). na-09a 18/18점.
- 라우터 둘을 건너는 IPv6 통신은 WEST의 정적 경로와 EAST의 기본 경로 `::/0`으로 열었다. EAST Gi0/0의 `eui-64` 주소에서 `FF:FE`와 `[EUI]`를 확인했다(na-09b 18/18점).

## 9.9 확인 문제

1. `2001:0db8:0000:0000:0abc:0000:0000:0001`을 가장 짧게 줄여 쓰라. `::`는 어느 자리에 두는가?
2. 인터페이스 MAC이 `0050.56a1.2b3c`일 때 EUI-64 인터페이스 ID와 링크 로컬 주소는?
3. `show ipv6 interface brief`에서 한 SVI 아래에 `FE80::…`만 있고 전역 주소가 없다. 가능한 원인은?
4. SLAAC PC의 기본 게이트웨이가 `fe80::1`이다. 다른 VLAN의 PC도 같은 `fe80::1`을 게이트웨이로 써도 되는 이유는?
5. `ipv6 unicast-routing`을 빼면 SLAAC PC에 어떤 일이 생기는가? 시뮬레이터에서 무엇으로 확인하는가?
6. IPv6 ping의 첫 주소 찾기 이벤트로 ARP 대신 NS가 나가는 이유와 그 NS의 목적지 주소 종류는?

### 답

1. `2001:db8::abc:0:0:1`. 0 묶음이 두 곳(둘째~셋째, 여섯째~일곱째)에 두 개씩 있어 길이가 같으므로 RFC 5952에 따라 앞쪽을 `::`로 줄인다. 뒤쪽은 `0:0`으로 쓴다.
2. `0050.56a1.2b3c`를 `0050.56`과 `a1.2b3c`로 나누고 `FFFE`를 넣으면 `0050:56FF:FEA1:2B3C`, 첫 바이트 `00`을 `02`로 반전하면 인터페이스 ID `0250:56FF:FEA1:2B3C`이다. 링크 로컬 주소는 `fe80::250:56ff:fea1:2b3c`이다.
3. 그 SVI에 `ipv6 address <전역 주소>/<길이>`가 없고 IPv6만 켜진 상태이다(예: `ipv6 address fe80::1 link-local`만 넣음). `show running-config`로 그 인터페이스의 `ipv6 address` 줄을 확인한다.
4. 링크 로컬 주소는 한 링크(VLAN) 안에서만 쓰이고 라우터가 다른 링크로 넘기지 않는다. VLAN마다 다른 링크이므로 같은 `fe80::1`이 VLAN마다 그 VLAN의 SVI 하나만 가리킨다(C9-23).
5. 라우터가 RA를 보내지 않아 PC가 접두사와 게이트웨이를 받지 못한다. 링크 로컬 주소만 남는다. PC의 `ipv6config`에서 `IPv6 Address`와 `Default Gateway`가 `::`이고 `No router advertisement received.`가 나온다(C9-20). VLAN 사이 IPv6 라우팅도 되지 않는다.
6. IPv6는 ARP를 쓰지 않고 ICMPv6의 NDP로 이웃의 MAC을 찾는다. NS의 목적지는 대상 주소의 끝 24비트로 만든 요청 노드 멀티캐스트 주소(`ff02::1:ffXX:XXXX`)이다. 이더넷 목적지 MAC은 `3333.ffXX.XXXX`이다(화면 9-3).

## 참고 자료

- [1] RFC 8200, Internet Protocol, Version 6 (IPv6) Specification. https://www.rfc-editor.org/rfc/rfc8200
- [2] RFC 4291, IP Version 6 Addressing Architecture. https://www.rfc-editor.org/rfc/rfc4291
- [3] RFC 5952, A Recommendation for IPv6 Address Text Representation. https://www.rfc-editor.org/rfc/rfc5952
- [4] RFC 4861, Neighbor Discovery for IP version 6 (IPv6). https://www.rfc-editor.org/rfc/rfc4861
- [5] RFC 4862, IPv6 Stateless Address Autoconfiguration. https://www.rfc-editor.org/rfc/rfc4862
- [6] RFC 3849, IPv6 Address Prefix Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc3849
- [7] RFC 8981, Temporary Address Extensions for Stateless Address Autoconfiguration in IPv6. https://www.rfc-editor.org/rfc/rfc8981
- [8] RFC 2464, Transmission of IPv6 Packets over Ethernet Networks. https://www.rfc-editor.org/rfc/rfc2464
- [9] RFC 8415, Dynamic Host Configuration Protocol for IPv6 (DHCPv6). https://www.rfc-editor.org/rfc/rfc8415
- [10] RFC 4213, Basic Transition Mechanisms for IPv6 Hosts and Routers. https://www.rfc-editor.org/rfc/rfc4213
- [11] RFC 8064, Recommendation on Stable IPv6 Interface Identifiers. https://www.rfc-editor.org/rfc/rfc8064

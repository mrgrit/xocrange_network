# 8장. 무선 LAN: 공유기에서 컨트롤러까지

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 3d22508). 화면 촬영 반영.

누리마켓은 창업 때 사무실에 무선 공유기 한 대를 두고 모든 직원이 같은 암호로 붙어 썼다. 본사가 2개 층으로 늘어난 지금, 지난달 퇴사한 직원의 노트북이 아직도 사무실 무선에 붙는다는 보고가 들어왔다. 암호를 바꾸면 남은 직원 30명의 노트북과 휴대전화에 새 암호를 모두 다시 넣어야 한다. 손님 노트북도 같은 무선에 붙어서 직원 PC와 같은 서브넷 주소를 받는다. 케이블 없이 붙는 노트북을 유선 LAN의 어느 VLAN에 어떤 인증으로 넣을지, 공유기 한 대일 때와 AP가 여러 대일 때 각각 어떻게 구성하는가?

## 학습 목표

1. 무선 클라이언트·AP·SSID·채널의 관계를 설명하고 AP가 무선 프레임을 유선 LAN으로 잇는 2계층 장비라는 점을 무선 공유기의 포트와 설정 창으로 보인다.
2. 무선 공유기에서 SSID·보안·채널과 LAN 주소·DHCP 범위를 설정한 뒤 노트북을 연결해 `netsh wlan show interfaces`와 `ipconfig /all`로 확인한다.
3. WPA2-PSK와 WPA2-Enterprise의 차이를 접속을 허락하는 주체(공유 암호, 사용자별 인증 서버) 기준으로 설명한다.
4. 경량 AP가 DHCP 옵션 43으로 WLC를 찾아 조인하는 과정을 설명하고 옵션 값을 주소에서 계산한다. WLAN → 동적 인터페이스 → VLAN 대응을 설정한다.
5. 연결되지 않는 노트북의 원인(SSID 범위, 보안 종류, 암호, 인증 거부, RADIUS 응답 없음)을 설정 창의 상태 줄과 명령으로 찾는다.

![도식 8-1](images/ch08/diagram-08-01.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-01.mmd -->

**도식 8-1.** 8장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 무선 장비(공유기, WLC, 경량 AP)와 노트북의 장비 창 설정 화면, 노트북·PC 창의 명령 프롬프트 탭, 서버 창의 「AAA」 탭, 스위치·라우터 콘솔 |
| 선행 조건 | 1~5장. 4장의 액세스 포트·트렁크·허용 VLAN, 5장의 하위 인터페이스(라우터 온 어 스틱) |
| 실습 랩 | `NA 8-1 — 무선 공유기(SOHO) WPA2-PSK와 DHCP`(na-08a-wireless-soho), `NA 8-2 — WLC와 경량 AP, 직원 WPA2-Enterprise·손님 WPA2-PSK`(na-08b-wlc-enterprise) |
| 완료 기준 | 노트북이 의도한 SSID·보안으로 붙고 의도한 서브넷 주소를 받는다. 보안이 다른 장치와 인증 서버에 계정이 없는 장치는 붙지 않는다. 두 랩 채점 100%(16/16, 18/18점) |
| 남길 기록 | Laptop1의 `netsh wlan show interfaces`(Authentication, Channel), R1의 `option 43 hex` 줄과 그 값을 주소로 푼 계산, WLC1 「AP·클라이언트」 탭의 조인 목록 |
| 원상복구 | 랩 다시 불러오기. 9장은 새 랩으로 시작한다 |

## 8.1 무선 LAN의 구성 요소

지금까지의 PC는 FastEthernet0 포트에 케이블을 꽂아 스위치에 붙었다. 무선 LAN에서는 노트북의 무선 랜카드가 전파로 AP와 프레임을 주고받는다. 무선 LAN 표준은 IEEE 802.11 표준군이다. 802.11은 물리 계층(전파의 대역, 변조)과 데이터 링크 계층의 MAC 부분(프레임 형식, 접속 절차)을 정한다. 무선 프레임에도 이더넷과 같은 48비트 MAC 주소가 들어간다.

무선 LAN을 이루는 장비는 두 가지이다.

- 무선 클라이언트(station): 무선 랜카드를 가진 노트북·휴대전화. xOC NetSim의 노트북은 유선 포트 FastEthernet0과 무선 포트 Wireless0을 가진다.
- AP(Access Point): 클라이언트의 무선 프레임을 받아 유선 LAN으로 넘기고 유선 LAN에서 온 프레임을 무선으로 내보내는 장비. AP는 MAC 주소를 보고 프레임을 넘기는 2계층 브리지이다. AP 아래의 무선 클라이언트는 AP가 연결된 스위치 포트의 VLAN에 들어간 PC와 같은 브로드캐스트 도메인에 있다.

AP 한 대가 내는 무선 네트워크에는 이름이 있다. 이 이름을 SSID(Service Set Identifier)라 하고 최대 32바이트이다. AP는 SSID를 담은 비컨(beacon) 프레임을 주기적으로 방송한다. 클라이언트는 비컨을 받아 주변 네트워크 목록을 만든다. SSID 방송을 끄는(숨김) 설정도 있지만 클라이언트가 SSID를 직접 적어 접속을 요청할 때 이름이 실려 나가므로 보안 수단으로 쓰지 않는다. AP 한 대는 SSID를 여러 개 낼 수 있다. 8.5에서 AP 한 대가 직원용과 손님용 SSID를 함께 내고 SSID마다 다른 VLAN으로 보낸다.

AP는 무선 프레임을 받아 유선의 이더넷 프레임으로 넘긴다. 이 이더넷 프레임이 4장에서 본 액세스 포트와 트렁크를 지나 라우터에 닿는다.

![도식 8-2](images/ch08/diagram-08-02.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-02.mmd -->

**도식 8-2.** 무선 클라이언트에서 유선 LAN까지. 노트북과 AP 사이만 802.11이고 AP 뒤는 이더넷이다.

802.11 표준은 쓰는 주파수 대역과 최대 속도에 따라 여러 개가 있다. Wi-Fi Alliance는 802.11n 이후 표준에 세대 이름(Wi-Fi 4, 5, 6)을 붙여 인증한다.

**표 8-1.** 802.11 표준과 대역.

| 표준 | 대역 | 세대 이름 |
|---|---|---|
| 802.11b | 2.4GHz | 없음 |
| 802.11a | 5GHz | 없음 |
| 802.11g | 2.4GHz | 없음 |
| 802.11n | 2.4GHz, 5GHz | Wi-Fi 4 |
| 802.11ac | 5GHz | Wi-Fi 5 |
| 802.11ax | 2.4GHz, 5GHz(6GHz는 Wi-Fi 6E) | Wi-Fi 6 |

2.4GHz 대역은 전파가 멀리 가고 벽을 잘 지나지만 채널이 좁고 전자레인지·블루투스와 대역을 나눠 쓴다. 5GHz 대역은 채널이 많고 간섭이 적은 대신 도달 거리가 짧다. 시뮬레이터의 노트북은 연결 상태에서 `Radio type`을 항상 `802.11n`으로 보인다.

### 실습 8-1. 노트북의 무선 포트와 주변 무선 네트워크 (약 10분)

- 목표: 케이블이 없는 노트북의 무선 포트 상태와 주변 SSID 목록을 설정 창과 명령 프롬프트에서 확인한다.
- 랩: `NA 8-1 — 무선 공유기(SOHO) WPA2-PSK와 DHCP`
- 예제: `examples/ch08/`(이 실습은 확인 명령뿐이라 붙여 넣을 파일이 없다)

랩을 열면 인터넷 쪽에 웹·DNS 서버 WEB과 ISP 라우터가 있다. ISP의 Gi0/0에 무선 공유기 WR1의 인터넷 포트 Internet0이 연결되어 있다. 데스크톱 PC1은 WR1의 Ethernet1에 케이블로 연결되어 있다. Laptop1·Laptop2와 옆집 노트북 NEIGHBOR에는 케이블이 없다.

![화면 8-1](images/ch08/screen-08-01.png)

**화면 8-1.** na-08a를 연 캔버스. 노트북 세 대에는 케이블이 없다. WR1의 포트 이름이 인터넷 쪽 Internet0, LAN 쪽 Et1(Ethernet1)이다.
<!-- 촬영: na-08a 처음 상태, 캔버스 전체 보기. shots/ch08.json 08-01 -->

1. Laptop1 아이콘을 두 번 눌러 장비 창을 열고 「무선」 탭을 고른다. 노트북 창에는 「데스크톱」, 「명령 프롬프트」, 「무선」 세 탭이 있다.

![화면 8-2](images/ch08/screen-08-02.png)

**화면 8-2.** Laptop1의 「무선」 탭. 상태 줄이 「연결 안 됨 — 무선 설정이 없습니다」이고 주변 무선 네트워크 목록에 WR1의 공장 초기값 SSID `Default`(보안 없음, 채널 6)가 보인다.
<!-- 촬영: na-08a 처음 상태, Laptop1 무선 탭. shots/ch08.json 08-02 -->

「무선 연결」 아래 상태 줄은 지금 연결되어 있는지와 연결하지 못한 이유를 보인다. 「주변 무선 네트워크」는 수신 거리 안에서 비컨이 들리는 SSID 목록이다. 「선택」을 누르면 그 SSID와 보안 방식이 위 칸에 들어간다.

2. 같은 정보를 명령으로 확인한다. 「명령 프롬프트」 탭을 연다.

**C8-01.** Laptop1 명령 프롬프트
```cmd
C:\> netsh wlan show networks
```
- 목적: 무선 랜카드가 보는 주변 SSID 목록을 출력한다.

```
Interface name : Wireless0
There is 1 network currently visible.

SSID 1 : Default
    Network type            : Infrastructure
    Authentication          : Open
    Encryption              : None
    Signal                  : 61%
    Channel                 : 6
```

`netsh wlan show networks`는 Windows에서 무선 랜카드가 받은 비컨 목록을 보이는 명령이다. `Network type: Infrastructure`는 AP를 거쳐 통신하는 방식이라는 표시이다. `Authentication: Open`은 인증 없이 누구나 붙는 네트워크, `Encryption: None`은 무선 구간을 암호화하지 않는다는 뜻이다. `Signal`은 신호 세기, `Channel`은 AP가 쓰는 채널(8.2)이다.

**C8-02.** Laptop1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
```
- 목적: 무선 랜카드의 연결 상태를 본다.

```
There is 1 interface on the system:

    Name                   : Wireless0
    Description            : Wireless Network Adapter
    Physical address       : 00:6a:78:00:38:02
    State                  : disconnected
    Radio status           : Hardware On
```

`State: disconnected`는 어느 AP에도 붙지 않았다는 표시이다. `Physical address`는 Wireless0의 MAC 주소이다. 무선 랜카드는 유선 포트와 다른 MAC 주소를 가진다.

**C8-03.** Laptop1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: 두 어댑터의 주소 상태를 본다.

```
Wireless0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   Physical Address................: 00-6A-78-00-38-02
   IPv4 Address....................: 0.0.0.0
...
FastEthernet0 Connection:

   Media State.....................: Media disconnected
   Physical Address................: 00-6A-78-00-38-01
```

`ipconfig /all`은 어댑터마다 MAC 주소와 주소 설정을 보인다. 노트북은 케이블이 없으므로 Wireless0을 기본 어댑터(`default port`)로 쓴다. FastEthernet0은 `Media disconnected`이다. Wireless0의 주소는 아직 없다.

#### 결과가 다를 때

- 주변 무선 네트워크 목록이 비어 있다: 노트북이 AP의 수신 거리 밖에 있다. 시뮬레이터는 캔버스 거리로 수신 범위를 정한다(기본 450). 노트북을 WR1 가까이 끌어 놓는다.
- `There is no wireless interface on the system.`이 나온다: 무선 랜카드가 없는 PC 창을 열었다. 노트북(Laptop1)인지 창 제목을 확인한다.

#### 원상복구

실습 8-2로 이어서 한다.

## 8.2 채널과 신호 범위

채널은 대역 안의 주파수 구간이다. 2.4GHz 대역의 채널 번호 n의 중심 주파수는 2407 + 5n MHz(채널 1~13)이다. 채널 사이 간격은 5MHz이다. 그런데 802.11b 신호 하나는 약 22MHz 폭을 차지한다. 채널 1(중심 2412MHz)의 신호는 2401~2423MHz에 걸치고 채널 3(중심 2422MHz)의 신호는 2411~2433MHz에 걸친다. 두 신호가 겹친다. 겹치는 채널을 쓰는 AP 둘은 서로의 신호를 잡음으로 받는다.

**표 8-2.** 2.4GHz 채널의 중심 주파수와 차지하는 구간(22MHz 폭 기준).

| 채널 | 중심 주파수 | 차지하는 구간 |
|---|---|---|
| 1 | 2412MHz | 2401~2423MHz |
| 3 | 2422MHz | 2411~2433MHz |
| 6 | 2437MHz | 2426~2448MHz |
| 11 | 2462MHz | 2451~2473MHz |

채널 1·6·11은 중심이 25MHz씩 떨어져 있어 22MHz 폭의 신호가 서로 겹치지 않는다. 2.4GHz에서 이웃한 AP 세 대에는 1·6·11을 하나씩 준다. 같은 채널의 AP 둘이 가까이 있으면 한 번에 하나만 전송할 수 있고(같은 채널 간섭), 겹치는 다른 채널을 쓰면 서로의 전송이 잡음이 된다(인접 채널 간섭). 5GHz 대역은 20MHz 채널이 서로 겹치지 않게 배치되어 있어 채널 계획이 쉽다.

![도식 8-3](images/ch08/diagram-08-03.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-03.mmd -->

**도식 8-3.** 2.4GHz 채널 겹침(단위 MHz). 채널 3은 채널 1·6과 겹친다. 채널 1·6·11은 서로 겹치지 않는다.

신호 범위는 AP의 송신 출력과 안테나, 벽과 거리에 따라 정해진다. 범위가 겹치는 AP끼리는 채널을 달리한다. 범위가 겹치지 않는 AP끼리는 같은 채널을 다시 쓴다.

xOC NetSim은 채널 번호를 설정 값으로만 저장하고 간섭을 계산하지 않는다. 같은 채널의 공유기 둘을 나란히 두어도 통신 결과가 같다. 신호 범위는 캔버스 거리로 정하고(무선 공유기 「무선」 탭의 「수신 거리」, 기본 450), `Signal` 값은 거리가 멀수록 작아진다. 채널을 바꾸면 노트북의 `netsh wlan show interfaces`에 나오는 `Channel` 값이 따라 바뀐다. 실습 8-2의 7단계에서 확인한다.

## 8.3 무선 보안: 공유 암호와 사용자 인증

무선 신호는 벽 밖까지 나간다. 케이블을 꽂아야 붙는 유선 LAN과 달리 수신 범위 안의 누구나 접속을 시도할 수 있다. 무선 보안은 두 가지를 정한다. 누가 접속할 수 있는지(인증), 무선 구간의 프레임을 남이 읽지 못하게 하는 방법(암호화)이다.

WPA2(Wi-Fi Protected Access 2)는 IEEE 802.11i를 바탕으로 Wi-Fi Alliance가 인증하는 보안 방식이고 암호화에 AES 기반의 CCMP를 쓴다. 인증 방법에 따라 두 가지로 나뉜다.

- WPA2-PSK(Personal): AP와 클라이언트가 같은 공유 암호(PSK, Pre-Shared Key, 8~63자)를 가진다. 암호를 아는 기기는 모두 붙는다. 기기마다 다른 계정이 없으므로 누가 붙었는지 사람 단위로 구분할 수 없다.
- WPA2-Enterprise: 클라이언트가 사용자 이름과 암호(또는 인증서)를 내면 AP나 WLC가 이 정보를 인증 서버에 물어 허락을 받는다. 인증 서버는 보통 RADIUS(Remote Authentication Dial In User Service, UDP 1812) 서버이다. 클라이언트–AP 사이의 인증 절차는 IEEE 802.1X와 EAP가 정한다. RADIUS와 AAA는 NH 5장, 802.1X와 EAP는 NH 7장에서 다룬다.

**표 8-3.** 무선 보안 방식 비교.

| 구분 | 보안 없음(Open) | WPA2-PSK | WPA2-Enterprise |
|---|---|---|---|
| 접속을 허락하는 기준 | 없음(누구나) | 공유 암호 하나를 아는가 | 사용자 계정이 인증 서버에 있고 암호가 맞는가 |
| 무선 구간 암호화 | 없음 | CCMP(AES) | CCMP(AES) |
| 장비에 넣는 값 | SSID | SSID, PSK | SSID, RADIUS 서버 주소·공유 비밀 |
| 퇴사자가 생겼을 때 | 막을 수 없음 | PSK를 바꾸고 모든 기기에 새 PSK를 넣음 | 인증 서버에서 그 계정만 지움 |
| `netsh`의 `Authentication` | `Open` | `WPA2-Personal` | `WPA2-Enterprise` |
| 누리마켓에서 | 쓰지 않음 | 손님 무선 | 직원 무선 |

Enterprise에서 AP나 WLC는 인증 서버에 대해 RADIUS 클라이언트(NAS, Network Access Server)이다. 인증 서버는 미리 등록한 RADIUS 클라이언트의 주소와 공유 비밀(shared secret)이 맞는 요청에만 답한다. 그래서 Enterprise WLAN을 동작시키려면 WLC 쪽에 서버 주소와 공유 비밀을, 서버 쪽에 WLC 주소와 같은 공유 비밀과 사용자 계정을 넣어야 한다.

![도식 8-4](images/ch08/diagram-08-04.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-04.mmd -->

**도식 8-4.** WPA2-Enterprise에서 STAFF-1(kim)이 붙는 순서. WLC1이 SRV에 RADIUS로 묻고 허락을 받은 뒤 노트북을 VLAN 10으로 넣는다.

클라이언트와 AP의 보안 방식이 다르면 연결되지 않는다. SSID 이름이 같아도 보안 없음으로 설정한 노트북은 WPA2-PSK SSID에 붙지 못한다. 실습 8-2에서 NEIGHBOR로 확인한다.

## 8.4 무선 공유기(SOHO)

가정이나 작은 사무실(SOHO, Small Office/Home Office)에서 쓰는 무선 공유기는 장비 세 개를 한 상자에 넣은 장비이다.

- 라우터: 인터넷(WAN) 포트 Internet0과 LAN 사이를 라우팅한다. WAN 주소는 ISP의 DHCP로 받는다. LAN 쪽에는 사설 주소를 쓴다.
- 스위치: LAN 포트 Ethernet1~4. 유선 PC를 꽂는다.
- AP: 무선 클라이언트를 LAN 포트와 같은 브로드캐스트 도메인에 넣는다.

공유기는 LAN에 DHCP 서버를 내장해 LAN의 PC와 노트북에 사설 주소, 기본 게이트웨이(공유기 LAN 주소), DNS 서버 주소를 나눠 준다. 인터넷으로 나가는 패킷의 출발지 사설 주소는 공유기가 WAN 주소 하나로 바꿔 내보내고 돌아오는 응답을 원래 사설 주소로 되돌린다. 이 주소 변환이 NAT이다. 포트 번호까지 바꿔 주소 하나를 여러 PC가 나눠 쓰는 방식을 PAT라 한다. DHCP 서버 설정은 NB 4장, NAT는 NB 5장에서 IOS 명령으로 다룬다.

![도식 8-5](images/ch08/diagram-08-05.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-05.mmd -->

**도식 8-5.** 무선 공유기 안의 세 역할. Ethernet1~4의 유선 PC와 무선 노트북은 같은 LAN에 있다.

xOC NetSim의 무선 공유기 창에는 「인터넷·LAN」, 「무선」, 「클라이언트」 세 탭이 있다. 공유기에는 콘솔이 없고 모든 설정을 이 탭에서 한다. 탭마다 값을 넣고 「적용」을 눌러야 설정이 장비에 들어간다.

### 실습 8-2. 무선 공유기 WPA2-PSK와 DHCP (약 30분)

- 목표: 공장 초기값인 WR1을 누리마켓 사무실용(LAN `10.20.10.1/24`, DHCP `.100`부터, NAT, SSID NURIMARKET-OFFICE, WPA2-PSK, 채널 11)으로 바꾼 뒤 노트북 두 대와 PC1이 주소를 받아 인터넷의 WEB에 닿게 한다.
- 랩: na-08a(실습 8-1에 이어서)
- 예제: `examples/ch08/README.md`(설정 창 입력값 표)

1. WR1이 WAN 주소를 받았는지 확인한다. WR1 아이콘을 두 번 눌러 창을 연다. 「인터넷·LAN」 탭의 「인터넷(WAN)」 묶음 아래 줄에 `현재 WAN 주소: 203.0.113.2/29`가 보인다. 연결 방식이 「DHCP 자동」일 때 IP 주소·마스크·게이트웨이·DNS 칸은 입력할 수 없고 칸 안의 흐린 글자는 입력 예시이다. 받은 주소는 이 「현재 WAN 주소」 줄로 읽는다. ISP 쪽에서도 확인한다.

**C8-04.** ISP 콘솔
```ios
ISP> enable
ISP# show ip dhcp binding
```
- 목적: ISP의 DHCP 서버가 WR1에 준 주소를 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
203.0.113.2      0026.9C28.A701          --                      Automatic
```

`show ip dhcp binding`은 DHCP 서버가 나눠 준 주소와 받은 장비의 MAC 주소 목록이다. `0026.9C28.A701`은 WR1 Internet0의 MAC 주소이다. 과제 1(WAN은 DHCP)은 처음 상태로 이미 충족되어 있다.

2. 「인터넷·LAN」 탭에 표 8-4의 값을 넣고 「적용」을 누른다. 칸 아래에 「적용했습니다」가 나온다.

**표 8-4.** WR1 「인터넷·LAN」 탭 입력값.

| 묶음 | 칸 | 처음 값 | 넣을 값 |
|---|---|---|---|
| 인터넷(WAN) | 연결 방식 | DHCP 자동 | DHCP 자동(바꾸지 않음) |
| LAN | IP 주소 / 서브넷 마스크 | 192.168.0.1 / 255.255.255.0 | 10.20.10.1 / 255.255.255.0 |
| DHCP 서버 | DHCP 서버 사용 | 켬 | 켬 |
| DHCP 서버 | 시작 주소 | 192.168.0.100 | 10.20.10.100 |
| DHCP 서버 | 최대 사용자 수 | 50 | 50 |
| DHCP 서버 | DNS 서버 | 비어 있음(WAN의 DNS) | 203.0.113.80 |
| NAT | NAT 사용(WAN 주소로 PAT) | 켬 | 켬 |

![화면 8-3](images/ch08/screen-08-03.png)

**화면 8-3.** 표 8-4를 적용한 WR1의 「인터넷·LAN」 탭. WAN 칸의 흐린 글자는 입력 예시이고 실제 WAN 주소는 `현재 WAN 주소: 203.0.113.2/29` 줄에 있다. 아래의 「적용」 단추는 화면 밖이다.
<!-- 촬영: na-08a, 표 8-4 적용 상태, WR1 인터넷·LAN 탭. shots/ch08.json 08-03 -->

DHCP 범위는 시작 주소와 최대 사용자 수로 정한다. 시작 `10.20.10.100`, 사용자 50이면 `10.20.10.100`~`10.20.10.149`를 나눠 준다. `.1`~`.99`는 공유기 자신과 프린터 등 고정 주소를 줄 장비 몫으로 남는다. DNS 서버를 비워 두면 공유기가 WAN에서 받은 DNS 주소를 나눠 준다. 누리마켓은 사내 이름을 WEB(`203.0.113.80`)에서 풀어야 하므로 직접 적는다.

3. 「무선」 탭에 표 8-5의 값을 넣고 「적용」을 누른다. 보안을 「WPA2-PSK」로 고르면 「암호(PSK)」 칸이 나타난다.

**표 8-5.** WR1 「무선」 탭 입력값.

| 칸 | 처음 값 | 넣을 값 |
|---|---|---|
| 무선 사용 | 켬 | 켬 |
| SSID | Default | NURIMARKET-OFFICE |
| SSID 숨김 | 끔 | 끔 |
| 채널 | 6 | 11 |
| 보안 | 없음 | WPA2-PSK |
| 암호(PSK) | 비어 있음 | NuriOffice2026! |
| 수신 거리 | 450 | 450 |
| MAC 필터 | 끔 | 끔 |

![화면 8-4](images/ch08/screen-08-04.png)

**화면 8-4.** 표 8-5를 적용한 WR1의 「무선」 탭. SSID NURIMARKET-OFFICE, 채널 11, 보안 WPA2-PSK, 암호 NuriOffice2026!이다.
<!-- 촬영: na-08a, 표 8-4·8-5 적용 상태, WR1 무선 탭. shots/ch08.json 08-04 -->

SSID와 보안은 한 번의 「적용」으로 함께 바꾼다. SSID만 먼저 NURIMARKET-OFFICE로 바꾸고 보안을 「없음」으로 둔 채 적용하면, 같은 SSID를 보안 없음으로 찾고 있는 NEIGHBOR가 그 사이에 붙는다. MAC 필터는 정해 둔 MAC 주소만 허락하거나 막는 기능이다. MAC 주소는 무선 프레임에 암호화되지 않고 실리고 바꿔 쓸 수 있어서 보안 수단으로 쓰지 않는다.

**C8-05.** Laptop1 명령 프롬프트
```cmd
C:\> netsh wlan show networks
```
- 목적: 주변 네트워크 목록이 새 SSID로 바뀌었는지 본다.

```
SSID 1 : NURIMARKET-OFFICE
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    Signal                  : 61%
    Channel                 : 11
```

`Authentication`이 `WPA2-Personal`, `Encryption`이 `CCMP`로 바뀌었다. Windows는 WPA2-PSK를 `WPA2-Personal`로 표시한다.

4. Laptop1을 연결한다. 「무선」 탭의 주변 무선 네트워크 목록에서 NURIMARKET-OFFICE 줄의 「선택」을 누르면 SSID 칸과 보안 칸이 채워진다. 「암호(PSK)」에 `NuriOffice2026!`를 넣고 「연결」을 누른다.

![화면 8-5](images/ch08/screen-08-05.png)

**화면 8-5.** 연결된 Laptop1의 「무선」 탭. 상태 줄이 「연결됨: NURIMARKET-OFFICE — WR1, 채널 11, WPA2-PSK」로 바뀌었다.
<!-- 촬영: na-08a, 표 8-4·8-5 적용, Laptop1 연결·DHCP 상태, Laptop1 무선 탭. shots/ch08.json 08-05 -->

**C8-06.** Laptop1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
```
- 목적: 연결된 SSID, 인증 방식, 채널을 확인한다.

```
    State                  : connected
    SSID                   : NURIMARKET-OFFICE
    BSSID                  : 00:26:9c:28:a7:9c
    Network type           : Infrastructure
    Radio type             : 802.11n
    Authentication         : WPA2-Personal
    Cipher                 : CCMP
    Connection mode        : Profile
    Channel                : 11
...
    Signal                 : 61%
    Profile                : NURIMARKET-OFFICE
```

![화면 8-6](images/ch08/screen-08-06.png)

**화면 8-6.** Laptop1의 `netsh wlan show interfaces`. `State`가 `connected`, `Authentication`이 `WPA2-Personal`, `Channel`이 11이다.
<!-- 촬영: na-08a, 화면 8-5와 같은 상태, Laptop1 명령 프롬프트. shots/ch08.json 08-06 -->

`State: connected`면 무선 구간 연결이 끝났다. `BSSID`는 붙은 AP 무선 인터페이스의 MAC 주소이다. 같은 SSID를 내는 AP가 여러 대일 때 어느 AP에 붙었는지 이 값으로 가린다. `Authentication`과 `Cipher`는 실제로 쓰는 인증·암호화 방식이고 `Channel`은 붙은 AP의 채널이다. 남길 기록으로 이 출력의 `Authentication`과 `Channel` 줄을 적어 둔다.

**C8-07.** Laptop1 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: 무선 연결만으로 주소가 생겼는지 본다.

```
Wireless0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   IPv4 Address....................: 0.0.0.0
   Subnet Mask.....................: 0.0.0.0
   Default Gateway.................: 0.0.0.0
```

무선 연결은 2계층 연결이다. 주소는 따로 정해야 한다. Laptop1의 IP 설정이 고정 주소 방식이고 주소 칸이 비어 있어 `0.0.0.0`이다.

5. Laptop1의 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」을 누른다.

**C8-08.** Laptop1 명령 프롬프트
```cmd
C:\> ipconfig /all
```
- 목적: WR1의 DHCP 서버에서 받은 주소, 게이트웨이, DNS 서버를 확인한다.

```
Wireless0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   Physical Address................: 00-6A-78-00-38-02
   IPv4 Address....................: 10.20.10.100
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
   DHCP Servers....................: 10.20.10.1
   DNS Servers.....................: ::
                                     203.0.113.80
```

범위의 첫 주소 `10.20.10.100`을 받았다. `Default Gateway`와 `DHCP Servers`가 WR1의 LAN 주소 `10.20.10.1`이다. `DNS Servers`의 IPv4 값이 표 8-4에서 넣은 `203.0.113.80`이다. 위의 `::` 줄은 시뮬레이터가 IPv6 DNS 칸을 비워 둔 표시이다.

**C8-09.** Laptop1 명령 프롬프트
```cmd
C:\> ping www.nurimarket.example
```
- 목적: DHCP로 받은 DNS 서버로 이름을 풀고 NAT를 거쳐 인터넷의 WEB에 닿는지 본다.

```
Pinging www.nurimarket.example [203.0.113.80] with 32 bytes of data:

Reply from 203.0.113.80: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

이름이 `203.0.113.80`으로 풀렸고 응답이 왔다. `TTL=126`은 WEB이 보낸 128에서 ISP와 WR1 두 라우터를 지나며 2가 줄어든 값이다. WEB은 응답을 WR1의 WAN 주소 `203.0.113.2`로 보낸다. WEB의 라우팅에는 `10.20.10.0/24`가 없어도 된다. WR1이 출발지 주소를 바꿨기 때문이다.

6. Laptop2도 4·5단계와 같이 「무선」 탭에서 NURIMARKET-OFFICE에 연결하고 「데스크톱」 탭에서 DHCP를 고른다. 이어서 PC1 창의 「데스크톱」 탭에서 DHCP를 고르고 「적용」을 누른다. PC1은 무선 설정 없이 Ethernet1 케이블로 같은 LAN에 붙는다.

**C8-10.** Laptop2 명령 프롬프트
```cmd
C:\> ipconfig
C:\> tracert 203.0.113.80
```
- 목적: Laptop2의 주소와 인터넷까지의 경로를 본다.

```
   IPv4 Address....................: 10.20.10.101
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
...
  1   0 ms      0 ms      0 ms      10.20.10.1
  2   0 ms      0 ms      0 ms      203.0.113.1
  3   0 ms      0 ms      0 ms      203.0.113.80

Trace complete.
```

두 번째로 주소를 받은 Laptop2가 `.101`을 받았다. 첫 홉이 WR1의 LAN 주소, 둘째 홉이 ISP이다. 무선 구간은 홉으로 세지 않는다. AP가 2계층에서 프레임을 넘기기 때문이다.

**C8-11.** PC1 명령 프롬프트
```cmd
C:\> ipconfig
C:\> ping 203.0.113.80
```
- 목적: 유선 PC1도 같은 범위에서 주소를 받고 인터넷에 닿는지 본다.

```
   IPv4 Address....................: 10.20.10.102
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
...
Reply from 203.0.113.80: bytes=32 time<1ms TTL=126
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

무선 노트북과 유선 PC1이 같은 `10.20.10.0/24`에서 연속한 주소를 받았다. 공유기 안의 AP와 스위치가 하나의 LAN이라는 것이 주소로 보인다.

7. 채널을 바꿔 노트북에 반영되는지 확인한다. WR1 「무선」 탭에서 채널을 1로 고르고 「적용」을 누른다.

**C8-12.** Laptop1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
```
- 목적: `Channel` 값이 공유기 설정을 따라 바뀌는지 본다.

```
    State                  : connected
    SSID                   : NURIMARKET-OFFICE
...
    Channel                : 1
```

연결이 유지된 채 `Channel`이 1로 바뀌었다. 클라이언트는 채널을 따로 설정하지 않고 AP의 채널을 따라간다. 확인했으면 채널을 11로 되돌리고 「적용」을 누른다. 채점 항목이 채널 11을 요구한다.

8. 보안이 다른 노트북이 붙지 못하는 것을 확인한다. NEIGHBOR 창의 「무선」 탭을 연다.

![화면 8-7](images/ch08/screen-08-07.png)

**화면 8-7.** NEIGHBOR의 「무선」 탭. SSID는 NURIMARKET-OFFICE로 같지만 보안이 「없음」이라 상태 줄이 「연결 안 됨 — 보안 방식이 다릅니다」이다.
<!-- 촬영: na-08a, 표 8-4·8-5 적용 상태, NEIGHBOR 무선 탭. shots/ch08.json 08-07 -->

**C8-13.** NEIGHBOR 명령 프롬프트
```cmd
C:\> netsh wlan show networks
C:\> netsh wlan show interfaces
```
- 목적: SSID는 보이지만 연결되지 않은 것을 명령으로 확인한다.

```
SSID 1 : NURIMARKET-OFFICE
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    Signal                  : 42%
    Channel                 : 11
...
    State                  : disconnected
```

NEIGHBOR는 NURIMARKET-OFFICE의 비컨을 받는다. 하지만 자기 프로필은 보안 없음이라 AP가 요구하는 WPA2-PSK 절차를 밟지 않는다. `Signal`이 42%로 Laptop1(61%)보다 낮은 것은 NEIGHBOR가 WR1에서 더 멀리 있어서이다.

9. WR1 창의 「클라이언트」 탭에서 연결된 장비를 확인한다.

![화면 8-8](images/ch08/screen-08-08.png)

**화면 8-8.** WR1의 「클라이언트」 탭. Laptop1(`10.20.10.100`)과 Laptop2(`10.20.10.101`)가 NURIMARKET-OFFICE에 WPA2-PSK로 붙어 있고 NEIGHBOR는 없다.
<!-- 촬영: na-08a, 표 8-4·8-5와 Laptop1·Laptop2 연결·DHCP 적용 상태, WR1 클라이언트 탭. shots/ch08.json 08-08 -->

「클라이언트」 탭은 무선 클라이언트만 보인다. 유선 PC1은 목록에 없다. 캔버스에는 붙은 노트북과 WR1 사이에 점선이 그려진다.

![화면 8-9](images/ch08/screen-08-09.png)

**화면 8-9.** 실습 8-2를 마친 na-08a 캔버스. Laptop1·Laptop2와 WR1 사이의 점선이 무선 연결이다. NEIGHBOR에는 선이 없다.
<!-- 촬영: na-08a 정답 적용, 캔버스 전체 보기. shots/ch08.json 08-09 -->

상단의 「채점」을 누른다. 11개 항목이 모두 통과하면 `16 / 16점 (100%)`이 나온다.

#### 결과가 다를 때

- 노트북 상태 줄이 「연결 안 됨 — 암호(PSK)가 다릅니다」이다: 「암호(PSK)」 칸을 다시 넣는다. PSK는 대소문자와 끝의 `!`까지 같아야 한다.
- 「연결 안 됨 — 수신 거리 안에 이 SSID가 없습니다」이다: SSID 철자(하이픈 위치)를 비교하고 WR1 「무선」 탭의 「적용」을 눌렀는지 본다. 숨김 SSID는 주변 목록에 나오지 않으므로 SSID 칸에 직접 적는다.
- 연결은 되었는데 `ipconfig`가 `0.0.0.0`이다: 그 노트북의 「데스크톱」 탭이 DHCP인지 본다.
- 주소가 `192.168.0.x`이다: 표 8-4를 적용하기 전에 주소를 받았다. 표 8-4를 적용하면 WR1이 DHCP 임대를 지우므로 노트북이 새 범위에서 다시 받는다. 「데스크톱」 탭에서 DHCP를 한 번 더 적용해도 된다.
- 이름 ping이 `could not find host`로 끝난다: `ipconfig /all`의 `DNS Servers`에 `203.0.113.80`이 있는지 본다. 없으면 표 8-4의 DHCP 「DNS 서버」 칸을 확인한다.

#### 원상복구

랩을 다시 불러온다.

## 8.5 컨트롤러와 경량 AP

AP를 층마다, 회의실마다 두면 수십 대가 된다. 독립형 AP(autonomous AP)는 SSID·보안·VLAN·채널을 장비마다 따로 설정한다. SSID 하나의 암호를 바꾸려면 모든 AP에 들어가야 한다. 이 문제를 풀려고 설정을 한 곳에 모으는 구조가 무선 LAN 컨트롤러(WLC, Wireless LAN Controller)와 경량 AP(LAP, Lightweight AP)이다.

- 경량 AP: 전원을 켜면 DHCP로 주소를 받고 WLC를 찾아 조인한다. SSID·보안 같은 설정은 WLC에게서 받는다. AP 자체에는 거의 설정하지 않는다.
- WLC: 조인한 AP 전체에 WLAN 설정을 내려 준다. 무선 클라이언트의 인증을 처리하고 클라이언트 트래픽을 유선 LAN의 VLAN으로 내보낸다.

LAP와 WLC 사이는 CAPWAP(Control And Provisioning of Wireless Access Points, RFC 5415) 터널로 통신한다. CAPWAP은 두 채널을 쓴다. 제어 채널(UDP 5246)로 AP가 WLC를 찾고(Discovery Request·Response) 조인하며(Join Request·Response) 설정을 받는다. 데이터 채널(UDP 5247)로 무선 클라이언트의 프레임을 감싸 WLC까지 나른다. 802.11 프레임을 CAPWAP에 싣는 방법은 RFC 5416이 정한다. CAPWAP은 UDP 위에서 동작하므로 LAP와 WLC가 서로 다른 서브넷에 있어도 IP로 닿기만 하면 된다.

클라이언트 프레임이 WLC까지 터널로 오므로 무선 사용자 트래픽은 WLC가 연결된 스위치 포트에서 유선 LAN으로 나간다. WLC는 WLAN마다 어느 VLAN으로 내보낼지를 인터페이스로 정한다.

- 관리 인터페이스: WLC 자신의 주소. AP의 CAPWAP 상대이자 RADIUS 요청의 출발지이다.
- 동적 인터페이스: WLAN 사용자 트래픽이 나가는 VLAN과 그 VLAN에서의 WLC 주소. 직원 WLAN은 VLAN 10의 동적 인터페이스 staff, 손님 WLAN은 VLAN 40의 guest로 내보낸다.
- WLAN: SSID와 보안 방식과 인터페이스를 묶은 설정 단위. WLC는 사용 중인 WLAN을 조인한 모든 AP로 송출하게 한다.

WLC는 VLAN 여러 개의 프레임을 포트 하나로 내보내므로 WLC와 스위치 사이는 802.1Q 트렁크여야 한다(4.2). 허용 VLAN에는 관리 VLAN과 동적 인터페이스의 VLAN이 모두 있어야 한다. 반면 LAP는 자기 관리 주소 하나만 쓰므로 액세스 포트에 붙는다. 클라이언트 프레임은 CAPWAP 데이터 터널 안에 있어서 LAP 쪽 스위치 포트에는 VLAN 태그가 없다.

### LAP가 WLC를 찾는 방법

LAP는 조인할 WLC의 주소를 다음 방법으로 모은다.

- 같은 서브넷 브로드캐스트: LAP와 WLC 관리 인터페이스가 같은 서브넷이면 Discovery 요청을 방송해 찾는다.
- DHCP 옵션 43: LAP가 주소를 받을 때 DHCP 서버가 옵션 43(vendor specific information, RFC 2132)에 WLC 관리 주소를 실어 준다. 서브넷이 달라도 찾는다.
- 정적 지정: LAP에 WLC 주소를 직접 적는다.
- 실제 Cisco AP는 DNS 이름 `CISCO-CAPWAP-CONTROLLER`의 조회와 이전에 조인했던 WLC 목록도 쓴다. 시뮬레이터에는 앞의 세 방법만 있다.

na-08b에서 LAP는 관리 VLAN 99(`10.20.99.0/24`), WLC1은 서버 VLAN 100(`10.20.100.0/24`)에 있다. 서브넷이 달라 브로드캐스트로 찾지 못하므로 R1의 DHCP 풀에 옵션 43을 넣는다.

Cisco LAP용 옵션 43 값은 TLV(Type-Length-Value) 형식이다. 유형은 하위 옵션 코드 `0xf1`, 길이는 WLC 주소 수 × 4바이트, 값은 WLC 관리 주소를 차례로 16진수로 적은 값이다. IOS DHCP 풀에서는 `option 43 hex <16진수>`로 넣는다. 16진수 사이의 `.`은 읽기 쉽게 끊는 표시라 값에 영향이 없다.

**표 8-6.** `option 43 hex f104.0a14.6405`를 쪼개 읽기.

| 바이트 | 16진수 | 10진수 | 뜻 |
|---|---|---|---|
| 1 | `f1` | 241 | 유형: Cisco WLC 주소 목록 |
| 2 | `04` | 4 | 길이: 주소 1개 × 4바이트 |
| 3 | `0a` | 10 | 주소 첫째 옥텟 |
| 4 | `14` | 20 | 주소 둘째 옥텟 |
| 5 | `64` | 100 | 주소 셋째 옥텟 |
| 6 | `05` | 5 | 주소 넷째 옥텟 |

값의 주소는 `10.20.100.5`, WLC1의 관리 주소이다. WLC가 두 대(`10.20.100.5`, `10.20.100.6`)면 길이가 `08`이 되어 `f108.0a14.6405.0a14.6406`이다.

![도식 8-6](images/ch08/diagram-08-06.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-06.mmd -->

**도식 8-6.** LAP1이 WLC1에 조인하는 순서. DHCP 응답의 옵션 43에서 WLC 주소를 얻은 뒤 CAPWAP 제어(UDP 5246)로 조인하고 데이터 터널(UDP 5247)을 연다.

### 실습 8-3. 경량 AP를 컨트롤러에 조인시키기 (약 25분)

- 목표: SW1–WLC1 사이를 트렁크로 만들고 WLC1 관리 인터페이스를 설정한 뒤, R1의 AP용 DHCP 풀에 옵션 43을 넣어 LAP1·LAP2를 WLC1에 조인시킨다. 옵션 43이 없을 때 조인하지 못하는 것을 먼저 본다.
- 랩: `NA 8-2 — WLC와 경량 AP, 직원 WPA2-Enterprise·손님 WPA2-PSK`
- 예제: `examples/ch08/`의 `C08-15-SW1-trunk.txt`, `C08-17-R1-ap-pool.txt`, 설정 창 입력값은 `README.md`

랩을 열면 R1 Gi0/0이 SW1 Gi0/1에 트렁크로 연결되어 있고 R1에는 하위 인터페이스 `.100`(서버), `.99`(관리), `.10`(직원 무선), `.40`(손님 무선)과 DHCP 풀 STAFF·GUEST가 들어 있다. SW1 Fa0/1에 WLC1, Fa0/2에 RADIUS 서버 SRV(VLAN 100), Fa0/3·Fa0/4에 LAP1·LAP2(VLAN 99)가 붙어 있다. 노트북 STAFF-1·STAFF-2(직원), GUEST-1(손님), OLD-NB(퇴사자 park의 노트북)에는 케이블이 없다. WLC1의 「AP·클라이언트」 탭은 「조인한 AP가 없습니다」이다.

1. WLC1이 붙은 SW1 Fa0/1의 상태를 본다.

**C8-14.** SW1 콘솔
```ios
SW1> enable
SW1# show interfaces trunk
SW1# show interfaces FastEthernet0/1 switchport
```
- 목적: 트렁크 목록에 Fa0/1이 있는지, Fa0/1이 어떤 모드로 동작하는지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1
...
Name: Fa0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
...
Access Mode VLAN: 1 (default)
```

트렁크는 R1 쪽 Gi0/1뿐이다. Fa0/1은 설정하지 않아 `dynamic auto`이고 VLAN 1의 액세스 포트로 동작한다. WLC는 DTP로 트렁크를 요청하지 않으므로 이 포트는 트렁크가 되지 않는다(4.3). 이대로면 WLC1의 VLAN 10·40·100 프레임이 SW1을 지나지 못한다.

2. Fa0/1을 트렁크로 고정하고 허용 VLAN을 정한다.

**C8-15.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface FastEthernet0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk allowed vlan 10,40,100
SW1(config-if)# end
SW1# show interfaces trunk
```
- 목적: WLC1 쪽 포트가 관리 VLAN 100과 동적 인터페이스 VLAN 10·40을 나르게 한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Fa0/1       on           802.1q         trunking      1
Gi0/1       on           802.1q         trunking      1

Port        Vlans allowed on trunk
Fa0/1       10,40,100
Gi0/1       1-4094

Port        Vlans allowed and active in management domain
Fa0/1       10,40,100
Gi0/1       1,10,40,99,100
```

Fa0/1이 `trunking`이고 허용·활성 VLAN이 10,40,100이다. VLAN 99는 넣지 않았다. LAP의 관리 VLAN 99는 LAP 쪽 액세스 포트와 R1 트렁크만 지나면 된다. LAP와 WLC1 사이 CAPWAP은 R1이 VLAN 99와 100 사이를 라우팅해 잇는다.

3. WLC1 아이콘을 두 번 눌러 창을 연다. WLC1 창에는 「컨트롤러」, 「인터페이스」, 「WLAN」, 「AP·클라이언트」 네 탭이 있다. 「컨트롤러」 탭의 「관리 인터페이스」 묶음에 표 8-7의 값을 넣고 「적용」을 누른다.

**표 8-7.** WLC1 「컨트롤러」 탭 관리 인터페이스 입력값.

| 칸 | 넣을 값 | 뜻 |
|---|---|---|
| IP 주소 / 서브넷 마스크 | 10.20.100.5 / 255.255.255.0 | WLC1 관리 주소 |
| 기본 게이트웨이 | 10.20.100.1 | R1 Gi0/0.100 |
| VLAN (0 = 태그 없음) | 100 | 관리 프레임에 VLAN 100 태그를 붙인다 |

적용하면 칸 아래 줄이 「관리 인터페이스 동작 중 (GigabitEthernet0/1)」으로 바뀐다. VLAN을 0으로 두면 관리 프레임이 태그 없이 나가므로 SW1 트렁크의 native VLAN을 100으로 맞춰야 한다. 이 실습은 태그를 붙이는 쪽으로 한다.

**C8-16.** SRV 명령 프롬프트
```cmd
C:\> ping 10.20.100.5
```
- 목적: 같은 VLAN 100의 SRV에서 WLC1 관리 주소에 닿는지 본다.

```
Reply from 10.20.100.5: bytes=32 time<1ms TTL=255
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

WLC1의 VLAN 100 태그 프레임이 트렁크 Fa0/1을 지나 SRV의 액세스 포트 Fa0/2까지 간다. 관리 인터페이스가 동작한다.

4. LAP1 창을 연다. 경량 AP 창에는 「설정」 탭 하나만 있다. 「상태」 줄이 「IP: 없음 · 조인 안 됨 — IP 주소가 없습니다」이다. LAP의 주소 방식은 DHCP인데 VLAN 99에 DHCP 풀이 없다. R1에 AP용 풀을 만든다. 옵션 43은 아직 넣지 않는다.

**C8-17.** R1 콘솔
```ios
R1> enable
R1# configure terminal
R1(config)# ip dhcp excluded-address 10.20.99.1 10.20.99.10
R1(config)# ip dhcp pool AP-POOL
R1(dhcp-config)# network 10.20.99.0 255.255.255.0
R1(dhcp-config)# default-router 10.20.99.1
R1(dhcp-config)# end
```
- 목적: VLAN 99의 LAP에 줄 주소 범위와 게이트웨이를 정한다. `.1`~`.10`은 R1과 고정 주소 장비 몫으로 뺀다.

`ip dhcp excluded-address`는 풀에서 나눠 주지 않을 주소 범위이다. `ip dhcp pool AP-POOL`은 풀을 만들고 `(dhcp-config)#` 모드로 들어간다. `network`은 나눠 줄 서브넷, `default-router`는 받는 장비의 기본 게이트웨이이다. IOS DHCP 서버는 NB 4장에서 자세히 다룬다.

**C8-18.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip dhcp binding
```
- 목적: LAP 두 대가 주소를 받았는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.99.11      00A2.23CC.5C01          --                      Automatic
10.20.99.12      00F2.DF18.B501          --                      Automatic
```

제외 범위 다음 주소인 `.11`과 `.12`가 나갔다. 다시 LAP1 창을 본다.

![화면 8-10](images/ch08/screen-08-10.png)

**화면 8-10.** 옵션 43 없이 주소만 받은 LAP1의 「설정」 탭. 「IP: 10.20.99.11/24 · 조인 안 됨 — 컨트롤러 주소를 찾지 못했습니다(DHCP 옵션 43, 같은 서브넷, 수동 지정)」.
<!-- 촬영: na-08b, C8-15·C8-17과 표 8-7 적용 상태, LAP1 설정 탭. shots/ch08.json 08-10 -->

주소는 받았지만 WLC를 찾지 못했다. LAP1의 서브넷 `10.20.99.0/24`에는 WLC1의 관리 인터페이스가 없어 브로드캐스트로 찾을 수 없다. 「컨트롤러 IP(수동)」 칸도 비어 있다. 남은 방법은 DHCP 옵션 43이다.

5. AP-POOL에 옵션 43을 넣는다. 값은 표 8-6에서 계산한 `f104.0a14.6405`이다.

**C8-19.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip dhcp pool AP-POOL
R1(dhcp-config)# option 43 hex f104.0a14.6405
R1(dhcp-config)# end
R1# show running-config | section dhcp
```
- 목적: WLC1 관리 주소를 TLV 형식으로 풀에 넣고 설정 줄을 확인한다.

```
ip dhcp excluded-address 10.20.10.1 10.20.10.10
ip dhcp excluded-address 10.20.40.1 10.20.40.10
ip dhcp excluded-address 10.20.99.1 10.20.99.10
...
ip dhcp pool AP-POOL
 network 10.20.99.0 255.255.255.0
 default-router 10.20.99.1
 option 43 hex f104.0a14.6405
```

`option 43 hex`는 옵션 43의 값을 16진수로 넣는다. `| section dhcp`는 running-config에서 `dhcp`가 들어간 줄과 그 아래 들여 쓴 줄 묶음만 보인다. 남길 기록으로 `option 43 hex f104.0a14.6405` 줄과 표 8-6의 계산을 적어 둔다.

6. WLC1 창의 「AP·클라이언트」 탭을 연다. 「조인한 AP (2)」 아래에 LAP1(`10.20.99.11`)과 LAP2(`10.20.99.12`)가 있고 「찾은 방법」이 둘 다 「DHCP 옵션 43」이다. LAP1 창의 상태 줄도 「IP: 10.20.99.11/24 · WLC1 에 조인 (DHCP 옵션 43)」으로 바뀐다. 캔버스에는 LAP와 WLC1 사이에 CAPWAP 조인을 뜻하는 가는 점선이 생긴다(화면 8-17).

#### 결과가 다를 때

- LAP 상태가 「컨트롤러에 CAPWAP(UDP 5246/5247)로 닿지 않습니다」이다: WLC 주소는 찾았지만 경로가 없다. WLC1 「컨트롤러」 탭의 상태 줄이 「관리 인터페이스 동작 중」인지, 게이트웨이가 `10.20.100.1`인지, SW1 Fa0/1 허용 VLAN에 100이 있는지 차례로 본다.
- 「관리 인터페이스가 동작하지 않습니다」이다: WLC1의 VLAN 칸(100)과 SW1 Fa0/1의 트렁크 상태(C8-15)를 비교한다. VLAN 칸이 0이면 프레임이 태그 없이 나가 트렁크의 native VLAN 1로 들어간다.
- 옵션 43을 넣었는데 조인하지 않는다: 값을 다시 쪼개 읽는다. 길이 바이트가 `04`인지, 주소 바이트가 `0a14.6405`인지 본다. 10진수로 적은 `f104.1020.1005`는 다른 주소(`16.32.16.5`)이다.

#### 원상복구

실습 8-4로 이어서 한다.

### WLAN, 인터페이스, VLAN의 대응

누리마켓 본사의 무선은 SSID 두 개를 낸다. 직원은 사용자 인증 뒤 영업 VLAN 10으로, 손님은 공유 암호로 VLAN 40으로 나간다. WLC1에서 이 대응은 WLAN → 인터페이스 → VLAN 순서로 정한다.

**표 8-8.** na-08b의 WLAN–인터페이스–VLAN 대응.

| WLAN ID | 프로필 | SSID | 보안 | 인터페이스 | VLAN | 서브넷(게이트웨이) | DHCP 풀 |
|---|---|---|---|---|---|---|---|
| 1 | STAFF | NURI-STAFF | WPA2-Enterprise | staff | 10 | 10.20.10.0/24(R1 .1) | STAFF |
| 2 | GUEST | NURI-GUEST | WPA2-PSK | guest | 40 | 10.20.40.0/24(R1 .1) | GUEST |

노트북이 NURI-GUEST에 붙으면 WLC1이 그 프레임을 VLAN 40 태그로 SW1에 내보낸다. 노트북의 DHCP 요청도 VLAN 40으로 나가 R1 Gi0/0.40에 닿는다. R1은 받은 인터페이스의 서브넷에 맞는 풀 GUEST에서 주소를 준다. 손님 노트북이 받는 주소의 서브넷이 WLAN의 인터페이스 설정에서 정해진다.

### 실습 8-4. 직원·손님 WLAN과 사용자 인증 (약 25분)

- 목표: 동적 인터페이스·RADIUS 서버·WLAN을 WLC1에 넣고 SRV에 인증 서비스를 켜서, 직원은 계정으로, 손님은 공유 암호로 붙고 퇴사자 노트북은 거부되게 한다.
- 랩: na-08b(실습 8-3에 이어서)
- 예제: `examples/ch08/README.md`(설정 창 입력값 표)

1. WLC1 「인터페이스」 탭에서 「인터페이스 추가」를 두 번 눌러 표 8-9의 두 줄을 넣고 「적용」을 누른다. 「DHCP 서버」 칸은 비워 둔다. R1이 같은 VLAN에서 DHCP를 직접 받는다.

**표 8-9.** WLC1 「인터페이스」 탭 입력값.

| 이름 | VLAN | IP 주소 | 마스크 | 게이트웨이 | DHCP 서버 |
|---|---|---|---|---|---|
| staff | 10 | 10.20.10.5 | 255.255.255.0 | 10.20.10.1 | 비움 |
| guest | 40 | 10.20.40.5 | 255.255.255.0 | 10.20.40.1 | 비움 |

![화면 8-11](images/ch08/screen-08-11.png)

**화면 8-11.** WLC1 「인터페이스」 탭에 넣은 동적 인터페이스 staff(VLAN 10)와 guest(VLAN 40).
<!-- 촬영: na-08b 정답 적용, WLC1 인터페이스 탭. shots/ch08.json 08-11 -->

탭 안내 문구대로 동적 인터페이스의 VLAN은 관리 인터페이스(100)와 겹치면 안 된다. 「DHCP 서버」 칸에 주소를 적으면 WLC가 그 주소로 DHCP를 중계한다. DHCP 서버가 다른 서브넷에 있을 때 쓴다.

**C8-20.** R1 콘솔, 특권 EXEC 모드
```ios
R1# ping 10.20.10.5
R1# ping 10.20.40.5
```
- 목적: 동적 인터페이스가 VLAN 10·40에서 응답하는지, 트렁크가 두 VLAN을 나르는지 본다.

```
Sending 5, 100-byte ICMP Echos to 10.20.10.5, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
...
Sending 5, 100-byte ICMP Echos to 10.20.40.5, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

첫 `.`은 ARP 해석을 기다리며 버려진 첫 패킷이다. 두 VLAN 모두 R1 하위 인터페이스에서 SW1 트렁크 두 개를 지나 WLC1까지 닿는다.

2. 표 8-8의 대응을 다시 확인한다. WLAN의 인터페이스 목록은 이 탭에서 만든 이름으로 채워진다.

3. WLC1 「컨트롤러」 탭의 「RADIUS 인증 서버」 묶음에서 「서버 추가」를 누르고 서버 IP `10.20.100.10`, 포트 `1812`, 공유 비밀 `Radius#Key1`을 넣은 뒤 「적용」을 누른다.

![화면 8-12](images/ch08/screen-08-12.png)

**화면 8-12.** WLC1 「컨트롤러」 탭. 관리 인터페이스(표 8-7)와 RADIUS 인증 서버 `10.20.100.10`, 포트 1812, 공유 비밀 `Radius#Key1`이 들어 있다.
<!-- 촬영: na-08b 정답 적용, WLC1 컨트롤러 탭. shots/ch08.json 08-12 -->

4. WLC1 「WLAN」 탭에서 「WLAN 추가」를 두 번 눌러 표 8-8의 두 WLAN을 넣는다. ID 1은 프로필 STAFF, SSID NURI-STAFF, 보안 WPA2-Enterprise, 인터페이스 「staff (VLAN 10)」, ID 2는 프로필 GUEST, SSID NURI-GUEST, 보안 WPA2-PSK, 암호 `NuriGuest2026`, 인터페이스 「guest (VLAN 40)」이다. 「사용」은 켜고 「숨김」은 끈 채 「적용」을 누른다.

![화면 8-13](images/ch08/screen-08-13.png)

**화면 8-13.** WLC1 「WLAN」 탭. NURI-STAFF는 WPA2-Enterprise로 staff(VLAN 10)에, NURI-GUEST는 WPA2-PSK로 guest(VLAN 40)에 묶여 있다.
<!-- 촬영: na-08b 정답 적용, WLC1 WLAN 탭. shots/ch08.json 08-13 -->

Enterprise WLAN에는 PSK 칸을 비운다. 인증은 「컨트롤러」 탭의 RADIUS 서버가 맡는다. 적용하는 순간 조인한 LAP1·LAP2가 두 SSID를 함께 송출한다. AP에는 아무것도 설정하지 않았다.

5. 직원 노트북에서 SSID 목록을 본다.

**C8-21.** STAFF-1 명령 프롬프트
```cmd
C:\> netsh wlan show networks
```
- 목적: LAP가 WLC1에서 받은 두 SSID를 송출하는지 본다.

```
There are 2 networks currently visible.

SSID 1 : NURI-GUEST
    Network type            : Infrastructure
    Authentication          : WPA2-Personal
    Encryption              : CCMP
    Signal                  : 72%
    Channel                 : 1

SSID 2 : NURI-STAFF
    Network type            : Infrastructure
    Authentication          : WPA2-Enterprise
    Encryption              : CCMP
    Signal                  : 72%
    Channel                 : 1
```

두 SSID가 같은 채널 1로 보인다. 둘 다 가장 가까운 LAP1이 내는 SSID이기 때문이다. 경량 AP의 채널은 「설정」 탭의 「채널」이 「자동」이면 시뮬레이터가 이름 순서로 1·6·11을 차례로 준다. LAP1은 1, LAP2는 6이다.

6. STAFF-1 「무선」 탭에서 NURI-STAFF를 「선택」하고 「사용자 이름(PEAP)」에 `kim`, 「암호(PEAP)」에 `Kim#Pass1`을 넣고 「연결」을 누른다. 상태 줄이 「연결 안 됨 — RADIUS 서버 응답이 없습니다(주소·공유 비밀·경로 확인)」이다. WLC1은 SRV에 RADIUS 요청을 보냈지만 SRV의 인증 서비스가 꺼져 있고 WLC1이 RADIUS 클라이언트로 등록되어 있지도 않다.

7. SRV 창의 「AAA」 탭에서 「AAA 서버 사용」을 켠다. 「클라이언트 (라우터·스위치)」 줄에 이름 `WLC1`, IP `10.20.100.5`, 키 `Radius#Key1`, 프로토콜 「RADIUS」를 넣고 「추가」를 누른다. 「사용자」 줄에 `kim`/`Kim#Pass1`, `lee`/`Lee#Pass2`를 차례로 넣고 「추가」를 누른다. 퇴사자 park는 넣지 않는다. 이 탭은 「추가」를 누르는 즉시 반영된다.

![화면 8-14](images/ch08/screen-08-14.png)

**화면 8-14.** SRV의 「AAA」 탭. RADIUS 클라이언트 WLC1(`10.20.100.5`, 키 `Radius#Key1`)과 사용자 kim, lee가 등록되어 있다.
<!-- 촬영: na-08b 정답 적용, SRV AAA 탭. shots/ch08.json 08-14 -->

SRV는 출발지가 `10.20.100.5`이고 공유 비밀이 맞는 RADIUS 요청에만 답한다. WLC1이 RADIUS 요청을 관리 인터페이스 주소로 보내므로 클라이언트 IP는 관리 주소를 적는다. 등록을 마치면 STAFF-1의 상태 줄이 「연결됨: NURI-STAFF — LAP1 (컨트롤러 WLC1), 채널 1, WPA2-Enterprise」로 바뀐다.

8. STAFF-1 「데스크톱」 탭에서 DHCP를 고르고 「적용」을 누른다.

**C8-22.** STAFF-1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
C:\> ipconfig
```
- 목적: Enterprise 인증으로 붙었는지, VLAN 10의 주소를 받았는지 본다.

```
    State                  : connected
    SSID                   : NURI-STAFF
    BSSID                  : 00:a2:23:cc:5c:01
...
    Authentication         : WPA2-Enterprise
    Cipher                 : CCMP
    Connection mode        : Profile
    Channel                : 1
...
   IPv4 Address....................: 10.20.10.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

`Authentication`이 `WPA2-Enterprise`이다. 주소 `10.20.10.11`은 R1 풀 STAFF에서 제외 범위 `.1`~`.10` 다음 주소이다. WLAN NURI-STAFF → 인터페이스 staff → VLAN 10 → R1 Gi0/0.10 → 풀 STAFF 순서로 주소가 정해졌다.

9. STAFF-2는 NURI-STAFF에 `lee`/`Lee#Pass2`로, GUEST-1은 NURI-GUEST에 WPA2-PSK 암호 `NuriGuest2026`으로 연결한다. 두 노트북 모두 「데스크톱」 탭에서 DHCP를 적용한다.

**C8-23.** STAFF-2 명령 프롬프트
```cmd
C:\> ipconfig
C:\> ping 10.20.100.10
```
- 목적: LAP2를 거쳐 붙은 STAFF-2가 VLAN 10 주소를 받고 서버 VLAN의 SRV에 닿는지 본다.

```
   IPv4 Address....................: 10.20.10.12
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
...
Request timed out.
Reply from 10.20.100.10: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

첫 요청은 R1이 SRV의 MAC 주소를 ARP로 찾는 동안 버려졌다. `TTL=127`은 R1 하나를 지났다는 뜻이다. STAFF-2는 LAP2에 붙었지만 같은 WLAN이므로 STAFF-1과 같은 VLAN 10에 있다.

**C8-24.** GUEST-1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
C:\> ipconfig
C:\> ping 203.0.113.80
```
- 목적: 손님 노트북이 WPA2-PSK로 붙어 VLAN 40 주소를 받고 외부 WEB에 닿는지 본다.

```
    SSID                   : NURI-GUEST
...
    Authentication         : WPA2-Personal
...
   IPv4 Address....................: 10.20.40.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.40.1
...
Reply from 203.0.113.80: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

같은 LAP1에 붙은 STAFF-1과 GUEST-1이 SSID에 따라 다른 VLAN(10, 40)의 주소를 받았다.

**C8-25.** GUEST-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.1
```
- 목적: 손님 VLAN에서 직원 VLAN의 게이트웨이로 가는 통신이 열려 있는지 본다.

```
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

응답이 온다. VLAN을 나눠 브로드캐스트 도메인은 갈렸지만 R1이 VLAN 40과 VLAN 10 사이를 라우팅한다. 손님이 직원 VLAN에 닿지 못하게 하려면 ACL이 필요하다(NB 6장, NH팩). 이 실습의 채점 범위 밖이다.

10. WLC1 「AP·클라이언트」 탭에서 전체 상태를 확인한다.

![화면 8-15](images/ch08/screen-08-15.png)

**화면 8-15.** WLC1의 「AP·클라이언트」 탭. 조인한 AP 두 대(DHCP 옵션 43)와 클라이언트 세 대가 보인다. STAFF-1·STAFF-2는 VLAN 10에 사용자 kim·lee로, GUEST-1은 VLAN 40에 붙어 있다.
<!-- 촬영: na-08b 정답 적용, WLC1 AP·클라이언트 탭. shots/ch08.json 08-15 -->

클라이언트 표의 「AP」 칸은 노트북이 붙은 LAP, 「VLAN」 칸은 WLAN의 인터페이스가 정한 VLAN, 「사용자」 칸은 Enterprise 인증에 쓴 계정이다. 남길 기록으로 이 탭의 조인 목록을 적어 둔다.

11. 퇴사자 노트북을 확인한다. OLD-NB 창의 「무선」 탭을 연다.

![화면 8-16](images/ch08/screen-08-16.png)

**화면 8-16.** OLD-NB의 「무선」 탭. park 계정으로 NURI-STAFF에 붙으려 하지만 「연결 안 됨 — RADIUS 서버가 인증을 거부했습니다」이다.
<!-- 촬영: na-08b 정답 적용, OLD-NB 무선 탭. shots/ch08.json 08-16 -->

**C8-26.** OLD-NB 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
```
- 목적: 퇴사자 노트북이 연결되지 않았는지 명령으로 확인한다.

```
    State                  : disconnected
    Radio status           : Hardware On
```

6단계의 STAFF-1과 이유가 다르다. STAFF-1은 서버가 답하지 않아 실패했고 OLD-NB는 서버가 답했지만 거부했다. SRV에 park 계정이 없기 때문이다. 장의 첫 단락에 나온 퇴사자 문제를 Enterprise에서는 인증 서버의 계정 하나로 다룬다. 다른 직원의 노트북 설정은 바꾸지 않는다.

**C8-27.** R1 콘솔
```ios
R1> enable
R1# show ip dhcp binding
```
- 목적: R1이 VLAN 99·10·40에 나눠 준 주소를 한 번에 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.99.11      00A2.23CC.5C01          --                      Automatic
10.20.99.12      00F2.DF18.B501          --                      Automatic
10.20.10.11      0002.C58C.7502          --                      Automatic
10.20.10.12      00BE.E4B8.D602          --                      Automatic
10.20.40.11      001E.DCB3.2F02          --                      Automatic
```

LAP 두 대, 직원 노트북 두 대, 손님 노트북 한 대가 각자의 VLAN 풀에서 주소를 받았다. `0002.C58C.7502`는 STAFF-1의 Wireless0 MAC 주소이다(화면 8-15의 MAC 칸과 같다). 무선 클라이언트도 R1에게는 VLAN 10의 PC 한 대로 보인다.

![화면 8-17](images/ch08/screen-08-17.png)

**화면 8-17.** 실습 8-4를 마친 na-08b 캔버스. WLC1에서 LAP1·LAP2로 가는 가는 점선이 CAPWAP 조인, LAP에서 노트북으로 가는 점선이 무선 연결이다. OLD-NB에는 선이 없다.
<!-- 촬영: na-08b 정답 적용, 캔버스 전체 보기. shots/ch08.json 08-17 -->

상단의 「채점」을 누른다. 13개 항목이 모두 통과하면 `18 / 18점 (100%)`이 나온다.

![화면 8-18](images/ch08/screen-08-18.png)

**화면 8-18.** na-08b 채점 결과. LAP 조인, 옵션 43, WLAN 두 개, 노트북 연결과 주소, 통신, 퇴사자 미연결까지 13개 항목이 통과했다.
<!-- 촬영: na-08b 정답 적용 뒤 채점. shots/ch08.json 08-18 -->

#### 결과가 다를 때

- 직원 노트북이 「RADIUS 서버 응답이 없습니다」에 머문다: SRV 「AAA」 탭의 클라이언트 IP가 WLC1 관리 주소(`10.20.100.5`)인지, 키가 WLC1 「컨트롤러」 탭의 공유 비밀과 같은지, 「AAA 서버 사용」이 켜져 있는지 본다. 공유 비밀이 다르면 서버가 답하지 않아 같은 메시지가 나온다.
- 「RADIUS 서버가 인증을 거부했습니다」이다: 서버가 답했으므로 경로와 공유 비밀은 맞다. 사용자 이름과 암호를 SRV 「사용자」 목록과 비교한다.
- 노트북은 붙었는데 주소가 `169.254.x.x`이다: DHCP 응답이 오지 않았다. SW1 Fa0/1의 허용 VLAN에 그 WLAN의 VLAN이 있는지(`show interfaces trunk`) 본다. Fa0/1을 VLAN 100 액세스 포트로 두고 관리 인터페이스를 태그 없이 쓰면 조인과 인증은 되지만 VLAN 10·40 프레임이 지나가지 못해 모든 노트북이 이 상태가 된다.
- 손님 노트북이 `10.20.10.x`를 받았다: NURI-GUEST WLAN의 인터페이스가 staff로 되어 있다. 「WLAN」 탭의 「인터페이스」 칸을 guest로 고친다.
- `netsh wlan show networks`에 SSID가 하나도 없다: LAP가 조인하지 않았거나(실습 8-3) WLAN의 「사용」이 꺼져 있다.

#### 원상복구

랩을 다시 불러온다.

## 8.6 누리마켓 본사 무선 계획

실습 8-4의 구성을 본사 n1 토폴로지에 옮기면 다음과 같다. 손님 무선은 4장 표 4-7에서 비워 둔 VLAN 40(`10.20.40.0/24`)에 WPA2-PSK로, 직원 무선은 WPA2-Enterprise로 인증한 뒤 부서 VLAN으로 보낸다. 층마다 경량 AP를 한 대씩 접근 스위치 HQ-A1·HQ-A2의 남는 포트에 VLAN 99 액세스 포트로 붙인다. WLC1은 분배 스위치 HQ-D1에 트렁크로 붙인다.

![도식 8-7](images/ch08/diagram-08-07.png)
<!-- 도식 원본: diagrams/ch08/diagram-08-07.mmd -->

**도식 8-7.** 누리마켓 n1 무선 배치안. WLC1은 HQ-D1에 트렁크로, 층별 LAP는 HQ-A1·HQ-A2의 Fa0/20(VLAN 99)에 붙는다.

**표 8-10.** 누리마켓 본사 무선 계획(안).

| 항목 | 값 | 비고 |
|---|---|---|
| WLC1 관리 인터페이스 | VLAN 99, `10.20.99.5/24`, 게이트웨이 `10.20.99.1` | AP와 같은 서브넷 |
| WLC1 연결 | HQ-D1 트렁크, 허용 VLAN 10·40·99 | 직원 VLAN을 더 쓰면 허용 목록에 더한다 |
| LAP | HQ-A1·HQ-A2 Fa0/20, VLAN 99 액세스, DHCP | 표 4-7에서 Fa0/19~24는 비어 있다 |
| AP용 DHCP | VLAN 99 풀, 옵션 43 `f104.0a14.6305` | `10.20.99.5`를 TLV로 쓴 값 |
| NURI-STAFF | WPA2-Enterprise, 부서 VLAN(실습은 VLAN 10) | 인증 서버는 NH 5장에서 정한다 |
| NURI-GUEST | WPA2-PSK, VLAN 40, `10.20.40.0/24` | 직원 VLAN으로 가는 통신은 ACL로 막는다(NH팩) |
| 채널(2.4GHz) | 1층 LAP 1, 2층 LAP 6 | 세 번째 AP를 더하면 11 |

WLC1 관리 인터페이스를 AP와 같은 VLAN 99에 두면 LAP는 브로드캐스트로도 WLC1을 찾는다. 그래도 옵션 43을 넣어 둔다. 나중에 WLC를 서버 VLAN으로 옮기거나 지사 AP가 본사 WLC에 조인할 때 DHCP 풀을 고치지 않아도 된다. 옵션 값은 표 8-6의 방법으로 `10.20.99.5` → `0a.14.63.05`를 계산해 `f104.0a14.6305`가 된다.

직원 무선을 부서마다 다른 VLAN으로 나눌지(WLAN을 부서 수만큼 두거나 RADIUS가 사용자마다 VLAN을 정함), 직원 무선 전용 VLAN을 새로 둘지는 주소 계획에 아직 없다. 10장 종합 평가 전에 정한다.

## 8.7 실제 장비와의 차이

- 설정 방법: xOC NetSim의 무선 공유기·WLC·경량 AP는 장비 창의 설정 화면으로만 구성한다. 실제 Cisco WLC는 CLI(AireOS의 `show ap summary`, `config wlan` 등, Catalyst 9800의 IOS XE 명령)와 웹 관리 화면을 함께 가진다. 실제 WLC의 화면 구성과 메뉴 이름은 이 장의 탭과 다르다.
- 채널과 간섭: 채널은 설정 값으로만 저장되고 같은 채널·겹치는 채널의 간섭을 계산하지 않는다. 신호 범위는 캔버스 거리(기본 450)로 정하고 `Signal`은 거리로 계산한 값이다. 실제 무선은 벽·출력·안테나와 이웃 AP에 따라 달라지므로 현장에서는 사이트 조사로 확인한다.
- 경량 AP 채널: 「자동」이면 시뮬레이터가 LAP 이름 순서로 1·6·11을 준다. 실제 Cisco WLC는 RRM(Radio Resource Management)의 동적 채널 할당이 주변 AP와 간섭을 측정해 정한다.
- CAPWAP: 데이터 터널을 홉마다 따라가지 않는다. LAP가 WLC 관리 주소의 UDP 5246·5247에 닿는지로 조인을 정한다. Discovery·Join 메시지, DTLS 암호화, AP 이미지 내려받기는 없다. WLC를 찾는 방법은 정적 지정, DHCP 옵션 43, 같은 서브넷 브로드캐스트 세 가지이고 DNS 조회와 표준 DHCP 옵션 138(RFC 5417)은 없다.
- 인증: WPA2의 4단계 핸드셰이크와 802.1X·EAP 교환이 없다. Enterprise 인증은 RADIUS 요청이 망을 지나 서버에 닿는지와 계정 일치로 정한다. 공유 비밀이 다르면 서버가 답하지 않는 것으로 처리한다. 노트북 창의 「PEAP」 표시는 칸 이름이고 PEAP 절차를 흉내 내지 않는다.
- `netsh wlan show interfaces`: `Radio type`은 항상 `802.11n`, 송수신 속도는 144로 고정이다. 경량 AP에 붙은 노트북의 `BSSID`는 LAP 유선 포트(Gi0)의 MAC 주소이다. 실제 BSSID는 AP 무선 인터페이스(SSID마다)의 MAC 주소이다. 연결이 끊긴 상태의 `Radio status`도 실제 Windows는 `Hardware On`, `Software On` 두 줄이다.
- 시뮬레이션 모드: 802.11 프레임과 CAPWAP 구간을 이벤트로 기록하지 않는다. RADIUS 요청은 UDP로 기록된다.

## 8.8 정리

- AP는 무선 클라이언트의 프레임을 유선 LAN으로 넘기는 2계층 브리지이다. SSID는 AP가 내는 무선 네트워크의 이름이다. 노트북의 Wireless0에는 케이블이 없고 `netsh wlan show networks`로 주변 SSID를, `netsh wlan show interfaces`로 연결 상태를 본다(표 8-1, 도식 8-2).
- 2.4GHz 채널은 5MHz 간격이고 신호 폭은 약 22MHz라 이웃 채널이 겹친다. 겹치지 않는 채널은 1·6·11이다. 공유기의 채널을 1로 바꾸자 노트북의 `Channel`이 따라 바뀌었다(표 8-2, 도식 8-3).
- WPA2-PSK는 공유 암호를 아는 모든 기기가 붙고 WPA2-Enterprise는 인증 서버가 사용자마다 허락한다. 보안이 다른 NEIGHBOR는 같은 SSID에 붙지 못했다. 퇴사자 park의 노트북은 RADIUS가 거부했다(표 8-3).
- 무선 공유기는 라우터·스위치·AP를 겸한다. LAN 주소, DHCP 범위(`.100`부터), DNS, NAT, SSID·WPA2-PSK·채널 11을 설정 창에서 넣고 노트북 두 대와 PC1이 `10.20.10.100`~`.102`를 받아 WEB에 닿았다(표 8-4, 표 8-5). na-08a 16/16점.
- 경량 AP는 DHCP 옵션 43(`f1` + 길이 + 주소)으로 다른 서브넷의 WLC를 찾아 CAPWAP(UDP 5246·5247)으로 조인한다. 옵션 없이 주소만 받은 LAP는 조인하지 못했고 `f104.0a14.6405`를 넣자 두 대가 조인했다. WLAN → 동적 인터페이스 → VLAN 대응으로 직원은 VLAN 10, 손님은 VLAN 40 주소를 받았다(표 8-6, 표 8-8). na-08b 18/18점.

## 8.9 확인 문제

1. 2.4GHz에서 범위가 서로 겹치는 이웃 AP 세 대의 채널을 정하라. 채널 1·3·5를 쓰면 무엇이 문제인가?
2. 퇴사자가 생겼을 때 WPA2-PSK와 WPA2-Enterprise에서 각각 해야 할 일은 무엇인가?
3. `option 43 hex f104.0a14.6405`가 가리키는 WLC 주소는 무엇인가? WLC 관리 주소가 `10.20.100.20`이면 값은 무엇인가?
4. 노트북이 NURI-GUEST에 붙었는데 `10.20.10.x` 주소를 받았다. 어느 대응이 잘못되었는가?
5. WLC와 스위치 사이 포트를 VLAN 100 액세스 포트로 두고 WLC 관리 인터페이스를 태그 없이(VLAN 0) 설정했다. LAP 조인, 직원 인증, 노트북 주소 가운데 무엇이 동작하지 않는가?
6. 노트북 상태 줄이 「RADIUS 서버 응답이 없습니다」일 때와 「RADIUS 서버가 인증을 거부했습니다」일 때 각각 먼저 볼 곳은 어디인가?

### 답

1. 1·6·11. 채널 1·3·5는 중심 간격이 10MHz라 22MHz 폭의 신호가 서로 겹쳐 인접 채널 간섭이 생긴다.
2. PSK는 공유 암호를 바꾸고 남은 모든 기기에 새 암호를 넣는다. Enterprise는 인증 서버에서 그 사용자 계정만 지운다(OLD-NB의 park).
3. `0a.14.64.05` = `10.20.100.5`. `10.20.100.20`은 `0a.14.64.14`이므로 `option 43 hex f104.0a14.6414`.
4. WLAN NURI-GUEST의 인터페이스가 staff(VLAN 10)로 되어 있다. guest(VLAN 40)로 고친다.
5. 노트북 주소. 관리 VLAN 100은 액세스 포트로 지나가므로 LAP 조인과 RADIUS 인증은 되지만 VLAN 10·40 태그 프레임이 지나가지 못해 DHCP 응답이 오지 않는다(`169.254.x.x`). 포트를 트렁크로 만들고 허용 VLAN에 10·40·100을 넣는다.
6. 응답 없음: 서버의 RADIUS 클라이언트 IP(WLC 관리 주소)·공유 비밀·AAA 서비스 켜짐과 WLC에서 서버까지의 경로. 거부: 서버의 사용자 목록과 노트북의 사용자 이름·암호.

## 참고 자료

- [1] IEEE 802.11 Wireless LAN Working Group. https://www.ieee802.org/11/
- [2] Wi-Fi Alliance, Security(WPA2·WPA3). https://www.wi-fi.org/discover-wi-fi/security
- [3] RFC 5415, Control And Provisioning of Wireless Access Points (CAPWAP) Protocol Specification. https://www.rfc-editor.org/rfc/rfc5415
- [4] RFC 5416, CAPWAP Protocol Binding for IEEE 802.11. https://www.rfc-editor.org/rfc/rfc5416
- [5] RFC 5417, CAPWAP Access Controller DHCP Option. https://www.rfc-editor.org/rfc/rfc5417
- [6] RFC 2132, DHCP Options and BOOTP Vendor Extensions(옵션 43). https://www.rfc-editor.org/rfc/rfc2132
- [7] RFC 2865, Remote Authentication Dial In User Service (RADIUS). https://www.rfc-editor.org/rfc/rfc2865
- [8] Cisco, "Configure DHCP Option 43 for Lightweight Access Points". https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wireless-lan-wlan/97066-dhcp-option-43-00.html
- [9] Cisco Meraki, "Channel Planning Best Practices". https://documentation.meraki.com/MR/Wi-Fi_Basics_and_Best_Practices/Channel_Planning_Best_Practices

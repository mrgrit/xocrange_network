# 5장. VLAN 간 라우팅

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 9ac01d8). 화면 촬영 반영.

4장에서 누리마켓 본사의 부서를 VLAN으로 나눈 뒤 영업팀에서 문의가 들어왔다. 같은 층 개발팀의 파일 서버에 접속이 되지 않는다는 내용이다. 영업 PC와 개발 PC는 같은 층 스위치 `HQ-A1`에 꽂혀 있다. 케이블과 포트는 모두 정상이다. VLAN을 나눈 순간 두 부서는 서로 다른 브로드캐스트 도메인, 서로 다른 IP 네트워크가 되었다. 본사에는 분배 L3 스위치 `HQ-D1`이 막 들어왔다. 창고 사무실에는 예산 때문에 라우터 한 대만 둘 수 있다. VLAN으로 나눈 부서끼리 통신해야 할 때, 라우터 한 대와 트렁크로 할지 L3 스위치로 할지 어떻게 정하고 각각 어떻게 설정하는가?

## 학습 목표

1. 서로 다른 VLAN의 PC가 통신하려면 3계층 장비가 필요한 이유를 기본 게이트웨이와 ARP 동작으로 설명한다.
2. 라우터 하위 인터페이스에 `encapsulation dot1Q`와 주소를 설정해 router-on-a-stick을 구성하며 native VLAN 하위 인터페이스를 구별한다.
3. L3 스위치에서 `ip routing`을 켜고 SVI에 게이트웨이 주소를 주어 VLAN 간 라우팅을 구성한다. SVI가 `up up`이 되는 조건을 확인한다.
4. 스위치 포트를 `no switchport`로 라우티드 포트로 바꾸고 SVI·라우티드 포트·하위 인터페이스의 쓰임을 비교한다.
5. 시뮬레이션 모드에서 두 방식의 패킷 경로를 비교하고 누리마켓 본사의 게이트웨이를 `HQ-D1`의 SVI로 옮긴다.

![도식 5-1](images/ch05/diagram-05-01.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-01.mmd -->

**도식 5-1.** 5장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 CLI 탭, PC 창의 「데스크톱」·「명령 프롬프트」 탭, 상단 「시뮬레이션」 패널 |
| 선행 조건 | 1장(관리 SVI, `ip default-gateway`), 2장(ARP, 시뮬레이션 모드), 3장(`show ip route`의 `C`·`L`), 4장(액세스·트렁크 포트, 802.1Q 태그, native VLAN, 허용 VLAN) |
| 실습 랩 | `NA 5-1 — Router-on-a-stick VLAN 간 라우팅`(na-05a-router-on-a-stick), `NA 5-2 — L3 스위치 VLAN 간 라우팅과 라우티드 업링크`(na-05b-l3-switch-intervlan), `NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로`(na-05c-hq-svi) |
| 완료 기준 | 서로 다른 VLAN의 PC 사이 ping이 성공하고 na-05a 채점 24/24점, na-05b 채점 22/22점, na-05c 채점 24/24점(각 100%) |
| 남길 기록 | GW1의 `show ip interface brief`(하위 인터페이스 줄), CORE1의 `show interfaces GigabitEthernet0/1 switchport`, `HQ-D1`의 `show ip interface brief`(Vlan10·20·30·40·99 줄), 표 5-6의 이벤트 수 |
| 원상복구 | 랩 다시 불러오기. na-05c의 끝 상태는 6장 `na-06b`와 9장 `na-09a`의 시작 상태에 들어 있다 |

## 5.1 VLAN 사이에는 3계층 장비가 필요하다

VLAN 하나는 브로드캐스트 도메인 하나이다. 이 책의 주소 계획에서는 IP 서브넷 하나와 짝을 이룬다(3.6의 `10.20.v.0/24`). VLAN 10의 PC `10.20.10.21`이 VLAN 20의 PC `10.20.20.22`에 패킷을 보낼 때 PC가 하는 판단은 2.5에서 본 것과 같다. 자기 주소와 마스크로 목적지가 다른 네트워크라고 판단하면, 목적지 PC의 MAC 주소 대신 기본 게이트웨이의 MAC 주소를 ARP로 찾아 그 MAC 주소로 프레임을 보낸다.

ARP 요청은 브로드캐스트라서 보낸 PC의 VLAN 안에서만 퍼진다. 스위치는 VLAN 10에서 받은 프레임을 VLAN 20 포트로 내보내지 않는다. 그래서 게이트웨이는 VLAN 10 안에 있으면서 VLAN 20에도 닿아 있어야 한다. 두 VLAN에 각각 주소를 가진 인터페이스를 두고 그 사이에서 패킷을 라우팅하는 장비가 있어야 VLAN 사이 통신이 된다. 이 동작을 VLAN 간 라우팅(inter-VLAN routing)이라고 부른다.

VLAN마다 라우팅하는 인터페이스를 두는 방법은 세 가지이다.

![도식 5-2](images/ch05/diagram-05-02.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-02.mmd -->

**도식 5-2.** VLAN 간 라우팅의 세 방식. 라우팅하는 인터페이스가 물리 포트, 하위 인터페이스, SVI로 다르다.

**표 5-1.** VLAN 간 라우팅 방식 비교.

| 방식 | VLAN마다 쓰는 인터페이스 | 라우터·스위치 사이 링크 | VLAN 간 트래픽이 지나는 곳 | 쓰는 곳 |
|---|---|---|---|---|
| VLAN마다 라우터 포트 | 라우터 물리 포트 하나 | VLAN 수만큼의 액세스 링크 | VLAN마다 다른 링크 | VLAN이 두세 개인 작은 사무실. 라우터 포트 수가 VLAN 수를 제한한다 |
| router-on-a-stick | 라우터 하위 인터페이스(`G0/1.10`) | 트렁크 하나 | 모든 VLAN 간 트래픽이 그 트렁크 하나를 오르내린다 | L3 스위치가 없는 지점·창고. 라우터 포트 하나로 VLAN 여러 개 |
| L3 스위치 | SVI(`interface vlan 10`) | 층 스위치마다 트렁크 | L3 스위치 안에서 라우팅. 층마다 자기 업링크만 쓴다 | 본사 분배 계층. 이 책의 `HQ-D1` |

어느 방식이든 PC의 기본 게이트웨이는 그 VLAN에 붙은 라우팅 인터페이스의 주소이다. 이 책의 규칙은 서브넷의 첫 주소(`10.20.v.1`)를 게이트웨이로 쓰는 것이다(3.2).

### 실습 5-1. 게이트웨이가 없는 VLAN 사이 ping (약 10분)

- 목표: VLAN만 나눈 상태에서 다른 VLAN으로 보낸 ping이 PC 안에서 멈추는 지점을 시뮬레이션 이벤트로 확인한다.
- 랩: `NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로`(na-05c-hq-svi)의 시작 상태. 층 스위치에 VLAN과 PC 포트 배정은 되어 있고 `HQ-D1`에는 호스트 이름만 있다. PC에는 주소만 있고 기본 게이트웨이가 없다.

1. NetSim 상단의 「실습」을 누르고 `NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로`를 연다. 과제 창은 닫아 둔다.

![화면 5-1](images/ch05/screen-05-01.png)

**화면 5-1.** na-05c의 캔버스. 위에 `HQ-D1`, 가운데 층 스위치 `HQ-A1`·`HQ-A2`, 아래에 층마다 PC 세 대가 있다.
<!-- 촬영: na-05c를 연 직후, 과제 창 닫음, 페이지 전체. shots/ch05.json 05-01 -->

2. PC10-1(1층 영업, `HQ-A1` Fa0/1)의 주소를 확인한다.

**C5-01.** PC10-1 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: PC10-1의 주소·마스크·기본 게이트웨이를 확인한다.

```
   IPv4 Address....................: 10.20.10.21
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 0.0.0.0
```

`Default Gateway`가 `0.0.0.0`이면 기본 게이트웨이가 없다.

3. 상단의 「시뮬레이션」을 눌러 이벤트 창을 연다.

**C5-02.** PC10-1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.20.21
```
- 목적: 같은 층 개발 PC(PC20-1, VLAN 20)로 에코 요청 하나를 보내고 이벤트를 남긴다. `-n 1`은 요청을 하나만 보내는 옵션이다.

```
Request timed out.

Ping statistics for 10.20.20.21:
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트는 1개(PC10-1, ICMP 버림)뿐이다. 1번 줄을 눌러 상세를 연다.

```
ICMP 1번 · 0.001초
PC10-1 (장비 안)
ICMP 에코 요청 10.20.10.21 → 10.20.20.21
장비 안 결정
1. 패킷 생성: ICMP 에코 요청 10.20.10.21 → 10.20.20.21
2. 목적지 10.20.20.21: 다른 네트워크인데 기본 게이트웨이 없음 → 보내지 못함
```

결정 2가 PC의 판단이다. `10.20.10.21/24`와 `10.20.20.21`은 셋째 옥텟이 달라 다른 네트워크이다. 다른 네트워크로 보낼 곳이 정해져 있지 않으므로 패킷은 PC를 떠나지 못한다. 프레임이 링크를 건너지 않았으므로 스위치 이벤트도 없다.

4. 이벤트 창의 「지우기」를 누른다. PC10-1 창의 「데스크톱」 탭에서 기본 게이트웨이 칸에 `10.20.10.1`을 넣고 「적용」을 누른다. 이 주소는 VLAN 10의 게이트웨이로 정한 값이지만 아직 어느 장비에도 없다.

**C5-03.** PC10-1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.20.21
```
- 목적: 게이트웨이 주소만 넣었을 때 PC의 판단이 어떻게 바뀌는지 본다.

```
Request timed out.

Ping statistics for 10.20.20.21:
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

결과는 같지만 1번 이벤트의 결정이 달라진다.

```
장비 안 결정
1. 패킷 생성: ICMP 에코 요청 10.20.10.21 → 10.20.20.21
2. 목적지 10.20.20.21: 다른 네트워크 → 기본 게이트웨이 10.20.10.1로 보냄
3. ARP 표에 10.20.10.1 없음 → ARP 요청 브로드캐스트
4. ARP 요청에 응답이 없음 → 보내지 못함
```

![화면 5-2](images/ch05/screen-05-02.png)

**화면 5-2.** 게이트웨이를 넣은 뒤 PC10-1 이벤트(1번)의 상세. 결정 3에서 게이트웨이의 MAC을 ARP로 찾는다. 결정 4에서 응답이 없어 보내지 못한다.
<!-- 촬영: na-05c, PC10-1 게이트웨이 10.20.10.1 적용, 시뮬레이션 켬, ping -n 1 10.20.20.21, 1번 줄 상세. shots/ch05.json 05-02 -->

PC10-1은 이제 게이트웨이로 보내려 한다. 그러나 VLAN 10 안에 `10.20.10.1`을 가진 인터페이스가 없어 ARP에 아무도 응답하지 않는다. `HQ-A1`에는 VLAN 10의 다른 활성 포트가 없고 업링크 Gi0/1은 아직 VLAN 1의 액세스 포트라서 ARP 요청을 받을 장비가 없다. NetSim은 이때 ARP 이벤트를 따로 남기지 않고 결정 3·4로만 보인다. 이 VLAN에 `10.20.10.1`을 가진 라우팅 인터페이스를 두는 일이 5.2~5.6의 내용이다.

#### 결과가 다를 때

- 이벤트가 생기지 않는다: 상단 「시뮬레이션」 단추가 눌린 색인지 본다.
- C5-03의 결정 2가 여전히 「기본 게이트웨이 없음」이다: 데스크톱 탭에서 「적용」을 눌렀는지 `ipconfig`의 `Default Gateway`로 확인한다.

#### 원상복구

랩을 다시 불러온다. 실습 5-6에서 이 랩을 처음부터 다시 쓴다.

## 5.2 router-on-a-stick: 하위 인터페이스

router-on-a-stick은 라우터의 물리 인터페이스 하나와 스위치 사이를 트렁크로 이은 뒤 그 인터페이스를 VLAN마다 논리 인터페이스로 나눠 라우팅하는 구성이다. 라우터 쪽에서 나눈 논리 인터페이스를 하위 인터페이스(subinterface)라고 부른다. 이름은 물리 인터페이스 이름 뒤에 점과 번호를 붙여 `GigabitEthernet0/1.30`처럼 쓴다. 점 뒤의 번호는 관리자가 정하는 이름이라 VLAN 번호와 달라도 된다. 이 책은 읽기 쉽게 VLAN 번호와 같게 맞춘다.

하위 인터페이스가 어느 VLAN의 프레임을 받을지는 `encapsulation dot1Q <VLAN 번호>`로 정한다. 라우터는 트렁크에서 802.1Q 태그(4.2)의 VLAN 번호를 보고 그 번호가 설정된 하위 인터페이스로 프레임을 받는다. 그 하위 인터페이스에서 내보내는 프레임에는 같은 번호의 태그를 붙인다. 하위 인터페이스마다 그 VLAN의 게이트웨이 주소를 주면, 라우터 포트 하나가 VLAN 수만큼의 게이트웨이가 된다[2].

물리 인터페이스에는 주소를 주지 않고 `no shutdown`만 한다. 물리 인터페이스가 꺼져 있으면 그 아래의 하위 인터페이스도 모두 동작하지 않는다.

4.4의 native VLAN은 트렁크에서 태그 없이 보내는 VLAN이다. 스위치가 native VLAN 99의 프레임을 태그 없이 보내면, 라우터는 태그 없는 프레임을 받을 하위 인터페이스를 따로 알아야 한다. `encapsulation dot1Q 99 native`의 `native` 키워드가 그 지정이다. 이 하위 인터페이스는 태그 없는 프레임을 VLAN 99로 받는다. 내보낼 때도 태그를 붙이지 않는다. 스위치 트렁크의 native VLAN 번호와 라우터의 `native` 하위 인터페이스 번호가 같아야 한다.

![도식 5-3](images/ch05/diagram-05-03.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-03.mmd -->

**도식 5-3.** VLAN 30 PC에서 VLAN 20 PC로 가는 프레임. 같은 트렁크를 태그 30으로 올라가 태그 20으로 내려온다.

**표 5-2.** na-05a의 VLAN·주소·포트(과제 창 기준).

| VLAN | 이름 | 서브넷 | GW1 하위 인터페이스와 주소 | PC(포트) |
|---|---|---|---|---|
| 30 | OFFICE | `10.20.30.0/24` | `Gi0/1.30` `10.20.30.1` | PC-STAFF1 `.31`(SW-A Fa0/3), PC-STAFF2 `.32`(SW-B Fa0/3) |
| 20 | DEV | `10.20.20.0/24` | `Gi0/1.20` `10.20.20.1` | PC-LAB1 `.31`(SW-A Fa0/7) |
| 40 | GUEST | `10.20.40.0/24` | `Gi0/1.40` `10.20.40.1` | PC-GUEST1 `.31`(SW-B Fa0/9) |
| 99 | MGMT(native) | `10.20.99.0/24` | `Gi0/1.99` `10.20.99.1`, `native` | SW-A Vlan99 `.11`, SW-B Vlan99 `.12` |

연결은 GW1 Gi0/1 ↔ SW-A Gi0/1, SW-A Gi0/2 ↔ SW-B Gi0/2이다. PC 주소와 게이트웨이는 처음부터 들어 있다.

### 실습 5-2. Router-on-a-stick VLAN 간 라우팅 (약 40분)

- 목표: 스위치 두 대에 VLAN과 트렁크를 만들고 GW1에 하위 인터페이스를 설정해 VLAN 30·20·40 사이 ping과 관리 VLAN 접속을 연다.
- 랩: `NA 5-1 — Router-on-a-stick VLAN 간 라우팅`
- 예제: `examples/ch05/`

1. NetSim 상단의 「실습」에서 `NA 5-1 — Router-on-a-stick VLAN 간 라우팅`을 연다. 캔버스에 GW1, SW-A, SW-B, PC 네 대가 놓인다.
2. SW-A 콘솔을 열고 VLAN을 만든다.

**C5-04.** SW-A 콘솔
```ios
SW-A> enable
SW-A# configure terminal
SW-A(config)# vlan 30
SW-A(config-vlan)# name OFFICE
SW-A(config-vlan)# vlan 20
SW-A(config-vlan)# name DEV
SW-A(config-vlan)# vlan 40
SW-A(config-vlan)# name GUEST
SW-A(config-vlan)# vlan 99
SW-A(config-vlan)# name MGMT
SW-A(config-vlan)# exit
```
- 목적: 표 5-2의 VLAN 네 개를 이름과 함께 만든다. VLAN 설정 모드에서 `vlan 20`을 치면 다음 VLAN의 설정으로 넘어간다(4.1).

**C5-05.** SW-A 콘솔, 전역 설정 모드
```ios
SW-A(config)# interface FastEthernet0/3
SW-A(config-if)# switchport mode access
SW-A(config-if)# switchport access vlan 30
SW-A(config-if)# exit
SW-A(config)# interface FastEthernet0/7
SW-A(config-if)# switchport mode access
SW-A(config-if)# switchport access vlan 20
SW-A(config-if)# end
SW-A# show vlan brief
```
- 목적: PC-STAFF1·PC-LAB1의 포트를 액세스 포트로 각 VLAN에 넣고 확인한다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
...
20   DEV                              active    Fa0/7
30   OFFICE                           active    Fa0/3
40   GUEST                            active    
99   MGMT                             active    
```

VLAN 40과 99에는 SW-A의 액세스 포트가 없다. 두 VLAN은 트렁크로만 나른다.

**C5-06.** SW-A 콘솔, 특권 EXEC 모드
```ios
SW-A# configure terminal
SW-A(config)# interface range GigabitEthernet0/1 - 2
SW-A(config-if)# switchport mode trunk
SW-A(config-if)# switchport trunk native vlan 99
SW-A(config-if)# end
SW-A# show interfaces trunk
```
- 목적: GW1 쪽(Gi0/1)과 SW-B 쪽(Gi0/2)을 함께 트렁크로 고정하고 native VLAN을 99로 바꾼다. `interface range`는 여러 포트에 같은 설정을 한 번에 넣는다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/2       on           802.1q         trunking      99
```

Gi0/1이 목록에 없다. 건너편 GW1의 Gi0/1이 아직 꺼져 있어 링크가 내려가 있기 때문이다. 라우터는 DTP(4.3)를 하지 않으므로 라우터와 잇는 스위치 포트는 협상에 기대지 않고 `switchport mode trunk`로 고정한다.

**C5-07.** SW-B 콘솔
```ios
SW-B> enable
SW-B# configure terminal
SW-B(config)# vlan 30
SW-B(config-vlan)# name OFFICE
SW-B(config-vlan)# vlan 20
SW-B(config-vlan)# name DEV
SW-B(config-vlan)# vlan 40
SW-B(config-vlan)# name GUEST
SW-B(config-vlan)# vlan 99
SW-B(config-vlan)# name MGMT
SW-B(config-vlan)# exit
SW-B(config)# interface FastEthernet0/3
SW-B(config-if)# switchport mode access
SW-B(config-if)# switchport access vlan 30
SW-B(config-if)# exit
SW-B(config)# interface FastEthernet0/9
SW-B(config-if)# switchport mode access
SW-B(config-if)# switchport access vlan 40
SW-B(config-if)# exit
SW-B(config)# interface GigabitEthernet0/2
SW-B(config-if)# switchport mode trunk
SW-B(config-if)# switchport trunk native vlan 99
SW-B(config-if)# end
```
- 목적: SW-B에 같은 VLAN을 만들고 PC-STAFF2·PC-GUEST1 포트와 SW-A 쪽 트렁크를 설정한다.

3. 라우터를 설정하기 전에 현재 상태를 확인한다.

**C5-08.** PC-STAFF1 명령 프롬프트
```cmd
C:\> ping 10.20.30.32
C:\> ping 10.20.20.31
```
- 목적: 같은 VLAN(스위치 두 대를 건너는 PC-STAFF2)과 다른 VLAN(PC-LAB1)으로 각각 ping을 보낸다.

```
C:\>ping 10.20.30.32

Pinging 10.20.30.32 with 32 bytes of data:

Reply from 10.20.30.32: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
C:\>ping 10.20.20.31

Pinging 10.20.20.31 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.
```

같은 VLAN 30은 트렁크를 건너 통하고(`TTL=128`, 라우터를 지나지 않음), VLAN 20으로는 실습 5-1과 같은 이유로 실패한다. PC-STAFF1의 게이트웨이 `10.20.30.1`이 아직 없다.

4. GW1 콘솔을 열고 VLAN 30의 하위 인터페이스를 만든다. 먼저 순서를 바꿔 주소부터 넣어 본다.

**C5-09.** GW1 콘솔
```ios
GW1> enable
GW1# configure terminal
GW1(config)# interface GigabitEthernet0/1.30
GW1(config-if)# ip address 10.20.30.1 255.255.255.0
```
- 목적: 캡슐화를 정하기 전에 주소를 넣으면 어떻게 되는지 본다.

```
GW1(config-if)#ip address 10.20.30.1 255.255.255.0
% Configuring IP routing on a LAN subinterface is only allowed if that
subinterface is already configured as part of an IEEE 802.10, IEEE 802.1Q,
or ISL vLAN.
```

하위 인터페이스는 어느 VLAN에 속하는지 정해야 주소를 받는다. 하위 인터페이스 설정 모드의 프롬프트는 NetSim에서 `GW1(config-if)#`이다. 실제 IOS는 `GW1(config-subif)#`로 보인다(5.7).

**C5-10.** GW1 콘솔, 하위 인터페이스 설정 모드
```ios
GW1(config-if)# encapsulation dot1Q 30
GW1(config-if)# ip address 10.20.30.1 255.255.255.0
GW1(config-if)# exit
GW1(config)# interface GigabitEthernet0/1
GW1(config-if)# no shutdown
GW1(config-if)# exit
```
- 목적: Gi0/1.30을 VLAN 30에 묶고 게이트웨이 주소를 준 뒤, 물리 인터페이스 Gi0/1을 켠다. 오류 없이 프롬프트만 돌아오면 들어갔다.

**C5-11.** GW1 콘솔, 전역 설정 모드
```ios
GW1(config)# interface GigabitEthernet0/1.20
GW1(config-if)# encapsulation dot1Q 20
GW1(config-if)# ip address 10.20.20.1 255.255.255.0
GW1(config-if)# exit
GW1(config)# interface GigabitEthernet0/1.40
GW1(config-if)# encapsulation dot1Q 40
GW1(config-if)# ip address 10.20.40.1 255.255.255.0
GW1(config-if)# exit
```
- 목적: VLAN 20·40의 하위 인터페이스를 같은 순서(캡슐화 → 주소)로 만든다.

**C5-12.** GW1 콘솔, 전역 설정 모드
```ios
GW1(config)# interface GigabitEthernet0/1.99
GW1(config-if)# encapsulation dot1Q 99 native
GW1(config-if)# ip address 10.20.99.1 255.255.255.0
GW1(config-if)# end
```
- 목적: 트렁크의 native VLAN 99를 받는 하위 인터페이스를 만든다. 스위치가 VLAN 99를 태그 없이 보내므로 `native`를 붙인다.

5. 하위 인터페이스 상태를 확인한다.

**C5-13.** GW1 콘솔, 특권 EXEC 모드
```ios
GW1# show ip interface brief
```
- 목적: 하위 인터페이스마다 주소와 상태를 확인한다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  administratively down down
GigabitEthernet0/1     unassigned      YES unset  up                    up
GigabitEthernet0/1.20  10.20.20.1      YES manual up                    up
GigabitEthernet0/1.30  10.20.30.1      YES manual up                    up
GigabitEthernet0/1.40  10.20.40.1      YES manual up                    up
GigabitEthernet0/1.99  10.20.99.1      YES manual up                    up
GigabitEthernet0/2     unassigned      YES unset  administratively down down
...
```

![화면 5-3](images/ch05/screen-05-03.png)

**화면 5-3.** GW1의 `show ip interface brief`. 물리 인터페이스 Gi0/1 아래에 하위 인터페이스 네 줄이 있다.
<!-- 촬영: na-05a 정답 적용 뒤 GW1 show ip interface brief. shots/ch05.json 05-03 -->

물리 인터페이스 `GigabitEthernet0/1`은 주소가 `unassigned`이고 `up up`이다. 주소는 하위 인터페이스 네 줄에 있다. 물리 인터페이스가 `administratively down`이면 하위 인터페이스 줄도 모두 내려간다.

**C5-14.** GW1 콘솔, 특권 EXEC 모드
```ios
GW1# show interfaces GigabitEthernet0/1.30
```
- 목적: 하위 인터페이스 하나의 주소와 VLAN 번호를 자세히 본다.

```
GigabitEthernet0/1.30 is up, line protocol is up
  Hardware is CN Gigabit Ethernet, address is 002e.0913.4302 (bia 002e.0913.4302)
  Internet address is 10.20.30.1/24
...
  Encapsulation 802.1Q Virtual LAN, Vlan ID  30
```

`Encapsulation 802.1Q Virtual LAN, Vlan ID  30`이 `encapsulation dot1Q 30`의 결과이다. `address is 002e.0913.4302`는 하위 인터페이스의 MAC 주소이다. 하위 인터페이스는 물리 인터페이스의 MAC 주소를 함께 쓰므로 Gi0/1.20·.40·.99도 같은 값이다. VLAN 30 PC는 ARP로 이 MAC 주소를 게이트웨이 MAC으로 배운다.

**C5-15.** GW1 콘솔, 특권 EXEC 모드
```ios
GW1# show ip route
```
- 목적: 하위 인터페이스마다 연결 경로가 생겼는지 확인한다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 8 subnets, 2 masks
C       10.20.20.0/24 is directly connected, GigabitEthernet0/1.20
L       10.20.20.1/32 is directly connected, GigabitEthernet0/1.20
C       10.20.30.0/24 is directly connected, GigabitEthernet0/1.30
L       10.20.30.1/32 is directly connected, GigabitEthernet0/1.30
C       10.20.40.0/24 is directly connected, GigabitEthernet0/1.40
L       10.20.40.1/32 is directly connected, GigabitEthernet0/1.40
C       10.20.99.0/24 is directly connected, GigabitEthernet0/1.99
L       10.20.99.1/32 is directly connected, GigabitEthernet0/1.99
```

맨 위의 `Codes:` 줄은 생략했다. 3.2에서 본 `C`(연결)·`L`(로컬) 경로가 하위 인터페이스마다 한 쌍씩 있다. GW1은 이 네 네트워크를 모두 직접 연결된 네트워크로 알고 있으므로 다른 설정 없이 그 사이를 라우팅한다. 채점의 「GW1 VLAN 40 연결 경로」는 `C 10.20.40.0/24` 줄을 본다.

**C5-16.** SW-A 콘솔
```ios
SW-A> enable
SW-A# show interfaces trunk
```
- 목적: GW1 Gi0/1이 켜진 뒤 두 트렁크와 native VLAN을 확인한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      99
Gi0/2       on           802.1q         trunking      99

Port        Vlans allowed on trunk
Gi0/1       1-4094
Gi0/2       1-4094
```

C5-06에서 빠졌던 Gi0/1이 `trunking`, native `99`로 나온다. 두 트렁크의 native VLAN이 모두 99이다. GW1의 `native` 하위 인터페이스도 99이다.

6. 두 스위치에 관리 주소와 기본 게이트웨이를 넣는다. 1.4에서 VLAN 1에 넣던 관리 SVI를 이번에는 관리 VLAN 99에 둔다.

**C5-17.** SW-A 콘솔, 특권 EXEC 모드
```ios
SW-A# configure terminal
SW-A(config)# interface vlan 99
SW-A(config-if)# ip address 10.20.99.11 255.255.255.0
SW-A(config-if)# no shutdown
SW-A(config-if)# exit
SW-A(config)# ip default-gateway 10.20.99.1
SW-A(config)# end
```
- 목적: SW-A의 관리 주소를 Vlan99에 넣는다. 다른 VLAN의 PC에 응답할 때 쓸 게이트웨이를 GW1 Gi0/1.99로 정한다.

**C5-18.** SW-B 콘솔, 특권 EXEC 모드
```ios
SW-B# configure terminal
SW-B(config)# interface vlan 99
SW-B(config-if)# ip address 10.20.99.12 255.255.255.0
SW-B(config-if)# no shutdown
SW-B(config-if)# exit
SW-B(config)# ip default-gateway 10.20.99.1
SW-B(config)# end
```
- 목적: SW-B에 같은 방식으로 관리 주소와 기본 게이트웨이를 넣는다.

7. VLAN 사이 ping으로 확인한다.

**C5-19.** PC-STAFF1 명령 프롬프트
```cmd
C:\> ping 10.20.20.31
C:\> ping 10.20.40.31
```
- 목적: VLAN 30에서 VLAN 20(PC-LAB1), VLAN 40(PC-GUEST1)으로 통하는지 확인한다.

```
C:\>ping 10.20.20.31

Pinging 10.20.20.31 with 32 bytes of data:

Request timed out.
Reply from 10.20.20.31: bytes=32 time<1ms TTL=127
Reply from 10.20.20.31: bytes=32 time<1ms TTL=127
Reply from 10.20.20.31: bytes=32 time<1ms TTL=127

Ping statistics for 10.20.20.31:
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
...
C:\>ping 10.20.40.31

Pinging 10.20.40.31 with 32 bytes of data:

Request timed out.
Reply from 10.20.40.31: bytes=32 time<1ms TTL=127
```

첫 요청이 시간 초과인 것은 GW1이 목적지 PC의 MAC 주소를 ARP로 찾는 동안 첫 패킷을 버리기 때문이다(3.2의 C3-08과 같다). `TTL=127`은 응답이 라우터 하나를 지나왔다는 표시이다. VLAN 사이 패킷이 GW1을 거쳤다.

**C5-20.** PC-LAB1 명령 프롬프트
```cmd
C:\> ping 10.20.99.12
```
- 목적: VLAN 20의 PC에서 SW-B의 관리 주소(native VLAN 99)로 통하는지 확인한다.

```
Request timed out.
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
```

`TTL=254`는 SW-B가 TTL 255로 보낸 응답이 GW1을 지나며 1 줄었다는 표시이다. 이 ping은 GW1의 `native` 하위 인터페이스와 SW-B의 `ip default-gateway`가 모두 맞아야 성공한다.

8. 상단의 「시뮬레이션」을 켜고 태그가 바뀌는 자리를 본다.

**C5-21.** PC-STAFF1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.20.31
```
- 목적: VLAN 30 → VLAN 20 에코 요청 하나의 경로와 GW1의 처리를 이벤트로 본다.

```
Reply from 10.20.20.31: bytes=32 time<1ms TTL=127

Ping statistics for 10.20.20.31:
    Packets: Sent = 1, Received = 1, Lost = 0 (0% loss),
```

이벤트는 10개이다. 에코 요청이 PC-STAFF1 → SW-A → GW1 → SW-A → PC-LAB1(2~5번)으로 간다. 응답은 같은 길을 거꾸로(7~10번) 온다. 3번 줄을 누른다.

```
ICMP 3번 · 0.003초
SW-A Gi0/1 → GW1 Gi0/1.30
ICMP 에코 요청 10.20.30.31 → 10.20.20.31
들어온 계층
L2 Ethernet II 출발 MAC 0092.8549.0301 · 목적지 MAC 002e.0913.4302 · 802.1Q 태그 VLAN 30 · 유형 IPv4
L3 IPv4 출발 10.20.30.31 · 목적지 10.20.20.31 · TTL 128 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 21
나간 계층
L2 Ethernet II 출발 MAC 002e.0913.4302 · 목적지 MAC 0052.10d7.4e01 · 802.1Q 태그 VLAN 20 · 유형 IPv4
L3 IPv4 출발 10.20.30.31 · 목적지 10.20.20.31 · TTL 127 · 프로토콜 ICMP
L4 ICMP 에코 요청 · 식별자 21
장비 안 결정
1. TTL 128 → 127
2. 라우팅 표에서 10.20.20.0/24 직접 연결 → Gi0/1.20
3. ARP 표: 10.20.20.31 → 0052.10d7.4e01
```

![화면 5-4](images/ch05/screen-05-04.png)

**화면 5-4.** GW1이 에코 요청을 라우팅하는 이벤트(3번)의 상세. 들어온 프레임은 태그 VLAN 30, 나간 프레임은 태그 VLAN 20이다. 식별자 값은 그때까지 보낸 ping 수에 따라 다르다.
<!-- 촬영: na-05a 정답 적용, PC-STAFF1에서 ping 10.20.20.31을 먼저 보내 ARP를 채움, 시뮬레이션 켬, ping -n 1 10.20.20.31, 3번 줄 상세. shots/ch05.json 05-04 -->

둘째 줄 `SW-A Gi0/1 → GW1 Gi0/1.30`은 프레임이 태그 30 때문에 Gi0/1.30으로 들어왔다는 표시이다. 들어온 프레임의 목적지 MAC은 C5-14의 GW1 MAC이다. 결정 2에서 GW1은 목적지 `10.20.20.31`을 라우팅 표의 `C 10.20.20.0/24`로 찾아 Gi0/1.20으로 내보낸다. 나간 프레임은 출발 MAC이 GW1, 목적지 MAC이 PC-LAB1이고 태그가 VLAN 20이다. 같은 물리 링크로 들어온 프레임이 같은 링크로 다시 나갔다. 4번 이벤트에서 SW-A는 태그 20을 떼고 Fa0/7로 보낸다.

9. 상단의 「채점」을 누른다. 13개 항목이 모두 통과하면 `채점 결과 24 / 24점 (100%)`이다.

#### 결과가 다를 때

- `show ip interface brief`에서 하위 인터페이스가 `down down`이다: 물리 인터페이스 `GigabitEthernet0/1`이 `administratively down`인지 본다. C5-10의 `no shutdown`을 물리 인터페이스에 넣는다.
- 다른 VLAN으로 ping이 모두 시간 초과이다: SW-A의 `show interfaces trunk`에 Gi0/1이 `trunking`으로 있는지, GW1 하위 인터페이스의 `Vlan ID`가 표 5-2와 같은지(`show interfaces GigabitEthernet0/1.20`) 차례로 확인한다.
- VLAN 사이 ping은 되는데 PC-LAB1 → `10.20.99.12`만 실패한다: GW1 `Gi0/1.99`에 `native`가 빠졌다. `show running-config`에서 `encapsulation dot1Q 99 native` 줄을 확인한다. `native`가 없으면 GW1은 VLAN 99 프레임에 태그를 붙여 보낸다. 스위치가 태그 없이 보낸 VLAN 99 프레임은 받지 않는다. 채점에서는 「GW1 native 서브인터페이스」와 「PC-LAB1 → SW-B 관리 주소」 두 항목이 실패해 20/24점이다.
- 관리 주소 ping만 실패하고 `native`는 맞다: SW-B의 `ip default-gateway 10.20.99.1`을 확인한다(실습 5-6에서 같은 증상을 이벤트로 추적한다).

#### 원상복구

실습 5-5에서 이 끝 상태를 쓴다. 이어서 할 것이 아니면 랩을 다시 불러온다. 다시 불러온 뒤 끝 상태가 필요하면 예제 파일(`examples/ch05/C05-04-SW-A.txt`, `C05-07-SW-B.txt`, `C05-09-GW1.txt`)을 각 장비 콘솔의 특권 EXEC 모드에 붙여 넣는다.

## 5.3 L3 스위치와 SVI

L3 스위치(멀티레이어 스위치)는 같은 VLAN 안의 프레임 전달과 VLAN 사이의 패킷 라우팅을 한 장비에서 하는 스위치이다. 포트는 L2 스위치와 같이 VLAN에 속한다. 라우팅하는 인터페이스는 VLAN마다 만든 SVI이다. SVI(Switch Virtual Interface)는 1.4에서 관리 주소를 넣은 `interface vlan 1`과 같은 가상 인터페이스이다. L2 스위치는 관리 SVI 하나만 쓰고 다른 네트워크로는 `ip default-gateway`로 내보낸다. L3 스위치에서는 VLAN마다 SVI를 만들고 그 주소를 그 VLAN PC의 기본 게이트웨이로 쓴다[3].

L3 스위치가 SVI 사이에서 패킷을 라우팅하려면 전역 설정의 `ip routing`이 켜져 있어야 한다. 꺼져 있으면 SVI는 자기 주소로 온 패킷(ping, 원격 접속)에만 응답하고 다른 네트워크로 가는 패킷은 버린다. NetSim의 L3 스위치는 처음에 `ip routing`이 꺼져 있다. Cisco 문서도 L3 스위치로 VLAN 간 라우팅을 할 때 `ip routing`이 전역으로 켜져 있는지 확인하라고 적는다[3]. NetSim의 L2 스위치는 `ip routing`을 받지 않는다(5.7).

SVI는 주소를 넣고 `no shutdown`을 해도 `up up`이 되지 않을 수 있다. 그 VLAN을 나르는 포트가 하나 이상 활성 상태여야 `up up`이 된다. 이 동작을 autostate라고 부른다[4]. 활성 포트가 없는 VLAN의 SVI가 `up`이면 스위치가 실제로 닿지 않는 네트워크를 라우팅 표에 올려 다른 장비에 잘못 알릴 수 있다. autostate는 그것을 막는다.

**표 5-3.** SVI가 `up up`이 되는 조건(Cisco autostate 문서[4]와 NetSim 실측).

| 조건 | 빠졌을 때 `show ip interface brief` | 확인 명령 |
|---|---|---|
| SVI에 `no shutdown` | `administratively down down` | `show running-config` |
| VLAN이 VLAN 데이터베이스에 있다 | `down down` | `show vlan brief` |
| 그 VLAN의 액세스 포트가 `up`이거나, 그 VLAN을 허용하는 트렁크가 `up`이고 STP 전달 상태 | `down down`(실제 장비는 플랫폼에 따라 `up down`) | `show vlan brief`, `show interfaces trunk` |

L3 스위치에서 트렁크를 만들 때는 순서가 하나 더 있다. Catalyst 3560 같은 L3 스위치는 트렁크 캡슐화로 802.1Q와 Cisco 고유 방식인 ISL을 함께 지원한다. 처음 값은 상대와 협상하는 `negotiate`이다. 캡슐화가 정해지지 않은 포트는 `switchport mode trunk`로 고정할 수 없어 IOS가 명령을 거부한다. `switchport trunk encapsulation dot1q`로 802.1Q를 먼저 정한 뒤 `switchport mode trunk`를 넣는다. 802.1Q만 지원하는 2960 형식 L2 스위치에는 이 명령이 없다.

![도식 5-4](images/ch05/diagram-05-04.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-04.mmd -->

**도식 5-4.** na-05b의 CORE1. SVI 세 개와 라우티드 포트 Gi0/1이 라우팅 표로 이어진다. Gi0/2 트렁크가 FLOOR1의 VLAN 20·10을, Fa0/10이 VLAN 100을 나른다.

**표 5-4.** na-05b의 VLAN과 주소(과제 창 기준).

| VLAN | 이름 | 서브넷 | CORE1 SVI | 장비(포트) |
|---|---|---|---|---|
| 20 | DEV | `10.20.20.0/24` | `10.20.20.1` | PC-ENG `10.20.20.20`(FLOOR1 Fa0/4) |
| 10 | SALES | `10.20.10.0/24` | `10.20.10.1` | PC-SALES `10.20.10.20`(FLOOR1 Fa0/6) |
| 100 | SERVER | `10.20.100.0/24` | `10.20.100.1` | PRN1 `10.20.100.50`(CORE1 Fa0/10) |
| - | (상위 링크) | `10.255.0.0/30` | Gi0/1 `10.255.0.2`(5.4) | EDGE Gi0/0 `10.255.0.1`(설정됨) |

연결은 EDGE Gi0/0 ↔ CORE1 Gi0/1, CORE1 Gi0/2 ↔ FLOOR1 Gi0/1, PRN1 ↔ CORE1 Fa0/10이다. EDGE에는 `10.20.0.0/16`을 CORE1 쪽으로 보내는 경로와 외부 시험 주소 `203.0.113.1`(Loopback0)이 들어 있다.

### 실습 5-3. L3 스위치 SVI로 VLAN 간 라우팅 (약 25분)

- 목표: CORE1에 VLAN, 트렁크, SVI를 만들고 `ip routing` 전후의 VLAN 사이 ping을 비교한다.
- 랩: `NA 5-2 — L3 스위치 VLAN 간 라우팅과 라우티드 업링크`
- 예제: `examples/ch05/`

1. 「실습」에서 `NA 5-2 — L3 스위치 VLAN 간 라우팅과 라우티드 업링크`를 연다. CORE1의 아이콘은 L3 스위치(화살표가 있는 스위치)이다.

**C5-22.** CORE1 콘솔
```ios
CORE1> enable
CORE1# configure terminal
CORE1(config)# vlan 20
CORE1(config-vlan)# name DEV
CORE1(config-vlan)# vlan 10
CORE1(config-vlan)# name SALES
CORE1(config-vlan)# vlan 100
CORE1(config-vlan)# name SERVER
CORE1(config-vlan)# exit
CORE1(config)# interface FastEthernet0/10
CORE1(config-if)# switchport mode access
CORE1(config-if)# switchport access vlan 100
CORE1(config-if)# exit
```
- 목적: CORE1에 VLAN 세 개를 만들고 PRN1 포트를 VLAN 100에 넣는다. L3 스위치의 VLAN과 액세스 포트 설정은 L2 스위치와 같다.

**C5-23.** CORE1 콘솔, 전역 설정 모드
```ios
CORE1(config)# interface GigabitEthernet0/2
CORE1(config-if)# switchport mode trunk
```
- 목적: 캡슐화를 정하지 않고 트렁크로 고정해 본다.

```
CORE1(config-if)#switchport mode trunk
Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.
```

메시지의 `trunk encapsulation is "Auto"`는 캡슐화가 협상(`negotiate`) 상태임을 가리킨다. 그런 포트는 `trunk` 모드로 고정할 수 없어 IOS가 거부했다. 설정은 바뀌지 않았다.

**C5-24.** CORE1 콘솔, 인터페이스 설정 모드
```ios
CORE1(config-if)# switchport trunk encapsulation dot1q
CORE1(config-if)# switchport mode trunk
CORE1(config-if)# end
CORE1# show interfaces trunk
```
- 목적: 802.1Q를 먼저 정하고 트렁크로 고정한 뒤 확인한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/2       on           802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/2       1-4094

Port        Vlans allowed and active in management domain
Gi0/2       1,10,20,100
```

![화면 5-5](images/ch05/screen-05-05.png)

**화면 5-5.** CORE1 Gi0/2에서 `switchport mode trunk`가 거부된 뒤 캡슐화를 먼저 정하자 받아들여진 화면.
<!-- 촬영: na-05b CORE1, enable·configure terminal·interface GigabitEthernet0/2 뒤 C5-23·C5-24 앞 두 줄. shots/ch05.json 05-05 -->

`Encapsulation` 칸이 `802.1q`, `Mode`가 `on`이다. 이 랩은 native VLAN을 바꾸지 않으므로 `1`이다.

**C5-25.** FLOOR1 콘솔
```ios
FLOOR1> enable
FLOOR1# configure terminal
FLOOR1(config)# vlan 20
FLOOR1(config-vlan)# name DEV
FLOOR1(config-vlan)# vlan 10
FLOOR1(config-vlan)# name SALES
FLOOR1(config-vlan)# vlan 100
FLOOR1(config-vlan)# name SERVER
FLOOR1(config-vlan)# exit
FLOOR1(config)# interface FastEthernet0/4
FLOOR1(config-if)# switchport mode access
FLOOR1(config-if)# switchport access vlan 20
FLOOR1(config-if)# exit
FLOOR1(config)# interface FastEthernet0/6
FLOOR1(config-if)# switchport mode access
FLOOR1(config-if)# switchport access vlan 10
FLOOR1(config-if)# exit
FLOOR1(config)# interface GigabitEthernet0/1
FLOOR1(config-if)# switchport trunk encapsulation dot1q
FLOOR1(config-if)# switchport mode trunk
FLOOR1(config-if)# end
```
- 목적: FLOOR1(L2 스위치)에 VLAN과 PC 포트를 설정하고 CORE1 쪽을 트렁크로 만든다. 캡슐화 명령은 L2 스위치에 없다는 것도 확인한다.

```
FLOOR1(config-if)#switchport trunk encapsulation dot1q
                                   ^
% Invalid input detected at '^' marker.
FLOOR1(config-if)#switchport mode trunk
```

L2 스위치는 802.1Q만 쓰므로 `encapsulation` 낱말을 모른다. 다음 줄의 `switchport mode trunk`는 받아들여진다.

2. CORE1에 SVI를 만든다. `ip routing`은 아직 넣지 않는다.

**C5-26.** CORE1 콘솔
```ios
CORE1> enable
CORE1# configure terminal
CORE1(config)# interface vlan 20
CORE1(config-if)# ip address 10.20.20.1 255.255.255.0
CORE1(config-if)# no shutdown
CORE1(config-if)# exit
CORE1(config)# interface vlan 10
CORE1(config-if)# ip address 10.20.10.1 255.255.255.0
CORE1(config-if)# no shutdown
CORE1(config-if)# exit
CORE1(config)# interface vlan 100
CORE1(config-if)# ip address 10.20.100.1 255.255.255.0
CORE1(config-if)# no shutdown
CORE1(config-if)# end
CORE1# show ip interface brief | include Vlan
```
- 목적: VLAN 20·10·100의 게이트웨이 SVI를 만들고 상태를 본다. `| include Vlan`은 `Vlan`이 들어간 줄만 보인다(1.3).

```
Vlan1                  unassigned      YES unset  administratively down down
Vlan10                 10.20.10.1      YES manual up                    up
Vlan20                 10.20.20.1      YES manual up                    up
Vlan100                10.20.100.1     YES manual up                    up
```

세 SVI가 모두 `up up`이다. VLAN 20·10은 `up`인 트렁크 Gi0/2가 나른다. VLAN 100은 `up`인 액세스 포트 Fa0/10(PRN1)이 있기 때문이다(표 5-3). 채점의 「CORE1 Vlan20 SVI up」은 이 줄을 본다.

**C5-27.** PC-ENG 명령 프롬프트
```cmd
C:\> ping 10.20.20.1
C:\> ping 10.20.10.20
```
- 목적: 자기 게이트웨이(Vlan20)와 다른 VLAN의 PC-SALES로 각각 ping을 보낸다.

```
C:\>ping 10.20.20.1

Pinging 10.20.20.1 with 32 bytes of data:

Reply from 10.20.20.1: bytes=32 time<1ms TTL=255
...
C:\>ping 10.20.10.20

Pinging 10.20.10.20 with 32 bytes of data:

Request timed out.
Request timed out.
Request timed out.
Request timed out.
```

게이트웨이까지는 닿지만 그 너머로는 가지 않는다. 상단의 「시뮬레이션」을 켜고 같은 ping을 하나만 보낸다.

**C5-28.** PC-ENG 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.10.20
```
- 목적: 에코 요청이 멈추는 장비와 이유를 이벤트로 찾는다.

```
Request timed out.
```

이벤트는 3개이고 3번(FLOOR1 → CORE1, ICMP 버림)에서 끝난다. 3번 줄의 상세는 다음과 같다.

```
FLOOR1 Gi0/1 → CORE1 Gi0/2
ICMP 에코 요청 10.20.20.20 → 10.20.10.20
들어온 계층
L2 Ethernet II 출발 MAC 0072.8452.3e01 · 목적지 MAC 0016.eb43.8e80 · 802.1Q 태그 VLAN 20 · 유형 IPv4
나간 계층
없음
장비 안 결정
1. 목적지 MAC이 Vl20의 MAC → 자기 인터페이스로 받음
2. 목적지가 자기 주소가 아니고 IP 라우팅이 꺼져 있음 → 버림
```

결정 1에서 CORE1은 프레임을 Vlan20 SVI로 받았다. PC-ENG가 게이트웨이 MAC으로 보낸 것이므로 여기까지는 정상이다. 결정 2가 원인이다. 목적지 `10.20.10.20`이 CORE1 자신의 주소가 아니고 `ip routing`이 꺼져 있어 버린다. 「시뮬레이션」을 다시 눌러 끈다.

**C5-29.** CORE1 콘솔, 특권 EXEC 모드
```ios
CORE1# configure terminal
CORE1(config)# ip routing
CORE1(config)# end
```
- 목적: CORE1이 SVI 사이에서 패킷을 라우팅하게 한다.

**C5-30.** PC-ENG 명령 프롬프트
```cmd
C:\> ping 10.20.10.20
C:\> ping 10.20.100.50
```
- 목적: VLAN 20에서 VLAN 10(PC-SALES), VLAN 100(PRN1)으로 통하는지 확인한다.

```
C:\>ping 10.20.10.20

Pinging 10.20.10.20 with 32 bytes of data:

Request timed out.
Reply from 10.20.10.20: bytes=32 time<1ms TTL=127
Reply from 10.20.10.20: bytes=32 time<1ms TTL=127
Reply from 10.20.10.20: bytes=32 time<1ms TTL=127
...
C:\>ping 10.20.100.50

Pinging 10.20.100.50 with 32 bytes of data:

Request timed out.
Reply from 10.20.100.50: bytes=32 time<1ms TTL=127
```

`TTL=127`이 CORE1에서 라우팅되었다는 표시이다. 첫 요청의 시간 초과는 C5-19와 같은 ARP 때문이다.

#### 결과가 다를 때

- SVI가 `down down`이다: `show vlan brief`에 그 VLAN이 있는지, 그 VLAN의 액세스 포트나 트렁크가 `up`인지 표 5-3의 순서로 확인한다.
- Gi0/2에서 `Command rejected`가 계속 나온다: `switchport trunk encapsulation dot1q`를 같은 인터페이스 설정 모드에서 먼저 넣었는지 확인한다.
- 게이트웨이 ping부터 실패한다: FLOOR1의 `show interfaces trunk`에 Gi0/1이 있는지, PC 포트가 맞는 VLAN인지(`show vlan brief`) 확인한다.

#### 원상복구

실습 5-4로 이어서 한다.

## 5.4 라우티드 포트

L3 스위치의 물리 포트는 처음에 L2 포트(switchport)이다. VLAN에 속해 MAC 주소 표로 프레임을 전달한다. 그 포트 자체에는 IP 주소를 줄 수 없다. `no switchport`를 넣으면 그 포트는 VLAN에서 빠져 라우터 인터페이스처럼 동작한다. 이런 포트를 라우티드 포트(routed port)라고 부른다. 주소는 포트에 직접 준다.

라우티드 포트는 VLAN이 필요 없는 점대점 링크에 쓴다. 대표적인 자리가 L3 스위치와 상위 라우터(경계 라우터, 인터넷 회선 라우터) 사이이다. 링크 양쪽에 장비가 둘뿐이므로 `/30`(3.4) 하나면 된다. 그 링크에는 VLAN과 STP가 필요 없다. Cisco 문서도 기본 게이트웨이 장비와 잇는 포트로 라우티드 포트를 권한다[3].

**표 5-5.** SVI, 라우티드 포트, 하위 인터페이스.

| 항목 | SVI | 라우티드 포트 | 하위 인터페이스 |
|---|---|---|---|
| 장비 | L3 스위치(L2 스위치는 관리용 하나) | L3 스위치 | 라우터 |
| 이름 예 | `Vlan20` | `GigabitEthernet0/1` | `GigabitEthernet0/1.20` |
| 만드는 명령 | `interface vlan 20` | `interface GigabitEthernet0/1` → `no switchport` | `interface GigabitEthernet0/1.20` → `encapsulation dot1Q 20` |
| 대응하는 것 | VLAN 하나(여러 포트에 걸침) | 물리 포트 하나 | 트렁크 위의 VLAN 하나 |
| `up`이 되는 조건 | VLAN의 활성 포트(표 5-3) | 그 포트의 링크 | 물리 인터페이스의 `up` |
| 쓰는 곳 | 부서 VLAN의 게이트웨이 | 상위 라우터와의 점대점 링크 | router-on-a-stick |

### 실습 5-4. 라우티드 업링크와 기본 경로 (약 20분)

- 목표: CORE1 Gi0/1을 라우티드 포트로 바꿔 EDGE와 이은 뒤 기본 경로 한 줄을 넣어 외부 시험 주소까지 통하게 한다.
- 랩: na-05b(실습 5-3에 이어서).

**C5-31.** CORE1 콘솔
```ios
CORE1> enable
CORE1# show interfaces GigabitEthernet0/1 switchport
```
- 목적: 바꾸기 전 Gi0/1이 L2 포트인지 확인한다.

```
Name: Gi0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
...
Access Mode VLAN: 1 (default)
```

`Switchport: Enabled`가 L2 포트라는 표시이다. 지금 Gi0/1은 VLAN 1의 액세스 포트로 동작한다.

**C5-32.** CORE1 콘솔, 특권 EXEC 모드
```ios
CORE1# configure terminal
CORE1(config)# interface GigabitEthernet0/1
CORE1(config-if)# ip address 10.255.0.2 255.255.255.252
CORE1(config-if)# no switchport
CORE1(config-if)# ip address 10.255.0.2 255.255.255.252
CORE1(config-if)# no shutdown
CORE1(config-if)# end
```
- 목적: L2 포트에 주소를 넣으면 거부되는 것을 본 뒤, `no switchport`로 라우티드 포트로 바꾸고 주소를 준다.

```
CORE1(config-if)#ip address 10.255.0.2 255.255.255.252
                 ^
% Invalid input detected at '^' marker.
CORE1(config-if)#no switchport
CORE1(config-if)#ip address 10.255.0.2 255.255.255.252
```

첫 `ip address`는 L2 포트라서 거부된다. `no switchport` 뒤의 같은 명령은 받아들여진다.

**C5-33.** CORE1 콘솔, 특권 EXEC 모드
```ios
CORE1# show interfaces GigabitEthernet0/1 switchport
CORE1# show ip interface brief | include Gigabit
```
- 목적: Gi0/1이 라우티드 포트가 되었는지와 주소를 확인한다.

```
Name: Gi0/1
Switchport: Disabled
CORE1#show ip interface brief | include Gigabit
GigabitEthernet0/1     10.255.0.2      YES manual up                    up
GigabitEthernet0/2     unassigned      YES unset  up                    up
```

![화면 5-6](images/ch05/screen-05-06.png)

**화면 5-6.** 라우티드 포트로 바꾼 CORE1 Gi0/1. `Switchport: Disabled`이고 `show ip interface brief`에 주소가 보인다.
<!-- 촬영: na-05b 정답 적용 뒤 CORE1, show interfaces GigabitEthernet0/1 switchport와 show ip interface brief | include Gigabit. shots/ch05.json 05-06 -->

`Switchport: Disabled`가 라우티드 포트의 표시이고 VLAN 관련 줄은 나오지 않는다. Gi0/2는 트렁크(L2 포트)라서 주소가 `unassigned`이다. `show interfaces trunk`에도 Gi0/2만 나온다.

**C5-34.** CORE1 콘솔, 특권 EXEC 모드
```ios
CORE1# ping 10.255.0.1
```
- 목적: 라우티드 포트로 EDGE까지 닿는지 확인한다.

```
Sending 5, 100-byte ICMP Echos to 10.255.0.1, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

IOS의 `ping`은 5개를 보내고 `!`(응답)와 `.`(시간 초과)로 결과를 보인다. 첫 `.`은 ARP 때문이다.

**C5-35.** PC-SALES 명령 프롬프트
```cmd
C:\> ping 203.0.113.1
```
- 목적: 사내 PC에서 외부 시험 주소로 가는지 확인한다.

```
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
```

응답을 보낸 곳이 PC-SALES의 게이트웨이 `10.20.10.1`(CORE1 Vlan10)이다. CORE1의 라우팅 표에는 연결된 네트워크만 있고 `203.0.113.1`로 가는 경로가 없어서, CORE1이 패킷을 버리고 ICMP 목적지 도달 불가를 돌려보냈다. 같은 ping을 시뮬레이션 모드로 보내면 CORE1 이벤트의 결정에 `라우팅 표에 203.0.113.1 경로 없음 → 버리고 ICMP 목적지 도달 불가를 보냄`이 나온다.

모르는 목적지를 상위 장비로 보내라는 설정이 기본 경로이다. 라우팅 표를 읽고 경로를 고르는 방법은 NB 1장에서 다룬다. 여기서는 다음 한 줄을 따라 넣는다.

**C5-36.** CORE1 콘솔, 특권 EXEC 모드
```ios
CORE1# configure terminal
CORE1(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.1
CORE1(config)# end
CORE1# show ip route
```
- 목적: 라우팅 표에 없는 목적지를 모두 EDGE(`10.255.0.1`)로 보내게 한 뒤 라우팅 표를 확인한다.

```
Gateway of last resort is 10.255.0.1 to network 0.0.0.0

     10.0.0.0/8 is variably subnetted, 8 subnets, 3 masks
C       10.20.10.0/24 is directly connected, Vlan10
L       10.20.10.1/32 is directly connected, Vlan10
C       10.20.20.0/24 is directly connected, Vlan20
L       10.20.20.1/32 is directly connected, Vlan20
C       10.20.100.0/24 is directly connected, Vlan100
L       10.20.100.1/32 is directly connected, Vlan100
C       10.255.0.0/30 is directly connected, GigabitEthernet0/1
L       10.255.0.2/32 is directly connected, GigabitEthernet0/1
S*      0.0.0.0/0 [1/0] via 10.255.0.1
```

`C` 경로가 SVI 세 개와 라우티드 포트 하나, 모두 네 개이다. 라우티드 포트의 연결 경로는 인터페이스 이름이 `GigabitEthernet0/1`로 나온다. 마지막 줄 `S*`의 `S`는 직접 넣은 정적 경로, `*`는 기본 경로 후보라는 표시이다. 첫 줄 `Gateway of last resort is 10.255.0.1`이 그 결과이다.

**C5-37.** PC-SALES 명령 프롬프트
```cmd
C:\> ping 203.0.113.1
```
- 목적: 기본 경로를 넣은 뒤 외부 시험 주소까지 통하는지 확인한다.

```
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
Reply from 203.0.113.1: bytes=32 time<1ms TTL=254
```

`TTL=254`는 EDGE가 255로 보낸 응답이 CORE1 한 대를 지나왔다는 표시이다. 상단의 「채점」을 누른다. 13개 항목이 통과하면 `채점 결과 22 / 22점 (100%)`이다.

#### 결과가 다를 때

- `no switchport`를 넣은 뒤에도 `ip address`가 거부된다: 프롬프트가 `CORE1(config-if)#`이고 대상이 `GigabitEthernet0/1`인지 확인한다.
- CORE1에서 `ping 10.255.0.1`이 실패한다: `show ip interface brief`에서 Gi0/1이 `up up`이고 주소의 마스크가 `255.255.255.252`인지 확인한다.
- `203.0.113.1`만 실패한다: `show ip route`에 `S*` 줄이 있는지, 다음 홉이 `10.255.0.1`인지 확인한다.

#### 원상복구

실습 5-5에서 이 끝 상태를 쓴다. 다시 불러온 뒤 끝 상태가 필요하면 `examples/ch05/C05-22-CORE1.txt`, `C05-25-FLOOR1.txt`를 붙여 넣는다.

## 5.5 두 방식의 경로 비교

VLAN 간 패킷은 어느 방식에서든 게이트웨이를 한 번 거친다. 차이는 게이트웨이의 위치와, 그 위치 때문에 패킷이 지나는 링크와 횟수이다. router-on-a-stick에서 게이트웨이는 스위치 하나에만 연결된 라우터이다. 모든 VLAN 간 패킷은 그 라우터 링크를 올라갔다 같은 링크로 내려온다. L3 스위치 구성에서 게이트웨이는 층 스위치들이 모이는 분배 스위치이다. 라우팅은 그 장비 안에서 끝난다.

NetSim에는 대역폭·지연·처리 성능의 모델이 없다. 그래서 병목을 속도 수치로 보일 수 없다. 대신 시뮬레이션 이벤트로 패킷이 지나는 링크를 세어 비교한다.

### 실습 5-5. 시뮬레이션으로 경로 비교 (약 15분)

- 목표: 두 랩에서 VLAN 간 ping 하나의 이벤트를 세어 게이트웨이 링크를 몇 번 지나는지 비교한다.
- 랩: 실습 5-2를 마친 na-05a, 실습 5-4를 마친 na-05b. 랩을 다시 불러왔으면 5.2·5.4의 원상복구에 적은 예제 파일로 끝 상태를 만든다.

1. na-05a에서 시뮬레이션 모드가 꺼진 상태로 ARP 표를 채운다.

**C5-38.** PC-GUEST1 명령 프롬프트(na-05a)
```cmd
C:\> ping 10.20.30.32
```
- 목적: 같은 SW-B에 붙은 다른 VLAN의 PC-STAFF2로 ping을 보내 ARP를 미리 끝낸다. 응답이 오는지만 확인한다(첫 요청은 시간 초과일 수 있다).

2. 「시뮬레이션」을 켠다.

**C5-39.** PC-GUEST1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.30.32
```
- 목적: VLAN 40 → VLAN 30 에코 요청 하나의 이벤트를 남긴다.

```
Reply from 10.20.30.32: bytes=32 time<1ms TTL=127
```

![화면 5-7](images/ch05/screen-05-07.png)

**화면 5-7.** na-05a에서 PC-GUEST1 → PC-STAFF2 ping의 이벤트 14개. 두 PC가 같은 SW-B에 있어도 요청은 SW-A와 GW1까지 갔다가 돌아온다(3~6번).
<!-- 촬영: na-05a 정답 적용, PC-GUEST1에서 ping 10.20.30.32를 먼저 보냄, 시뮬레이션 켬, ping -n 1 10.20.30.32, 장비 창 닫음, 이벤트 창. shots/ch05.json 05-07 -->

에코 요청은 PC-GUEST1 → SW-B → SW-A → GW1 → SW-A → SW-B → PC-STAFF2로 링크 여섯 개를 건넌다. 두 PC가 같은 스위치에 꽂혀 있는데도 SW-A–SW-B 트렁크와 SW-A–GW1 트렁크를 각각 두 번씩 지난다. GW1이 SW-A에만 연결되어 있기 때문이다.

3. na-05b로 바꿔 같은 비교를 한다. 실습 5-3·5-4에서 PC-ENG가 두 목적지로 ping을 보냈으므로 ARP 표는 차 있다. 「시뮬레이션」을 켠다.

**C5-40.** PC-ENG 명령 프롬프트(na-05b, 시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.10.20
```
- 목적: 같은 FLOOR1에 붙은 다른 VLAN의 PC-SALES로 보낸 ping의 이벤트를 센다.

```
Reply from 10.20.10.20: bytes=32 time<1ms TTL=127
```

![화면 5-8](images/ch05/screen-05-08.png)

**화면 5-8.** na-05b에서 PC-ENG → PC-SALES ping의 이벤트 10개. 요청은 FLOOR1 → CORE1 → FLOOR1(3·4번)로 한 번 올라갔다 내려온다.
<!-- 촬영: na-05b 정답 적용, PC-ENG에서 ping 10.20.10.20을 먼저 보냄, 시뮬레이션 켬, ping -n 1 10.20.10.20, 장비 창 닫음, 이벤트 창. shots/ch05.json 05-08 -->

4. 이벤트 창의 「지우기」를 누른다.

**C5-41.** PC-ENG 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.100.50
```
- 목적: CORE1에 직접 붙은 PRN1(VLAN 100)으로 보낸 ping의 이벤트를 센다.

```
Reply from 10.20.100.50: bytes=32 time<1ms TTL=127
```

이벤트는 8개이고 요청은 PC-ENG → FLOOR1 → CORE1 → PRN1로 링크 세 개만 건넌다.

**표 5-6.** VLAN 간 ping 하나의 이벤트 수와 경로(ARP가 끝난 뒤, `ping -n 1`).

| 랩 | 출발 → 목적지 | 이벤트 | 요청이 건넌 링크 | 게이트웨이 링크를 지난 횟수(요청 기준) |
|---|---|---|---|---|
| na-05a | PC-STAFF1(SW-A) → PC-LAB1(SW-A), C5-21 | 10 | 4 | SW-A–GW1 2번 |
| na-05a | PC-GUEST1(SW-B) → PC-STAFF2(SW-B), C5-39 | 14 | 6 | SW-A–GW1 2번, SW-A–SW-B 2번 |
| na-05b | PC-ENG(FLOOR1) → PC-SALES(FLOOR1), C5-40 | 10 | 4 | FLOOR1–CORE1 2번 |
| na-05b | PC-ENG(FLOOR1) → PRN1(CORE1), C5-41 | 8 | 3 | FLOOR1–CORE1 1번 |

같은 액세스 스위치 안의 두 VLAN은 두 방식 모두 업링크 하나를 오르내린다(10개, 4개). 차이는 망이 커질 때 생긴다. router-on-a-stick에서는 어느 스위치의 VLAN 간 트래픽이든 GW1 Gi0/1 하나를 두 번씩 지난다. 스위치와 VLAN이 늘수록 그 링크와 라우터 포트 하나에 트래픽이 모인다. L3 스위치 구성에서는 층 스위치마다 자기 업링크로 분배 스위치에 올라가 그 안에서 라우팅되므로 다른 층의 업링크를 쓰지 않는다. 분배 스위치에 직접 붙은 서버는 내려오는 링크도 없다. 이 차이가 누리마켓 본사에 L3 스위치 `HQ-D1`을 두는 근거이다.

#### 결과가 다를 때

- 이벤트에 ARP가 섞여 개수가 많다: 시뮬레이션 모드를 끄고 같은 ping을 한 번 보낸 뒤 다시 켠다(C5-38).
- PC-GUEST1의 ping이 실패한다: 실습 5-2의 끝 상태가 아니다. 예제 파일 세 개를 붙여 넣었는지 GW1의 `show ip interface brief`로 확인한다.

#### 원상복구

두 랩을 다시 불러온다. 「시뮬레이션」을 다시 눌러 끈다.

## 5.6 누리마켓 본사 게이트웨이를 `HQ-D1`에

누리마켓 본사의 분배 계층(distribution layer)은 층 스위치(액세스 계층)들의 업링크가 모이는 자리이다. 분배 스위치 `HQ-D1`에 부서 VLAN의 SVI를 모두 둔다. 층 스위치 `HQ-A1`·`HQ-A2`는 L2 스위치로 남긴다. 층 스위치에는 관리 VLAN 99의 SVI 하나와 `ip default-gateway 10.20.99.1`만 둔다. 층 스위치의 관리 주소로 다른 VLAN의 관리 PC가 접속하려면 층 스위치가 그 PC에 보내는 응답을 넘길 곳이 있어야 하기 때문이다(1.4).

![도식 5-5](images/ch05/diagram-05-05.png)
<!-- 도식 원본: diagrams/ch05/diagram-05-05.mmd -->

**도식 5-5.** 누리마켓 n1 중간 단계. `HQ-D1`이 부서 VLAN의 게이트웨이를 맡는다. 층 스위치는 트렁크(native 999)로 `HQ-D1`에 이어진다.

트렁크는 4장의 기준을 따른다. trunk 고정(`switchport mode trunk`), 협상 끔(`switchport nonegotiate`), native VLAN 999, 허용 VLAN 10·20·30·40·99이다. 손님 무선 VLAN 40은 8장에서 AP를 붙이지만 SVI는 지금 만든다. VLAN 40의 액세스 포트는 아직 어디에도 없다. 트렁크가 VLAN 40을 허용하므로 Vlan40 SVI는 `up up`이 된다(표 5-3).

6장에서 `HQ-D2`가 더해져 분배 스위치가 두 대가 된다. NB 7장에서는 PC의 게이트웨이가 두 분배 스위치가 함께 쓰는 HSRP 가상 주소로 바뀐다. 그 전까지는 `HQ-D1` 한 대가 게이트웨이를 맡는다.

### 실습 5-6. 누리마켓 본사 게이트웨이를 SVI로 (약 35분)

- 목표: `HQ-D1`에 VLAN·SVI·트렁크를 만들고 층 스위치 업링크와 관리 주소를 설정해 층과 VLAN을 가로지르는 ping과 관리 접속을 연다. 중간에 기본 게이트웨이를 뺀 층 스위치의 증상을 추적한다.
- 랩: `NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로`
- 예제: `examples/ch05/`

1. 「실습」에서 `NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로`를 다시 연다.

**C5-42.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# vlan 10
HQ-D1(config-vlan)# name SALES
HQ-D1(config-vlan)# vlan 20
HQ-D1(config-vlan)# name DEV
HQ-D1(config-vlan)# vlan 30
HQ-D1(config-vlan)# name ADMIN
HQ-D1(config-vlan)# vlan 40
HQ-D1(config-vlan)# name GUEST
HQ-D1(config-vlan)# vlan 99
HQ-D1(config-vlan)# name MGMT
HQ-D1(config-vlan)# vlan 999
HQ-D1(config-vlan)# name NATIVE
HQ-D1(config-vlan)# exit
```
- 목적: 층 스위치와 같은 VLAN 여섯 개를 이름과 함께 만든다. VLAN 999는 native 전용이라 SVI를 만들지 않는다.

2. 트렁크보다 SVI를 먼저 만들어 autostate를 확인한다.

**C5-43.** HQ-D1 콘솔, 전역 설정 모드
```ios
HQ-D1(config)# ip routing
HQ-D1(config)# interface vlan 10
HQ-D1(config-if)# ip address 10.20.10.1 255.255.255.0
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 20
HQ-D1(config-if)# ip address 10.20.20.1 255.255.255.0
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 30
HQ-D1(config-if)# ip address 10.20.30.1 255.255.255.0
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 40
HQ-D1(config-if)# ip address 10.20.40.1 255.255.255.0
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# exit
HQ-D1(config)# interface vlan 99
HQ-D1(config-if)# ip address 10.20.99.1 255.255.255.0
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
HQ-D1# show ip interface brief | include Vlan
```
- 목적: 라우팅을 켜고 SVI 다섯 개에 게이트웨이 주소(`10.20.v.1`)를 준 뒤 상태를 본다.

```
Vlan1                  unassigned      YES unset  administratively down down
Vlan10                 10.20.10.1      YES manual down                  down
Vlan20                 10.20.20.1      YES manual down                  down
Vlan30                 10.20.30.1      YES manual down                  down
Vlan40                 10.20.40.1      YES manual down                  down
Vlan99                 10.20.99.1      YES manual down                  down
```

주소와 `no shutdown`이 모두 들어갔는데 다섯 줄 모두 `down down`이다. `HQ-D1`에는 VLAN 10~99의 액세스 포트가 없다. 업링크 Gi0/1·Gi0/2는 아직 VLAN 1의 액세스 포트이다. 그 VLAN을 나르는 활성 포트가 없어서 autostate가 SVI를 내려 둔다(표 5-3의 셋째 줄).

3. 두 다운링크를 4장 기준의 트렁크로 만든다. 실습 5-3에서 본 대로 캡슐화를 먼저 정한다.

**C5-44.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface range GigabitEthernet0/1 - 2
HQ-D1(config-if)# switchport trunk encapsulation dot1q
HQ-D1(config-if)# switchport mode trunk
HQ-D1(config-if)# switchport nonegotiate
HQ-D1(config-if)# switchport trunk native vlan 999
HQ-D1(config-if)# switchport trunk allowed vlan 10,20,30,40,99
HQ-D1(config-if)# end
```
- 목적: 다운링크 두 개에 캡슐화, trunk 고정, 협상 끔, native 999, 허용 VLAN을 한 번에 넣는다. 실제 IOS의 `interface range` 프롬프트는 `(config-if-range)#`이고 NetSim은 `(config-if)#`이다.

**C5-45.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show interfaces trunk
HQ-D1# show ip interface brief | include Vlan
```
- 목적: 트렁크와 SVI 상태를 다시 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999
Gi0/2       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       10,20,30,40,99
Gi0/2       10,20,30,40,99
...
HQ-D1#show ip interface brief | include Vlan
Vlan1                  unassigned      YES unset  administratively down down
Vlan10                 10.20.10.1      YES manual up                    up
Vlan20                 10.20.20.1      YES manual up                    up
Vlan30                 10.20.30.1      YES manual up                    up
Vlan40                 10.20.40.1      YES manual up                    up
Vlan99                 10.20.99.1      YES manual up                    up
```

![화면 5-9](images/ch05/screen-05-09.png)

**화면 5-9.** 트렁크를 만든 뒤 `HQ-D1`의 `show interfaces trunk`와 SVI 상태. 다섯 SVI가 모두 `up up`이다.
<!-- 촬영: na-05c 정답 적용 뒤 HQ-D1, show interfaces trunk와 show ip interface brief | include Vlan. shots/ch05.json 05-09 -->

SVI 설정은 바꾸지 않았는데 트렁크가 VLAN 10·20·30·40·99를 나르기 시작하자 다섯 줄이 모두 `up up`이 되었다. Vlan40도 `up up`이다. VLAN 40의 PC는 아직 없지만 트렁크가 VLAN 40을 허용하고 전달 상태이기 때문이다. 이 시점에 층 스위치 쪽 업링크는 아직 기본값이다. 그래도 `HQ-D1` 쪽 포트는 `trunking`으로 보인다. `HQ-D1` 쪽은 trunk로 고정되었고 링크가 `up`이기 때문이다. 층 스위치까지 프레임이 제대로 가려면 다음 단계의 업링크 설정이 필요하다.

4. 층 스위치의 업링크와 관리 주소를 설정한다. `HQ-A2`에는 장애 실습을 위해 `ip default-gateway`를 일부러 넣지 않는다.

**C5-46.** HQ-A1 콘솔
```ios
HQ-A1> enable
HQ-A1# configure terminal
HQ-A1(config)# interface GigabitEthernet0/1
HQ-A1(config-if)# switchport mode trunk
HQ-A1(config-if)# switchport nonegotiate
HQ-A1(config-if)# switchport trunk native vlan 999
HQ-A1(config-if)# switchport trunk allowed vlan 10,20,30,40,99
HQ-A1(config-if)# exit
HQ-A1(config)# interface vlan 99
HQ-A1(config-if)# ip address 10.20.99.11 255.255.255.0
HQ-A1(config-if)# no shutdown
HQ-A1(config-if)# exit
HQ-A1(config)# ip default-gateway 10.20.99.1
HQ-A1(config)# end
```
- 목적: 1층 업링크를 같은 기준의 트렁크로 만들고 관리 주소와 기본 게이트웨이를 넣는다. 층 스위치(L2)에는 캡슐화 명령이 없다.

**C5-47.** HQ-A2 콘솔
```ios
HQ-A2> enable
HQ-A2# configure terminal
HQ-A2(config)# interface GigabitEthernet0/1
HQ-A2(config-if)# switchport mode trunk
HQ-A2(config-if)# switchport nonegotiate
HQ-A2(config-if)# switchport trunk native vlan 999
HQ-A2(config-if)# switchport trunk allowed vlan 10,20,30,40,99
HQ-A2(config-if)# exit
HQ-A2(config)# interface vlan 99
HQ-A2(config-if)# ip address 10.20.99.12 255.255.255.0
HQ-A2(config-if)# no shutdown
HQ-A2(config-if)# end
```
- 목적: 2층 업링크와 관리 주소를 넣는다. `ip default-gateway`는 빠뜨린 상태로 둔다.

**C5-48.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show interfaces trunk
```
- 목적: 2층 업링크가 native 999 트렁크인지 확인한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       10,20,30,40,99
```

채점의 「HQ-A2 Gi0/1 트렁크, native 999」는 첫 표의 `Gi0/1 ... trunking 999` 줄을 본다.

5. PC 여섯 대에 게이트웨이를 넣는다. PC마다 「데스크톱」 탭의 기본 게이트웨이 칸에 표 5-7의 값을 넣고 「적용」을 누른다. 주소와 마스크는 바꾸지 않는다.

**표 5-7.** na-05c PC의 주소와 기본 게이트웨이.

| PC | 연결 | VLAN | 주소/마스크 | 기본 게이트웨이 |
|---|---|---|---|---|
| PC10-1, PC10-2 | `HQ-A1`·`HQ-A2` Fa0/1 | 10 | `10.20.10.21`, `.22` /24 | `10.20.10.1` |
| PC20-1, PC20-2 | `HQ-A1`·`HQ-A2` Fa0/7 | 20 | `10.20.20.21`, `.22` /24 | `10.20.20.1` |
| PC30-1, PC30-2 | `HQ-A1`·`HQ-A2` Fa0/13 | 30 | `10.20.30.21`, `.22` /24 | `10.20.30.1` |

6. 층과 VLAN을 가로지르는 ping을 보낸다.

**C5-49.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.20.22
```
- 목적: 1층 VLAN 10에서 2층 VLAN 20(PC20-2)으로 통하는지 확인한다.

```
Request timed out.
Reply from 10.20.20.22: bytes=32 time<1ms TTL=127
Reply from 10.20.20.22: bytes=32 time<1ms TTL=127
Reply from 10.20.20.22: bytes=32 time<1ms TTL=127
```

**C5-50.** PC20-1 명령 프롬프트
```cmd
C:\> ping 10.20.30.22
```
- 목적: 1층 VLAN 20에서 2층 VLAN 30(PC30-2)으로 통하는지 확인한다.

```
Request timed out.
Reply from 10.20.30.22: bytes=32 time<1ms TTL=127
```

**C5-51.** PC30-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
```
- 목적: 1층 VLAN 30에서 2층 VLAN 10(PC10-2)으로 통하는지 확인한다.

```
Request timed out.
Reply from 10.20.10.22: bytes=32 time<1ms TTL=127
```

세 ping 모두 첫 요청 뒤 `TTL=127`로 응답한다. 요청은 1층 스위치 → `HQ-D1` → 2층 스위치로 가며 `HQ-D1`에서 한 번 라우팅된다.

7. 관리 주소로 ping을 보낸다.

**C5-52.** PC10-2 명령 프롬프트
```cmd
C:\> ping 10.20.99.11
```
- 목적: 2층 VLAN 10의 PC에서 `HQ-A1`의 관리 주소로 통하는지 확인한다.

```
Request timed out.
Reply from 10.20.99.11: bytes=32 time<1ms TTL=254
Reply from 10.20.99.11: bytes=32 time<1ms TTL=254
Reply from 10.20.99.11: bytes=32 time<1ms TTL=254
```

**C5-53.** PC20-1 명령 프롬프트
```cmd
C:\> ping 10.20.99.12
```
- 목적: 1층 VLAN 20의 PC에서 `HQ-A2`의 관리 주소로 통하는지 확인한다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.20.99.12:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

증상: `HQ-A1` 관리 주소는 다른 VLAN에서 닿는데 `HQ-A2` 관리 주소는 닿지 않는다. 가설은 세 가지이다. 요청이 `HQ-A2`까지 가지 못한다(2층 업링크나 VLAN 99 문제), 요청은 갔지만 `HQ-A2`가 응답을 만들지 못한다, 응답을 만들었지만 돌려보내지 못한다. C5-48의 트렁크는 정상이었으므로 이벤트로 어디서 멈추는지 본다. 「시뮬레이션」을 켠다.

**C5-54.** PC20-1 명령 프롬프트(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.99.12
```
- 목적: 요청과 응답이 멈추는 장비를 찾는다.

```
Request timed out.
```

이벤트는 5개이다. 1~4번에서 요청은 PC20-1 → `HQ-A1` → `HQ-D1` → `HQ-A2`로 가서 4번(`HQ-A2`, ICMP 수신)에 도착한다. 5번(`HQ-A2`, ICMP 버림)의 상세는 다음과 같다.

```
ICMP 5번 · 0.005초
HQ-A2 (장비 안)
ICMP 에코 응답 10.20.99.12 → 10.20.20.21
장비 안 결정
1. 패킷 생성: ICMP 에코 응답 10.20.99.12 → 10.20.20.21
2. 라우팅 표에 10.20.20.21 경로 없음 → 보내지 못함
```

첫째·둘째 가설은 틀렸다. `HQ-A2`는 요청을 받아 응답을 만들었다. 응답의 목적지 `10.20.20.21`은 `HQ-A2`의 관리 네트워크 `10.20.99.0/24` 밖에 있는데, 그곳으로 보낼 곳이 없어 보내지 못했다. 실습 5-1에서 게이트웨이 없는 PC가 보인 결정과 같은 종류이다. 「시뮬레이션」을 끈다.

**C5-55.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show running-config | include default-gateway
```
- 목적: 원인 후보인 기본 게이트웨이 설정을 확인한다.

```
HQ-A2#show running-config | include default-gateway
HQ-A2#
```

아무 줄도 나오지 않는다. 원인: `HQ-A2`에 `ip default-gateway`가 없다. 같은 VLAN 99의 장비(예: `HQ-D1`의 `10.20.99.1`)와는 통한다. 다른 VLAN의 PC에는 응답하지 못한다.

**C5-56.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# configure terminal
HQ-A2(config)# ip default-gateway 10.20.99.1
HQ-A2(config)# end
```
- 목적: 조치. `HQ-A2`가 관리 VLAN 밖으로 보내는 패킷을 `HQ-D1` Vlan99로 넘기게 한다.

**C5-57.** PC20-1 명령 프롬프트
```cmd
C:\> ping 10.20.99.12
```
- 목적: 재발 확인. 조치 뒤 같은 ping이 성공하는지 본다.

```
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
Reply from 10.20.99.12: bytes=32 time<1ms TTL=254
```

이번에는 첫 요청부터 응답이 온다. `HQ-D1`과 PC20-1이 앞선 시도에서 이미 ARP를 마쳤기 때문이다.

**C5-58.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip route
```
- 목적: `HQ-D1`의 라우팅 표에 다섯 VLAN의 연결 경로가 있는지 확인한다.

```
Gateway of last resort is not set

     10.0.0.0/8 is variably subnetted, 10 subnets, 2 masks
C       10.20.10.0/24 is directly connected, Vlan10
L       10.20.10.1/32 is directly connected, Vlan10
C       10.20.20.0/24 is directly connected, Vlan20
L       10.20.20.1/32 is directly connected, Vlan20
C       10.20.30.0/24 is directly connected, Vlan30
L       10.20.30.1/32 is directly connected, Vlan30
C       10.20.40.0/24 is directly connected, Vlan40
L       10.20.40.1/32 is directly connected, Vlan40
C       10.20.99.0/24 is directly connected, Vlan99
L       10.20.99.1/32 is directly connected, Vlan99
```

다섯 SVI가 `up up`이라서 연결 경로가 다섯 쌍 있다. SVI가 `down down`이면 그 네트워크의 `C`·`L` 줄이 사라진다. 이 랩에는 외부 링크가 없으므로 기본 경로도 없다. 경계 라우터와 잇는 일은 10장과 NB 1장에서 한다.

8. 상단의 「채점」을 누른다. 20개 항목이 모두 통과하면 `채점 결과 24 / 24점 (100%)`이다.

![화면 5-10](images/ch05/screen-05-10.png)

**화면 5-10.** na-05c 채점 결과 24/24점. 대화 상자 높이 때문에 아래쪽 ping 항목 네 개는 화면 밖에 있다.
<!-- 촬영: na-05c 정답 적용 뒤 채점. shots/ch05.json 05-10 -->

#### 결과가 다를 때

- C5-45에서 SVI가 계속 `down down`이다: `show interfaces trunk`에 Gi0/1·Gi0/2가 있는지, 허용 VLAN에 그 VLAN이 들어 있는지 확인한다. 허용 목록에서 빠진 VLAN의 SVI는 내려간다.
- 같은 층의 다른 VLAN끼리만 되고 층을 넘는 ping이 실패한다: 실패하는 층 스위치의 `show interfaces trunk`가 비어 있는지 본다. 비어 있으면 그 스위치의 업링크(C5-46·C5-47)가 빠졌다.
- 모든 VLAN 사이 ping이 실패하고 게이트웨이 ping은 된다: `HQ-D1`의 `show running-config | include ip routing`에 `ip routing`이 있는지 확인한다(C5-28의 결정 문장).
- 채점에서 「HQ-D1 허용 VLAN 10,20,30,40,99」만 실패한다: 허용 목록이 두 다운링크에 모두 같은지 `show interfaces trunk`의 둘째 표로 확인한다.

#### 원상복구

랩을 다시 불러온다. 6장 `na-06b`와 9장 `na-09a`는 이 실습의 끝 상태를 시작 상태로 넣어 두었다.

## 5.7 실제 장비와의 차이

- 하위 인터페이스와 `interface range`의 설정 모드 프롬프트: 실제 IOS는 `Router(config-subif)#`, `Switch(config-if-range)#`이다. NetSim은 둘 다 `(config-if)#`로 보인다. 본문의 명령 블록은 NetSim의 프롬프트로 썼다.
- SVI의 autostate: 활성 포트가 없는 SVI를 NetSim은 `down down`으로 보인다. 실제 장비는 플랫폼에 따라 `up down`일 수 있다[4].
- `ip routing`이 꺼진 L3 스위치에서도 NetSim의 `show ip route`는 연결 경로를 보인다. 실제 IOS는 라우팅이 꺼져 있으면 라우팅 표 대신 기본 게이트웨이 정보를 보인다. 본문은 `ip routing` 전의 라우팅 표를 싣지 않았다.
- NetSim의 L2 스위치(2960 형식)는 `ip routing`을 받지 않는다. 일부 실제 L2 스위치는 SDM 템플릿을 바꾸면 제한된 정적 라우팅을 한다.
- NetSim의 L3 스위치는 포트 구성이 L2 스위치와 같다(Fa0/1~24, Gi0/1~2). 실제 L3 스위치 모델은 포트 수와 종류가 다르다.
- 캡슐화를 정하지 않은 L3 스위치 포트의 `switchport mode trunk` 거부 메시지, 하위 인터페이스에 캡슐화보다 주소를 먼저 넣을 때의 메시지는 IOS와 같은 문구이다.
- 대역폭·지연·처리 성능 모델이 없어 router-on-a-stick의 병목을 속도로 보일 수 없다. 5.5는 이벤트 수와 경로로만 비교했다.
- 시뮬레이션 모드에서 플러딩할 포트가 하나도 없는 ARP 요청(실습 5-1의 C5-03)은 이벤트로 남지 않고 PC의 결정 문장으로만 보인다.

## 5.8 정리

- 서로 다른 VLAN의 PC는 기본 게이트웨이의 MAC을 ARP로 찾으므로, 각 VLAN 안에 그 VLAN의 게이트웨이 주소를 가진 라우팅 인터페이스가 있어야 한다. 실습 5-1에서 게이트웨이가 없을 때와 게이트웨이 주소가 아무 장비에도 없을 때의 결정 문장을 읽었다(표 5-1).
- router-on-a-stick: 물리 인터페이스는 `no shutdown`만 했다. 하위 인터페이스마다 `encapsulation dot1Q <VLAN>`을 먼저, 주소를 다음에 넣었다. native VLAN은 `encapsulation dot1Q 99 native`로 받았다. 이벤트 3번에서 태그 30으로 들어와 태그 20으로 나가는 것을 보았다(na-05a 24/24점).
- L3 스위치: 트렁크는 `switchport trunk encapsulation dot1q` 뒤에 `switchport mode trunk`, SVI는 그 VLAN의 활성 포트가 있어야 `up up`(표 5-3), VLAN 사이 라우팅은 `ip routing`이 있어야 한다는 것을 결정 문장 `IP 라우팅이 꺼져 있음 → 버림`으로 확인했다.
- 라우티드 포트: `no switchport` 뒤 주소를 주고 `Switchport: Disabled`로 확인했다. 상위 라우터 쪽 기본 경로 `S* 0.0.0.0/0`을 넣어 외부 시험 주소까지 통했다(na-05b 22/22점, 표 5-5).
- 두 방식의 경로를 이벤트 수로 비교했다(표 5-6). router-on-a-stick은 모든 VLAN 간 트래픽이 라우터 링크 하나를 두 번씩 지난다.
- `HQ-D1`에 SVI 다섯 개를 두고 층 스위치는 Vlan99와 `ip default-gateway 10.20.99.1`만 두었다. 기본 게이트웨이를 뺀 `HQ-A2`의 증상을 이벤트로 추적해 고쳤다(na-05c 24/24점).

## 5.9 확인 문제

1. router-on-a-stick에서 VLAN 20 PC의 기본 게이트웨이는 어느 인터페이스의 주소여야 하는가? native VLAN 99에 속한 스위치 관리 SVI의 게이트웨이는?
2. L3 스위치의 `show ip interface brief`에서 Vlan30이 `down down`이다. VLAN 30이 VLAN 데이터베이스에 있는데도 그럴 수 있는 이유 두 가지는 무엇인가?
3. L3 스위치에 SVI 두 개를 만들고 주소를 줬는데 VLAN 사이 ping이 안 된다. 각 PC에서 자기 게이트웨이 ping은 된다. 먼저 확인할 전역 설정과 그때 시뮬레이션 모드에서 보이는 결정 문장은 무엇인가?
4. `no switchport`를 넣은 포트를 `show interfaces <포트> switchport`로 보면 무엇이 나오는가? 그 포트에 `no switchport` 없이 `ip address`를 넣으면 어떻게 되는가?
5. 부서 VLAN 8개, 층 3개인 사무실에 router-on-a-stick과 L3 스위치 가운데 무엇을 고르겠는가? 근거를 표 5-6의 경로 관점에서 쓰라.
6. 층 스위치의 관리 주소가 같은 관리 VLAN에서는 ping이 되고 다른 VLAN의 PC에서는 되지 않는다. 시뮬레이션 이벤트에서 어느 장비의 어떤 결정을 보면 원인을 알 수 있는가?

### 답

1. 라우터 하위 인터페이스 `Gi0/1.20`의 주소(na-05a에서는 `10.20.20.1`). 관리 SVI의 게이트웨이는 `native` 하위 인터페이스 `Gi0/1.99`의 주소(`10.20.99.1`)이고 `ip default-gateway`로 넣는다.
2. 그 VLAN의 액세스 포트가 모두 `down`이고 그 VLAN을 나르는 트렁크도 없거나, 트렁크의 허용 VLAN 목록에서 VLAN 30이 빠졌다(autostate, 표 5-3). `shutdown` 상태라면 `administratively down down`으로 나온다.
3. `ip routing`. 시뮬레이션 모드에서 L3 스위치 이벤트에 `목적지가 자기 주소가 아니고 IP 라우팅이 꺼져 있음 → 버림`이 보인다(C5-28).
4. `Switchport: Disabled`. `no switchport` 없이 넣은 `ip address`는 `% Invalid input detected at '^' marker.`로 거부된다(C5-32).
5. L3 스위치. router-on-a-stick은 모든 층·모든 VLAN의 VLAN 간 트래픽이 라우터 링크 하나를 올라갔다 내려오므로(표 5-6의 GW1 링크 2번) VLAN과 층이 늘수록 그 링크에 모인다. L3 스위치 구성은 층마다 자기 업링크로 분배 스위치에 올라가 그 안에서 라우팅되므로 트래픽이 층별 업링크로 나뉜다.
6. 그 층 스위치 안에서 생긴 에코 응답 이벤트(ICMP 버림)의 결정 `라우팅 표에 <PC 주소> 경로 없음 → 보내지 못함`. 층 스위치의 `ip default-gateway`가 빠졌다(C5-54·C5-55).

## 참고 자료

- [1] IEEE 802.1Q-2022, IEEE Standard for Local and Metropolitan Area Networks — Bridges and Bridged Networks. https://standards.ieee.org/ieee/802.1Q/10323/
- [2] Cisco, "Configure Inter VLAN Routing with the Use of an External Router". https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/14976-50.html
- [3] Cisco, "Configure Inter-VLAN Routing with Catalyst Switches". https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/41260-189.html
- [4] Cisco, "Understanding and Troubleshooting the Autostate Feature in Catalyst Switches". https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/41141-188.html

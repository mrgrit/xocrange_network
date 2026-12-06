# 10장. 라우팅·서비스 종합

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim ea4be68). 화면 촬영 반영.

1장부터 9장까지 누리마켓 망은 장마다 한 영역씩 자랐다. 정적 경로 다음에 OSPF가 들어왔고 그 위에 DHCP, NAT, ACL, HSRP, 부산 지사의 PPP·GRE가 차례로 얹혔다. 그런데 본사 라우터와 분배 스위치를 새 장비로 바꾸면서 설정이 모두 사라졌고 남은 것은 요구사항 문서 한 장이다. 이번에는 영역이 나뉘어 있지 않고 순서와 확인 방법도 정해져 있지 않다. 요구사항 문서 한 장을 받았을 때 무엇부터 표로 옮기고 어떤 순서로 설정하며 무엇을 보고 끝났다고 판단하는가?

## 학습 목표

1. 요구사항 문서를 VLAN 표, 주소표, 경로 표, NAT 규칙 표, ACL 정책 표로 옮긴다.
2. 계층 순서(2계층 → 주소 → 라우팅 → 주소 배정 → 주소 변환 → 필터 → 원격 관리 → 저장)로 구축 계획을 세우고 순서가 바뀌면 어느 확인이 실패하는지 설명한다.
3. 영역별 확인 점검표(명령과 기대 출력)와 ping 표를 만들어 구축 결과를 허용·차단 양쪽으로 검증한다.
4. 제한 시간 안에서 배점과 의존 관계를 보고 작업 순서를 정한다.

![도식 10-1](images/ch10/diagram-10-01.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-01.mmd -->

**도식 10-1.** 10장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 장비 창의 콘솔, PC 창의 「명령 프롬프트」 탭과 「데스크톱」 탭, 상단 「채점」 단추 |
| 선행 조건 | NB 1~9장. NA 1장(1.4 관리 SVI와 기본 게이트웨이, 1.6 SSH), NA 4장(4.1 VLAN, 4.2 트렁크), NA 5장(5.2 router-on-a-stick, 5.3 L3 스위치 SVI) |
| 실습 랩 | `NB 10-1 — 종합 실기 평가(지점 네트워크 구축)`(nb-10a-skills-assessment, 실습 10-1), `NB 10-2 — 실기 평가 3 — OSPFv2, ACL, NAT/PAT, 기본 경로 전파`(nb-10b-routing-security-assessment, 실습 10-2), `NB 10-3 — 누리마켓 n2 종합`(nb-10c-n2-assessment, 실습 10-3) |
| 완료 기준 | 세 랩 가운데 두 개 이상에서 채점 100%(권장: nb-10b과 nb-10c). nb-10a는 22항목 37점, nb-10b은 40항목 100점, nb-10c는 57항목 100점이다. 직접 쓴 확인 점검표의 항목이 모두 통과한다 |
| 남길 기록 | 랩마다 설계 표(VLAN·주소·경로·NAT·ACL), 확인 점검표와 그 결과, ping 표, 채점 결과 화면 |
| 원상복구 | 랩 다시 불러오기. nb-10c의 끝 상태(누리마켓 n2)가 다음 팩의 출발점이다 |

## 10.1 요구사항을 표로 옮기기

요구사항 문서는 문장으로 쓰여 있고 장비 설정은 장비·인터페이스·값의 묶음이다. 문장을 하나씩 명령으로 바꾸면 같은 값을 여러 장비에 넣을 때 하나를 빠뜨리거나, 두 문장이 같은 인터페이스를 가리킨다는 것을 놓친다. 그래서 설정하기 전에 문장을 다섯 가지 설계 표로 옮긴다.

- VLAN 표: VLAN 번호, 이름, 서브넷, 게이트웨이, 소속 포트.
- 주소표: 장비, 인터페이스, 주소와 마스크, 상대 장비.
- 경로 표: 장비마다 어떤 대역을 어떻게(연결, 정적, OSPF) 알고 어디서 이웃을 맺고 어디는 광고만 하는지.
- NAT 규칙 표: 변환 종류(정적, PAT, 포트 포워딩), 안쪽 주소, 바깥 주소, inside·outside 인터페이스.
- ACL 정책 표: 출발지, 목적지, 허용·거부, 건 장비·인터페이스·방향. VTY 제한도 이 표에 넣는다.

실습 10-1의 랩 `NB 10-1 — 종합 실기 평가(지점 네트워크 구축)`을 열면 과제 창에 상황, VLAN 표, 주소표, 과제 10개, 확인 항목이 있다(화면 10-1).

![화면 10-1](images/ch10/screen-10-01.png)

**화면 10-1.** nb-10a의 과제 창. 상황과 VLAN 표, 주소표가 먼저 나오고 아래에 과제와 확인 항목이 이어진다.
<!-- 촬영: nb-10a 시작 상태의 과제 창. shots/ch10.json 10-01 -->

과제 창에는 VLAN 표와 주소표가 이미 있다. 그래도 과제 문장 안에 표에 없는 값이 섞여 있다. 문장마다 어느 표의 어느 칸이 되는지 표시하면 빠진 값이 드러난다(표 10-1).

**표 10-1.** nb-10a 과제 문장을 설계 표로 옮긴 예.

| 과제 문장(줄임) | 옮길 표 | 채워지는 칸 |
|---|---|---|
| ISP는 지점의 사설 대역 경로를 갖고 있지 않다 | NAT 규칙 표 | 사설 대역이 나가려면 EDGE에서 변환이 필요하다(5장 5.1) |
| SW1 Gi0/2 ↔ DIST Gi0/0을 802.1Q 트렁크로 | 주소표, VLAN 표 | DIST Gi0/0은 주소 없이 서브인터페이스 `.10`·`.20`·`.99`로 나뉜다 |
| 각 대역의 .1 ~ .10은 제외한다 | 주소표 | DHCP로 나가는 첫 주소는 `.11`이다. `.1`은 게이트웨이, `.5`는 PRN |
| DIST는 사용자 VLAN 서브인터페이스를 passive로 | 경로 표 | DIST의 이웃은 Gi0/1(EDGE)에서만 맺는다 |
| EDGE는 정적 기본 경로를 두고 OSPF로 광고한다 | 경로 표 | DIST는 기본 경로를 `O*E2`로 배운다 |
| 10.30.0.0/16을 Gi0/1 주소로 PAT(표준 ACL 1) | NAT 규칙 표 | inside Gi0/0, outside Gi0/1 |
| LAB → STAFF IP 차단, 출발지 가까이 | ACL 정책 표 | DIST Gi0/0.20 들어오는 방향 |
| vty 0 15는 SSH만, ACL 10으로 MGMT에서만 | ACL 정책 표 | DIST vty 0 15, `access-class 10 in` |

첫 줄은 조건 문장에서 설정 항목을 끌어낸 예이다. 「ISP는 사설 대역 경로를 갖고 있지 않다」에는 명령이 하나도 없지만 사설 주소의 패킷이 인터넷에서 돌아오지 못한다는 뜻이므로 NAT 규칙 표에 한 줄이 생긴다. 반대로 「PRN(설정됨)」 같은 문장은 손대지 않을 장비를 알려 준다. 설정할 장비와 건드리지 않을 장비를 먼저 가르면 작업 범위가 정해진다(도식 10-2).

![도식 10-2](images/ch10/diagram-10-02.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-02.mmd -->

**도식 10-2.** nb-10a 구성. ISP와 INET은 통신사 장비이고 나머지 네 대(EDGE, DIST, SW1, SW2)를 빈 설정에서 짓는다. DIST Gi0/0의 세 서브인터페이스가 VLAN 10·20·99의 게이트웨이이다.

과제 창의 주소표를 장비 기준으로 다시 묶으면 장비마다 넣을 값이 한곳에 모인다(표 10-2). 과제 창의 표는 VLAN 기준이므로 DIST의 서브인터페이스 세 개가 「위 VLAN 게이트웨이」 한 줄로 줄어 있다.

**표 10-2.** nb-10a 주소표(장비 기준).

| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| EDGE | Gi0/1 | `203.0.113.2/30` | ISP 쪽, NAT outside |
| EDGE | Gi0/0 | `10.255.0.1/30` | DIST 쪽, NAT inside |
| DIST | Gi0/1 | `10.255.0.2/30` | EDGE 쪽 |
| DIST | Gi0/0.10 · .20 · .99 | `10.30.10.1` · `10.30.20.1` · `10.30.99.1`(/24) | `encapsulation dot1Q` 10·20·99 |
| SW1 · SW2 | Vlan99 | `10.30.99.11` · `.12`(/24) | 기본 게이트웨이 `10.30.99.1` |
| PC-S1 · PC-S2 · PC-L1 · PC-L2 | NIC | DHCP | STAFF·LAB 풀, 첫 주소 `.11` |

경로 표는 장비마다 「무엇을 어떻게 아는가」를 한 줄씩 쓴다(표 10-3). 경로 표를 쓰면 기본 경로를 누가 만들고 누가 배우는지, OSPF 이웃을 어디서 맺는지가 문장보다 분명해진다.

**표 10-3.** nb-10a 경로 표.

| 장비 | 아는 대역 | 배우는 방법 | 이웃·광고 |
|---|---|---|---|
| EDGE | `0.0.0.0/0` | 정적(`203.0.113.1`) | OSPF 19로 광고(`default-information originate`) |
| EDGE | `10.30.10.0/24`·`10.30.20.0/24`·`10.30.99.0/24` | OSPF(DIST에서) | Gi0/0에서 DIST와 이웃 |
| DIST | 세 VLAN 대역, `10.255.0.0/30` | 연결 | VLAN 서브인터페이스는 passive, Gi0/1만 이웃 |
| DIST | `0.0.0.0/0` | OSPF `O*E2` | EDGE에서 |
| SW1 · SW2 | 관리 VLAN 밖 전부 | 기본 게이트웨이 | 라우팅하지 않음 |
| ISP | `203.0.113.0/30`, INET 대역 | 연결 | 지점 사설 대역 없음 → NAT 필요 |

마지막으로 주소를 바꾸는 규칙과 막는 규칙을 한 표에 모은다(표 10-4). 「출발지 가까이」 같은 문장은 6장 6.5의 위치·방향 원칙으로 장비·인터페이스·방향 세 칸을 정한다.

**표 10-4.** nb-10a의 NAT 규칙과 ACL 정책.

| 종류 | 대상 | 동작 | 장비·인터페이스·방향 |
|---|---|---|---|
| PAT | `10.30.0.0/16`(표준 ACL 1) | Gi0/1 주소 `203.0.113.2`로 변환 | EDGE, inside Gi0/0, outside Gi0/1 |
| 확장 ACL `LAB-FILTER` | `10.30.20.0/24` → `10.30.10.0/24` | 거부, 나머지 허용 | DIST Gi0/0.20, in |
| VTY 제한 | `10.30.99.0/24`(표준 ACL 10) | SSH만, MGMT에서만 | DIST vty 0 15, `access-class 10 in` |

네 표를 다 쓰면 과제 10개가 장비 네 대의 작업 목록으로 바뀐다. 표에 빈칸이 남으면 그 칸이 요구사항에서 빠진 값이거나, 다른 문장에서 끌어내야 할 값이다.

## 10.2 구축 순서와 그 이유

설계 표가 있으면 어느 장비부터 설정해도 결과는 같아야 한다. 그러나 확인은 순서에 묶인다. ping은 경로가 있어야 성공하고 DHCP 릴레이는 서버까지 경로가 있어야 성공하며 NAT 변환은 패킷이 경계 라우터까지 와야 생긴다. 앞 단계가 끝나지 않은 채 뒤 단계를 시험하면 실패의 원인이 뒤 단계 설정인지 앞 단계 누락인지 가를 수 없다. 그래서 아래 단계가 위 단계의 바탕이 되도록 순서를 정한다(도식 10-3).

![도식 10-3](images/ch10/diagram-10-03.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-03.mmd -->

**도식 10-3.** 구축 순서. 윗줄(2계층, 주소, 라우팅)이 끝나야 아랫줄의 확인이 의미를 가진다.

윗줄 세 단계는 패킷이 목적지까지 가는 길을 만든다. 2계층(VLAN, 트렁크)이 없으면 같은 VLAN 안에서도 프레임이 가지 않고 주소가 없으면 연결 경로가 생기지 않으며 라우팅이 없으면 다른 대역으로 가는 길이 없다. 아랫줄 다섯 단계는 이 길 위에서 동작하는 서비스이다. DHCP는 주소를 나눠 주고 NAT는 경계에서 주소를 바꾸고 ACL은 길의 일부를 막고 SSH는 장비에 들어오는 길을 제한하며 저장은 지금까지의 설정을 재시작 뒤에도 남긴다. 아랫줄 안에서도 순서가 있다. ACL과 VTY 제한은 다른 서비스의 확인을 가로막을 수 있으므로 끝에 둔다. 순서를 바꾸면 생기는 일을 표 10-5에 모았다.

**표 10-5.** 구축 순서를 바꾸면 생기는 문제.

| 바꾼 순서 | 증상 | 이 장에서 확인한 곳 |
|---|---|---|
| 라우팅 전에 DHCP 릴레이를 시험 | 릴레이 장비에 서버 주소 경로가 없어 요청이 서버까지 가지 않는다. PC는 `DHCP request failed.` | C10-03~C10-06 |
| 라우팅 전에 NAT를 시험 | 내부 PC의 패킷이 경계 라우터의 기본 경로를 모르는 장비에서 버려져 변환 항목이 생기지 않는다 | C10-32~C10-36 |
| ACL을 먼저 걸고 게이트웨이 ping으로 확인 | 손님 VLAN ACL이 게이트웨이 주소(`10.0.0.0/8` 안)도 막아 ping이 실패한다. 설정이 맞는데도 틀린 것으로 보인다 | C10-63 |
| VTY 제한을 원격 접속 중에 먼저 건다 | `access-class`에 지금 쓰는 PC가 없으면 다음 접속부터 거부된다. 콘솔이 없는 현장에서는 장비에 다시 들어갈 길이 끊긴다 | C10-23, C10-66 |
| 저장을 마지막에 빠뜨림 | 동작은 모두 정상이지만 재시작하면 설정이 사라진다. nb-10c는 저장 검사 4항목 8점을 잃는다 | 화면 10-8 |

표의 첫 줄을 시뮬레이터에서 확인한다. 실습 10-3의 랩을 미리 열어 릴레이 하나만 만들어 본다. 이 확인은 정답 구성의 일부만 넣으므로, 끝나면 랩을 다시 불러온 뒤 실습 10-3을 시작한다.

### 시뮬레이터에서 직접 확인: 라우팅 전에 릴레이를 시험하면

1. NetSim 상단의 「실습」에서 `NB 10-3 — 누리마켓 n2 종합`을 연다. `HQ-R1`에 `HQ-D1` 쪽 링크와 Loopback0 주소, VLAN 10 풀만 넣는다.

**C10-01.** HQ-R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# interface GigabitEthernet0/0
HQ-R1(config-if)# ip address 10.255.0.1 255.255.255.252
HQ-R1(config-if)# no shutdown
HQ-R1(config-if)# interface Loopback0
HQ-R1(config-if)# ip address 10.0.20.1 255.255.255.255
HQ-R1(config-if)# exit
HQ-R1(config)# ip dhcp excluded-address 10.20.10.1 10.20.10.10
HQ-R1(config)# ip dhcp pool VLAN10
HQ-R1(dhcp-config)# network 10.20.10.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.10.1
HQ-R1(dhcp-config)# end
```
- 목적: DHCP 서버를 `HQ-R1` Loopback0(`10.0.20.1`)에 둔다. 4장 4.5의 중앙 풀 구성과 같다.

2. `HQ-D1`을 L3 스위치로 바꾸고 `HQ-R1` 쪽 링크와 VLAN 10 SVI, 릴레이 주소를 넣는다.

**C10-02.** HQ-D1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# ip routing
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# no switchport
HQ-D1(config-if)# ip address 10.255.0.2 255.255.255.252
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# interface Vlan10
HQ-D1(config-if)# ip address 10.20.10.2 255.255.255.0
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
```
- 목적: VLAN 10의 DHCP 요청을 `10.0.20.1`로 전달하게 한다(4장 4.5).

3. PC-10에서 주소를 다시 요청한다.

**C10-03.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ipconfig /renew
```
- 목적: 릴레이가 동작하는지 본다.

```
DHCP request failed.
```

릴레이 설정과 풀은 모두 맞는데 주소를 받지 못했다. 릴레이 장비는 받은 브로드캐스트를 `10.0.20.1`로 가는 유니캐스트로 바꿔 라우팅 표에 따라 보낸다. 그 경로가 있는지 본다.

**C10-04.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ip route 10.0.20.1
```
- 목적: 릴레이 대상 주소로 가는 경로가 있는지 본다.

```
% Network not in table
```

`HQ-D1`은 `10.255.0.0/30`과 `10.20.10.0/24`만 연결 경로로 안다. `10.0.20.1`은 `HQ-R1`의 루프백이므로 라우팅 없이는 갈 길이 없다. 릴레이 요청은 `HQ-D1`에서 버려졌다.

4. 두 장비에 이 확인에 필요한 만큼만 OSPF를 넣는다.

**C10-05.** HQ-R1 콘솔, 이어서 HQ-D1 콘솔
```ios
HQ-R1# configure terminal
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# network 10.255.0.0 0.0.0.3 area 0
HQ-R1(config-router)# network 10.0.20.1 0.0.0.0 area 0
HQ-R1(config-router)# end
```
```ios
HQ-D1# configure terminal
HQ-D1(config)# router ospf 1
HQ-D1(config-router)# network 10.255.0.0 0.0.0.3 area 0
HQ-D1(config-router)# network 10.20.10.0 0.0.0.255 area 0
HQ-D1(config-router)# end
HQ-D1# show ip route 10.0.20.1
```
- 목적: 루프백과 VLAN 10 대역을 서로 광고하고 `HQ-D1`에 서버 경로가 생겼는지 본다.

```
Routing entry for 10.0.20.1/32
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.1, via GigabitEthernet0/1
```

`HQ-R1`이 VLAN 10 대역을 배우는 것도 필요하다. 서버의 응답(DHCP Offer)은 릴레이 주소 `10.20.10.2`로 돌아오기 때문이다(4장 4.5).

**C10-06.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ipconfig /renew
```
- 목적: 경로가 생긴 뒤 릴레이가 동작하는지 본다.

```
   IPv4 Address....................: 10.20.10.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

릴레이 설정은 한 줄도 바꾸지 않았는데 결과가 달라졌다. C10-03의 실패는 릴레이의 문제가 아니었고 라우팅 단계가 비어 있었던 탓이다. 순서를 지키면 DHCP 단계에 들어설 때 서버까지의 경로가 이미 확인되어 있으므로, 같은 실패가 나와도 원인 후보가 릴레이 설정과 풀로 좁혀진다.

### 단계마다 남기는 기록

순서 외에도 두 가지를 습관으로 둔다.

- 바꾸기 전에 남긴다. 장비마다 설정을 바꾸기 전에 `show running-config` 출력을 텍스트 파일로 옮겨 둔다. 잘못 넣은 줄을 되돌릴 때 비교할 기준이 된다. 운영 중인 장비의 변경 기록과 백업 절차는 NF 팩에서 다룬다.
- 한 단계를 끝낼 때마다 확인한다. 단계마다 10.3의 점검표 줄을 돌리고 통과하면 다음 단계로 간다. 모든 단계가 끝나면 `copy running-config startup-config`로 저장하고 다시 한번 점검표 전체를 돌린다.

#### 원상복구

랩을 다시 불러온다. 이 확인은 C10-01~C10-06만 넣은 상태이므로 실습 10-3은 빈 상태에서 다시 시작한다.

## 10.3 확인 점검표

점검표는 영역마다 「어느 장비에서 무엇을 치면 무엇이 나와야 하는가」를 한 줄씩 쓴 목록이다. 줄마다 실행 위치, 명령, 기대 출력의 세 칸을 둔다. 기대 출력은 「OSPF가 된다」 같은 판단 대신 출력의 어느 칸에 어떤 값이 나오는지로 쓴다. 표 10-6은 nb-10a의 점검표이다. 기대 출력은 실습 10-1에서 실제로 나온 값이다.

**표 10-6.** nb-10a 확인 점검표.

| 영역 | 실행 위치 | 명령 | 기대 출력 | 결과 |
|---|---|---|---|---|
| 2계층 | SW2 | `show vlan brief` | VLAN 10 `Fa0/1`~`Fa0/10`, 20 `Fa0/11`~`Fa0/20`, 99 `Fa0/24` | C10-07 |
| 2계층 | SW1 | `show interfaces trunk` | `Gi0/1` `trunking`, 활성 VLAN `1,10,20,99`. DIST를 켠 뒤에는 `Gi0/2`도 | C10-08 |
| 주소 | ADMIN | `ping 10.30.10.5` | 응답 `TTL=127`(DIST를 한 번 거침) | C10-10 |
| 라우팅 | DIST | `show ip ospf neighbor` | `203.0.113.2` `FULL`, `GigabitEthernet0/1` | C10-12 |
| 라우팅 | DIST | `show ip route ospf` | `O*E2 0.0.0.0/0 ... via 10.255.0.1` | C10-12 |
| DHCP | PC-L2 | `ipconfig /all` | 주소 `10.30.20.x`(`.11` 이상), 게이트웨이 `10.30.20.1`, DNS `198.51.100.200` | C10-14 |
| NAT | EDGE | `show ip nat translations` | `Inside global` `203.0.113.2:포트` | C10-18 |
| ACL 허용 | ADMIN | `ping 10.30.10.5` | 응답 | C10-20 |
| ACL 차단 | PC-L1 | `ping 10.30.10.5` | `Destination host unreachable` | C10-20 |
| 원격 관리 허용 | ADMIN | `ssh -l netadmin 10.30.99.1` | `DIST>` 프롬프트 | C10-22 |
| 원격 관리 차단 | ADMIN | `telnet 10.30.99.1` | `% Connection refused by remote host` | C10-22 |
| 원격 관리 차단 | PC-S1 | `ssh -l netadmin 10.30.10.1` | `% Connection refused by remote host` | C10-23 |

표 10-6에서 ACL과 원격 관리는 줄이 둘 이상이다. 차단만 시험하면 ACL이 맞게 걸렸는지 판단할 수 없다. 아무것도 설정하지 않은 빈 망에서도 차단 시험은 통과하기 때문이다. 이 장의 세 랩은 시작 상태에서 이미 점수가 있다. nb-10a는 5/37점, nb-10b은 9/100점, nb-10c는 12/100점이고 모두 「차단」이나 「경로 없음」을 묻는 항목이다. 길이 없으니 막힌 것으로 나온다. 차단 줄 옆에 같은 목적지로 가는 허용 줄을 두어야 「길은 있는데 정책이 막는다」가 확인된다. ADMIN → PRN 허용과 PC-L1 → PRN 차단이 그 쌍이다.

차단의 증상도 구별한다. NetSim에서 같은 거부라도 무엇이 막았는지에 따라 문구가 다르다.

- VTY의 `access-class`나 `transport input`이 거부하면 `% Connection refused by remote host`가 나온다(C10-22, C10-23). 패킷은 장비까지 갔고 장비가 접속을 거절했다.
- 인터페이스 ACL이 패킷을 버리면 SSH는 `% Connection timed out; remote host not responding`이 나온다(표 10-7의 PC-40 → HQ-R1). 패킷이 장비에 닿지 못했다.
- ping이 ACL에 막히면 ACL을 건 장비의 주소로 `Destination host unreachable`이 온다(C10-20). 경로가 없을 때도 같은 문구가 나오므로(C10-32), 문구만으로 ACL과 경로 누락을 가를 수 없다. 응답한 주소가 어느 장비인지, 그 장비의 `show ip access-lists`에서 거부 줄의 `matches`가 늘었는지를 함께 본다(C10-21).

여러 출발지와 목적지의 정책은 ping 표로 한 번에 검증한다. 행에 출발지, 열에 목적지를 두고 칸마다 결과를 적는다. 표 10-7은 실습 10-3을 끝낸 누리마켓 n2에서 잰 ping 표이다. 손님 PC-40의 행과 INET의 행이 정책을 보여 준다.

**표 10-7.** 누리마켓 n2의 ping 표(실습 10-3 완료 뒤). ○는 응답, ×는 실패.

| 출발지 ＼ 목적지 | PC-10 `10.20.10.11` | WEB-HQ `10.20.30.5` | PC-BS1 `10.30.10.21` | INET `203.0.113.200` | HQ-R1 SSH |
|---|---|---|---|---|---|
| PC-10(영업) | 자기 자신 | ○ `TTL=127` | ○ `TTL=125` | ○ `TTL=125` | × 거절(refused) |
| PC-40(손님) | × `10.20.40.3` 응답 도달 불가 | × 같음 | × 같음 | ○ `TTL=125` | × 시간 초과(timed out) |
| PC-99(관리) | ○ `TTL=127` | ○ `TTL=127` | ○ `TTL=125` | ○ `TTL=125` | ○ `HQ-R1>` |
| PC-BS1(부산) | ○ `TTL=125` | ○ `TTL=125` | 자기 자신 | ○ `TTL=126` | × 거절(refused) |
| INET | × `203.0.113.193` 응답 도달 불가 | − | − | − | − |

INET 행의 빈칸에는 공개 주소 시험이 들어간다. INET에서 `telnet 192.0.2.10 80`은 `Open`이고 `ping 192.0.2.10`은 네 번 모두 `TTL expired in transit`이다(C10-56). 사설 주소로는 들어올 수 없고(`203.0.113.193`은 ISP1의 INET 쪽 주소), 공개한 TCP 80만 들어온다는 정책이 두 칸으로 확인된다.

TTL 값도 읽는다. Windows의 초기 TTL은 128이므로 `TTL=127`은 라우터 하나, `TTL=125`는 셋을 거쳤다는 뜻이다. PC-BS1 → INET이 `TTL=126`으로 본사보다 하나 적은 것은 부산이 본사를 거치지 않고 `BS-R1` → `ISP1`로 직접 나가기 때문이다(8장 8.7). PC-BS1 → 본사가 `TTL=125`인 것은 터널 구간이 홉 하나로 세어지기 때문이다(8장 8.6).

## 10.4 빈 장비로 지점망 짓기

nb-10a는 NA에서 배운 2계층(VLAN, 트렁크, 관리 SVI, router-on-a-stick)과 이 팩의 OSPF·DHCP·PAT·이름 확장 ACL·SSH를 한 랩에 모은 평가이다. 채점 22항목을 영역으로 묶으면 표 10-8과 같다. 2계층이 8점으로 가장 크고 다른 영역의 항목도 대부분 2계층과 주소가 끝나야 통과한다.

**표 10-8.** nb-10a의 영역별 채점 항목과 배점(37점).

| 영역 | 항목 수 | 배점 | 대표 항목 |
|---|---|---|---|
| 2계층(VLAN, 트렁크) | 5 | 8 | SW1 VLAN 10 STAFF(Fa0/1), SW1–SW2 트렁크 |
| 주소와 VLAN 간 라우팅 | 3 | 5 | ADMIN → SW1 관리 주소, ADMIN → PRN |
| DHCP | 3 | 5 | PC-S1 DHCP(STAFF), 제외 범위(첫 임대 .11) |
| OSPF | 2 | 4 | DIST–EDGE 이웃, DIST 기본 경로 O*E2 |
| NAT | 3 | 6 | PC-L1 → INET, EDGE PAT 변환 |
| ACL | 3 | 4 | PC-L1 → PRN 차단, LAB-FILTER를 Gi0/0.20 in에 적용 |
| SSH | 3 | 5 | ADMIN → DIST SSH, DIST 텔넷 차단 |

### 실습 10-1. 종합 실기 평가: 지점 네트워크 구축 (약 90분)

- 목표: 표 10-1~10-4의 설계대로 빈 장비 네 대(SW1, SW2, DIST, EDGE)를 도식 10-3의 순서로 짓고 단계마다 표 10-6의 점검표 줄을 확인한다.
- 랩: `NB 10-1 — 종합 실기 평가(지점 네트워크 구축)`. ISP와 INET은 수정하지 않는다. PRN과 ADMIN은 주소가 설정되어 있다. 과제의 SSH 암호 `Br4nch!`는 이 랩의 시험용 값이다.
- 예제: `examples/ch10/`(장비별 끝 상태 `C10-07-SW1.txt`, `C10-07-SW2.txt`, `C10-07-DIST.txt`, `C10-07-EDGE.txt`)

1. 두 스위치에 VLAN과 access 포트, 트렁크, 관리 주소를 넣는다(NA 4.1, 4.2, 1.4). SW2는 Gi0/1만 SW1 쪽 트렁크이고 Fa0/24가 MGMT 포트이다.

**C10-07.** SW2 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# vlan 10
SW2(config-vlan)# name STAFF
SW2(config-vlan)# vlan 20
SW2(config-vlan)# name LAB
SW2(config-vlan)# vlan 99
SW2(config-vlan)# name MGMT
SW2(config-vlan)# exit
SW2(config)# interface range FastEthernet0/1 - 10
SW2(config-if-range)# switchport mode access
SW2(config-if-range)# switchport access vlan 10
SW2(config-if-range)# interface range FastEthernet0/11 - 20
SW2(config-if-range)# switchport mode access
SW2(config-if-range)# switchport access vlan 20
SW2(config-if-range)# interface FastEthernet0/24
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 99
SW2(config-if)# interface GigabitEthernet0/1
SW2(config-if)# switchport mode trunk
SW2(config-if)# interface Vlan99
SW2(config-if)# ip address 10.30.99.12 255.255.255.0
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# ip default-gateway 10.30.99.1
SW2(config)# end
SW2# show vlan brief
```
- 목적: VLAN 표의 SW2 몫을 넣고 포트 소속을 확인한다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/21, Fa0/22, Fa0/23, Gi0/2
10   STAFF                            active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6, Fa0/7, Fa0/8,
                                                Fa0/9, Fa0/10
20   LAB                              active    Fa0/11, Fa0/12, Fa0/13, Fa0/14,
                                                Fa0/15, Fa0/16, Fa0/17, Fa0/18,
                                                Fa0/19, Fa0/20
99   MGMT                             active    Fa0/24
```

`Fa0/24`가 VLAN 99에 있고 트렁크로 바꾼 `Gi0/1`은 목록에서 빠졌다. 쓰지 않는 `Gi0/2`는 VLAN 1에 남는다. SW1에는 같은 VLAN과 access 포트를 넣고 `interface range GigabitEthernet0/1 - 2`를 트렁크로, Vlan99 주소를 `10.30.99.11`로 넣는다(SW1은 Fa0/24 설정이 없다).

**C10-08.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show interfaces trunk
```
- 목적: SW1의 두 상향 포트가 트렁크인지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       1-4094

Port        Vlans allowed and active in management domain
Gi0/1       1,10,20,99
```

`Gi0/2`가 없다. `show interfaces trunk`는 링크가 올라온 트렁크만 보인다. 상대인 DIST `Gi0/0`이 아직 `shutdown` 상태라서 링크가 내려가 있다. 다음 단계에서 DIST를 켜면 `Gi0/2`가 같은 모양으로 나타난다.

2. DIST에 서브인터페이스 세 개와 EDGE 쪽 주소를 넣는다(NA 5.2).

**C10-09.** DIST 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
Router> enable
Router# configure terminal
Router(config)# hostname DIST
DIST(config)# interface GigabitEthernet0/0
DIST(config-if)# no shutdown
DIST(config-if)# interface GigabitEthernet0/0.10
DIST(config-subif)# encapsulation dot1Q 10
DIST(config-subif)# ip address 10.30.10.1 255.255.255.0
DIST(config-subif)# interface GigabitEthernet0/0.20
DIST(config-subif)# encapsulation dot1Q 20
DIST(config-subif)# ip address 10.30.20.1 255.255.255.0
DIST(config-subif)# interface GigabitEthernet0/0.99
DIST(config-subif)# encapsulation dot1Q 99
DIST(config-subif)# ip address 10.30.99.1 255.255.255.0
DIST(config-subif)# interface GigabitEthernet0/1
DIST(config-if)# ip address 10.255.0.2 255.255.255.252
DIST(config-if)# no shutdown
DIST(config-if)# end
DIST# show ip interface brief
```
- 목적: 세 VLAN의 게이트웨이를 만들고 인터페이스 상태를 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  up                    up
GigabitEthernet0/0.10  10.30.10.1      YES manual up                    up
GigabitEthernet0/0.20  10.30.20.1      YES manual up                    up
GigabitEthernet0/0.99  10.30.99.1      YES manual up                    up
GigabitEthernet0/1     10.255.0.2      YES manual down                  down
```

서브인터페이스 세 개가 up/up이다. `Gi0/1`은 down/down인데, 상대인 EDGE `Gi0/0`이 아직 켜지지 않았기 때문이다. 설정 실수와 구별하려면 상대 장비가 비어 있다는 것을 알고 있어야 한다. EDGE를 설정하는 4단계에서 링크가 올라온다(C10-11의 ping).

3. 관리 PC에서 같은 VLAN과 다른 VLAN을 하나씩 시험한다.

**C10-10.** ADMIN 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.99.11
C:\> ping 10.30.10.5
```
- 목적: 관리 VLAN 안의 SW1과, DIST를 거쳐 VLAN 10의 PRN에 닿는지 본다.

```
Reply from 10.30.99.11: bytes=32 time<1ms TTL=255
...
Request timed out.
Reply from 10.30.10.5: bytes=32 time<1ms TTL=127
```

SW1의 응답은 `TTL=255`이다. IOS 장비는 초기 TTL로 255를 쓰고 같은 VLAN 안이라 줄지 않았다. PRN의 응답은 `TTL=127`로 라우터(DIST) 하나를 거쳤다. 첫 요청의 시간 초과는 DIST가 PRN의 MAC 주소를 ARP로 찾는 동안 버려진 패킷이다. 2계층과 VLAN 간 라우팅이 이 두 줄로 확인된다.

4. EDGE의 주소를 넣고 양쪽 이웃 주소로 ping 한다.

**C10-11.** EDGE 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
Router> enable
Router# configure terminal
Router(config)# hostname EDGE
EDGE(config)# interface GigabitEthernet0/0
EDGE(config-if)# ip address 10.255.0.1 255.255.255.252
EDGE(config-if)# no shutdown
EDGE(config-if)# interface GigabitEthernet0/1
EDGE(config-if)# ip address 203.0.113.2 255.255.255.252
EDGE(config-if)# no shutdown
EDGE(config-if)# end
EDGE# ping 10.255.0.2
EDGE# ping 203.0.113.1
```
- 목적: DIST 쪽과 ISP 쪽 링크가 모두 통하는지 본다.

```
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

두 ping 모두 같은 결과이다. 첫 `.`은 ARP 해석 중에 버려진 패킷이다. 주소 단계가 끝났다.

5. 라우팅을 넣는다. DIST는 네 대역을 광고하고 VLAN 서브인터페이스는 passive로 둔다(3장 3.3). EDGE는 ISP로 정적 기본 경로를 두고 OSPF로 전파한다(3장 3.5).

**C10-12.** DIST 콘솔, 이어서 EDGE 콘솔, 다시 DIST 콘솔
```ios
DIST# configure terminal
DIST(config)# router ospf 19
DIST(config-router)# network 10.255.0.0 0.0.0.3 area 0
DIST(config-router)# network 10.30.10.0 0.0.0.255 area 0
DIST(config-router)# network 10.30.20.0 0.0.0.255 area 0
DIST(config-router)# network 10.30.99.0 0.0.0.255 area 0
DIST(config-router)# passive-interface GigabitEthernet0/0.10
DIST(config-router)# passive-interface GigabitEthernet0/0.20
DIST(config-router)# passive-interface GigabitEthernet0/0.99
DIST(config-router)# end
```
```ios
EDGE# configure terminal
EDGE(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
EDGE(config)# router ospf 19
EDGE(config-router)# network 10.255.0.0 0.0.0.3 area 0
EDGE(config-router)# default-information originate
EDGE(config-router)# end
```
```ios
DIST# show ip ospf neighbor
DIST# show ip route ospf
```
- 목적: 이웃이 맺어졌는지, DIST가 기본 경로를 배웠는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
203.0.113.2     1     FULL/DR         00:00:38    10.255.0.1      GigabitEthernet0/1
DIST#show ip route ospf
O*E2    0.0.0.0/0 [110/1] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
```

EDGE의 `Neighbor ID`가 `203.0.113.2`이다. 과제가 `router-id`를 정하지 않았으므로 EDGE는 가장 큰 인터페이스 주소를 라우터 ID로 골랐다(3장 3.2). 기본 경로는 `O*E2`로 들어왔다. EDGE가 정적 경로를 외부 유형 2 경로로 광고했다는 표시이다[2].

**C10-13.** DIST 콘솔, 특권 EXEC 모드
```ios
DIST# show ip protocols
```
- 목적: passive 인터페이스와 광고하는 대역을 한 화면에서 본다.

```
Routing Protocol is "ospf 19"
...
  Router ID 10.255.0.2
...
  Routing for Networks:
    10.255.0.0 0.0.0.3 area 0
    10.30.10.0 0.0.0.255 area 0
    10.30.20.0 0.0.0.255 area 0
    10.30.99.0 0.0.0.255 area 0
  Passive Interface(s):
    GigabitEthernet0/0.10
    GigabitEthernet0/0.20
    GigabitEthernet0/0.99
```

`Passive Interface(s)` 아래에 서브인터페이스 세 개가 있고 `Gi0/1`은 없다. 경로 표(표 10-3)의 DIST 줄과 비교한다. 라우팅 단계가 끝났다.

6. DIST에 두 풀과 제외 범위를 넣는다(4장 4.2). 풀을 다 만든 뒤 PC-S1, PC-S2, PC-L1, PC-L2 창의 「데스크톱」 탭에서 「IP 구성」을 열고 「DHCP」를 고른다(과제 10). 풀을 만들기 전에 DHCP로 바꾸면 PC가 `169.254.x.x`를 잡고 멈춘다(4장 4.3).

**C10-14.** DIST 콘솔, 이어서 PC-L2 「명령 프롬프트」 탭
```ios
DIST# configure terminal
DIST(config)# ip dhcp excluded-address 10.30.10.1 10.30.10.10
DIST(config)# ip dhcp excluded-address 10.30.20.1 10.30.20.10
DIST(config)# ip dhcp pool STAFF
DIST(dhcp-config)# network 10.30.10.0 255.255.255.0
DIST(dhcp-config)# default-router 10.30.10.1
DIST(dhcp-config)# dns-server 198.51.100.200
DIST(dhcp-config)# ip dhcp pool LAB
DIST(dhcp-config)# network 10.30.20.0 255.255.255.0
DIST(dhcp-config)# default-router 10.30.20.1
DIST(dhcp-config)# dns-server 198.51.100.200
DIST(dhcp-config)# end
```
```cmd
C:\> ipconfig /all
```
- 목적: SW2를 거쳐 LAB VLAN의 PC가 받은 주소와 옵션을 본다.

```
   Physical Address................: 00-5E-D3-59-AA-01
   IPv4 Address....................: 10.30.20.12
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.30.20.1
   DHCP Servers....................: 10.30.20.1
   DNS Servers.....................: ::
                                     198.51.100.200
```

주소가 `.12`이다. 제외 범위 다음 주소 `.11`은 먼저 DHCP로 바꾼 PC-L1이 받았다. `DHCP Servers`가 `10.30.20.1`인 것은 DIST가 요청을 받은 서브인터페이스 주소로 응답했기 때문이다.

**C10-15.** DIST 콘솔, 특권 EXEC 모드
```ios
DIST# show ip dhcp binding
```
- 목적: 네 PC가 모두 임대를 받았는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.30.10.11      00FA.23D9.4001          --                      Automatic
10.30.10.12      00CA.EEB5.B701          --                      Automatic
10.30.20.11      00BA.67AE.FD01          --                      Automatic
10.30.20.12      005E.D359.AA01          --                      Automatic
```

두 대역 모두 `.11`부터 나갔다. 채점의 「DHCP 제외 범위(첫 임대 .11)」가 이 표를 본다. `Lease expiration`이 `--`인 것은 시뮬레이터에 임대 시간이 흐르지 않기 때문이다(4장 4.2).

7. NAT를 넣기 전에 인터넷 ping이 실패하는 것을 먼저 본다. 사전 확인이 있어야 뒤의 성공이 NAT 덕분이라고 말할 수 있다.

**C10-16.** PC-L1 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.200
```
- 목적: NAT 없이 사설 주소로 INET에 닿는지 본다.

```
Request timed out.
Request timed out.
Request timed out.
Request timed out.
```

요청은 EDGE를 지나 INET까지 가지만 INET의 응답은 `10.30.20.11`로 가야 하고 ISP에는 그 경로가 없다(표 10-3의 ISP 줄).

**C10-17.** EDGE 콘솔, 이어서 PC-L1 「명령 프롬프트」 탭
```ios
EDGE# configure terminal
EDGE(config)# interface GigabitEthernet0/0
EDGE(config-if)# ip nat inside
EDGE(config-if)# interface GigabitEthernet0/1
EDGE(config-if)# ip nat outside
EDGE(config-if)# exit
EDGE(config)# access-list 1 permit 10.30.0.0 0.0.255.255
EDGE(config)# ip nat inside source list 1 interface GigabitEthernet0/1 overload
EDGE(config)# end
```
```cmd
C:\> ping 198.51.100.200
C:\> ping www.nurimarket.example
```
- 목적: PAT를 건 뒤 주소와 이름으로 INET에 닿는지 본다.

```
Reply from 198.51.100.200: bytes=32 time<1ms TTL=125
...
Pinging www.nurimarket.example [198.51.100.200] with 32 bytes of data:

Reply from 198.51.100.200: bytes=32 time<1ms TTL=125
```

이름 ping이 `[198.51.100.200]`으로 풀렸다. DHCP로 받은 DNS 서버(C10-14)가 동작한다는 확인이다.

**C10-18.** EDGE 콘솔, 특권 EXEC 모드
```ios
EDGE# show ip nat translations
```
- 목적: 변환 항목에서 안쪽 주소와 바깥 주소를 읽는다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.2:6         10.30.20.11:6         198.51.100.200:6      198.51.100.200:6
udp  203.0.113.2:53000     10.30.20.11:53000     198.51.100.200:53     198.51.100.200:53
icmp 203.0.113.2:7         10.30.20.11:7         198.51.100.200:7      198.51.100.200:7
```

`Inside global`이 모두 EDGE Gi0/1 주소 `203.0.113.2`이고 포트로 구별된다(5장 5.5)[3]. ICMP 줄은 ping 명령 한 번에 한 줄이다. 한 번의 ping이 보내는 요청 네 개는 같은 식별자를 쓴다. `udp ... :53` 줄은 이름 ping 전의 DNS 질의이다. NAT 단계가 끝났다.

8. LAB → STAFF를 막는 확장 ACL을 출발지 가까이, LAB의 게이트웨이인 `Gi0/0.20`의 들어오는 방향에 건다(6장 6.5).

**C10-19.** DIST 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
DIST# configure terminal
DIST(config)# ip access-list extended LAB-FILTER
DIST(config-ext-nacl)# deny ip 10.30.20.0 0.0.0.255 10.30.10.0 0.0.0.255
DIST(config-ext-nacl)# permit ip any any
DIST(config-ext-nacl)# exit
DIST(config)# interface GigabitEthernet0/0.20
DIST(config-subif)# ip access-group LAB-FILTER in
DIST(config-subif)# end
```
- 목적: LAB에서 들어오는 패킷 가운데 STAFF 대역으로 가는 것만 버린다.

**C10-20.** PC-L1 「명령 프롬프트」 탭, 이어서 ADMIN 「명령 프롬프트」 탭
```cmd
C:\> ping 10.30.10.5
C:\> ping 10.30.20.1
```
```cmd
C:\> ping 10.30.10.5
```
- 목적: 차단(PC-L1 → PRN)과 허용(PC-L1 → 자기 게이트웨이, ADMIN → PRN)을 쌍으로 시험한다.

```
Reply from 10.30.20.1: Destination host unreachable.
...
Reply from 10.30.20.1: bytes=32 time<1ms TTL=255
...
Reply from 10.30.10.5: bytes=32 time<1ms TTL=127
```

PC-L1 → PRN은 `10.30.20.1`(DIST)이 도달 불가로 응답했다. 같은 PC에서 게이트웨이 `10.30.20.1`로 가는 ping은 성공한다. LAB-FILTER는 목적지가 STAFF 대역일 때만 거부하기 때문이다. ADMIN → PRN은 C10-10과 같이 성공한다. 세 줄이 모두 맞아야 ACL의 대상과 위치가 맞다.

**C10-21.** DIST 콘솔, 특권 EXEC 모드
```ios
DIST# show ip access-lists
```
- 목적: 거부 줄이 실제로 쓰였는지 일치 수로 본다.

```
Extended IP access list LAB-FILTER
    10 deny ip 10.30.20.0 0.0.0.255 10.30.10.0 0.0.0.255 (4 matches)
    20 permit ip any any (4 matches)
```

10번 줄의 4는 PC-L1 → PRN의 요청 네 개, 20번 줄의 4는 게이트웨이로 간 요청 네 개이다. ADMIN의 패킷은 VLAN 99로 들어오므로 이 ACL을 지나지 않는다.

9. SSH와 VTY 제한을 마지막에 넣는다(NA 1.6, 6장 6.6). 과제는 vty 0 15 전체를 SSH 전용으로 하고 표준 ACL 10으로 MGMT VLAN만 받게 한다.

**C10-22.** DIST 콘솔, 이어서 ADMIN 「명령 프롬프트」 탭
```ios
DIST# configure terminal
DIST(config)# ip domain-name bs.nurimarket.example
DIST(config)# username netadmin secret Br4nch!
DIST(config)# crypto key generate rsa modulus 1024
DIST(config)# ip ssh version 2
DIST(config)# access-list 10 permit 10.30.99.0 0.0.0.255
DIST(config)# line vty 0 15
DIST(config-line)# login local
DIST(config-line)# transport input ssh
DIST(config-line)# access-class 10 in
DIST(config-line)# end
```
```
The name for the keys will be: DIST.bs.nurimarket.example

% Generating 1024 bit RSA keys, keys will be non-exportable...[OK]
```
```cmd
C:\> ssh -l netadmin 10.30.99.1
Password: Br4nch!
DIST> exit
C:\> telnet 10.30.99.1
```
- 목적: 관리 PC에서 SSH는 되고 텔넷은 거부되는지 본다.

```
Password: 
DIST>exit

[Connection to 10.30.99.1 closed by foreign host]
C:\>telnet 10.30.99.1
Trying 10.30.99.1 ...
% Connection refused by remote host
```

암호는 화면에 표시되지 않는다. `transport input ssh`가 vty에서 텔넷을 받지 않으므로 텔넷은 접속 단계에서 거절된다.

**C10-23.** PC-S1 「명령 프롬프트」 탭
```cmd
C:\> ssh -l netadmin 10.30.10.1
```
- 목적: MGMT 밖(STAFF)에서 오는 SSH가 거부되는지 본다.

```
% Connection refused by remote host
```

PC-S1은 DIST의 STAFF 게이트웨이 주소로 접속했지만 `access-class 10`이 STAFF 대역의 출발지 주소를 거부했다. VTY ACL은 접속한 목적지 주소와 관계없이 출발지만 본다.

10. 상단의 「채점」을 누른다. 22개 항목 37점이 모두 맞아야 한다(화면 10-2).

![화면 10-2](images/ch10/screen-10-02.png)

**화면 10-2.** nb-10a 채점 결과 37/37점. 대화 상자를 아래로 내리면 OSPF, NAT, ACL, SSH 항목이 이어진다.
<!-- 촬영: nb-10a 정답 적용 뒤 「채점」 대화 상자. shots/ch10.json 10-02 -->

> **실제 장비에서는** 802.1Q만 지원하는 접근 스위치(Catalyst 2960 계열)의 `switchport mode trunk`는 캡슐화를 고를 필요가 없다. ISL과 802.1Q를 둘 다 지원하는 L3 스위치는 먼저 `switchport trunk encapsulation dot1q`를 넣어야 `switchport mode trunk`가 받아들여진다. 실습 10-3의 `HQ-D1`·`HQ-D2`가 이 경우이다(C10-44).

#### 결과가 다를 때

- C10-10의 PRN ping이 실패한다: SW1 `show interfaces trunk`에 `Gi0/2`가 있는지, DIST 서브인터페이스의 `encapsulation dot1Q` 번호가 VLAN 번호와 같은지 본다. PRN은 SW1의 `Fa0/1`~`Fa0/10` 가운데 하나에 있으므로 SW1–DIST 트렁크를 지나야 한다.
- C10-12에 이웃이 없다: DIST `Gi0/1`이 up/up인지(C10-09는 EDGE를 켜기 전이라 down이었다), 두 장비의 `network` 줄이 `10.255.0.0 0.0.0.3`을 포함하는지 본다.
- C10-14에서 주소가 `169.254`로 시작한다: 풀보다 먼저 DHCP로 바꿨다. `ipconfig /renew`로 다시 요청한다.
- C10-17 뒤에도 시간 초과이다: `show ip nat translations`가 비어 있으면 inside·outside 위치와 ACL 1의 와일드카드를 본다. 항목은 있는데 실패하면 DIST의 `O*E2`(C10-12)가 있는지 본다.
- 채점의 「LAB-FILTER를 Gi0/0.20 in에 적용」이 틀린다: `Gi0/0.10`에 `out`으로 걸어도 PC-L1 → PRN은 막히지만 과제는 출발지 가까이를 요구한다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 네 파일을 장비마다 특권 EXEC 모드에서 붙여 넣고 네 PC를 DHCP로 바꾼다.

## 10.5 시간 제한 평가 풀기

nb-10b은 90분 안에 라우터 세 대를 구성하는 평가이다. 지문 맨 아래에 영역별 배점 표가 있다. 시간이 정해진 평가에서는 배점만 보고 큰 영역부터 하면 안 된다. 영역 사이에 의존 관계가 있어서, 뒤 영역의 채점 항목 상당수가 앞 영역이 끝나야 통과하기 때문이다. 배점 표에 항목 수와 의존 관계를 붙이면 순서가 나온다(표 10-9).

**표 10-9.** nb-10b의 영역별 배점과 권장 순서.

| 순서 | 영역 | 항목 수 | 배점 | 앞 영역이 없으면 실패하는 항목 | 권장 시간 |
|---|---|---|---|---|---|
| 1 | 인터페이스 주소 | 6 | 12 | 없음(모든 영역의 바탕) | 10분 |
| 2 | OSPFv2 | 12 | 26 | 이웃·경로 항목 전부(주소가 필요) | 25분 |
| 3 | 기본 경로 전파 | 3 | 10 | R1·R3의 `O*E2`(OSPF가 필요) | 5분 |
| 4 | NAT/PAT | 7 | 22 | PC → INET, PAT 항목(기본 경로 전파가 필요) | 15분 |
| 5 | ACL | 12 | 30 | 허용 항목(경로가 필요) | 20분 |
| 6 | 점검표 | − | − | − | 15분 |

ACL이 30점으로 가장 크지만 허용 항목은 경로가 있어야 통과한다. 기본 경로 전파는 10점이지만 한 줄이 빠지면 NAT와 ACL 영역의 인터넷 항목까지 함께 실패한다(뒤의 화면 10-4). 시간 배분은 권장 값이다. 점검표에 15분을 남겨 두면 한 줄 누락을 채점 전에 찾을 수 있다.

지문을 읽을 때는 앞 장 실습과 값이 다른 곳을 먼저 표시한다. 손에 익은 값으로 치면 그 자리에서 점수를 잃는다(표 10-10).

**표 10-10.** nb-10b 지문에서 앞 장 실습과 다른 값.

| 항목 | 앞 장 실습 | nb-10b 지문 |
|---|---|---|
| OSPF 프로세스 번호 | 누리마켓 랩은 1(실습 10-3도 1) | 10 |
| 참조 대역폭 | 기본값 100 Mbps | `auto-cost reference-bandwidth 1000`(세 라우터 모두, 3장 3.5) |
| R1–R3 링크 | 이더넷은 broadcast 유형 | `ip ospf network point-to-point`(양쪽, 3장 3.6) |
| ISP 쪽 마스크 | `/30` | `203.0.113.2/29`(풀 주소 `.3`·`.4`가 같은 대역) |
| PAT | 인터페이스 주소로 overload(5장 5.5) | 풀 `NAT-POOL`로 overload(5장 5.6) |
| VTY | SSH만(실습 10-1) | 텔넷 허용, 이름 표준 ACL `VTY-ADMIN` |
| 표준 ACL 10 위치 | − | 목적지 가까이, R2 Gi0/0 out(6장 6.5) |

![도식 10-4](images/ch10/diagram-10-04.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-04.mmd -->

**도식 10-4.** nb-10b 구성. R1–R2와 R2–R3는 직렬, R1–R3는 이더넷(`Gi0/2`)이다. WEB은 공인 주소 `203.0.113.5`로 공개한다.

### 실습 10-2. 실기 평가 3: OSPF·ACL·NAT (약 90분)

- 목표: 표 10-9의 순서로 R1·R2·R3를 구성하고 영역마다 확인 명령으로 끝났는지 판단한 뒤 다음 영역으로 간다.
- 랩: `NB 10-2 — 실기 평가 3 — OSPFv2, ACL, NAT/PAT, 기본 경로 전파`. 호스트 이름, PC·서버 주소, 스위치, ISP는 설정되어 있다. 지문의 사용자 암호 `Ops2026`은 이 랩의 시험용 값이다.
- 예제: `examples/ch10/`(장비별 끝 상태 `C10-24-R1.txt`, `C10-24-R2.txt`, `C10-24-R3.txt`)

1. 세 라우터에 주소를 넣고 켠다. DCE 쪽(R1 Se0/1/0, R2 Se0/1/1)에는 `clock rate 128000`을 넣는다(1장 1.6). R2에는 Gi0/0 `10.20.100.1/24`, Se0/1/0 `10.255.0.2/30`, Se0/1/1 `10.255.0.5/30`, Gi0/1 `203.0.113.2/29`를, R3에는 Gi0/0 `10.20.30.1/24`, Se0/1/1 `10.255.0.6/30`, Gi0/2 `10.255.0.10/30`을 넣는다.

**C10-24.** R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
R1> enable
R1# configure terminal
R1(config)# interface GigabitEthernet0/0
R1(config-if)# ip address 10.20.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# interface Serial0/1/0
R1(config-if)# ip address 10.255.0.1 255.255.255.252
R1(config-if)# clock rate 128000
R1(config-if)# no shutdown
R1(config-if)# interface GigabitEthernet0/2
R1(config-if)# ip address 10.255.0.9 255.255.255.252
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
R1# ping 10.255.0.2
```
- 목적: R1의 세 인터페이스가 올라왔는지, 직렬 건너편 R2에 닿는지 본다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.20.10.1      YES manual up                    up
GigabitEthernet0/1     unassigned      YES unset  administratively down down
GigabitEthernet0/2     10.255.0.9      YES manual up                    up
Serial0/1/0            10.255.0.1      YES manual up                    up
Serial0/1/1            unassigned      YES unset  administratively down down
...
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

직렬 링크의 ping은 첫 패킷부터 성공한다. 직렬 링크에는 ARP가 없다(8장 8.8).

**C10-25.** R2 콘솔, 특권 EXEC 모드
```ios
R2# ping 10.255.0.6
R2# ping 203.0.113.1
```
- 목적: R2에서 R3 쪽 직렬 링크와 ISP 쪽 링크를 확인한다.

```
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
...
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

R1–R3 `Gi0/2`는 다음 단계의 OSPF 이웃으로 확인한다. 주소 영역이 끝났다.

2. OSPF를 넣는다. 지문의 「본사 대역과 링크 대역 안의 직접 연결 네트워크를 모두 광고」는 장비마다 연결된 대역을 `network` 줄로 하나씩 쓰면 된다. R2 Gi0/1(ISP 쪽)은 넣지 않는다. R2는 `router-id 10.0.20.2`와 `10.20.100.0`, `10.255.0.0/30`, `10.255.0.4/30`을, R3는 `router-id 10.0.20.3`과 `10.20.30.0`, `10.255.0.4/30`, `10.255.0.8/30`을 넣고 세 장비 모두 Gi0/0을 passive로 둔다.

**C10-26.** R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
R1# configure terminal
R1(config)# router ospf 10
R1(config-router)# router-id 10.0.20.1
R1(config-router)# network 10.20.10.0 0.0.0.255 area 0
R1(config-router)# network 10.255.0.0 0.0.0.3 area 0
R1(config-router)# network 10.255.0.8 0.0.0.3 area 0
R1(config-router)# passive-interface GigabitEthernet0/0
R1(config-router)# end
R1# show ip ospf neighbor
```
- 목적: 세 장비에 OSPF를 넣은 뒤 R1의 이웃 두 개를 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.10     GigabitEthernet0/2
10.0.20.2       0     FULL/  -        00:00:32    10.255.0.2      Serial0/1/0
```

직렬 쪽 이웃(R2)은 DR이 없는 `FULL/  -`이고 이더넷 쪽 이웃(R3)은 `FULL/DR`이다. 지문은 R1–R3 링크에 DR/BDR 선출이 없도록 요구한다. 아직 그 조건을 넣지 않았다.

**C10-27.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf interface GigabitEthernet0/2
R1# show ip route 10.20.100.0
```
- 목적: 점대점으로 바꾸기 전의 네트워크 유형과, 참조 대역폭을 바꾸기 전의 DMZ 경로 비용을 기록한다.

```
  Process ID 10, Router ID 10.0.20.1, Network Type BROADCAST, Cost: 1
  Transmit Delay is 1 sec, State BDR, Priority 1
  Designated Router (ID) 10.0.20.3, Interface address 10.255.0.10
...
Routing entry for 10.20.100.0/24
  Known via "ospf 10", distance 110, metric 65
```

`Network Type BROADCAST`이고 R1은 BDR이다. DMZ 경로의 metric 65는 직렬 링크 비용 64(100 Mbps ÷ 1.544 Mbps의 정수부)와 R2 Gi0/0 비용 1의 합이다. 이 두 값은 다음 단계의 비교 기준이다.

3. R1·R3의 `Gi0/2`를 점대점으로 바꾸고 세 라우터의 참조 대역폭을 1000으로 바꾼다.

**C10-28.** R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
R1# configure terminal
R1(config)# interface GigabitEthernet0/2
R1(config-if)# ip ospf network point-to-point
R1(config-if)# router ospf 10
R1(config-router)# auto-cost reference-bandwidth 1000
R1(config-router)# end
```
- 목적: R1의 링크 유형과 참조 대역폭을 바꾼다. R3에도 같은 네 줄을, R2에는 `auto-cost` 줄만 넣는다.

```
% OSPF: Reference bandwidth is changed.
        Please ensure reference bandwidth is consistent across all routers.
```

IOS는 참조 대역폭을 바꾸면 모든 라우터의 값을 맞추라는 안내를 띄운다. 한 장비만 바꾸면 장비마다 같은 링크의 비용을 다르게 계산한다.

**C10-29.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip ospf interface GigabitEthernet0/2
R1# show ip ospf neighbor
```
- 목적: 유형이 바뀌고 DR 표시가 사라졌는지 본다.

```
  Process ID 10, Router ID 10.0.20.1, Network Type POINT_TO_POINT, Cost: 1
...
10.0.20.3       0     FULL/  -        00:00:33    10.255.0.10     GigabitEthernet0/2
```

`Network Type POINT_TO_POINT`이고 R3 이웃이 `FULL/  -`로 바뀌었다(화면 10-3). 참조 대역폭 1000에서도 Gigabit 링크의 비용은 1이다(1000 ÷ 1000).

![화면 10-3](images/ch10/screen-10-03.png)

**화면 10-3.** 점대점으로 바꾼 R1의 `show ip ospf interface GigabitEthernet0/2`. `Network Type POINT_TO_POINT`, `Cost: 1`이고 DR·BDR 줄이 없다.
<!-- 촬영: nb-10b 정답 적용 뒤 R1 콘솔. shots/ch10.json 10-03 -->

**C10-30.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route 10.20.30.0
R1# show ip route ospf
```
- 목적: 참조 대역폭을 바꾼 뒤의 비용을 C10-27과 비교한다.

```
Routing entry for 10.20.30.0/24
  Known via "ospf 10", distance 110, metric 2
...
O       10.20.30.0/24 [110/2] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
O       10.20.100.0/24 [110/648] via 10.255.0.2, 00:00:12, Serial0/1/0
O       10.255.0.4/30 [110/648] via 10.255.0.10, 00:00:12, GigabitEthernet0/2
```

DMZ 경로가 65에서 648로 바뀌었다. 직렬 링크 비용이 64에서 647(1000 ÷ 1.544의 정수부)이 되었기 때문이다. LAN-R3 경로는 Gigabit 두 개라 바꾸기 전에도 2였고 지금도 2이다. 참조 대역폭이 바뀌었는지는 직렬 링크를 지나는 경로로 판단한다. LAN-R3 경로는 비교 기준이 되지 못한다. 지문의 채점 항목 「참조 대역폭 1000 (R1 직렬 비용 647)」도 R1 `Serial0/1/0`의 비용 647을 본다. 점검표에는 `10.20.100.0`의 metric 648을 쓴다. OSPF 영역이 끝났다.

4. R2에 ISP로 가는 정적 기본 경로와 NAT를 넣는다. 지문대로 내부 인터페이스는 Gi0/0, Se0/1/0, Se0/1/1 셋이다(5장 5.3, 5.6).

**C10-31.** R2 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
R2# configure terminal
R2(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
R2(config)# interface GigabitEthernet0/0
R2(config-if)# ip nat inside
R2(config-if)# interface Serial0/1/0
R2(config-if)# ip nat inside
R2(config-if)# interface Serial0/1/1
R2(config-if)# ip nat inside
R2(config-if)# interface GigabitEthernet0/1
R2(config-if)# ip nat outside
R2(config-if)# exit
R2(config)# ip nat inside source static 10.20.100.10 203.0.113.5
R2(config)# ip nat pool NAT-POOL 203.0.113.3 203.0.113.4 netmask 255.255.255.248
R2(config)# access-list 1 permit 10.20.0.0 0.0.255.255
R2(config)# ip nat inside source list 1 pool NAT-POOL overload
R2(config)# end
```
- 목적: R2가 인터넷으로 나가는 길과 주소 변환 규칙을 만든다.

표 10-9의 순서에서 기본 경로 전파(3)를 건너뛰고 NAT(4)를 먼저 시험하면 어떻게 되는지 본다.

**C10-32.** PC-11 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: 기본 경로 전파 전에 인터넷 ping을 시험한다.

```
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
```

응답한 주소 `10.20.10.1`은 PC-11의 게이트웨이 R1이다. R2의 NAT 설정은 맞지만 패킷이 R2까지 가지 못했다.

**C10-33.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route | include Gateway
R1# show ip route 0.0.0.0
```
- 목적: R1에 기본 경로가 있는지 본다.

```
Gateway of last resort is not set
R1#show ip route 0.0.0.0
% Network not in table
```

R2의 정적 기본 경로는 R2만의 경로이다. OSPF로 광고하려면 `default-information originate`가 필요하다(3장 3.5).

5. R2에서 기본 경로를 OSPF로 전파한다.

**C10-34.** R2 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
R2# configure terminal
R2(config)# router ospf 10
R2(config-router)# default-information originate
R2(config-router)# end
```
- 목적: R2의 정적 기본 경로를 OSPF 외부 경로로 광고한다.

**C10-35.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip route ospf
R1# show ip route | include Gateway
```
- 목적: R1이 기본 경로를 배웠는지 본다.

```
O*E2    0.0.0.0/0 [110/1] via 10.255.0.2, 00:00:12, Serial0/1/0
R1#show ip route | include Gateway
Gateway of last resort is 10.255.0.2 to network 0.0.0.0
```

`O*E2` 줄이 생기고 `Gateway of last resort`가 R2의 직렬 주소로 정해졌다. R3에서도 같은 줄이 보여야 한다. 기본 경로 영역이 끝났다.

**C10-36.** PC-11 「명령 프롬프트」 탭
```cmd
C:\> ping 198.51.100.10
```
- 목적: C10-32와 같은 ping을 다시 한다.

```
Request timed out.
Request timed out.
Reply from 198.51.100.10: bytes=32 time<1ms TTL=125
Reply from 198.51.100.10: bytes=32 time<1ms TTL=125
```

앞의 시간 초과 두 개는 경로 위의 장비가 처음 ARP 해석을 하는 동안 버려진 패킷이다. 그 뒤의 응답 두 개로 R1 → R2 → ISP의 길과 R2의 변환이 함께 확인된다.

**C10-37.** INET 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.5
C:\> telnet 203.0.113.5 80
```
- 목적: 바깥에서 공개 주소로 WEB에 닿는지 본다.

```
Reply from 203.0.113.5: bytes=32 time<1ms TTL=126
...
C:\>telnet 203.0.113.5 80
Trying 203.0.113.5 ...Open
```

`telnet <주소> 80`은 TCP 80번 포트로 연결만 시도한다. `Open`이면 웹 서버가 연결을 받았다는 뜻이다(5장 5.7).

**C10-38.** R2 콘솔, 특권 EXEC 모드
```ios
R2# show ip nat translations
```
- 목적: 정적 변환과 풀 PAT 항목을 구별해 읽는다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.3:5         10.20.10.11:5         198.51.100.10:5       198.51.100.10:5
---  203.0.113.5           10.20.100.10          ---                   ---
icmp 203.0.113.5:6         10.20.100.10:6        198.51.100.10:6       198.51.100.10:6
tcp  203.0.113.5:80        10.20.100.10:80       198.51.100.10:1032    198.51.100.10:1032
```

`---`로 시작하는 줄이 정적 변환이다. 트래픽이 없어도 항상 있다. PC-11의 변환은 풀의 첫 주소 `203.0.113.3`에 포트를 붙였다. 풀 PAT는 Gi0/1 주소(`203.0.113.2`) 대신 풀 주소를 쓴다는 것이 이 줄로 확인된다. NAT 영역이 끝났다.

6. ACL 세 개를 넣는다. VTY 보호와 표준 ACL 10은 R2, 확장 ACL `LAN30-IN`은 R3에 건다. 표준 ACL은 출발지만 보므로 목적지 가까이(R2 Gi0/0 out), 확장 ACL은 출발지 가까이(R3 Gi0/0 in) 건다(6장 6.5).

**C10-39.** R2 콘솔, 이어서 R3 콘솔, 다시 R2 콘솔
```ios
R2# configure terminal
R2(config)# username netops secret Ops2026
R2(config)# ip access-list standard VTY-ADMIN
R2(config-std-nacl)# permit host 10.20.10.11
R2(config-std-nacl)# exit
R2(config)# line vty 0 15
R2(config-line)# login local
R2(config-line)# transport input telnet
R2(config-line)# access-class VTY-ADMIN in
R2(config-line)# exit
R2(config)# access-list 10 deny host 10.20.10.12
R2(config)# access-list 10 permit any
R2(config)# interface GigabitEthernet0/0
R2(config-if)# ip access-group 10 out
R2(config-if)# end
```
```ios
R3# configure terminal
R3(config)# ip access-list extended LAN30-IN
R3(config-ext-nacl)# permit tcp 10.20.30.0 0.0.0.255 host 10.20.100.10 eq 80
R3(config-ext-nacl)# deny ip 10.20.30.0 0.0.0.255 10.20.100.0 0.0.0.255
R3(config-ext-nacl)# permit ip any any
R3(config-ext-nacl)# exit
R3(config)# interface GigabitEthernet0/0
R3(config-if)# ip access-group LAN30-IN in
R3(config-if)# end
```
```ios
R2# show access-lists
R2# show running-config | section line vty
```
- 목적: R2의 ACL 세 개와 vty 설정을 확인한다.

```
Standard IP access list 1
    10 permit 10.20.0.0, wildcard bits 0.0.255.255
Standard IP access list 10
    10 deny 10.20.10.12
    20 permit any
Standard IP access list VTY-ADMIN
    10 permit 10.20.10.11
R2#show running-config | section line vty
line vty 0 4
 access-class VTY-ADMIN in
 login local
 transport input telnet
line vty 5 15
 access-class VTY-ADMIN in
 login local
 transport input telnet
```

`line vty 0 15`로 넣은 설정이 `line vty 0 4`와 `line vty 5 15` 두 묶음으로 저장되었다. 실제 IOS도 같은 모양으로 보인다. `access-list 1`은 NAT용(C10-31)이므로 인터페이스에 걸지 않는다.

**C10-40.** PC-11 「명령 프롬프트」 탭, 이어서 PC-12 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.255.0.2
Username: netops
Password: Ops2026
R2> exit
```
```cmd
C:\> telnet 10.255.0.2
```
- 목적: VTY 접속의 허용(PC-11)과 거부(PC-12)를 쌍으로 시험한다.

```
Trying 10.255.0.2 ...Open

User Access Verification
Username: netops
Password: 
R2>exit
...
Trying 10.255.0.2 ...
% Connection refused by remote host
```

**C10-41.** PC-12 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.100.10
C:\> ping 198.51.100.10
```
- 목적: 표준 ACL 10이 PC-12의 DMZ만 막고 인터넷은 막지 않는지 본다.

```
Reply from 10.20.100.1: Destination host unreachable.
...
Reply from 198.51.100.10: bytes=32 time<1ms TTL=125
```

도달 불가를 보낸 주소가 `10.20.100.1`(R2 Gi0/0)이다. 패킷은 R1과 R2를 지나 DMZ 쪽으로 나가려던 순간 버려졌다. 표준 ACL을 목적지 가까이 거는 이유가 여기서 보인다. 출발지 가까이(R1 Gi0/0 in) 걸었다면 PC-12의 인터넷 트래픽까지 막혀 채점의 「PC-12 → INET 허용」을 잃는다.

**C10-42.** PC-31 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.100.10
C:\> telnet 10.20.100.10 80
C:\> ping 10.20.10.11
```
- 목적: LAN-R3에서 DMZ로는 HTTP만, 다른 곳으로는 모두 허용되는지 본다.

```
Reply from 10.20.30.1: Destination host unreachable.
...
Trying 10.20.100.10 ...Open
...
Reply from 10.20.10.11: bytes=32 time<1ms TTL=126
```

**C10-43.** R3 콘솔, 특권 EXEC 모드
```ios
R3# show access-lists
```
- 목적: 줄마다 일치 수를 C10-42의 시험과 맞춘다.

```
Extended IP access list LAN30-IN
    10 permit tcp 10.20.30.0 0.0.0.255 host 10.20.100.10 eq www (1 match)
    20 deny ip 10.20.30.0 0.0.0.255 10.20.100.0 0.0.0.255 (4 matches)
    30 permit ip any any (4 matches)
```

10번 줄의 1은 HTTP 연결 하나, 20번 줄의 4는 DMZ로 간 ping 네 개, 30번 줄의 4는 PC-11로 간 ping 네 개이다. 포트 `80`은 `www`로 표시된다. 세 줄 모두 일치 수가 0이 아니므로 시험이 정책의 세 경우를 모두 지났다. ACL 영역이 끝났다.

7. 상단의 「채점」을 누른다. 40개 항목 100점이 모두 맞아야 한다.

> **실제 장비에서는** vty의 `transport input` 기본값이 IOS 버전과 플랫폼에 따라 다르다. 지문이 텔넷 허용을 요구하므로 `transport input telnet`을 명시한다. NetSim은 이 줄이 없어도 텔넷을 받는다.

### 기본 경로 전파를 빠뜨리면

평가에서 가장 흔한 실수는 한 줄 누락이다. 정답에서 R2의 `default-information originate` 한 줄만 빼고 채점하면 80/100점이다(화면 10-4).

![화면 10-4](images/ch10/screen-10-04.png)

**화면 10-4.** R2의 `default-information originate`만 뺀 nb-10b 채점 결과 80/100점. 틀린 항목이 있는 곳까지 내린 화면이다. 위쪽의 참조 대역폭 항목은 R1 직렬 링크의 비용 647을 확인한다(C10-30).
<!-- 촬영: nb-10b 정답에서 R2 no default-information originate 뒤 「채점」. shots/ch10.json 10-04 -->

틀린 6항목 20점은 세 영역에 걸쳐 있다(표 10-11). 기본 경로 영역의 배점은 10점인데 잃은 점수는 20점이다.

**표 10-11.** `default-information originate` 한 줄이 빠졌을 때 틀리는 항목.

| 영역 | 항목 | 배점 | 틀리는 이유 |
|---|---|---|---|
| 기본 경로 | R1 기본 경로 O*E2 | 4 | R1에 기본 경로가 없다 |
| 기본 경로 | R3 기본 경로 O*E2 | 4 | R3에 기본 경로가 없다 |
| NAT | PC-11 → INET | 4 | 패킷이 R1에서 버려진다(C10-32) |
| NAT | PC-31 → INET | 3 | 패킷이 R3에서 버려진다 |
| NAT | R2 PAT 변환(풀 주소) | 3 | R2에 내부 패킷이 오지 않아 항목이 생기지 않는다 |
| ACL | PC-12 → INET 허용 | 2 | ACL과 관계없이 경로가 없다 |

NAT 풀, 정적 NAT, INET → WEB 항목은 맞았다. 이 항목들은 R2 안에서 끝나거나 바깥에서 들어오는 트래픽이라 R1·R3의 기본 경로가 필요 없다. 점수표에서 여러 영역이 한꺼번에 틀리면 각 영역을 따로 고치기 전에 공통 원인(경로)을 먼저 찾는다. 표 10-9의 순서를 지키고 C10-35에서 `O*E2`를 확인했다면 NAT 단계에 들어서기 전에 이 누락이 드러난다.

#### 결과가 다를 때

- C10-26에 R3 이웃이 없다: R3 `network 10.255.0.8 0.0.0.3 area 0`이 있는지, R1·R3의 `Gi0/2`가 같은 `/30`인지 본다.
- R3의 `show ip ospf interface GigabitEthernet0/2`가 `BROADCAST`이다: R3에 점대점 줄을 넣지 않았다. 지문은 양쪽을 요구한다. 실제 장비에서는 양쪽 유형이 다르면 이웃이 FULL이어도 경로가 빠질 수 있다(3장 3.6).
- C10-37의 ping은 되고 `telnet 203.0.113.5 80`이 실패한다: R3의 `LAN30-IN`과 관계없다. R2 `show ip nat translations`에 `--- 203.0.113.5` 줄이 있는지, WEB 서버의 HTTP 서비스가 켜져 있는지 본다.
- C10-40에서 PC-11도 거부된다: `VTY-ADMIN`의 주소가 `10.20.10.11`인지, `access-class`가 `in`인지 본다.
- C10-41에서 PC-12의 인터넷도 막힌다: ACL 10을 R1 쪽에 걸었다. `show running-config | include access-group`으로 위치를 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/C10-24-R1.txt`, `C10-24-R2.txt`, `C10-24-R3.txt`를 장비마다 특권 EXEC 모드에서 붙여 넣는다.

## 10.6 누리마켓 n2 완성과 다음 팩

nb-10c는 1~8장에서 키운 누리마켓 망을 요구사항 문서만 보고 다시 짓는 평가이다. 시작 상태에서 케이블은 모두 연결되어 있고 `HQ-D1`·`HQ-D2`에는 2계층 설정(VLAN, `HQ-A1` 쪽 트렁크, VLAN별 STP 루트)만, `HQ-R1`·`BS-R1`에는 호스트 이름만 있다(화면 10-5). 접근 스위치 `HQ-A1`·`BS-A1`은 설정이 끝났고 `ISP1`·`INET`은 통신사 장비이다.

![화면 10-5](images/ch10/screen-10-05.png)

**화면 10-5.** nb-10c의 시작 상태. 링크 끝의 빨간 점은 내려가 있는 포트이다. 라우터와 분배 스위치 사이, `ISP1`과 두 사이트 사이가 모두 빨간 점이다.
<!-- 촬영: nb-10c 시작 상태의 토폴로지 화면 전체. shots/ch10.json 10-05 -->

과제 창의 요구사항 문서는 A(장비와 연결)부터 H(마무리)까지 여덟 묶음이다. 10.1의 방법으로 장비 기준의 설계 표를 먼저 만든다. 본사 쪽은 도식 10-5, 인터넷과 부산 쪽은 도식 10-6에 주소를 적었다.

![도식 10-5](images/ch10/diagram-10-05.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-05.mmd -->

**도식 10-5.** 누리마켓 n2 본사. `HQ-R1`과 두 분배 스위치는 `/30` 링크로 잇고 분배 스위치는 `HQ-A1`과 트렁크로 잇는다. 부서 VLAN의 게이트웨이는 HSRP 가상 주소 `.1`이다.

![도식 10-6](images/ch10/diagram-10-06.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-06.mmd -->

**도식 10-6.** 누리마켓 n2의 인터넷과 부산. `ISP1`은 회사 공인 블록 `192.0.2.0/28`을 `HQ-R1`로 보낸다. 본사와 부산은 공인 주소 사이의 `Tunnel0` 위에서 OSPF로 잇는다.

**표 10-12.** nb-10c 요구사항을 장비별로 옮긴 설계 요약.

| 장비 | 주소·인터페이스 | 라우팅 | 서비스·보안 |
|---|---|---|---|
| HQ-R1 | Gi0/0 `10.255.0.1/30`, Gi0/1 `10.255.0.5/30`, Gi0/2 `203.0.113.2/30`, Lo0 `10.0.20.1`, Tu0 `10.255.1.1/30` | OSPF 1, RID `10.0.20.1`, 이웃은 Gi0/0·Gi0/1·Tu0, 정적 기본 경로 → `203.0.113.1`을 전파 | DHCP 풀 VLAN 10~40, PAT(Gi0/2), TCP 80 포워딩 `192.0.2.10` → `10.20.30.5`, SSH·MGMT-ONLY |
| HQ-D1 | Gi0/1 `10.255.0.2/30`(routed), Lo0 `10.0.20.2`, SVI `.2` | OSPF 1, 이웃은 Gi0/1만 | HSRP v2 Active 10·30·99(110, 추적), 릴레이 → `10.0.20.1`, GUEST-IN(SVI 40 in), SSH |
| HQ-D2 | Gi0/1 `10.255.0.6/30`(routed), Lo0 `10.0.20.3`, SVI `.3` | OSPF 1, 이웃은 Gi0/1만 | HSRP v2 Active 20·40(110, 추적), 릴레이, GUEST-IN, SSH |
| BS-R1 | Se0/1/0 `203.0.113.6/30`(PPP CHAP), Gi0/0 `10.30.10.1/24`, Lo0 `10.0.30.1`, Tu0 `10.255.1.2/30` | OSPF 1, 이웃은 Tu0만, 정적 기본 경로 → `203.0.113.5` | PAT(Se0/1/0) |

공인 대역(`203.0.113.0/30`, `203.0.113.4/30`)은 어느 장비의 OSPF에도 넣지 않는다. 넣으면 터널 목적지를 터널로 배우는 재귀 경로가 생긴다(8장 8.6).

nb-10c의 배점은 여섯 영역이다. 구축 순서는 도식 10-3을 따르되, 이중화(HSRP)는 SVI 주소를 넣는 단계에서 함께 넣는다. SVI 주소와 가상 주소가 같은 인터페이스 설정이기 때문이다(표 10-13).

**표 10-13.** nb-10c의 영역별 배점과 구축 단계.

| 영역 | 항목 수 | 배점 | 들어가는 단계(실습 10-3) |
|---|---|---|---|
| 라우팅(OSPF·기본 경로) | 11 | 22 | 2(정적 기본 경로), 4(OSPF), 7(터널 위 OSPF) |
| 서비스(DHCP·NAT) | 12 | 22 | 5(DHCP·릴레이), 6(PAT·포트 포워딩) |
| 게이트웨이 이중화(HSRP) | 8 | 15 | 3(SVI와 HSRP), 10(넘김 시험) |
| 보안(손님 격리·관리 접속) | 9 | 14 | 8(GUEST-IN), 9(SSH·MGMT-ONLY) |
| 부산 지사(PPP·GRE) | 13 | 19 | 7(PPP CHAP, PAT, 터널) |
| 설정 저장 | 4 | 8 | 11(네 장비 저장) |

### 실습 10-3. 누리마켓 n2 종합 (약 120분)

- 목표: 표 10-12의 설계대로 `HQ-R1`, `HQ-D1`, `HQ-D2`, `BS-R1`을 빈 설정에서 짓고 단계마다 과제 창의 점검표를 실행한 뒤 네 장비를 저장한다.
- 랩: `NB 10-3 — 누리마켓 n2 종합`. `ISP1`·`INET`·`HQ-A1`·`BS-A1`은 수정하지 않는다. 지문의 `NuriOps2026`(관리 사용자)과 `nuriBusan30`(CHAP)은 이 랩의 시험용 값이다.
- 예제: `examples/ch10/`(장비별 끝 상태 `C10-46-HQ-R1.txt`, `C10-47-HQ-D1.txt`, `C10-47-HQ-D2.txt`, `C10-58-BS-R1.txt`)

1. 시작 상태에서 2계층이 되어 있는지 본다.

**C10-44.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1> enable
HQ-D1# show interfaces trunk
```
- 목적: `HQ-A1` 쪽 트렁크와 VLAN 목록을 확인한다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/2       auto         n-802.1q       trunking      1

Port        Vlans allowed on trunk
Gi0/2       1-4094

Port        Vlans allowed and active in management domain
Gi0/2       1,10,20,30,40,99
```

`Mode`가 `auto`, `Encapsulation`이 `n-802.1q`이다. 트렁크를 직접 지정한 C10-08의 `on`과 다르다. `auto`는 이 포트가 DTP(Dynamic Trunking Protocol) 협상으로 트렁크가 되었다는 뜻이고 `n-`은 캡슐화도 협상으로 정해졌다는 표시이다(NA 4.2). 상대인 `HQ-A1`이 트렁크로 설정되어 있어 협상이 성립했다. VLAN 여섯 개가 모두 활성이므로 2계층은 이대로 쓴다.

**C10-45.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
```
- 목적: DHCP 서버가 없을 때 부서 PC의 주소를 본다.

```
   IPv4 Address....................: 169.254.232.153
   Subnet Mask.....................: 255.255.0.0
   Default Gateway.................: 0.0.0.0
```

PC-10은 DHCP로 설정되어 있지만 응답이 없어 자동 사설 주소(`169.254.0.0/16`)를 잡았다(4장 4.3). 5단계에서 풀을 만든 뒤 `ipconfig /renew`로 다시 받는다.

2. `HQ-R1`에 링크 주소, 루프백, ISP 쪽 정적 기본 경로를 넣는다.

**C10-46.** HQ-R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# interface GigabitEthernet0/0
HQ-R1(config-if)# ip address 10.255.0.1 255.255.255.252
HQ-R1(config-if)# no shutdown
HQ-R1(config-if)# interface GigabitEthernet0/1
HQ-R1(config-if)# ip address 10.255.0.5 255.255.255.252
HQ-R1(config-if)# no shutdown
HQ-R1(config-if)# interface GigabitEthernet0/2
HQ-R1(config-if)# ip address 203.0.113.2 255.255.255.252
HQ-R1(config-if)# no shutdown
HQ-R1(config-if)# interface Loopback0
HQ-R1(config-if)# ip address 10.0.20.1 255.255.255.255
HQ-R1(config-if)# exit
HQ-R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1
HQ-R1(config)# end
HQ-R1# ping 203.0.113.1
```
- 목적: ISP 쪽 링크를 확인한다.

```
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

3. 두 분배 스위치를 L3로 바꾸고 상향 링크, 루프백, SVI 다섯 개와 HSRP를 넣는다(7장 7.6). `HQ-D1`은 VLAN 10·30·99에서 우선순위 110과 추적을, VLAN 20·40에서는 기본값을 쓴다. 아래는 VLAN 10과 20이다. VLAN 30·99는 VLAN 10과, VLAN 40은 VLAN 20과 같은 모양으로 번호만 바꿔 넣는다.

**C10-47.** HQ-D1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# ip routing
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# no switchport
HQ-D1(config-if)# ip address 10.255.0.2 255.255.255.252
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# interface Loopback0
HQ-D1(config-if)# ip address 10.0.20.2 255.255.255.255
HQ-D1(config-if)# interface Vlan10
HQ-D1(config-if)# ip address 10.20.10.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 10 ip 10.20.10.1
HQ-D1(config-if)# standby 10 priority 110
HQ-D1(config-if)# standby 10 preempt
HQ-D1(config-if)# standby 10 track GigabitEthernet0/1 20
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# interface Vlan20
HQ-D1(config-if)# ip address 10.20.20.2 255.255.255.0
HQ-D1(config-if)# standby version 2
HQ-D1(config-if)# standby 20 ip 10.20.20.1
HQ-D1(config-if)# standby 20 preempt
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
```
```ios
HQ-D1# ping 10.255.0.1
HQ-D1# show standby brief
```
- 목적: `HQ-D2`까지 넣은 뒤 `HQ-D1`의 상향 링크와 VLAN별 HSRP 상태를 본다. `HQ-D2`는 주소를 `.3`으로, Gi0/1을 `10.255.0.6/30`으로, Lo0을 `10.0.20.3`으로 넣고 우선순위 110과 추적은 VLAN 20·40에 둔다.

```
.!!!!
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
HQ-D1#show standby brief
                     P indicates configured to preempt.
                     |
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   110 P Active   local           10.20.10.3      10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   110 P Active   local           10.20.30.3      10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   110 P Active   local           10.20.99.3      10.20.99.1
```

다섯 줄을 요구사항 E와 맞춘다. VLAN 10·30·99는 `Active`·`local`, 20·40은 `Standby`이고 Active가 `HQ-D2`의 실주소 `.3`이다. 모든 줄에 `P`(preempt)가 있다(화면 10-6). 그룹 번호 10~99는 HSRP 버전 1의 범위(0~255) 안에 있지만 요구사항이 버전 2를 정했으므로 `standby version 2`를 넣는다.

![화면 10-6](images/ch10/screen-10-06.png)

**화면 10-6.** 실습 10-3을 마친 `HQ-D1`의 `show standby brief`. VLAN 10·30·99가 Active, 20·40이 Standby이다.
<!-- 촬영: nb-10c 정답 적용 뒤 HQ-D1 콘솔. shots/ch10.json 10-06 -->

**C10-48.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show standby brief
```
- 목적: 반대쪽에서 같은 배치를 확인한다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   100 P Standby  10.20.10.2      local           10.20.10.1
Vl20        20   110 P Active   local           10.20.20.2      10.20.20.1
Vl30        30   100 P Standby  10.20.30.2      local           10.20.30.1
Vl40        40   110 P Active   local           10.20.40.2      10.20.40.1
Vl99        99   100 P Standby  10.20.99.2      local           10.20.99.1
```

`HQ-D2`의 표는 `HQ-D1`의 표와 Active·Standby가 뒤바뀐 모양이어야 한다. 한 VLAN에서 두 장비가 모두 Active이면 그 VLAN의 SVI끼리 hello가 오가지 않는다. 그 VLAN이 트렁크에 있는지(C10-44) 본다.

**C10-49.** PC-99 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.99.1
```
- 목적: 관리 VLAN의 가상 게이트웨이가 응답하는지 본다.

```
Reply from 10.20.99.1: bytes=32 time<1ms TTL=255
```

4. 세 본사 장비에 OSPF를 넣는다. 요구사항 C의 「이웃은 장비 간 링크와 터널에서만, 부서 VLAN과 루프백은 광고만」은 `passive-interface default`와 `no passive-interface`로 옮긴다(3장 3.7).

**C10-50.** HQ-R1 콘솔, 이어서 HQ-D1 콘솔, 다시 HQ-R1 콘솔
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
HQ-R1(config-router)# default-information originate
HQ-R1(config-router)# end
```
```ios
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
```ios
HQ-R1# show ip ospf neighbor
```
- 목적: `HQ-D2`(라우터 ID `10.0.20.3`, 링크 `10.255.0.4/30`, 루프백 `10.0.20.3`)까지 넣은 뒤 `HQ-R1`의 이웃을 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
```

이웃이 둘이다. 부산은 7단계에서 터널로 붙는다. `network 10.20.0.0 0.0.255.255`는 SVI 다섯 개를 한 줄로 넣지만 `passive-interface default` 때문에 SVI에서는 이웃을 맺지 않는다. 이 줄이 없으면 `HQ-D1`과 `HQ-D2`가 같은 VLAN의 SVI 다섯 개마다 서로 이웃을 맺는다.

**C10-51.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip route 10.20.10.0
```
- 목적: 부서 VLAN 경로의 다음 홉이 두 개인지 본다.

```
Routing entry for 10.20.10.0/24
  Known via "ospf 1", distance 110, metric 2
  Routing Descriptor Blocks:
  * 10.255.0.2, via GigabitEthernet0/0
  * 10.255.0.6, via GigabitEthernet0/1
```

두 분배 스위치가 같은 대역을 같은 비용으로 광고하므로 `HQ-R1`은 두 경로를 함께 쓴다(같은 비용 다중 경로). 한쪽 상향 링크가 끊겨도 다른 쪽으로 돌아오는 길이 이미 표에 있다.

**C10-52.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ip ospf neighbor
HQ-D1# show ip route ospf
```
- 목적: 분배 스위치가 루프백과 기본 경로를 배웠는지 본다.

```
10.0.20.1       1     FULL/BDR        00:00:31    10.255.0.1      GigabitEthernet0/1
HQ-D1#show ip route ospf
...
O       10.0.20.1/32 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.0.20.3/32 [110/3] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O       10.255.0.4/30 [110/2] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
O*E2    0.0.0.0/0 [110/1] via 10.255.0.1, 00:00:12, GigabitEthernet0/1
```

`10.0.20.1/32`(DHCP 서버 주소)와 `O*E2`가 있다. 다음 단계의 릴레이와 인터넷 시험에 필요한 두 경로이다. 부서 VLAN 대역은 `HQ-D1`에 연결 경로로 있으므로 OSPF 경로로는 나오지 않는다. 라우팅 단계(본사)가 끝났다.

5. `HQ-R1`에 풀 네 개를 만들고 두 분배 스위치의 SVI 10~40에 릴레이를 넣는다(4장 4.5, 4.6). 풀 VLAN30·VLAN40은 VLAN10과 같은 모양이다.

**C10-53.** HQ-R1 콘솔, 이어서 HQ-D1 콘솔, PC-20 「명령 프롬프트」 탭
```ios
HQ-R1# configure terminal
HQ-R1(config)# ip dhcp excluded-address 10.20.10.1 10.20.10.10
HQ-R1(config)# ip dhcp excluded-address 10.20.20.1 10.20.20.10
HQ-R1(config)# ip dhcp excluded-address 10.20.30.1 10.20.30.10
HQ-R1(config)# ip dhcp excluded-address 10.20.40.1 10.20.40.10
HQ-R1(config)# ip dhcp pool VLAN10
HQ-R1(dhcp-config)# network 10.20.10.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.10.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# ip dhcp pool VLAN20
HQ-R1(dhcp-config)# network 10.20.20.0 255.255.255.0
HQ-R1(dhcp-config)# default-router 10.20.20.1
HQ-R1(dhcp-config)# dns-server 203.0.113.200
HQ-R1(dhcp-config)# end
```
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface Vlan10
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface Vlan20
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface Vlan30
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# interface Vlan40
HQ-D1(config-if)# ip helper-address 10.0.20.1
HQ-D1(config-if)# end
```
```cmd
C:\> ipconfig /renew
C:\> ipconfig /all
```
- 목적: `HQ-D2`에도 같은 네 줄을 넣은 뒤 PC-20의 임대와 옵션을 본다. PC-10·PC-30·PC-40도 `ipconfig /renew`로 다시 받는다.

```
   Physical Address................: 00-86-B0-D5-FE-01
   IPv4 Address....................: 10.20.20.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.20.1
   DHCP Servers....................: 10.0.20.1
   DNS Servers.....................: ::
                                     203.0.113.200
```

게이트웨이는 HSRP 가상 주소 `.1`, DHCP 서버는 `HQ-R1` 루프백 `10.0.20.1`이다. 실습 10-1(C10-14)에서는 서버가 같은 대역의 게이트웨이였지만 여기서는 릴레이를 거쳐 다른 대역의 서버가 응답했다. 두 분배 스위치가 모두 릴레이하므로 한쪽 SVI가 멈춰도 다른 쪽이 요청을 전달한다. 채점의 「HQ-D1 SVI 20이 멈춰도 HQ-D2 릴레이로 주소를 받음」이 이 구성을 본다.

**C10-54.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip dhcp binding
```
- 목적: 네 VLAN에서 모두 `.11`이 나갔는지 본다.

```
10.20.10.11      0086.3202.FB01          --                      Automatic
10.20.20.11      0086.B0D5.FE01          --                      Automatic
10.20.30.11      00C6.0556.A101          --                      Automatic
10.20.40.11      00B2.C2FA.A401          --                      Automatic
```

PC-20의 MAC `00-86-B0-D5-FE-01`이 두 번째 줄에 있다. 주소 배정 단계가 끝났다.

6. `HQ-R1`에 PAT와 포트 포워딩을 넣는다(5장 5.5, 5.7). 내부는 두 분배 쪽 링크, 외부는 Gi0/2이다.

**C10-55.** HQ-R1 콘솔, 이어서 PC-10 「명령 프롬프트」 탭
```ios
HQ-R1# configure terminal
HQ-R1(config)# interface GigabitEthernet0/0
HQ-R1(config-if)# ip nat inside
HQ-R1(config-if)# interface GigabitEthernet0/1
HQ-R1(config-if)# ip nat inside
HQ-R1(config-if)# interface GigabitEthernet0/2
HQ-R1(config-if)# ip nat outside
HQ-R1(config-if)# exit
HQ-R1(config)# access-list 1 permit 10.20.0.0 0.0.255.255
HQ-R1(config)# ip nat inside source list 1 interface GigabitEthernet0/2 overload
HQ-R1(config)# ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80
HQ-R1(config)# end
```
```cmd
C:\> ping 203.0.113.200
C:\> tracert 203.0.113.200
```
- 목적: 부서 PC가 인터넷에 닿는지와 지나는 장비를 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
...
  1   0 ms      0 ms      0 ms      10.20.10.2
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   0 ms      0 ms      0 ms      203.0.113.1
  4   0 ms      0 ms      0 ms      203.0.113.200
```

첫 홉은 가상 주소 `10.20.10.1` 대신 `HQ-D1`의 실주소 `10.20.10.2`로 나온다. `tracert`의 시간 초과 메시지는 패킷을 처리한 장비가 자기 실주소로 보내기 때문이다. 첫 홉 주소로 지금 VLAN 10의 Active가 어느 장비인지 알 수 있다. 이 성질은 10단계의 넘김 시험에 쓴다.

**C10-56.** INET 「명령 프롬프트」 탭
```cmd
C:\> telnet 192.0.2.10 80
C:\> ping 192.0.2.10
```
- 목적: 공개한 TCP 80만 들어오는지 허용·차단 쌍으로 본다.

```
Trying 192.0.2.10 ...Open
...
Reply from 203.0.113.2: TTL expired in transit.
Reply from 203.0.113.2: TTL expired in transit.
Reply from 203.0.113.2: TTL expired in transit.
Reply from 203.0.113.2: TTL expired in transit.
```

`192.0.2.10`은 어느 인터페이스에도 없는 주소이다. `ISP1`이 회사 공인 블록을 `HQ-R1`로 보내고 `HQ-R1`의 정적 변환이 TCP 80만 `WEB-HQ`로 넘긴다. ICMP에는 변환 규칙이 없으므로 `HQ-R1`은 `192.0.2.10`을 일반 목적지로 보고 기본 경로를 따라 `ISP1`로 되돌려 보낸다. `ISP1`은 다시 `HQ-R1`로 보낸다. 패킷은 두 라우터 사이를 오가다 TTL이 다 되어 버려지고, 버린 `HQ-R1`이 Gi0/2 주소로 `TTL expired in transit`을 돌려준다(5장 5.7). 공개 주소의 ICMP는 `WEB-HQ`에 닿지 않는다.

**C10-57.** HQ-R1 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip nat translations
```
- 목적: PAT 항목과 포워딩 항목을 구별한다.

```
Pro  Inside global         Inside local          Outside local         Outside global
icmp 203.0.113.2:15        10.20.10.11:15        203.0.113.200:15      203.0.113.200:15
...
tcp  192.0.2.10:80         10.20.30.5:80         ---                   ---
tcp  192.0.2.10:80         10.20.30.5:80         203.0.113.200:1042    203.0.113.200:1042
```

`---`가 있는 줄이 정적 포트 포워딩 규칙이고 그 아래 줄이 C10-56의 연결 하나이다. PAT 항목의 `Inside global`은 `HQ-R1` Gi0/2 주소 `203.0.113.2`이다. 서비스 단계가 끝났다.

7. 부산을 붙인다. `BS-R1`의 직렬 회선을 PPP·CHAP으로 올리고(8장 8.3), 부산 LAN의 PAT를 넣은 뒤(8장 8.7) 터널 위 OSPF로 본사와 잇는다(8장 8.6). `ISP1`의 호스트 이름이 CHAP 사용자 이름이다.

**C10-58.** BS-R1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
BS-R1> enable
BS-R1# configure terminal
BS-R1(config)# username ISP1 password nuriBusan30
BS-R1(config)# interface Serial0/1/0
BS-R1(config-if)# ip address 203.0.113.6 255.255.255.252
BS-R1(config-if)# encapsulation ppp
BS-R1(config-if)# ppp authentication chap
BS-R1(config-if)# no shutdown
BS-R1(config-if)# interface GigabitEthernet0/0
BS-R1(config-if)# ip address 10.30.10.1 255.255.255.0
BS-R1(config-if)# no shutdown
BS-R1(config-if)# interface Loopback0
BS-R1(config-if)# ip address 10.0.30.1 255.255.255.255
BS-R1(config-if)# exit
BS-R1(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.5
BS-R1(config)# end
BS-R1# show interfaces serial 0/1/0
```
- 목적: CHAP 인증이 성립해 회선이 올라왔는지 본다.

```
Serial0/1/0 is up, line protocol is up
...
  Encapsulation PPP, LCP Open
  Open: IPCP, CDPCP, loopback not set
```

`LCP Open`과 `Open: IPCP`가 있다. 암호는 CHAP 응답 계산에 원문이 필요하므로 `password` 형식으로 넣는다(8장 8.3).

**C10-59.** BS-R1 콘솔, 이어서 PC-BS1 「명령 프롬프트」 탭
```ios
BS-R1# configure terminal
BS-R1(config)# interface GigabitEthernet0/0
BS-R1(config-if)# ip nat inside
BS-R1(config-if)# interface Serial0/1/0
BS-R1(config-if)# ip nat outside
BS-R1(config-if)# exit
BS-R1(config)# access-list 1 permit 10.30.10.0 0.0.0.255
BS-R1(config)# ip nat inside source list 1 interface Serial0/1/0 overload
BS-R1(config)# end
```
```cmd
C:\> ping 203.0.113.200
```
- 목적: 부산 PC가 본사를 거치지 않고 인터넷에 닿는지 본다.

```
Reply from 203.0.113.200: bytes=32 time<1ms TTL=126
```

`TTL=126`은 라우터 두 대(`BS-R1`, `ISP1`)를 거쳤다는 뜻이다.

**C10-60.** BS-R1 콘솔, 이어서 HQ-R1 콘솔
```ios
BS-R1# configure terminal
BS-R1(config)# interface Tunnel0
BS-R1(config-if)# ip address 10.255.1.2 255.255.255.252
BS-R1(config-if)# tunnel source Serial0/1/0
BS-R1(config-if)# tunnel destination 203.0.113.2
BS-R1(config-if)# exit
BS-R1(config)# router ospf 1
BS-R1(config-router)# router-id 10.0.30.1
BS-R1(config-router)# passive-interface GigabitEthernet0/0
BS-R1(config-router)# network 10.255.1.0 0.0.0.3 area 0
BS-R1(config-router)# network 10.30.10.0 0.0.0.255 area 0
BS-R1(config-router)# network 10.0.30.1 0.0.0.0 area 0
BS-R1(config-router)# end
```
```ios
HQ-R1# configure terminal
HQ-R1(config)# interface Tunnel0
HQ-R1(config-if)# ip address 10.255.1.1 255.255.255.252
HQ-R1(config-if)# tunnel source GigabitEthernet0/2
HQ-R1(config-if)# tunnel destination 203.0.113.6
HQ-R1(config-if)# exit
HQ-R1(config)# router ospf 1
HQ-R1(config-router)# network 10.255.1.0 0.0.0.3 area 0
HQ-R1(config-router)# no passive-interface Tunnel0
HQ-R1(config-router)# end
HQ-R1# show ip ospf neighbor
```
- 목적: 터널 위로 부산 이웃이 생겼는지 본다.

```
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.20.2       1     FULL/DR         00:00:32    10.255.0.2      GigabitEthernet0/0
10.0.20.3       1     FULL/DR         00:00:33    10.255.0.6      GigabitEthernet0/1
10.0.30.1       0     FULL/  -        00:00:31    10.255.1.2      Tunnel0
```

`HQ-R1`은 4단계에서 `passive-interface default`를 넣었으므로 새로 만든 Tunnel0도 passive로 시작한다. `no passive-interface Tunnel0`을 빠뜨리면 이 세 번째 줄이 생기지 않는다.

**C10-61.** BS-R1 콘솔, 특권 EXEC 모드
```ios
BS-R1# show ip route ospf
```
- 목적: 본사 대역이 Tunnel0을 지나는지 본다.

```
O       10.0.20.1/32 [110/1001] via 10.255.1.1, 00:00:12, Tunnel0
...
O       10.20.10.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.20.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.30.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.40.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
O       10.20.99.0/24 [110/1002] via 10.255.1.1, 00:00:12, Tunnel0
```

모든 본사 경로가 `via 10.255.1.1, Tunnel0`이다. 터널 인터페이스의 비용은 1000이고 본사 VLAN까지는 `HQ-R1`–분배 링크 1과 SVI 1을 더해 1002이다. 기본 경로는 이 표에 없다. `BS-R1`은 자기 정적 기본 경로를 쓰고 `HQ-R1`이 광고한 `O*E2`보다 정적 경로의 관리 거리(1)가 작기 때문이다.

**C10-62.** PC-BS1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.11
C:\> tracert 10.20.30.5
```
- 목적: 부산 → 본사 통신과 그 경로를 본다.

```
Reply from 10.20.10.11: bytes=32 time<1ms TTL=125
...
  1   0 ms      0 ms      0 ms      10.30.10.1
  2   0 ms      0 ms      0 ms      10.255.1.1
  3   0 ms      0 ms      0 ms      10.255.0.2
  4   0 ms      0 ms      0 ms      10.20.30.5
```

네 홉 가운데 `ISP1`의 주소가 없다(화면 10-7). 안쪽 패킷의 TTL은 터널 양 끝에서만 줄어든다(8장 8.6). 부산 지사 단계가 끝났다.

![화면 10-7](images/ch10/screen-10-07.png)

**화면 10-7.** PC-BS1의 `tracert 10.20.30.5`. 두 번째 홉이 `HQ-R1`의 터널 주소이고 통신사 주소는 나오지 않는다.
<!-- 촬영: nb-10c 정답 적용 뒤 PC-BS1 명령 프롬프트. shots/ch10.json 10-07 -->

8. 손님 VLAN 40을 격리한다(6장 6.7). 두 분배 스위치에 같은 ACL을 만들어 SVI 40의 들어오는 방향에 건다. 평소 VLAN 40의 Active는 `HQ-D2`지만 넘김 뒤에는 `HQ-D1`이 받으므로 양쪽에 모두 건다.

**C10-63.** HQ-D1 콘솔, 이어서 PC-40 「명령 프롬프트」 탭
```ios
HQ-D1# configure terminal
HQ-D1(config)# ip access-list extended GUEST-IN
HQ-D1(config-ext-nacl)# permit udp any any eq bootps
HQ-D1(config-ext-nacl)# permit udp any any eq domain
HQ-D1(config-ext-nacl)# deny ip any 10.0.0.0 0.255.255.255
HQ-D1(config-ext-nacl)# permit ip any any
HQ-D1(config-ext-nacl)# exit
HQ-D1(config)# interface Vlan40
HQ-D1(config-if)# ip access-group GUEST-IN in
HQ-D1(config-if)# end
```
```cmd
C:\> ping 10.20.10.11
C:\> ping 203.0.113.200
C:\> ping 10.20.40.1
```
- 목적: `HQ-D2`에도 같은 설정을 넣은 뒤 손님 PC의 차단(사내)과 허용(인터넷)을 본다. 마지막 줄은 10.2에서 말한 「ACL을 건 뒤 게이트웨이 ping」이다.

```
Reply from 10.20.40.3: Destination host unreachable.
...
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
...
C:\>ping 10.20.40.1
...
Reply from 10.20.40.3: Destination host unreachable.
```

사내 PC는 막히고 인터넷은 통한다. 응답한 `10.20.40.3`은 VLAN 40의 Active인 `HQ-D2`이다. 세 번째 ping은 자기 게이트웨이인데도 막혔다. 게이트웨이 주소 `10.20.40.1`도 `10.0.0.0/8` 안에 있기 때문이다. ACL을 건 뒤 「게이트웨이 ping이 되면 기본 설정은 맞다」는 습관적인 확인이 이 VLAN에서는 통하지 않는다. 손님 VLAN의 점검표에는 게이트웨이 ping 대신 인터넷 ping을 허용 줄로 쓴다.

**C10-64.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show ip access-lists
```
- 목적: 차단이 ACL 때문인지 일치 수로 확인한다.

```
Extended IP access list GUEST-IN
    10 permit udp any any eq bootps
    20 permit udp any any eq domain
    30 deny ip any 10.0.0.0 0.255.255.255 (8 matches)
    40 permit ip any any (4 matches)
```

30번 줄의 8은 PC-10과 게이트웨이로 간 ping 각 네 개, 40번 줄의 4는 인터넷 ping이다. 일치 수가 `HQ-D2`에 쌓인 것은 VLAN 40의 패킷이 Active인 `HQ-D2`로 들어오기 때문이다. `HQ-D1`의 GUEST-IN은 VLAN 40이 `HQ-D1`로 넘어올 때 쓰인다.

9. 세 본사 장비에 SSH와 VTY 제한을 넣는다(NA 1.6, 6장 6.6). `HQ-D1`·`HQ-D2`에도 같은 줄을 넣는다.

**C10-65.** HQ-R1 콘솔, 이어서 PC-99 「명령 프롬프트」 탭
```ios
HQ-R1# configure terminal
HQ-R1(config)# ip domain-name hq.nurimarket.example
HQ-R1(config)# username netadmin secret NuriOps2026
HQ-R1(config)# crypto key generate rsa modulus 1024
```
```
The name for the keys will be: HQ-R1.hq.nurimarket.example

% Generating 1024 bit RSA keys, keys will be non-exportable...[OK]
```
```ios
HQ-R1(config)# ip ssh version 2
HQ-R1(config)# ip access-list standard MGMT-ONLY
HQ-R1(config-std-nacl)# permit 10.20.99.0 0.0.0.255
HQ-R1(config-std-nacl)# exit
HQ-R1(config)# line vty 0 4
HQ-R1(config-line)# login local
HQ-R1(config-line)# transport input ssh
HQ-R1(config-line)# access-class MGMT-ONLY in
HQ-R1(config-line)# end
```
```cmd
C:\> ssh -l netadmin 10.0.20.1
Password: NuriOps2026
HQ-R1> exit
C:\> telnet 10.0.20.1
```
- 목적: 관리 PC에서 SSH는 되고 텔넷은 들어오지 못하는지 본다.

```
Password: 
HQ-R1>exit

[Connection to 10.0.20.1 closed by foreign host]
C:\>telnet 10.0.20.1
Trying 10.0.20.1 ...Open
Password required, but none set

[Connection to 10.0.20.1 closed by foreign host]
```

SSH는 들어갔다. 텔넷은 실습 10-1(C10-22)과 다르게 `Open`까지 간 뒤 `Password required, but none set`으로 끊겼다. 요구사항은 `vty 0 4`만 정했으므로 텔넷 접속은 설정이 없는 `vty 5`로 들어갔다. vty 5~15에는 `login`만 있고 암호가 없어 IOS가 로그인 없이 접속을 끊는다. 채점의 「PC-99 → HQ-R1 텔넷 거부(SSH만)」는 로그인하지 못했으므로 통과한다. 다만 `MGMT-ONLY`는 vty 0 4에만 걸려 있으므로 vty 5~15로 들어오는 텔넷 연결은 출발지를 가리지 않는다. 이 차이는 NH 팩의 보안 감사에서 다시 다룬다.

**C10-66.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ssh -l netadmin 10.0.20.1
```
- 목적: 관리 VLAN 밖에서 오는 SSH가 거부되는지 본다.

```
% Connection refused by remote host
```

10. 이중화를 시험한다. `HQ-D1`의 상향 링크를 끊으면 추적이 우선순위를 20 낮춰 VLAN 10·30·99를 `HQ-D2`에 넘겨야 한다(7장 7.5).

**C10-67.** HQ-D1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# shutdown
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: 상향 링크 장애 때 우선순위와 상태를 본다.

```
Interface   Grp  Pri P State    Active          Standby         Virtual IP
Vl10        10   90  P Standby  10.20.10.3      local           10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   90  P Standby  10.20.30.3      local           10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   90  P Standby  10.20.99.3      local           10.20.99.1
```

VLAN 10·30·99의 우선순위가 110에서 90으로 내려가 기본값 100인 `HQ-D2`보다 낮아졌고 preempt가 있는 `HQ-D2`가 Active를 가져갔다. 다섯 VLAN 모두 `HQ-D2`가 Active이다.

**C10-68.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> tracert 203.0.113.200
```
- 목적: 넘김 뒤 PC-10의 경로가 바뀌었는지 첫 홉으로 본다.

```
  1   0 ms      0 ms      0 ms      10.20.10.3
  2   0 ms      0 ms      0 ms      10.255.0.5
  3   0 ms      0 ms      0 ms      203.0.113.1
  4   0 ms      0 ms      0 ms      203.0.113.200
```

C10-55와 비교하면 첫 홉이 `10.20.10.2`에서 `10.20.10.3`(`HQ-D2`)으로, 둘째 홉이 `10.255.0.1`에서 `10.255.0.5`(`HQ-R1`의 `HQ-D2` 쪽 주소)로 바뀌었다. PC-10의 게이트웨이 설정은 바뀌지 않은 `10.20.10.1`이다.

**C10-69.** HQ-D1 콘솔, 특권 EXEC 모드에서 전역 설정 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface GigabitEthernet0/1
HQ-D1(config-if)# no shutdown
HQ-D1(config-if)# end
HQ-D1# show standby brief
```
- 목적: 링크가 돌아오면 `HQ-D1`이 Active를 되찾는지 본다.

```
Vl10        10   110 P Active   local           10.20.10.3      10.20.10.1
Vl20        20   100 P Standby  10.20.20.3      local           10.20.20.1
Vl30        30   110 P Active   local           10.20.30.3      10.20.30.1
Vl40        40   100 P Standby  10.20.40.3      local           10.20.40.1
Vl99        99   110 P Active   local           10.20.99.3      10.20.99.1
```

우선순위가 110으로 돌아오고 preempt로 Active를 되찾았다. C10-47과 같은 표이다. 이중화 단계가 끝났다.

11. 상단의 「채점」을 누른다. 설정 저장 전이므로 92/100점이다(화면 10-8).

![화면 10-8](images/ch10/screen-10-08.png)

**화면 10-8.** 저장하기 전의 nb-10c 채점 결과 92/100점. 마지막 네 항목(설정 저장)만 틀렸다.
<!-- 촬영: nb-10c에 예제 네 파일을 적용하고 저장하지 않은 채 「채점」. shots/ch10.json 10-08 -->

동작을 보는 53항목은 모두 맞았고 저장 검사 네 개(각 2점)가 틀렸다. 저장 검사는 running-config와 startup-config가 같은지 본다. 네 장비를 저장한다.

**C10-70.** HQ-R1 콘솔, 특권 EXEC 모드(HQ-D1, HQ-D2, BS-R1에서도 같이)
```ios
HQ-R1# copy running-config startup-config
```
- 목적: 지금 설정을 재시작 뒤에도 남긴다.

```
Destination filename [startup-config]? 
Building configuration...
[OK]
```

`Destination filename` 질문에는 Enter를 친다. 네 장비를 모두 저장한 뒤 다시 「채점」을 누르면 57개 항목 100/100점이다.

> **실제 장비에서는** 상향 링크를 끊은 뒤 HSRP가 넘어가기까지 hello 간격(기본 3초)과 hold 시간(기본 10초)만큼 걸리고 OSPF가 다른 경로로 수렴하는 데도 시간이 든다. NetSim은 넘김과 수렴이 명령 직후 끝나므로 C10-67 직후의 확인에서 결과가 나왔다. 실제 장비에서 넘김을 시험할 때는 끊고 몇 초 기다린 뒤 확인하고 PC에서 `ping -t`를 걸어 두어 잃은 응답 수를 함께 기록한다.

#### 결과가 다를 때

- C10-47에서 한 VLAN의 두 장비가 모두 Active이다: 그 VLAN이 C10-44의 활성 VLAN 목록에 있는지, 두 SVI의 그룹 번호가 같은지 본다.
- C10-50에 이웃이 하나뿐이다: 빠진 쪽 분배 스위치의 `ip routing`과 `no switchport`(C10-47)부터 본다. 라우팅이 꺼져 있으면 OSPF가 시작되지 않는다.
- C10-53에서 `DHCP request failed.`이다: `HQ-D1`·`HQ-D2`에 `10.0.20.1/32` 경로가 있는지 본다(C10-52, 10.2의 C10-04). 경로가 있으면 `HQ-R1`의 풀 `network`와 SVI 주소의 대역을 맞춘다.
- C10-58이 `LCP Listen`이다: `username` 뒤의 이름이 `ISP1`인지, 암호 형식이 `password`인지 본다(8장 8.7 「결과가 다를 때」).
- C10-60에 `Tunnel0` 이웃이 없다: `HQ-R1`의 `no passive-interface Tunnel0`, 두 터널의 출발지·목적지가 엇갈려 맞는지, `HQ-R1` → `10.255.1.2` ping을 차례로 본다.
- C10-63에서 PC-40의 인터넷도 막힌다: GUEST-IN의 `permit ip any any`가 빠졌거나 `deny` 줄의 와일드카드가 `0.0.0.0`이다. PC-40이 주소를 못 받으면 `permit udp any any eq bootps`가 빠졌다.
- C10-67 뒤에도 `HQ-D1`이 Active이다: 추적 줄이 Active 쪽 그룹에 있는지, 감소 값이 20인지 본다. 감소 뒤의 값(90)이 상대의 우선순위(100)보다 작아야 넘어간다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 네 파일을 장비마다 특권 EXEC 모드에서 붙여 넣고 부서 PC에서 `ipconfig /renew`를 친 뒤 네 장비를 저장한다(C10-70). 저장까지 마친 이 끝 상태가 누리마켓 n2이다.

### 누리마켓 n2와 다음 팩

실습 10-3의 끝 상태로 누리마켓 n2가 완성된다. 본사 경계 라우터와 ISP 연결, NAT와 포트 포워딩, 본사 OSPF와 부산 터널, 중앙 DHCP, 게이트웨이 이중화, 손님 격리와 관리 접속 제한이 한 망에 모였다. 9장의 음성 VLAN과 CME는 nb-10c의 요구사항에 들어 있지 않다. n2의 IP 전화 구성은 9장 실습의 결과를 따른다. 다음 팩들은 이 n2에서 출발한다(도식 10-7, 표 10-14).

![도식 10-7](images/ch10/diagram-10-07.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-07.mmd -->

**도식 10-7.** 누리마켓 n2에서 출발하는 다음 팩.

**표 10-14.** n2에서 출발하는 팩과 하는 일.

| 팩 | 이 망에서 하는 일 |
|---|---|
| NC 엔터프라이즈 라우팅 심화 | n2를 n3로 키운다. 지사와 데이터센터를 늘리고 OSPF 다중 영역, 인수한 회사망과의 재분배, ISP 두 곳과 BGP를 붙인다 |
| NF 네트워크 일상 운영 | n2 위에서 설정 백업, 소프트웨어 업그레이드, 감시, 변경 절차를 운영한다 |
| NG 장애 처리 드릴 | n2에 고장을 넣고 증상에서 원인을 찾는다 |
| NH 네트워크 보안 | n2를 감사하고 보강한다. C10-65에서 본 vty 5~15 같은 빈틈이 대상이다 |

## 10.7 실제 장비와의 차이

1~9장의 「실제 장비와의 차이」가 모두 해당한다. 세 랩을 이어서 풀 때 드러나는 것만 적는다.

- 경로가 없을 때(C10-32)와 ACL이 버렸을 때(C10-20, C10-41, C10-63) 모두 PC에 `Destination host unreachable`이 나온다. 실제 라우터는 경로가 없으면 ICMP 목적지 도달 불가의 네트워크·호스트 도달 불가 코드를, 관리 정책으로 버리면 「관리상 금지」 코드(13)를 보낸다[1]. PC가 보여 주는 문구는 운영체제가 코드마다 정한다. 어느 쪽이든 응답한 주소와 그 장비의 ACL 일치 수로 원인을 가린다(10.3).
- NAT 변환 항목이 시간이 지나도 사라지지 않는다. 실제 IOS는 동적 항목마다 제한 시간이 있어 ICMP·DNS 항목은 1분, UDP는 5분, TCP는 하루가 지나면 지운다(`ip nat translation` 하위 명령으로 바꾼다). NetSim에서는 정답 상태로 시험한 뒤 `default-information originate`를 빼고 다시 채점하면 앞서 생긴 PAT 항목이 남아 「R2 PAT 변환(풀 주소)」이 맞는 것으로 나온다. 화면 10-4는 랩을 새로 불러와 정답에서 그 한 줄만 빼고 잰 결과이다.
- HSRP 넘김과 OSPF 수렴이 명령 직후 끝난다(C10-67). 실제 장비는 hold 시간과 SPF 계산만큼 걸린다. 넘김 시험은 몇 초 기다린 뒤 확인한다.
- 직렬 링크는 DCE 쪽 `clock rate`가 없어도 올라온다(1장 1.9). nb-10b은 `clock rate 128000`을 설정 검사로 따로 채점한다.
- vty에 `transport input telnet`이 없어도 텔넷을 받는다. 실제 장비의 기본값은 IOS 버전·플랫폼마다 다르므로 허용할 프로토콜을 명시한다(C10-39).
- `show ip route ospf` 머리줄 `10.0.0.0/8 is variably subnetted, 3 subnets, 2 masks`의 서브넷 수가 이 명령으로 보이는 OSPF 경로만 센다(C10-30, C10-52). 실제 IOS는 라우팅 표 전체에서 그 주 네트워크에 속한 서브넷(연결·로컬 경로 포함)을 센다.
- 저장 검사는 running-config와 startup-config의 줄을 비교한다. 실제 장비에서 `copy running-config startup-config` 뒤 `show startup-config`로 확인하는 것과 같은 판단이다.

## 10.8 정리

- 요구사항 문서는 설정하기 전에 VLAN 표, 주소표, 경로 표, NAT 규칙 표, ACL 정책 표로 옮긴다. 명령이 없는 조건 문장(「ISP는 사설 대역 경로가 없다」)도 표의 칸이 된다(표 10-1~10-4, 표 10-12).
- 구축은 2계층 → 주소 → 라우팅 → DHCP → NAT → ACL → 원격 관리 → 저장의 순서로 한다(도식 10-3). 라우팅 전에 릴레이를 시험하면 설정이 맞아도 `DHCP request failed.`이고 서버 주소 경로가 생기자 같은 설정으로 주소를 받았다(C10-03~C10-06, 표 10-5).
- 점검표는 장비, 명령, 기대 출력의 세 칸으로 쓴다(표 10-6). 빈 망도 차단 시험은 통과하므로(시작 점수 5/37, 9/100, 12/100) 허용·차단을 쌍으로 시험하고 ping 표로 출발지 × 목적지 정책을 한 번에 본다(표 10-7).
- 거부의 증상을 구별한다. VTY의 거부는 `Connection refused`, 인터페이스 ACL의 버림은 SSH `Connection timed out`과 ping `Destination host unreachable`이다. 도달 불가는 경로 누락과 같은 문구이므로 응답 주소와 `matches`로 가린다.
- 시간 제한 평가는 배점에 항목 수와 의존 관계를 붙여 순서를 정한다(표 10-9). 지문에서 앞 장과 다른 값을 먼저 표시한다(표 10-10). 기본 경로 전파 한 줄이 빠지면 세 영역에서 20점을 잃었다(화면 10-4, 표 10-11).
- 채점 항목이 보는 값과 설정의 효과가 다를 수 있다. 참조 대역폭은 Gigabit 경로의 비용(2)으로는 드러나지 않고 직렬 경로의 비용(65 → 648)으로 드러났다(C10-27, C10-30).
- 누리마켓 n2를 요구사항 문서만으로 다시 지었다. 저장 전 92/100점, 네 장비 저장 뒤 57항목 100/100점이다(화면 10-8, C10-70). 남길 기록: 설계 표, 점검표 결과, 표 10-7의 ping 표, `show standby brief`, PC-BS1의 `tracert`, 채점 화면.

## 10.9 확인 문제

1. 다음 요구사항 문장이 각각 어느 설계 표의 어느 칸이 되는지 쓰라. (가) 「ISP는 회사의 사설 대역 경로를 갖고 있지 않다」 (나) 「부서 VLAN은 광고만 하고 이웃은 맺지 않는다」 (다) 「대역마다 .1 ~ .10은 나눠 주지 않는다」 (라) 「손님 VLAN에서 사내 대역으로 가는 IP는 막는다」 (마) 「관리 VLAN에서만 SSH로 접속한다」
2. 구축 순서 A(주소 → OSPF → DHCP 릴레이 → ACL)와 B(주소 → DHCP 릴레이 → ACL → OSPF)가 있다. B로 진행할 때 DHCP 단계와 ACL 단계의 확인이 각각 어떻게 되는지 쓰고 A가 안전한 이유를 쓰라.
3. 누리마켓 n2의 손님 VLAN 40 격리 요구에 대한 점검표 줄을 허용 둘, 차단 둘로 쓰라. 줄마다 실행 위치, 명령, 기대 출력을 적는다. 게이트웨이 ping을 허용 줄로 쓰면 안 되는 이유도 쓰라.
4. nb-10b에서 주소와 OSPF를 마쳤고 30분이 남았다. 기본 경로 전파, NAT/PAT, ACL 가운데 어느 영역부터 할지 배점과 의존 관계로 설명하라.
5. PC에서 사내 서버로 ping 했더니 `Reply from 10.20.30.1: Destination host unreachable.`이 나왔다. 원인이 경로 누락인지 ACL인지 가리는 확인 두 가지를 쓰라.
6. nb-10c에서 모든 통신 시험이 맞는데 채점이 92/100점이다. 원인과 고치는 명령, 채점이 이 항목을 판단하는 방법을 쓰라.

### 답

1. (가) NAT 규칙 표: 경계 라우터에서 사설 대역을 공인 주소로 바꾸는 규칙이 필요하다(표 10-1의 첫 줄). (나) 경로 표의 「이웃·광고」 칸: SVI는 passive, 장비 간 링크만 이웃. 설정은 `passive-interface default`와 `no passive-interface`(C10-50). (다) 주소표(또는 DHCP 풀 칸): 제외 범위 `.1`~`.10`, 첫 임대 `.11`(C10-54). (라) ACL 정책 표: 출발지 `any`(VLAN 40), 목적지 `10.0.0.0/8` 거부, 분배 스위치 SVI 40 in(C10-63). (마) ACL 정책 표의 VTY 줄: 출발지 `10.20.99.0/24`, `transport input ssh`, `access-class ... in`(C10-65).
2. B에서는 OSPF가 없으므로 릴레이 장비에 서버 주소 경로가 없어 `DHCP request failed.`이 나온다(C10-03·C10-04). 이어서 ACL을 시험하면 차단 줄은 통과하지만 허용 줄(다른 대역으로 가는 ping)이 경로 없음으로 실패해 ACL이 맞는지 판단할 수 없다. A는 OSPF가 끝난 뒤 릴레이를 시험하므로 실패하면 원인 후보가 릴레이 설정과 풀로 좁혀지고 ACL 단계에서는 허용 줄이 성공해야 차단 줄의 결과가 정책 때문이라고 말할 수 있다(표 10-5).
3. 허용: PC-40 `ipconfig /renew` → `10.20.40.x` 주소와 게이트웨이 `10.20.40.1`. PC-40 `ping 203.0.113.200` → 응답. 차단: PC-40 `ping 10.20.10.11` → `Destination host unreachable`. PC-40 `ping 10.20.30.5` → `Destination host unreachable`. 게이트웨이 `10.20.40.1`도 `10.0.0.0/8`에 들어 있어 GUEST-IN이 막으므로, 게이트웨이 ping은 설정이 맞아도 실패한다(C10-63).
4. 기본 경로 전파(10점, 5분)부터 한다. 한 줄이지만 빠지면 NAT 영역의 PC → INET과 PAT 항목, ACL 영역의 PC-12 → INET까지 함께 실패해 20점을 잃는다(표 10-11). 그다음 NAT(22점)를 하고 C10-36·C10-38로 확인한 뒤 ACL(30점)을 한다. ACL은 항목이 많지만 허용 항목이 경로와 NAT 결과에 기대므로 마지막에 둔다.
5. 응답한 `10.20.30.1`이 어느 장비의 인터페이스인지 확인하고 그 장비에서 `show ip route <서버 주소>`로 경로가 있는지 본다. 경로가 있으면 같은 장비의 `show ip access-lists`에서 거부 줄의 `matches`가 ping 횟수만큼 늘었는지 본다(C10-21, C10-43). NetSim은 두 경우의 문구가 같다(10.7).
6. 네 장비의 설정을 저장하지 않았다. 장비마다 `copy running-config startup-config`를 친다(C10-70). 채점은 running-config와 startup-config의 줄이 같은지 비교한다(10.7).

## 참고 자료

- [1] F. Baker 편, RFC 1812, "Requirements for IP Version 4 Routers"(5.2.7.1 목적지 도달 불가 코드, 관리상 금지 코드 13). https://www.rfc-editor.org/rfc/rfc1812
- [2] J. Moy, RFC 2328, "OSPF Version 2"(AS 외부 경로와 외부 유형 2 metric). https://www.rfc-editor.org/rfc/rfc2328
- [3] P. Srisuresh, K. Egevang, RFC 3022, "Traditional IP Network Address Translator (Traditional NAT)"(NAPT). https://www.rfc-editor.org/rfc/rfc3022

이 장의 끝 상태(nb-10c 정답과 네 장비 저장, 누리마켓 n2)가 NC 팩 1장의 출발점이다.

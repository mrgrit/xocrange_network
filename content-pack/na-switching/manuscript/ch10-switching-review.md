# 10장. 스위칭 종합

> 원고 상태: 초안(2026-12-06). 시뮬레이터 실측 반영(xoc-netsim 33c93fe). 화면 촬영 반영.

누리마켓 본사 2개 층에 분배 L3 스위치 두 대, 접근 스위치 두 대, 무선 컨트롤러와 AP, 서버가 케이블만 연결된 채 들어왔다. 설치 업체가 남긴 것은 두 쪽짜리 요구사항 문서 하나이다. 4~9장에서 VLAN, 트렁크, VLAN 간 라우팅, STP, EtherChannel, 무선, IPv6를 장마다 따로 설정했다. 이번에는 같은 설정을 한 번에 처음부터 쌓아야 한다. 중간에 한 단계가 틀리면 뒤 단계의 확인 결과가 모두 달라진다. 요구사항 문서만 받았을 때, 1~9장에서 배운 설정을 어떤 순서로 쌓고 단계마다 무엇으로 확인해야 실수 없이 사내망 하나를 완성하는가?

## 학습 목표

1. 요구사항 문서에서 장비별 설정 항목을 뽑아 주소표·VLAN 표·포트 배정표·STP 루트 표로 정리한다.
2. 장비 기본 설정 → VLAN·트렁크 → EtherChannel → STP → VLAN 간 라우팅 → 무선 → IPv6 → 저장 순서로 구축하며 단계마다 확인 명령을 정한다.
3. 시간 제한이 있는 실기 평가에서 배점표를 보고 작업 순서와 시간을 정한다.
4. 채점 결과의 실패 항목에서 원인을 찾아 고친 뒤 다시 저장한다.

![도식 10-1](images/ch10/diagram-10-01.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-01.mmd -->

**도식 10-1.** 10장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 장비 창의 콘솔, PC·노트북 창의 「명령 프롬프트」·「데스크톱」 탭, WLC·LAP 창의 설정 탭, 상단의 「채점」 |
| 선행 조건 | 1~9장. 10장은 새 명령을 설명하지 않는다. 명령의 뜻과 출력 읽는 법은 각 단계에 적은 장·절을 다시 본다 |
| 실습 랩 | `NA 10-1 — 실기 평가 1 — 기초 장비 설정(IPv4·IPv6, SSH, 설정 저장)`(na-10a-basics-assessment), `NA 10-2 — 실기 평가 2 — 스위칭 종합(VLAN, 트렁크, EtherChannel, DHCPv4, 포트 보안, STP)`(na-10b-switching-assessment), `NA 10-3 — 누리마켓 본사 2계층 구축(종합 평가 1)`(na-10c-hq-l2-build), `NA 10-4 — 누리마켓 본사 3계층·무선·IPv6 완성(종합 평가 2)`(na-10d-hq-l3-complete) |
| 완료 기준 | 네 랩 채점 100%(100/100, 100/100, 53/53, 38/38점). 두 실기 평가는 제한 시간(60분, 90분) 안에 끝내는 것을 목표로 한다 |
| 남길 기록 | 랩마다 손으로 쓴 설계 표, 단계마다 친 확인 명령과 본 칸, 채점에서 실패한 항목과 고친 명령 |
| 원상복구 | 랩 다시 불러오기. na-10d의 끝 상태가 NB 1장의 출발점이다 |

## 10.1 종합 실습을 읽는 방법

종합 실습의 지문은 요구사항 문서이다. 요구사항 문서는 무엇을 만들어야 하는지(VLAN 번호, 주소, 이중화 방식, 보안 조건)를 적고 명령은 적지 않는다. 같은 VLAN 번호가 연결 표, VLAN 표, 포트 표, STP 조건에 흩어져 나온다. 문서를 읽으면서 콘솔에 명령을 치면 장비를 오갈 때마다 문서를 다시 찾아야 한다. 한 장비에 넣은 값을 다른 장비에 빠뜨리기도 쉽다.

그래서 설정을 시작하기 전에 문서를 장비 단위의 표 네 개로 옮긴다. 표는 손으로 쓰거나 메모장에 쓴다. 이 표가 이후 모든 확인의 기준이 된다. `show` 출력의 칸을 읽을 때 비교할 값은 문서가 아닌 표에서 찾는다.

**표 10-1.** 요구사항 문서의 항목과 설계 표.

| 설계 표 | 문서에서 모을 항목 | 표의 칸 | 이 표로 확인할 출력 |
|---|---|---|---|
| 주소표 | 서브넷, 게이트웨이, 장비별 주소 규칙 | 장비, 인터페이스, IPv4·IPv6 주소, 게이트웨이 | `show ip interface brief`, `show ipv6 interface brief`, PC `ipconfig` |
| VLAN 표 | VLAN 번호와 이름, 용도(사용자, 관리, native, 주차) | VLAN, 이름, 서브넷, 만들 스위치 | `show vlan brief`의 VLAN 줄 |
| 포트 배정표 | 단말 연결, 포트 범위, 미사용 포트, 트렁크·묶음 | 스위치, 포트, 모드(액세스·트렁크·묶음·꺼짐), VLAN, 보호 기능 | `show vlan brief`의 `Ports`, `show interfaces status`, `show interfaces trunk`, `show etherchannel summary` |
| STP 루트 표 | 루트·백업 루트 조건, 막혀야 할 링크 | VLAN, 루트, 백업 루트, 우선순위, 막힐 포트 | `show spanning-tree vlan <번호>`의 `Root ID`와 포트 역할 |

na-10b의 지문으로 표를 만들어 본다. 랩을 열면 오른쪽 「과제」 창에 지문이 나온다.

![화면 10-1](images/ch10/screen-10-01.png)

**화면 10-1.** na-10b의 「과제」 창. 연결, VLAN과 주소, 요구사항, 확인, 배점이 차례로 나온다.
<!-- 촬영: na-10b 처음 상태, 과제 창. shots/ch10.json 10-01 -->

먼저 「VLAN과 주소」의 두 표와 요구사항 1·4를 합쳐 VLAN 표와 주소표를 만든다. 게이트웨이는 R1의 하위 인터페이스이므로 주소표에 하위 인터페이스 이름을 같이 적는다(5.2).

**표 10-2.** na-10b 지문으로 만든 VLAN 표와 주소표.

| VLAN | 이름 | 서브넷 | 게이트웨이(R1) | 이 VLAN의 주소 |
|---|---|---|---|---|
| 10 | SALES | 10.20.10.0/24 | Gi0/0.10 `10.20.10.1` | PC-A1·PC-A2 DHCP |
| 20 | DEV | 10.20.20.0/24 | Gi0/0.20 `10.20.20.1` | PC-E1 DHCP |
| 99 | MGMT | 10.20.99.0/24 | Gi0/0.99 `10.20.99.1` | S1 `.11`, S2 `.12`, S3 `.13`, ADMIN `.100` |
| 998 | PARKING | 없음 | 없음 | 미사용 포트 |
| 999 | NATIVE | 없음 | 없음 | 트렁크 native 전용 |

다음으로 「연결」과 요구사항 1·2·3·6·7에서 포트마다 할 일을 모은다. 같은 포트에 걸린 조건(VLAN, 포트 보안, PortFast)이 요구사항 번호마다 흩어져 있으므로 포트 줄 하나에 모은다.

**표 10-3.** na-10b 포트 배정표.

| 스위치 | 포트 | 모드 | VLAN | 보호 기능 |
|---|---|---|---|---|
| S1 | Fa0/1-2 | LACP 묶음 Po1, 트렁크 | native 999, 허용 10,20,99,999 | 없음 |
| S1 | Fa0/3 | 트렁크, DTP 끔 | native 999, 허용 10,20,99,999 | 없음 |
| S1 | Gi0/1 | 트렁크(R1 쪽) | native 999, 허용 10,20,99,999 | 없음 |
| S2 | Fa0/1-2 | LACP 묶음 Po1, 트렁크 | 위와 같음 | 없음 |
| S2 | Fa0/4 | 트렁크, DTP 끔 | 위와 같음 | 없음 |
| S2·S3 | Fa0/5-10 | 액세스 | 10 | 포트 보안, PortFast·BPDU Guard |
| S2·S3 | Fa0/11-15 | 액세스 | 20 | 포트 보안, PortFast·BPDU Guard |
| S2 | Fa0/24 | 액세스 | 99 | PortFast·BPDU Guard |
| S2·S3 | Fa0/16-23 | 액세스, shutdown | 998 | 없음 |
| S3 | Fa0/3-4 | 트렁크, DTP 끔 | native 999, 허용 10,20,99,999 | 없음 |

마지막으로 요구사항 7과 「확인」의 마지막 줄로 STP 루트 표를 만든다. 「S3의 VLAN 10에서 Fa0/4가 대체 포트로 차단된다」는 확인 줄은 루트를 S1에 두었을 때 나와야 할 결과이다. 표에 막힐 포트를 미리 적어 두면 STP 단계에서 `show spanning-tree vlan 10` 한 번으로 설정 전체를 확인할 수 있다.

**표 10-4.** na-10b STP 루트 표.

| VLAN | 루트 | 백업 쪽 | 우선순위(브리지 ID 표시값) | 막힐 포트 |
|---|---|---|---|---|
| 10, 20, 99 | S1 `root primary` | S2 `priority 28672` | S1 24576 + VLAN, S2 28672 + VLAN(VLAN 20이면 28692) | S3 Fa0/4 `Altn BLK` |

### 구축 순서

표를 만든 뒤에는 순서를 정한다. 기준은 두 가지이다. 다른 항목의 바탕이 되는 항목을 먼저 한다. 확인 명령의 결과가 앞 단계에 따라 달라지는 항목은 뒤에 한다.

VLAN이 없으면 액세스 포트를 배정해도 통신되지 않는다. 트렁크가 없으면 층 사이에 VLAN이 지나가지 않는다. VLAN 간 라우팅, 관리 주소 ping, DHCP, 무선은 모두 VLAN과 트렁크 위에서 동작하므로 VLAN·트렁크가 가장 먼저이다. STP는 트렁크와 묶음이 끝난 뒤에 확인한다. 트렁크가 올라오기 전에는 VLAN 10의 BPDU가 스위치 사이를 지나가지 않아 층 스위치마다 자기를 VLAN 10의 루트로 계산한다(10.5의 C10-25). 이 상태에서 STP 출력을 보고 루트 설정을 고치면 트렁크가 올라온 뒤 결과가 다시 바뀐다.

![도식 10-2](images/ch10/diagram-10-02.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-02.mmd -->

**도식 10-2.** 구축 순서. 2계층은 na-10c, 3계층과 마무리는 na-10d에서 한다. 실기 평가 두 개도 같은 순서를 따른다.

단계마다 확인 명령을 하나 이상 정한다. 그 단계의 확인이 표와 맞은 뒤에 다음 단계로 간다. 다음 표는 이 장의 네 랩에 공통으로 쓰는 점검표이다.

**표 10-5.** 구축 단계와 확인 명령.

| 단계 | 확인 명령 | 볼 칸과 기대 값 | 다시 볼 장 |
|---|---|---|---|
| 장비 기본 설정 | `show running-config \| include ...` | 호스트 이름, `enable secret`, 배너 줄 | 1.3, 1.6 |
| VLAN·액세스 포트 | `show vlan brief` | VLAN 이름, `Ports`에 배정한 포트 | 4.1 |
| 미사용 포트 | `show interfaces status \| include disabled` | 미사용 포트가 `disabled` | 4.1 |
| 트렁크 | `show interfaces trunk` | `Mode on`, `trunking`, native, 허용 VLAN | 4.2, 4.4 |
| EtherChannel | `show etherchannel summary` | `Po1(SU)`, 프로토콜, 멤버 `(P)` | 7.3, 7.4 |
| STP | `show spanning-tree vlan <번호>` | `rstp`, `Root ID`, 루트 포트, `Altn BLK` 포트, `Edge` | 6.4, 6.5, 6.6, 7.5 |
| VLAN 간 라우팅 | `show ip interface brief`, `show ip route` | SVI·하위 인터페이스 `up up`, `C` 경로 | 5.2, 5.3 |
| 무선 | WLC 「AP·클라이언트」 탭, `netsh wlan show interfaces` | 조인한 AP, 클라이언트의 SSID·VLAN | 8.5 |
| IPv6 | `show ipv6 interface brief`, PC `ipv6config` | `FE80::1`과 전역 주소, SLAAC 주소 | 9.3, 9.5 |
| 저장 | `copy running-config startup-config` 뒤 「채점」 | 저장 항목 통과 | 1.5 |

### 배점표와 시간

실기 평가는 지문 끝에 영역별 배점표가 있다. 배점표를 보고 두 가지를 정한다. 점수가 큰 영역 가운데 다른 영역의 바탕이 되는 영역을 먼저 한다. 시간이 모자라면 버릴 영역을 정해 둔다. 버려도 다른 영역의 점수가 따라 떨어지지 않는 영역을 고른다. 예를 들어 na-10b의 포트 보안(12점)은 다른 영역의 확인에 쓰이지 않는다. 반면 트렁크(14점)를 빠뜨리면 라우팅·DHCP·STP 영역의 ping과 `show` 항목이 함께 실패한다.

저장은 마지막에 한 번 하고 끝내지 않는다. 채점기의 저장(`saved`) 검사는 startup-config와 running-config를 줄 단위로 비교한다. 비교할 때 `!` 줄과 빈 줄, `Building configuration...`·`Current configuration` 줄은 뺀다. 저장한 뒤 아무 설정이나 한 줄 바꾸면 두 설정이 달라져 저장 항목이 실패한다(실습 10-1의 C10-10). 설정을 바꿀 때마다 저장하거나, 마지막 확인을 마친 뒤 모든 장비를 다시 저장한다.

## 10.2 기초 장비 설정 점검: na-10a

na-10a는 1장(장비 기본 설정, SSH, 저장), 3장(서브넷 나누기), 9장(IPv6 주소와 링크 로컬)의 내용을 60분 실기 평가 하나로 묶은 랩이다. 장비는 공장 초기 상태이다. 라우터 한 대와 스위치 두 대, PC 두 대가 케이블로만 이어져 있다.

![도식 10-3](images/ch10/diagram-10-03.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-03.mmd -->

**도식 10-3.** na-10a의 구성. 괄호 안은 요구사항이 정한 호스트 이름이다. 장비 id(캔버스 이름)는 R1, S1, S2로 남는다.

**표 10-6.** na-10a 배점 영역과 해당 장(검사 49개, 100점).

| 영역 | 배점 | 검사 수 | 내용 | 해당 장 |
|---|---|---|---|---|
| 1. 장비 기본 보안 설정 | 25 | 18 | 세 장비의 호스트 이름, `enable secret`, 콘솔 암호, 암호 암호화, 배너, DNS 조회 끔 | 1.3 |
| 2. SSH 원격 관리 | 20 | 8 | R1의 도메인·사용자·SSH v2, 세 장비 SSH 접속, 텔넷 거부 | 1.6 |
| 3. 인터페이스 주소(IPv4·IPv6) | 20 | 11 | R1 두 인터페이스의 IPv4·IPv6·링크 로컬·설명, IPv6 라우팅, 스위치 관리 SVI와 게이트웨이 | 1.4, 3.2, 9장 |
| 4. PC 주소 | 10 | 4 | PC-A·PC-B의 IPv4 주소·마스크·게이트웨이, IPv6 주소·게이트웨이 | 3.2, 9장 |
| 5. 설정 저장 | 10 | 3 | 세 장비 저장 | 1.5 |
| 6. 종단 간 통신 | 15 | 5 | PC 사이 IPv4·IPv6 ping, 스위치 → 반대편 PC ping | 1.4, 9장 |

영역 1이 25점으로 가장 크다. 다만 검사 18개가 세 장비에 나뉘어 있다. R1의 항목이 1~3점, 스위치 항목이 1점이다. 장비 세 대에 같은 줄을 넣는 영역이므로 R1에서 한 번 쳐 본 뒤 같은 묶음을 스위치 두 대에 넣는다. 영역 6은 영역 3·4가 맞아야 통과한다. 영역 2의 SSH 접속 검사도 주소가 있어야 통과한다. 주소를 넣고 PC 사이 ping을 확인한 뒤에 SSH를 확인한다.

### 주소 계산

지문은 주소를 직접 주지 않고 규칙만 준다. 본사 실습용 임시 블록 `10.20.200.0/24`를 `/26` 네 개로 나누고 첫째를 LAN-A, 둘째를 LAN-B에 쓴다. 라우터는 서브넷의 첫 번째 사용 가능한 주소, 스위치 관리 SVI는 두 번째, PC는 마지막 주소이다. 3.1의 방법대로 계산한다. `/26`은 호스트 비트가 6개이므로 서브넷 하나가 주소 64개이고 블록 크기는 64이다. 마스크는 `255.255.255.192`이다.

**표 10-7.** na-10a 주소 계산.

| 서브넷 | 네트워크 | 첫 주소(R1) | 둘째 주소(스위치) | 마지막 주소(PC) | 브로드캐스트 |
|---|---|---|---|---|---|
| LAN-A | 10.20.200.0/26 | .1 | .2 | .62 | .63 |
| LAN-B | 10.20.200.64/26 | .65 | .66 | .126 | .127 |

IPv6 주소는 지문의 표에 있다. 두 서브넷 모두 R1의 링크 로컬 주소를 `FE80::1`로 고정하므로 PC의 IPv6 게이트웨이는 두 PC 모두 `FE80::1`이다.

### 실습 10-1. 실기 평가 1 — 기초 장비 설정 (60분)

- 목표: 공장 초기 상태의 장비 세 대와 PC 두 대를 요구사항대로 설정하고 저장한다. 채점 100/100점.
- 랩: `NA 10-1 — 실기 평가 1 — 기초 장비 설정(IPv4·IPv6, SSH, 설정 저장)`
- 예제: `examples/ch10/`(`C10-02-*.txt` 세 개와 README의 PC 값)

**표 10-8.** na-10a 시간 배분(권장).

| 시간 | 작업 | 확인 |
|---|---|---|
| 0~5분 | 주소 계산(표 10-7), 지문의 암호·이름 옮겨 적기 | 없음 |
| 5~25분 | R1 영역 1·2·3 | C10-02, C10-03 |
| 25~40분 | S1·S2 영역 1·2와 관리 SVI | C10-04 |
| 40~45분 | PC 두 대 주소 | C10-05 |
| 45~52분 | 통신·SSH 확인 | C10-06~C10-08 |
| 52~55분 | 세 장비 저장, 채점 | C10-09 |
| 55~60분 | 실패 항목 고침, 다시 저장 | 없음 |

1. 처음 상태를 확인한다.

**C10-01.** R1 콘솔
```ios
Router> enable
Router# show ip interface brief
```
- 목적: 공장 초기 상태인지 본다. 프롬프트가 `Router`이고 인터페이스에 주소가 없다.

```
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  administratively down down
GigabitEthernet0/1     unassigned      YES unset  administratively down down
GigabitEthernet0/2     unassigned      YES unset  administratively down down
Serial0/1/0            unassigned      YES unset  administratively down down
Serial0/1/1            unassigned      YES unset  administratively down down
```

모든 인터페이스가 `unassigned`, `administratively down`이다. 라우터 인터페이스는 처음에 꺼져 있으므로 주소를 넣은 뒤 `no shutdown`을 빠뜨리지 않는다(1.4).

2. R1에 영역 1·2·3을 넣는다. 명령은 1.3(호스트 이름, `enable secret`, 콘솔 암호, `service password-encryption`), 1.6(배너, 도메인, 사용자, RSA 키, `ip ssh version 2`, VTY `login local`·`transport input ssh`), 9장(`ipv6 unicast-routing`, `ipv6 address ... link-local`)에 있다. 배너는 지문의 문장 앞뒤에 구분 문자를 둔다(예: `banner motd #Unauthorized access is prohibited#`). 넣은 뒤 설정 줄을 모아 본다.

**C10-02.** R1(HQ-R1) 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show running-config | include hostname|secret|banner|domain|encryption
```
- 목적: 영역 1·2의 전역 설정 줄이 모두 들어갔는지 한 번에 본다. `include` 뒤의 `|`는 「또는」이라 낱말 다섯 가운데 하나가 들어간 줄을 고른다.

```
service password-encryption
hostname HQ-R1
...
ip domain-name hq.nurimarket.example
no ip domain-lookup
banner motd ^CUnauthorized access is prohibited^C
```

생략한 두 줄은 `enable secret 5 $1$...`과 `username netadmin secret 5 $1$...`이다. `$1$` 뒤의 값은 장비마다 다르다. `secret` 형식으로 저장되었는지(`password`가 아닌지)를 본다. 배너는 `^C`로 둘러싸여 보인다. 입력할 때 쓴 구분 문자 `#`를 IOS가 `^C`로 바꿔 저장한다.

**C10-03.** R1(HQ-R1) 콘솔, 특권 EXEC 모드
```ios
HQ-R1# show ip interface brief | include Gigabit
HQ-R1# show ipv6 interface brief
```
- 목적: 두 인터페이스의 IPv4·IPv6 주소와 상태를 표 10-7과 비교한다.

```
GigabitEthernet0/0     10.20.200.1     YES manual up                    up
GigabitEthernet0/1     10.20.200.65    YES manual up                    up
GigabitEthernet0/2     unassigned      YES unset  administratively down down
...
GigabitEthernet0/0     [up/up]
    FE80::1
    2001:DB8:20:200::1
GigabitEthernet0/1     [up/up]
    FE80::1
    2001:DB8:20:201::1
```

![화면 10-2](images/ch10/screen-10-02.png)

**화면 10-2.** 설정을 마친 R1의 `show ipv6 interface brief`. 두 인터페이스 모두 링크 로컬 `FE80::1`과 전역 주소가 보인다.
<!-- 촬영: na-10a 정답 적용 뒤 R1 콘솔 로그인, show ipv6 interface brief. shots/ch10.json 10-02 -->

`show ipv6 interface brief`는 인터페이스마다 상태 줄 아래에 링크 로컬 주소를 먼저, 전역 주소를 다음 줄에 보인다. 링크 로컬이 `FE80::1` 대신 `FE80::`로 시작하는 긴 주소이면 `ipv6 address fe80::1 link-local`이 빠졌다. 채점은 링크 로컬 줄까지 비교한다.

3. S1·S2에 영역 1·2와 관리 SVI를 넣는다. 스위치의 관리 주소는 VLAN 1 SVI에 주고 기본 게이트웨이는 그 LAN의 R1 주소이다(1.4). S2의 게이트웨이는 `10.20.200.65`이다.

**C10-04.** S1(HQ-S1) 콘솔, 특권 EXEC 모드
```ios
HQ-S1# show ip interface brief | include Vlan1
HQ-S1# show running-config | include default-gateway
```
- 목적: 관리 SVI 주소·상태와 기본 게이트웨이를 본다.

```
Vlan1                  10.20.200.2     YES manual up                    up
...
ip default-gateway 10.20.200.1
```

S2에서도 같은 명령으로 `10.20.200.66`과 `ip default-gateway 10.20.200.65`를 확인한다.

4. PC 두 대에 주소를 넣는다. PC 창의 「데스크톱」 탭에서 「고정 IP」를 고르고 IP 주소, 서브넷 마스크, 기본 게이트웨이를 넣는다. 「IPv6 고정」을 고르고 IPv6 주소/접두사와 IPv6 게이트웨이(`fe80::1`)를 넣은 뒤 「적용」을 누른다.

**C10-05.** PC-A 명령 프롬프트
```cmd
C:\> ipconfig
```
- 목적: 마스크와 두 게이트웨이를 확인한다.

```
   IPv6 Address....................: 2001:DB8:20:200::10
   IPv4 Address....................: 10.20.200.62
   Subnet Mask.....................: 255.255.255.192
   Default Gateway.................: FE80::1
                                     10.20.200.1
```

`Default Gateway` 칸에 IPv6 게이트웨이와 IPv4 게이트웨이가 두 줄로 나온다. 마스크가 `255.255.255.0`이면 PC-A는 PC-B를 같은 서브넷으로 보고 게이트웨이로 보내지 않는다(3장 실습 3-2).

5. 통신을 확인한다.

**C10-06.** PC-A 명령 프롬프트
```cmd
C:\> ping 10.20.200.126
C:\> ping 2001:db8:20:201::10
```
- 목적: 라우터를 지나 PC-B까지 IPv4·IPv6가 되는지 본다.

```
Request timed out.
Reply from 10.20.200.126: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
...
Reply from 2001:DB8:20:201::10: time<1ms
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

IPv4의 첫 요청은 R1이 PC-B의 MAC 주소를 ARP로 찾는 동안 버려진다. 다시 치면 4개가 모두 돌아온다. IPv6는 R1이 NDP로 MAC 주소를 찾는 동안 패킷을 보관했다가 보내므로(9장 C9-41) 첫 요청부터 응답이 온다. `TTL=127`은 라우터 하나를 지났다는 표시이다.

**C10-07.** S2(HQ-S2) 콘솔, 특권 EXEC 모드
```ios
HQ-S2# ping 10.20.200.62
```
- 목적: S2가 기본 게이트웨이를 거쳐 다른 서브넷의 PC-A에 닿는지 본다.

```
Success rate is 80 percent (4/5), round-trip min/avg/max = 0/0/1 ms
```

스위치의 ping은 성공한 요청마다 `!`, 실패한 요청마다 `.`을 찍는다. 5개 가운데 4개가 성공했다. 기본 게이트웨이가 없으면 5개 모두 실패한다.

**C10-08.** PC-A 명령 프롬프트
```cmd
C:\> ssh -l netadmin 10.20.200.1
HQ-R1> exit
C:\> telnet 10.20.200.1
```
- 목적: SSH는 되고 텔넷은 거부되는지 본다. `Password:`에는 지문의 사용자 암호를 넣는다.

```
Password:
Unauthorized access is prohibited
HQ-R1>exit

[Connection to 10.20.200.1 closed by foreign host]
C:\>telnet 10.20.200.1
Trying 10.20.200.1 ...
% Connection refused by remote host
```

로그인한 뒤 배너가 나오고 `HQ-R1>` 프롬프트가 보이면 SSH가 된다. 텔넷은 VTY의 `transport input ssh` 때문에 거부된다. 채점은 PC-A → S1, PC-B → S2 SSH와 S2 텔넷 거부도 본다.

6. 세 장비를 저장한다.

**C10-09.** R1(HQ-R1) 콘솔, 특권 EXEC 모드
```ios
HQ-R1# copy running-config startup-config
```
- 목적: 설정을 NVRAM에 저장한다. `Destination filename [startup-config]?`에 엔터를 친다.

```
Destination filename [startup-config]?
Building configuration...
[OK]
```

S1·S2에서도 같은 명령으로 저장한다. 「채점」을 누르면 49개 항목이 모두 통과하고 `100 / 100점 (100%)`이 나온다.

7. 저장 뒤에 설정을 바꾸면 어떻게 되는지 본다. 평가에서 시간이 남아 인터페이스 설명을 하나 더 넣은 상황이다.

**C10-10.** R1(HQ-R1) 콘솔, 특권 EXEC 모드
```ios
HQ-R1# configure terminal
HQ-R1(config)# interface GigabitEthernet0/2
HQ-R1(config-if)# description spare
HQ-R1(config-if)# end
HQ-R1# show running-config | include description
HQ-R1# show startup-config | include description
```
- 목적: 저장한 뒤 한 줄을 바꾸고 두 설정을 비교한다.

```
HQ-R1#show running-config | include description
 description Link to LAN-A
 description Link to LAN-B
 description spare
HQ-R1#show startup-config | include description
 description Link to LAN-A
 description Link to LAN-B
```

running-config에만 `description spare`가 있다. 이 상태에서 「채점」을 누르면 `R1 설정 저장 0/4`가 실패하고 `96 / 100점 (96%)`이 된다. 바꾼 줄이 채점 항목과 관계없어도 두 설정이 한 줄이라도 다르면 저장 항목은 실패한다.

**C10-11.** R1(HQ-R1) 콘솔, 특권 EXEC 모드
```ios
HQ-R1# copy running-config startup-config
```
- 목적: 다시 저장해 두 설정을 맞춘다.

```
Building configuration...
[OK]
```

다시 채점하면 `100 / 100점 (100%)`이다.

#### 결과가 다를 때

- SSH 항목이 실패한다: 먼저 PC에서 그 장비로 ping이 되는지 본다. ping이 되면 그 장비에서 `show running-config | include username|login|transport`로 VTY 설정을 보고 RSA 키를 만들었는지(1.6) 확인한다. 스위치 두 대의 SSH 항목도 따로 채점한다.
- `R1 Gi0/0 IPv6(링크 로컬 FE80::1)`이 실패한다: C10-03의 링크 로컬 줄이 `FE80::1`인지 본다. 전역 주소만 넣으면 링크 로컬은 MAC 주소에서 만들어진 값이 된다(9장).
- `S2 → PC-A (S2 기본 게이트웨이)`가 실패한다: S2의 `ip default-gateway`가 `10.20.200.65`(LAN-B의 R1 주소)인지 본다. S1의 게이트웨이 `10.20.200.1`을 S2에도 넣는 실수가 흔하다.
- 저장 항목 하나만 실패한다: 그 장비에서 저장한 뒤 설정을 바꿨다. C10-11의 명령으로 다시 저장한다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 `C10-02-R1.txt`·`C10-02-S1.txt`·`C10-02-S2.txt`를 붙여 넣는다. PC 값은 README의 표대로 「데스크톱」 탭에 넣는다.

## 10.3 스위칭 종합 점검: na-10b

na-10b는 4~7장(VLAN, 트렁크, VLAN 간 라우팅, STP, EtherChannel)의 내용을 90분 실기 평가 하나로 묶은 랩이다. 호스트 이름과 서버·관리 PC 주소만 들어 있다. 10.1에서 이 랩의 지문으로 표 10-2~10-4를 만들었다.

![도식 10-4](images/ch10/diagram-10-04.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-04.mmd -->

**도식 10-4.** na-10b의 구성. S1–S2 두 가닥은 Po1로 묶는다. S3은 S1·S2와 한 가닥씩 이어져 고리가 생긴다.

**표 10-9.** na-10b 배점 영역과 해당 장(검사 46개, 100점).

| 영역 | 배점 | 검사 수 | 내용 | 해당 장 |
|---|---|---|---|---|
| 1. VLAN·access 포트·미사용 포트 | 18 | 11 | VLAN 다섯 개 이름, 액세스 포트, 미사용 포트 VLAN 998과 shutdown | 4.1 |
| 2. 트렁크 | 14 | 7 | 트렁크 세 링크, native 999, 허용 VLAN, DTP 끔 | 4.2~4.4 |
| 3. EtherChannel | 8 | 3 | S1·S2 Po1 LACP, Po1 트렁크 | 7.3 |
| 4. VLAN 간 라우팅·관리 주소 | 14 | 6 | R1 하위 인터페이스, 관리 PC ping, 스위치 게이트웨이 | 5.2, 1.4 |
| 5. DHCPv4 | 16 | 6 | PC 세 대 DHCP, 제외 범위, DNS·도메인 옵션 | NB 4장 |
| 6. 포트 보안 | 12 | 4 | 최대 2개, sticky, restrict | NH 2장 |
| 7. STP | 18 | 9 | Rapid PVST+, S1 루트, S2 우선순위, S3 대체 포트, PortFast·BPDU Guard | 6.4~6.6 |

영역 5(16점)와 영역 6(12점)은 NA에서 배우지 않은 기능이다. DHCP 서버 설정은 NB 4장, 포트 보안은 NH 2장에서 다룬다. 이 랩에서는 두 영역의 설정을 `examples/ch10/`의 예제에서 가져와 넣는다. 학습자는 확인 명령과 결과만 읽는다. 두 영역을 빼고 풀면 72점이 상한이다. 두 장을 마친 뒤 이 랩을 다시 풀어 두 영역을 직접 설정한다.

미리 보기: DHCP 서버와 포트 보안. R1의 DHCP 풀(`ip dhcp pool`)은 한 서브넷에서 PC에 빌려줄 주소 범위(`network`)와 함께 줄 게이트웨이(`default-router`), DNS 서버(`dns-server`), 도메인 이름(`domain-name`)을 정한다. `ip dhcp excluded-address`로 적은 범위는 빌려주지 않는다. 포트 보안은 액세스 포트 하나에서 쓸 수 있는 MAC 주소 수를 정하고(`maximum`), 배운 주소를 running-config에 적어 두며(`sticky`), 수를 넘는 주소의 프레임을 버리고 위반 횟수를 센다(`violation restrict`). 이 랩에서 읽을 출력은 C10-18~C10-20이다.

**표 10-10.** na-10b 단계별 확인 점검표.

| 단계(영역) | 설정할 것 | 확인 명령 | 기대 값 |
|---|---|---|---|
| 1. VLAN | 세 스위치 VLAN 다섯 개, S2·S3 액세스·미사용 포트 | `show vlan brief`, `show interfaces status \| include disabled` | 이름 다섯 개, Fa0/16-23이 998·`disabled` |
| 2. 트렁크 | S1 Fa0/3·Gi0/1, S2 Fa0/4, S3 Fa0/3-4 | `show interfaces trunk` | `on`, `trunking`, native 999, 허용 10,20,99,999 |
| 3. EtherChannel | S1·S2 Fa0/1-2 LACP, Po1 트렁크 | `show etherchannel summary`, `show interfaces trunk` | `Po1(SU) LACP`, 멤버 `(P)`, Po1 trunking |
| 4. 라우팅·관리 | R1 하위 인터페이스와 Gi0/1, 스위치 Vlan99·게이트웨이 | ADMIN ping | S3 관리 주소, SRV 응답 |
| 5. DHCP | R1 풀 두 개(예제) | PC `ipconfig /renew`, `show ip dhcp binding` | `.51`부터 임대, 게이트웨이·DNS 접미사 |
| 6. 포트 보안 | S2·S3 Fa0/5-15(예제) | `show port-security interface` | `Enabled`, `Restrict`, 최대 2, sticky 1 |
| 7. STP | 세 스위치 Rapid-PVST, S1 루트, S2 28672, 엣지 포트 | `show spanning-tree vlan 10`·`20` | S3 Fa0/4 `Altn BLK`, S2 브리지 우선순위 28692 |

### 실습 10-2. 실기 평가 2 — 스위칭 종합 (90분)

- 목표: 표 10-10의 순서로 세 스위치와 R1을 설정하고 단계마다 확인한다. 채점 100/100점.
- 랩: `NA 10-2 — 실기 평가 2 — 스위칭 종합(VLAN, 트렁크, EtherChannel, DHCPv4, 포트 보안, STP)`
- 예제: `examples/ch10/`(`C10-12-*.txt` 네 개. DHCP는 `C10-12-R1.txt`, 포트 보안은 `C10-12-S2.txt`·`C10-12-S3.txt`의 해당 줄)

시간은 영역마다 10~15분, 확인과 고침에 10분을 둔다. 영역 1·2·3에 40분을 넘기면 영역 6(포트 보안)을 맨 뒤로 미룬다.

1. 세 스위치에 VLAN을 만들고 S2·S3의 액세스·미사용 포트를 배정한다(4.1). 미사용 포트는 VLAN 998에 넣고 `shutdown`한다.

**C10-12.** S2 콘솔, 특권 EXEC 모드
```ios
S2# show vlan brief
```
- 목적: VLAN 이름과 포트 배정을 표 10-2·10-3과 비교한다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Gi0/1, Gi0/2
10   SALES                            active    Fa0/5, Fa0/6, Fa0/7, Fa0/8,
                                                Fa0/9, Fa0/10
20   DEV                              active    Fa0/11, Fa0/12, Fa0/13, Fa0/14,
                                                Fa0/15
99   MGMT                             active    Fa0/24
998  PARKING                          active    Fa0/16, Fa0/17, Fa0/18, Fa0/19,
                                                Fa0/20, Fa0/21, Fa0/22, Fa0/23
999  NATIVE                           active
```

VLAN 1에 남은 Fa0/1, Fa0/2, Fa0/4는 다음 단계에서 트렁크·묶음이 될 포트이다. 트렁크가 되면 `show vlan brief`의 `Ports`에서 사라진다. VLAN 999에는 포트가 없어야 한다.

**C10-13.** S3 콘솔, 특권 EXEC 모드
```ios
S3# show interfaces status | include disabled
```
- 목적: 미사용 포트가 꺼졌는지 본다.

```
Fa0/16                       disabled     998        auto    a-100  10/100BaseTX
...
Fa0/23                       disabled     998        auto    a-100  10/100BaseTX
```

Fa0/16~Fa0/23 여덟 줄이 `disabled`, VLAN 998이다. `disabled`는 `shutdown`으로 끈 포트이다. 케이블이 없는 포트는 `notconnect`로 나오므로 이 줄에 섞이지 않는다.

2. 트렁크를 만든다(4.2~4.4). 스위치 사이 링크와 S1 Gi0/1을 트렁크로 고정하고 native와 허용 VLAN을 넣는다. 지문이 정한 네 포트(S1 Fa0/3, S2 Fa0/4, S3 Fa0/3·Fa0/4)에는 `switchport nonegotiate`를 넣는다.

**C10-14.** S3 콘솔, 특권 EXEC 모드
```ios
S3# show interfaces trunk
```
- 목적: S3의 두 트렁크를 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Fa0/3       on           802.1q         trunking      999
Fa0/4       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Fa0/3       10,20,99,999
Fa0/4       10,20,99,999
```

두 포트 모두 `on`(고정), native 999, 허용 VLAN 네 개이다. 상대 쪽(S1 Fa0/3, S2 Fa0/4)의 native가 다르면 4.4에서 본 native 불일치가 생긴다. 양 끝을 모두 확인한다.

3. S1·S2의 Fa0/1-2를 LACP로 묶고 Port-channel 1에 트렁크 설정을 넣는다(7.3).

**C10-15.** S1 콘솔, 특권 EXEC 모드
```ios
S1# show etherchannel summary | include Po1
```
- 목적: 묶음 상태를 본다.

```
1      Po1(SU)           LACP     Fa0/1(P) Fa0/2(P)
```

**C10-16.** S2 콘솔, 특권 EXEC 모드
```ios
S2# show interfaces trunk
```
- 목적: Po1이 트렁크로 나오는지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Fa0/4       on           802.1q         trunking      999
Po1         on           802.1q         trunking      999

Port        Vlans allowed on trunk
Fa0/4       10,20,99,999
Po1         10,20,99,999
```

트렁크 표에 멤버 Fa0/1·Fa0/2 대신 `Po1`이 나온다. 채점은 S2 쪽 `Po1`의 native와 허용 VLAN을 본다.

4. R1에 하위 인터페이스 세 개와 Gi0/1 주소를 넣고(5.2), 세 스위치에 Vlan99 관리 주소와 기본 게이트웨이를 넣는다. R1 Gi0/0 자체에는 `no shutdown`만 넣는다.

**C10-17.** ADMIN 명령 프롬프트
```cmd
C:\> ping 10.20.99.13
C:\> ping 10.20.100.10
```
- 목적: 관리 VLAN 안의 S3와 R1 너머 SRV에 닿는지 본다.

```
Reply from 10.20.99.13: bytes=32 time<1ms TTL=255
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
Request timed out.
Reply from 10.20.100.10: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

S3까지는 VLAN 99 안의 2계층 통신이다. SRV까지는 R1의 Gi0/0.99에서 Gi0/1로 라우팅된다. `TTL=127`이 그 표시이다. S3 관리 주소에 닿으면 VLAN 99가 트렁크와 묶음을 지나간다는 뜻이므로 단계 1~3도 함께 확인된다.

5. R1에 DHCP 풀 두 개를 넣는다. `examples/ch10/C10-12-R1.txt`의 `ip dhcp` 줄을 붙여 넣는다. 지문 5번에 따라 각 서브넷의 `.1`~`.50`을 제외한다. 「확인」 줄과 채점 항목 `제외 범위(첫 임대 .51)`는 첫 임대 주소 `.51`을 본다. 제외 범위를 더 넓게 잡으면 첫 임대가 `.51`이 아니게 되어 이 2점이 실패한다.

**C10-18.** PC-A1 명령 프롬프트
```cmd
C:\> ipconfig /renew
C:\> ping www.hq.nurimarket.example
```
- 목적: DHCP 임대를 새로 받고 게이트웨이·DNS 옵션이 들어왔는지 본다.

```
   Connection-specific DNS Suffix..: hq.nurimarket.example
   IPv4 Address....................: 10.20.10.51
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
...
Pinging www.hq.nurimarket.example [10.20.100.10] with 32 bytes of data:

Reply from 10.20.100.10: bytes=32 time<1ms TTL=127
```

`ipconfig /renew`는 DHCP 임대를 다시 받는 명령이다. PC는 DHCP 서버가 생기는 즉시 임대를 받는다. 풀에 `network`만 넣은 순간에 임대를 받으면 게이트웨이와 DNS가 빈 채로 남는다. 풀을 다 넣은 뒤 PC마다 `/renew`로 옵션을 다시 받는다. 이름으로 ping이 되면 DNS 서버 옵션도 들어왔다.

**C10-19.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip dhcp binding
```
- 목적: 임대한 주소가 `.51`부터인지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.51      0066.8639.C201          --                      Automatic
10.20.10.52      003A.3E4F.7501          --                      Automatic
10.20.20.51      00BA.4C29.8E01          --                      Automatic
```

VLAN 10의 PC 두 대(PC-A1, PC-A2)가 `.51`·`.52`를, VLAN 20의 PC-E1이 `.51`을 받았다.

6. S2·S3의 Fa0/5-15에 포트 보안을 넣는다. `C10-12-S2.txt`·`C10-12-S3.txt`의 `switchport port-security` 네 줄을 붙여 넣는다. sticky 학습은 그 포트로 프레임이 들어와야 주소를 배우므로, 넣은 뒤 PC-A1에서 `ping 10.20.10.1`을 한 번 보낸다.

**C10-20.** S2 콘솔, 특권 EXEC 모드
```ios
S2# show port-security interface FastEthernet0/6
```
- 목적: PC-A1 포트의 포트 보안 상태를 본다.

```
Port Security              : Enabled
Port Status                : Secure-up
Violation Mode             : Restrict
...
Maximum MAC Addresses      : 2
Total MAC Addresses        : 1
Configured MAC Addresses   : 0
Sticky MAC Addresses       : 1
```

`Sticky MAC Addresses : 1`은 PC-A1의 MAC 주소를 배워 running-config에 `switchport port-security mac-address sticky 0066.8639.C201` 줄로 넣었다는 표시이다. 채점의 sticky 항목은 이 줄을 본다.

7. STP를 설정한다. 세 스위치를 Rapid-PVST로 바꾸고 S1을 VLAN 10·20·99의 `root primary`로, S2의 우선순위를 28672로 둔다(6.4). S2·S3의 사용자 포트에 PortFast와 BPDU Guard를 넣는다(6.5). 트렁크와 묶음이 끝난 뒤이므로 STP 출력이 최종 결과이다.

**C10-21.** S3 콘솔, 특권 EXEC 모드
```ios
S3# show spanning-tree vlan 10
```
- 목적: 표 10-4의 막힐 포트(Fa0/4)가 `Altn BLK`인지 본다.

```
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     00be.eae5.5b00
             Cost        19
             Port        3(FastEthernet0/3)
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/3            Root FWD 19        128.3    P2p
Fa0/4            Altn BLK 19        128.4    P2p
Fa0/6            Desg FWD 19        128.6    P2p Edge
```

![화면 10-3](images/ch10/screen-10-03.png)

**화면 10-3.** na-10b를 마친 S3의 `show spanning-tree vlan 10`. S1 쪽 Fa0/3이 루트 포트, S2 쪽 Fa0/4가 `Altn BLK`, PC 포트 Fa0/6이 `Edge`이다.
<!-- 촬영: na-10b 정답 적용 뒤 S3 show spanning-tree vlan 10. shots/ch10.json 10-03 -->

`Root ID`의 우선순위 24586은 `root primary`가 넣은 24576에 VLAN 번호 10을 더한 값이다. S3에서 루트(S1)까지 가는 길은 Fa0/3 직결(비용 19)과 S2를 거치는 Fa0/4(19 + Po1)이다. Fa0/3이 더 싸서 루트 포트가 되었다. Fa0/4 쪽 링크에서는 S2의 브리지 우선순위(28672)가 S3(32768)보다 낮아 S2 쪽 포트가 지정 포트가 되고 S3의 Fa0/4가 막혔다. S2에 28672를 주지 않으면 S2와 S3의 우선순위가 같아져 MAC 주소로 정해진다. 이때 막히는 포트가 S2 쪽으로 옮겨 갈 수 있다(6.3).

**C10-22.** S2 콘솔, 특권 EXEC 모드
```ios
S2# show spanning-tree vlan 20 | include Bridge ID
```
- 목적: S2의 VLAN 20 브리지 우선순위를 본다.

```
  Bridge ID  Priority    28692  (priority 28672 sys-id-ext 20)
```

`priority 28672 sys-id-ext 20`의 합이 28692이다. 「채점」을 누르면 46개 항목이 모두 통과하고 `100 / 100점 (100%)`이 나온다.

#### 결과가 다를 때

- `S1 Po1 LACP 묶음`은 통과하는데 `Po1 트렁크(native 999, 허용 VLAN)`가 실패한다: 트렁크 설정을 멤버 포트에만 넣었다. `interface Port-channel1`에서 다시 넣는다(7.3).
- `PC-E1 → www.hq.nurimarket.example (DNS 옵션)`과 `PC-A1 도메인 이름 옵션`이 실패한다: 풀을 넣기 전에 받은 임대가 남아 있다. PC마다 `ipconfig /renew`를 친다.
- `S2 Fa0/6 sticky 주소 학습`만 실패한다: 포트 보안을 넣은 뒤 PC-A1이 프레임을 보내지 않았다. PC-A1에서 ping을 보낸 뒤 `show running-config | include sticky`에 MAC 주소가 붙은 줄이 생겼는지 본다.
- `S3 Fa0/4 대체 포트(VLAN 10)`가 실패하고 S3의 Fa0/3이 막혔다: S1의 `root primary` VLAN 목록이나 S2의 우선순위를 확인한다. `show spanning-tree vlan 10`의 `Root ID` 주소가 S1의 주소인지 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 `C10-12-S1.txt`·`C10-12-S2.txt`·`C10-12-S3.txt`·`C10-12-R1.txt`를 이 순서로 붙여 넣는다. R1을 마지막에 넣어야 PC가 옵션까지 받은 임대를 받는다.

## 10.4 누리마켓 n1 요구사항 문서

na-10c와 na-10d는 누리마켓 n1(SERIES의 본사 단계)을 요구사항 문서 하나로 처음부터 구축하는 종합 평가이다. 4~9장의 새 랩에서 `HQ-D1`·`HQ-D2`·`HQ-A1`·`HQ-A2`에 조금씩 넣은 설정이 여기서 하나로 합쳐진다. 문서는 두 랩의 「과제」 창에 나뉘어 있고 다음 항목으로 이루어진다.

**표 10-11.** 누리마켓 n1 요구사항 문서의 구성.

| 항목 | 내용 | 평가 | 관련 장 |
|---|---|---|---|
| 목적 | 본사 2개 층 사내망. 부서 VLAN, 이중화된 분배 계층, 무선, 이중 스택 | 두 평가 | 전체 |
| 장비와 케이블 | 분배 L3 스위치 `HQ-D1`·`HQ-D2`, 접근 스위치 `HQ-A1`·`HQ-A2`, 업링크 네 개, 분배 사이 두 가닥 | na-10c | 4, 7장 |
| VLAN·주소 | VLAN 10 SALES, 20 DEV, 30 ADMIN, 40 GUEST, 99 MGMT, 999 NATIVE. 서브넷 `10.20.v.0/24` | na-10c | 3, 4장 |
| 층 스위치 포트 | Fa0/1-6 VLAN 10, Fa0/7-12 VLAN 20, Fa0/13-18 VLAN 30, Fa0/24 VLAN 99, Fa0/19-23 미사용 | na-10c | 4, 6장 |
| 이중화 | 업링크·묶음 트렁크(nonegotiate, native 999), LACP Po1, Rapid-PVST, VLAN별 루트 | na-10c | 4, 6, 7장 |
| 관리 | Vlan99 주소 `HQ-D1 .1`, `HQ-D2 .3`, `HQ-A1 .11`, `HQ-A2 .12`, 기본 게이트웨이 `.1` | na-10c | 1, 5장 |
| 부서 사이 라우팅 | `HQ-D1` SVI `10.20.v.1`(v = 10, 20, 30, 40) | na-10d | 5장 |
| 무선 | WLC1, LAP1·LAP2(Fa0/19), WLAN 직원(WPA2-Enterprise, VLAN 10)·손님(WPA2-PSK, VLAN 40) | na-10d | 8장 |
| IPv6 | VLAN 10·20·30에 `2001:db8:20:v::/64`, 게이트웨이 `fe80::1`, PC SLAAC | na-10d | 9장 |
| 저장 | 바꾼 스위치 모두 저장 | 두 평가 | 1장 |

구성도는 층과 계층으로 나눠 그린다. 도식 10-5는 분배·접근 계층의 스위치 사이 링크, 도식 10-6은 층 스위치의 포트 배정, 도식 10-7은 na-10d에서 더하는 무선 장비와 서버이다.

![도식 10-5](images/ch10/diagram-10-05.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-05.mmd -->

**도식 10-5.** 누리마켓 n1의 분배·접근 계층. 층 스위치의 Gi0/1은 `HQ-D1`, Gi0/2는 `HQ-D2`로 간다.

![도식 10-6](images/ch10/diagram-10-06.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-06.mmd -->

**도식 10-6.** 층 스위치의 포트 배정(`HQ-A1`·`HQ-A2` 공통). Fa0/24에는 1층에 NMS1, 2층에 SRV가 있다. Fa0/19는 na-10c에서 끄고 na-10d에서 LAP용으로 연다.

![도식 10-7](images/ch10/diagram-10-07.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-07.mmd -->

**도식 10-7.** na-10d에서 더하는 무선 장비와 서버. 점선은 무선 연결과 그 WLAN이 나가는 VLAN이다.

학습자는 이 문서로 설계 표를 만들고 두 단계로 나눠 구축한다. 1단계(na-10c)는 2계층 전부와 관리 주소, 2단계(na-10d)는 3계층·무선·IPv6이다. na-10d는 na-10c의 정답을 넣고 저장한 상태에서 시작한다.

## 10.5 2계층 구축과 점검표

na-10c의 문서는 설계 표의 대부분을 표로 준다. 학습자가 계산해야 하는 것은 STP 루트 표이다. 문서의 요구사항 4는 루트·백업 루트 외에 「모든 VLAN에서 분배 스위치 사이 묶음이 전달 상태」, 「층 스위치에서는 백업 루트 쪽 업링크가 막힌다」는 결과를 요구한다. 7.5에서 본 대로 Po1의 기본 비용 12는 층 스위치를 거치는 길(4 + 4 = 8)보다 커서, 루트 매크로만 넣으면 이 결과가 나오지 않는다. 표에 Po1 비용을 미리 적는다.

**표 10-12.** na-10c STP 루트 표.

| VLAN | 루트 | 백업 루트 | 막힐 포트 | 함께 넣을 것 |
|---|---|---|---|---|
| 10, 20, 99 | `HQ-D1` `root primary`(24576) | `HQ-D2` `root secondary`(28672) | `HQ-A1`·`HQ-A2` Gi0/2 `Altn BLK` | 양쪽 Po1 `spanning-tree cost 4`(7.5 표 7-6) |
| 30, 40 | `HQ-D2` `root primary` | `HQ-D1` `root secondary` | `HQ-A1`·`HQ-A2` Gi0/1 `Altn BLK` | 위와 같음 |

구축 순서는 도식 10-2의 2계층 줄을 따른다. 앞 단계 설정이 뒤 단계에서 바뀌는 곳이 두 군데 있다. 첫째, EtherChannel을 만들면 STP가 보는 포트가 멤버 두 개에서 Po1 하나로 바뀌고 비용이 12가 된다. 묶음을 만든 뒤에 Po1에 비용을 준다. 멤버 포트에 준 비용은 쓰이지 않는다(7.5). 둘째, PortFast·BPDU Guard를 전역 기본값(`spanning-tree portfast default`, `spanning-tree portfast bpduguard default`)으로 넣으면 그 순간 액세스로 동작하는 모든 포트에 적용된다. 업링크를 트렁크로 바꾸기 전에 넣으면 업링크도 액세스 포트(`dynamic auto`)라 PortFast가 걸린다. 이 포트가 분배 스위치의 BPDU를 받으면 err-disabled 된다. 시뮬레이터에서 처음 상태의 `HQ-A1`에 두 줄을 넣으면 `%PM-4-ERR_DISABLE: bpduguard error detected on Gi0/1, putting Gi0/1 in err-disable state`가 Gi0/1·Gi0/2에 하나씩 남고 `show interfaces status`에서 두 업링크가 `err-disabled`가 된다. 실제 장비의 전역 PortFast 기본값도 트렁크가 아닌 포트 모두에 적용되므로 같은 일이 생긴다. 전역 기본값은 트렁크를 고정한 뒤에 넣거나, 인터페이스마다 넣는다.

**표 10-13.** 2계층 점검표(na-10c).

| 단계 | 설정할 장비와 내용 | 확인 명령(장비) | 기대 값 |
|---|---|---|---|
| 1. VLAN | 네 스위치 VLAN 여섯 개와 이름 | `show vlan brief`(`HQ-A1`) | 10 SALES ~ 999 NATIVE |
| 2. 액세스·미사용 포트 | 층 스위치 Fa0/1-18·Fa0/24 배정, Fa0/19-23 shutdown | `show vlan brief`, `show interfaces status \| include disabled`(`HQ-A1`) | 표 10-11의 포트 배정, Fa0/19-23 `disabled` |
| 3. 트렁크 | 업링크 양 끝(분배 쪽은 `encapsulation dot1q` 먼저) | `show interfaces trunk`(`HQ-D1`) | Gi0/1·Gi0/2 `on`, native 999, 허용 10,20,30,40,99 |
| 4. EtherChannel | 분배 Fa0/23-24 LACP, Po1 트렁크 | `show etherchannel summary`(`HQ-D1`) | `Po1(SU) LACP`, 멤버 `(P)` |
| 5. STP | 네 스위치 Rapid-PVST, 루트 매크로, Po1 비용 | `show spanning-tree vlan 10`(`HQ-D2`), `vlan 30`(`HQ-A2`) | Po1 `Root FWD`, 층 스위치 백업 쪽 `Altn BLK` |
| 6. 엣지 포트 | 층 스위치 사용자 포트 PortFast·BPDU Guard | `show spanning-tree vlan 10`(`HQ-A1`) | Fa0/1 `P2p Edge` |
| 7. 관리 주소 | 네 스위치 Vlan99, 기본 게이트웨이 | NMS1 ping 네 번 | 네 주소 응답 |
| 8. 저장 | 네 스위치 | 「채점」 | 53/53 |

**표 10-14.** na-10c 채점 항목(검사 48개, 53점).

| 요구사항 | 검사 수 | 점수 | 검사 내용 |
|---|---|---|---|
| 1·2 VLAN과 포트 | 6 | 8 | VLAN 이름, `show vlan brief`의 액세스 포트, `show interfaces status`의 미사용 포트 |
| 3 트렁크와 묶음 | 11 | 12 | `show interfaces trunk`의 native·허용 목록, `Negotiation of Trunking: Off`, Po1 nonegotiate, `show etherchannel summary` |
| 4 STP | 16 | 18 | rstp, VLAN별 루트(`stpRoot`), 백업 루트 우선순위, Po1 `Root FWD`, 층 스위치 `Altn BLK`, `Edge`, BPDU Guard |
| 5 관리 주소 | 4 | 4 | `HQ-D1` Vlan99 `up up`, 나머지 세 대의 관리 주소와 기본 게이트웨이 |
| 확인 | 7 | 7 | 같은 VLAN 층 사이 ping 세 쌍, NMS1 → 관리 주소 네 개 |
| 6 저장 | 4 | 4 | 네 스위치 |

### 실습 10-3. 누리마켓 본사 2계층 구축 (약 60분)

- 목표: 요구사항 문서로 설계 표를 만들고 표 10-13의 순서로 2계층을 구축한다. 채점 53/53점.
- 랩: `NA 10-3 — 누리마켓 본사 2계층 구축(종합 평가 1)`
- 예제: `examples/ch10/`(`C10-23-*.txt` 네 개)

시작 상태에는 네 스위치의 호스트 이름과 PC 일곱 대의 IPv4 주소·게이트웨이만 있다.

1. 네 스위치에 VLAN 여섯 개를 이름과 함께 만든다. 층 스위치 두 대에는 액세스 포트를 배정하고 Fa0/19-23을 끈다(4.1). 사용자 포트의 PortFast·BPDU Guard는 아직 넣지 않는다.

**C10-23.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show vlan brief
```
- 목적: VLAN 이름과 액세스 포트 배정을 본다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/19, Fa0/20, Fa0/21, Fa0/22,
                                                Fa0/23, Gi0/1, Gi0/2
10   SALES                            active    Fa0/1, Fa0/2, Fa0/3, Fa0/4,
                                                Fa0/5, Fa0/6
20   DEV                              active    Fa0/7, Fa0/8, Fa0/9, Fa0/10,
                                                Fa0/11, Fa0/12
30   ADMIN                            active    Fa0/13, Fa0/14, Fa0/15, Fa0/16,
                                                Fa0/17, Fa0/18
40   GUEST                            active
99   MGMT                             active    Fa0/24
999  NATIVE                           active
```

미사용 포트 Fa0/19-23은 VLAN 1에 남는다. 이 랩의 요구사항은 미사용 포트를 끄라고만 하고 주차 VLAN은 요구하지 않는다(na-10b와 다르다). VLAN 40에는 유선 포트가 없다. 손님은 na-10d에서 무선으로만 들어온다.

**C10-24.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show interfaces status | include disabled
```
- 목적: 미사용 포트가 꺼졌는지 본다.

```
Fa0/19                       disabled     1          auto    a-100  10/100BaseTX
Fa0/20                       disabled     1          auto    a-100  10/100BaseTX
Fa0/21                       disabled     1          auto    a-100  10/100BaseTX
Fa0/22                       disabled     1          auto    a-100  10/100BaseTX
Fa0/23                       disabled     1          auto    a-100  10/100BaseTX
```

2. 트렁크를 만들기 전에 STP가 어떻게 보이는지 본다. 구축 순서(10.1)의 근거를 확인하는 단계이다.

**C10-25.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show spanning-tree vlan 10
```
- 목적: 업링크가 트렁크가 아닐 때 VLAN 10의 루트를 본다.

```
VLAN0010
  Spanning tree enabled protocol ieee
  Root ID    Priority    32778
             Address     0052.d552.4900
             This bridge is the root
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p
```

`This bridge is the root`는 `HQ-A1`이 자기를 VLAN 10의 루트로 계산했다는 표시이다. 업링크 Gi0/1·Gi0/2는 아직 VLAN 1의 액세스 포트라 VLAN 10의 BPDU가 지나가지 않는다. VLAN 10의 STP에 들어 있는 포트는 PC10-1이 꽂힌 Fa0/1 하나이다. 이 상태에서 루트 표를 확인하면 모든 스위치가 루트로 보인다. STP 확인은 트렁크와 묶음 뒤로 미룬다. `protocol ieee`는 아직 Rapid-PVST로 바꾸지 않았다는 표시이다.

3. 업링크 네 개의 양 끝을 트렁크로 고정한다. 분배 스위치(L3 스위치)는 `switchport trunk encapsulation dot1q`를 먼저 넣는다(5.3). `switchport nonegotiate`, native 999, 허용 VLAN 다섯 개를 넣는다(4.3, 4.4).

**C10-26.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show interfaces trunk
```
- 목적: 업링크 두 개가 트렁크인지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      999
Gi0/2       on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gi0/1       10,20,30,40,99
Gi0/2       10,20,30,40,99
```

분배 스위치 사이 Fa0/23·Fa0/24는 아직 설정하지 않아 트렁크 표에 없다.

4. 분배 스위치 사이 두 가닥을 LACP로 묶고 Port-channel 1에 트렁크 설정을 넣는다(7.3). 양쪽 모두 `channel-group 1 mode active`로 둔다. Port-channel 1에도 `encapsulation dot1q`부터 넣는다.

**C10-27.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show etherchannel summary | include Po1
HQ-D1# show interfaces trunk | include Po1
```
- 목적: 묶음과 Po1 트렁크를 함께 본다.

```
1      Po1(SU)           LACP     Fa0/23(P) Fa0/24(P)
...
Po1         on           802.1q         trunking      999
Po1         10,20,30,40,99
```

`include Po1`은 트렁크 표의 네 묶음에서 `Po1` 줄만 골라 보인다. 첫 줄이 상태와 native, 둘째 줄이 허용 VLAN이다.

5. 네 스위치를 Rapid-PVST로 바꾸고 분배 스위치에 루트 매크로를 넣는다(6.4, 6.6). Po1 비용은 아직 넣지 않고 결과를 먼저 본다.

**C10-28.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# show spanning-tree vlan 10
```
- 목적: VLAN 10에서 `HQ-D2`의 루트 포트를 본다.

```
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     009a.1e00.a300
             Cost        8
             Port        25(GigabitEthernet0/1)
...
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
Po1              Altn BLK 12        128.65   P2p
```

![화면 10-4](images/ch10/screen-10-04.png)

**화면 10-4.** Po1 비용을 주기 전 `HQ-D2`의 `show spanning-tree vlan 10`. 루트 포트가 Gi0/1(`HQ-A1` 쪽)이고 Po1이 비용 12로 `Altn BLK`이다.
<!-- 촬영: na-10c, Po1 비용만 뺀 정답 적용·저장 뒤 HQ-D2 show spanning-tree vlan 10. shots/ch10.json 10-04 -->

7장 C7-27과 같은 출력이다. 루트 `HQ-D1`까지 `HQ-A1`을 거치는 길(4 + 4 = 8)이 Po1(12)보다 싸다. 표 10-12의 「함께 넣을 것」이 이 결과를 막는 설정이다.

**C10-29.** HQ-D2 콘솔, 특권 EXEC 모드
```ios
HQ-D2# configure terminal
HQ-D2(config)# interface Port-channel1
HQ-D2(config-if)# spanning-tree cost 4
HQ-D2(config-if)# end
HQ-D2# show spanning-tree vlan 10
```
- 목적: Po1에 비용 4를 주고 루트 포트가 Po1로 옮겨 가는지 본다.

```
             Cost        4
             Port        65(Port-channel1)
...
Gi0/1            Desg FWD 4         128.25   P2p
Gi0/2            Desg FWD 4         128.26   P2p
Po1              Root FWD 4         128.65   P2p
```

**C10-30.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# configure terminal
HQ-D1(config)# interface Port-channel1
HQ-D1(config-if)# spanning-tree cost 4
HQ-D1(config-if)# end
HQ-D1# show spanning-tree vlan 30
```
- 목적: 반대편에도 비용을 주고 VLAN 30(루트 `HQ-D2`)에서 `HQ-D1`의 루트 포트를 본다.

```
VLAN0030
  Spanning tree enabled protocol rstp
  Root ID    Priority    24606
             Address     00ee.1329.7800
             Cost        4
             Port        65(Port-channel1)
...
Po1              Root FWD 4         128.65   P2p
```

**C10-31.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show spanning-tree vlan 30
```
- 목적: VLAN 30에서 층 스위치의 백업 루트 쪽 업링크(Gi0/1, `HQ-D1` 쪽)가 막혔는지 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/13           Desg FWD 19        128.13   P2p
Gi0/1            Altn BLK 4         128.25   P2p
Gi0/2            Root FWD 4         128.26   P2p
```

VLAN 30의 루트는 `HQ-D2`이므로 Gi0/2(`HQ-D2` 쪽)가 루트 포트, Gi0/1이 대체 포트이다. Fa0/13에 `Edge`가 없는 것은 PortFast를 아직 넣지 않았기 때문이다.

6. 층 스위치의 사용자 포트(Fa0/1-18, Fa0/24)에 PortFast와 BPDU Guard를 넣는다(6.5). 업링크가 트렁크가 된 뒤이므로 전역 기본값을 써도 업링크에는 걸리지 않는다. 여기서는 인터페이스마다 넣는다.

**C10-32.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show spanning-tree vlan 10
```
- 목적: 엣지 포트 표시와 업링크 역할을 함께 본다.

```
Interface        Role Sts Cost      Prio.Nbr Type
---------------- ---- --- --------- -------- --------------------------------
Fa0/1            Desg FWD 19        128.1    P2p Edge
Gi0/1            Root FWD 4         128.25   P2p
Gi0/2            Altn BLK 4         128.26   P2p
```

C10-25와 비교하면 루트가 `HQ-D1`으로 바뀌었고(`Root ID`가 `HQ-D1`의 주소), Gi0/1이 루트 포트, Gi0/2가 대체 포트, Fa0/1이 `Edge`이다. 표 10-12의 VLAN 10 줄과 맞는다.

7. 네 스위치에 Vlan99 관리 주소를 넣는다. `HQ-D1`을 뺀 세 대에는 `ip default-gateway 10.20.99.1`을 넣는다(1.4). `HQ-D1`의 Vlan99 `10.20.99.1`은 na-10d에서 VLAN 99의 게이트웨이가 된다.

**C10-33.** NMS1 명령 프롬프트
```cmd
C:\> ping 10.20.99.1
C:\> ping 10.20.99.3
C:\> ping 10.20.99.11
C:\> ping 10.20.99.12
```
- 목적: 관리 PC에서 네 스위치의 관리 주소에 닿는지 본다.

```
Reply from 10.20.99.1: bytes=32 time<1ms TTL=255
...
Reply from 10.20.99.3: bytes=32 time<1ms TTL=255
...
Reply from 10.20.99.11: bytes=32 time<1ms TTL=255
...
Reply from 10.20.99.12: bytes=32 time<1ms TTL=255
```

`TTL=255`는 같은 VLAN 안에서 스위치 자신이 응답했다는 표시이다. `HQ-A2`(`.12`)까지 닿으면 NMS1(`HQ-A1` Fa0/24)에서 `HQ-A1` → `HQ-D1` → `HQ-A2`의 트렁크가 VLAN 99를 나른다.

**C10-34.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.10.22
C:\> ping 10.20.20.21
```
- 목적: 같은 VLAN 층 사이는 되고 다른 VLAN 사이는 아직 안 되는지 본다.

```
Reply from 10.20.10.22: bytes=32 time<1ms TTL=128
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
...
Request timed out.
...
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
```

PC10-1 → PC10-2는 VLAN 10 안의 2계층 통신이다. PC20-1은 VLAN 20이고 아직 SVI가 없어 통신되지 않는다. 문서의 「확인」도 이 결과를 정상으로 적는다. 이 시점에 「채점」을 누르면 저장 항목 네 개만 실패해 `49 / 53점 (92.5%)`이 나온다.

8. 네 스위치를 저장한다.

**C10-35.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# copy running-config startup-config
```
- 목적: 설정을 저장한다. `HQ-D2`·`HQ-A1`·`HQ-A2`에서도 같은 명령을 친다.

```
Destination filename [startup-config]?
Building configuration...
[OK]
```

「채점」을 누르면 48개 항목이 모두 통과하고 `53 / 53점 (100%)`이 나온다.

#### 결과가 다를 때

- 채점이 `47 / 53점`이고 STP 항목 네 개(두 VLAN의 Po1 루트 포트, 두 층 스위치의 `Altn BLK`)가 실패한다: Po1 비용이 없다. 10.6의 「채점 결과의 실패 항목에서 원인 찾기」에 이 결과를 읽는 순서를 적었다(화면 10-10).
- 층 스위치의 업링크가 `err-disabled`이다: 업링크를 트렁크로 바꾸기 전에 PortFast·BPDU Guard 전역 기본값을 넣었다. 원인을 없앤 뒤(트렁크 고정) 업링크에서 `shutdown`, `no shutdown`을 친다(6.5).
- `HQ-D1 Po1 협상 끔`이 실패한다: Port-channel 1에 `switchport nonegotiate`가 없다. 묶음을 만든 뒤 Port-channel 1에 트렁크 설정을 넣을 때 빠뜨렸다. `show running-config interface Port-channel1`로 확인한다.
- `HQ-A2 허용 VLAN 10,20,30,40,99`가 실패한다: 업링크 한쪽의 허용 목록에 VLAN 하나가 빠졌다. 채점은 층 스위치 두 업링크의 허용 목록을 줄 단위로 본다.
- NMS1 → `HQ-A2`만 실패한다: `HQ-A2`의 Vlan99에 `no shutdown`이 있는지, `HQ-A2` 업링크의 허용 목록에 99가 있는지 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 `C10-23-HQ-D1.txt`·`C10-23-HQ-D2.txt`·`C10-23-HQ-A1.txt`·`C10-23-HQ-A2.txt`를 붙여 넣는다. 실습 10-4의 랩은 이 끝 상태를 시작 상태로 넣어 두었다.

## 10.6 3계층·무선·IPv6 마무리와 저장

na-10d는 na-10c의 끝 상태에 무선 컨트롤러 WLC1, 경량 AP 두 대, RADIUS 서버 SRV, 노트북 두 대를 더한 상태에서 시작한다. 무선 사용자용 DHCP 풀(`HQ-D1`, VLAN 10·40)과 SRV의 RADIUS 서비스, 노트북의 무선 프로필은 미리 들어 있다. DHCP 서버는 NB 4장, RADIUS 서버 설정은 NH 5장에서 다루기 때문이다.

**표 10-15.** 3계층·무선·IPv6 점검표(na-10d).

| 단계 | 설정할 장비와 내용 | 확인 명령(장비) | 기대 값 |
|---|---|---|---|
| 1. 부서 사이 라우팅 | `HQ-D1` `ip routing`, Vlan10·20·30·40 | `show ip interface brief \| include Vlan`, `show ip route`(`HQ-D1`) | SVI 다섯 개 `up up`, `C` 경로 다섯 개 |
| 2. 무선 유선 구간 | `HQ-D1` Fa0/1 트렁크, 층 스위치 Fa0/19 | `show interfaces trunk`(`HQ-D1`), `show vlan brief`(`HQ-A2`) | Fa0/1 허용 10,40,99, Fa0/19 VLAN 99 |
| 3. 무선 | LAP 두 대, WLC1(설정 창) | WLC1 「AP·클라이언트」, 노트북 `netsh wlan show interfaces`·`ipconfig` | AP 두 대 조인, 노트북 VLAN 10·40 주소 |
| 4. IPv6 | `HQ-D1` `ipv6 unicast-routing`, SVI 세 개, PC SLAAC | `show ipv6 interface brief`(`HQ-D1`), PC `ipv6config` | `FE80::1`과 `2001:DB8:20:v::1`, PC `2001:DB8:20:v:...` |
| 5. 저장 | `HQ-D1`·`HQ-A1`·`HQ-A2` | 「채점」 | 38/38 |

**표 10-16.** na-10d 채점 항목(검사 34개, 38점).

| 요구사항 | 검사 수 | 점수 | 검사 내용 |
|---|---|---|---|
| 1 부서 사이 라우팅 | 5 | 5 | `ip routing`, SVI 네 개 `up up` |
| 2 무선 유선 구간 | 5 | 5 | Fa0/1 native 999·허용 10,40,99, 두 층 Fa0/19 VLAN 99, `HQ-A2` Fa0/19 PortFast·BPDU Guard |
| 3 무선 | 8 | 11 | LAP 두 대 조인, WLAN 두 개의 보안·VLAN, 노트북 두 대의 연결과 AP, DHCP 주소 |
| 4 IPv6 | 7 | 7 | `ipv6 unicast-routing`, SVI 세 개의 링크 로컬·전역 주소, PC 세 대 SLAAC |
| 확인 | 6 | 7 | IPv4 ping 네 쌍, IPv6 ping 두 쌍 |
| 5 저장 | 3 | 3 | `HQ-D1`·`HQ-A1`·`HQ-A2` |

### 실습 10-4. 누리마켓 본사 3계층·무선·IPv6 완성 (약 60분)

- 목표: 2계층이 끝난 본사에 부서 사이 라우팅, 무선, IPv6를 올리고 저장해 n1을 완성한다. 채점 38/38점.
- 랩: `NA 10-4 — 누리마켓 본사 3계층·무선·IPv6 완성(종합 평가 2)`
- 예제: `examples/ch10/`(`C10-37-*.txt` 세 개와 README의 설정 창 값)

1. 시작 상태를 확인한다.

**C10-36.** HQ-D1 콘솔, HQ-A1 콘솔
```ios
HQ-D1> enable
HQ-D1# show ip interface brief | include Vlan
HQ-D1# show running-config | include ip routing|dhcp pool
HQ-A1> enable
HQ-A1# show interfaces status | include Fa0/19
```
- 목적: SVI가 Vlan99 하나뿐인지, `ip routing`이 없는지, LAP 자리 Fa0/19가 꺼져 있는지 본다. 마지막 두 줄은 `HQ-A1` 콘솔에서 친다.

```
Vlan1                  unassigned      YES unset  administratively down down
Vlan99                 10.20.99.1      YES manual up                    up
...
ip dhcp pool WL-STAFF
ip dhcp pool WL-GUEST
...
Fa0/19                       disabled     1          auto    a-100  10/100BaseTX
```

`include ip routing|dhcp pool`의 결과에 `ip routing` 줄이 없다. 미리 넣어 둔 무선용 DHCP 풀 두 개만 보인다. Fa0/19는 na-10c에서 미사용으로 끈 상태로 남아 있다.

2. `HQ-D1`에 `ip routing`을 켜고 Vlan10·20·30·40 SVI에 `10.20.v.1/24`를 준다(5.3).

**C10-37.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ip interface brief | include Vlan
HQ-D1# show ip route | include C
```
- 목적: SVI 상태와 연결 경로를 본다.

```
Vlan10                 10.20.10.1      YES manual up                    up
Vlan20                 10.20.20.1      YES manual up                    up
Vlan30                 10.20.30.1      YES manual up                    up
Vlan40                 10.20.40.1      YES manual up                    up
Vlan99                 10.20.99.1      YES manual up                    up
...
C       10.20.10.0/24 is directly connected, Vlan10
C       10.20.20.0/24 is directly connected, Vlan20
C       10.20.30.0/24 is directly connected, Vlan30
C       10.20.40.0/24 is directly connected, Vlan40
C       10.20.99.0/24 is directly connected, Vlan99
```

SVI가 `up up`이 되려면 그 VLAN의 포트가 `HQ-D1`에서 하나 이상 전달 상태여야 한다(5.3). Vlan40은 유선 포트가 없지만 트렁크(Gi0/1·Gi0/2·Po1)의 허용 목록에 40이 있어 `up`이다. `| include`는 대소문자를 가리므로 대문자 `C`가 든 줄만 남는다. `C` 줄 다섯 개 앞에 코드 설명 첫 줄(`Codes: L - local, C - connected, ...`)이 함께 나온다. 소문자 c만 든 `L`(자기 주소) 줄은 걸러진다. 생략한 줄은 그 코드 설명 줄이다.

**C10-38.** PC10-1 명령 프롬프트
```cmd
C:\> ping 10.20.20.22
```
- 목적: 층과 VLAN이 모두 다른 PC20-2에 닿는지 본다.

```
Request timed out.
Reply from 10.20.20.22: bytes=32 time<1ms TTL=127
...
    Packets: Sent = 4, Received = 3, Lost = 1 (25% loss),
```

C10-34에서 실패하던 VLAN 사이 통신이 된다. `TTL=127`은 `HQ-D1`에서 한 번 라우팅되었다는 표시이다.

3. 무선의 유선 구간을 연다. `HQ-D1` Fa0/1은 트렁크로 고정하고 허용 VLAN을 10,40,99로 줄인다. WLC1의 관리 인터페이스(VLAN 99)와 두 동적 인터페이스(VLAN 10, 40)가 이 트렁크로 나간다(8.5). 층 스위치 Fa0/19는 VLAN 99 액세스 포트로 바꾸고 PortFast·BPDU Guard를 넣은 뒤 `no shutdown`한다.

**C10-39.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show interfaces trunk | include Fa0/1
```
- 목적: WLC1 쪽 트렁크의 native와 허용 VLAN을 본다.

```
Fa0/1       on           802.1q         trunking      999
Fa0/1       10,40,99
```

**C10-40.** HQ-A2 콘솔, 특권 EXEC 모드
```ios
HQ-A2# show vlan brief | include MGMT
HQ-A2# show interfaces status | include Fa0/19
```
- 목적: Fa0/19가 VLAN 99에 들어가 켜졌는지 본다.

```
99   MGMT                             active    Fa0/19, Fa0/24
...
Fa0/19                       connected    99         auto    a-100  10/100BaseTX
```

VLAN 99에 LAP2 자리 Fa0/19와 SRV 자리 Fa0/24가 있다. `connected`이면 LAP2와 링크가 올라왔다.

4. 무선 장비는 장비를 더블클릭해 여는 설정 창에서 구성한다(8.5). 값은 문서의 요구사항 3 표에 있다. 입력 위치는 다음과 같다.

**표 10-17.** 무선 설정 창의 입력 위치.

| 장비 | 탭 | 칸 | 넣을 값 |
|---|---|---|---|
| LAP1·LAP2 | 「설정」 | 주소 방식, IP 주소, 서브넷 마스크, 기본 게이트웨이 | 고정 IP, `10.20.99.21`(LAP2는 `.22`), `255.255.255.0`, `10.20.99.1` |
| LAP1·LAP2 | 「설정」 | 컨트롤러 IP(수동) | `10.20.99.5` |
| WLC1 | 「컨트롤러」 | 관리 인터페이스의 IP 주소, 서브넷 마스크, 기본 게이트웨이, VLAN | `10.20.99.5`, `255.255.255.0`, `10.20.99.1`, `99` |
| WLC1 | 「컨트롤러」 | RADIUS 인증 서버 | `10.20.99.10`, 포트 1812, 문서의 공유 비밀 |
| WLC1 | 「인터페이스」 | 동적 인터페이스 두 줄(이름, VLAN, IP 주소, 마스크, 게이트웨이) | `staff` 10 `10.20.10.5`, `guest` 40 `10.20.40.5`, 게이트웨이 각 VLAN의 `.1` |
| WLC1 | 「WLAN」 | WLAN 두 줄(ID, 프로필, SSID, 보안, 암호, 인터페이스) | `NURI-STAFF` WPA2-Enterprise `staff`, `NURI-GUEST` WPA2-PSK(문서의 암호) `guest` |

탭마다 값을 넣고 「적용」을 누른다. WLAN ID와 프로필 이름은 자유이다. LAP는 컨트롤러 주소를 알아야 WLC1에 조인한다. 조인한 AP가 있어야 노트북이 WLAN에 연결된다. LAP를 먼저 해도 WLC1의 관리 인터페이스가 생기면 그때 조인한다.

![화면 10-5](images/ch10/screen-10-05.png)

**화면 10-5.** 설정을 마친 WLC1의 「AP·클라이언트」 탭. LAP1·LAP2가 수동 지정으로 조인했다. GUEST1은 LAP2를 거쳐 VLAN 40, STAFF1은 LAP1을 거쳐 VLAN 10에 사용자 `kim`으로 연결되었다.
<!-- 촬영: na-10d 정답 적용 뒤 WLC1 AP·클라이언트 탭. shots/ch10.json 10-05 -->

**C10-41.** STAFF1 명령 프롬프트
```cmd
C:\> netsh wlan show interfaces
C:\> ipconfig
```
- 목적: 직원 노트북이 어느 SSID에 어떤 인증으로 연결되었고 어느 VLAN의 주소를 받았는지 본다.

```
    State                  : connected
    SSID                   : NURI-STAFF
...
    Authentication         : WPA2-Enterprise
...
   IPv4 Address....................: 10.20.10.51
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

![화면 10-6](images/ch10/screen-10-06.png)

**화면 10-6.** STAFF1의 `netsh wlan show interfaces`. `NURI-STAFF`에 `WPA2-Enterprise`로 연결되었다.
<!-- 촬영: na-10d 정답 적용 뒤 STAFF1 명령 프롬프트 netsh wlan show interfaces. shots/ch10.json 10-06 -->

`Authentication`이 `WPA2-Enterprise`이면 SRV의 RADIUS가 사용자 `kim`을 인증했다. 주소 `10.20.10.51`은 WLAN `NURI-STAFF`가 동적 인터페이스 `staff`(VLAN 10)로 나가 `HQ-D1`의 `WL-STAFF` 풀에서 받았다. 풀이 `.1`~`.50`을 제외하므로 `.51`부터 임대한다.

**C10-42.** GUEST1 명령 프롬프트, STAFF1 명령 프롬프트
```cmd
C:\> ipconfig
C:\> ping 10.20.40.1
C:\> ping 10.20.99.10
```
- 목적: 손님 노트북의 주소와 게이트웨이, 직원 노트북에서 관리 VLAN의 SRV까지 통신을 본다. 앞의 두 줄은 GUEST1, 마지막 줄은 STAFF1에서 친다.

```
   IPv4 Address....................: 10.20.40.51
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.40.1
...
Reply from 10.20.40.1: bytes=32 time<1ms TTL=255
...
Reply from 10.20.99.10: bytes=32 time<1ms TTL=127
```

GUEST1은 VLAN 40의 주소를 받고 게이트웨이에 닿는다. STAFF1 → SRV는 VLAN 10에서 VLAN 99로 `HQ-D1`을 거친다.

5. IPv6를 올린다. `HQ-D1`에 `ipv6 unicast-routing`을 켜고 Vlan10·20·30에 링크 로컬 `fe80::1`과 전역 주소 `2001:db8:20:v::1/64`를 준다(9.3). VLAN 40·99는 IPv4만 쓴다.

**C10-43.** HQ-D1 콘솔, 특권 EXEC 모드
```ios
HQ-D1# show ipv6 interface brief
```
- 목적: 세 SVI의 IPv6 주소를 본다.

```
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
```

![화면 10-7](images/ch10/screen-10-07.png)

**화면 10-7.** `HQ-D1`의 `show ipv6 interface brief`. Vlan10·20·30에만 IPv6 주소가 있고 Vlan40·99는 `unassigned`이다.
<!-- 촬영: na-10d 정답 적용 뒤 HQ-D1 show ipv6 interface brief. shots/ch10.json 10-07 -->

6. 여섯 부서 PC를 SLAAC로 바꾼다. PC 창의 「데스크톱」 탭에서 「IPv6 자동(SLAAC)」을 고르고 「적용」을 누른다. IPv4 설정은 바꾸지 않는다.

**C10-44.** PC20-2 명령 프롬프트
```cmd
C:\> ipv6config
```
- 목적: SLAAC로 받은 주소와 게이트웨이를 본다.

```
   Autoconfiguration...............: Enabled
   Link-local IPv6 Address.........: FE80::206:95FF:FE45:6601
   IPv6 Address....................: 2001:DB8:20:20:206:95FF:FE45:6601/64
   Default Gateway.................: FE80::1
```

앞 64비트는 `HQ-D1` Vlan20의 접두사 `2001:DB8:20:20::/64`, 뒤 64비트는 PC20-2의 MAC 주소로 만든 EUI-64 값이다. 가운데에 `FF:FE`가 들어간 것이 EUI-64의 표시이다(9.5). 게이트웨이는 RA를 보낸 `HQ-D1`의 링크 로컬 주소 `FE80::1`이다. 이 주소는 PC마다 다르므로 IPv6 ping의 목적지는 상대 PC에서 `ipv6config`로 먼저 확인한다.

**C10-45.** PC10-1 명령 프롬프트
```cmd
C:\> ping 2001:db8:20:20:206:95ff:fe45:6601
```
- 목적: VLAN 10에서 VLAN 20의 PC20-2로 IPv6가 라우팅되는지 본다.

```
Reply from 2001:DB8:20:20:206:95FF:FE45:6601: time<1ms
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

`HQ-D1`은 PC20-2의 MAC 주소를 NDP로 찾는 동안 패킷을 보관하므로 첫 요청부터 응답이 온다(9장 C9-41).

7. 바꾼 스위치를 저장한다. 이 실습에서 설정을 바꾼 스위치는 `HQ-D1`(라우팅, SVI, Fa0/1, IPv6), `HQ-A1`·`HQ-A2`(Fa0/19)의 세 대이다. `HQ-D2`는 바꾸지 않았으므로 na-10c에서 저장한 상태로 남아 있다. 실패 항목을 읽는 연습을 위해 `HQ-D1`과 `HQ-A2`만 먼저 저장하고 채점한다.

**C10-46.** HQ-D1 콘솔, HQ-A2 콘솔
```ios
HQ-D1# copy running-config startup-config
HQ-A2# copy running-config startup-config
```
- 목적: 두 스위치를 저장한다. 둘째 줄은 `HQ-A2` 콘솔에서 친다.

```
Destination filename [startup-config]?
Building configuration...
[OK]
```

「채점」을 누르면 `37 / 38점 (97.4%)`이고 `HQ-A1 설정 저장`이 실패한다.

![화면 10-8](images/ch10/screen-10-08.png)

**화면 10-8.** `HQ-A1`을 저장하지 않고 채점한 결과. 맨 아래 저장 항목 세 개 가운데 `HQ-A1 설정 저장`만 `0/1`이다.
<!-- 촬영: na-10d 정답 적용, HQ-A1 저장 단계만 뺌, 채점, 첫 실패 줄로 스크롤. shots/ch10.json 10-08 -->

### 채점 결과의 실패 항목에서 원인 찾기

채점 결과 창은 항목마다 제목과 점수만 보인다. 실패한 이유는 제목에서 찾는다. 제목에는 장비 이름과 검사 대상(포트, VLAN, 주소, 저장)이 들어 있다. 그 대상을 보는 확인 명령은 표 10-5와 표 10-13·10-15에 있다. 확인 명령을 쳐서 기대 값과 다른 칸을 찾는다. 그 칸을 바꾸는 설정을 해당 장에서 찾아 한 가지만 고친다. 고친 장비는 다시 저장하고 다시 채점한다.

![도식 10-8](images/ch10/diagram-10-08.png)
<!-- 도식 원본: diagrams/ch10/diagram-10-08.mmd -->

**도식 10-8.** 실패 항목에서 원인을 찾아 고치는 순서. 고친 뒤 저장을 빠뜨리면 저장 항목이 새로 실패한다.

**표 10-18.** 실패 항목 제목과 확인 명령.

| 실패 항목 제목(예) | 검사 종류 | 확인 명령(장비) | 볼 칸 | 다시 볼 장 |
|---|---|---|---|---|
| `VLAN 10: HQ-D2 루트 포트 = Po1` | `show` | `show spanning-tree vlan 10`(`HQ-D2`) | `Root ID`의 `Port`, Po1의 `Cost` | 7.5 |
| `HQ-A2 허용 VLAN 10,20,30,40,99` | `show` | `show interfaces trunk`(`HQ-A2`) | `Vlans allowed on trunk` | 4.4 |
| `NMS1 → HQ-A2` | `ping` | NMS1 `ping 10.20.99.12`, `show ip interface brief`(`HQ-A2`) | Vlan99 상태, 트렁크 허용 목록 | 1.4, 4.4 |
| `LAP2가 WLC1에 조인` | `wireless` | `show interfaces status`(`HQ-A2`), LAP2 「설정」 탭 | Fa0/19 `connected`, 컨트롤러 IP | 8.5 |
| `HQ-A1 설정 저장` | `saved` | `show startup-config`와 `show running-config`(`HQ-A1`) | 두 설정에서 다른 줄 | 1.5 |

화면 10-8의 실패는 저장 검사이다. 저장 검사가 실패하면 두 설정의 다른 곳을 찾아 무엇을 저장하지 않았는지 확인한다.

**C10-47.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# show startup-config | section FastEthernet0/19
HQ-A1# show running-config | section FastEthernet0/19
```
- 목적: 이 실습에서 바꾼 Fa0/19가 두 설정에서 어떻게 다른지 본다. `section`은 이름이 맞는 줄과 그 아래 들여 쓴 줄을 함께 보인다.

```
HQ-A1#show startup-config | section FastEthernet0/19
interface FastEthernet0/19
 shutdown
HQ-A1#show running-config | section FastEthernet0/19
interface FastEthernet0/19
 switchport access vlan 99
 switchport mode access
 spanning-tree portfast
 spanning-tree bpduguard enable
```

startup-config에는 na-10c에서 저장한 `shutdown`이 남아 있다. 이대로 `HQ-A1`이 재시작하면 Fa0/19가 다시 꺼져 LAP1이 WLC1에서 떨어지고 직원 무선이 끊긴다. 저장 항목은 이 상황을 잡아내는 검사이다.

**C10-48.** HQ-A1 콘솔, 특권 EXEC 모드
```ios
HQ-A1# copy running-config startup-config
```
- 목적: `HQ-A1`을 저장한다.

```
Destination filename [startup-config]?
Building configuration...
[OK]
```

다시 채점하면 34개 항목이 모두 통과하고 `38 / 38점 (100%)`이 나온다.

![화면 10-9](images/ch10/screen-10-09.png)

**화면 10-9.** na-10d 채점 결과 `38 / 38점 (100%)`. 위에서부터 라우팅, 무선 유선 구간, 무선 항목이 차례로 보인다.
<!-- 촬영: na-10d 정답 적용 뒤 채점. shots/ch10.json 10-09 -->

na-10c의 Po1 비용 누락도 같은 순서로 읽는다. 화면 10-10은 Po1 비용만 빼고 나머지를 모두 마친 뒤의 채점 결과이다.

![화면 10-10](images/ch10/screen-10-10.png)

**화면 10-10.** na-10c에서 Po1 비용만 빠뜨린 채점 결과 `47 / 53점`. 실패한 네 항목이 모두 STP의 포트 역할 검사이다.
<!-- 촬영: na-10c, Po1 비용만 뺀 정답 적용·저장 뒤 채점, 첫 실패 줄로 스크롤. shots/ch10.json 10-10 -->

실패한 네 항목은 두 VLAN의 Po1 루트 포트와 두 층 스위치의 `Altn BLK`이다. 루트 항목(`VLAN 10 루트 = HQ-D1` 등)과 백업 루트 우선순위 항목은 통과했으므로 루트 매크로는 맞다. 실패한 네 항목은 모두 「어느 포트가 루트 포트·대체 포트인가」를 묻는다. 포트 역할은 경로 비용으로 정해지므로 비용을 의심한다. 표 10-18의 첫 줄대로 `HQ-D2`에서 `show spanning-tree vlan 10`을 치면 C10-28(화면 10-4)과 같이 Po1의 `Cost`가 12이다. 7.5로 돌아가 양쪽 Port-channel 1에 `spanning-tree cost 4`를 주고(C10-29·C10-30), 두 분배 스위치를 다시 저장한 뒤 채점하면 53/53이 된다.

#### 결과가 다를 때

- `HQ-D1 Vlan40 10.20.40.1 up/up`이 실패하고 `show ip interface brief`에 Vlan40이 `down`이다: Vlan40의 `no shutdown`을 빠뜨렸거나 트렁크 허용 목록에서 40이 빠졌다.
- LAP 두 대가 조인하지 않는다: `HQ-D1` Fa0/1의 허용 목록에 99가 있는지(C10-39), WLC1 관리 인터페이스의 VLAN이 99인지 본다. WLC1의 관리 주소가 VLAN 99에 있어야 LAP가 닿는다.
- LAP2만 조인하지 않는다: `HQ-A2` Fa0/19가 `disabled`이다. na-10c에서 넣은 `shutdown`을 `no shutdown`으로 지우지 않았다.
- STAFF1이 연결되지 않는다: WLC1 「컨트롤러」 탭의 RADIUS 서버 주소와 공유 비밀을 문서와 비교한다. 노트북 「무선」 탭의 상태 줄이 실패 이유를 보인다.
- PC의 `ipv6config`에 `IPv6 Address`가 없다: 그 PC의 VLAN SVI에 전역 주소가 없거나 `ipv6 unicast-routing`이 없다. `HQ-D1`은 `ipv6 unicast-routing`이 있어야 RA를 보낸다(9.5).

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch10/`의 `C10-37-HQ-D1.txt`·`C10-37-HQ-A1.txt`·`C10-37-HQ-A2.txt`를 붙여 넣는다. 무선 설정 창과 PC의 「IPv6 자동(SLAAC)」은 README의 표대로 넣는다.

### NB로 이어지는 자리

n1은 본사 안에서만 통신한다. 인터넷으로 나가는 경로가 없다. `HQ-D1`이 VLAN 10~40의 유일한 게이트웨이이다. `HQ-D1`이 멈추면 부서 사이 라우팅, 무선 사용자의 DHCP, 관리 VLAN 99의 게이트웨이가 함께 멈춘다. NB 1장은 이 끝 상태에 경계 라우터 `HQ-R1`을 붙이고 분배 스위치와 정적 경로로 잇는다. NB 4장은 지금 `HQ-D1`에 미리 넣어 둔 DHCP 풀을 중앙 DHCP로 옮긴다. NB 7장은 HSRP로 게이트웨이를 이중화한다. 그때 게이트웨이 주소 `.1`은 `HQ-D1`·`HQ-D2`가 함께 쓰는 가상 주소가 된다. `HQ-D1`의 실제 주소는 `.2`, `HQ-D2`는 `.3`으로 옮긴다.

## 10.7 실제 장비와의 차이

- 이 장 고유의 차이는 없다. 1~9장의 차이가 모두 적용된다. 팩 공통 목록은 OUTLINE 6절(STP 즉시 수렴, 부하 분산 없음, 무선 설정 창, SLAAC의 EUI-64 등)에 있다.
- 채점기의 저장 검사는 startup-config와 running-config를 줄 단위로 비교한다(`!` 줄, 빈 줄, 머리 두 줄은 뺀다). 실제 장비에는 이런 검사가 없다. 관리자가 `show archive config differences` 같은 명령으로 비교한다.
- 시뮬레이터의 PC는 DHCP 풀에 `network` 줄이 들어가는 순간 임대를 받는다. 실제 PC는 DHCP 서버를 찾지 못하면 일정 시간 뒤 다시 찾는다. 풀의 옵션을 나중에 넣었으면 어느 쪽이든 `ipconfig /renew`로 다시 받는다.
- 채점 결과 창은 항목의 제목과 점수만 보인다. 실패 이유는 확인 명령으로 직접 찾는다.

## 10.8 정리

- 요구사항 문서는 설정 전에 주소표·VLAN 표·포트 배정표·STP 루트 표로 옮겼다. na-10b 지문으로 표 10-2~10-4를 만들었다. 막혀야 할 포트까지 표에 적어 두어 STP 확인을 한 번에 끝냈다(화면 10-3).
- 구축은 바탕이 되는 VLAN·트렁크를 먼저, 결과가 앞 단계에 따라 달라지는 STP를 뒤에 했다. 트렁크 전에는 층 스위치가 자기를 루트로 계산했고(C10-25), 묶음 뒤에는 Po1 비용 12 때문에 루트 포트가 층 스위치 쪽으로 갔다(화면 10-4). 단계마다 확인 명령을 정한 점검표는 표 10-5·10-13·10-15이다.
- 실기 평가는 배점표를 보고 다른 영역의 바탕이 되는 영역을 먼저, 버려도 다른 영역이 따라 떨어지지 않는 영역을 뒤에 두었다(표 10-6·10-9). na-10b의 DHCP·포트 보안 28점은 NB 4장·NH 2장의 내용이라 예제로 넣었다.
- 저장 검사는 startup-config와 running-config가 한 줄이라도 다르면 실패했다(C10-10). 실패 항목은 제목의 장비·대상에서 확인 명령을 골라 원인을 찾았다. 고친 뒤에는 다시 저장했다(도식 10-8, 표 10-18, C10-47).
- 남긴 기록: 네 랩의 설계 표, 단계별 확인 출력, 실패 항목과 고친 명령(na-10c Po1 비용, na-10d `HQ-A1` 저장).

## 10.9 확인 문제

1. 다음 요구사항으로 VLAN 표와 포트 배정표를 작성하라. 「스위치 SW-F3의 Fa0/1-8은 영업(VLAN 10), Fa0/9-16은 개발(VLAN 20), Fa0/24는 관리(VLAN 99)이다. Fa0/17-23은 쓰지 않는다. Gi0/1은 분배 스위치로 가는 트렁크이고 native는 999, 허용은 10, 20, 99이다. 사용자 포트는 연결 즉시 전달 상태가 되고 스위치가 꽂히면 차단된다.」
2. 구축 순서를 「STP 루트 설정 → 트렁크 설정」으로 하면 루트 설정 직후의 확인 결과가 어떻게 달라질 수 있는가? 그 결과를 보고 설정을 고치면 어떤 문제가 생기는가?
3. 채점 결과에 「S3 트렁크 native VLAN 999」가 실패했다. S3의 `show interfaces trunk`에 `Fa0/3       on           802.1q         trunking      1`이 보인다. 고칠 장비와 명령은 무엇인가?
4. 실기 평가에서 설정을 모두 마친 뒤 마지막 1분에 해야 할 일과 그 확인 방법은?
5. 누리마켓 n1에서 `HQ-D1`이 고장 나면 어떤 기능이 멈추는가? NB 7장에서 이것을 어떻게 보완할지 예상해 쓰라.

### 답

1. VLAN 표: 10 영업, 20 개발, 99 관리, 999 native 전용(사용자 없음). 포트 배정표: Fa0/1-8 액세스 VLAN 10, Fa0/9-16 액세스 VLAN 20, Fa0/24 액세스 VLAN 99, 셋 모두 PortFast·BPDU Guard. Fa0/17-23 shutdown. Gi0/1 트렁크 고정, native 999, 허용 10,20,99. 요구사항에 DTP 조건이 없으면 표에 「미정」으로 적고 확인한다.
2. 트렁크가 없으면 그 VLAN의 BPDU가 스위치 사이를 지나가지 않아 각 스위치가 자기를 그 VLAN의 루트로 보인다(C10-25의 `This bridge is the root`). 루트를 넣은 분배 스위치도 루트로 보이므로 설정이 맞았다고 판단하기 쉽다. 층 스위치가 루트로 보이는 것을 고치려고 우선순위를 바꾸면 트렁크가 올라온 뒤 루트가 엉뚱한 스위치로 갈 수 있다. STP 확인은 트렁크·묶음 뒤에 한다.
3. S3 Fa0/3의 native가 1이다. S3에서 `interface FastEthernet0/3` → `switchport trunk native vlan 999`를 넣는다. 상대인 S1 Fa0/3의 native도 999인지 확인한다. 평가에 저장 항목이 있으면 저장한다.
4. 설정을 바꾼 모든 장비에서 `copy running-config startup-config`를 다시 친다. 「채점」을 눌러 저장 항목이 모두 통과하는지 보거나, 장비마다 `show startup-config | include <마지막에 바꾼 줄>`로 마지막 변경이 startup-config에 있는지 확인한다.
5. 부서 VLAN 10~40 사이 라우팅, 관리 VLAN 99의 게이트웨이(층 스위치 관리 주소로 다른 VLAN에서 접속), 무선 사용자의 DHCP 임대(풀이 `HQ-D1`에 있다)가 멈춘다. 2계층은 `HQ-D2`가 VLAN 10·20·99의 루트를 이어받아 같은 VLAN 안의 통신은 남는다. NB 7장은 HSRP로 `HQ-D1`·`HQ-D2`가 가상 게이트웨이 `.1`을 함께 맡게 해, `HQ-D1`이 멈추면 `HQ-D2`가 게이트웨이를 이어받게 할 것으로 예상한다.

## 참고 자료

- [1] Cisco Networking Academy(실기 평가 형식 참고. 지문·주소는 새로 썼다). https://www.netacad.com/
- [2] Cisco, Layer 2 Configuration Guide, Cisco IOS Release 15.2(2)E (Catalyst 2960-X Switch), "Configuring EtherChannels". https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_0100.html
- [3] Cisco, Layer 2 Configuration Guide, Cisco IOS Release 15.2(2)E (Catalyst 2960-X Switch), "Configuring Spanning Tree Protocol". https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_01.html
- [4] RFC 4862, IPv6 Stateless Address Autoconfiguration. https://www.rfc-editor.org/rfc/rfc4862
- [5] 1~9장의 참고 자료.

이 장의 끝 상태(na-10d 채점 100%, 세 스위치 저장)가 NB 1장의 출발점이다. NB 1장은 여기에 경계 라우터 `HQ-R1`을 더해 시작한다.

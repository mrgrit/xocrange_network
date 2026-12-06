# 9장. IP 전화와 음성 VLAN

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim f54eb5b). 화면 촬영 반영.

누리마켓 본사 영업팀 책상에 IP 전화기 3대를 놓는다. 책상마다 벽의 랜 포트는 하나뿐이어서 PC는 전화기 뒷면의 PC 포트에 꽂고, 전화기의 다른 포트를 벽의 포트에 꽂는다. 전화기는 전원 어댑터 없이 이 케이블로 전원을 받아야 하고, 음성은 PC의 데이터와 다른 VLAN으로 다녀야 한다. 통화 서버는 본사 라우터 CME가 맡는다. 전화기와 PC가 케이블 하나를 나눠 쓸 때 두 트래픽을 어떻게 가르고, 전화기는 전원·주소·설정 파일·내선 번호를 어떤 순서로 받아 통화할 수 있게 되는가?

## 학습 목표

1. 전화기의 Switch 포트에 들어온 프레임 가운데 전화기의 것은 음성 VLAN 태그를 달고 PC의 것은 태그 없이 데이터 VLAN으로 간다는 것을 MAC 주소 표와 시뮬레이션 이벤트로 확인한다.
2. PoE, CDP, 음성 VLAN의 역할을 설명하고 `switchport voice vlan`과 `mls qos trust device cisco-phone`을 설정한다.
3. 전화기 등록의 다섯 단계(전원 → CDP로 음성 VLAN → DHCP와 옵션 150 → TFTP 설정 파일 → SCCP 등록)를 순서대로 쓰고 단계마다 확인할 명령을 짝짓는다.
4. CME의 `telephony-service`, `ephone-dn`, `auto assign`을 설정하고 `show ephone registered`로 등록과 내선 번호를 확인한다.
5. 등록되지 않은 전화기의 원인을 등록 단계를 따라 하나씩 좁혀 찾고, 하나를 고칠 때마다 다음 단계의 결과를 확인한다.

![도식 9-1](images/ch09/diagram-09-01.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-01.mmd -->

**도식 9-1.** 9장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·스위치 창의 콘솔, 전화기 창의 「전화기」 탭, PC 창의 「명령 프롬프트」 탭, 상단 「시뮬레이션」 단추와 오른쪽 이벤트 창 |
| 선행 조건 | NA 4장(4.1의 액세스 포트, 4.2의 802.1Q 태그와 트렁크, 4.4의 CDP 언급), NA 5장(5.2의 라우터 하위 인터페이스), NB 4장(4.2의 DHCP 풀과 옵션, 4.3의 일찍 받은 임대) |
| 실습 랩 | `NB 9-1 — 음성 VLAN과 CME 전화기 등록`(nb-09a-voip-cucme, 9.1~9.6과 실습 9-1), `NB 9-2 — 등록되지 않은 전화기`(nb-09b-phone-registration-ts, 실습 9-2) |
| 완료 기준 | nb-09a에서 Phone1~3이 1001~1003으로 등록되고 전화기 창의 통화가 「연결됨」, PC1·PC2가 `10.20.10.0/24` 주소를 받고 채점 26/26점. nb-09b에서 고장 세 곳을 하나씩 고친 뒤 `show ephone summary`에 `Registered 3`, 채점 26/26점(각 100%, 18항목) |
| 남길 기록 | 전화기 창 상태 칸의 변화(표 9-6), SW1 `show mac address-table`의 Fa0/1 두 줄(C9-33), nb-09b에서 전화기별로 멈춘 단계와 조치(표 9-10) |
| 원상복구 | 두 랩 모두 랩 다시 불러오기. 누리마켓 망(8장 nb-08b의 끝 상태)은 이 장에서 바꾸지 않는다 |

## 9.1 케이블 하나에 전화기와 PC

IP 전화기는 음성을 IP 패킷에 실어 보내는 전화기이다. Cisco IP 전화기에는 이더넷 포트가 두 개 있다. 한쪽(NetSim 표기 `Switch`)은 스위치에 꽂고, 다른 쪽(`PC`)에는 PC를 꽂는다. 전화기 안에는 이 두 포트와 전화기 자신을 잇는 작은 3포트 스위치가 있어서, PC가 보낸 프레임은 전화기를 지나 스위치로 가고 전화기 자신의 프레임도 같은 케이블로 나간다. 책상마다 케이블을 하나만 깔아도 PC와 전화기를 모두 쓸 수 있다.

같은 케이블을 쓰더라도 음성과 데이터는 VLAN을 나눈다. 음성 패킷은 지연과 손실에 민감하므로 PC의 대용량 전송과 같은 브로드캐스트 도메인에 두지 않고 따로 우선순위를 준다. 주소 대역도 따로 두면 통화 서버와 방화벽 규칙을 음성 대역 하나로 관리할 수 있다. 누리마켓의 주소 계획은 영업 VLAN 10(`10.20.10.0/24`)과 음성 VLAN 50(`10.20.50.0/24`)을 쓴다.

스위치 포트 하나가 두 VLAN을 나르는 방법이 음성 VLAN(voice VLAN)이다. 음성 VLAN은 액세스 포트에 데이터 VLAN과 함께 지정하는 두 번째 VLAN이다. 스위치는 전화기에게 음성 VLAN 번호를 알려 주고(9.2의 CDP), 전화기는 자기 프레임에 그 번호의 802.1Q 태그를 달아 보낸다. PC는 태그를 모르므로 태그 없이 보내고, 스위치는 태그 없는 프레임을 그 포트의 액세스 VLAN(데이터 VLAN)으로 처리한다.

NA 4장 4.2의 트렁크도 여러 VLAN을 태그로 나른다. 음성 VLAN 포트와 트렁크를 비교하면 표 9-1과 같다.

**표 9-1.** 음성 VLAN을 넣은 액세스 포트와 트렁크.

| 항목 | 음성 VLAN을 넣은 액세스 포트 | 트렁크 |
|---|---|---|
| 포트 모드 | `switchport mode access` | `switchport mode trunk` |
| 나르는 VLAN | 데이터 VLAN 하나(태그 없음) + 음성 VLAN 하나(태그) | 허용 목록의 VLAN 전부(native VLAN만 태그 없음) |
| 상대 장비 | IP 전화기(뒤에 PC) | 스위치, 라우터 하위 인터페이스 |
| 태그 번호를 상대에게 알리는 방법 | CDP의 음성 VLAN 알림(9.2) | 양쪽에 같은 허용 목록을 설정 |
| DTP 협상 | 하지 않음 | 할 수 있음(NA 4.3) |

![도식 9-2](images/ch09/diagram-09-02.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-02.mmd -->

**도식 9-2.** 전화기 하나를 지나는 두 트래픽. SW1 Fa0/1에는 PC1의 태그 없는 프레임과 Phone1의 VLAN 50 태그 프레임이 함께 들어온다. SW1은 두 VLAN을 트렁크로 CME의 하위 인터페이스까지 나른다.

### 시뮬레이터에서 직접 확인: 설정 전의 전화기

NetSim 상단의 「실습」에서 `NB 9-1 — 음성 VLAN과 CME 전화기 등록`을 연다. 라우터 CME의 Gi0/0이 SW1의 Gi0/1에 연결되어 있고, SW1의 Fa0/1~Fa0/3에 Phone1~3이, Phone1·Phone2의 PC 포트에 PC1·PC2가 연결되어 있다(도식 9-3). CME에는 하위 인터페이스 Gi0/0.10(`10.20.10.1`)과 Gi0/0.50(`10.20.50.1`)이 이미 있고, SW1은 VLAN을 만들지 않은 공장 설정이다.

![도식 9-3](images/ch09/diagram-09-03.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-03.mmd -->

**도식 9-3.** nb-09a 구성. CME는 통화 서버이자 DHCP 서버이고, 두 VLAN의 게이트웨이이다.

캔버스에서 Phone1 아이콘을 두 번 눌러 전화기 창을 연다. 왼쪽은 전화기 앞면(화면, 번호 칸, 숫자 단추, 「통화」·「끊기」)이고 오른쪽은 상태 칸이다.

![화면 9-1](images/ch09/screen-09-01.png)

**화면 9-1.** 설정 전 Phone1의 전화기 창. 상태 칸이 「등록 안 됨 (IP 주소 없음 (DHCP 확인))」이고 IP 주소가 `169.254.3.135`이다.
<!-- 촬영: nb-09a 시작 상태, Phone1 창 「전화기」 탭. shots/ch09.json 09-01 -->

상태 칸은 전화기가 어디까지 진행했는지 보인다. 이 장에서 계속 쓰는 칸은 다음과 같다.

**표 9-2.** 전화기 창의 상태 칸.

| 칸 | 뜻 | 화면 9-1의 값 |
|---|---|---|
| 상태 | 등록 여부와, 등록되지 않았으면 멈춘 이유 | 등록 안 됨 (IP 주소 없음 (DHCP 확인)) |
| 내선 번호 | CME가 붙여 준 번호(단추 번호: 내선) | — |
| IP 주소 | 전화기가 받은 주소 | `169.254.3.135`(APIPA, NB 4.3) |
| TFTP 서버 | 설정 파일을 받을 서버. DHCP 옵션 150에서 온다 | — |
| CUCME | 등록한 통화 서버 | — |
| 음성 VLAN | 스위치가 알려 준 음성 VLAN 번호 | 없음 (태그 없이 동작) |
| 전원 | 전원을 어디서 받는지 | PoE (스위치 포트) |
| MAC | 전화기의 MAC 주소 | `0002.717d.5e01` |

전화기는 DHCP 서버를 찾지 못해 `169.254.0.0/16`의 주소를 스스로 붙였다. 음성 VLAN이 「없음」이므로 지금은 태그 없이 PC와 같은 VLAN(SW1의 VLAN 1)에서 동작한다. 뒤의 PC1도 같다.

**C9-01.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
```
- 목적: 전화기 뒤의 PC1이 주소를 받았는지 본다.

```
FastEthernet0 Connection:(default port)

   Connection-specific DNS Suffix..: 
   IPv4 Address....................: 169.254.178.206
   Subnet Mask.....................: 255.255.0.0
   Default Gateway.................: 0.0.0.0
```

PC1도 APIPA 주소이다. 전화기를 지나 SW1까지는 연결되었지만 VLAN 1에는 DHCP 서버가 없다.

**C9-02.** SW1 콘솔
```ios
SW1> enable
SW1# show interfaces FastEthernet0/1 switchport
```
- 목적: 전화기가 꽂힌 포트의 VLAN 설정을 본다.

```
Name: Fa0/1
Switchport: Enabled
Administrative Mode: dynamic auto
Operational Mode: static access
...
Access Mode VLAN: 1 (default)
Trunking Native Mode VLAN: 1 (default)
Voice VLAN: none
```

`Administrative Mode: dynamic auto`는 공장 설정이다(NA 4.3). `Access Mode VLAN`이 데이터 VLAN이고 `Voice VLAN`이 음성 VLAN이다. 음성 VLAN이 `none`이므로 이 포트는 VLAN 1 하나만 나른다. 9.3에서 이 두 줄을 10과 50으로 바꾼다.

## 9.2 전원과 이웃 알림: PoE와 CDP

### PoE

PoE(Power over Ethernet)는 스위치 포트가 이더넷 케이블로 상대 장비에 전원을 보내는 기술이다. 전원을 주는 쪽을 PSE(Power Sourcing Equipment, 여기서는 SW1), 받는 쪽을 PD(Powered Device, 여기서는 전화기)라 한다. IEEE 802.3af는 포트당 PSE 출력 15.4W까지, 802.3at는 30W까지 정한다[1]. PSE는 케이블 끝에 PD가 있는지 먼저 검사(detection)한 뒤에만 전원을 보내므로, PoE 포트에 PC를 꽂아도 PC에는 전원이 가지 않는다. PoE 덕분에 전화기는 책상에 전원 어댑터 없이 놓이고, 스위치에 무정전 전원 장치를 두면 정전 때도 전화가 된다.

Cisco 스위치의 PoE 포트는 기본값이 `power inline auto`(PD를 찾으면 전원을 줌)이다. `power inline never`는 그 포트의 PoE를 끈다.

**C9-03.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show power inline
```
- 목적: 포트별로 전원을 보내는지, 얼마나 쓰는지 본다.

```
Available:370.0(w)  Used:18.9(w)  Remaining:351.1(w)

Interface Admin  Oper       Power   Device              Class Max
                           (Watts)                            
--------- ------ ---------- ------- ------------------- ----- ----
Fa0/1     auto   on         6.3     IP Phone 7960       n/a   15.4
Fa0/2     auto   on         6.3     IP Phone 7960       n/a   15.4
Fa0/3     auto   on         6.3     IP Phone 7960       n/a   15.4
Fa0/4     auto   off        0.0     n/a                 n/a   15.4
...
Fa0/24    auto   off        0.0     n/a                 n/a   15.4
```

![화면 9-2](images/ch09/screen-09-02.png)

**화면 9-2.** SW1의 `show power inline`. 전화기가 꽂힌 Fa0/1~Fa0/3만 `on`이다.
<!-- 촬영: nb-09a 시작 상태, SW1 콘솔 enable 뒤 show power inline. shots/ch09.json 09-02 -->

첫 줄은 스위치 전체의 PoE 예산이다. `Available`은 스위치가 줄 수 있는 총 전력, `Used`는 지금 쓰는 전력, `Remaining`은 남은 전력이다. 전화기 3대가 6.3W씩 18.9W를 쓴다. 포트 줄의 칸은 표 9-3처럼 읽는다.

**표 9-3.** `show power inline`의 칸.

| 칸 | 뜻 | Fa0/1의 값 |
|---|---|---|
| `Admin` | 설정 값(`auto`, `never`) | `auto` |
| `Oper` | 지금 전원을 보내는지(`on`, `off`) | `on` |
| `Power` | 지금 보내는 전력(W) | `6.3` |
| `Device` | 찾은 PD의 종류 | `IP Phone 7960` |
| `Class` | 802.3af·at의 전력 등급 | `n/a` |
| `Max` | 이 포트가 줄 수 있는 최대 전력(W) | `15.4` |

빈 포트 Fa0/4~Fa0/24는 `Admin`이 `auto`이지만 PD가 없어 `Oper`가 `off`이다. 전화기가 켜지지 않으면 그 포트의 `Admin`과 `Oper`를 먼저 본다. 9.7의 고장 하나가 이 칸에서 드러난다.

### CDP

CDP(Cisco Discovery Protocol)는 Cisco 장비가 직접 연결된 옆 장비에게 자기 이름, 모델, 포트, 주소를 알리는 2계층 프로토콜이다. NA 4장 4.4에서 native VLAN 불일치 로그를 남긴 것도 CDP이다. CDP 메시지는 라우터를 넘지 않으므로 직접 연결된 이웃만 보인다. CDP 일반은 NF 5장에서 다룬다.

**C9-04.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show cdp neighbors
```
- 목적: SW1이 CDP로 알게 된 이웃을 본다.

```
Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge
                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone
Device ID    Local Intrfce   Holdtme    Capability   Platform    Port ID
SEP0002717D5E01  Fa0/1       163        H P M        IP Phone    Port 1
SEP00B2CCF56F01  Fa0/2       163        H P M        IP Phone    Port 1
SEP006EEEE2F801  Fa0/3       163        H P M        IP Phone    Port 1
CME          Gi0/1           171        R            ISR         Gi0/0

Total cdp entries displayed : 4
```

![화면 9-3](images/ch09/screen-09-03.png)

**화면 9-3.** SW1의 `show cdp neighbors`. 전화기 3대와 CME가 보인다.
<!-- 촬영: nb-09a 시작 상태, SW1 콘솔 enable 뒤 show cdp neighbors. shots/ch09.json 09-03 -->

`Device ID`는 이웃의 이름이다. Cisco IP 전화기의 이름은 `SEP`와 MAC 주소 12자리로 이루어진다. `SEP0002717D5E01`은 MAC `0002.717d.5e01`, 곧 화면 9-1의 Phone1이다. `Local Intrfce`는 SW1 쪽 포트, `Port ID`는 이웃 쪽 포트이다. 전화기의 `Port 1`은 Switch 포트이다. `Capability`의 `H P M`은 호스트, 전화기, 2포트 MAC 중계(뒤에 PC를 꽂는 포트가 있음)를 뜻한다. `Holdtme`은 이웃의 정보를 지우기까지 남은 초이다.

**C9-05.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show cdp neighbors detail
```
- 목적: 전화기가 알린 자세한 정보를 본다. 출력이 길어 Phone1 묶음만 싣는다.

```
Device ID: SEP0002717D5E01
Entry address(es): 
  IP address : 169.254.3.135
Platform: Cisco IP Phone 7960,  Capabilities: Host Phone Two-port Mac Relay
Interface: FastEthernet0/1,  Port ID (outgoing port): Port 1
Holdtime: 163

Version :
P0030801SR02

advertisement version: 2
Native VLAN: 1
Voice VLAN: none
...
```

`IP address`가 화면 9-1의 APIPA 주소와 같다. 마지막 두 줄은 이 포트에서 전화기가 태그 없이 쓰는 VLAN(`Native VLAN`)과 태그를 달아 쓰는 VLAN(`Voice VLAN`)이다. 지금은 음성 VLAN이 없다.

CDP는 이웃 정보를 보이는 데서 그치지 않는다. 음성 VLAN을 넣은 포트에서 스위치는 CDP 메시지에 음성 VLAN 번호를 실어 전화기에 보낸다. 전화기는 이 번호를 받은 뒤부터 자기 프레임에 그 번호의 태그를 단다. 이것이 CDP의 음성 VLAN 알림이다. 포트에서 CDP를 끄면 번호가 전달되지 않아 전화기는 태그 없이 데이터 VLAN에서 동작한다. 9.4에서 이것을 시험한다. Cisco가 아닌 전화기는 같은 정보를 표준 프로토콜 LLDP-MED로 받는다.

#### 원상복구

9.3의 실습 9-1로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 9.3 음성 VLAN과 CoS 신뢰 설정

음성 VLAN은 액세스 포트에 두 줄로 넣는다. `switchport access vlan 10`이 데이터 VLAN, `switchport voice vlan 50`이 음성 VLAN이다. 포트는 `switchport mode access`로 액세스 포트로 고정한다. 음성 VLAN을 넣어도 포트는 액세스 포트이고 트렁크가 되지 않는다.

음성 VLAN 프레임에 다는 802.1Q 태그에는 VLAN 번호 말고도 우선순위 칸이 있다(도식 9-4). NA 4장 4.2에서 본 태그의 PCP(Priority Code Point) 3비트이고, 이 값을 CoS(Class of Service)라고도 부른다. 0~7의 여덟 단계이며 클수록 먼저 보낼 트래픽이다. Cisco IP 전화기는 음성 프레임에 CoS 5를 넣는다. 스위치는 CoS를 보고 포트의 출력 대기열을 고를 수 있다.

![도식 9-4](images/ch09/diagram-09-04.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-04.mmd -->

**도식 9-4.** 802.1Q 태그 안의 CoS 위치. 태그 32비트 가운데 TPID 다음의 3비트이다[2].

스위치는 CoS를 누가 넣었는지 알 수 없다. PC 사용자가 자기 프레임에 CoS 5를 넣으면 음성과 같은 대우를 받는다. 그래서 스위치는 어디서 온 CoS를 믿을지 경계를 정한다. 이 경계를 신뢰 경계(trust boundary)라 한다. Cisco 스위치에서 QoS를 켜면(`mls qos`) 모든 포트가 기본으로 믿지 않음 상태가 되어 들어온 CoS를 0으로 다시 쓴다. `mls qos trust cos`는 그 포트로 들어온 CoS를 믿는다. 여기에 `mls qos trust device cisco-phone`을 더하면 CDP로 Cisco IP 전화기를 찾았을 때만 믿는다. 전화기를 빼고 그 자리에 PC를 꽂으면 신뢰가 풀린다. 신뢰 경계가 전화기에 있게 된다.

NetSim은 이 설정을 받아 저장하고 `show mls qos interface`에 상태를 보이지만, 음질이나 대기열에는 반영하지 않는다. 실습에서는 설정과 상태 칸을 확인하는 데까지 한다.

### 실습 9-1. 음성 VLAN과 CME 전화기 등록 (약 45분)

- 목표: SW1에 음성 VLAN과 CoS 신뢰를 넣고, CME에 DHCP 풀과 통화 서버를 설정해 Phone1~3이 1001~1003으로 등록되고 서로 통화되게 한다. PC1·PC2는 데이터 VLAN 주소를 받는다. 9.3~9.6에 걸쳐 이어서 한다.
- 랩: `NB 9-1 — 음성 VLAN과 CME 전화기 등록`(9.1에서 연 랩).
- 예제: `examples/ch09/`

1. SW1에 VLAN 두 개를 만들고 CME 쪽 포트를 트렁크로 고정한다.

**C9-06.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# vlan 10
SW1(config-vlan)# name SALES
SW1(config-vlan)# vlan 50
SW1(config-vlan)# name VOICE
SW1(config-vlan)# exit
SW1(config)# interface GigabitEthernet0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# end
```
- 목적: 영업 VLAN 10(SALES)과 음성 VLAN 50(VOICE)을 만들고, CME의 하위 인터페이스로 가는 Gi0/1을 트렁크로 고정한다(NA 5.2의 router-on-a-stick).

**C9-07.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show interfaces trunk
```
- 목적: 트렁크가 두 VLAN을 나르는지 본다.

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1
...
Port        Vlans allowed and active in management domain
Gi0/1       1,10,50
```

Gi0/1이 `trunking`이고 VLAN 10과 50이 활성 목록에 있다(NA 4.2의 표 4-3).

2. 전화기가 꽂힌 세 포트에 데이터 VLAN과 음성 VLAN을 넣는다.

**C9-08.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface range FastEthernet0/1 - 3
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# switchport voice vlan 50
SW1(config-if-range)# end
```
- 목적: Fa0/1~Fa0/3을 액세스 포트로 고정하고 데이터 VLAN 10, 음성 VLAN 50을 지정한다. `interface range`는 여러 포트에 같은 줄을 한 번에 넣고, 프롬프트가 `(config-if-range)#`로 바뀐다.

**C9-09.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show interfaces FastEthernet0/1 switchport
```
- 목적: C9-02와 비교한다.

```
Name: Fa0/1
Switchport: Enabled
Administrative Mode: static access
Operational Mode: static access
...
Negotiation of Trunking: Off
Access Mode VLAN: 10 (SALES)
Trunking Native Mode VLAN: 1 (default)
Voice VLAN: 50 (VOICE)
```

`Administrative Mode`가 `static access`, `Access Mode VLAN`이 10, `Voice VLAN`이 50이다. `Negotiation of Trunking: Off`는 DTP 협상을 하지 않는다는 뜻이다.

**C9-10.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show vlan brief
```
- 목적: VLAN별 포트 목록을 본다.

```
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/4, Fa0/5, Fa0/6, Fa0/7,
...
10   SALES                            active    Fa0/1, Fa0/2, Fa0/3
50   VOICE                            active    
```

Fa0/1~Fa0/3은 VLAN 10 줄에만 나오고 VLAN 50 줄은 비어 있다. NetSim의 `show vlan brief`는 포트를 데이터 VLAN 줄에만 보인다. NA 4장 4.7에 적은 대로 실제 장비가 음성 VLAN 줄에도 포트를 보이는지는 Cisco 문서로 확인하지 못했다. 음성 VLAN은 C9-09의 `Voice VLAN` 줄로 확인한다.

**C9-11.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show cdp neighbors detail
```
- 목적: 전화기 쪽에 음성 VLAN이 알려졌는지 본다. Phone1 묶음만 싣는다.

```
Device ID: SEP0002717D5E01
Entry address(es): 
  IP address : 169.254.3.135
...
Native VLAN: 10
Voice VLAN: 50
```

C9-05에서 `1`, `none`이던 두 줄이 `10`, `50`으로 바뀌었다. Phone1의 전화기 창을 다시 보면 「음성 VLAN」 칸이 `50`이다. 전화기는 이제 자기 프레임에 VLAN 50 태그를 단다. 주소는 아직 APIPA이다. VLAN 50에 DHCP 서버가 없기 때문이다(9.4).

3. CoS 신뢰를 넣기 전의 상태를 본다.

**C9-12.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show mls qos
SW1# show mls qos interface FastEthernet0/1
```
- 목적: QoS 전역 상태와 Fa0/1의 신뢰 상태를 본다.

```
QoS is disabled
QoS ip packet dscp rewrite is enabled
SW1#show mls qos interface FastEthernet0/1
FastEthernet0/1
trust state: not trusted
trust mode: not trusted
...
Trust device: none
```

4. QoS를 켜고 전화기 포트에 조건부 신뢰를 넣는다.

**C9-13.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# mls qos
SW1(config)# interface range FastEthernet0/1 - 3
SW1(config-if-range)# mls qos trust cos
SW1(config-if-range)# mls qos trust device cisco-phone
SW1(config-if-range)# end
```
- 목적: 스위치 전체의 QoS를 켜고, 세 포트가 CoS를 믿되 Cisco IP 전화기를 찾았을 때만 믿게 한다.

`mls qos trust cos`가 무엇을 믿을지(CoS)를 정하고, `mls qos trust device cisco-phone`이 언제 믿을지(전화기가 있을 때)를 정한다. 뒤의 줄만 넣으면 믿을 대상이 없어 신뢰가 적용되지 않는다.

**C9-14.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show mls qos
SW1# show mls qos interface FastEthernet0/1
SW1# show mls qos interface FastEthernet0/4
```
- 목적: 전화기가 있는 포트와 빈 포트의 신뢰 상태를 비교한다.

```
QoS is enabled
QoS ip packet dscp rewrite is enabled
SW1#show mls qos interface FastEthernet0/1
FastEthernet0/1
trust state: trust cos
trust mode: trust cos
trust enabled flag: ena
...
Trust device: cisco-phone
...
SW1#show mls qos interface FastEthernet0/4
FastEthernet0/4
trust state: not trusted
trust mode: not trusted
```

Fa0/1의 `trust mode`는 설정 값, `trust state`는 지금 적용된 상태이다. 둘 다 `trust cos`이고 `Trust device: cisco-phone`이다. 신뢰를 넣지 않은 Fa0/4는 둘 다 `not trusted`이다. `trust state`가 전화기 유무에 따라 바뀌는 것은 9.4의 CDP 시험에서 본다.

> **실제 장비에서는** `auto qos voip cisco-phone` 한 줄로 C9-13의 신뢰 설정과 음성용 대기열·대역폭 설정을 함께 넣는다. 이 랩의 채점도 `auto qos voip cisco-phone`을 정답으로 받는다. NetSim은 이 명령을 받아 저장하지만 대기열 설정은 만들지 않는다.

#### 원상복구

9.4로 이어서 한다. 따로 할 때는 랩을 다시 불러오고 `C9-06-SW1.txt`를 붙여 넣는다.

## 9.4 전화기가 등록되기까지

전원이 들어온 전화기가 통화할 수 있게 되기까지 다섯 단계를 거친다(도식 9-5). 앞 단계가 끝나야 다음 단계로 간다.

![도식 9-5](images/ch09/diagram-09-05.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-05.mmd -->

**도식 9-5.** 전화기 등록의 다섯 단계. 1·2단계는 SW1과 전화기 사이, 3~5단계는 전화기와 CME 사이에서 일어난다.

1. 전원: 스위치 포트가 PoE로 전원을 준다(9.2). 전원 어댑터를 쓸 수도 있다.
2. 음성 VLAN 번호: 스위치가 CDP로 음성 VLAN 번호를 알린다(9.2). 전화기는 이후 프레임에 그 태그를 단다.
3. 주소와 TFTP 서버 주소: 전화기가 음성 VLAN에서 DHCP로 주소를 받는다. 이때 DHCP 옵션 150에 실린 TFTP 서버 주소도 받는다.
4. 설정 파일: 전화기가 TFTP(Trivial File Transfer Protocol, UDP 69)로 그 서버에서 설정 파일을 받는다[4]. 설정 파일에는 등록할 통화 서버의 주소가 들어 있다.
5. 등록: 전화기가 설정 파일에 적힌 통화 서버에 SCCP(Skinny Client Control Protocol, TCP 2000)로 연결해 자기를 알리고, 서버는 그 전화기에 내선 번호를 붙여 준다.

DHCP 옵션 150은 Cisco가 TFTP 서버의 IPv4 주소 목록에 쓰는 옵션이다. NB 4장 4.2에서 본 옵션 3(게이트웨이)·6(DNS)과 같은 방식으로 풀에 넣는다. 표준 옵션 66(TFTP 서버 이름)도 있지만[3] Cisco 전화기 설정에서는 주소를 직접 주는 150을 쓴다. 이 장의 CME는 DHCP 서버, TFTP 서버, 통화 서버를 한 장비에서 맡으므로 옵션 150 값은 CME의 음성 VLAN 주소 `10.20.50.1`이다.

등록 순서가 곧 장애 진단의 순서이다. 등록이 안 되는 전화기는 다섯 단계 가운데 어느 하나에서 멈춰 있고, 전화기 창의 상태 칸이 멈춘 단계를 알려 준다. 9.7에서 이 순서로 고장을 찾는다.

### 실습 9-1 (이어서). 음성·데이터 풀과 옵션 150

5. CME에 제외 범위와 풀 두 개를 만든다.

**C9-15.** CME 콘솔
```ios
CME> enable
CME# configure terminal
CME(config)# ip dhcp excluded-address 10.20.10.1 10.20.10.9
CME(config)# ip dhcp excluded-address 10.20.50.1 10.20.50.9
CME(config)# ip dhcp pool DATA
CME(dhcp-config)# default-router 10.20.10.1
CME(dhcp-config)# network 10.20.10.0 255.255.255.0
CME(dhcp-config)# exit
CME(config)# ip dhcp pool VOICE
CME(dhcp-config)# default-router 10.20.50.1
CME(dhcp-config)# option 150 ip 10.20.50.1
CME(dhcp-config)# network 10.20.50.0 255.255.255.0
CME(dhcp-config)# end
```
- 목적: 두 대역의 `.1`~`.9`를 빼고, 데이터 풀 DATA와 음성 풀 VOICE를 만든다. VOICE 풀에는 옵션 150으로 TFTP 서버 `10.20.50.1`을 싣는다.

풀마다 `network` 줄을 마지막에 넣었다. NB 4장 4.3에서 본 대로 `network` 줄이 들어가는 순간 그 대역에서 기다리던 장비가 임대를 받는다. 옵션 줄을 먼저 넣어야 PC1·PC2가 게이트웨이까지 담긴 임대를 받는다. `option 150 ip 10.20.50.1`의 `ip`는 값의 형식이 IPv4 주소라는 뜻이고, 주소를 여러 개 적으면 전화기는 앞의 것부터 쓴다.

**C9-16.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ip dhcp binding
```
- 목적: 누가 어느 대역의 주소를 받았는지 본다.

```
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.10      00CA.D318.5C01          --                      Automatic
10.20.10.11      005A.4F71.3301          --                      Automatic
10.20.50.10      0002.717D.5E01          --                      Automatic
10.20.50.11      00B2.CCF5.6F01          --                      Automatic
10.20.50.12      006E.EEE2.F801          --                      Automatic
```

임대 다섯 개가 생겼다. `0002.717D.5E01`은 C9-04의 `SEP0002717D5E01`, 곧 Phone1이다. 전화기 세 대는 `10.20.50.0/24`, 나머지 두 MAC(PC1 `00ca.d318.5c01`, PC2 `005a.4f71.3301`. 각 PC 창의 `ipconfig /all`로 확인한다)은 `10.20.10.0/24`에서 받았다. 같은 Fa0/1 케이블로 들어온 요청이 Phone1의 것은 VOICE 풀, PC1의 것은 DATA 풀로 갔다. CME는 요청이 들어온 하위 인터페이스(Gi0/0.50 또는 Gi0/0.10)의 대역으로 풀을 고르고(NB 4.2), 요청이 어느 하위 인터페이스로 들어오는지는 SW1이 붙인 태그가 정한다.

**C9-17.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show running-config | section dhcp
```
- 목적: 저장된 풀 설정을 확인한다.

```
ip dhcp excluded-address 10.20.10.1 10.20.10.9
ip dhcp excluded-address 10.20.50.1 10.20.50.9
ip dhcp pool DATA
 network 10.20.10.0 255.255.255.0
 default-router 10.20.10.1
ip dhcp pool VOICE
 network 10.20.50.0 255.255.255.0
 default-router 10.20.50.1
 option 150 ip 10.20.50.1
```

입력한 순서와 달리 `network` 줄이 맨 앞에 저장된다. IOS는 풀의 설정을 정해진 순서로 보인다.

**C9-18.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
C:\> ping 10.20.10.1
```
- 목적: 전화기 뒤의 PC1이 데이터 VLAN 주소와 게이트웨이를 받았는지 본다.

```
   IPv4 Address....................: 10.20.10.10
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
C:\>ping 10.20.10.1
...
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

PC1은 `10.20.10.10`을 받고 게이트웨이 `10.20.10.1`에 닿는다. Phone1의 전화기 창을 보면 주소와 TFTP 서버가 채워졌지만 아직 등록되지 않았다.

![화면 9-4](images/ch09/screen-09-04.png)

**화면 9-4.** 풀을 만든 뒤 Phone1의 전화기 창. IP 주소 `10.20.50.10`, TFTP 서버 `10.20.50.1`을 받았고 상태는 「등록 안 됨 (TFTP 서버에서 설정 파일을 받지 못함)」이다.
<!-- 촬영: nb-09a, apply로 C9-06·C9-08의 SW1 설정과 C9-15의 CME 풀, Phone1 창. shots/ch09.json 09-04 -->

Phone1은 3단계까지 마치고 4단계에서 멈췄다. TFTP 서버 `10.20.50.1`(CME)에 요청은 닿지만, CME에 통화 서버 설정이 없어 줄 설정 파일이 없다. 9.5에서 통화 서버를 켜면 이 단계를 넘는다.

6. 음성 VLAN 알림이 없으면 전화기가 어떻게 되는지 Fa0/3에서 시험한다.

**C9-19.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface FastEthernet0/3
SW1(config-if)# no cdp enable
SW1(config-if)# end
```
- 목적: Fa0/3에서 CDP를 꺼 Phone3에 음성 VLAN 번호가 가지 않게 한다.

**C9-20.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show cdp neighbors
SW1# show mls qos interface FastEthernet0/3
```
- 목적: Phone3이 이웃 목록에서 빠졌는지, Fa0/3의 신뢰 상태가 어떻게 되었는지 본다.

```
Device ID    Local Intrfce   Holdtme    Capability   Platform    Port ID
SEP0002717D5E01  Fa0/1       163        H P M        IP Phone    Port 1
SEP00B2CCF56F01  Fa0/2       163        H P M        IP Phone    Port 1
CME          Gi0/1           171        R            ISR         Gi0/0

Total cdp entries displayed : 3
SW1#show mls qos interface FastEthernet0/3
FastEthernet0/3
trust state: not trusted
trust mode: trust cos
...
Trust device: cisco-phone
```

Phone3(`SEP006EEEE2F801`)이 목록에서 빠졌다. `trust mode`는 설정대로 `trust cos`이지만 `trust state`가 `not trusted`이다. CDP로 전화기를 찾지 못하므로 `trust device cisco-phone` 조건이 맞지 않는다.

Phone3의 전화기 창은 다음과 같다.

- 상태: 등록 안 됨 (TFTP 서버 주소 없음 (DHCP 옵션 150))
- IP 주소: `10.20.10.12`
- 음성 VLAN: 없음 (태그 없이 동작)

음성 VLAN 번호를 받지 못한 Phone3은 태그 없이 보내므로 SW1은 그 프레임을 데이터 VLAN 10으로 처리했다. Phone3은 DATA 풀에서 주소를 받았고, DATA 풀에는 옵션 150이 없어 TFTP 서버 주소가 비었다. 3단계에서 멈췄다.

**C9-21.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ip dhcp binding
```
- 목적: Phone3의 MAC이 어느 대역의 임대를 갖고 있는지 본다.

```
10.20.50.12      006E.EEE2.F801          --                      Automatic
10.20.10.12      006E.EEE2.F801          --                      Automatic
```

Phone3의 MAC `006E.EEE2.F801`에 임대가 두 개 있다. 앞의 `10.20.50.12`는 CDP를 끄기 전에, 뒤의 `10.20.10.12`는 CDP를 끈 뒤에 받았다. 임대 시간이 흐르지 않으므로 앞의 임대도 남아 있다(NB 4.7). 주소 대역만 보고도 전화기가 어느 VLAN에 들어갔는지 알 수 있다. 9.7에서 이 단서를 쓴다.

**C9-22.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface FastEthernet0/3
SW1(config-if)# cdp enable
SW1(config-if)# end
SW1# show mls qos interface FastEthernet0/3
```
- 목적: CDP를 다시 켜고 신뢰 상태가 돌아오는지 본다.

```
FastEthernet0/3
trust state: trust cos
trust mode: trust cos
```

Phone3의 전화기 창은 IP 주소 `10.20.50.12`, 음성 VLAN `50`, 상태 「등록 안 됨 (TFTP 서버에서 설정 파일을 받지 못함)」으로 Phone1과 같은 단계에 돌아왔다.

> **실제 장비에서는** 전화기가 DHCP 옵션을 받는 때는 임대를 받거나 갱신할 때이다. 음성 VLAN이 바뀌거나 풀의 옵션 150을 고친 뒤에는 전화기를 다시 시작해야(PoE를 끄고 켜거나 케이블을 다시 꽂음) 새 VLAN에서 새 옵션을 받는다. NetSim의 전화기는 망이 바뀔 때마다 주소와 옵션을 다시 확인하므로 다시 시작하지 않아도 된다.

#### 원상복구

9.5로 이어서 한다. 따로 할 때는 랩을 다시 불러오고 `C9-06-SW1.txt`와 `C9-15-CME.txt`의 앞부분(풀까지)을 붙여 넣는다.

## 9.5 CME와 내선 번호

CME(Cisco Unified Communications Manager Express)는 라우터 안에서 동작하는 통화 서버이다. 전화기의 등록을 받고, 내선 번호를 붙이고, 통화를 연결한다. 설정은 `telephony-service` 모드에서 시작한다[6].

CME는 번호와 전화기를 따로 정의한다. `ephone-dn`(directory number)은 내선 번호 하나를 가진 회선이고, `ephone`(Ethernet phone)은 MAC 주소로 구분하는 실제 전화기 한 대이다. 전화기의 단추에 회선을 연결하는 것이 `button`이다. `button 1:1`은 그 전화기의 1번 단추에 `ephone-dn 1`을 붙인다는 뜻이다. 번호를 정의해 두고 전화기에 연결하므로, 전화기를 바꿔도 번호는 그대로 쓸 수 있고 한 번호를 여러 전화기에 붙일 수도 있다.

**표 9-4.** `ephone-dn`과 `ephone`.

| 항목 | `ephone-dn` | `ephone` |
|---|---|---|
| 정의하는 것 | 내선 번호(회선) | 전화기 한 대 |
| 구분하는 값 | 태그 번호와 `number 1001` | 태그 번호와 `mac-address` |
| 만드는 사람 | 관리자가 직접 | 관리자, 또는 전화기가 처음 등록할 때 CME가 자동으로(`auto-reg-ephone`, 기본으로 켜짐) |
| 둘을 잇는 줄 | — | `button 1:1`(1번 단추 = `ephone-dn 1`) |
| 상한 | `max-dn` | `max-ephones` |

전화기가 많으면 MAC 주소를 하나씩 적어 `ephone`을 만드는 일이 번거롭다. `auto assign 1 to 3`은 단추가 없는 전화기가 등록할 때 `ephone-dn` 1~3 가운데 번호가 있고 아직 쓰이지 않은 것을 낮은 번호부터 1번 단추에 붙인다. 먼저 등록한 전화기가 1001을 받는다.

`telephony-service`의 줄은 다음과 같다.

**표 9-5.** 이 실습의 `telephony-service` 줄.

| 줄 | 뜻 |
|---|---|
| `max-ephones 3` | 등록을 받을 전화기 수의 상한. 넘는 전화기는 등록되지 않는다 |
| `max-dn 3` | 만들 수 있는 `ephone-dn` 수의 상한. `ephone-dn 4`는 거절된다 |
| `auto assign 1 to 3` | 등록하는 전화기에 `ephone-dn` 1~3을 차례로 붙인다 |
| `ip source-address 10.20.50.1 port 2000` | CME가 SCCP 등록을 받는 주소와 포트. 설정 파일에 이 주소가 들어간다 |
| `create cnf-files` | 전화기가 TFTP로 받을 설정 파일(XML)을 만든다 |

### 실습 9-1 (이어서). telephony-service와 ephone-dn

7. 상한과 자동 배정을 먼저 넣고 내선 번호 세 개를 만든다. 등록을 받는 주소(`ip source-address`)는 번호를 만든 뒤에 넣는다. 전화기가 등록하는 순간 붙일 번호가 있어야 하기 때문이다.

**C9-23.** CME 콘솔, 특권 EXEC 모드
```ios
CME# configure terminal
CME(config)# telephony-service
CME(config-telephony)# max-ephones 3
CME(config-telephony)# max-dn 3
CME(config-telephony)# auto assign 1 to 3
CME(config-telephony)# exit
CME(config)# ephone-dn 1
CME(config-ephone-dn)# number 1001
CME(config-ephone-dn)# exit
CME(config)# ephone-dn 2
CME(config-ephone-dn)# number 1002
CME(config-ephone-dn)# exit
CME(config)# ephone-dn 3
CME(config-ephone-dn)# number 1003
CME(config-ephone-dn)# end
```
- 목적: 전화기 3대·내선 3개의 상한과 자동 배정을 정하고, `ephone-dn` 1~3에 1001~1003을 준다. 프롬프트가 `(config-telephony)#`, `(config-ephone-dn)#`로 바뀐다.

`ephone-dn`은 `max-dn` 안에서만 만들 수 있으므로 `telephony-service`의 상한을 먼저 넣는다.

**C9-24.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ephone-dn summary
```
- 목적: 만든 내선 번호와 상태를 본다.

```
Name                     ST      VDN TYPE        DN   NUMBER
---------------------    ----    --- ----        ---  ------
ephone-dn 1              DOWN        SCCP        1    1001
ephone-dn 2              DOWN        SCCP        2    1002
ephone-dn 3              DOWN        SCCP        3    1003
```

세 번호가 모두 `DOWN`이다. 아직 어느 전화기에도 붙지 않았다. Phone1의 전화기 창은 상태가 「등록 안 됨 (설정 파일에 CUCME 주소 없음 (ip source-address))」으로 바뀌었다. CME가 통화 서버로 동작하기 시작해 TFTP 단계(4단계)는 넘었지만, 설정 파일에 등록할 주소가 없어 5단계에서 멈췄다.

8. 등록을 받는 주소를 넣고 설정 파일을 만든다.

**C9-25.** CME 콘솔, 특권 EXEC 모드
```ios
CME# configure terminal
CME(config)# telephony-service
CME(config-telephony)# ip source-address 10.20.50.1 port 2000
CME(config-telephony)# create cnf-files
CME(config-telephony)# end
```
- 목적: CME가 `10.20.50.1`의 TCP 2000에서 SCCP 등록을 받게 하고, 그 주소를 담은 설정 파일을 만든다.

```
Creating CNF files
```

`ip source-address`의 주소는 전화기가 닿을 수 있는 CME의 주소여야 한다. 전화기가 음성 VLAN에 있으므로 Gi0/0.50의 주소를 쓴다.

**C9-26.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ephone registered
```
- 목적: 등록된 전화기와 붙은 번호를 본다. 첫 전화기 묶음을 싣는다.

```
ephone-1[0] Mac:0002.717D.5E01 TCP socket:[1] activeLine:0 whisperLine:0 REGISTERED in SCCP ver 12/12 max_streams=3
mediaActive:0 whisper_mediaActive:0 startMedia:0 offhook:0 ringing:0 reset:0 reset_sent:0 paging 0 debug:0 caps:8
IP:10.20.50.10 * 7960  keepalive 3 max_line 6 available_line 6
button 1: cw:1 ccw:(0 0)
  dn 1  number 1001 CH1   IDLE         CH2   IDLE
Preferred Codec: g711ulaw
...
```

![화면 9-5](images/ch09/screen-09-05.png)

**화면 9-5.** CME의 `show ephone registered`. 세 전화기가 `REGISTERED`이고 1번 단추에 1001~1003이 붙었다.
<!-- 촬영: nb-09a 정답 적용, CME 콘솔 enable 뒤 show ephone registered. shots/ch09.json 09-05 -->

묶음마다 첫 줄의 `ephone-1`이 CME 안의 전화기 번호, `Mac:`이 전화기의 MAC, `REGISTERED in SCCP`가 SCCP로 등록되었다는 뜻이다. 셋째 줄 `IP:10.20.50.10 * 7960`은 전화기의 주소와 모델이다. `button 1:` 아래 줄 `dn 1  number 1001`이 1번 단추에 붙은 회선과 번호이고, `CH1   IDLE`은 그 회선이 쉬고 있다는 뜻이다. 통화 중이면 `CONNECTED`로 바뀐다(9.6). 등록 순서대로 Phone1이 `ephone-1`·1001, Phone2가 `ephone-2`·1002, Phone3이 `ephone-3`·1003을 받았다.

**C9-27.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show running-config | section ephone
```
- 목적: CME가 자동으로 만든 `ephone` 설정을 본다.

```
ephone-dn  1
 number 1001
ephone-dn  2
 number 1002
ephone-dn  3
 number 1003
ephone  1
 mac-address 0002.717D.5E01
 type 7960
 button  1:1
ephone  2
 mac-address 00B2.CCF5.6F01
 type 7960
 button  1:2
ephone  3
 mac-address 006E.EEE2.F801
 type 7960
 button  1:3
```

입력하지 않은 `ephone 1`~`3` 블록이 생겼다. 전화기가 처음 등록할 때 CME가 MAC 주소로 `ephone`을 만들고(`auto-reg-ephone`), `auto assign`이 `button`을 붙였다. 이 줄은 실행 중 설정에 들어 있으므로 저장하면 다음에도 같은 전화기가 같은 번호를 받는다. IOS는 `ephone-dn`과 `ephone` 뒤에 빈칸 두 개를 두어 보인다.

**C9-28.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show telephony-service
```
- 목적: 통화 서버 설정의 요약과 등록 수를 본다.

```
CONFIG (Version=8.6)
=====================
Version 8.6
Cisco Unified Communications Manager Express
...
ip source-address 10.20.50.1 port 2000
max-ephones 3
max-dn 3
...
auto-reg-ephone enabled
auto assign 1 to 3
cnf-file location: system:
cnf-file option: PER-PHONETYPE
...
Number of ephones configured 3, registered 3
```

입력한 줄 말고도 기본값(회의, 시간 제한 등)이 함께 보인다. `auto-reg-ephone enabled`는 처음 보는 전화기의 `ephone`을 자동으로 만든다는 뜻이다. `cnf-file location: system:`은 설정 파일을 라우터 메모리에 둔다는 뜻이고, `PER-PHONETYPE`은 전화기 종류마다 파일을 하나 만든다는 뜻이다. 마지막 줄에서 3대 모두 등록되었다.

**C9-29.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show logging | include IPPHONE
```
- 목적: 등록 때 남은 로그를 본다.

```
%IPPHONE-6-REGISTER: ephone-1:SEP0002717D5E01 IP:10.20.50.10 Socket:1 DeviceType:Phone has registered.
%IPPHONE-6-REGISTER: ephone-2:SEP00B2CCF56F01 IP:10.20.50.11 Socket:2 DeviceType:Phone has registered.
%IPPHONE-6-REGISTER: ephone-3:SEP006EEEE2F801 IP:10.20.50.12 Socket:3 DeviceType:Phone has registered.
```

전화기마다 `%IPPHONE-6-REGISTER` 한 줄이 남았다. `ephone-1:SEP0002717D5E01`이 CME 안의 전화기 번호와 전화기 이름이다. 등록이 끊기면 `%IPPHONE-6-UNREGISTER_NORMAL`이 남는다.

9.1~9.5에서 Phone1과 Phone3의 전화기 창 상태 칸은 표 9-6처럼 바뀌었다. 상태 칸의 이유 문구가 도식 9-5의 멈춘 단계를 가리킨다.

**표 9-6.** 실습 9-1에서 전화기 창 상태 칸의 변화.

| 시점 | 전화기 | 상태 칸의 이유 | IP 주소 | TFTP 서버 | 음성 VLAN | 멈춘 단계 |
|---|---|---|---|---|---|---|
| 시작(화면 9-1) | Phone1 | IP 주소 없음 (DHCP 확인) | `169.254.3.135` | — | 없음 | 3 |
| C9-08 뒤 | Phone1 | IP 주소 없음 (DHCP 확인) | `169.254.3.135` | — | 50 | 3 |
| C9-15 뒤(화면 9-4) | Phone1 | TFTP 서버에서 설정 파일을 받지 못함 | `10.20.50.10` | `10.20.50.1` | 50 | 4 |
| C9-19 뒤 | Phone3 | TFTP 서버 주소 없음 (DHCP 옵션 150) | `10.20.10.12` | — | 없음 | 2(결과는 3에서 드러남) |
| C9-23 뒤 | Phone1 | 설정 파일에 CUCME 주소 없음 (ip source-address) | `10.20.50.10` | `10.20.50.1` | 50 | 5 |
| C9-25 뒤 | Phone1 | 등록됨, 내선 1001 | `10.20.50.10` | `10.20.50.1` | 50 | — |

#### 원상복구

9.6으로 이어서 한다. 따로 할 때는 랩을 다시 불러오고 `C9-06-SW1.txt`, `C9-15-CME.txt`를 붙여 넣는다.

## 9.6 통화 시험

전화기 창에서 번호를 넣고 「통화」를 누르면 CME가 그 번호의 `ephone-dn`을 찾아, 그 회선이 붙은 전화기로 통화를 연결한다. 통화 신호(누가 누구를 부르는지)는 SCCP로 CME를 거치지만, 음성 자체는 RTP(Real-time Transport Protocol, UDP)로 두 전화기 사이를 직접 오간다[5]. 그래서 두 전화기가 서로 IP로 닿아야 통화가 된다.

NetSim은 음성을 흘리지 않는다. 등록 상태와 두 전화기 사이의 UDP 경로를 확인해 표 9-7의 결과 하나를 전화기 창에 보인다.

**표 9-7.** 전화기 창의 통화 결과.

| 결과 | 뜻 | 이 실습에서 본 경우 |
|---|---|---|
| 연결됨 | 상대가 등록되어 있고 음성 경로가 있다 | Phone1 → 1002(화면 9-6) |
| 통화 중 | 상대가 이미 통화 중이거나, 자기 번호를 걸었다 | Phone3 → 1002(화면 9-7), Phone3 → 1003 |
| 없는 번호 | CME에 그 번호의 `ephone-dn`이 없다 | Phone3 → 1099 |
| 상대 도달 불가 | 번호는 있지만 붙은 전화기가 없거나 두 전화기 사이 음성 경로가 없다 | — |
| 등록 안 됨 | 거는 전화기가 등록되지 않았다(「통화」 단추가 눌리지 않는다) | 화면 9-1의 Phone1 |

### 실습 9-1 (이어서). 통화와 같은 포트의 두 VLAN

9. Phone1 전화기 창의 번호 칸에 `1002`를 넣고 「통화」를 누른다.

![화면 9-6](images/ch09/screen-09-06.png)

**화면 9-6.** Phone1에서 1002로 건 통화. 화면에 「연결됨 · 1002 (Phone2)」가 나오고 「끊기」 단추가 켜졌다.
<!-- 촬영: nb-09a 정답 적용, Phone1 창에서 1002 입력 뒤 「통화」. shots/ch09.json 09-06 -->

**C9-30.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ephone registered | include number
CME# show call active voice brief
```
- 목적: 통화 중인 회선과 CME가 잡고 있는 통화 구간(call leg)을 본다.

```
  dn 1  number 1001 CH1   CONNECTED         CH2   IDLE
  dn 2  number 1002 CH1   CONNECTED         CH2   IDLE
  dn 3  number 1003 CH1   IDLE         CH2   IDLE
CME#show call active voice brief
...
Telephony call-legs: 2
...
Total call-legs: 2
1000 : 1 0ms.1 +0 pid:20001 Answer 1001 active
 dur 00:00:00 tx:0/0 rx:0/0
1001 : 1 0ms.2 +0 pid:20002 Originate 1002 active
```

1001과 1002 회선이 `CONNECTED`이다. `show call active voice brief`의 처음 몇 줄은 칸의 형식 설명이고, 그 아래 `Telephony call-legs: 2`가 지금 잡힌 통화 구간 수이다. 통화 하나는 CME가 거는 쪽에서 받은 구간(`Answer 1001`)과 받는 쪽으로 내보낸 구간(`Originate 1002`) 두 개로 이루어진다. `dur 00:00:00`과 `tx:0/0 rx:0/0`이 0인 것은 NetSim이 통화 시간과 음성 패킷을 세지 않기 때문이다.

10. Phone1과 Phone2가 통화하는 동안 Phone3 전화기 창에서 `1002`, `1099`, `1003`을 차례로 건다.

![화면 9-7](images/ch09/screen-09-07.png)

**화면 9-7.** Phone1과 통화 중인 1002로 Phone3이 건 결과 「통화 중 — Phone2 통화 중」.
<!-- 촬영: nb-09a 정답 적용, Phone1에서 1002로 통화를 걸어 둔 뒤 Phone3 창에서 1002 입력 뒤 「통화」. shots/ch09.json 09-07 -->

1002는 「통화 중 — Phone2 통화 중」, 1099는 「없는 번호 — CME: 1099 에 맞는 ephone-dn·dial-peer 없음」, 자기 번호 1003은 「통화 중 — 자기 번호」가 나온다. 결과 줄의 `—` 뒤가 이유이다. 확인한 뒤 Phone1 창에서 「끊기」를 누른다.

11. 9.1에서 정의한 "같은 포트의 두 VLAN"을 SW1의 MAC 주소 표로 확인한다. 지금까지의 시험으로 쌓인 항목을 먼저 지운다.

**C9-31.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# clear mac address-table dynamic
SW1# show mac address-table
```
- 목적: 동적으로 배운 MAC 주소를 모두 지운다.

```
          Mac Address Table
-------------------------------------------

Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
```

**C9-32.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.1
```
- 목적: PC1의 프레임이 SW1을 지나게 한다. 이어서 Phone1 전화기 창에서 1002로 걸었다가 「끊기」를 눌러 Phone1과 Phone2의 프레임도 지나게 한다.

```
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

**C9-33.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show mac address-table
```
- 목적: Fa0/1에서 배운 MAC 주소와 VLAN을 본다.

```
Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  10    00ca.d318.5c01    DYNAMIC     Fa0/1
  10    00ea.c7a9.e501    DYNAMIC     Gi0/1
  50    0002.717d.5e01    DYNAMIC     Fa0/1
  50    00b2.ccf5.6f01    DYNAMIC     Fa0/2
```

![화면 9-8](images/ch09/screen-09-08.png)

**화면 9-8.** MAC 주소 표를 지운 뒤 PC1의 ping과 Phone1–Phone2 통화로 다시 배운 항목. Fa0/1에 VLAN 10과 VLAN 50 항목이 함께 있다.
<!-- 촬영: nb-09a 정답 적용, pre로 SW1 clear mac address-table dynamic과 PC1 ping 10.20.10.1(preQuiet), Phone1에서 1002로 통화, SW1 콘솔 enable 뒤 show mac address-table. shots/ch09.json 09-08 -->

Fa0/1 항목이 둘이다. VLAN 10의 `00ca.d318.5c01`은 PC1, VLAN 50의 `0002.717d.5e01`은 Phone1이다. 액세스 포트 하나에서 스위치가 두 VLAN의 주소를 배웠다. VLAN 50의 `00b2.ccf5.6f01`은 Fa0/2의 Phone2이다. Phone1과 Phone2 사이의 음성은 SW1의 VLAN 50 안에서 오갔으므로 CME를 거치지 않았다. Gi0/1의 `00ea.c7a9.e501`은 CME Gi0/0의 MAC이고 PC1의 ping에 답하면서 VLAN 10에서 배웠다.

12. 같은 포트로 들어오는 두 프레임의 태그를 시뮬레이션 모드에서 비교한다. 상단의 「시뮬레이션」을 눌러 켜고 PC2에서 주소를 다시 받는다.

**C9-34.** PC2 「명령 프롬프트」 탭(시뮬레이션 모드)
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
```
- 목적: PC2의 DHCP 요청이 Phone2를 지나 SW1 Fa0/2로 들어가는 이벤트를 만든다.

```
   IPv4 Address....................: 10.20.10.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

이벤트 창에 48개 이벤트가 기록된다. 1~12번은 PC2의 DHCP 네 메시지이다. PC2가 주소를 다시 받으면서 망이 바뀌었으므로, 13번부터는 세 전화기가 TFTP 서버와 CME에 다시 연결을 확인하는 이벤트가 이어진다. 필요한 줄만 표 9-8에 옮긴다.

**표 9-8.** C9-34의 시뮬레이션 이벤트(일부).

| 순번 | 이전 장비 | 현재 장비 | 종류 | 정보 |
|---|---|---|---|---|
| 1 | - | PC2 | DHCP 생성 | DHCP DISCOVER |
| 2 | Phone2 | SW1 | DHCP 플러딩 | DHCP DISCOVER |
| 4 | SW1 | CME | DHCP 전달 | DHCP DISCOVER |
| 25 | - | Phone2 | UDP 생성 | UDP 10.20.50.11:… → 10.20.50.1:69 |
| 26 | Phone2 | SW1 | UDP 전달 | UDP 10.20.50.11:… → 10.20.50.1:69 |
| 31 | - | Phone2 | TCP 생성 | TCP SYN 10.20.50.11:… → 10.20.50.1:2000 |

목록에서 2번 줄을 눌러 상세를 연다.

![화면 9-9](images/ch09/screen-09-09.png)

**화면 9-9.** 이벤트 2번. PC2의 DHCP DISCOVER가 Phone2를 지나 SW1 Fa0/2로 들어왔다. L2 칸에 802.1Q 태그가 없다.
<!-- 촬영: nb-09a 정답 적용, 시뮬레이션 켬, PC2 명령 프롬프트에서 ipconfig /release·/renew, 이벤트 2번 선택. shots/ch09.json 09-09 -->

이어서 26번 줄을 누른다.

![화면 9-10](images/ch09/screen-09-10.png)

**화면 9-10.** 이벤트 26번. Phone2가 TFTP 서버(UDP 69)로 보낸 프레임이 같은 Fa0/2로 들어왔다. L2 칸에 `802.1Q 태그 VLAN 50`이 있다.
<!-- 촬영: 화면 9-9와 같은 순서, 이벤트 26번 선택. shots/ch09.json 09-10 -->

두 이벤트는 모두 `Phone2 Switch → SW1 Fa0/2`, 같은 케이블과 같은 포트이다. PC2의 프레임(화면 9-9)은 L2 칸에 태그가 없고, 「장비 안 결정」이 `브로드캐스트 → VLAN 10의 다른 포트로 플러딩`이다. SW1은 태그 없는 프레임을 Fa0/2의 액세스 VLAN 10으로 처리했다. VLAN 10의 다른 포트는 Gi0/1과 Fa0/1이다. 괄호 안이 `Gi0/1, PC`로 나오는 것은 NetSim의 표시 오류이다(9.8). 이벤트 목록의 3번 줄에서 Fa0/1로 나간 이 프레임이 Phone1을 지나 PC1에 닿아 버려졌다. Phone2의 프레임(화면 9-10)은 L2 칸에 `802.1Q 태그 VLAN 50`이 있고, SW1은 이 프레임을 VLAN 50으로 처리해 트렁크 Gi0/1로 태그를 단 채 보냈다. 출발 포트(`49231` 같은 번호)는 실행할 때마다 다르다.

25~36번이 Phone2의 4·5단계이다. 25~30번은 TFTP 서버 `10.20.50.1`의 UDP 69로 보낸 요청과 응답이고, 31~36번은 CME의 TCP 2000으로 보낸 연결 요청(SYN)과 응답이다. NetSim은 TFTP 파일 내용과 SCCP 메시지를 기록하지 않고, 두 단계를 "그 포트로 요청과 응답이 오갔는가"로만 보인다. 확인한 뒤 「시뮬레이션」을 다시 눌러 끈다.

13. 상단의 「채점」을 누른다. 18개 항목 26점이 모두 맞아야 한다.

![화면 9-11](images/ch09/screen-09-11.png)

**화면 9-11.** nb-09a 채점 결과 26/26점. 대화 상자 높이 때문에 마지막 두 항목(`Phone3 → Phone1 통화`, PC1의 게이트웨이 ping)은 화면 밖에 있다.
<!-- 촬영: nb-09a 정답 적용 뒤 「채점」 대화 상자. shots/ch09.json 09-11 -->

채점 항목에는 세 쌍의 통화(Phone1 → Phone2, Phone2 → Phone3, Phone3 → Phone1)가 있다. 채점의 통화 항목은 지금 걸려 있는 통화와 상관없이 시험하므로 통화를 끊지 않고 채점해도 된다.

#### 결과가 다를 때

- 전화기 창의 음성 VLAN이 「없음」이다: `show interfaces <포트> switchport`의 `Voice VLAN` 줄과 `show cdp neighbors`에 그 전화기가 있는지 본다(C9-09, C9-20).
- 전화기 주소가 `10.20.10.x`이다: 앞 항목과 원인이 같다. 음성 VLAN 번호를 받지 못해 데이터 VLAN에 들어갔다.
- 상태가 「TFTP 서버 주소 없음」이다: VOICE 풀의 `option 150` 줄을 본다(C9-17). 전화기가 데이터 대역에 있으면 DATA 풀에 옵션이 없어서이다.
- 상태가 「TFTP 서버에서 설정 파일을 받지 못함」이다: 옵션 150의 주소가 CME의 주소인지, CME에 `telephony-service`가 있는지 본다.
- 상태가 「설정 파일에 CUCME 주소 없음」이다: `ip source-address`가 빠졌다(C9-25).
- 등록은 되었는데 내선 번호가 없다(창에 「내선 번호가 없습니다 (ephone button)」): `ephone-dn`에 `number`가 있는지, `auto assign`의 범위에 그 태그가 있는지 본다.
- PC1의 게이트웨이가 `0.0.0.0`이다: `network` 줄을 옵션 줄보다 먼저 넣었다. PC1에서 `ipconfig /renew`를 한다(NB 4.3).
- 채점에서 전화기 번호 항목은 맞는데 어느 전화기가 몇 번인지가 위와 다르다: `auto assign`은 등록한 순서로 번호를 붙인다. 채점은 1001~1003 가운데 하나면 맞다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `C9-06-SW1.txt`, `C9-15-CME.txt`를 붙여 넣으면 끝 상태가 된다.

## 9.7 등록되지 않은 전화기 찾기

등록되지 않은 전화기는 도식 9-5의 다섯 단계 가운데 어딘가에서 멈춰 있다. 진단은 아래 단계부터 위로 올라가며 한다. 전원이 없는 전화기의 DHCP를 보는 것은 의미가 없고, 데이터 VLAN에서 주소를 받은 전화기의 옵션 150을 고쳐도 소용이 없다. 단계마다 확인할 곳과 고칠 곳은 도식 9-6과 같다.

![도식 9-6](images/ch09/diagram-09-06.png)
<!-- 도식 원본: diagrams/ch09/diagram-09-06.mmd -->

**도식 9-6.** 등록 실패 진단 흐름. 아래 단계가 정상일 때만 다음 단계를 본다.

전화기가 여러 대이면 고장도 여러 개일 수 있다. 한 번에 하나만 고치고, 고친 뒤에는 그 전화기가 다음 단계로 넘어갔는지 확인한다. 고장 하나를 고쳤는데도 등록되지 않으면, 그 전화기가 다음 단계에서 다른 고장에 걸린 것인지 본다.

### 실습 9-2. 등록되지 않은 전화기 (약 30분)

- 목표: 장애 티켓을 받아 세 전화기가 멈춘 단계를 각각 찾고, 원인 세 곳만 고쳐 세 전화기를 등록시킨다.
- 랩: `NB 9-2 — 등록되지 않은 전화기`. 구성과 주소는 실습 9-1과 같다(도식 9-3). 시작 상태는 실습 9-1의 끝 상태에서 설정 몇 곳을 바꾼 상태이다. 설정을 처음부터 다시 넣지 말고 원인이 된 곳만 고친다.
- 예제: `examples/ch09/`
- 티켓: "영업팀에 새로 들인 전화기 3대가 모두 '등록 중'만 뜨고 전화가 안 된다. Phone1 뒤에 연결한 PC1은 게이트웨이로 ping도 안 된다."

1. 증상을 확인한다. NetSim 상단의 「실습」에서 `NB 9-2 — 등록되지 않은 전화기`를 연다.

**C9-35.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
C:\> ping 10.20.10.1
```
- 목적: 티켓의 PC1 증상을 재현한다.

```
   IPv4 Address....................: 0.0.0.0
   Subnet Mask.....................: 0.0.0.0
   Default Gateway.................: 0.0.0.0
C:\>ping 10.20.10.1

Pinging 10.20.10.1 with 32 bytes of data:

PING: transmit failed. General failure.
```

PC1은 주소가 `0.0.0.0`이고, `ping`이 패킷을 내보내지도 못한다(`transmit failed`). APIPA 주소조차 없다는 것은 PC1의 링크가 올라오지 않았다는 뜻이다. PC1은 Phone1을 지나 SW1에 닿으므로 Phone1이 꺼져 있으면 PC1도 끊긴다.

**C9-36.** CME 콘솔
```ios
CME> enable
CME# show ephone summary
CME# show ip dhcp binding
```
- 목적: 등록된 전화기 수와, 누가 어느 대역의 주소를 받았는지 본다.

```
Max 3, Registered 0, Unregistered 0, Deceased 0
CME#show ip dhcp binding
IP address       Client-ID/              Lease expiration        Type
                 Hardware address
10.20.10.10      00B2.CCF5.6F01          --                      Automatic
10.20.50.10      006E.EEE2.F801          --                      Automatic
10.20.10.11      005A.4F71.3301          --                      Automatic
```

등록된 전화기가 없다. 임대는 세 개이다. 실습 9-1에서 본 MAC으로 주인을 찾으면 `00B2.CCF5.6F01`은 Phone2, `006E.EEE2.F801`은 Phone3, `005A.4F71.3301`은 PC2이다. Phone1과 PC1은 임대가 없다. Phone2는 데이터 대역 `10.20.10.10`을 받았다.

세 전화기 창의 상태 칸을 열어 본다.

**표 9-9.** nb-09b 시작 상태의 전화기 창과 멈춘 단계.

| 전화기 | 상태 칸의 이유 | IP 주소 | TFTP 서버 | 음성 VLAN | 전원 | 멈춘 단계(가설) |
|---|---|---|---|---|---|---|
| Phone1 | 전원 없음 | — | — | 50 | 없음 | 1 전원 |
| Phone2 | TFTP 서버 주소 없음 (DHCP 옵션 150) | `10.20.10.10` | — | 없음 | PoE | 2 음성 VLAN |
| Phone3 | TFTP 서버에서 설정 파일을 받지 못함 | `10.20.50.10` | `10.20.100.10` | 50 | PoE | 3 TFTP 주소 |

![화면 9-12](images/ch09/screen-09-12.png)

**화면 9-12.** nb-09b 시작 상태의 Phone2 전화기 창. 데이터 대역 주소 `10.20.10.10`을 받았고 음성 VLAN이 「없음」이다.
<!-- 촬영: nb-09b 시작 상태, Phone2 창 「전화기」 탭. shots/ch09.json 09-12 -->

전화기마다 멈춘 단계가 다르다. 가설은 세 개이다. Phone1은 전원이 없고, Phone2는 음성 VLAN 번호를 받지 못했고, Phone3은 잘못된 TFTP 서버 주소를 받았다. Phone1의 「음성 VLAN」 칸은 `50`이지만 이 칸은 스위치 포트의 설정 값을 보인다. 전원이 없는 전화기는 CDP를 주고받지 못하므로 이 칸으로 판단하지 않는다. 가장 아래 단계인 Phone1부터 확인한다.

2. 1단계(전원): Phone1의 포트를 본다.

**C9-37.** SW1 콘솔
```ios
SW1> enable
SW1# show power inline
```
- 목적: 포트별 PoE 상태를 비교한다.

```
Available:370.0(w)  Used:12.6(w)  Remaining:357.4(w)

Interface Admin  Oper       Power   Device              Class Max
                           (Watts)                            
--------- ------ ---------- ------- ------------------- ----- ----
Fa0/1     never  off        0.0     n/a                 n/a   15.4
Fa0/2     auto   on         6.3     IP Phone 7960       n/a   15.4
Fa0/3     auto   on         6.3     IP Phone 7960       n/a   15.4
...
```

Fa0/1만 `Admin`이 `never`이고 `Oper`가 `off`이다. `Used`도 전화기 두 대 몫 12.6W이다. 전원을 주지 않도록 설정되어 있다.

**C9-38.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show running-config interface FastEthernet0/1
```
- 목적: Fa0/1의 설정 줄을 확인한다.

```
interface FastEthernet0/1
 switchport access vlan 10
 switchport voice vlan 50
 switchport mode access
 mls qos trust cos
 mls qos trust device cisco-phone
 power inline never
end
```

원인은 `power inline never`이다. VLAN과 신뢰 설정은 실습 9-1과 같다.

**C9-39.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface FastEthernet0/1
SW1(config-if)# power inline auto
SW1(config-if)# end
SW1# show power inline FastEthernet0/1
```
- 목적: Fa0/1의 PoE를 기본값으로 돌리고 전원이 들어갔는지 본다.

```
Interface Admin  Oper       Power   Device              Class Max
                           (Watts)                            
--------- ------ ---------- ------- ------------------- ----- ----
Fa0/1     auto   on         6.3     IP Phone 7960       n/a   15.4
```

Fa0/1이 `auto`, `on`, 6.3W이다. 포트 이름을 주면 그 포트만 보인다. `power inline auto`는 기본값이므로 실행 중 설정에서 `power inline` 줄이 사라진다.

Phone1의 전화기 창은 다음과 같이 바뀌었다.

- 상태: 등록 안 됨 (TFTP 서버에서 설정 파일을 받지 못함)
- IP 주소: `10.20.50.11`, TFTP 서버: `10.20.100.10`, 전원: PoE (스위치 포트)

Phone1은 1~3단계를 통과해 음성 대역 주소를 받았지만 아직 등록되지 않았다. TFTP 서버가 Phone3과 같은 `10.20.100.10`이다. Phone1의 고장은 고쳐졌고, 지금 멈춘 곳은 Phone3과 같은 다음 단계의 원인이다. 한 번에 하나만 고치는 원칙에 따라 이 원인은 Phone2를 본 뒤에 고친다.

**C9-40.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
```
- 목적: Phone1에 전원이 들어간 뒤 PC1이 주소를 받았는지 본다.

```
   IPv4 Address....................: 10.20.10.12
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.10.1
```

PC1도 데이터 대역 주소를 받았다. 티켓의 PC1 증상은 Phone1의 전원 때문이었다.

3. 2단계(음성 VLAN): Phone2가 데이터 대역에 있는 이유를 찾는다. 먼저 포트에 음성 VLAN이 있는지 본다.

**C9-41.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show interfaces FastEthernet0/2 switchport
SW1# show cdp neighbors
```
- 목적: Fa0/2의 음성 VLAN 설정과 CDP 이웃을 확인한다.

```
Access Mode VLAN: 10 (SALES)
Trunking Native Mode VLAN: 1 (default)
Voice VLAN: 50 (VOICE)
...
Device ID    Local Intrfce   Holdtme    Capability   Platform    Port ID
SEP0002717D5E01  Fa0/1       163        H P M        IP Phone    Port 1
SEP006EEEE2F801  Fa0/3       163        H P M        IP Phone    Port 1
CME          Gi0/1           171        R            ISR         Gi0/0

Total cdp entries displayed : 3
```

Fa0/2에는 음성 VLAN 50이 있다. 그런데 CDP 이웃 목록에 Fa0/2의 Phone2(`SEP00B2CCF56F01`)가 없다. 전원이 들어간 Phone1은 목록에 새로 나타났다. 스위치와 Phone2 사이에 CDP가 오가지 않는다.

**C9-42.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# show running-config interface FastEthernet0/2
```
- 목적: Fa0/2의 설정 줄을 확인한다.

```
interface FastEthernet0/2
 switchport access vlan 10
 switchport voice vlan 50
 switchport mode access
 no cdp enable
 mls qos trust cos
 mls qos trust device cisco-phone
end
```

원인은 `no cdp enable`이다. 9.4의 C9-19에서 일부러 만든 상태와 같다.

**C9-43.** SW1 콘솔, 특권 EXEC 모드
```ios
SW1# configure terminal
SW1(config)# interface FastEthernet0/2
SW1(config-if)# cdp enable
SW1(config-if)# end
SW1# show cdp neighbors
```
- 목적: Fa0/2의 CDP를 켜고 Phone2가 이웃 목록에 나타나는지 본다.

```
SEP0002717D5E01  Fa0/1       163        H P M        IP Phone    Port 1
SEP00B2CCF56F01  Fa0/2       163        H P M        IP Phone    Port 1
SEP006EEEE2F801  Fa0/3       163        H P M        IP Phone    Port 1
CME          Gi0/1           171        R            ISR         Gi0/0

Total cdp entries displayed : 4
```

Phone2의 전화기 창은 IP 주소 `10.20.50.12`, 음성 VLAN `50`, TFTP 서버 `10.20.100.10`, 상태 「등록 안 됨 (TFTP 서버에서 설정 파일을 받지 못함)」이 되었다. 세 전화기가 모두 같은 단계에서 멈췄다.

**C9-44.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show ip dhcp binding
```
- 목적: 고친 뒤의 임대를 확인한다.

```
10.20.10.10      00B2.CCF5.6F01          --                      Automatic
10.20.50.10      006E.EEE2.F801          --                      Automatic
10.20.10.11      005A.4F71.3301          --                      Automatic
10.20.50.11      0002.717D.5E01          --                      Automatic
10.20.10.12      00CA.D318.5C01          --                      Automatic
10.20.50.12      00B2.CCF5.6F01          --                      Automatic
```

Phone1(`0002.717D.5E01`)이 `10.20.50.11`, PC1(`00CA.D318.5C01`)이 `10.20.10.12`, Phone2가 `10.20.50.12`를 새로 받았다. Phone2가 데이터 대역에서 받은 `10.20.10.10`은 C9-21과 같은 이유로 남아 있다.

4. 3단계(TFTP 주소): 세 전화기가 받은 TFTP 서버 `10.20.100.10`이 어디서 왔는지 본다.

**C9-45.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show running-config | section pool VOICE
```
- 목적: VOICE 풀의 옵션 150 값을 확인한다.

```
ip dhcp pool VOICE
 network 10.20.50.0 255.255.255.0
 default-router 10.20.50.1
 option 150 ip 10.20.100.10
```

옵션 150이 `10.20.100.10`이다. 누리마켓 주소 계획에서 `10.20.100.0/24`는 서버 대역이지만, 이 랩에는 그 주소의 장비가 없고 CME도 그 대역에 경로가 없다. 전화기의 TFTP 요청이 갈 곳이 없다. 설정 파일을 주는 장비는 CME이므로 값은 `10.20.50.1`이어야 한다.

**C9-46.** CME 콘솔, 특권 EXEC 모드
```ios
CME# configure terminal
CME(config)# ip dhcp pool VOICE
CME(dhcp-config)# option 150 ip 10.20.50.1
CME(dhcp-config)# end
CME# show ephone summary
```
- 목적: 옵션 150을 CME의 음성 VLAN 주소로 바꾸고 등록 수를 본다.

```
ephone-1 Mac:0002.717D.5E01 TCP socket:[1] activeLine:0 REGISTERED IP:10.20.50.11
ephone-2 Mac:00B2.CCF5.6F01 TCP socket:[2] activeLine:0 REGISTERED IP:10.20.50.12
ephone-3 Mac:006E.EEE2.F801 TCP socket:[3] activeLine:0 REGISTERED IP:10.20.50.10

Max 3, Registered 3, Unregistered 0, Deceased 0
```

`option 150 ip`를 다시 넣으면 앞의 값을 바꾼다. 세 전화기가 한꺼번에 4·5단계를 넘어 `REGISTERED`가 되었다. 세 대가 같은 때 등록했으므로 장비 순서대로 Phone1이 `ephone-1`이다.

**C9-47.** CME 콘솔, 특권 EXEC 모드
```ios
CME# show logging | include IPPHONE
```
- 목적: 등록 로그를 확인한다.

```
%IPPHONE-6-REGISTER: ephone-1:SEP0002717D5E01 IP:10.20.50.11 Socket:1 DeviceType:Phone has registered.
%IPPHONE-6-REGISTER: ephone-2:SEP00B2CCF56F01 IP:10.20.50.12 Socket:2 DeviceType:Phone has registered.
%IPPHONE-6-REGISTER: ephone-3:SEP006EEEE2F801 IP:10.20.50.10 Socket:3 DeviceType:Phone has registered.
```

5. 재발 확인: 전화기 창에서 Phone1 → 1002, Phone2 → 1003, Phone3 → 1001을 차례로 걸어 모두 「연결됨」이 나오는지 보고, 한 통화가 끝날 때마다 「끊기」를 누른다. PC1에서 게이트웨이로 ping한다.

**C9-48.** PC1 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.1
```
- 목적: 티켓의 PC1 증상이 없어졌는지 본다.

```
Reply from 10.20.10.1: bytes=32 time<1ms TTL=255
...
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
```

6. 상단의 「채점」을 누른다. 18개 항목 26점이 모두 맞아야 한다. 시작 상태는 8/26점이었다.

![화면 9-13](images/ch09/screen-09-13.png)

**화면 9-13.** nb-09b 채점 결과 26/26점. 항목은 nb-09a와 같다.
<!-- 촬영: nb-09b 정답 적용 뒤 「채점」 대화 상자. shots/ch09.json 09-13 -->

이 실습의 진단을 장애 실습 순서로 정리하면 표 9-10과 같다.

**표 9-10.** 실습 9-2의 진단 기록.

| 전화기 | 증상 | 가설(단계) | 확인 명령 | 원인 | 조치 | 재발 확인 |
|---|---|---|---|---|---|---|
| Phone1 | 전원 없음, PC1 `transmit failed` | 1 전원 | `show power inline`(C9-37), `show running-config interface`(C9-38) | `power inline never` | `power inline auto`(C9-39) | `Oper on`, PC1 `10.20.10.12`(C9-40) |
| Phone2 | 데이터 대역 주소, 음성 VLAN 없음 | 2 음성 VLAN | `show interfaces switchport`, `show cdp neighbors`(C9-41) | `no cdp enable` | `cdp enable`(C9-43) | CDP 이웃 4개, 주소 `10.20.50.12`(C9-44) |
| 세 대 모두 | TFTP 서버 `10.20.100.10`에서 설정 파일을 받지 못함 | 3 TFTP 주소 | 전화기 창, `show running-config | section pool VOICE`(C9-45) | 옵션 150 값 오류 | `option 150 ip 10.20.50.1`(C9-46) | `Registered 3`(C9-46), 통화 「연결됨」 |

진단을 옵션 150부터 시작해도 결과는 같다. 다만 그 경우 Phone3이 먼저 혼자 등록하므로 `auto assign`에 따라 Phone3이 1001을 받는다. 채점은 1001~1003 가운데 하나면 맞으므로 점수는 같다.

#### 결과가 다를 때

- `power inline auto`를 넣었는데 Phone1이 켜지지 않는다: `show power inline`의 첫 줄 `Remaining`이 남아 있는지, 다른 포트를 고친 것은 아닌지 본다.
- Phone2가 여전히 데이터 대역이다: `cdp enable`을 Fa0/2에 넣었는지, 전역 설정에 `no cdp run`이 없는지 본다.
- 옵션 150을 고쳤는데 등록되지 않는다: 값이 `10.20.50.1`인지, 고친 풀이 VOICE인지(DATA 풀에 넣지 않았는지) 본다.
- 채점의 `CME 음성 풀 옵션 150`은 맞는데 전화기 등록 항목이 틀린다: 옵션을 DATA 풀에 넣었는지 `show running-config | section dhcp`로 본다. 채점은 어느 풀이든 그 줄이 있으면 맞게 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `C9-39-SW1.txt`, `C9-46-CME.txt`를 붙여 넣는다.

## 9.8 실제 장비와의 차이

- 음성 매체(RTP)는 흐르지 않는다. 통화 결과는 등록 상태와 두 전화기 사이의 UDP 경로로 정한다. `show call active voice brief`의 `dur`, `tx`, `rx`는 0이다(C9-30). 실제 장비는 통화 시간과 음성 패킷 수를 센다.
- CoS 신뢰와 `mls qos` 설정은 저장하고 `show mls qos interface`에 보이지만 음성 품질이나 출력 대기열에 영향을 주지 않는다. `auto qos voip cisco-phone`은 받아 저장하지만 실제 장비와 달리 대기열 설정 줄을 만들지 않는다.
- 시뮬레이션 모드는 TFTP와 SCCP를 포트 번호가 있는 UDP·TCP 이벤트로만 기록한다(표 9-8). 실제 장비라면 TFTP 읽기 요청(파일 이름 포함)과 데이터, SCCP의 등록 메시지가 오간다. NetSim은 망이 바뀔 때마다 모든 전화기의 4·5단계를 다시 확인하므로 PC 하나의 DHCP에도 전화기 세 대의 이벤트가 따라 나온다. 실제 전화기는 등록한 뒤 TCP 연결을 유지하고 keepalive를 보낸다.
- 전화기는 망이 바뀔 때마다 주소와 옵션 150을 다시 확인하므로 VLAN이나 풀을 고친 뒤 다시 시작하지 않아도 된다(9.4의 상자). 실제 전화기는 다시 시작해야 한다.
- `show vlan brief`는 음성 VLAN 포트를 데이터 VLAN 줄에만 보인다(C9-10). 실제 장비의 표시는 확인하지 못했다(NA 4.7과 같다).
- `show cdp neighbors`의 `Holdtme`이 늘 163(전화기)과 171(라우터)이다. 실제 장비는 180초에서 줄어들다가 이웃이 CDP를 보낼 때(기본 60초마다) 다시 180이 된다. 첫 줄 `Capability Codes`의 목록에 `M - Two-port Mac Relay` 같은 코드가 빠져 있다.
- 전원이 없는 전화기의 창에 「음성 VLAN」이 포트 설정 값으로 나온다(표 9-9의 Phone1). 실제 전화기는 켜지지 않았으므로 아무 정보도 없다.
- `show ephone-dn summary`의 `ST`가 통화 중에도 `IDLE`이다. 통화 중인 회선은 `show ephone registered`의 `CONNECTED`로 확인한다(C9-30).
- `show mac address-table interface <포트>`와 `show mac address-table vlan <번호>`가 거르지 않고 전체 표를 보인다. C9-33에서는 전체 표를 읽는다.
- `show running-config interface <포트>`의 `Current configuration :` 바이트 수가 포트 설정과 상관없이 120이다(C9-38, C9-42).
- 시뮬레이션 이벤트 상세에서 PC2의 브로드캐스트를 플러딩한 포트가 `Gi0/1, PC`로 나온다(화면 9-9). 실제로 나간 포트는 Gi0/1과 Fa0/1이다. 같은 이벤트 목록에서 CME가 전화기에 보낸 TFTP·TCP 응답은 SW1을 지나는 줄(17번 등)의 종류 칸에 동작이 비어 있고, 전화기가 받는 줄(18번 등)의 「이전 장비」가 `-`이다.

## 9.9 정리

- 음성 VLAN은 액세스 포트에 데이터 VLAN과 함께 넣는 두 번째 VLAN이다. 전화기는 자기 프레임에 음성 VLAN 태그를 달고, 전화기 뒤의 PC는 태그 없이 보내 데이터 VLAN으로 간다. SW1 Fa0/1의 MAC 주소 표에 VLAN 10의 PC1과 VLAN 50의 Phone1이 함께 있었고(C9-33), 같은 Fa0/2로 들어온 PC2의 프레임은 태그가 없고 Phone2의 프레임은 `802.1Q 태그 VLAN 50`이 있었다(화면 9-9, 9-10).
- PoE는 스위치 포트가 케이블로 전화기에 전원을 준다. `show power inline`의 `Admin`·`Oper`·`Power` 칸으로 포트별 상태를 본다(표 9-3). CDP는 이웃 장비를 알리고, 음성 VLAN 포트에서는 전화기에 음성 VLAN 번호를 알린다. CDP를 끄면 전화기는 데이터 VLAN에서 주소를 받았다(C9-20).
- CoS는 802.1Q 태그의 우선순위 3비트이다(도식 9-4). `mls qos trust cos`와 `mls qos trust device cisco-phone`은 CDP로 전화기를 찾았을 때만 CoS를 믿고, CDP를 끄자 `trust state`가 `not trusted`가 되었다(C9-20). NetSim은 이 설정을 음질에 반영하지 않는다.
- 전화기 등록은 전원 → CDP로 음성 VLAN → DHCP와 옵션 150 → TFTP 설정 파일 → SCCP 등록의 순서이다(도식 9-5). 전화기 창의 상태 칸이 멈춘 단계를 알려 준다(표 9-6).
- CME는 `telephony-service`에서 상한(`max-ephones`, `max-dn`), 자동 배정(`auto assign`), 등록 주소(`ip source-address`), 설정 파일(`create cnf-files`)을 정한다. `ephone-dn`은 번호, `ephone`은 MAC으로 구분하는 전화기이고 `button`이 둘을 잇는다(표 9-4). 등록한 전화기의 `ephone`은 CME가 자동으로 만들었다(C9-27).
- 등록되지 않은 전화기는 아래 단계부터 하나씩 확인하고 하나씩 고친다(도식 9-6). 실습 9-2에서 전원, CDP, 옵션 150을 차례로 고쳤고, 앞의 두 전화기는 고친 뒤에도 다음 단계의 옵션 150 고장에서 멈췄다(표 9-10). 남길 기록: 표 9-6, C9-33의 MAC 주소 표, 표 9-10.

## 9.10 확인 문제

1. 스위치 포트 Fa0/5에 `switchport access vlan 20`과 `switchport voice vlan 50`이 있고 전화기 뒤에 PC가 꽂혀 있다. `show mac address-table`에서 Fa0/5에 항목이 두 개 보이는 이유를 VLAN 번호와 태그로 설명하라.
2. 실습 9-1의 끝 상태에서 SW1 Fa0/1에 `no cdp enable`을 넣으면 Phone1은 어느 VLAN에서 어느 주소 대역을 받고, 전화기 창 상태 칸의 이유는 무엇이 되는가? Fa0/1의 `show mls qos interface`에서 `trust state`는 어떻게 되는가?
3. 등록 다섯 단계를 순서대로 쓰고, 단계마다 NetSim에서 확인할 명령이나 화면을 하나씩 짝지어라.
4. 실습 9-1에서 `max-ephones 3` 대신 `max-ephones 2`를 넣으면 세 전화기는 어떻게 되는가? `show ephone summary`의 마지막 줄을 예측하라.
5. `ephone-dn`과 `ephone`의 차이를 쓰고, `auto assign 1 to 3`이 없을 때 전화기 한 대에 1002를 붙이려면 무엇을 설정해야 하는지 쓰라.
6. 실습 9-2와 같은 티켓에서 옵션 150부터 고치면 어떤 결과가 나오는지 쓰고, 전원부터 확인하는 것이 나은 이유를 쓰라.

### 답

1. 전화기는 CDP로 받은 음성 VLAN 50의 태그를 달아 보내므로 스위치는 전화기의 MAC을 VLAN 50에서 배운다. PC는 태그 없이 보내므로 스위치는 PC의 MAC을 포트의 액세스 VLAN 20에서 배운다. 포트 하나에 VLAN이 둘이므로 항목도 둘이다(C9-33).
2. Phone1은 음성 VLAN 번호를 받지 못해 태그 없이 보내므로 데이터 VLAN 10에서 `10.20.10.0/24` 주소를 받는다. DATA 풀에는 옵션 150이 없어 이유는 「TFTP 서버 주소 없음 (DHCP 옵션 150)」이다. CDP로 전화기를 찾지 못하므로 `trust state`는 `not trusted`이다(C9-20의 Phone3과 같다).
3. 전원(`show power inline`) → 음성 VLAN 번호(`show cdp neighbors`, 전화기 창의 음성 VLAN 칸, 전화기 주소의 대역) → 주소와 TFTP 주소(`show ip dhcp binding`, 전화기 창의 TFTP 서버 칸, 풀의 `option 150`) → 설정 파일(전화기 창 상태 칸, 시뮬레이션 모드의 UDP 69 이벤트) → 등록(`show ephone registered`, `show logging | include IPPHONE`).
4. 먼저 등록한 두 대만 등록되고 세 번째 전화기는 「ephone 수 초과 (max-ephones)」로 등록되지 않는다. `show ephone summary`의 마지막 줄은 `Max 2, Registered 2, Unregistered 0, Deceased 0`이다(표 9-5).
5. `ephone-dn`은 내선 번호를 가진 회선이고 `ephone`은 MAC 주소로 구분하는 전화기 한 대이다. `ephone <태그>` 모드에서 `mac-address <전화기 MAC>`과 `button 1:2`를 넣어 그 전화기의 1번 단추에 `ephone-dn 2`(1002)를 붙인다(C9-27의 형식).
6. Phone3만 등록되고 `auto assign`에 따라 1001을 받는다. Phone1은 전원이 없고 Phone2는 데이터 VLAN에 있어 옵션 150을 고쳐도 등록되지 않는다. 아래 단계가 정상이어야 위 단계의 고장이 드러나므로, 전원부터 올라가면 고친 결과를 한 단계씩 확인할 수 있다(도식 9-6, 표 9-10).

## 참고 자료

- [1] IEEE 802.3 Ethernet Working Group(802.3af·at·bt PoE 포함). https://www.ieee802.org/3/
- [2] IEEE 802.1Q, Bridges and Bridged Networks(PCP 칸). https://standards.ieee.org/ieee/802.1Q/10323/
- [3] RFC 2132, DHCP Options and BOOTP Vendor Extensions(옵션 66 TFTP 서버 이름). https://www.rfc-editor.org/rfc/rfc2132
- [4] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350
- [5] RFC 3550, RTP: A Transport Protocol for Real-Time Applications. https://www.rfc-editor.org/rfc/rfc3550
- [6] Cisco, Unified Communications Manager Express 지원 문서 목록(System Administrator Guide 포함). https://www.cisco.com/c/en/us/support/unified-communications/unified-communications-manager-express/series.html
- [7] Cisco, "Configuring Voice VLAN", Catalyst 1000 VLAN 설정 안내서. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst1000/software/releases/15_2_7_e/configuration_guides/vlan/b_1527e_vlan_c1000_cg/configuring_voice_vlan.html

이 장의 끝 상태(nb-09a 정답: SW1의 음성 VLAN 50과 CoS 신뢰, CME의 DATA·VOICE 풀과 telephony-service)와 그 설정 순서가 10장 종합 구축의 출발점이다.

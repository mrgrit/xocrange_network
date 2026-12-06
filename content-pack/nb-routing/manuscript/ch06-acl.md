# 6장. ACL로 트래픽 거르기

> 원고 상태: 초안(2026-12-07). 시뮬레이터 실측 반영(xoc-netsim bff949b). 화면 촬영 반영.

누리마켓 본사는 5장에서 인터넷에 연결되었다. 손님 무선 VLAN 40의 PC도 PAT로 INET에 나가고, 같은 경로로 영업 VLAN의 PC와 경영지원 VLAN의 사내 웹 서버 `WEB-HQ`에도 닿는다. 보안 점검에서 손님 VLAN의 사용자가 사내 서버에 접속을 시도한 기록이 나왔다. 지금까지 라우터와 L3 스위치는 목적지 경로만 있으면 어떤 패킷이든 넘겼다. 라우터가 지나가는 패킷을 주소·프로토콜·포트로 골라 통과시키거나 버리려면 목록을 어떻게 쓰고 어디에 걸어야 하는가?

## 학습 목표

1. ACL이 항목을 위에서부터 비교해 첫 일치에서 멈추고 끝에 보이지 않는 deny가 있다는 것을 `show access-lists`의 적중 수로 확인한다.
2. 와일드카드 마스크로 호스트 하나, 대역 하나, 대역의 일부(`/26` 범위)를 고르는 항목을 쓰고 PC별 통과 여부를 예측한다.
3. 이름 ACL의 순서 번호로 항목을 끼워 넣고 지우며, 번호 ACL을 `no access-list`로 지우면 목록 전체가 사라진다는 것을 확인한다.
4. 표준 ACL은 목적지 가까이, 확장 ACL은 출발지 가까이 거는 이유를 설명하고 방향(in·out)을 정해 적용한다.
5. `access-class`로 VTY 접속을 관리용 주소에서만 받게 하고 허용·거부 시험으로 확인한다.

![도식 6-1](images/ch06/diagram-06-01.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-01.mmd -->

**도식 6-1.** 6장 학습 순서.

## 준비와 완료 기준

| 항목 | 내용 |
|---|---|
| 실행 위치 | 학습자 PC의 브라우저에서 연 xOC NetSim. 라우터·L3 스위치 창의 콘솔, PC 창의 「명령 프롬프트」 탭, 상단 「시뮬레이션」 단추와 오른쪽 이벤트 창 |
| 선행 조건 | 3장(3.2의 와일드카드 마스크와 표 3-2), 4장(DHCP의 UDP 67·68과 릴레이), 5장(5.4의 표준 ACL 1을 주소 목록으로 쓰기, 5.7의 누리마켓 인터넷 연결), NA 1장(1.6의 VTY, 텔넷과 SSH), NA 2장(시뮬레이션 모드) |
| 실습 랩 | `NB 6-2 — 표준·확장·이름 ACL과 VTY 접근 제한`(nb-06b-acl, 6.1 직접 확인과 실습 6-2), `NB 6-1 — 와일드카드와 순서 번호`(nb-06a-acl-wildcard-seq, 실습 6-1), `NB 6-3 — 누리마켓 손님 VLAN 격리와 관리 접속 제한`(nb-06c-guest-acl, 실습 6-3) |
| 완료 기준 | nb-06a에서 SRV-IN 첫 줄이 `5 deny tcp host 10.20.10.70 …`, PC-B만 웹 거부, PC-A·PC-D만 프린터 허용, 채점 19/19점. nb-06b에서 PC-GUEST → PC-HR 차단, PC-STAFF·PC-GUEST의 `nslookup portal.nurimarket.example` 응답, PC-ADMIN만 텔넷 로그인 화면, 채점 20/20점. nb-06c에서 PC-40 → INET 성공·사내 대역 실패, PC-99만 SSH 접속, 채점 28/28점(각 100%) |
| 남길 기록 | nb-06b SRVGW의 `show access-lists` 적중 수(C6-05, C6-10), nb-06a SRV-IN의 끼워 넣기 전·후(C6-17, C6-22), nb-06c `HQ-D1`의 `show access-lists GUEST-IN` 적중 수(C6-56) |
| 원상복구 | 랩 다시 불러오기. nb-06c의 끝 상태(정답 적용)가 7장 실습 7-2의 시작 상태이다 |

## 6.1 ACL은 위에서부터 비교한다

ACL(Access Control List, 접근 제어 목록)은 `permit`(허용)과 `deny`(거부) 항목을 순서대로 늘어놓은 목록이다. 항목 하나를 ACE(Access Control Entry)라고도 한다. 목록만 만들어서는 아무 일도 일어나지 않는다. 인터페이스에 방향을 정해 걸면, 그 인터페이스를 그 방향으로 지나는 IPv4 패킷마다 라우터가 목록을 비교해 통과시키거나 버린다. 5장 5.4에서 NAT 변환 대상을 고른 `access-list 1`도 같은 형식의 목록이지만 인터페이스에 걸지 않았으므로 패킷을 버리지 않았다.

### 시뮬레이터에서 직접 확인: 두 줄짜리 목록

NetSim 상단의 「실습」에서 `NB 6-2 — 표준·확장·이름 ACL과 VTY 접근 제한`을 연다. 라우터 CORE와 SRVGW가 직원 LAN, 게스트 LAN, 서버 대역, 경영지원팀 LAN을 잇는다(도식 6-2). 주소와 정적 경로가 모두 들어 있어 지금은 모든 PC가 서로 통신된다. 이 절의 확인은 랩을 다시 불러와 6.5의 실습 6-2로 다시 시작한다.

![도식 6-2](images/ch06/diagram-06-02.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-02.mmd -->

**도식 6-2.** nb-06b 구성. CORE–SRVGW 링크는 `10.255.0.0/30`(CORE `.1`, SRVGW `.2`)이다. 네 LAN의 게이트웨이는 각 라우터 인터페이스의 `.1`이다.

정책은 "게스트 LAN(`10.20.40.0/24`)은 경영지원팀 LAN에 들어가지 못한다"이다. 먼저 지금 상태를 본다.

**C6-01.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 게스트 PC가 경영지원팀 PC-HR에 닿는지 본다.

```
Request timed out.
Request timed out.
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
```

앞 두 요청은 CORE와 SRVGW가 다음 장비의 MAC 주소를 ARP로 찾는 동안 버려졌다(NA 2장). 세 번째부터 응답이 온다. 게스트가 경영지원팀에 닿는다.

SRVGW에 두 줄짜리 목록을 만들어 경영지원팀 쪽 인터페이스에 건다. 명령의 형식은 6.3, 거는 위치는 6.5에서 설명하고 여기서는 따라 입력한다.

**C6-02.** SRVGW 콘솔
```ios
SRVGW> enable
SRVGW# configure terminal
SRVGW(config)# access-list 15 deny 10.20.40.0 0.0.0.255
SRVGW(config)# access-list 15 permit any
SRVGW(config)# interface GigabitEthernet0/1
SRVGW(config-if)# ip access-group 15 out
SRVGW(config-if)# end
```
- 목적: 번호 15인 목록에 "출발지가 `10.20.40.0/24`이면 거부", "그 밖은 모두 허용" 두 줄을 넣고, Gi0/1(경영지원팀 쪽)에서 나가는 패킷에 적용한다.

`access-list 15 deny 10.20.40.0 0.0.0.255`의 `10.20.40.0 0.0.0.255`는 3장 3.2의 와일드카드 마스크 형식이다. 앞 세 옥텟이 `10.20.40`인 주소를 고른다. `permit any`의 `any`는 모든 주소이다. `ip access-group 15 out`은 목록 15를 이 인터페이스의 나가는 방향에 건다.

**C6-03.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 게스트에서 PC-HR로 가는 패킷이 버려지는지 본다.

```
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
```

네 요청 모두 SRVGW(`10.20.30.1`)가 "목적지에 닿을 수 없다"는 ICMP 메시지를 돌려보냈다. 라우터는 ACL로 버린 패킷의 출발지에 ICMP 목적지 도달 불가(type 3)를 보낸다. 응답이 아예 없는 `Request timed out.`과 다르므로, 이 줄이 보이면 경로는 있고 중간의 장비가 거절했다고 읽는다.

**C6-04.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 직원 PC는 여전히 PC-HR에 닿는지 본다.

```
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
```

**C6-05.** SRVGW 콘솔
```ios
SRVGW> enable
SRVGW# show access-lists
```
- 목적: 두 줄이 각각 몇 번 일치했는지 본다.

```
Standard IP access list 15
    10 deny 10.20.40.0, wildcard bits 0.0.0.255 (4 matches)
    20 permit any (4 matches)
```

`show access-lists`는 장비의 모든 ACL을 항목과 함께 보인다. 첫 줄은 목록의 종류(`Standard`, 출발지만 보는 표준 ACL)와 이름(`15`)이다. 항목 앞의 `10`, `20`은 순서 번호이다(6.4). 괄호 안의 `(4 matches)`가 적중 수, 곧 그 줄과 일치한 패킷 수이다. 게스트의 요청 네 개는 10번 줄에서, 직원의 요청 네 개는 20번 줄에서 결정되었다. 표준 ACL에서 와일드카드가 있는 항목은 `10.20.40.0, wildcard bits 0.0.0.255`로 표시된다.

![화면 6-1](images/ch06/screen-06-01.png)

**화면 6-1.** 두 줄짜리 ACL 15의 적중 수. 게스트의 요청은 10번 줄, 직원의 요청은 20번 줄에서 결정되었다.
<!-- 촬영: nb-06b, pre로 C6-01~C6-04(PC-GUEST ping, SRVGW ACL 15 두 줄과 Gi0/1 out, PC-GUEST·PC-STAFF ping), SRVGW 콘솔 enable 뒤 show access-lists. shots/ch06.json 06-01 -->

라우터는 패킷 하나를 목록의 첫 줄부터 비교한다. 일치하는 줄을 찾으면 그 줄의 `permit`이나 `deny`를 실행하고 비교를 멈춘다. 이것이 첫 일치(first match) 규칙이다. 게스트의 요청은 10번 줄에 일치했으므로 20번 줄 `permit any`에는 가지 않았다. 직원의 요청은 10번 줄에 맞지 않아 20번 줄로 내려갔다.

`permit any`가 왜 필요한지 보려고 두 번째 줄만 지운다. 번호 ACL은 전역 설정 모드의 `access-list` 명령으로 만들었으므로 앞에 `no`를 붙여 본다.

**C6-06.** SRVGW 콘솔, 특권 EXEC 모드
```ios
SRVGW# configure terminal
SRVGW(config)# no access-list 15 permit any
SRVGW(config)# end
SRVGW# show access-lists
SRVGW# show running-config | include access
```
- 목적: `permit any` 한 줄을 지우려 하고 결과를 확인한다.

```
SRVGW#show access-lists
SRVGW#show running-config | include access
 ip access-group 15 out
```

`show access-lists`가 아무것도 보이지 않는다. 목록 15 전체가 지워졌다. 번호 ACL에서 `no access-list 15 …`는 뒤에 무엇을 적든 목록을 통째로 지운다[1]. 인터페이스의 `ip access-group 15 out` 줄은 남아 있다.

**C6-07.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 목록이 없는 ACL 번호가 걸린 인터페이스에서 게스트가 어떻게 되는지 본다.

```
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
```

게스트가 다시 PC-HR에 닿는다. 인터페이스에 걸린 번호의 목록이 없으면 라우터는 모든 패킷을 통과시킨다. 번호 ACL을 고치다 목록을 지운 순간 정책이 사라지므로, 번호 ACL의 한 줄을 고칠 때는 6.4의 순서 번호 방식을 쓴다. 이번에는 거부 줄 하나만 다시 넣는다.

**C6-08.** SRVGW 콘솔, 특권 EXEC 모드
```ios
SRVGW# configure terminal
SRVGW(config)# access-list 15 deny 10.20.40.0 0.0.0.255
SRVGW(config)# end
SRVGW# show access-lists
```
- 목적: 거부 줄 하나만 있는 목록을 만든다.

```
Standard IP access list 15
    10 deny 10.20.40.0, wildcard bits 0.0.0.255
```

**C6-09.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 목록에 맞는 줄이 없는 직원 PC의 요청이 어떻게 되는지 본다.

```
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
```

직원 PC도 막혔다. 목록에는 게스트를 거부하는 줄뿐인데 직원의 요청까지 버려졌다.

**C6-10.** SRVGW 콘솔, 특권 EXEC 모드
```ios
SRVGW# show access-lists
SRVGW# ping 10.20.30.10
```
- 목적: 직원의 요청이 어느 줄에 걸렸는지 적중 수로 확인하고, SRVGW 자신은 PC-HR에 닿는지 본다.

```
Standard IP access list 15
    10 deny 10.20.40.0, wildcard bits 0.0.0.255
SRVGW#ping 10.20.30.10
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.20.30.10, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

10번 줄에는 적중 수가 없다. 직원의 요청은 10번 줄에 맞지 않았고, 그 아래에는 줄이 없다. 모든 ACL의 끝에는 보이지 않는 "나머지는 모두 거부" 줄이 있다. 이것을 암묵적 deny(implicit deny)라고 한다[1]. 목록의 어느 줄에도 맞지 않은 패킷은 이 줄에 걸려 버려진다. 암묵적 deny는 `show access-lists`에 나오지 않으므로 적중 수도 보이지 않는다. 그래서 허용할 트래픽이 있는 목록에는 마지막에 `permit` 줄이 있어야 한다.

SRVGW 자신의 `ping`은 성공했다. 이 요청도 Gi0/1로 나갔지만 ACL 15를 거치지 않았다. 인터페이스의 out ACL은 라우터가 다른 인터페이스에서 받아 넘기는 패킷에만 적용되고, 라우터가 스스로 만든 패킷에는 적용되지 않는다(6.5). ACL을 건 장비에서 `ping`이 된다고 PC의 통신도 된다고 판단하지 않는다. 확인은 PC에서 한다.

ACL이 패킷을 어떻게 비교하는지를 도식 6-3에 정리한다.

![도식 6-3](images/ch06/diagram-06-03.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-03.mmd -->

**도식 6-3.** ACL의 비교 순서. 위에서부터 비교해 처음 일치한 줄의 동작을 실행하고, 끝까지 일치가 없으면 암묵적 deny로 버린다.

시뮬레이션 모드는 패킷이 어느 장비에서 어느 ACL에 걸렸는지 보여 준다. 상단의 「시뮬레이션」을 눌러 켜고 직원 PC에서 요청을 하나만 보낸다.

**C6-11.** PC-STAFF 「명령 프롬프트」 탭(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.30.10
```
- 목적: 암묵적 deny에 걸린 요청을 이벤트 상세에서 본다.

```
Reply from 10.20.30.1: Destination host unreachable.
...
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 목록에서 4번 줄(CORE → SRVGW, `ICMP 버림`)을 누른다.

![화면 6-2](images/ch06/screen-06-02.png)

**화면 6-2.** SRVGW가 직원의 요청을 버린 이벤트의 상세. 「장비 안 결정」 2번 줄이 버린 이유이다.
<!-- 촬영: nb-06b, pre로 SRVGW에 deny 한 줄짜리 ACL 15와 Gi0/1 out, PC-STAFF ping 10.20.30.10(ARP 채움), 시뮬레이션 켬, PC-STAFF ping -n 1 10.20.30.10, 이벤트 4번 선택. shots/ch06.json 06-02 -->

「장비 안 결정」 1번 줄 `라우팅 표에서 10.20.30.0/24 직접 연결 → Gi0/1`은 SRVGW가 나갈 인터페이스를 Gi0/1로 정했다는 뜻이다. 2번 줄 `출력 ACL 15 마지막의 암시적 deny에 걸려 버림 (Gi0/1)`이 버린 이유이다. 「나간 계층」이 `없음`이므로 패킷은 SRVGW를 떠나지 못했다. 5~8번 이벤트는 SRVGW가 만든 ICMP 목적지 도달 불가가 PC-STAFF로 돌아가는 길이다. 줄에 걸린 경우에는 `입력 ACL 15 10번 줄 "deny 10.20.40.0 0.0.0.255"에 걸려 버림`처럼 순서 번호와 항목이 나온다(6.5의 화면 6-5). 확인한 뒤 「시뮬레이션」을 다시 눌러 끄고 랩을 다시 불러온다.

## 6.2 와일드카드 마스크로 고르기

ACL 항목은 주소를 "주소 + 와일드카드 마스크" 한 쌍으로 고른다. 와일드카드 마스크는 3장 3.2에서 OSPF `network` 명령에 쓴 것과 같은 규칙이다. 비트가 0인 자리는 패킷의 주소가 항목의 주소와 같아야 하고, 1인 자리는 무엇이든 된다. 대역 하나를 고를 때는 서브넷 마스크를 뒤집은 값을 쓴다(3장 표 3-2). `10.20.40.0 0.0.0.255`는 `/24` 대역 `10.20.40.0`~`10.20.40.255`이다.

ACL에는 자주 쓰는 두 경우를 줄여 쓰는 키워드가 있다.

- `host 10.20.10.70`은 `10.20.10.70 0.0.0.0`의 줄임이다. 32비트가 모두 같아야 하므로 주소 하나이다.
- `any`는 `0.0.0.0 255.255.255.255`의 줄임이다. 모든 비트가 무엇이든 되므로 모든 주소이다.

와일드카드 마스크는 대역의 일부도 고를 수 있다. `10.20.10.0 0.0.0.63`의 넷째 옥텟 와일드카드 63은 비트로 `00111111`이다. 위 두 비트만 0이므로 넷째 옥텟의 위 두 비트가 `00`인 주소, 곧 `.0`~`.63`의 64개 주소를 고른다. 범위의 크기가 2의 거듭제곱(4, 8, 16, 32, 64, 128)이고 시작 주소가 그 크기의 배수이면 와일드카드 하나로 고를 수 있다. 와일드카드 값은 "크기 - 1"이다.

**표 6-1.** 와일드카드 마스크로 고르는 범위(앞 세 옥텟 `10.20.10`).

| 항목에 쓰는 값 | 넷째 옥텟 와일드카드(비트) | 고르는 주소 |
|---|---|---|
| `host 10.20.10.70` | 0 (`00000000`) | `10.20.10.70` 하나 |
| `10.20.10.0 0.0.0.63` | 63 (`00111111`) | `.0`~`.63` |
| `10.20.10.64 0.0.0.63` | 63 (`00111111`) | `.64`~`.127` |
| `10.20.10.128 0.0.0.127` | 127 (`01111111`) | `.128`~`.255` |
| `10.20.10.0 0.0.0.255` | 255 (`11111111`) | `.0`~`.255`(`/24` 전체) |
| `10.0.0.0 0.255.255.255` | 둘째~넷째 옥텟 전체 | `10.0.0.0/8` 전체 |
| `any` | 모든 비트 1 | 모든 주소 |

실습 6-1의 영업 LAN에는 PC 네 대가 `.10`, `.70`, `.130`, `.200`에 있다. 각 주소의 넷째 옥텟을 비트로 바꿔 `10.20.10.0 0.0.0.63`에 맞는지 예측한다.

**표 6-2.** `10.20.10.0 0.0.0.63`에 대한 네 PC의 예측.

| PC | 넷째 옥텟 | 비트 | 위 두 비트 | 일치 |
|---|---|---|---|---|
| PC-A | 10 | `00001010` | `00` | 예 |
| PC-B | 70 | `01000110` | `01` | 아니요 |
| PC-C | 130 | `10000010` | `10` | 아니요 |
| PC-D | 200 | `11001000` | `11` | 아니요 |

PC-D(`.200`)는 이 항목에 맞지 않으므로, PC-D까지 허용하려면 `host 10.20.10.200` 줄을 하나 더 둔다. 예측은 실습 6-1의 C6-24~C6-27에서 시험한다.

### 실습 6-1. 와일드카드와 순서 번호 (약 30분)

- 목표: 앞 담당자가 만든 이름 확장 ACL `SRV-IN`을 읽고 순서 번호로 고친다. 프린터 사용 정책을 이름 표준 ACL `PRN-ALLOW`로 만들어 건다. 6.2~6.4에 걸쳐 이어서 한다.
- 랩: `NB 6-1 — 와일드카드와 순서 번호`. R1에 영업 LAN, 프린터 LAN, 서버 LAN이 붙어 있다(도식 6-4). R1의 Gi0/2(서버 쪽)에는 SRV-IN이 나가는 방향으로 걸려 있고 프린터 쪽에는 ACL이 없다. ACL을 지우고 새로 만들지 말고 순서 번호로 고친다.
- 예제: `examples/ch06/`

![도식 6-4](images/ch06/diagram-06-04.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-04.mmd -->

**도식 6-4.** nb-06a 구성. SRV-IN은 시작 상태에 걸려 있고, PRN-ALLOW는 이 실습에서 만들어 건다.

1. NetSim 상단의 「실습」에서 `NB 6-1 — 와일드카드와 순서 번호`를 연다. 과제 창의 정책은 두 가지이다. PC-B(`.70`)는 웹 서버의 웹(TCP 80)을 쓰지 못하고, 프린터 LAN에는 영업 LAN의 `.0`~`.63`과 `.200`만 닿는다.

2. 와일드카드로 쓴 항목이 어떻게 저장되는지 시험용 목록 TEST로 본다.

**C6-12.** R1 콘솔
```ios
R1> enable
R1# configure terminal
R1(config)# ip access-list standard TEST
R1(config-std-nacl)# permit 10.20.10.70 0.0.0.0
R1(config-std-nacl)# permit 10.20.10.77 0.0.0.63
R1(config-std-nacl)# permit any
R1(config-std-nacl)# end
R1# show access-lists TEST
```
- 목적: 와일드카드 `0.0.0.0`, 범위 중간 주소에 쓴 `0.0.0.63`, `any`가 각각 어떻게 저장되는지 본다. `ip access-list standard TEST`는 이름 표준 ACL을 만들고 프롬프트를 `R1(config-std-nacl)#`로 바꾼다(6.3).

```
Standard IP access list TEST
    10 permit 10.20.10.70
    20 permit 10.20.10.64, wildcard bits 0.0.0.63
    30 permit any
```

10번 줄은 와일드카드 `0.0.0.0`이 빠지고 주소 하나로 저장되었다. 표준 ACL은 호스트 항목을 주소만으로 보인다. 20번 줄은 입력한 `10.20.10.77`이 `10.20.10.64`로 바뀌었다. IOS는 와일드카드가 1인 비트를 주소에서 0으로 바꿔 저장한다(3장 C3-12의 `network`도 같은 방식이다). `.77`(`01001101`)의 아래 여섯 비트를 지우면 `.64`(`01000000`)이므로 이 줄은 `.64`~`.127`을 고른다. 범위를 쓸 때는 시작 주소를 직접 적어야 읽는 사람이 범위를 곧장 알 수 있다.

3. TEST를 지우고 장비에 남은 ACL을 본다.

**C6-13.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# no ip access-list standard TEST
R1(config)# end
R1# show access-lists
```
- 목적: 시험용 목록을 지우고 시작 상태의 SRV-IN을 확인한다.

```
Extended IP access list SRV-IN
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255
    30 permit ip any any
    40 deny ip host 10.20.10.200 any
```

이름 ACL은 `no ip access-list standard <이름>`으로 목록 전체를 지운다. 남은 SRV-IN은 `Extended`, 곧 확장 ACL이다. 6.3에서 이 네 줄을 읽는다.

#### 원상복구

6.3으로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 6.3 표준·확장·이름 ACL

표준 ACL(standard ACL)은 패킷의 출발지 주소 하나만 본다. 6.1의 ACL 15가 표준 ACL이다. 확장 ACL(extended ACL)은 프로토콜, 출발지 주소와 포트, 목적지 주소와 포트를 본다. 같은 출발지라도 어디로 가는 어떤 서비스인지에 따라 다르게 처리할 수 있다.

ACL은 번호나 이름으로 구분한다. 번호 ACL은 번호 범위가 종류를 정한다. 이름 ACL은 `ip access-list standard <이름>` 또는 `ip access-list extended <이름>`으로 만들고, 그 아래 설정 모드에서 항목을 한 줄씩 넣는다. 이름은 목록의 용도를 드러내고(`SRV-IN`, `GUEST-IN`), 6.4의 순서 번호로 한 줄씩 고치기 쉽다.

**표 6-3.** ACL의 종류와 만드는 명령.

| 종류 | 번호 범위 | 보는 값 | 번호 ACL 명령 | 이름 ACL 명령과 프롬프트 |
|---|---|---|---|---|
| 표준 | 1~99, 1300~1999 | 출발지 주소 | `access-list 15 deny 10.20.40.0 0.0.0.255` | `ip access-list standard PRN-ALLOW` → `(config-std-nacl)#` |
| 확장 | 100~199, 2000~2699 | 프로토콜, 출발지·목적지 주소, 포트 | `access-list 110 permit tcp any host 10.20.100.80 eq www` | `ip access-list extended SRV-IN` → `(config-ext-nacl)#` |

확장 ACL 항목은 정해진 순서로 칸을 적는다. 포트 칸은 프로토콜이 `tcp`나 `udp`일 때만 쓰고, 생략하면 모든 포트이다.

**표 6-4.** 확장 ACL 항목의 칸(SRV-IN 10번 줄).

| 칸 | 값 | 뜻 |
|---|---|---|
| 동작 | `permit` | 일치하면 통과 |
| 프로토콜 | `tcp` | `ip`(모든 IPv4), `tcp`, `udp`, `icmp` 등 |
| 출발지 | `10.20.10.0 0.0.0.255` | 영업 LAN 전체. `host`, `any`도 쓴다 |
| 출발지 포트 | (생략) | 모든 출발지 포트 |
| 목적지 | `host 10.20.100.80` | 웹 서버 하나 |
| 목적지 포트 | `eq www` | 목적지 포트가 80과 같음 |

`eq`는 "같다"이다. `eq` 뒤에는 포트 번호나 잘 알려진 포트의 이름을 쓴다. IOS는 `80`을 `www`, `53`을 `domain`, `67`을 `bootps`로 바꿔 보이고, 이름이 없는 `443`이나 `22`는 숫자로 보인다. 포트 번호와 서비스 이름의 대응은 IANA가 관리한다[3]. 번호·이름 ACL을 만드는 예는 [4]에 있다.

### 실습 6-1 (이어서). 확장 ACL 읽기

1. SRV-IN이 어느 인터페이스에 어느 방향으로 걸려 있는지 본다.

**C6-14.** R1 콘솔, 특권 EXEC 모드
```ios
R1# show ip interface GigabitEthernet0/2 | include access list
R1# show ip interface GigabitEthernet0/1 | include access list
```
- 목적: 서버 쪽과 프린터 쪽 인터페이스에 걸린 ACL을 확인한다.

```
  Outgoing access list is SRV-IN
  Inbound  access list is not set
R1#show ip interface GigabitEthernet0/1 | include access list
  Outgoing access list is not set
  Inbound  access list is not set
```

`show ip interface`의 `Outgoing access list`는 그 인터페이스에서 나가는 방향, `Inbound  access list`는 들어오는 방향에 걸린 ACL이다. Gi0/2에서 나가는 패킷, 곧 서버 LAN으로 가는 패킷만 SRV-IN과 비교된다.

2. SRV-IN의 네 줄을 위에서부터 읽는다. 10번은 영업 LAN에서 웹 서버의 TCP 80으로 가는 패킷을 허용한다. 20번은 영업 LAN에서 서버 LAN으로 가는 나머지 패킷을 모두 거부한다. 30번은 그 밖의 모든 패킷을 허용한다. 40번은 `.200`에서 오는 모든 패킷을 거부한다. PC-A에서 웹 접속과 `ping`을, PC-D에서 웹 접속을 시험하기 전에 각 패킷이 몇 번 줄에서 결정될지 적어 둔다. PC의 `telnet <주소> 80`은 TCP 80으로 연결만 열어 보는 방법이다. 연결이 열리면 `Open`이 나온다.

**C6-15.** PC-A 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.100.80 80
C:\> ping 10.20.100.80
```
- 목적: 웹 접속(TCP 80)은 10번 줄, `ping`(ICMP)은 20번 줄에서 결정되는지 본다.

```
Trying 10.20.100.80 ...Open

[Connection to 10.20.100.80 closed by foreign host]
C:\>ping 10.20.100.80

Pinging 10.20.100.80 with 32 bytes of data:

Reply from 10.20.100.1: Destination host unreachable.
Reply from 10.20.100.1: Destination host unreachable.
Reply from 10.20.100.1: Destination host unreachable.
Reply from 10.20.100.1: Destination host unreachable.
```

**C6-16.** PC-D 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.100.80 80
```
- 목적: `.200`의 웹 접속이 40번 줄에 걸리는지 본다.

```
Trying 10.20.100.80 ...Open
```

**C6-17.** R1 콘솔
```ios
R1> enable
R1# show access-lists SRV-IN
```
- 목적: 세 시험이 어느 줄과 일치했는지 적중 수로 확인한다.

```
Extended IP access list SRV-IN
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www (2 matches)
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255 (4 matches)
    30 permit ip any any
    40 deny ip host 10.20.10.200 any
```

10번 줄 2개는 PC-A와 PC-D의 웹 연결이다. 20번 줄 4개는 PC-A의 `ping` 네 개이다. PC-D의 웹 연결은 출발지 `.200`도 `10.20.10.0 0.0.0.255`에 들어가므로 10번 줄에서 허용되었다. 40번 줄에는 어떤 패킷도 닿지 않는다. 영업 LAN에서 서버 LAN으로 가는 패킷은 10번이나 20번에서 결정되고, 그 밖의 패킷은 30번 `permit ip any any`에서 결정된다. 첫 일치 규칙에서는 넓은 줄 뒤에 둔 좁은 줄이 쓸모없다. 좁은 줄(특정 호스트, 특정 포트)을 위에, 넓은 줄을 아래에 둔다.

#### 원상복구

6.4로 이어서 한다. 따로 할 때는 랩을 다시 불러온다.

## 6.4 순서 번호로 고치기

이름 ACL의 항목에는 순서 번호가 붙는다. 번호 없이 넣으면 마지막 번호에 10을 더한 번호가 붙는다(10, 20, 30 …). 줄 사이에 항목을 넣으려면 그 사이의 번호를 앞에 붙여 넣는다. 10번 앞에는 1~9, 10번과 20번 사이에는 11~19를 쓴다. 한 줄을 지울 때는 `no <순서 번호>`를 넣는다. 10씩 띄우는 이유가 이 끼워 넣기이다.

번호 ACL을 전역 설정 모드의 `access-list` 명령으로 고치면 새 줄은 늘 맨 끝에 붙고, `no access-list 15 …`는 6.1의 C6-06처럼 목록 전체를 지운다. 번호 ACL도 `ip access-list standard 15`로 들어가면 이름 ACL과 같은 방식으로 순서 번호를 써서 고칠 수 있다[1].

운영 중인 ACL을 고치기 전에는 `show access-lists`나 `show running-config | section ip access-list`로 지금 상태를 남긴다. 잘못 고쳤을 때 되돌릴 기준이 된다.

`remark`는 목록에 붙이는 설명 줄이다. 패킷 비교에는 쓰이지 않고 설정 파일에만 남아 목록의 의도를 적어 둔다.

### 실습 6-1 (이어서). 끼워 넣기와 지우기

1. PC-B(`10.20.10.70`)의 웹 접속을 막는 줄을 10번 앞에 끼워 넣는다. 10번 뒤에 넣으면 PC-B의 웹 연결이 10번에서 먼저 허용되므로 효과가 없다.

**C6-18.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip access-list extended SRV-IN
R1(config-ext-nacl)# 5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
R1(config-ext-nacl)# do show access-lists SRV-IN
```
- 목적: 순서 번호 5로 항목을 끼워 넣고 위치를 확인한다. 설정 모드에서 `show`를 치려면 앞에 `do`를 붙인다.

```
Extended IP access list SRV-IN
    5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www (2 matches)
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255 (4 matches)
    30 permit ip any any
    40 deny ip host 10.20.10.200 any
```

5번 줄이 맨 위에 들어갔다. 기존 줄의 번호와 적중 수는 바뀌지 않았다.

2. 어떤 패킷도 닿지 않는 40번 줄을 번호로 지운다.

**C6-19.** R1 콘솔, 이름 ACL 설정 모드
```ios
R1(config-ext-nacl)# no 40
R1(config-ext-nacl)# end
R1# show access-lists SRV-IN
```
- 목적: 40번 줄 하나만 지우고 나머지가 남았는지 본다.

```
Extended IP access list SRV-IN
    5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www (2 matches)
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255 (4 matches)
    30 permit ip any any
```

40번만 없어졌다. 지우기 전과 같은 동작을 하는 목록이다. 40번은 처음부터 어떤 패킷도 결정하지 않았기 때문이다.

3. PC-B와 PC-C에서 웹 접속을 시험한다.

**C6-20.** PC-B 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.100.80 80
```
- 목적: PC-B의 웹 연결이 5번 줄에서 거부되는지 본다.

```
Trying 10.20.100.80 ...
% Connection timed out; remote host not responding
```

**C6-21.** PC-C 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.100.80 80
```
- 목적: 다른 영업 PC의 웹 연결은 여전히 열리는지 본다.

```
Trying 10.20.100.80 ...Open
```

PC-B는 연결 요청이 R1에서 버려져 `Connection timed out`으로 끝났다. PC-C는 5번 줄에 맞지 않아 10번 줄에서 허용되었다.

**C6-22.** R1 콘솔
```ios
R1> enable
R1# show access-lists SRV-IN
```
- 목적: 두 시험이 어느 줄에서 결정되었는지 확인한다.

```
Extended IP access list SRV-IN
    5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www (1 match)
    10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www (3 matches)
    20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255 (4 matches)
    30 permit ip any any
```

5번 줄 `(1 match)`가 PC-B, 10번 줄이 2개에서 3개로 늘어난 것이 PC-C이다.

![화면 6-3](images/ch06/screen-06-03.png)

**화면 6-3.** 5번 줄을 끼워 넣고 40번 줄을 지운 뒤의 SRV-IN. 5번 줄에 PC-B의 연결 하나가 걸렸다.
<!-- 촬영: nb-06a, pre로 C6-15·C6-16 시험, R1에 C6-18·C6-19 설정, C6-20·C6-21 시험, R1 콘솔 enable 뒤 show access-lists SRV-IN. shots/ch06.json 06-03 -->

4. 프린터 정책을 이름 표준 ACL로 만든다. 표준 ACL은 출발지만 보므로 영업 LAN 쪽(Gi0/0 in)에 걸면 PC-B·PC-C가 웹 서버로 가는 패킷까지 막는다. 목적지인 프린터 LAN 쪽 인터페이스(Gi0/1)의 나가는 방향에 건다. 이유는 6.5에서 nb-06b로 확인한다.

**C6-23.** R1 콘솔, 특권 EXEC 모드
```ios
R1# configure terminal
R1(config)# ip access-list standard PRN-ALLOW
R1(config-std-nacl)# remark 영업 LAN 앞 64개 주소와 10.20.10.200만 프린터 사용
R1(config-std-nacl)# permit 10.20.10.0 0.0.0.63
R1(config-std-nacl)# permit host 10.20.10.200
R1(config-std-nacl)# exit
R1(config)# interface GigabitEthernet0/1
R1(config-if)# ip access-group PRN-ALLOW out
R1(config-if)# end
R1# show access-lists PRN-ALLOW
```
- 목적: 첫 줄에 정책 설명을 달고 `.0`~`.63`과 `.200`만 허용하는 목록을 만들어 프린터 쪽 Gi0/1 out에 건다.

```
Standard IP access list PRN-ALLOW
    10 permit 10.20.10.0, wildcard bits 0.0.0.63
    20 permit 10.20.10.200
```

`remark` 줄은 `show access-lists`에 나오지 않고 순서 번호도 받지 않는다. 그래서 첫 `permit`이 10번이다. 마지막에 `permit any`를 두지 않았으므로 두 줄에 맞지 않는 출발지는 암묵적 deny에 걸린다. 이 목록에서는 의도한 동작이다.

5. 네 PC에서 프린터로 `ping`을 보내 표 6-2의 예측과 비교한다.

**C6-24.** PC-A 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.200.10
```
- 목적: `.10`이 10번 줄에서 허용되는지 본다.

```
Request timed out.
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
```

**C6-25.** PC-B 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.200.10
```
- 목적: `.70`이 암묵적 deny에 걸리는지 본다.

```
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
```

**C6-26.** PC-C 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.200.10
```
- 목적: `.130`이 암묵적 deny에 걸리는지 본다.

```
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
Reply from 10.20.200.1: Destination host unreachable.
```

**C6-27.** PC-D 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.200.10
```
- 목적: `.200`이 20번 줄에서 허용되는지 본다.

```
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
Reply from 10.20.200.10: bytes=32 time<1ms TTL=127
```

PC-A의 첫 요청은 R1이 프린터의 MAC 주소를 ARP로 찾는 동안 버려졌다. 결과는 표 6-2의 예측과 일치한다. PC-A·PC-D는 허용, PC-B·PC-C는 거부이다.

**C6-28.** R1 콘솔
```ios
R1> enable
R1# show access-lists PRN-ALLOW
R1# show running-config | section ip access-list
```
- 목적: 적중 수와 설정 파일에 저장된 형태를 본다.

```
Standard IP access list PRN-ALLOW
    10 permit 10.20.10.0, wildcard bits 0.0.0.63 (4 matches)
    20 permit 10.20.10.200 (4 matches)
R1#show running-config | section ip access-list
ip access-list extended SRV-IN
 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www
 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255
 permit ip any any
ip access-list standard PRN-ALLOW
 remark 영업 LAN 앞 64개 주소와 10.20.10.200만 프린터 사용
 permit 10.20.10.0 0.0.0.63
 permit 10.20.10.200
```

10번 줄 4개는 PC-A, 20번 줄 4개는 PC-D이다. PC-A의 첫 요청은 ARP 때문에 버려졌지만 ACL 비교는 ARP보다 먼저 일어나므로 적중 수에 들어갔다. PC-B·PC-C의 8개는 암묵적 deny에 걸려 어느 줄에도 나오지 않는다. 설정 파일에는 순서 번호가 없고 항목이 순서대로만 저장된다. `remark`는 설정 파일에 남는다.

6. 설정을 저장하고 R1을 다시 시작해 순서 번호가 어떻게 되는지 본다.

**C6-29.** R1 콘솔, 특권 EXEC 모드
```ios
R1# copy running-config startup-config
R1# reload
R1> enable
R1# show access-lists SRV-IN
```
- 목적: 저장한 설정으로 다시 시작한 뒤의 순서 번호를 본다. `Destination filename [startup-config]?`와 `Proceed with reload? [confirm]`에는 엔터를 친다. 다시 시작한 뒤 `Press RETURN to get started!`가 보이면 엔터를 치고 `enable`부터 넣는다.

```
Extended IP access list SRV-IN
    10 deny tcp host 10.20.10.70 host 10.20.100.80 eq www
    20 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www
    30 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255
    40 permit ip any any
```

끼워 넣은 5번 줄이 10번이 되고 나머지가 10씩 다시 매겨졌다. 설정 파일에는 순서만 저장되므로 다시 시작하면 10부터 다시 번호가 붙는다. 순서는 바뀌지 않았다. 다음에 이 목록에 줄을 끼워 넣을 때는 다시 시작한 뒤의 번호를 `show access-lists`로 확인하고 번호를 고른다. 적중 수는 다시 시작하면 0이 된다.

> **실제 장비에서는** `ip access-list resequence SRV-IN 10 10`으로 다시 시작하지 않고 순서 번호를 10부터 10 간격으로 다시 매길 수 있다. NetSim은 이 명령을 받지 않는다(`% Invalid input detected`). NetSim에서는 C6-29처럼 저장 후 다시 시작하면 같은 결과가 된다.

7. 상단의 「채점」을 누른다. 13개 항목 19점이 모두 맞아야 한다.

![화면 6-4](images/ch06/screen-06-04.png)

**화면 6-4.** nb-06a 채점 결과 19/19점. 채점은 항목의 순서만 보고 순서 번호는 보지 않으므로 다시 시작한 뒤에도 같은 점수이다.
<!-- 촬영: nb-06a 정답 적용 뒤 「채점」 대화 상자. shots/ch06.json 06-04 -->

#### 결과가 다를 때

- C6-20에서 PC-B의 연결이 열린다: `show access-lists SRV-IN`에서 PC-B를 막는 줄이 10번보다 위에 있는지 본다. 번호 없이 넣었으면 맨 아래(50번)에 붙어 10번 뒤가 된다. `no 50`으로 지우고 `5`를 붙여 다시 넣는다.
- C6-25에서 PC-B의 `ping`이 프린터에 닿는다: PRN-ALLOW의 와일드카드를 `0.0.0.255`로 넣었거나 `permit any`를 덧붙였다. `show access-lists PRN-ALLOW`의 10번 줄이 `wildcard bits 0.0.0.63`인지 본다.
- 프린터 시험이 모두 허용된다: `show ip interface GigabitEthernet0/1 | include access list`에서 `Outgoing access list is PRN-ALLOW`인지 본다. `in`으로 걸었으면 프린터 LAN에서 들어오는 패킷만 비교되어 영업 PC의 요청은 거르지 않는다.
- 채점의 `PRN-ALLOW 첫 줄 remark`가 틀린다: `remark`를 `permit` 뒤에 넣었다. `no ip access-list standard PRN-ALLOW`로 지우고 `remark`부터 다시 넣는다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch06/C6-18-R1.txt`를 R1 콘솔 특권 EXEC 모드에 붙여 넣는다.

## 6.5 거는 위치와 방향

ACL을 인터페이스에 거는 명령은 `ip access-group <번호 또는 이름> in|out`이다. 방향은 라우터를 기준으로 정한다. `in`은 그 인터페이스로 들어오는 패킷, `out`은 그 인터페이스에서 나가는 패킷을 비교한다. 한 인터페이스에는 방향마다 IPv4 ACL 하나를 걸 수 있다. in ACL은 라우팅 표를 찾기 전에 비교하므로, 거부할 패킷은 라우팅 계산 없이 버려진다. out ACL은 라우팅으로 나갈 인터페이스가 정해진 뒤 비교한다. 라우터가 스스로 만든 패킷(라우터의 `ping`, 라우팅 프로토콜 패킷 등)은 out ACL을 거치지 않는다(C6-10)[1].

![도식 6-5](images/ch06/diagram-06-05.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-05.mmd -->

**도식 6-5.** 라우터 안에서 in ACL과 out ACL을 비교하는 순서. 라우터가 만든 패킷은 out ACL을 건너뛴다.

어느 장비의 어느 인터페이스에 걸지는 ACL의 종류로 정한다.

- 표준 ACL은 목적지 가까이 건다. 표준 ACL은 출발지만 보므로, 출발지 가까이 걸면 그 출발지에서 다른 모든 목적지로 가는 패킷까지 막는다.
- 확장 ACL은 출발지 가까이 건다. 확장 ACL은 목적지와 포트까지 보므로 출발지 가까이 걸어도 다른 목적지에 영향을 주지 않는다. 버릴 패킷이 망을 지나며 링크와 장비를 쓰기 전에 첫 라우터에서 버린다.

실습 6-2에서 6.1의 ACL 15를 출발지 가까이 걸어 부작용을 본 뒤 목적지 가까이로 옮긴다(도식 6-6).

![도식 6-6](images/ch06/diagram-06-06.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-06.mmd -->

**도식 6-6.** 같은 표준 ACL 15(`deny 10.20.40.0 0.0.0.255`, `permit any`)를 두 위치에 걸었을 때 게스트에게 미치는 영향.

### 실습 6-2. 표준·확장·이름 ACL과 VTY 접근 제한 (약 45분)

- 목표: 누리마켓 본사망에서 경영지원팀 LAN은 게스트를 막고(표준 ACL), 서버 대역은 웹과 DNS만 열고(확장 ACL), CORE의 원격 접속은 관리자 PC 한 대로 제한한다(`access-class`). 6.5~6.6에 걸쳐 이어서 한다.
- 랩: `NB 6-2 — 표준·확장·이름 ACL과 VTY 접근 제한`(도식 6-2). 6.1에서 바꾼 상태라면 랩을 다시 불러온다.
- 예제: `examples/ch06/`

1. 게스트를 막는 표준 ACL 15를 출발지 가까이, 곧 게스트 LAN이 붙은 CORE Gi0/1의 들어오는 방향에 건다.

**C6-30.** CORE 콘솔
```ios
CORE> enable
CORE# configure terminal
CORE(config)# access-list 15 deny 10.20.40.0 0.0.0.255
CORE(config)# access-list 15 permit any
CORE(config)# interface GigabitEthernet0/1
CORE(config-if)# ip access-group 15 in
CORE(config-if)# end
CORE# show ip interface GigabitEthernet0/1 | include access list
```
- 목적: ACL 15를 게스트 쪽 Gi0/1 in에 걸고 적용 방향을 확인한다.

```
  Outgoing access list is not set
  Inbound  access list is 15
```

**C6-31.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
C:\> nslookup portal.nurimarket.example
```
- 목적: 게스트에서 PC-HR이 막히는지, 서버 대역의 DNS는 쓸 수 있는지 본다.

```
Reply from 10.20.40.1: Destination host unreachable.
Reply from 10.20.40.1: Destination host unreachable.
Reply from 10.20.40.1: Destination host unreachable.
Reply from 10.20.40.1: Destination host unreachable.
...
C:\>nslookup portal.nurimarket.example
Server: [10.20.100.53]
Address:  10.20.100.53

DNS request timed out.
    timeout was 15000 milli seconds.
*** Request to [10.20.100.53] timed-out
```

PC-HR은 막혔다. 정책대로이다. 그러나 DNS 질의도 응답이 없다. 정책은 경영지원팀 LAN만 막으라고 했는데 게스트의 패킷은 목적지와 관계없이 CORE에 들어오는 자리에서 모두 버려진다. 증상은 "막을 대상이 아닌 서버까지 막혔다"이다. 버려지는 자리를 시뮬레이션 모드로 확인한다.

2. 상단의 「시뮬레이션」을 켜고 게스트에서 웹 서버로 요청을 하나 보낸다.

**C6-32.** PC-GUEST 「명령 프롬프트」 탭(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.100.80
```
- 목적: 서버로 가는 요청이 어느 장비, 어느 줄에서 버려지는지 본다.

```
Reply from 10.20.40.1: Destination host unreachable.
...
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 목록에서 2번 줄(PC-GUEST → CORE, `ICMP 버림`)을 누른다.

![화면 6-5](images/ch06/screen-06-05.png)

**화면 6-5.** 출발지 가까이 건 표준 ACL 15에 서버로 가는 요청이 걸린 이벤트. CORE Gi0/1의 입력 ACL 10번 줄이다.
<!-- 촬영: nb-06b, pre로 CORE에 ACL 15 두 줄과 Gi0/1 in, PC-GUEST ping 10.20.30.10(ARP 채움), 시뮬레이션 켬, PC-GUEST ping -n 1 10.20.100.80, 이벤트 2번 선택. shots/ch06.json 06-05 -->

「장비 안 결정」은 `입력 ACL 15 10번 줄 "deny 10.20.40.0 0.0.0.255"에 걸려 버림 (Gi0/1)` 한 줄이다. 라우팅 표를 찾는 줄이 없다. in ACL이 라우팅보다 먼저 비교되었기 때문이다. 표준 ACL은 목적지를 보지 않으므로 이 자리에서는 경영지원팀으로 가는 패킷과 서버로 가는 패킷을 구별할 수 없다. 게스트가 자기 게이트웨이 CORE(`10.20.40.1`)로 보내는 패킷도 같은 줄에 걸린다. 「시뮬레이션」을 다시 눌러 끈다.

3. CORE의 ACL을 떼고 지운다.

**C6-33.** CORE 콘솔
```ios
CORE> enable
CORE# show access-lists
CORE# configure terminal
CORE(config)# interface GigabitEthernet0/1
CORE(config-if)# no ip access-group 15 in
CORE(config-if)# exit
CORE(config)# no access-list 15
CORE(config)# end
CORE# show access-lists
CORE# show ip interface GigabitEthernet0/1 | include access list
```
- 목적: 적중 수를 기록하고, 인터페이스에서 ACL을 뗀 뒤 목록을 지운다.

```
Standard IP access list 15
    10 deny 10.20.40.0, wildcard bits 0.0.0.255 (6 matches)
    20 permit any
...
CORE#show ip interface GigabitEthernet0/1 | include access list
  Outgoing access list is not set
  Inbound  access list is not set
```

10번 줄 6개는 C6-31의 `ping` 네 개와 DNS 질의 하나, C6-32의 요청 하나이다. 목록을 지우기 전에 인터페이스에서 먼저 뗀다. 6.1의 C6-07에서 본 것처럼, 걸린 번호의 목록이 없으면 그 인터페이스는 모든 패킷을 통과시킨다. 떼는 순서를 지켜야 지우는 동안 정책이 어떤 상태인지 분명하다.

4. 같은 ACL 15를 목적지 가까이, 곧 SRVGW에서 경영지원팀 LAN으로 나가는 Gi0/1 out에 건다.

**C6-34.** SRVGW 콘솔
```ios
SRVGW> enable
SRVGW# configure terminal
SRVGW(config)# access-list 15 deny 10.20.40.0 0.0.0.255
SRVGW(config)# access-list 15 permit any
SRVGW(config)# interface GigabitEthernet0/1
SRVGW(config-if)# ip access-group 15 out
SRVGW(config-if)# end
SRVGW# show ip interface GigabitEthernet0/1 | include access list
```
- 목적: 경영지원팀 LAN으로 나가는 패킷만 ACL 15와 비교하게 한다.

```
  Outgoing access list is 15
  Inbound  access list is not set
```

**C6-35.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
C:\> nslookup portal.nurimarket.example
```
- 목적: 게스트에서 PC-HR은 막히고 DNS는 되는지 본다.

```
Request timed out.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
Reply from 10.20.30.1: Destination host unreachable.
...
C:\>nslookup portal.nurimarket.example
Server: [10.20.100.53]
Address:  10.20.100.53

Non-authoritative answer:
Name:   portal.nurimarket.example
Address:  10.20.100.80
```

PC-HR로 가는 요청은 SRVGW(`10.20.30.1`)에서 거부되고, DNS 질의는 응답이 왔다. 첫 요청은 CORE가 SRVGW의 MAC 주소를 ARP로 찾는 동안 버려져 시간 초과가 되었다. ACL 15는 Gi0/1로 나가는 패킷만 보므로 서버 대역(Gi0/0)으로 가는 게스트의 패킷은 비교하지 않는다.

**C6-36.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.30.10
```
- 목적: 직원 PC는 PC-HR에 닿는지 본다.

```
Reply from 10.20.30.10: bytes=32 time<1ms TTL=126
```

5. 서버 대역 정책을 확장 ACL로 옮긴다. 과제의 정책 문장을 항목 하나씩으로 바꾼다.

**표 6-5.** 서버 대역 정책 문장과 SRV-POLICY 항목.

| 순서 | 정책 문장 | 항목 |
|---|---|---|
| 10 | 서버 대역으로 가는 웹(TCP 80) 허용 | `permit tcp any 10.20.100.0 0.0.0.255 eq www` |
| 20 | 서버 대역으로 가는 HTTPS(TCP 443) 허용 | `permit tcp any 10.20.100.0 0.0.0.255 eq 443` |
| 30 | DNS 서버로 가는 DNS 질의(UDP 53) 허용 | `permit udp any host 10.20.100.53 eq domain` |
| 40 | 서버 대역으로 가는 나머지 거부 | `deny ip any 10.20.100.0 0.0.0.255` |
| 50 | 그 밖의 모든 패킷 허용 | `permit ip any any` |

40번 줄이 없어도 서버 대역의 나머지 트래픽은 막히지 않는다. 50번 `permit ip any any`가 허용하기 때문이다. 50번 줄이 없으면 직원과 게스트의 다른 모든 트래픽(PC-HR, 인터넷 등)이 암묵적 deny에 걸린다. 허용할 것 → 막을 것 → 나머지 허용 순서가 이 정책의 뼈대이다. 출발지는 `any`로 두었다. 이 목록은 직원 LAN과 게스트 LAN 인터페이스에만 걸므로 그 두 LAN에서 온 패킷만 비교된다.

**C6-37.** CORE 콘솔
```ios
CORE> enable
CORE# configure terminal
CORE(config)# ip access-list extended SRV-POLICY
CORE(config-ext-nacl)# permit tcp any 10.20.100.0 0.0.0.255 eq www
CORE(config-ext-nacl)# permit tcp any 10.20.100.0 0.0.0.255 eq 443
CORE(config-ext-nacl)# permit udp any host 10.20.100.53 eq domain
CORE(config-ext-nacl)# deny ip any 10.20.100.0 0.0.0.255
CORE(config-ext-nacl)# permit ip any any
CORE(config-ext-nacl)# exit
CORE(config)# interface GigabitEthernet0/0
CORE(config-if)# ip access-group SRV-POLICY in
CORE(config-if)# interface GigabitEthernet0/1
CORE(config-if)# ip access-group SRV-POLICY in
CORE(config-if)# end
CORE# show access-lists SRV-POLICY
```
- 목적: 이름 확장 ACL SRV-POLICY를 만들어 출발지 가까이, 직원 LAN(Gi0/0)과 게스트 LAN(Gi0/1)의 들어오는 방향에 건다.

```
Extended IP access list SRV-POLICY
    10 permit tcp any 10.20.100.0 0.0.0.255 eq www
    20 permit tcp any 10.20.100.0 0.0.0.255 eq 443
    30 permit udp any host 10.20.100.53 eq domain
    40 deny ip any 10.20.100.0 0.0.0.255
    50 permit ip any any
```

같은 목록 하나를 두 인터페이스에 걸었다. 목록은 장비에 하나 있고, 거는 자리는 여럿일 수 있다. 적중 수는 두 인터페이스의 비교를 합친 값이다. `eq 443`은 이름 없이 숫자로 보인다(6.3).

6. 직원 PC와 게스트 PC에서 시험한다.

**C6-38.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.100.80
C:\> nslookup portal.nurimarket.example
C:\> telnet 10.20.100.80 80
```
- 목적: 서버로 가는 ICMP는 막히고 DNS와 웹은 되는지 본다.

```
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
Reply from 10.20.10.1: Destination host unreachable.
...
Non-authoritative answer:
Name:   portal.nurimarket.example
Address:  10.20.100.80
C:\>telnet 10.20.100.80 80
Trying 10.20.100.80 ...Open
```

`ping`은 CORE(`10.20.10.1`)에서 거부되었다. ICMP는 10~30번 줄의 프로토콜(`tcp`, `udp`)에 맞지 않아 40번 줄에 걸린다. DNS 질의는 UDP 53이라 30번 줄, 웹 연결은 TCP 80이라 10번 줄에서 허용되었다. 같은 서버라도 프로토콜과 포트에 따라 결과가 다르다. 확장 ACL이 할 수 있고 표준 ACL은 할 수 없는 일이다.

![화면 6-6](images/ch06/screen-06-06.png)

**화면 6-6.** SRV-POLICY를 건 뒤 PC-STAFF. 웹 서버로 가는 `ping`은 CORE에서 거부되고, 같은 서버 대역의 DNS 질의는 응답이 온다.
<!-- 촬영: nb-06b 정답 적용, PC-STAFF 명령 프롬프트에서 ping 10.20.100.80, nslookup portal.nurimarket.example. shots/ch06.json 06-06 -->

**C6-39.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.100.53
C:\> nslookup portal.nurimarket.example
```
- 목적: 게스트도 같은 정책을 받는지 본다.

```
Reply from 10.20.40.1: Destination host unreachable.
...
Non-authoritative answer:
Name:   portal.nurimarket.example
Address:  10.20.100.80
```

**C6-40.** PC-HR 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.100.80
```
- 목적: SRV-POLICY를 지나지 않는 경영지원팀 PC는 영향이 없는지 본다.

```
Reply from 10.20.100.80: bytes=32 time<1ms TTL=127
```

PC-HR의 패킷은 SRVGW에서 곧장 서버 대역으로 가고 CORE의 Gi0/0·Gi0/1로 들어오지 않으므로 SRV-POLICY와 비교되지 않는다.

**C6-41.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.40.10
```
- 목적: 서버 대역이 아닌 곳으로 가는 직원 PC의 패킷이 50번 줄에서 허용되는지 본다.

```
Reply from 10.20.40.10: bytes=32 time<1ms TTL=127
```

**C6-42.** CORE 콘솔
```ios
CORE> enable
CORE# show access-lists SRV-POLICY
CORE# ping 10.20.100.80
```
- 목적: 시험한 패킷이 어느 줄에서 결정되었는지 보고, CORE 자신은 서버에 닿는지 본다.

```
Extended IP access list SRV-POLICY
    10 permit tcp any 10.20.100.0 0.0.0.255 eq www (1 match)
    20 permit tcp any 10.20.100.0 0.0.0.255 eq 443
    30 permit udp any host 10.20.100.53 eq domain (2 matches)
    40 deny ip any 10.20.100.0 0.0.0.255 (8 matches)
    50 permit ip any any (8 matches)
CORE#ping 10.20.100.80
...
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 0/0/1 ms
```

30번 줄 2개는 직원과 게스트의 DNS 질의, 40번 줄 8개는 두 PC의 `ping` 네 개씩이다. 50번 줄 8개는 C6-41에서 PC-STAFF가 보낸 요청 네 개(Gi0/0으로 들어옴)와 PC-GUEST가 돌려보낸 응답 네 개(Gi0/1로 들어옴)이다. 응답 패킷도 인터페이스로 들어오므로 in ACL과 비교된다. 50번 줄이 없었다면 이 응답이 암묵적 deny에 걸려 직원의 `ping`은 실패했다. CORE 자신의 `ping`은 성공했다. SRV-POLICY는 Gi0/0·Gi0/1로 들어오는 패킷만 비교하므로 CORE가 만든 패킷과는 관계가 없다.

#### 결과가 다를 때

- C6-38에서 DNS 질의도 응답이 없다: `show access-lists SRV-POLICY`의 30번 줄이 40번보다 위에 있는지, `udp`·`eq domain`인지 본다. `tcp`로 넣었으면 UDP 질의가 40번에 걸린다.
- 게스트에서 인터넷이나 PC-STAFF로 가는 패킷이 모두 막힌다: 50번 `permit ip any any`가 빠졌다.
- C6-35에서 게스트의 DNS 질의가 실패한다: C6-33을 건너뛰어 CORE Gi0/1에 ACL 15가 남아 있다. `show ip interface GigabitEthernet0/1 | include access list`로 확인한다.

#### 원상복구

6.6으로 이어서 한다. 따로 할 때는 랩을 다시 불러온 뒤 `examples/ch06/C6-34-SRVGW.txt`와 `C6-37-CORE.txt`에서 SRV-POLICY 부분을 넣는다.

## 6.6 VTY 접속 제한

NA 1장 1.6에서 장비의 VTY 회선에 암호와 SSH를 걸었다. 암호가 있어도 장비 주소까지 경로가 있는 PC는 누구나 접속을 시도할 수 있고, 암호를 알면 로그인된다. 장비 관리 접속은 관리자 PC나 관리 VLAN에서만 받도록 출발지를 제한한다.

`line vty 0 4` 아래의 `access-class <ACL> in`은 VTY 회선으로 들어오는 원격 접속(텔넷, SSH)의 출발지 주소를 표준 ACL과 비교한다. 허용되지 않은 출발지의 접속은 로그인 화면 전에 거절된다. 인터페이스에 거는 `ip access-group`과 비교하면 표 6-6과 같다.

**표 6-6.** `ip access-group`과 `access-class`.

| 항목 | `ip access-group … in\|out` | `access-class … in` |
|---|---|---|
| 거는 곳 | 인터페이스 | `line vty` |
| 비교하는 패킷 | 그 인터페이스를 지나는 모든 IPv4 패킷 | 장비 자신으로 오는 원격 접속(텔넷, SSH)의 연결 요청 |
| 장비의 어느 주소로 접속하든 | 그 인터페이스로 들어온 것만 | 모두(루프백, 다른 인터페이스 주소 포함) |
| 거절된 PC의 표시 | `Destination host unreachable`, 연결 시간 초과 | `% Connection refused by remote host` |
| 주로 쓰는 종류 | 표준·확장 | 표준(출발지 주소만 비교) |

`access-class`는 장비 안의 VTY 회선에 걸리므로, 장비의 어느 주소로 접속하든 같은 목록과 비교된다. 인터페이스마다 ACL을 걸어 관리 접속을 막는 방법보다 빠뜨리는 곳이 없다.

2911 라우터와 2960 스위치는 VTY 0~15의 16개 회선을 가진다(NA 1장 1.6). 이 장의 과제는 `line vty 0 4`에만 `access-class`를 건다. 실제 운영에서는 `line vty 0 15` 전체에 같은 설정을 넣는다. 0~4번이 모두 쓰이는 중에 들어온 접속은 5번 이후 회선을 쓰고, 그 회선에 `access-class`가 없으면 출발지가 걸러지지 않는다.

### 실습 6-2 (이어서). VTY 접근 제한

1. VTY에 아무것도 설정하지 않은 지금 상태를 본다.

**C6-43.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.10.1
```
- 목적: VTY 암호가 없는 CORE에 텔넷 접속을 시도한다.

```
Trying 10.20.10.1 ...Open
Password required, but none set

[Connection to 10.20.10.1 closed by foreign host]
```

TCP 연결은 열렸지만(`Open`) VTY에 `login`만 있고 암호가 없어 CORE가 접속을 끊었다.

2. VTY 0~4에 암호와 로그인을 걸고 텔넷만 받게 한다.

**C6-44.** CORE 콘솔
```ios
CORE> enable
CORE# configure terminal
CORE(config)# line vty 0 4
CORE(config-line)# password Nuri!vty
CORE(config-line)# login
CORE(config-line)# transport input telnet
CORE(config-line)# end
```
- 목적: VTY 암호를 정하고 텔넷 로그인을 받게 한다. 암호 `Nuri!vty`는 과제 창의 값이다.

**C6-45.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.10.1
```
- 목적: 암호를 아는 PC는 어느 PC든 로그인되는 것을 본다. `Password:`에 `Nuri!vty`를 넣고(화면에 보이지 않는다), `CORE>`가 나오면 `show users`와 `exit`를 친다.

```
Trying 10.20.10.1 ...Open

User Access Verification
Password:
CORE>show users
    Line       User       Host(s)              Idle       Location
   0 con 0                idle                 00:00:00
*  2 vty 0                idle                 00:00:00 10.20.10.10
...
CORE>exit
```

직원 PC(`10.20.10.10`)가 `vty 0`으로 로그인했다. 암호만으로는 접속하는 PC를 고를 수 없다.

3. 관리자 PC(`10.20.10.100`)만 고르는 이름 표준 ACL을 만들고 VTY에 건다.

**C6-46.** CORE 콘솔
```ios
CORE> enable
CORE# configure terminal
CORE(config)# ip access-list standard MGMT-HOSTS
CORE(config-std-nacl)# permit host 10.20.10.100
CORE(config-std-nacl)# exit
CORE(config)# line vty 0 4
CORE(config-line)# access-class MGMT-HOSTS in
CORE(config-line)# end
CORE# show access-lists MGMT-HOSTS
CORE# show running-config | section line vty
```
- 목적: 관리자 PC 하나만 허용하는 목록을 VTY 0~4의 접속에 적용한다.

```
Standard IP access list MGMT-HOSTS
    10 permit 10.20.10.100
CORE#show running-config | section line vty
line vty 0 4
 access-class MGMT-HOSTS in
 password Nuri!vty
 login
 transport input telnet
line vty 5 15
 login
```

`access-class`의 `in`은 장비로 들어오는 접속을 뜻한다. `line vty 5 15`에는 `access-class`도 암호도 없다. 이 랩에서는 암호가 없어 5~15번으로 들어온 접속이 C6-43처럼 끊기지만, 운영 장비에서는 0~15 전체에 같은 설정을 넣는다.

4. 세 PC에서 접속을 시험한다.

**C6-47.** PC-STAFF 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.10.1
```
- 목적: 관리자가 아닌 직원 PC의 접속이 거절되는지 본다.

```
Trying 10.20.10.1 ...
% Connection refused by remote host
```

![화면 6-7](images/ch06/screen-06-07.png)

**화면 6-7.** `access-class`를 건 뒤 PC-STAFF의 텔넷. 로그인 화면 전에 거절된다.
<!-- 촬영: nb-06b 정답 적용, PC-STAFF 명령 프롬프트에서 telnet 10.20.10.1. shots/ch06.json 06-07 -->

**C6-48.** PC-GUEST 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.40.1
```
- 목적: CORE의 다른 인터페이스 주소로 접속해도 같은 목록이 적용되는지 본다.

```
Trying 10.20.40.1 ...
% Connection refused by remote host
```

**C6-49.** PC-ADMIN 「명령 프롬프트」 탭
```cmd
C:\> telnet 10.20.10.1
```
- 목적: 관리자 PC는 로그인 화면이 열리는지 본다. 암호를 넣은 뒤 `exit`로 나온다.

```
Trying 10.20.10.1 ...Open

User Access Verification
Password:
CORE>exit
```

거절된 PC는 `Open` 없이 `% Connection refused by remote host`로 끝났다. 6.4의 C6-20처럼 인터페이스 ACL에 걸린 연결은 응답 없이 `Connection timed out`이 되지만, `access-class`는 CORE가 연결 요청을 받은 뒤 거절하므로 표시가 다르다. 게스트는 게스트 LAN 쪽 주소 `10.20.40.1`로 접속했지만 같은 VTY 회선이라 같은 목록에 걸렸다.

**C6-50.** CORE 콘솔
```ios
CORE> enable
CORE# show access-lists
```
- 목적: CORE의 두 목록의 적중 수를 함께 본다.

```
Extended IP access list SRV-POLICY
    10 permit tcp any 10.20.100.0 0.0.0.255 eq www (1 match)
    20 permit tcp any 10.20.100.0 0.0.0.255 eq 443
    30 permit udp any host 10.20.100.53 eq domain (2 matches)
    40 deny ip any 10.20.100.0 0.0.0.255 (8 matches)
    50 permit ip any any (13 matches)
Standard IP access list MGMT-HOSTS
    10 permit 10.20.10.100 (1 match)
```

MGMT-HOSTS 10번 줄 1개가 PC-ADMIN의 접속이다. 거절된 두 접속은 암묵적 deny에 걸려 나오지 않는다. SRV-POLICY 50번 줄은 8개에서 13개가 되었다. C6-43~C6-49의 텔넷 연결 요청 다섯 개가 CORE 자신을 목적지로 하여 Gi0/0·Gi0/1로 들어왔기 때문이다. in ACL은 라우터를 지나가는 패킷뿐 아니라 라우터 자신에게 오는 패킷도 비교한다. SRV-POLICY에 50번 줄이 없었다면 관리자 PC의 텔넷도 이 자리에서 버려졌다.

5. 상단의 「채점」을 누른다. 14개 항목 20점이 모두 맞아야 한다.

![화면 6-8](images/ch06/screen-06-08.png)

**화면 6-8.** nb-06b 채점 결과 20/20점.
<!-- 촬영: nb-06b 정답 적용 뒤 「채점」 대화 상자. shots/ch06.json 06-08 -->

#### 결과가 다를 때

- PC-ADMIN도 `% Connection refused by remote host`이다: `show access-lists MGMT-HOSTS`의 주소가 `10.20.10.100`인지, `access-class`에 쓴 이름이 목록 이름과 같은지 본다. 이름이 다르면 없는 목록을 가리키게 된다.
- 모든 PC가 로그인된다: `show running-config | section line vty`에서 `access-class` 줄이 `line vty 0 4` 아래에 있는지 본다. `line con 0` 아래에 넣은 경우가 많다.
- PC-ADMIN의 접속이 `Connection timed out`이다: 연결 요청이 CORE의 인터페이스 ACL에서 버려졌다. SRV-POLICY 50번 줄이 있는지 본다.

#### 원상복구

랩을 다시 불러온다. 다시 할 때는 `examples/ch06/C6-34-SRVGW.txt`와 `C6-37-CORE.txt`를 붙여 넣는다.

## 6.7 누리마켓: 손님 VLAN 격리

누리마켓의 요구는 둘이다. 손님 VLAN 40은 주소를 받고(DHCP) 이름을 찾고(DNS) 인터넷을 쓰는 것만 허용하고, 사내 대역 `10.0.0.0/8`로는 아무것도 보내지 못한다. `HQ-R1`·`HQ-D1`·`HQ-D2`의 원격 접속(SSH)은 관리 VLAN 99(`10.20.99.0/24`)에서만 받는다.

손님의 패킷은 목적지와 포트로 골라야 하므로 확장 ACL이다. 확장 ACL은 출발지 가까이 걸므로, 손님 패킷이 처음 라우팅되는 자리인 분배 스위치의 SVI 40에 들어오는 방향으로 건다. 지금 VLAN 40의 게이트웨이는 `HQ-D1`이지만 7장에서 HSRP를 넣으면 `HQ-D2`가 VLAN 40을 맡는다. 두 장비에 같은 목록을 걸어 두면 게이트웨이가 바뀌어도 정책이 유지된다.

**표 6-7.** GUEST-IN의 줄과 순서의 이유.

| 순서 | 항목 | 이유 |
|---|---|---|
| 10 | `permit udp any any eq bootps` | DHCP 요청(UDP 67). 임대를 갱신할 때 PC는 DHCP 서버 `HQ-R1`(`10.0.20.1`)로 유니캐스트 요청을 보낸다[2]. 목적지가 `10.0.0.0/8` 안이므로 30번보다 위에 있어야 한다 |
| 20 | `permit udp any any eq domain` | DNS 질의(UDP 53). 지금 손님의 DNS 서버는 INET(`203.0.113.200`)이지만, 사내 DNS 서버를 쓰게 되면 그 주소가 `10.0.0.0/8` 안이다 |
| 30 | `deny ip any 10.0.0.0 0.255.255.255` | 사내 대역 전체 거부. 부서 PC, 서버, 장비 루프백, 손님의 게이트웨이 주소까지 포함한다 |
| 40 | `permit ip any any` | 나머지(인터넷) 허용. 없으면 인터넷도 암묵적 deny에 걸린다 |

![도식 6-7](images/ch06/diagram-06-07.png)
<!-- 도식 원본: diagrams/ch06/diagram-06-07.mmd -->

**도식 6-7.** 누리마켓 손님 VLAN의 허용·차단. 손님 PC의 패킷은 SVI 40에 들어올 때 GUEST-IN의 네 줄과 비교된다.

### 실습 6-3. 누리마켓 손님 VLAN 격리와 관리 접속 제한 (약 35분)

- 목표: `HQ-D1`·`HQ-D2`의 SVI 40에 GUEST-IN을 걸어 손님 VLAN을 사내 대역에서 떼어 내고, 세 장비의 SSH 접속을 관리 VLAN에서만 받는다.
- 랩: `NB 6-3 — 누리마켓 손님 VLAN 격리와 관리 접속 제한`. 시작 상태는 5장 실습 5-2의 정답이다. 관리 PC PC-99(`10.20.99.21/24`, 게이트웨이 `10.20.99.1`)가 `HQ-A1` Fa0/6에 추가되었다. 세 장비에는 SSH가 설정되어 있다(사용자 `netadmin`, 암호 `NuriOps2026`, VTY `login local`·`transport input ssh`). ISP1·INET은 수정하지 않는다.
- 예제: `examples/ch06/`

1. NetSim 상단의 「실습」에서 `NB 6-3 — 누리마켓 손님 VLAN 격리와 관리 접속 제한`을 연다. 바꾸기 전의 손님 PC 상태를 남긴다.

**C6-51.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ipconfig
C:\> ping 10.20.10.11
C:\> ping 10.20.30.5
```
- 목적: 손님 PC의 주소를 확인하고, 영업 PC(PC-10)와 사내 웹 서버(`WEB-HQ`)에 닿는지 본다.

```
   IPv4 Address....................: 10.20.40.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.40.1
C:\>ping 10.20.10.11
...
Reply from 10.20.10.11: bytes=32 time<1ms TTL=127
...
C:\>ping 10.20.30.5
...
Reply from 10.20.30.5: bytes=32 time<1ms TTL=127
```

손님 PC는 DHCP로 `10.20.40.11`을 받았다. PC-10은 `10.20.10.11`이다. 손님이 영업 PC와 사내 웹 서버에 모두 닿는다. 이 상태를 막는다.

2. `HQ-D1`에 GUEST-IN을 만들어 SVI 40에 건다.

**C6-52.** HQ-D1 콘솔
```ios
HQ-D1> enable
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
HQ-D1# show access-lists GUEST-IN
```
- 목적: 표 6-7의 네 줄을 순서대로 넣고 SVI 40의 들어오는 방향에 건다.

```
Extended IP access list GUEST-IN
    10 permit udp any any eq bootps
    20 permit udp any any eq domain
    30 deny ip any 10.0.0.0 0.255.255.255
    40 permit ip any any
```

3. 손님 PC에서 사내 대역을 시험한다.

**C6-53.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ping 10.20.10.11
C:\> ping 10.20.30.5
C:\> ping 10.0.20.1
```
- 목적: 영업 PC, 사내 웹 서버, `HQ-R1` 루프백이 모두 막히는지 본다.

```
Reply from 10.20.40.1: Destination host unreachable.
...
C:\>ping 10.20.30.5
...
Reply from 10.20.40.1: Destination host unreachable.
...
C:\>ping 10.0.20.1
...
Reply from 10.20.40.1: Destination host unreachable.
```

세 목적지 모두 `HQ-D1`의 SVI 40(`10.20.40.1`)에서 거부되었다.

4. 손님 PC에서 인터넷과 DNS, DHCP를 시험한다.

**C6-54.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ping 203.0.113.200
C:\> tracert 203.0.113.200
C:\> nslookup www.nurimarket.example
```
- 목적: 인터넷으로 가는 패킷과 DNS 질의가 허용되는지 본다.

```
Request timed out.
Request timed out.
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
Reply from 203.0.113.200: bytes=32 time<1ms TTL=125
...
C:\>tracert 203.0.113.200

Tracing route to 203.0.113.200 over a maximum of 30 hops:

  1   0 ms      0 ms      0 ms      10.20.40.1
  2   0 ms      0 ms      0 ms      10.255.0.1
  3   0 ms      0 ms      0 ms      203.0.113.1
  4   0 ms      0 ms      0 ms      203.0.113.200

Trace complete.
C:\>nslookup www.nurimarket.example
Server: [203.0.113.200]
Address:  203.0.113.200

Non-authoritative answer:
Name:   www.nurimarket.example
Address:  192.0.2.10
```

INET에 닿는다. 앞 두 요청은 `HQ-R1`과 `ISP1`이 ARP로 다음 장비를 찾는 동안 버려졌다. `tracert`는 `HQ-D1`(`10.20.40.1`) → `HQ-R1`(`10.255.0.1`) → `ISP1` → INET 순서이다. `tracert`의 1·2홉 응답은 `HQ-D1`·`HQ-R1`이 손님 PC에게 보낸 ICMP 메시지이다. GUEST-IN은 SVI 40으로 들어오는 패킷만 보므로 손님에게 가는 패킷은 막지 않는다. DNS 질의는 INET의 DNS 서비스로 가서 회사 웹 주소 `192.0.2.10`을 받았다.

**C6-55.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ipconfig /release
C:\> ipconfig /renew
```
- 목적: GUEST-IN을 건 뒤에도 손님 PC가 DHCP 주소를 받는지 본다.

```
   IP Address......................: 0.0.0.0
...
C:\>ipconfig /renew

FastEthernet0 Connection:(default port)

   Connection-specific DNS Suffix..:
   IPv4 Address....................: 10.20.40.11
   Subnet Mask.....................: 255.255.255.0
   Default Gateway.................: 10.20.40.1
```

같은 주소를 다시 받았다. DHCP 요청은 10번 줄에서 허용되고, `HQ-D1`이 릴레이해 `HQ-R1`의 풀에서 주소를 받는다(4장). 릴레이로 `HQ-D1`이 `HQ-R1`에 보내는 패킷은 `HQ-D1`이 만든 패킷이라 SVI 40의 in ACL과 관계가 없다.

5. 적중 수로 어느 줄이 무엇을 결정했는지 확인한다.

**C6-56.** HQ-D1 콘솔
```ios
HQ-D1> enable
HQ-D1# show access-lists GUEST-IN
```
- 목적: 네 줄의 적중 수를 시험과 맞춰 본다.

```
Extended IP access list GUEST-IN
    10 permit udp any any eq bootps (1 match)
    20 permit udp any any eq domain (1 match)
    30 deny ip any 10.0.0.0 0.255.255.255 (12 matches)
    40 permit ip any any (8 matches)
```

10번 1개는 C6-55의 DHCP 요청, 20번 1개는 C6-54의 DNS 질의, 30번 12개는 C6-53의 `ping` 세 번(4개씩), 40번 8개는 INET으로 간 `ping` 네 개와 `tracert`가 홉마다 하나씩 보낸 요청 네 개이다. 실제 PC의 `tracert`는 홉마다 요청을 세 개씩 보내므로 실제 장비라면 40번이 16개가 된다(6.8).

![화면 6-9](images/ch06/screen-06-09.png)

**화면 6-9.** C6-51~C6-55 뒤 `HQ-D1`의 GUEST-IN 적중 수. 사내 대역으로 간 12개가 30번 줄에서 거부되었다.
<!-- 촬영: nb-06c, pre로 C6-51(PC-40), C6-52(HQ-D1 GUEST-IN), C6-53~C6-55(PC-40), HQ-D1 콘솔 enable 뒤 show access-lists GUEST-IN. shots/ch06.json 06-09 -->

6. 시뮬레이션 모드로 손님 → PC-10 요청이 버려지는 자리를 본다. 「시뮬레이션」을 켠다.

**C6-57.** PC-40 「명령 프롬프트」 탭(시뮬레이션 모드)
```cmd
C:\> ping -n 1 10.20.10.11
```
- 목적: 손님의 요청이 `HQ-D1`에서 버려지는 이벤트를 본다.

```
Reply from 10.20.40.1: Destination host unreachable.
...
    Packets: Sent = 1, Received = 0, Lost = 1 (100% loss),
```

이벤트 목록에서 3번 줄(HQ-A1 → HQ-D1, `ICMP 버림`)을 누른다.

![화면 6-10](images/ch06/screen-06-10.png)

**화면 6-10.** 손님의 요청이 `HQ-D1`에서 버려진 이벤트. SVI에 건 ACL은 상세에 목록 이름과 줄 번호가 나오지 않는다.
<!-- 촬영: nb-06c 정답 적용, pre로 PC-40 ping 10.20.10.11(ARP 채움), 시뮬레이션 켬, PC-40 ping -n 1 10.20.10.11, 이벤트 3번 선택. shots/ch06.json 06-10 -->

「들어온 계층」의 L2 줄에 `802.1Q 태그 VLAN 40`이 있다. 요청은 트렁크 Gi0/2로 들어와 VLAN 40의 SVI가 받았다(1번 결정 `목적지 MAC이 Vl40의 MAC → 자기 인터페이스로 받음`). 2번 결정이 `ACL에 걸려 버림`이다. 라우터 인터페이스의 ACL은 화면 6-2·6-5처럼 목록 이름과 줄이 나오지만, SVI에 건 ACL은 NetSim이 이름과 줄을 표시하지 않는다. 어느 줄인지는 C6-56의 적중 수로 확인한다. 「시뮬레이션」을 다시 눌러 끈다.

7. `HQ-D2`에도 같은 목록을 건다.

**C6-58.** HQ-D2 콘솔
```ios
HQ-D2> enable
HQ-D2# configure terminal
HQ-D2(config)# ip access-list extended GUEST-IN
HQ-D2(config-ext-nacl)# permit udp any any eq bootps
HQ-D2(config-ext-nacl)# permit udp any any eq domain
HQ-D2(config-ext-nacl)# deny ip any 10.0.0.0 0.255.255.255
HQ-D2(config-ext-nacl)# permit ip any any
HQ-D2(config-ext-nacl)# exit
HQ-D2(config)# interface Vlan40
HQ-D2(config-if)# ip access-group GUEST-IN in
HQ-D2(config-if)# end
HQ-D2# show access-lists GUEST-IN
```
- 목적: 7장에서 VLAN 40의 게이트웨이를 맡을 `HQ-D2`에 같은 정책을 미리 건다.

```
Extended IP access list GUEST-IN
    10 permit udp any any eq bootps
    20 permit udp any any eq domain
    30 deny ip any 10.0.0.0 0.255.255.255
    40 permit ip any any
```

`HQ-D2`의 적중 수는 없다. 손님 PC의 게이트웨이가 `HQ-D1`(`10.20.40.1`)이므로 손님의 패킷은 `HQ-D2`의 SVI 40(`10.20.40.3`)으로 가지 않는다. 7장에서 게이트웨이를 HSRP 가상 주소로 바꾸면 VLAN 40의 Active인 `HQ-D2`가 손님 패킷을 받는다.

8. 세 장비의 VTY에 관리 VLAN만 허용하는 MGMT-ONLY를 건다.

**C6-59.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# configure terminal
HQ-R1(config)# ip access-list standard MGMT-ONLY
HQ-R1(config-std-nacl)# permit 10.20.99.0 0.0.0.255
HQ-R1(config-std-nacl)# exit
HQ-R1(config)# line vty 0 4
HQ-R1(config-line)# access-class MGMT-ONLY in
HQ-R1(config-line)# end
HQ-R1# show running-config | section line vty
```
- 목적: 관리 VLAN 99 대역만 허용하는 목록을 VTY 0~4에 건다.

```
line vty 0 4
 access-class MGMT-ONLY in
 login local
 transport input ssh
line vty 5 15
 login
```

NA 1장의 SSH 설정(`login local`, `transport input ssh`) 위에 `access-class` 한 줄이 더해졌다.

**C6-60.** HQ-D1 콘솔, HQ-D2 콘솔
```ios
HQ-D1> enable
HQ-D1# configure terminal
HQ-D1(config)# ip access-list standard MGMT-ONLY
HQ-D1(config-std-nacl)# permit 10.20.99.0 0.0.0.255
HQ-D1(config-std-nacl)# exit
HQ-D1(config)# line vty 0 4
HQ-D1(config-line)# access-class MGMT-ONLY in
HQ-D1(config-line)# end
```
- 목적: `HQ-D1`에 같은 설정을 넣는다. `HQ-D2` 콘솔에서도 같은 여덟 줄을 넣는다.

9. 접속을 시험한다.

**C6-61.** PC-10 「명령 프롬프트」 탭
```cmd
C:\> ssh -l netadmin 10.0.20.1
```
- 목적: 영업 VLAN의 PC에서 `HQ-R1`으로 SSH 접속이 거절되는지 본다.

```
% Connection refused by remote host
```

![화면 6-11](images/ch06/screen-06-11.png)

**화면 6-11.** PC-10에서 `HQ-R1` 루프백으로 SSH 접속. MGMT-ONLY에 맞지 않아 거절된다.
<!-- 촬영: nb-06c 정답 적용, PC-10 명령 프롬프트에서 ssh -l netadmin 10.0.20.1. shots/ch06.json 06-11 -->

**C6-62.** PC-40 「명령 프롬프트」 탭
```cmd
C:\> ssh -l netadmin 10.0.20.1
```
- 목적: 손님 PC의 SSH 접속이 어디서 막히는지 표시로 구별한다.

```
% Connection timed out; remote host not responding
```

PC-10은 거절(`refused`), PC-40은 시간 초과(`timed out`)이다. PC-10의 연결 요청은 `HQ-R1`까지 가서 VTY의 MGMT-ONLY에 거절되었다. PC-40의 요청은 목적지 `10.0.20.1`이 `10.0.0.0/8` 안이라 `HQ-D1`의 GUEST-IN 30번 줄에서 버려져 `HQ-R1`까지 가지 못했다.

**C6-63.** PC-99 「명령 프롬프트」 탭
```cmd
C:\> ssh -l netadmin 10.0.20.1
```
- 목적: 관리 PC는 로그인되는지 본다. 암호 `NuriOps2026`을 넣고 `HQ-R1>`이 나오면 `show users`와 `exit`를 친다.

```
Password:
HQ-R1>show users
    Line       User       Host(s)              Idle       Location
   0 con 0                idle                 00:00:00
*  2 vty 0     netadmin   idle                 00:00:00 10.20.99.21
...
HQ-R1>exit
```

`vty 0`에 사용자 `netadmin`이 관리 PC(`10.20.99.21`)에서 접속해 있다.

**C6-64.** HQ-R1 콘솔
```ios
HQ-R1> enable
HQ-R1# show access-lists MGMT-ONLY
```
- 목적: 허용된 접속 수를 본다.

```
Standard IP access list MGMT-ONLY
    10 permit 10.20.99.0, wildcard bits 0.0.0.255 (1 match)
```

10. 상단의 「채점」을 누른다. 18개 항목 28점이 모두 맞아야 한다.

![화면 6-12](images/ch06/screen-06-12.png)

**화면 6-12.** nb-06c 채점 결과 28/28점. 대화 상자 높이 때문에 아래쪽 두 항목(`HQ-D1 VTY access-class MGMT-ONLY`, `HQ-D2 VTY access-class MGMT-ONLY`)은 화면 밖에 있다.
<!-- 촬영: nb-06c 정답 적용 뒤 「채점」 대화 상자. shots/ch06.json 06-12 -->

#### 결과가 다를 때

- 손님 PC가 INET에도 닿지 않는다: GUEST-IN의 40번 `permit ip any any`가 빠졌다. `show access-lists GUEST-IN`에서 30번 아래 줄을 본다.
- 손님 PC가 여전히 PC-10에 닿는다: `show ip interface Vlan40`의 `Inbound  access list is GUEST-IN`을 본다. `out`으로 걸었으면 VLAN 40으로 나가는 패킷만 비교된다.
- 채점의 `GUEST-IN 항목 순서`가 틀린다: `deny ip any 10.0.0.0 0.255.255.255`를 DHCP·DNS 줄보다 먼저 넣었다. 6.4의 방법으로 순서 번호를 붙여 DHCP·DNS 줄을 30번 위로 옮긴다(예: `no 30`, `no 40` 뒤 `5 permit udp any any eq bootps`처럼 다시 넣기). 지금 PC-40의 결과가 같아도 표 6-7의 갱신 요청 때문에 순서를 지킨다.
- PC-99도 거절된다: MGMT-ONLY의 와일드카드가 `0.0.0.255`인지, PC-99의 주소가 `10.20.99.21`인지 본다.

#### 원상복구

이 실습의 끝 상태를 7장으로 넘긴다. 7장 실습 7-2(nb-07b-hsrp-svi)는 이 랩의 정답 상태에서 시작한다. 따로 다시 할 때는 랩을 다시 불러오고 `C6-52-HQ-D1.txt`, `C6-58-HQ-D2.txt`, `C6-59-HQ-R1.txt`를 붙여 넣는다.

## 6.8 실제 장비와의 차이

- 항목 끝의 `log` 키워드를 받아들이고 `show access-lists`에도 `log`가 보이지만 Syslog 메시지를 만들지 않는다. 실제 장비는 `log`를 붙인 줄에 맞은 패킷을 `%SEC-6-IPACCESSLOGP` 같은 메시지로 남긴다. 차단 기록이 필요하면 실제 장비에서 거부 줄에 `log`를 붙이고 `show logging`으로 본다.
- 적중 수는 TCP 연결 하나를 1로 센다(C6-17, C6-42의 웹 연결). 실제 장비는 연결을 이루는 패킷(연결 요청, 응답 확인, 데이터)마다 센다. DHCP도 주소 받기 한 번이 1이다(C6-56). 실제 장비는 DISCOVER와 REQUEST를 따로 세고, 브로드캐스트를 받는 SVI가 여럿이면(`HQ-D1`·`HQ-D2`) 각 장비에서 센다.
- NetSim PC의 `tracert`는 홉마다 요청을 하나 보내고 결과 칸 세 개를 같은 값으로 채운다. 실제 Windows의 `tracert`는 홉마다 세 개를 보낸다. 그래서 C6-56의 40번 줄 적중 수가 실제보다 작다.
- ACL에 버려진 패킷에 대해 PC는 `Destination host unreachable`을 보인다. 실제 장비는 ACL로 버린 패킷에 ICMP 목적지 도달 불가 중 관리상 금지(type 3, code 13)를 보낸다. PC가 보이는 문구는 운영체제에 따라 다를 수 있다.
- `ip access-list resequence`를 받지 않는다(C6-29의 상자).
- 이름 ACL에 이미 있는 순서 번호로 항목을 넣으면 NetSim은 그 줄을 새 항목으로 바꾼다. 실제 장비는 `% Duplicate sequence number`로 거절한다. 줄을 바꿀 때는 `no <번호>`로 지운 뒤 다시 넣는다.
- 표준 ACL에 `permit 0.0.0.0 255.255.255.255`로 넣은 줄을 `permit 0.0.0.0, wildcard bits 255.255.255.255`로 보인다. 실제 장비는 `permit any`로 바꿔 보인다. 확장 ACL의 `0.0.0.0 255.255.255.255`도 `any`로 바뀌지 않는다. 이 책은 `any`를 직접 쓴다.
- 실제 장비는 표준 ACL의 호스트 항목을 따로 정렬해 `show access-lists`에서 입력 순서와 다르게 보일 수 있다[1]. 겹치지 않는 항목끼리는 결과가 같다.
- 시뮬레이션 모드에서 SVI에 건 ACL로 버린 패킷은 `ACL에 걸려 버림`만 나오고 목록 이름과 줄 번호가 없다(화면 6-10).

## 6.9 정리

- ACL은 위에서부터 비교해 처음 일치한 줄에서 멈추고, 끝까지 일치가 없으면 보이지 않는 암묵적 deny로 버린다(도식 6-3). `show access-lists`의 `(n matches)`가 줄마다 결정한 패킷 수이고, 암묵적 deny에 걸린 패킷은 어디에도 세지 않는다. 6.1에서 `permit any`가 빠진 ACL 15는 직원 PC까지 막았다.
- 번호 ACL을 `no access-list 15 …`로 고치면 목록 전체가 지워지고, 걸린 번호의 목록이 없는 인터페이스는 모든 패킷을 통과시켰다. 이름 ACL은 순서 번호로 끼워 넣고(`5 deny …`) 지운다(`no 40`). 저장 후 다시 시작하면 번호는 10부터 다시 매겨지고 순서는 유지된다.
- 와일드카드 마스크는 0인 비트가 같아야 하고 1인 비트는 무엇이든 된다. `host`는 `0.0.0.0`, `any`는 `255.255.255.255`이고, `0.0.0.63`은 64개 범위를 고른다(표 6-1, 6-2). IOS는 1인 비트를 주소에서 지워 저장했다(`.77` → `.64`).
- 표준 ACL은 출발지만 보므로 목적지 가까이(SRVGW Gi0/1 out), 확장 ACL은 출발지 가까이(CORE Gi0/0·Gi0/1 in) 건다. 표준 ACL을 출발지 가까이 걸면 게스트의 DNS 질의까지 막혔다(도식 6-6, 화면 6-5). in ACL은 라우팅 전에, out ACL은 라우팅 뒤에 비교하고, 라우터가 만든 패킷은 out ACL을 거치지 않는다(도식 6-5).
- 확장 ACL은 같은 서버로 가는 패킷도 프로토콜과 포트로 나눈다. SRV-POLICY에서 `ping`은 40번 줄에 걸리고 DNS(UDP 53)와 웹(TCP 80)은 허용되었다(표 6-5).
- `access-class`는 VTY로 들어오는 접속의 출발지만 비교한다. 거절된 PC에는 `% Connection refused by remote host`가 나오고, 인터페이스 ACL에 걸린 연결은 `Connection timed out`이었다(표 6-6).
- 누리마켓은 `HQ-D1`·`HQ-D2`의 SVI 40 in에 GUEST-IN(DHCP → DNS → `10.0.0.0/8` 거부 → 나머지 허용)을 걸고, 세 장비의 VTY에 MGMT-ONLY(`10.20.99.0/24`)를 걸었다(표 6-7). 남길 기록: SRVGW ACL 15의 적중 수, SRV-IN 끼워 넣기 전·후, `HQ-D1` GUEST-IN 적중 수.

## 6.10 확인 문제

1. 어떤 라우터의 `show access-lists`가 다음과 같다. 출발지 `10.20.10.70`에서 `10.20.100.80`의 TCP 80으로 가는 패킷, 출발지 `10.20.10.130`에서 `10.20.100.80`으로 가는 ICMP 요청, 출발지 `10.20.40.10`에서 `10.20.100.80`의 TCP 80으로 가는 패킷이 각각 몇 번 줄에서 어떻게 결정되는지 쓰라.
   `5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www` / `10 permit tcp 10.20.10.0 0.0.0.255 host 10.20.100.80 eq www` / `20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255`
2. `10.6.1.64`~`10.6.1.127`만 허용하는 표준 ACL 항목을 쓰라. `permit 10.6.1.100 0.0.0.63`으로 넣으면 어떻게 저장되는가?
3. 게스트 LAN `10.20.40.0/24`만 경영지원팀에서 떼어 내는 표준 ACL을 게스트 LAN 쪽 라우터 인터페이스의 in에 걸면 생기는 문제를 쓰고, 어디에 걸어야 하는지 쓰라.
4. 이름 확장 ACL `SRV-IN`의 10번과 20번 사이에 `deny icmp any host 10.20.100.80`을 넣고, 30번 줄을 지우는 명령을 프롬프트와 함께 쓰라.
5. `access-class`와 인터페이스의 `ip access-group`이 비교하는 패킷의 차이를 쓰라. 관리 VLAN이 아닌 PC에서 장비로 SSH 접속을 시도했을 때 `% Connection refused by remote host`와 `% Connection timed out; remote host not responding`이 각각 무엇을 뜻하는지 쓰라.
6. GUEST-IN에서 `permit udp any any eq bootps`를 `deny ip any 10.0.0.0 0.255.255.255` 아래로 옮기면, 처음 주소를 받을 때와 임대를 갱신할 때 각각 어떻게 되는지 쓰라.

### 답

1. 첫째는 5번 줄에서 거부된다. 둘째는 5·10번(TCP)에 맞지 않고 20번에서 거부된다. 셋째는 출발지가 `10.20.10.0/24` 밖이라 세 줄 어디에도 맞지 않아 암묵적 deny로 거부된다(6.1, 6.4).
2. `permit 10.6.1.64 0.0.0.63`. `.100`(`01100100`)의 아래 여섯 비트가 지워져 `permit 10.6.1.64, wildcard bits 0.0.0.63`으로 저장된다. 고르는 범위는 같다(C6-12).
3. 표준 ACL은 출발지만 보므로 게스트에서 나가는 모든 패킷(서버 대역의 DNS, 게이트웨이 자신 포함)이 막힌다(C6-31~C6-32). 목적지 가까이, 경영지원팀 LAN 쪽 라우터 인터페이스의 out에 건다(C6-34).
4. `R1(config)# ip access-list extended SRV-IN`, `R1(config-ext-nacl)# 15 deny icmp any host 10.20.100.80`, `R1(config-ext-nacl)# no 30`. 11~19 가운데 어느 번호든 된다(6.4).
5. `access-class`는 VTY로 들어오는 원격 접속의 출발지 주소만 비교하고, 장비의 어느 주소로 접속하든 적용된다. `ip access-group`은 그 인터페이스를 지나는(장비 자신으로 오는 것 포함) 모든 IPv4 패킷을 비교한다. `refused`는 연결 요청이 장비까지 가서 VTY의 `access-class`에 거절된 것이고, `timed out`은 요청이 장비에 닿기 전에 가는 길의 인터페이스 ACL에서 버려진 것이다(C6-61, C6-62).
6. 처음 주소를 받을 때의 DISCOVER는 목적지가 `255.255.255.255`라 `10.0.0.0/8`에 맞지 않고 마지막 `permit ip any any`에서 허용된다. 임대를 갱신할 때 PC가 DHCP 서버 `10.0.20.1`로 보내는 유니캐스트 요청은 `deny ip any 10.0.0.0 0.255.255.255`에 걸려 버려진다. 갱신이 계속 실패하면 임대가 끝날 때 주소를 잃는다(표 6-7).

## 참고 자료

- [1] Cisco, "Configure IP Access Lists"(번호 ACL의 한 줄 삭제가 목록 전체를 지우는 동작, 암묵적 deny, 순서 번호로 번호 ACL 고치기, 표준 ACL 항목의 정렬). https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/23602-confaccesslists.html
- [2] R. Droms, RFC 2131, "Dynamic Host Configuration Protocol"(임대 갱신 때 서버로 보내는 유니캐스트 DHCPREQUEST). https://www.rfc-editor.org/rfc/rfc2131
- [3] M. Cotton 외, RFC 6335, "Internet Assigned Numbers Authority (IANA) Procedures for the Management of the Service Name and Transport Protocol Port Number Registry". https://www.rfc-editor.org/rfc/rfc6335
- [4] Cisco, "Configure Commonly Used IP ACLs"(표준·확장 ACL 예). https://www.cisco.com/c/en/us/support/docs/ip/access-lists/26448-ACLsamples.html

이 장의 끝 상태(nb-06c 정답, 누리마켓 손님 VLAN 격리와 관리 VLAN 전용 VTY)가 7장 실습 7-2의 출발점이다.

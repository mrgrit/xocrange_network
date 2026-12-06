# 3장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 4994fae(엔진 코드 변경 없음). content-pack/tools/shoot.py에 옵션만 더한 작업 트리.
- 원고의 모든 명령 블록(C3-01~C3-26)을 `examples/ch03/verify-na-03a.txt`·`verify-na-03b.txt`로 다시 넣고 `tools/check_outputs.py`로 대조했다. 불일치 0줄.
- 채점: na-03a는 원고 절차(표 3-3) 끝에서 13개 항목 17/17점(100%). PC-IN2 마스크를 `/24`로 바꾸면 15/17점(PC-IN2 주소 항목, PC-OFF2 → PC-IN2 ping 실패), 되돌리면 17/17점. na-03b는 원고 절차(표 3-5) 끝에서 20개 항목 31/31점(100%).
- 3.3 본문의 「다른 배치」(LAN-A `10.20.201.0/24`, LAN-B `10.20.200.0/25`, LAN-C `10.20.200.128/26`, LAN-D `.192/27`, LAN-E `.224/28`, WAN-1 `.240/30`, WAN-2 `.244/30`)도 run_lab으로 넣어 31/31점을 확인했다(스크립트는 남기지 않음).
- 실습 3-4 「결과가 다를 때」의 LAN-C `/27`: R-EAST G0/0을 `10.20.201.129 255.255.255.224`로 바꾸면 LAN-C, PC-C, PC-C → PC-B, PC-D → PC-C 네 항목이 실패해 25/31점.
- 예제 `C03-*.txt` 네 개를 콘솔에 붙여 넣는 순서로 run_lab에 넣고 PC 주소를 더해 na-03a 17/17, na-03b 31/31을 확인했다. 첫 줄 `!` 주석은 오류 없이 무시된다.
- 서브넷 계산값(표 3-1~3-5, 3-7, 3.5·3.6 본문, 확인 문제 답)은 파이썬 `ipaddress`로 검산했다(`subnets`, `collapse_addresses`, `overlaps`, `subnet_of`).
- 화면 3-1~3-8은 `tools/shoot.py na-switching 03`(지시 `manuscript/shots/ch03.json`)로 찍었다. 화면 3-8(na-03b 채점)은 대화 상자 높이 때문에 ping 4개 항목이 잘린다. 캡션에 적었다.
- 도식 3-1~3-7 렌더 폭: 640, 860, 1490, 852, 1252, 844, 1376px. 3-2·3-6·3-7은 처음에 1872·3338·3226px로 넘어 세로 배치(서브그래프 + 보이지 않는 연결)와 LR 배치로 다시 그렸다.

## 도구 변경(content-pack/tools/shoot.py, 기존 동작 유지)

- `apply`: 정답 형식(`labs/solutions`)의 일부(`hosts`, `config`)만 먼저 적용. 화면 3-5에서 PC-IN2만 `/24`로 바꾸는 데 썼다.
- `sim`: 장비 창을 열기 전에 상단 「시뮬레이션」을 켬. `target: "sim"`은 시뮬레이션 패널만 찍는다.
- `sim_row`: 줄을 친 뒤 이벤트 목록의 N번째 줄을 눌러 자세히 보기를 연다.
- `form`: 「데스크톱」 탭의 IP 주소·서브넷 마스크·기본 게이트웨이 칸을 채우고 「적용」을 누른다(화면 3-3).
- 옵션이 없는 지시는 이전과 같은 순서로 처리한다.

## 고친 사실(시놉시스 대비)

- 시놉시스 3.5의 「`na-03b`의 `172.18.64.0/23`」은 랩의 실제 블록 `10.20.200.0/23`으로 썼다(labs/src/na-03b-vlsm.mjs).
- 시놉시스 3.4의 루프백 `10.0.0.n/32`는 SERIES.md 5절의 확정 규칙 `10.0.s.n/32`로 썼다. 본사 첫 장비는 `10.0.20.1/32`.
- 확인 문제 5(시놉시스: 「PC가 게이트웨이에 ping하지 못하는 이유」)는 NetSim에서 전제가 성립하지 않는다. PC-C를 `10.20.201.190/27`, 게이트웨이 `10.20.201.129`로 넣어도 `ping 10.20.201.129`가 성공한다(아래 「확인 필요」). 질문을 「PC가 계산하는 서브넷과 라우터 쪽 서브넷의 차이」로 바꿨다.

## 확인이 필요한 사실(실제 IOS·Windows와 다른 점)

- proxy ARP: 2026-12-07 엔진에서 고쳤다(engine-defects.md D-11). 실습 3-2를 proxy ARP로 성공하는 흐름으로 다시 썼다. C3-11·C3-13은 성공, C3-12 ARP 표에 `10.20.200.74 = 0062.9cf0.e101`(R1 Gi0/0), 화면 3-5는 4번 이벤트의 proxy ARP 응답. 마스크가 틀린 상태의 채점은 16/17(proxy ARP를 끄면 15/17, 실측). `no ip proxy-arp`는 번호 붙은 명령 블록을 늘리지 않으려고 본문 문장으로만 넣었다(C3-14 이후 번호 유지). 3.7의 proxy ARP 항목은 지웠다.
- 경로가 없을 때의 ICMP: C3-19에서 NetSim은 `Destination host unreachable.`이다. 실제 IOS가 경로 없음에 대해 보내는 코드(네트워크 도달 불가 코드 0인지 호스트 도달 불가 코드 1인지)와 Windows 표시(`Destination net unreachable.`일 수 있음)를 실제 장비로 확인해야 한다. 확인 전이라 원고 3.7에서는 뺐다.
- 서브넷 밖 게이트웨이: NetSim의 PC는 게이트웨이가 자기 서브넷 밖이어도 게이트웨이에 ARP를 보내 통신한다. Windows도 비슷하게 동작하는 것으로 알려져 있지만 확인이 필요하다. 원고에는 이 동작에 의존하는 문장을 넣지 않았다.
- `/32` 루프백의 라우팅 테이블: NetSim은 `C 10.0.20.1/32`와 `L 10.0.20.1/32` 두 줄을 보인다. 실제 IOS 15는 `/32` 연결 경로를 한 줄(`C`)로만 보이는 것으로 알고 있다. 원고에는 루프백의 라우팅 테이블을 싣지 않았다.
- `show interfaces loopback 0`: NetSim은 `Encapsulation ARPA`, MTU 1500이다. 실제 IOS는 `Encapsulation LOOPBACK`, MTU 1514이다. 원고 C3-26은 앞 세 줄만 싣는다.
- `show ip route connected`: NetSim은 머리 줄의 개수를 보이는 경로만으로 센다(`10 subnets, 4 masks`). 원고에 쓰지 않았다.
- `no shutdown` 뒤의 `%LINK-3-UPDOWN`, `%LINEPROTO-5-UPDOWN` 로그가 없다. 1장에서도 같다. 원고 3.7에 적었다.
- 직렬 DCE: NetSim은 `clock rate` 없이 `show controllers`가 `DCE V.35, clock rate 2000000`이다. 최근 IOS도 DCE에 기본 클록을 넣는 경우가 있지만 장비·버전마다 다르다. 원고 3.7에는 「직접 넣어야 하는 경우가 있다」로만 적었다.
- PC `arp -a`의 MAC 표기가 Cisco 형식(`0062.9cf0.e101`)이다. 실제 Windows는 하이픈 형식이고 `Interface:` 머리 줄이 있다. 원고 3.7에 적었다.
- `show running-config | section ...`은 아무것도 출력하지 않는다(부수 확인, 원고 미사용).

## 시놉시스(chapters/03-ipv4-vlsm.md)와 달라진 점

- 실습 두 개를 네 개로 나눴다. 3-1 na-03a 적용(3.2), 3-2 마스크가 틀린 PC(3.2, na-03a 이어서), 3-3 VLSM 주소표 작성(3.3, na-03b 과제 창과 종이), 3-4 VLSM 적용(3.4, na-03b). na-03b 적용 실습을 3.4에 둔 이유는 링크 `/30`과 루프백 `/32`를 장비에서 확인하기 위해서이다.
- 3.2의 「2장의 시뮬레이션 모드로 짧게 다시 본다」는 실습 3-2로 만들었다. 시뮬레이션 패널 4번 이벤트(R1이 ARP 요청을 버림)의 자세히 보기를 화면 3-5로 실었다.
- 시놉시스의 「확인 명령: 없음」인 3.4에 루프백 만들기(C3-25·C3-26)를 더했다. 채점과 무관하고 OSPF `network` 범위 밖이다.
- 열린 문제 1(OSPF 선행 개념): 랩을 바꾸지 않았으므로 과제 조건 5대로 세 라우터에 `router ospf 1`과 `network 10.20.200.0 0.0.1.255 area 0`을 넣는 절차로 썼다. 와일드카드 마스크와 `show ip ospf neighbor`의 `FULL`, `show ip route`의 `O`만 설명하고 나머지는 NB 3장으로 넘겼다. 랩 시작 상태에 OSPF를 넣는 안은 소유자 결정 전이다.
- 열린 문제 2: 직렬 인터페이스는 「점대점 링크」로만 불렀다(3.4 끝).
- 열린 문제 4: 3.5 제목은 시놉시스대로 두고 본문에서 「요약 접두사 계산」까지만 다룬다고 밝혔다.
- 3.3 「해답이 하나가 아니다」를 실제로 채점한 두 번째 배치로 보였다.

## 발견한 엔진 결함(재현 방법)

2026-12-07: 1은 고쳤다(위 「확인이 필요한 사실」 첫 항목). 2·3은 공식 문서로 확인하지 못해 보류(engine-defects.md B-17·B-18).


1. IOS 라우터의 proxy ARP가 동작하지 않는다. `show ip interface`는 `Proxy ARP is enabled`를 보이고 `ip proxy-arp`/`no ip proxy-arp` 설정도 저장되지만(src/ios/config-mgmt.js 481행, show-mgmt.js 321행), 전달 경로(src/engine/forward.js 142행 부근)에는 ASA의 proxy ARP만 있다.
   - 재현: `node content-pack/tools/run_lab.mjs na-03a-subnet-split <스크립트>`에 `@solution`, `@host PC-IN2 10.20.200.11/24 10.20.200.1`, `@PC-IN2`, `ping 10.20.200.74`. 실제 IOS라면 R1 G0/0이 `10.20.200.74`의 ARP에 자기 MAC으로 응답해 성공해야 하는데 4개 모두 `Request timed out.`이다. 이 결함을 고치면 실습 3-2의 C3-11·C3-13·화면 3-5와 3.7의 문장을 함께 고쳐야 한다(`no ip proxy-arp`를 실습 단계에 넣는 방안).
2. (경미) `/32` 연결 경로에 `C`와 `L`이 함께 생긴다. 재현: na-03b `@solution` 뒤 R-MAIN에 `interface loopback 0` / `ip address 10.0.20.1 255.255.255.255`, `show ip route | include Loopback`. 실제 IOS 동작 확인 뒤 판단.
3. (경미) 루프백의 `show interfaces`가 `Encapsulation ARPA`, MTU 1500이다. 재현은 2와 같고 `show interfaces loopback 0`.

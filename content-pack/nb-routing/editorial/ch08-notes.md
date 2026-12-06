# 8장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 701d335(마감 때 레포 HEAD). 실측은 3bd3aba에서 시작했고, 그 사이 커밋(6장 원고)은 src·web·labs·test·content-pack/tools를 바꾸지 않았다(`git diff --stat 3bd3aba 701d335 -- src web labs test content-pack/tools` 빈 결과). 마감 때 두 스크립트를 다시 돌려 같은 결과를 확인했다. 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다. 작업 트리의 `content-pack/tools/run_lab.mjs`(`@reopen`)·`shoot.py` 변경은 다른 장 작업자의 것이다.
- 원고의 명령 블록(C8-01~C8-56, 명령 ID 56개. C8-30·C8-40은 설정만 넣어 출력 블록 없음)을 `examples/ch08/verify-nb-08a.txt`·`verify-nb-08b.txt`로 넣고 `tools/check_outputs.py nb-routing 08 --script …`를 스크립트마다 따로 돌렸다. 두 스크립트 모두 불일치 0. `verify-nb-08a.txt`는 `--events`를 붙여 본문의 이벤트 상세 블록(8.4의 PPP 프레임 이벤트, 8.6의 GRE 이벤트)까지 대조했다(불일치 0).
- 표 8-4(8.4 터널 없는 에코 요청의 이벤트)와 표 8-6(8.6 GRE 이벤트)은 스크립트의 `@sim list`·`@sim show` 출력에서 옮겼다. check_outputs는 표를 대조하지 않으므로 손으로 대조했다.
- `username … secret`의 해시(C8-06)는 넣을 때마다 달라진다. check_outputs는 `$1$` 줄을 건너뛴다.
- 채점: 원고 절차를 끝까지 따라 하면 nb-08a 13항목 20/20, nb-08b 20항목 30/30(모두 100%). nb-08a는 정적 경로 정답 뒤(`# C8-97`)와 OSPF로 바꾼 뒤(`# C8-98`) 두 번 채점해 둘 다 20/20이다. nb-08b는 재귀 경로를 되돌린 뒤(`# C8-99`) 30/30이다. 시작 상태는 nb-08a 1/20, nb-08b 3/30이다. 예제 파일만 시작 상태에 붙여 넣어도 같은 점수가 나온다.
- 화면 8-1~8-8은 `tools/shoot.py nb-routing 08`(지시 `manuscript/shots/ch08.json`)로 찍고 하나씩 열어 원고와 대조했다. 화면 8-8(nb-08b 채점)은 대화 상자에 20행 가운데 16행까지 보이므로 캡션에 스크롤을 적었다. 처음 찍은 순서와 본문 등장 순서가 달라 08-02와 08-03 파일 이름과 JSON id를 서로 바꿨다.
- 도식 8-1~8-6을 렌더해 폭을 확인했다(860, 1108, 1304, 932, 1328, 1174px). 도식 8-3(CHAP 시퀀스, 1800px), 8-4(GRE 헤더, 1934px), 8-6(본사–부산, 1802px → 1556px)은 처음 그림이 1550px을 넘어 라벨을 줄이고 TB 배치로 바꿨다. 도식 8-6은 INET 노드를 빼고 캡션에 INET 위치를 적었다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지 줄·HTML 주석 제외)을 돌려 「그대로」·「바로」·「이 장은」·「라는 뜻이다」와 쉼표로 이은 긴 문장 등 22곳을 고쳤다. 남긴 것: 표 8-1의 「그대로 실림」(전용 회선에서 사설 주소가 변환 없이 실린다는 뜻), 대조의 「본사가 아니라 부산」, 목록·설명에 필요한 「~고,」 연결(41곳, 5장 41곳·6장 40곳과 비슷한 수준).
- DOCX: `tools/build_docx.py nb-routing 08` → `docx/ch08-wan-ppp-gre.docx`.

## 대조한 근거(실제 장비 동작)

- PPP 링크 단계, LCP·NCP: RFC 1661(참고 자료 [1]). IPCP: RFC 1332([5]).
- CHAP 3단계 교환, 식별자·암호·난수의 MD5 응답, 링크가 열린 뒤 재인증: RFC 1994([2]). PAP 2단계, 평문 암호: RFC 1334([3]).
- GRE 헤더 4바이트(체크섬·키·순서 번호 없는 기본형), 프로토콜 번호 47: RFC 2784([4]). 24바이트 오버헤드와 터널 MTU 1476은 IPv4 헤더 20바이트 + GRE 4바이트에서 계산했다.
- OSPF에서 터널 인터페이스의 네트워크 유형(점대점)과 비용 1000(대역폭 100Kbit): 엔진 출력(`show ip ospf interface`)과 일반적인 IOS 기본값이 같다.

## 확인이 필요한 사실

- 인증 실패 동안 실제 IOS `show interfaces serial`의 LCP 상태 이름. NetSim은 `LCP Listen`이다. 실제 장비는 협상 시점에 따라 `REQsent`, `Closed` 등을 보일 수 있다(원고 8.8에는 「다른 상태 이름을 보일 수 있다」로만 적었다).
- `username <이름> secret`으로는 CHAP 응답을 계산하지 못한다는 설명. 고전적인 IOS 동작이지만 최근 IOS(XE)는 형식에 따라 다르다는 보고가 있다. 버전을 정해 장비에서 확인한다.
- 실제 장비 `show interfaces tunnel`의 추가 줄(터널 전송 MTU, 터널 TTL, keepalive)과 터널 IP MTU 1476 표시. 기억에 의존했다.
- `%TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing` 문구와 터널이 내려갔다 올라오는 주기. 장비에서 확인한다.
- `ip tcp adjust-mss`(보통 1436)를 터널에 함께 쓰는 관행. 원고는 「쓰는 경우가 많다」로만 적었다.
- 「실제 장비에서는」 상자의 `debug ppp authentication` 출력 형식(`O`/`I` 방향, CHALLENGE·RESPONSE·SUCCESS·FAILURE)은 실습에서 재현하지 못했다.
- 터널 목적지가 틀렸을 때 실제 장비에서 GRE 패킷이 상대 라우터까지 가서 버려지는 동작(C8-20 설명). 상대가 GRE를 받는 터널이 없으면 ICMP 프로토콜 도달 불가를 보낼 수 있다.

## 고친 사실(시놉시스·랩 문구 대비)

- nb-08a의 장비 이름과 주소는 랩(`labs/src/nb-08a-ppp-chap-gre.mjs`)을 따랐다. 통신사 장비의 호스트 이름은 `ISP`, 회사 라우터는 `HQ`·`BR`, 터널 서브넷은 `10.255.0.0/30`이다. nb-08b 터널은 `10.255.1.0/30`이다.
- 시놉시스는 「HQ를 PPP로 바꾸면 회선이 down」으로 시작했으나 랩의 시작 상태가 이미 ISP는 PPP·CHAP, HQ는 HDLC로 어긋나 down이다. 원고는 down 상태를 먼저 확인하고 캡슐화를 맞추는 순서로 썼다.
- 터널 목적지를 틀리게 넣었을 때 「HQ의 GRE 패킷이 BR에 도착해 버려진다」고 처음 썼으나 실측은 HQ에서 버려진다(결정 줄 `ARP 요청에 응답이 없음 → 버림`). 본문(C8-20)은 실제 장비 동작과 NetSim 동작을 나눠 적었다(아래 D1).
- 재귀 경로의 증상: 시놉시스는 `RECURDOWN` 메시지와 터널 flap을 예상했다. 실측은 터널이 up/up으로 남고 `BS-R1`의 OSPF 경로가 모두 빠지며, 기록에는 `ADJCHG … FULL to DOWN, Neighbor Down: Interface down or detached`만 남는다. 본문은 실측대로 쓰고 실제 장비 동작은 상자에 적었다.
- `BS-R1`은 `HQ-R1`의 `O*E2` 기본 경로를 설치하지 않는다. 자기 정적 기본 경로(관리 거리 1)가 이긴다(C8-47 설명).

## 실제 장비와 다른 점(원고 8.8에 반영)

- 터널 line protocol이 설정만으로 정해진다. `tunnel source`와 `tunnel destination`이 있으면 up/up이고, 전송 경로나 출발지 인터페이스 상태를 보지 않는다(`src/engine/l2.js` 36~41행, D2). (2026-12-07 고침, engine-defects.md D-43).
- 양 끝이 맞물리지 않으면 보내는 라우터에서 버린다(D1).
- GRE keepalive 없음.
- 재귀 경로에서 `RECURDOWN`과 터널 flap이 없다(D3). (2026-12-07 `RECURDOWN`과 터널 내림은 고침, D-43. flap은 보류, B-38)
- MTU·조각화 없음. 터널 MTU가 1500으로 보이고 1500바이트 ping도 성공한다(D5).
- PPP LCP·CHAP 교환이 시뮬레이션 모드와 디버그에 나오지 않는다(D4).
- 직렬 DCE `clock rate` 없이도 링크가 올라온다(1장과 같음).

## 엔진 결함(재현 방법)

재현은 레포 루트에서 `node content-pack/tools/run_lab.mjs <랩 ID> <스크립트>`로 한다.

- D1. GRE 터널 양 끝의 출발지·목적지가 맞물리지 않으면 패킷을 보내는 라우터가 GRE로 싸지 않고 버리며, 시뮬레이션 모드의 결정 줄이 `ARP 요청에 응답이 없음 → 버림`이다. `src/engine/forward.js` `resolveTunnel`(194행 부근)이 상대 장비에서 맞는 터널을 찾지 못하면 `null`을 돌려주고, 113행의 호출 쪽이 이를 다음 홉 해석 실패로 처리해 `src/engine/trace.js` 499행의 ARP 문구가 붙는다. 실제 장비는 바깥 헤더로 상대 라우터까지 보낸 뒤 상대가 버린다. 원인 표시가 ARP라 터널 설정 오류를 찾는 학습에 방해가 된다. 재현(랩 `nb-08a-ppp-chap-gre`):

  ```
  @solution
  @BR
  enable
  configure terminal
  interface Tunnel0
  tunnel destination 203.0.113.1
  end
  @sim on
  @HQ
  ping 10.255.0.2 repeat 1
  @sim list
  @sim show 1
  ```

  결과: 이벤트 1개, HQ의 장비 안 결정 마지막 줄이 `ARP 요청에 응답이 없음 → 버림`이다. `verify-nb-08a.txt`의 C8-19~C8-20과 같다.
- D2. 터널 인터페이스의 상태가 설정만으로 up/up이다. `src/engine/l2.js` 36~41행은 출발지와 목적지가 있으면 `proto = 'up'`이고, 전송 경로 유무·출발지 인터페이스 상태·keepalive를 보지 않는다(같은 줄의 `ok ? 'up' : 'up'`은 status가 항상 up이 되는 군더더기). 재현(랩 `nb-08a-ppp-chap-gre`): `@solution`, `@HQ`, `enable`, `configure terminal`, `no ip route 0.0.0.0 0.0.0.0 203.0.113.1`, `end`, `show ip interface brief | include Tunnel` → 전송 경로가 없는데 `Tunnel0 … up up`. D1의 목적지가 틀린 상태에서도 up/up이다.
- D3. 재귀 경로가 생겨도 `%TUN-5-RECURDOWN`이 나오지 않고 터널이 up/up으로 남는다. OSPF 인접만 끊기고(`src/engine/tunnel.js` `tunnelPeers`의 `underlayReach` 검사), 경로가 빠진 뒤에도 인접이 다시 맺어지지 않아 flap이 없다. 재현: `verify-nb-08b.txt` C8-52~C8-53(`HQ-R1`의 `network 203.0.113.0 0.0.0.3 area 0`). 결과: `BS-R1` `show ip route ospf` 빈 출력, 기록에 `ADJCHG … FULL to DOWN, Neighbor Down: Interface down or detached`만.
- D4. PPP LCP·NCP·CHAP 교환이 시뮬레이션 모드 이벤트로 기록되지 않고, `debug ppp authentication`·`debug ppp negotiation`은 `PPP AUTHENTICATION debugging is on` 같은 한 줄만 낸다(`src/ios/cli.js` 96행의 범용 `debug` 처리). 인증은 설정 비교로 즉시 결정된다. 재현: `verify-nb-08a.txt` C8-09.
- D5. 터널 MTU와 조각화가 없다. `show interfaces tunnel 0`이 `MTU 1500 bytes`이고, 바깥 헤더 24바이트를 더해도 큰 패킷이 조각나거나 버려지지 않는다. 재현(랩 `nb-08a-ppp-chap-gre`): `@solution`, `@HQ`, `enable`, `ping 10.30.10.1 size 1500` → `Success rate is 100 percent (5/5)`. 라우터 `ping`에 `df-bit`가 없고, PC의 `ping -l`은 크기 옵션을 무시하고 32바이트로 보낸다.
- D6. PAT로 나간 패킷에 대한 ICMP 목적지 도달 불가가 시뮬레이션 모드에서 `BS-R1` 도착까지만 기록되고, 역변환해 PC-BS1에 전달하는 이벤트가 없다. ping 결과(`Reply from 203.0.113.5: Destination host unreachable.`)는 PC에 나온다. 재현(랩 `nb-08b-branch-gre`): `@solution`, `@HQ-R1`에서 `router ospf 1`에 `network 203.0.113.0 0.0.0.3 area 0`, `@sim on`, `@PC-BS1`, `ping -n 1 10.20.10.11`, `@sim list` → 이벤트 6개, 6번이 `ISP1 → BS-R1 ICMP 수신 | ICMP 목적지 도달 불가 203.0.113.5 → 203.0.113.6`에서 끝난다.

2026-12-07: D2·D3(RECURDOWN)·D6은 엔진에서 고쳤다(engine-defects.md D-43·D-35). verify-nb-08b.txt C8-53에 `show logging | include TUN`, `show ip interface brief | include Tunnel`을 더하고 원고 C8-52·C8-53 출력과 설명(BS-R1의 `RECURDOWN`, Tunnel0 `up down`), 터널 상태 상자(본문 문단으로 옮김), 재귀 경로 상자, 8.8 항목, 정리, 확인 문제 5·6을 고쳤다. NAT 항목은 ping 한 번에 한 줄(D-33), 이벤트 상세 식별자를 실측으로, C8-49의 ARP 대기 칸을 `*`(D-19)로 고쳤다. D1은 보류(B-41), D4·D5는 보류(B-42·B-28), 터널 flap은 보류(B-38).

## 시놉시스와 달라진 점

- 8.4: 시놉시스는 GRE 시뮬레이션 관찰을 8.4에 두었다. 정적 경로가 들어가야 PC 사이 GRE 패킷이 생기므로 8.4에는 터널 없는 사설 패킷이 ISP에서 버려지는 장면(표 8-4, PPP 프레임 이벤트)을 두고, GRE 관찰(화면 8-3, 표 8-6)은 8.6으로 옮겼다.
- 실습 8-1: `secret`으로 넣어 실패하는 단계(C8-06)와 터널 목적지를 틀리게 넣는 단계(C8-19~C8-20)를 본문 절차에 넣었다. 시놉시스는 두 실수를 「결과가 다를 때」에 두었다.
- 8.6: 정적 경로 정답 뒤에 「다른 정답: 터널 위 OSPF」(C8-30~C8-33)를 더했다. 랩 과제가 정적 경로와 OSPF 가운데 하나를 고르게 하고, 두 정답 모두 20/20이다.
- 실습 8-2: `HQ-R1`의 `passive-interface default` 때문에 Tunnel0이 passive로 시작하는 것을 찾는 단계(C8-45)를 더했다. 시작 상태(7장 실습 7-2 정답)에 이미 들어 있는 설정이다.
- 실습 8-2: 사내 통신이 터널로 가 NAT를 거치지 않음을 `show ip nat translations`로 확인하는 단계(C8-51)를 더했다.
- 분량: 도식 6개, 화면 8개, 표 7개(표 8-1~8-7).
- 장 끝 줄: 9장은 같은 누리마켓 n2 망에 IP 전화를 얹을 설계에서 시작하지만 실습은 별도 토폴로지(nb-09a)이다. 끝 줄을 「이 장의 끝 상태(nb-08b 정답, 누리마켓 본사–부산의 PPP 회선과 GRE 터널 위 OSPF)가 9장의 출발점이다.」로 쓰고, 실습 토폴로지가 따로라는 점을 덧붙였다.

# 1장 편집 기록

## 실측

- 날짜: 2026-12-07. 레포 HEAD c0c57d5(엔진 src·labs의 마지막 변경은 be1550c). 마감 시점 HEAD는 d0f9d5d(NB 2·3장 원고 커밋)이고 c0c57d5 이후 src·labs·web 변경은 없다. 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 모든 명령 블록(C1-01~C1-66)을 `examples/ch01/verify-nb-01a.txt`·`verify-nb-01b.txt`·`verify-nb-01c.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 66개 구간 347줄, 불일치 0줄. `--events`를 붙여도 불일치 0줄(처음에는 1.3의 `ip route` 형식 블록 한 줄이 걸려 형식을 본문 문장으로 옮겼다).
- 채점: 원고 절차를 끝까지 따라 하면 nb-01a 8항목 15/15, nb-01b 11항목 19/19, nb-01c 12항목 20/20(모두 100%). nb-01b는 실습 1-2 끝에서 15/19(플로팅 경로 두 항목 실패), C1-43 뒤 19/19, 실습 1-3 끝(주 경로를 출구·다음 홉 형식으로 바꾸고 Gi0/1을 되살린 뒤) 19/19이다.
- 예제 파일 일곱 개만 각 랩 시작 상태에 붙여 넣어도 같은 점수가 나온다(스크래치 스크립트로 확인). nb-01b는 예제를 붙여 넣은 뒤 HQ Gi0/1을 내리면 HQ `[20/0] via 10.255.0.6`, DC `[20/0] via 10.255.0.5`로 넘어가고 PC-WH → WEB ping이 성공한다.
- 표 1-3의 다섯 목적지는 C1-08·C1-13·C1-14·C1-15 출력으로 채웠다.
- 1.3 「출구만 적은 경로는 `is directly connected`로 보인다」, 「출구·다음 홉 경로는 `[1/0] via`로만 보인다」는 C1-10·C1-11 출력이다.
- 「결과가 다를 때」의 문장 근거는 원고 밖 실측이다. R3 다음 홉을 `10.255.0.1`로 넣으면 running-config에만 남고 표에 없음 / DC 기본 경로 다음 홉을 자기 주소 `10.255.0.2`로 넣으면 `%Invalid next hop address (it's this router)`로 거부 / HQ 주 경로 출구를 Gi0/2로 잘못 적어도 표에 오르고 패킷은 ISP 쪽으로 나감 / 플로팅 경로를 관리 거리 없이 넣으면 같은 비용 경로가 되고, 같은 목적지·다음 홉으로 `20`을 붙여 다시 넣으면 관리 거리만 바뀜 / HQ-D1 기본 경로 다음 홉을 `10.255.0.5`로 넣으면 표에 없음 / HQ-R1 다음 홉을 `10.20.10.3`으로 넣으면 표에 없음.
- 화면 1-1~1-9는 `tools/shoot.py nb-routing 01`(지시 `manuscript/shots/ch01.json`)로 찍고 하나씩 열어 원고 출력과 대조했다. 화면 1-4·1-5·1-6·1-7·1-8·1-9는 정답 적용(`solution`) 또는 `apply` 상태에서 찍었고 출력은 C1-26·C1-44·C1-45·C1-48·C1-59·C1-63 시점과 같다(run_lab으로 대조). 화면 1-7은 기본 경로까지 넣은 끝 상태라 `S*` 줄이 함께 보인다(본문에 적음).
- 화면 1-1·1-3·1-8(시뮬레이션)은 처음 찍었을 때 ARP 이벤트가 먼저 나오거나 재생 중간에 찍혔다. `pre`로 같은 목적지에 4개짜리 ping을 먼저 보내 ARP를 채우고, 화면 1-8은 `simWait` 5000으로 재생이 끝난 뒤 찍었다.
- 화면 폭: 798, 1720, 800, 1720, 1720, 1720, 1720, 800, 1520px(조판기가 판면 폭으로 줄인다). 화면 1-2·1-5·1-7은 `size`로 창 높이를 줄여 빈 공간을 없앴다.
- 도식 1-1~1-6을 렌더해 폭을 PIL로 확인했다(826, 1498, 774, 1248, 1330, 798px). 도식 1-2·1-4·1-5는 처음 가로 배치로 2206·2030·2634px라 세로 배치로 다시 그렸다.
- DOCX: `tools/build_docx.py nb-routing 01` → `docx/ch01-static-routing.docx`(표 5, 도식 6, 화면 9, 코드 블록 132).

## 대조한 근거(실제 장비 동작)

- 홉마다의 전달, 목적지 주소로 표 찾기: RFC 1812(참고 자료 [1]).
- 최장 일치, 요약: RFC 4632(참고 자료 [2]).
- 다음 홉만 적은 정적 경로의 재귀 조회, 다음 홉을 다른 경로(기본 경로 포함)로 찾을 수 있으면 주 경로가 남아 플로팅 경로가 올라오지 않는 문제, 이더넷에 출구만 적으면 목적지마다 ARP와 프록시 ARP에 기대는 문제, 출구·다음 홉을 함께 적는 권고: Cisco 「Configure a Next Hop IP Address for Static Routes」(참고 자료 [3], 문서 번호 118263).
- 표 1-5의 관리 거리 값: Cisco 「Understand Administrative Distance」(참고 자료 [4]).
- 같은 비용 경로와 흐름 단위 해시: RFC 2992(참고 자료 [5]).
- `show ip route <주소>`가 기본 경로 말고 맞는 경로가 없으면 `% Network not in table`을 내는 것은 실제 IOS도 같다.

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스는 부산 요약을 `/23`으로 적었다. DC의 두 LAN `10.30.200.0/24`·`10.30.30.0/24`는 `/23` 하나로 묶이지 않고 랩 정답·채점도 `10.30.0.0/16`을 쓴다. 원고는 SERIES 5절의 사이트 블록(`10.30.0.0/16`)으로 썼다.
- nb-01b 랩 정답과 과제 창의 선택 확인(「주 회선을 내리면 `[20/0]`으로 넘어간다」)은 서로 맞지 않는다. 정답은 HQ 주 경로를 다음 홉만 적은 형태(`ip route 10.30.0.0 255.255.0.0 10.255.0.2`)로 넣는데, 이 상태에서 HQ Gi0/1을 내리면 다음 홉이 기본 경로(`0.0.0.0/0 via 203.0.113.1`)로 재귀 조회되어 주 경로가 남고 HQ↔ISP 사이에 라우팅 고리가 생긴다. 실제 IOS도 같다(참고 자료 [3]). 엔진 결함이 아니라 랩 내용 문제이다. 원고는 이 장면을 실습 1-3의 장애 절차(증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인)로 쓰고 주 경로를 출구·다음 홉 형식으로 고쳤다. 랩 정답과 노트를 `ip route 10.30.0.0 255.255.0.0 GigabitEthernet0/1 10.255.0.2`, `ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/1 10.255.0.1`로 바꾸기를 권한다(채점 항목은 표의 `[1/0] via 10.255.0.2`를 보므로 바꿔도 통과한다).
- 시놉시스의 `show controllers serial` 확인은 HQ만 켠 시점이었다. 그 시점 시뮬레이터는 `No serial cable attached`를 내므로(결함 2) 양 끝을 켠 뒤로 옮겼다(C1-30·C1-31).

## 실제 장비와 다른 점(원고 1.9에 반영)

- DCE 쪽 `clock rate` 없이도 직렬 링크가 올라온다. `clock rate` 없는 DCE의 `show controllers`가 `clock rate 2000000`을 보인다(실제는 `no clock`으로 알려져 있음, 확인 필요).
- 출구·다음 홉을 함께 적은 정적 경로가 표에서 `[1/0] via 10.255.0.2`로만 보인다(실제 IOS는 `, GigabitEthernet0/1`이 붙음).
- `show ip route <주소>`: `Route metric is 0, traffic share count is 1` 줄이 없다. 같은 비용 경로에서 모든 블록에 `*`가 붙는다(실제는 다음에 쓸 블록 하나). 정적 경로에도 `, via <인터페이스>`가 붙는다.
- 같은 비용 경로의 흐름 해시는 출발지 XOR 목적지(src/engine/forward.js). 실제 CEF와 계산식이 달라 어느 흐름이 어느 다음 홉으로 가는지는 다를 수 있다(C1-62·화면 1-8은 시뮬레이터 결과).
- `ip route … permanent`를 저장하지만 동작에 반영하지 않는다. R1에 `ip route 10.30.20.0 255.255.255.0 Serial0/1/0 permanent`를 넣고 Se0/1/0을 내리면 경로가 표에서 빠진다(실제는 남는다).
- 넘김이 즉시 일어난다(실제는 인터페이스 down 감지 시간이 있다. 중간 장비가 있으면 down이 안 되어 IP SLA가 필요).
- 확인 필요(본문에는 쓰지 않음): 단일 마스크 묶음(`is subnetted`)에서도 경로 줄에 `/len`이 붙는다(실제 IOS는 이 경우 마스크를 머리 줄에만 쓰는 것으로 알려져 있다). `/32` 루프백에 `C`·`L`이 둘 다 보인다(C1-54. 실제 IOS 15 이후 동작은 확인 못 함). `show ip route 0.0.0.0`에 `candidate default path`·`supernet` 표시가 없다. `show ip route static`에 `Codes:` 범례가 없다(실제 IOS는 범례를 보이는 것으로 안다).

## 시놉시스와 달라진 점

- 절 순서: 1.4를 최장 일치와 기본 경로, 1.5를 갈 때·올 때 경로와 같은 비용 경로(+실습 1-1), 1.6을 직렬 회선·요약·끝 라우터 기본 경로(+실습 1-2), 1.7을 관리 거리·플로팅(+실습 1-3), 1.8을 누리마켓 경계 라우터(+실습 1-4)로 묶었다. 실습 1-1이 비대칭 경로와 같은 비용 경로를 함께 다루므로 그 설명을 실습 앞에 두었다.
- nb-01b를 실습 1-2(직렬·요약·기본)와 실습 1-3(플로팅·넘김 시험)으로 나눴다. 실습이 셋에서 넷이 되었다. 실습 1-3은 위 「고친 사실」의 넘김 실패를 장애 절차로 다룬다.
- 주 경로를 출구·다음 홉 형식으로 쓰는 것을 누리마켓의 규칙으로 정했다(표 1-2 세 번째 형태, 1.7).
- 도식 1-1은 시놉시스의 「패킷 한 개가 라우터를 지날 때 MAC·TTL이 바뀌는 그림」 대신 학습 순서도로 했다. MAC·TTL 변화는 NA 2장 2.5에서 다뤘고, 1.1에서는 화면 1-1(이벤트 상세)로 보인다.
- 같은 비용 경로를 시놉시스보다 앞(1.5)에서 설명했다. nb-01a 채점에 서버 대역 두 다음 홉이 들어 있다.
- 마지막 줄: 1장 끝 상태가 2장의 출발점이라는 줄과, nb-01c 끝 상태를 3장 실습 3-3이 이어받는다는 시놉시스 문구를 함께 적었다.

## 발견한 엔진 결함

모두 레포 루트에서 `node content-pack/tools/run_lab.mjs <랩 id> <스크립트>`로 재현한다(2026-12-07, c0c57d5·d0f9d5d에서 같은 결과).

1. 다음 홉만 적은 정적 경로가 같은 접두사의 플로팅 경로로 다음 홉을 재귀 조회해 표에 남는다. 실제 IOS는 재귀 조회 때 자기 자신과 같은 접두사의 경로를 쓰지 않으므로 주 경로가 빠지고 플로팅 경로가 오른다. 표 표시와 실제 전달이 어긋난다(표는 Gi0/1 쪽 `10.255.0.1`, 패킷은 직렬 회선). src/engine/l3.js l3Pass의 두 번째 `staticCandidates` 호출(1226~1227행)이 첫 패스의 정적 경로를 포함한 RIB로 `resolveNh`(95행)를 돌리는 데서 생기는 것으로 보인다.
   ```
   # nb-01b-static-routing
   @solution
   @HQ
   enable
   configure terminal
   interface GigabitEthernet0/1
   shutdown
   end
   @DC
   enable
   show ip route static
   show ip route 10.255.0.1
   traceroute 10.20.10.10
   ```
   결과: `S* 0.0.0.0/0 [1/0] via 10.255.0.1`, `% Network not in table`, traceroute 1번 홉 `10.255.0.5`. 기대: `S* 0.0.0.0/0 [20/0] via 10.255.0.5`.
2. `show controllers serial`이 회선이 내려가 있으면 케이블이 꽂혀 있어도 `No serial cable attached`를 낸다. DCE에 `clock rate`가 없으면 `clock rate 2000000`을 낸다. src/ios/show.js 659행(`i.rt.peer`가 없으면 케이블 없음, `i.clockRate || 2000000`).
   ```
   # nb-01b-static-routing
   @HQ
   enable
   configure terminal
   interface Serial0/1/0
   ip address 10.255.0.5 255.255.255.252
   no shutdown
   end
   show controllers serial 0/1/0
   @DC
   enable
   configure terminal
   interface Serial0/1/0
   ip address 10.255.0.6 255.255.255.252
   no shutdown
   end
   @HQ
   enable
   show controllers serial 0/1/0
   ```
   결과: 첫 번째 `No serial cable attached`, 두 번째 `DCE V.35, clock rate 2000000`. 기대: 첫 번째도 `DCE V.35, no clock`, 두 번째 `DCE V.35, no clock`.
3. ARP를 일으킨 단일 요청 ping 뒤 라우터 ARP 표에 목적지 항목이 남지 않는다. 4개짜리 ping 뒤에는 남는다. 시뮬레이션 화면에 ARP 이벤트가 섞이는 원인이라 촬영·실측에서 4개짜리 ping을 먼저 보냈다.
   ```
   # nb-01a-route-lookup
   @PC-R1
   ping -n 1 10.30.4.10
   @R3
   enable
   show arp
   ```
   결과: R3 `show arp`에 `10.30.4.10`이 없다(R3에 돌아가는 경로가 없어 ping은 실패하지만 R3은 요청을 PC-R3에 전달하려고 ARP를 했다). 같은 스크립트에서 `ping 10.30.4.10`(4개)이면 `10.30.4.10` 항목이 있다.
4. 라우터 traceroute에서 ARP가 필요한 홉이 `* * *`로 찍히고 목적지가 한 홉 뒤로 밀린다.
   ```
   # nb-01a-route-lookup
   @solution
   @R1
   enable
   traceroute 10.30.100.10
   ```
   결과: `1 10.255.0.10`, `2  *    *    *`, `3 10.30.100.10`. 기대: `1 10.255.0.10`, `2 10.30.100.10`(첫 탐침이 ARP로 버려지면 실제 IOS는 2번 줄 첫 칸만 `*`이다). nb-01c 정답 상태의 HQ-R1 `traceroute 10.20.99.3`에서도 같다. 원고는 ARP가 채워진 뒤의 traceroute만 실었다.
5. `ip route … permanent`가 동작에 반영되지 않는다(위 「실제 장비와 다른 점」의 재현).
   ```
   # nb-01a-route-lookup
   @R1
   enable
   configure terminal
   ip route 10.30.20.0 255.255.255.0 Serial0/1/0 permanent
   interface Serial0/1/0
   shutdown
   end
   show ip route static
   ```
   결과: `10.30.20.0/24`가 표에 없다. 기대: `S 10.30.20.0/24 is directly connected, Serial0/1/0`이 남는다.

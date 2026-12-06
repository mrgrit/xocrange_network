# 4장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 bfba665(실측 시작 시점). 마감 때 레포 HEAD는 bff949b(1장·3장 원고 커밋)이다. bfba665 이후 src·web·labs·test·content-pack/tools에는 변경이 없다(`git diff --stat bfba665 HEAD -- src web labs test content-pack/tools` 빈 결과). 마감 때 check_outputs와 채점을 bff949b에서 다시 돌려 같은 결과를 얻었다. 작업 중 엔진 코드와 content-pack/tools는 고치지 않았다.
- 원고의 명령 블록(C4-01~C4-47)을 `examples/ch04/verify-nb-04a.txt`(C4-01~C4-25)·`verify-nb-04b.txt`(C4-26~C4-47)로 넣고 `tools/check_outputs.py nb-routing 04 --script ...`를 스크립트마다 한 번씩 돌렸다. 두 스크립트 모두 불일치 0. `--events`(이벤트 상세 대조)를 붙이면 다른 랩의 상세 줄만 불일치로 나오고(04a 기준 11줄, 04b 기준 64줄), 각 줄이 다른 쪽 스크립트 출력에 있음을 확인했다. 표 4-2·4-5·4-9(이벤트 목록)는 `--keep` 출력과 눈으로 맞췄다.
- 채점: 원고 절차를 끝까지 따라 하면 nb-04a 12항목 18/18, nb-04b 11항목 22/22(모두 100%). 예제 파일 네 개와 SRV 화면 값(표 4-8), PC DHCP 전환만 넣어도 같은 점수가 나온다.
- 화면 4-1~4-10은 `tools/shoot.py nb-routing 04`(지시 `manuscript/shots/ch04.json`)로 찍고 하나씩 열어 원고 출력·캡션과 대조했다. 화면 4-2·4-8은 페이지 전체(2560px), 나머지는 장비 창·상세 창이다. 화면 4-4(SRV 서비스 탭)는 정답 적용 상태이다. 빈 입력 줄의 기본값(풀 이름 serverPool, 마스크 255.255.255.0, 최대 100)이 보여 원고에 최대 수를 바꾸라고 적었다. 화면 4-9의 게이트웨이·DNS 칸 흐린 글자(192.168.1.1, 8.8.8.8)는 입력 예시라 캡션에 적었다.
- 도식 4-1~4-6을 렌더해 폭을 PIL로 확인했다(888, 1296, 1112, 798, 1498, 894px). 처음 그린 도식 4-2·4-3·4-5·4-6이 1594·2394·2630·1958px이라 세로 배치와 메시지 줄바꿈으로 다시 그렸다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지·주석 줄 제외)으로 「이 아니라」·「라는 뜻이다」·「것이다.」·「바로」·「그대로」·「마치면」 등 13곳과 연결 어미 뒤 쉼표 29곳을 고쳤다. 남긴 것: 비교의 「처럼」(표 4-3의 「게이트웨이, 서버, 프린터처럼」).
- DOCX: `tools/build_docx.py nb-routing 04` → `docx/ch04-dhcp.docx`.

## 대조한 근거(실제 장비 동작)

- DORA, UDP 67/68, REQUEST가 브로드캐스트인 이유(고르지 않은 서버의 제안 철회), 브로드캐스트 플래그, T1(50%)·T2(87.5%), DHCPRELEASE: RFC 2131(참고 자료 [1]).
- 옵션 번호(1 서브넷 마스크, 3 라우터, 6 DNS, 15 도메인 이름, 50 요청 주소, 51 임대 시간, 53 메시지 종류, 54 서버 식별자): RFC 2132([2]).
- 릴레이 에이전트, giaddr, 서버가 giaddr 대역으로 풀을 고르고 giaddr로 응답: RFC 1542([3]), RFC 2131 4.1·4.3.1.
- 링크 로컬 주소 169.254/16, 앞뒤 256개 제외(169.254.1.0~169.254.254.255), ARP 확인: RFC 3927([4]).
- IOS 동작(`service dhcp` 기본 켜짐, `lease` 기본 1일, `ip helper-address` 기본 전달 UDP 포트 8종 37·49·53·67·68·69·137·138, 풀 대역 전체를 할당 가능 주소로 보므로 excluded-address로 장비 주소를 빼야 함, 할당 전 ping 충돌 검사와 `show ip dhcp conflict`): Cisco IOS DHCP 서버 구성 안내와 helper-address 문서의 알려진 내용. 아래 「확인이 필요한 사실」 참조.

## 확인이 필요한 사실

- Cisco 문서 URL은 curl로 열었을 때 403이 나와 내용을 직접 확인하지 못했다. 그래서 참고 자료에는 RFC 네 개만 넣었다(RFC 3927·1542는 200 확인). Cisco IOS DHCP 서버 구성 가이드와 `ip helper-address` 명령 참조를 마감 전에 확인해 참고 자료에 더한다.
- `show ip dhcp pool`의 `Current index`: NetSim은 풀의 첫 주소(`10.20.10.1`)를 찍는다. IOS는 다음에 나눠 줄 주소를 보이는 것으로 알고 있다. 원고 본문에서는 이 칸을 설명하지 않았다.
- 제외 범위 없이 풀을 만들었을 때 IOS가 자기 인터페이스 주소를 제안하는지: NetSim은 자기 주소와 `default-router` 주소를 건너뛴다(첫 임대 `10.20.10.2`, 실측). IOS는 ping 충돌 검사 또는 자기 주소 확인으로 피할 수 있으나 문서는 excluded-address로 빼라고 한다. 원고 「실제 장비에서는」 상자와 확인 문제 2는 「빼야 한다」로 썼다.
- 릴레이가 서버로 보내는 패킷의 출발지 IP: NetSim은 giaddr과 같은 PC 쪽 인터페이스 주소(`10.20.20.1`, `10.20.20.3`)를 출발지로 쓴다. IOS는 서버 쪽 출구 인터페이스 주소를 출발지로 쓰는 경우가 있다고 알려져 있다. 원고는 시뮬레이터 출력만 싣고 출발지 선택을 설명하지 않았다.
- Windows `ipconfig /all`의 Client-ID 표시(`01` + MAC)와 APIPA 칸 이름 `Autoconfiguration IPv4 Address`, 게이트웨이 없는 ping의 `PING: transmit failed. General failure.`는 일반적인 Windows 동작으로 적었다(4.7).

## 고친 사실·시놉시스와 달라진 점

- 절 순서: 시놉시스는 4.4 릴레이, 4.5 서버 장비의 DHCP와 DNS였다. 원고는 4.4 서버 장비, 4.5 릴레이로 바꿨다. SRV에 풀을 먼저 넣어도 PC-B1이 169.254 주소인 것을 보이고 릴레이로 넘어가는 흐름이 자연스럽고, 서버에 풀이 없는 상태에서 릴레이를 켜면 시뮬레이터가 서버의 응답 중계 메시지를 기록하는 결함(아래 D3)이 학습자를 헷갈리게 하기 때문이다. 화면 번호도 원고 순서(4-4 SRV, 4-5 릴레이 상세)로 매겼다.
- giaddr 값: 시놉시스 4.4의 `10.30.2.1`은 랩에 없는 주소이다. nb-04a의 GW Gi0/1 주소 `10.20.20.1`로 썼다.
- DORA 전체 관찰 위치: 시놉시스는 4.1에서 PC를 DHCP로 바꿔 네 이벤트를 연다고 했다. 랩 시작 상태에는 풀이 없어 4.1에서는 DISCOVER가 GW에서 버려지는 다섯 이벤트만 나온다. 4.1은 실패한 DISCOVER(화면 4-1)로 주소·포트를 보이고, 네 메시지 전체는 4.2에서 풀을 만든 뒤 PC-A2를 DHCP로 바꿔 보였다(표 4-5, 화면 4-2). 화면 4-1의 캡션도 이에 맞췄다.
- 일찍 받은 임대: 시놉시스는 `default-router`를 넣기 전에 PC가 주소를 받는 것을 재현하라고 했다. 4.1에서 DHCP로 둔 PC-A1이 C4-04의 `network` 줄에서 곧장 임대를 받으므로 따로 재현 절차를 만들지 않고 그 결과(C4-10)를 썼다.
- PC-B1·PC-B2: 4.4에서 PC-B1만 DHCP로 바꾸고 PC-B2는 릴레이 뒤(C4-22)에 바꾼다. 둘을 함께 바꾸면 C4-16에서 PC-B2의 APIPA 재시도가 이벤트 6~10으로 섞인다.
- 실습 번호: 실습 4-1(nb-04a)은 4.2~4.5에 걸쳐 「(이어서)」 없이 단계 번호로 이어 갔다. 실습 4-2는 nb-04b이다(5장 시놉시스의 「4장 실습 4-2의 결과」와 맞춤).
- 시놉시스의 그림 후보 「화면 4-5 DNS 레코드」는 화면 4-4(SRV 서비스 탭)에 DNS 레코드와 DHCP 풀이 함께 보여 하나로 합쳤다. 대신 릴레이 상세(화면 4-5), 채점(4-6, 4-10), HQ-R1 바인딩(4-7), 분배 스위치 장애(4-8), APIPA(4-9) 화면을 넣었다.
- 4.6에 시놉시스에 없던 HQ-D1 Vlan20 shutdown 실험(C4-35~C4-39)을 넣었다. 채점 항목 「HQ-D1 SVI 20이 멈춰도 PC-20이 HQ-D2 릴레이로 주소를 받음」의 근거를 보이고, 주소는 받아도 게이트웨이가 없어 통신이 끊기는 것을 7장 HSRP의 동기로 썼다.

## 실제 장비와 다른 점(원고 4.7과 「실제 장비에서는」 상자에 반영)

- 임대 시간 없음(`Lease expiration --`, `lease`는 저장만), T1 갱신 없음.
- 충돌 검사(ping)·`show ip dhcp conflict` 없음. 제외 범위 없이도 자기 주소·`default-router` 주소를 주지 않음. (2026-12-07 `show ip dhcp conflict`는 명령이 생겨 빈 표를 보인다, D-30. 충돌 검사 없음은 그대로)
- 바인딩 Client-ID가 MAC.
- OFFER·ACK를 제안 주소로 유니캐스트(브로드캐스트 플래그 없음). 라우터가 보낸 OFFER의 TTL이 128.
- APIPA PC가 망이 바뀔 때마다 즉시 재요청(실제 Windows는 몇 분 간격). 원고 C4-06·C4-20·C4-47이 이 동작에 기대므로 본문에서 「APIPA 주소를 쓰는 PC는 요청을 계속 다시 보낸다」로 설명하고 4.7에 차이를 적었다.
- `ipconfig /release`·`/renew` 출력 형식, APIPA 칸 이름, 게이트웨이 없는 ping의 메시지가 Windows와 다름.
- helper가 여럿이면 먼저 답한 쪽 하나만 씀(D2).
- `domain-name`은 PC의 `Connection-specific DNS Suffix`로 나온다(원고 밖에서 실측, 원고 표 4-6에는 「넣지 않음」으로 적음).

## 엔진 결함(재현 방법)

재현 스크립트는 `node content-pack/tools/run_lab.mjs <랩> <스크립트>` 형식이다. bff949b에서 다시 확인했다.

D1. 시뮬레이션 이벤트 목록의 종류 칸이 빈다. VLAN 플러딩 안의 L3 스위치 끝점이 릴레이를 하지 않고 버릴 때 결과가 `drop`으로 설정되지 않는다(`src/engine/trace.js` flood()의 `if (!meta.has(prev) || r.result !== 'drop')` 부근으로 보임).

```
# nb-04b-dhcp-relay
@solution
@sim on
@sim clear
@PC-30
ipconfig /renew
@sim list
@sim show 4
```

결과: 4번 `HQ-A1 → HQ-D2  DHCP   | DHCP DISCOVER`(종류 빈칸), 14번도 같음. 상세는 「DHCP 서버가 아님 → 버림」.

D2. helper가 있는 두 번째 릴레이(HQ-D2)를 「DHCP 서버가 아님 → 버림」으로 기록한다. `forward.js` dhcpAcquire가 플러딩 끝점 가운데 처음 답을 얻은 릴레이 하나만 쓴다. 실제로는 HQ-D2도 중계해 HQ-R1이 DISCOVER를 두 번 받는다. 재현은 D1과 같다. 상세 문구가 「helper가 있으나 다른 릴레이가 먼저 응답」 같은 내용이어야 학습자가 오해하지 않는다. 원고는 실습 4-2 끝의 「실제 장비에서는」 상자로 설명했다.

D3. 서버에 맞는 풀이 없거나 DHCP 서비스가 꺼져 있어도 서버 → 릴레이 응답 중계 메시지(7·8번)를 기록하고, 릴레이 장비의 DISCOVER 이벤트(4번) 종류가 「버림」이다. 실제 서버는 답하지 않는다.

```
# nb-04a-dhcp
@solution
@apply {"servers":{"SRV":{"dhcp":[{"name":"FLOOR2","gateway":"10.20.20.1","dns":"10.20.100.5","start":"10.20.30.100","mask":"255.255.255.0","max":50}]}}}
@sim on
@sim clear
@PC-B1
ipconfig /release
ipconfig /renew
@sim list
```

결과: 9개 이벤트. 4 `SW-B → GW DHCP 버림`, 5~6 GW → SRV 중계, 7~8 `SRV 생성 / SRV → GW 수신 | DHCP 중계 메시지 10.20.100.5 → 10.20.20.1`, 9 `PC-B1 DHCP 응답 없음`. 서비스가 꺼진 경우도 `allocServer`(forward.js 503행)가 null을 돌려 같은 경로를 탄다. 원고 표 4-7의 「시뮬레이션 모드에서 보이는 것」은 이 기록을 전제로 「OFFER가 없고 PC에 DHCP 응답 없음」으로만 적었다.

D4. REQUEST·ACK의 릴레이 구간(릴레이 ↔ 서버)이 기록되지 않고 릴레이 장비가 「중계 → 서버 확인」 한 줄로 ACK를 바로 만든다. 중계 메시지의 L7 칸에 메시지 종류와 giaddr이 없다. 재현: verify-nb-04a.txt C4-21의 `@sim show 14`. 원고는 C4-21 설명과 4.7에 적었다.

D5. `show ip dhcp pool <이름>`이 이름을 무시하고 모든 풀을 보인다.

```
# nb-04b-dhcp-relay
@solution
@HQ-R1
enable
show ip dhcp pool VLAN30
```

결과: `Pool VLAN10 :`~`Pool VLAN40 :` 네 개가 모두 나온다.

D6. `show ip dhcp binding <주소>`, `show ip dhcp conflict`, `show ip dhcp server statistics`가 `% Invalid input detected`로 거부된다. `show ip dhcp ?`의 `pool` 줄 설명이 비어 있다. 재현: nb-04b `@solution` 뒤 HQ-R1(또는 HQ-D1) `enable` → 위 명령.

D7. `ipconfig /release`가 서버의 바인딩을 지우지 않는다(DHCPRELEASE 없음).

```
# nb-04b-dhcp-relay
@solution
@PC-30
ipconfig /release
@HQ-R1
enable
show ip dhcp binding
```

결과: PC-30의 주소는 `0.0.0.0`인데 `10.20.30.11  00C6.0556.A101` 줄이 남는다. 원고 C4-44에서 이 차이를 설명했다.

D8. `debug ip dhcp server events`가 `DHCP SERVER EVENTS debugging is on`만 내고 이후 임대·중계 때 아무 줄도 찍지 않는다. 재현: D6과 같은 위치에서 명령 후 PC에서 `ipconfig /renew`.

2026-12-07: D1·D3·D5·D6·D7은 엔진에서 고쳤다(engine-defects.md D-27·D-28·D-29·D-30·D-31). 바인딩 표는 주소 순이다. 원고 C4-44(`/release` 뒤 바인딩에서 `10.20.30.11`이 빠짐)와 설명, 4.7의 conflict·binding 주소·풀 이름·server statistics·release·중계 기록·도움말 항목을 고쳤다. D2·D4는 큰 항목이라 보류(B-30·B-31), D8은 디버그 모델이 없어 보류(B-28).

## 다른 장으로 넘기는 것

- 끝 상태: 실습 4-2의 정답(HQ-R1 풀 VLAN10~40, 제외 `.1`~`.10`, HQ-D1·HQ-D2 SVI 10~40 helper `10.0.20.1`, PC 네 대 DHCP `.11`)이 5장(nb-05a·nb-05b)의 출발점이다. 원고 끝줄에 적었다.
- 7장: 4.6의 C4-37(HQ-D1 SVI가 멈추면 게이트웨이 `.1`이 없어 통신 끊김)을 HSRP 동기로 넘긴다. 제외 범위 `.1`~`.10`은 HSRP 가상 `.1`, 실주소 `.2`·`.3`을 남긴 것이다.
- 5장 시놉시스의 「충돌 검사가 없어 웹 서버를 제외 범위 안 `.5`에 둔다」는 4.7의 충돌 검사 없음과 맞는다.

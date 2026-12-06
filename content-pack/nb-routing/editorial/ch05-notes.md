# 5장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 bff949b(마감 때 레포 HEAD). 작업 시작 때 HEAD는 d0f9d5d였고, 그 사이 커밋(1장 원고)은 src·web·labs·test·content-pack/tools를 바꾸지 않았다(`git diff --stat d0f9d5d bff949b -- src web labs test tools content-pack/tools` 빈 결과). 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 명령 블록(C5-01~C5-41, 명령 ID 41개)을 `examples/ch05/verify-nb-05b-private.txt`·`verify-nb-05a.txt`·`verify-nb-05b.txt`로 넣고 `tools/check_outputs.py nb-routing 05 --script …`를 스크립트마다 따로 돌렸다. 세 스크립트 모두 불일치 0. `verify-nb-05a.txt`는 `--events`를 붙여 본문의 이벤트 상세 블록(5.2의 이벤트 9·14)까지 대조했다(불일치 0).
- 표 5-1(5.1 이벤트 8개), 표 5-4(5.2 ICMP 이벤트), 표 5-6(5.7 이벤트 3·4)은 스크립트의 `@sim list`·`@sim show` 출력에서 옮겼다. check_outputs는 표를 대조하지 않으므로 손으로 대조했다.
- 채점: 원고 절차를 끝까지 따라 하면 nb-05a 11항목 18/18, nb-05b 14항목 22/22(모두 100%). 예제 파일(`C5-06-BORDER.txt`, `C5-22-HQ-R1.txt`)만 시작 상태에 붙여 넣어도 같은 점수가 나온다.
- 화면 5-1~5-8은 `tools/shoot.py nb-routing 05`(지시 `manuscript/shots/ch05.json`)로 찍고 하나씩 열어 원고와 대조했다. 화면 5-3(nb-05a 변환 표)과 5-5(nb-05b 풀 소진)는 `pre`로 원고의 명령을 같은 순서로 넣은 상태라 ICMP 번호가 C5-20·C5-27과 같다. 화면 5-1·5-2의 식별자(5)도 원고와 같다. 화면 5-7은 재생 도중(단계 4/65)을 찍었다.
- 도식 5-1~5-6을 렌더해 폭을 PIL로 확인했다(888, 1218, 1302, 952, 1138, 1066px). 도식 5-2는 처음 시퀀스 도식(2558px)·긴 라벨의 흐름도(1798px)로 그려 폭을 넘어 라벨을 줄인 세로 흐름도로 다시 그렸다. 도식 5-3·5-5는 처음 LR 배치에서 1550px을 넘어 TB로 바꿨다. 도식 5-5의 번호(18·22)는 C5-20의 첫 항목에 맞췄다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지 줄 제외)을 돌려 「그대로」·「바로」·「것이다.」·「와 같다」와 쉼표로 이은 긴 문장 등 10곳을 고쳤다. 남긴 것: 비교의 「처럼」(C5-10에서 본 것처럼, 공인 주소처럼 등), 목록·설명에 필요한 「~고,」 연결.
- 명령 형식(구문) 줄은 언어 없는 코드 블록으로 두면 check_outputs `--events`가 출력으로 대조하므로 본문 문장 안의 코드 글꼴로 옮겼다.
- DOCX: `tools/build_docx.py nb-routing 05` → `docx/ch05-nat.docx`.

## 대조한 근거(실제 장비 동작)

- 사설 주소 대역: RFC 1918(참고 자료 [1]). 문서용 대역: RFC 5737([3]). 기존 NAT와 NAPT: RFC 3022([2]).
- inside·outside, 네 가지 주소 이름, 정적·동적 NAT, overload, 정적 PAT 설정: Cisco "Configure Network Address Translation"([4]). inside → outside는 라우팅 뒤 변환, outside → inside는 변환 뒤 라우팅: Cisco "NAT Order of Operation"([5]). 시뮬레이션 모드의 장비 안 결정 순서(5.2의 이벤트 9·14)가 이 순서와 같다.

## 확인이 필요한 사실

- 참고 자료 [4]·[5]의 Cisco URL(13772-12, 6209-5)은 이번 작업에서 직접 열어 보지 않았다. 알려진 문서 번호이지만 마감 전에 주소가 살아 있는지 확인한다.
- 5.8의 실제 장비 값: 동적 NAT 항목 기본 시간 제한 24시간(86400초), UDP 5분, ICMP 1분. IOS 버전에 따라 다를 수 있으므로 Cisco 명령 참조(`ip nat translation timeout`)와 대조한다.
- 사용 중인 동적 규칙을 지울 때 실제 IOS의 확인 문구(`%Dynamic mapping in use, do you want to delete all entries? [no]:`)는 기억에 의존했다. 장비에서 확인한다.
- Windows ping이 에코 요청 네 개에 같은 식별자를 쓴다는 설명(5.8): 널리 알려진 동작이지만 Windows 버전별로 확인하지 않았다.
- 실제 IOS `show ip nat statistics`의 머리 줄(`Total active translations: n (a static, b dynamic; c extended)`)과 풀 줄의 모양. 원고는 「줄이 더 있다」로만 적었다.
- `ip nat inside source list … interface …`를 `overload` 없이 넣었을 때 실제 IOS의 동작(시놉시스의 열린 문제). NetSim은 PAT로 동작한다(`src/engine/acl.js` `r.overload || r.iface`). 원고는 `overload`를 항상 붙였다.
- 5.7 「실제 장비에서는」 상자의 `TTL expired in transit` 응답과 Null0 정적 경로 관행은 일반적인 IOS·Windows 동작으로 적었다. 실습에서 재현하지 않았다.

## 고친 사실(시놉시스·랩 문구 대비)

- 5.3: 시놉시스는 ISP가 `203.0.113.16/29`를 BORDER 쪽으로 라우팅한다고 했으나 랩(`labs/src/nb-05a-nat.mjs`)과 ISP의 `show ip route static`(C5-08)은 `192.0.2.16/29`이다. 원고는 `192.0.2.16/29`로 썼다.
- 5.1: 시놉시스는 「1장 실습 1-3」이라고 했으나 1장 원고(bff949b)에서 누리마켓 경계 라우터 실습은 실습 1-4이고 ISP1 표 확인은 C1-66이다. 원고는 「1장 실습 1-4」, C1-66으로 가리켰다.
- nb-05a의 바깥 시험 호스트는 INET이 아니라 REMOTE(`198.51.100.10`)이다. 완료 기준·본문은 랩대로 썼다.
- 5.7 INET → `192.0.2.10` ping: 시놉시스는 「응답 없음(원고 쓸 때 확인)」이었다. 실측 결과 시간 초과이고, 시뮬레이션 모드에서 에코 요청이 `ISP1`↔`HQ-R1` 사이를 오가다 65번째 이벤트에서 끝나는 것을 확인했다(C5-41, 화면 5-7, 표 5-6). 실제 장비 결과(TTL expired)는 상자에 적었다.

## 실제 장비와 다른 점(원고 5.8에 반영)

- 변환 항목 시간 제한 없음(`src/ios/config.js` 307행 `ip nat translation timeout` 무시, `src/ios/cli.js` 75행 `clear ip nat translation`만 동적 항목을 지움).
- ping 한 번에 PAT 항목 네 줄(아래 D2). (2026-12-07 고침, engine-defects.md D-33).
- 사용 중인 동적 규칙 삭제 때 확인 없음, 남은 항목 유지(D3).
- `show ip nat statistics` 네 줄만, `Hits`는 inside → outside만 셈(D4). (2026-12-07 고침, engine-defects.md D-34).
- `show ip nat translations verbose`는 일반 출력과 같고(`src/ios/cli.js` 199행), `debug ip nat`은 문구만.
- 풀 `overload`는 첫 주소만(`src/engine/acl.js` 182행 부근 `if (r.overload) ig = pool.start`).
- `interface` 규칙은 `overload` 없이도 PAT(`src/engine/acl.js` `if (r.overload || r.iface)`).
- 라우팅 루프가 64번 전달 뒤 끝나고 ICMP 시간 초과가 없음(D1). (2026-12-07 고침, engine-defects.md D-32).

## 엔진 결함(재현 방법)

재현은 레포 루트에서 `node content-pack/tools/run_lab.mjs <랩 ID> <스크립트>`로 한다.

- D1. 라우팅 루프에 빠진 패킷이 TTL이 아니라 전달 횟수 64로 끝난다. `src/engine/forward.js` `sendPacket`의 `for (let guard = 0; guard < 64; guard++)`가 끝나면 `fail: 'loop'`를 돌려주고, ICMP 시간 초과를 만들지 않는다. 호스트 TTL 128에서는 TTL이 0이 되기 전에 이 한도에 걸린다. ping은 `Request timed out.`이고, 시뮬레이션 모드의 마지막 이벤트(65번)는 결과 칸이 비어 있다(`전달`·`버림` 표시 없음). 실제 장비는 TTL이 0이 된 라우터가 ICMP 시간 초과를 보내 `TTL expired in transit.`이 나온다. 재현(랩 `nb-05b-pat-portforward`):

  ```
  @solution
  @INET
  ping 192.0.2.10
  @sim on
  @INET
  ping -n 1 192.0.2.10
  @sim list
  ```

  결과: `이벤트 65개`, 3번부터 `ISP1`↔`HQ-R1`이 번갈아 나오고 65번 줄의 종류 칸이 `ICMP` 뒤에 결과 없이 끝난다. `verify-nb-05b.txt`의 C5-41과 같다.
- D2. PC의 `ping`이 에코 요청마다 새 ICMP 식별자를 쓴다(`src/engine/forward.js` `echo`의 `const id = flowSeq++`). 그래서 PAT·동적 NAT에서 ping 한 번에 흐름 항목이 네 줄 생긴다. 실제 Windows ping은 한 번의 실행 동안 식별자가 같고 순서 번호만 늘어 항목이 한 줄이다. 재현: `verify-nb-05a.txt` C5-18~C5-20(PC1·PC2 ping 뒤 BORDER 변환 표에 여덟 줄).
- D3. 사용 중인 동적 NAT 규칙을 지우면 확인 없이 지우고, 그 규칙이 만든 변환 항목은 표에 남는다. 재현(랩 `nb-05b-pat-portforward`):

  ```
  @HQ-R1
  enable
  configure terminal
  interface GigabitEthernet0/0
  ip nat inside
  interface GigabitEthernet0/1
  ip nat inside
  interface GigabitEthernet0/2
  ip nat outside
  exit
  access-list 1 permit 10.20.0.0 0.0.255.255
  ip nat pool HQ-POOL 192.0.2.1 192.0.2.2 netmask 255.255.255.240
  ip nat inside source list 1 pool HQ-POOL
  end
  @PC-10
  ping 203.0.113.200
  @HQ-R1
  enable
  configure terminal
  no ip nat inside source list 1 pool HQ-POOL
  end
  show ip nat translations
  ```

  결과(2026-12-07 실측): 이 순서에서는 PC-10의 ping이 경로의 ARP가 비어 있어 네 번 모두 시간 초과지만 풀 항목은 생긴다. `no` 줄에 아무 메시지가 없고, `show ip nat translations`에 `--- 192.0.2.1 10.20.10.11`과 ICMP 항목 네 줄이 남는다. 실제 IOS는 `%Dynamic mapping in use, do you want to delete all entries? [no]:`로 묻는다(확인 필요, 위 절).
- D4. `show ip nat statistics`가 네 줄(`Total translations`, `Outside Interfaces`, `Inside Interfaces`, `Hits/Misses`)만 낸다(`src/ios/show.js` `showNatStats`). 풀별 할당 수·실패 수, 동적 매핑 줄이 없다. `Hits`는 `natOut`에서만 늘어 outside → inside 변환을 세지 않는다(`src/engine/acl.js` `natHits`). 재현: `verify-nb-05a.txt` C5-20(`Hits: 13`), `verify-nb-05b.txt` C5-27.
- D5. 시뮬레이션 모드에서 라우터가 경로 없음으로 패킷을 버리며 보낸 ICMP 목적지 도달 불가가 이벤트로 기록되지 않는다. 장비 안 결정에는 `버리고 ICMP 목적지 도달 불가를 보냄`이라고 적히지만 그 패킷의 이벤트가 없다. 재현: `verify-nb-05b-private.txt` C5-02(이벤트 8개, 8번에서 끝남). 실제 장비라면 `ISP1`이 INET에게 도달 불가를 보낸다. 원고는 「목적지 도달 불가 알림은 응답을 보낸 INET에게 가므로」로 동작만 적었다.

2026-12-07: D1·D2·D4·D5는 엔진에서 고쳤다(engine-defects.md D-32·D-33·D-34·D-35). 원고에서 `show ip nat statistics` 출력 전부를 새 형식으로, NAT 항목을 ping 한 번에 한 줄로, 이벤트 상세의 식별자를 실측으로 바꿨다. C5-39·C5-41은 `TTL expired in transit.`과 이벤트 132개(129번에서 TTL 0, 130~132번 시간 초과)로 다시 쓰고 5.7 「실제 장비에서는」 상자를 고쳤다. C5-02는 ISP1이 보낸 도달 불가(9·10번)를 더해 이벤트 10개로 고쳤다. 5.8의 해당 항목을 고치거나 지웠다. D3은 확인 문구를 문서로 확인하지 못해 보류(B-32), 변환 항목 시간 제한은 보류(B-33). Windows 통계의 `Received`가 TTL 만료 응답을 세지 않는 것은 보류(B-49).

## 시놉시스와 달라진 점

- 절 순서: 시놉시스는 5.4 ACL → 5.5 동적 NAT 풀 → 5.6 PAT 순서였다. 실습 5-1(nb-05a)의 마지막 단계가 PAT이고 풀 소진은 실습 5-2(nb-05b)에 있어, 시놉시스 순서대로 쓰면 nb-05a를 연 채 nb-05b로 갔다가 되돌아와야 한다. 랩을 한 번씩만 열도록 5.5를 PAT, 5.6을 동적 NAT 풀과 풀 소진으로 바꿨다. 실습 5-1은 5.2~5.5, 실습 5-2는 5.6~5.7에 「(이어서)」로 나눠 실었다. 학습 목표 3은 「정적 NAT와 PAT」, 4는 「풀 소진 확인 후 PAT로 바꾸기」로 맞췄고 동적 NAT 풀은 5.6에서 정의한다.
- 5.1: 1장 랩(nb-01c) 대신 nb-05b의 시작 상태(4장 끝 상태)에서 확인했다. 같은 누리마켓 장면이고 `ISP1`에 회사 블록 경로 `192.0.2.0/28`이 더해진 것도 함께 보인다.
- 5.2: 정적 NAT를 건 뒤 시뮬레이션 모드에서 나가는 요청(이벤트 9)과 들어오는 응답(이벤트 14)을 모두 보여 변환 순서(라우팅 → 출발지 변환, 목적지 변환 → 라우팅)를 장비 안 결정의 순서로 확인했다.
- 5.3: REMOTE의 공인·사설 주소 ping, `clear ip nat translation *` 뒤에도 정적 항목이 남는 것, 정적 NAT만으로는 PC1이 나가지 못하는 것(C5-15)을 보였다.
- inside·outside를 반대로 넣는 실패 장면은 본문 단계로 넣지 않고 5.2 「결과가 다를 때」와 확인 문제 6에 결과만 적었다(실측: WEB-IN → REMOTE, REMOTE → `192.0.2.20` 모두 시간 초과, `show ip nat statistics`의 Inside/Outside 줄이 뒤바뀜).
- 실습 5-2: 사전 확인(C5-21)을 더했다. 풀 소진 뒤 `clear ip nat translation *`로 주소를 반납시키고 PC-30이 `192.0.2.1`을 받는 단계(C5-30~C5-32)를 더했다. PAT로 바꾼 뒤 ping은 PC-30·PC-40만 본문에 싣고 PC-10·PC-20은 채점기가 보낸다고 적었다.
- 풀 정의 `ip nat pool HQ-POOL`은 지우지 않았다. 랩 정답(= 6장 실습 6-3의 시작 상태)에 남아 있어 끝 상태를 맞췄다.
- 분량: 도식 6개, 화면 8개, 표 6개(표 5-1~5-6).
- 장 끝 줄: 「이 장의 끝 상태(nb-05b 정답, 누리마켓 `HQ-R1`의 PAT와 `WEB-HQ` 포트 포워딩)가 6장 실습 6-3의 출발점이다.」

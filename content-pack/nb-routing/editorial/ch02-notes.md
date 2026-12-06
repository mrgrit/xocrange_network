# 2장 편집 기록

## 실측

- 날짜: 2026-12-07. 레포 HEAD c0c57d5(엔진 src·labs의 마지막 변경은 be1550c). 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 모든 명령 블록(C2-01~C2-49)을 `examples/ch02/verify-nb-02a.txt`·`verify-nb-02b.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 49개 구간 227줄, 불일치 0줄.
- 채점: 원고 절차를 끝까지 따라 하면 nb-02a 17항목 22/22, nb-02b 8항목 15/15(모두 100%). 예제 파일(`C02-03`·`C02-05`·`C02-06`·`C02-07`, `C02-44`·`C02-47`)만 시작 상태에 붙여 넣어도 같은 점수가 나온다(스크래치 스크립트로 확인).
- 2.1의 정적 경로 줄 수(18줄 → 32줄)는 nb-02a의 사내 대역 7개와 라우터별 연결 대역 수로 손으로 셌다(시뮬레이터 출력 아님). R-EDGE 7−1, R-CORE 7−4, R-A 7−3, R-B 7−2. 영업소 C를 더하면 9개 대역에 R-EDGE 8, R-CORE 4(링크가 R-CORE에 붙음), R-A 6, R-B 7, R-C 7.
- 2.4 C2-22 뒤 문장 「C2-21 직후 R-EDGE 표에 이미 서브넷 세 개」는 원고 밖 실측이다(R-CORE만 no auto-summary 넣고 R-EDGE `show ip route rip` → 172.16.1.0/24·172.16.2.0/25·172.16.3.0/24 [120/2]).
- 2.3의 「`network 172.16.1.0`을 넣어도 `network 172.16.0.0`으로 저장」은 원고 밖 실측(`show running-config | section router rip`).
- 화면 2-1~2-8은 `tools/shoot.py nb-routing 02`(지시 `manuscript/shots/ch02.json`)로 찍고 하나씩 열어 원고 출력과 대조했다. 화면 2-1·2-2·2-3은 `apply`로 해당 시점의 RIP 설정만 넣은 상태, 화면 2-4·2-7은 정답 적용 상태에서 찍었다. 출력은 C2-08·C2-13·C2-19·C2-34·C2-44 시점과 같다(run_lab으로 대조). 화면 2-5(채점)는 17항목 가운데 16개가 보이고 마지막 항목은 대화 상자 아래로 이어진다(캡션에 적음).
- 도식 2-1~2-7을 렌더해 폭을 PIL로 확인했다(900, 1338, 588, 868, 1442, 624, 1418px). 도식 2-2는 처음 TB 배치로 1798px, 도식 2-3은 LR 배치로 2350px라 각각 LR·TB로 다시 그렸다.
- DOCX: `tools/build_docx.py nb-routing 02` → `docx/ch02-ripv2.docx`.

## 대조한 근거(실제 장비 동작)

- RIPv2 형식·멀티캐스트 224.0.0.9·인증·마스크, 최대 15홉·16 도달 불가, 스플릿 호라이즌·독살 역전·즉시 갱신, 벨만-포드: RFC 2453(참고 자료 [1]), RFC 1058(참고 자료 [2]).
- IOS 기본값: Cisco IP Routing: RIP Configuration Guide(IOS XE 16) 「Configuring Routing Information Protocol」(참고 자료 [3], 2026-12-07 접속 확인). 기본으로 v1을 보내고 v1·v2를 받음, RIPv2는 기본으로 자동 요약, 타이머 기본값 30·180·180·240, Frame Relay·SMDS 외 인코딩에서 스플릿 호라이즌 기본 켜짐, passive-interface는 갱신 송신을 끔, 도달 불가 메트릭 16. 같은 안내서의 15-mt 판 URL은 은퇴 안내 페이지로 바뀌어 쓰지 않았다.

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스 2.4 「자동 요약이 켜진 상태에서 왜 PC-A1 → PC-B가 실패하는지」: 시뮬레이터에서 PC-A1 → PC-B는 R-A에 172.16.3.0 경로가 아예 없어 실패한다(C2-02와 같은 증상). R-CORE의 같은 비용 요약 경로 때문에 생기는 실패는 SRV → PC-B(`Reply from 10.255.0.6: Destination host unreachable.`)로 더 잘 보여 C2-14에 그것을 썼다.
- 시놉시스 2.3의 v1·v2 혼합 오답 사례(「R-B를 v1로 두면 R-B 경로가 사라짐」)는 C2-10·C2-11로 실었다. R-B 쪽에서도 R-CORE 경로가 사라진다(v1만 받으므로).
- 자동 요약은 영업소 라우터뿐 아니라 R-CORE에서도 일어나 R-EDGE에 172.16.0.0/16이 남는다(C2-20). 시놉시스에는 없는 내용이라 더했다.

## 실제 장비와 다른 점(원고 2.8에 반영)

- 갱신·타이머 없음, 시간 값 고정(`next due in 12 seconds`, `00:00:12`). 시뮬레이션 모드 기록 없음.
- 무한대까지 세기·홀드다운 재현 안 됨. 링크 장애 시 표가 즉시 바뀜.
- `debug ip rip`은 문구 한 줄, `show ip rip database` 없음.
- `show ip protocols` 들여쓰기·생략 줄, `Maximum path: 4` 고정.
- `show ip route <주소>`에 `Last update from`, `Route metric is` 줄 없음.
- `show ip route rip|static`의 주 네트워크 머리 줄이 걸러 낸 줄만 센다(예: C2-44의 `10.0.0.0/30 is subnetted, 2 subnets`). 실제 IOS는 표 전체 기준으로 쓰는 것으로 알고 있으나 실제 장비로 확인하지 못했다(원고에 「알려져 있다」로 적음).
- `shutdown`·`no shutdown` 때 `%LINK-5-CHANGED`·`%LINEPROTO-5-UPDOWN` 메시지가 run_lab 출력에 없다. 웹 화면 콘솔에서도 나오지 않는지는 확인하지 않았다(`src/ios`에 해당 문자열 없음). (2026-12-07 고침, engine-defects.md D-23). 2.8 항목 지움.
- `timers basic`, `ip rip authentication`, `offset-list` 없음. `maximum-paths` 저장만 함.
- 같은 비용 경로를 흐름마다 하나로 고름(1장 1.7과 같은 근거).

## 확인이 필요한 사실

- RIP 자동 요약의 IOS 기본값: 인용한 안내서는 RIPv2가 기본으로 자동 요약한다고 적는다. 일부 IOS 15.x 이후 버전에서 기본값이 꺼짐으로 바뀌었다는 이야기가 있으나 공식 문서로 확인하지 못했다. 원고는 「IOS 버전에 따라 다르다, show ip protocols로 확인하고 명시적으로 넣는다」로 적었다.
- RIP `default-information originate`가 자기 표에 기본 경로가 없어도 기본 경로를 보내는지(OSPF의 `always`와의 차이)는 문서로 확인하지 못했다. 시뮬레이터는 무조건 보낸다(`src/engine/l3.js` `computeRip`의 `defaultOriginate`). 원고는 R-EDGE에 정적 기본 경로를 먼저 넣는 순서로만 썼고 조건부 여부는 적지 않았다.
- 불연속 네트워크에서 자동 요약이 켜졌을 때 실제 R-A가 R-CORE의 172.16.0.0/16을 받아들이는지(스플릿 호라이즌과 같은 비용 다음 홉의 상호 작용)는 확인하지 못했다. 시뮬레이터에서는 R-A·R-B 모두 받지 않는다. 원고는 R-CORE 쪽 현상만 썼다.

## 시놉시스(chapters/02-ripv2.md)와 달라진 점

- 실습을 넷으로 나눴다. nb-02a를 실습 2-1(2.3 RIPv2 켜기, 15분)·2-2(2.4 자동 요약, 10분)·2-3(2.5 passive·기본 경로, 15분)으로 나누고 nb-02b를 실습 2-4(2.7, 30분)로 했다(NA 7장과 같은 방식). **3장 시놉시스 3.1이 「2장 실습 2-2의 구성」이라 적은 것은 이 원고의 실습 2-4(nb-02b)이다.** 3장 작업자가 참조 번호를 맞춰야 한다.
- 도식 번호: MANUSCRIPT-STYLE에 따라 도식 2-1을 학습 순서로 두어 시놉시스 후보가 하나씩 밀렸다(분류 2-2, 회차 2-3, 불연속 구성도 2-4, 무한대까지 세기 2-6, 실습 2-4 구성도 2-7). 자동 요약 동작 도식 2-5를 더했다.
- 표: 시놉시스 후보(2-1 정적·동적 비교, 2-2 타이머, 2-3 v1·v2)에 회차별 표(2-2)를 넣어 타이머는 2-3, v1·v2는 2-4가 되었다. 주소 표 2-5·2-9, `show ip protocols` 읽기 2-6, 인터페이스 세 상태 2-7, 루프 방지 장치 2-8을 더했다.
- 2.2의 「시뮬레이터에서 최종 표 `[120/n]`과 맞춰 보기」는 도식 2-3의 일렬 네 대를 시뮬레이터 랩으로 만들 수 없어(랩에 일렬 네 대 구성이 없음) 실습 2-2 C2-22의 R-EDGE `[120/2]`와 표 2-2의 2회차를 대응시키는 방식으로 했다.
- 2.6에 「시뮬레이터에서 직접 확인」으로 `show ip interface ... | include Split`(C2-36)을 더했다.
- 화면: 시놉시스 후보 3개(show ip protocols, 요약 전후 R-CORE, R-A R*)를 화면 2-1·2-2/2-3·2-4로 싣고 nb-02a 채점(2-5), 직렬 tracert(2-6), 정적 경로 뒤 R1(2-7), nb-02b 채점(2-8)을 더해 8개.
- passive-interface는 시놉시스 열린 문제대로 이 장에서 정의했다(색인 이동 제안 유지).

## 발견한 엔진 결함

1. 버전을 지정하지 않은 RIP(`router rip`만, 기본 「send v1, receive any」)이 v2 갱신을 받아도 마스크를 v1식으로 짐작한다. 재현(nb-02a): R-A·R-CORE에 `router rip`/`version 2`/`network`/`no auto-summary`, R-B에는 `router rip`/`network 10.0.0.0`/`network 172.16.0.0`만 넣고 R-B `show ip route rip` → `10.20.100.0/30`, `172.16.2.0/24`(실제는 /24, /25). 같은 상태에서 auto-summary를 켜 두면 `172.16.0.0/24`도 나온다. 실제 IOS는 v2 갱신에 실린 마스크를 쓴다. 원인 후보: `src/engine/l3.js` `computeRip` 결과 단계의 `if (s.r.version !== 2 && len > 0)`가 받는 쪽 버전만 보고 보낸 쪽 버전을 보지 않는다. 원고는 `no version` 상태를 쓰지 않았다(표 2-4에 IOS 기본 동작만 적음).
2. passive 인터페이스로 갱신을 받아 경로를 배우는데 `Routing Information Sources`에 그 이웃이 나오지 않는다. 재현(nb-02a 정답 적용 뒤): R-B `router rip` → `passive-interface default` → `show ip route rip`에 10.255.0.9 경유 경로가 남아 있으나 `show ip protocols`의 `Routing Information Sources` 아래가 비어 있다(C2-28 출력과 같음). 실제 IOS는 갱신을 받은 이웃을 목록에 보인다. `src/ios/show.js` RIP 부분이 passive가 아닌 인터페이스의 `nbrs`만 돈다. 원고 C2-28은 실측대로 싣고 갱신 상대 줄은 해석하지 않았다.
3. 인터페이스 `shutdown`·`no shutdown` 때 `%LINK-5-CHANGED`·`%LINEPROTO-5-UPDOWN` 메시지가 없다(run_lab 기준). 재현: nb-02b R1 `interface serial 0/1/0` → `shutdown`(C2-41).
4. (시놉시스 열린 문제 재확인) `show ip rip database` 없음, `debug ip rip` 문구만, 갱신의 시간 진행·시뮬레이션 모드 기록 없음, `maximum-paths` 미적용.

2026-12-07: 1·2·3은 엔진에서 고쳤다(engine-defects.md D-21·D-22·D-23). 원고 C2-28 출력에 `Routing Information Sources`의 `10.255.0.9` 줄을 넣고 설명을 더했다. 2.8의 LINK 메시지 항목을 지웠다. run_lab 출력에 콘솔 로그가 섞이지 않는 것은 도구 항목(NA B-24). `tracert`가 홉마다 세 번 보내게 되어(D-19) C2-38·C2-42의 ARP 대기 칸이 `*`가 되었고 설명을 고쳤다. 4는 보류(B-27·B-28).

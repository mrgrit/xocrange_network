# 5장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C5-06-BORDER.txt` | nb-05a BORDER 콘솔, 특권 EXEC | 5.2~5.5 실습 5-1(C5-06·C5-09·C5-10·C5-16·C5-17) |
| `C5-22-HQ-R1.txt` | nb-05b HQ-R1 콘솔, 특권 EXEC | 5.6~5.7 실습 5-2(C5-22·C5-23·C5-33·C5-38)의 끝 상태 |

각 파일은 그 장비의 실습 끝 상태 설정이다. 본문의 중간 단계(실습 5-2의 `ip nat inside source list 1 pool HQ-POOL` 규칙과 그 규칙을 지우는 `no` 줄, `clear ip nat translation *`)는 들어 있지 않다. 풀 정의 `ip nat pool HQ-POOL …`은 실습 끝 상태에 남아 있으므로 파일에도 넣었다(쓰는 규칙이 없어 동작에는 영향이 없다). 실습을 다시 할 때 시작 상태의 랩에 붙여 넣으면 끝 상태가 된다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

시작 상태에 파일을 붙여 넣은 뒤 「채점」을 누르면 nb-05a 11항목 18/18, nb-05b 14항목 22/22가 나온다. 채점기가 PC ping을 직접 보내므로 PAT 항목 검사도 맞는다.

5.1의 nb-05b 직접 확인과 시뮬레이션 모드의 재생·이벤트 선택은 화면 조작이거나 설정을 바꾸지 않으므로 파일을 두지 않았다.

## 저자용 실측 스크립트

| 스크립트 | 랩 ID | 원고 |
|---|---|---|
| `verify-nb-05b-private.txt` | `nb-05b-pat-portforward` | 5.1(C5-01~C5-04) |
| `verify-nb-05a.txt` | `nb-05a-nat` | 실습 5-1(C5-05~C5-20) |
| `verify-nb-05b.txt` | `nb-05b-pat-portforward` | 실습 5-2(C5-21~C5-41) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C5-NN` 주석이 원고의 명령 ID와 대응한다. `@DEV`는 콘솔 전환, `@sim on|off|list|show N`은 시뮬레이션 모드 켜기·끄기·이벤트 목록·이벤트 상세, `@grade`는 채점이다. 두 실습 스크립트는 끝의 `# C5-99` `@grade`가 채점 결과를 찍는다(nb-05a 11항목 18/18, nb-05b 14항목 22/22).

5.1과 실습 5-2는 같은 랩이지만 원고에서 랩을 다시 불러오므로 스크립트를 나눴다. ICMP 식별자와 PAT 번호, TCP 출발지 포트(C5-40의 1059)는 랩을 불러온 뒤 보낸 패킷 수로 정해지므로 원고 순서를 바꾸면 값이 달라진다. 브라우저에서 랩을 다시 불러와도 페이지를 새로 고치지 않으면 번호가 이어지므로 독자 화면의 번호는 원고와 다를 수 있다(본문에 적음).

```
node content-pack/tools/run_lab.mjs nb-05a-nat content-pack/nb-routing/examples/ch05/verify-nb-05a.txt
```

원고 출력과의 대조는 `content-pack/`에서 스크립트마다 따로 한다.

```
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 05 --script examples/ch05/verify-nb-05b-private.txt
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 05 --events --script examples/ch05/verify-nb-05a.txt
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 05 --script examples/ch05/verify-nb-05b.txt
```

`--events`는 명령 블록에 딸리지 않은 출력 블록(본문에 실은 이벤트 상세)도 스크립트 전체 출력과 대조한다. 본문의 이벤트 상세 블록 두 개(5.2의 이벤트 9·14)는 모두 nb-05a의 것이므로 `--events`는 `verify-nb-05a.txt`에만 붙인다. 5.1과 5.7의 이벤트 목록은 표 5-1·표 5-4·표 5-6으로 실었고, 표는 이 도구가 대조하지 않으므로 스크립트의 `@sim list`·`@sim show` 출력과 손으로 대조했다.

2026-12-07(xoc-netsim bff949b) 기준 결과는 세 스크립트 모두 `불일치 0`(nb-05a는 `--events` 포함)이다.

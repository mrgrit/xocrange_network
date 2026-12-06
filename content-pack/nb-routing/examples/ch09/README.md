# 9장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C9-06-SW1.txt` | nb-09a SW1 콘솔, 특권 EXEC | 9.3 실습 9-1(C9-06·C9-08·C9-13) |
| `C9-15-CME.txt` | nb-09a CME 콘솔, 특권 EXEC | 9.4~9.5 실습 9-1(C9-15·C9-23·C9-25) |
| `C9-39-SW1.txt` | nb-09b SW1 콘솔, 특권 EXEC | 9.7 실습 9-2(C9-39·C9-43) |
| `C9-46-CME.txt` | nb-09b CME 콘솔, 특권 EXEC | 9.7 실습 9-2(C9-46) |

각 파일은 그 장비의 실습 끝 상태 설정이다. 본문의 중간 시험(C9-19의 Fa0/3 `no cdp enable`과 C9-22의 되돌림)은 들어 있지 않다. 실습을 다시 할 때 시작 상태의 랩에서 `enable` 뒤 장비별로 붙여 넣으면 끝 상태가 된다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

`C9-15-CME.txt`는 풀마다 `default-router`·`option 150` 줄을 `network` 줄보다 먼저 넣는다(NB 4.3, PC가 게이트웨이 없는 임대를 먼저 받는 것을 막음). `telephony-service`의 `ip source-address`와 `create cnf-files`는 `ephone-dn`을 만든 뒤 맨 끝에 넣는다(9.5). nb-09a는 SW1 파일을 먼저, CME 파일을 나중에 넣는다.

nb-09b는 SW1, CME 순서로 넣는다. 이 순서에서는 세 전화기가 C9-46에서 함께 등록해 Phone1~3이 1001~1003을 받는다. CME 파일을 먼저 넣으면 Phone3만 먼저 등록해 1001을 받는다. 채점은 1001~1003 가운데 하나면 맞으므로 점수는 같다.

랩별로 파일을 모두 붙여 넣은 뒤 「채점」을 누르면 nb-09a 18항목 26/26, nb-09b 18항목 26/26(각 100%)이 나온다. 시작 상태는 nb-09a 0/26, nb-09b 8/26이다. 2026-12-07에 `run_lab.mjs`로 각 랩의 시작 상태에 파일 내용만 넣고 `@grade`로 확인했다.

## 저자용 실측 스크립트

| 스크립트 | 랩 ID | 원고 |
|---|---|---|
| `verify-nb-09a.txt` | `nb-09a-voip-cucme` | 9.1~9.6 직접 확인과 실습 9-1(C9-01~C9-34) |
| `verify-nb-09b.txt` | `nb-09b-phone-registration-ts` | 9.7 실습 9-2(C9-35~C9-48) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C9-NN` 주석이 원고의 명령 ID와 대응한다. `@DEV`는 콘솔 전환, `@grade`는 채점, `@sim`은 시뮬레이션 모드 조작이다. 9장에서 쓰는 전화기 지시어는 다음과 같다.

- `@phone 장비`: 전화기 창의 상태 칸(상태, 내선 번호, IP 주소, TFTP 서버, CUCME, 음성 VLAN, 전원)을 찍는다. 원고는 이 값을 표와 목록으로 옮겼다.
- `@call 장비 번호`: 전화기 창에서 번호를 넣고 「통화」를 누른 것과 같다. 결과 줄(`연결됨 · 1002 (Phone2)`, `통화 중 — Phone2 통화 중` 등)을 찍는다.
- `@hangup 장비`: 「끊기」.

두 스크립트 모두 끝의 `@grade`가 채점 결과를 찍는다(26/26, 26/26).

```
node content-pack/tools/run_lab.mjs nb-09a-voip-cucme content-pack/nb-routing/examples/ch09/verify-nb-09a.txt
```

원고 출력과의 대조는 xoc-netsim 루트에서 스크립트마다 따로 한다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 09 --script examples/ch09/verify-nb-09a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 09 --script examples/ch09/verify-nb-09b.txt
```

2026-12-07(xoc-netsim f54eb5b. 엔진 src·web·labs는 be1550c와 같음) 기준 두 스크립트 모두 `불일치 0`이다. 원고의 명령 ID 48개가 모두 스크립트에 있고, 출력 블록이 없는 ID는 설정만 넣는 C9-06·C9-08·C9-13·C9-15·C9-19·C9-23이다. `check_outputs.py`는 16진 12자리 이상이 든 줄(CDP의 `SEP…` 이름, `%IPPHONE` 로그, DHCP 바인딩의 MAC)을 건너뛰므로, 이 줄들은 저장한 실행 출력과 따로 문자열 대조해 모두 일치함을 확인했다. 시뮬레이션 이벤트 목록과 상세(C9-34)는 본문에 표 9-8과 화면 9-9·9-10으로만 실었으므로 `--events`는 쓰지 않는다. 표 9-8의 줄은 `verify-nb-09a.txt` 실행 출력의 `@sim list`와 같다.

확인 문제 4번의 답(`max-ephones 2`)은 다음 순서로 따로 실측했다. nb-09a 시작 상태에 `C9-06-SW1.txt`를 넣고, `C9-15-CME.txt`의 `max-ephones 3`을 `2`로 바꿔 넣은 뒤 `show ephone summary`와 `@phone Phone3`. 결과는 `Max 2, Registered 2, Unregistered 0, Deceased 0`, Phone3 「등록 안 됨 (ephone 수 초과 (max-ephones))」이다. 같은 상태에서 `ephone-dn 4`는 `% ephone-dn 4 exceeds max-dn (3) configured under telephony-service`로 거절된다(표 9-5).

# 6장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C6-18-R1.txt` | nb-06a R1 콘솔, 특권 EXEC | 6.4 실습 6-1(C6-18·C6-19·C6-23) |
| `C6-34-SRVGW.txt` | nb-06b SRVGW 콘솔, 특권 EXEC | 6.5 실습 6-2(C6-34) |
| `C6-37-CORE.txt` | nb-06b CORE 콘솔, 특권 EXEC | 6.5~6.6 실습 6-2(C6-37·C6-44·C6-46) |
| `C6-52-HQ-D1.txt` | nb-06c HQ-D1 콘솔, 특권 EXEC | 6.7 실습 6-3(C6-52·C6-60) |
| `C6-58-HQ-D2.txt` | nb-06c HQ-D2 콘솔, 특권 EXEC | 6.7 실습 6-3(C6-58·C6-60) |
| `C6-59-HQ-R1.txt` | nb-06c HQ-R1 콘솔, 특권 EXEC | 6.7 실습 6-3(C6-59) |

각 파일은 그 장비의 실습 끝 상태 설정이다. 본문의 중간 단계(시험용 목록 TEST, CORE Gi0/1 in에 잘못 건 ACL 15, 저장 후 다시 시작)는 들어 있지 않다. 실습을 다시 할 때 시작 상태의 랩에서 `enable` 뒤 장비별로 붙여 넣으면 끝 상태가 된다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

`C6-18-R1.txt`는 시작 상태의 SRV-IN(10~40번)을 전제로 `5`번을 끼워 넣고 `no 40`으로 지운다. SRV-IN을 이미 고친 R1에 다시 넣으면 결과가 달라지므로 랩을 다시 불러온 뒤 넣는다. `C6-37-CORE.txt`의 VTY 암호 `Nuri!vty`는 랩 과제 창의 시험용 값이다.

랩별로 파일을 모두 붙여 넣은 뒤 「채점」을 누르면 nb-06a 13항목 19/19, nb-06b 14항목 20/20, nb-06c 18항목 28/28(각 100%)이 나온다. 2026-12-07에 `run_lab.mjs`로 각 랩의 시작 상태에 파일 내용만 넣고 `@grade`로 확인했다.

## 저자용 실측 스크립트

| 스크립트 | 랩 ID | 원고 |
|---|---|---|
| `verify-nb-06b-first-match.txt` | `nb-06b-acl` | 6.1 직접 확인(C6-01~C6-11) |
| `verify-nb-06a.txt` | `nb-06a-acl-wildcard-seq` | 실습 6-1(C6-12~C6-29) |
| `verify-nb-06b.txt` | `nb-06b-acl` | 실습 6-2(C6-30~C6-50) |
| `verify-nb-06c.txt` | `nb-06c-guest-acl` | 실습 6-3(C6-51~C6-64) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C6-NN` 주석이 원고의 명령 ID와 대응한다. `@DEV`는 콘솔 전환, `@grade`는 채점, `@sim`은 시뮬레이션 모드 조작이다. 세 실습 스크립트는 끝의 `@grade`가 채점 결과를 찍는다(nb-06a 19/19, nb-06b 20/20, nb-06c 28/28). nb-06a 스크립트는 C6-29에서 R1을 다시 시작한 뒤 채점한다.

```
node content-pack/tools/run_lab.mjs nb-06a-acl-wildcard-seq content-pack/nb-routing/examples/ch06/verify-nb-06a.txt
```

원고 출력과의 대조는 xoc-netsim 루트에서 스크립트마다 따로 한다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 06 --script examples/ch06/verify-nb-06b-first-match.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 06 --script examples/ch06/verify-nb-06a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 06 --script examples/ch06/verify-nb-06b.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 06 --script examples/ch06/verify-nb-06c.txt
```

2026-12-07(xoc-netsim bff949b에서 실측, 마감 때 3bd3aba에서 다시 실행. 엔진 src·web·labs는 c0c57d5와 같음) 기준 네 스크립트 모두 `불일치 0`이다. 원고의 명령 ID 64개가 모두 스크립트에 있고, 출력 블록이 없는 ID는 설정만 넣는 C6-02·C6-44·C6-60이다. 시뮬레이션 이벤트 상세는 화면(6-2, 6-5, 6-10)으로만 실었으므로 `--events`는 쓰지 않는다.

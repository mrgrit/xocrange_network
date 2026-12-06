# 1장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C01-06-R1-basic.txt` | na-01a Router 콘솔, 특권 EXEC | 실습 1-3(C1-06·C1-07·C1-09) |
| `C01-11-SW1-mgmt.txt` | na-01a Switch 콘솔, 특권 EXEC | 실습 1-4(C1-11·C1-12) |
| `C01-15-HQ-A1-basic.txt` | na-01b HQ-A1 콘솔, 특권 EXEC | 실습 1-5(C1-15·C1-17) |
| `C01-22-R1-ssh.txt` | na-01a R1 콘솔, 특권 EXEC | 실습 1-6(C1-22·C1-23) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

ADMIN PC의 주소(표 1-5)와 SW1의 SSH·배너는 예제에 없다. 데스크톱 탭과 과제 창을 보고 넣는다.

## 저자용 실측 스크립트

`verify-na-01a.txt`, `verify-na-01b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C1-NN` 주석이 원고의 명령 ID와 대응한다.

```
python content-pack/tools/check_outputs.py na-switching 01 --script examples/ch01/verify-na-01a.txt --script examples/ch01/verify-na-01b.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-06 기준 남는 두 줄(C1-24 `R1>`, C1-16 `Switch>`)은 마지막 입력 뒤의 프롬프트라 run_lab이 찍지 않는 것으로, 원고 쪽 문제가 아니다.

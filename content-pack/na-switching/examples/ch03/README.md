# 3장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C03-02-R1-addr.txt` | na-03a R1 콘솔, 특권 EXEC | 실습 3-1(C3-02·C3-03) |
| `C03-14-R-MAIN.txt` | na-03b R-MAIN 콘솔, 특권 EXEC | 실습 3-4(C3-14·C3-15·C3-20) |
| `C03-16-R-EAST.txt` | na-03b R-EAST 콘솔, 특권 EXEC | 실습 3-4(C3-16·C3-21) |
| `C03-18-R-WEST.txt` | na-03b R-WEST 콘솔, 특권 EXEC | 실습 3-4(C3-18·C3-21) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. 각 파일은 원고의 설계 예(na-03a는 표 3-3, na-03b는 표 3-5)를 쓴다. 다른 배치로 설계했으면 주소와 마스크를 자기 주소표 값으로 바꿔 넣는다.

PC 주소(표 3-3, 표 3-5의 PC 주소 칸)는 예제에 없다. 각 PC의 데스크톱 탭에서 넣는다.

## 저자용 실측 스크립트

`verify-na-03a.txt`, `verify-na-03b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C3-NN` 주석이 원고의 명령 ID와 대응한다. PC 데스크톱 탭의 입력은 `@host` 줄로 대신한다. 두 스크립트 모두 중간에 `@grade`로 채점한다(na-03a 17/17, 마스크 오류 뒤 원복 17/17, na-03b 31/31).

```
python content-pack/tools/check_outputs.py na-switching 03 --script examples/ch03/verify-na-03a.txt --script examples/ch03/verify-na-03b.txt
```

2026-12-06 기준 불일치 0줄이다. C3-10에서 PC-IN2의 마스크를 바꾸는 단계(데스크톱 탭)는 스크립트에서 `@host PC-IN2 10.20.200.11/24 10.20.200.1` 줄이 대신한다. C3-21은 R-EAST와 R-WEST를 한 구간에 넣었다.

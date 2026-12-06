# 7장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C07-03-HUB-channel.txt` | na-07a HUB 콘솔, 특권 EXEC | 실습 7-1(C7-03·C7-07·C7-10) |
| `C07-05-LIB-SW-channel.txt` | na-07a LIB-SW 콘솔, 특권 EXEC | 실습 7-1(C7-05·C7-12) |
| `C07-08-GYM-SW-channel.txt` | na-07a GYM-SW 콘솔, 특권 EXEC | 실습 7-1(C7-08·C7-13) |
| `C07-22-HQ-D1-fix.txt` | na-07b HQ-D1 콘솔, 특권 EXEC | 실습 7-2(C7-22)·실습 7-3(C7-30) |
| `C07-29-HQ-D2-cost.txt` | na-07b HQ-D2 콘솔, 특권 EXEC | 실습 7-3(C7-29) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. 붙여 넣는 순서는 결과에 영향이 없다.

파일을 붙여 넣으면 두 랩 모두 채점 100%가 되는 것을 2026-12-06에 확인했다(na-07a 22/22, na-07b 18/18). PC 쪽 확인(ping), 멤버를 내렸다 올리는 확인(C7-36~C7-39), 시뮬레이션 모드 관찰(C7-40)은 파일에 없다.

## 저자용 실측 스크립트

`verify-na-07a.txt`, `verify-na-07b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C7-NN` 주석이 원고의 명령 ID와 대응한다. 마지막의 `@grade`가 채점 결과를 찍는다. `verify-na-07b.txt`의 C7-40 구간은 `@sim on`으로 시뮬레이션 모드를 켜고 4번·6번 이벤트의 상세(`HQ-D1 Fa0/23 → HQ-D2 Po1`, `HQ-D2 Fa0/23 → HQ-D1 Po1`)를 찍는다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 07 --script examples/ch07/verify-na-07a.txt --script examples/ch07/verify-na-07b.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-06 기준 40개 구간 197줄, 불일치 0줄이다.

화면 7-8(시뮬레이션 이벤트 상세)은 웹 화면에서 받은 쪽을 `Port-channel1`로, run_lab은 `Po1`로 적는다. 원고 본문은 화면의 표기를 따랐고 이 줄은 출력 블록으로 싣지 않았다.

# 2장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C02-19-HQ-A1-gi02-open.txt` | na-02b HQ-A1 콘솔, 특권 EXEC | 2.4 실습 2-5(C2-19) |
| `C02-22-HQ-A1-gi02-close.txt` | na-02b HQ-A1 콘솔, 특권 EXEC | 2.4 실습 2-5(C2-22) |
| `C02-24-R1-interfaces.txt` | na-02b R1 콘솔, 특권 EXEC(먼저 `enable`) | 2.5 실습 2-6(C2-24·C2-25) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

PC의 주소(PC3·PC4 마스크와 주소, PC1·PC2·PC5·PC6의 기본 게이트웨이)는 데스크톱 탭에서 넣으므로 예제에 없다. 표 2-6과 표 2-9를 보고 넣는다. 시뮬레이션 모드의 재생·필터·이벤트 선택도 화면 조작이라 예제에 없다.

## 저자용 실측 스크립트

`verify-na-02a.txt`(실습 2-1~2-4), `verify-na-02b.txt`(실습 2-5·2-6)는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C2-NN` 주석이 원고의 명령 ID와 대응한다. `@host`는 데스크톱 탭의 고정 주소 입력, `@sim on|clear|list|show N`은 시뮬레이션 모드 켜기·기록 지우기·이벤트 목록·이벤트 상세이다. 마지막 `# C2-99`의 `@grade`가 채점 결과를 찍는다(na-02a 14/14, na-02b 15/15).

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 02 --events --script examples/ch02/verify-na-02a.txt --script examples/ch02/verify-na-02b.txt
```

`--events`는 명령 블록에 딸리지 않은 출력 블록(본문에 실은 이벤트 상세)도 스크립트 전체 출력과 대조한다. 2026-12-06(xoc-netsim 4994fae) 기준 결과는 `불일치 0`이다.

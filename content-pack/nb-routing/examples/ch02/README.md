# 2장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C02-03-R-A-rip.txt` | nb-02a R-A 콘솔, 특권 EXEC | 실습 2-1(C2-03)·실습 2-2(C2-16)·실습 2-3(C2-25) |
| `C02-05-R-CORE-rip.txt` | nb-02a R-CORE 콘솔, 특권 EXEC | 실습 2-1(C2-05)·실습 2-2(C2-21)·실습 2-3(C2-27) |
| `C02-06-R-B-rip.txt` | nb-02a R-B 콘솔, 특권 EXEC | 실습 2-1(C2-06)·실습 2-2(C2-18)·실습 2-3(C2-28·C2-30) |
| `C02-07-R-EDGE-rip.txt` | nb-02a R-EDGE 콘솔, 특권 EXEC | 실습 2-1(C2-07)·실습 2-2(C2-22)·실습 2-3(C2-33) |
| `C02-44-R1-static.txt` | nb-02b R1 콘솔, 특권 EXEC | 실습 2-4(C2-44) |
| `C02-47-R3-static.txt` | nb-02b R3 콘솔, 특권 EXEC | 실습 2-4(C2-47) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. 붙여 넣는 순서는 결과에 영향이 없다. nb-02a의 네 파일은 실습 2-1~2-3의 끝 상태(자동 요약 꺼짐, passive, 기본 경로 전파)를 한 번에 만든다. 실습 2-1만 다시 할 때는 `network` 줄까지만 붙여 넣는다.

파일을 붙여 넣으면 두 랩 모두 채점 100%가 되는 것을 2026-12-07에 확인했다(nb-02a 17항목 22/22, nb-02b 8항목 15/15). 버전 불일치 실험(C2-10~C2-12), passive-interface default 실험(C2-28~C2-29), 직렬 회선을 내렸다 올리는 확인(C2-41~C2-43), PC 쪽 확인(ping, tracert)은 파일에 없다.

## 저자용 실측 스크립트

`verify-nb-02a.txt`, `verify-nb-02b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C2-NN` 주석이 원고의 명령 ID와 대응한다. 실습 2-3과 2-4의 끝에 `@grade`가 채점 결과를 찍는다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 02 --script examples/ch02/verify-nb-02a.txt --script examples/ch02/verify-nb-02b.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-07 기준 49개 구간 227줄, 불일치 0줄이다. `show ip protocols`의 `Routing for Networks`·`Passive Interface(s)`·`Routing Information Sources` 아래 줄은 시뮬레이터가 탭 문자로 들여 쓰므로 원고 출력 블록에도 탭으로 적었다.

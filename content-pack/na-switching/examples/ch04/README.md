# 4장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C04-03-vlans.txt` | na-04a AS1·AS2·DS1 콘솔, 특권 EXEC | 실습 4-1(C4-03, 7단계) |
| `C04-04-AS1-ports.txt` | na-04a AS1 콘솔, 특권 EXEC | 실습 4-1(C4-04·C4-05) |
| `C04-09-AS2-ports.txt` | na-04a AS2 콘솔, 특권 EXEC | 실습 4-1(C4-09) |
| `C04-12-AS1-trunk.txt` | na-04a AS1 콘솔, 특권 EXEC | 실습 4-2(C4-12·C4-17·C4-21) |
| `C04-13-DS1-trunk.txt` | na-04a DS1 콘솔, 특권 EXEC | 실습 4-2(C4-13·C4-18·C4-21) |
| `C04-14-AS2-trunk.txt` | na-04a AS2 콘솔, 특권 EXEC | 실습 4-2(C4-14·C4-19·C4-21) |
| `C04-33-HQ-A1-trunk.txt` | na-04b HQ-A1 콘솔, 특권 EXEC | 실습 4-3·4-4(C4-27·C4-30·C4-33·C4-37의 끝 상태) |
| `C04-34-HQ-A2-trunk.txt` | na-04b HQ-A2 콘솔, 특권 EXEC | 실습 4-4(C4-34·C4-35·C4-37의 끝 상태) |
| `C04-43-SW-CORE-vtp.txt` | na-04c SW-CORE 콘솔, 특권 EXEC | 실습 4-5(C4-43) |
| `C04-45-SW-ACC1-vtp.txt` | na-04c SW-ACC1 콘솔, 특권 EXEC | 실습 4-5(C4-45) |
| `C04-46-SW-TEST-vtp.txt` | na-04c SW-TEST 콘솔, 특권 EXEC | 실습 4-5(C4-46·C4-47) |
| `C04-48-SW-ACC2-vtp.txt` | na-04c SW-ACC2 콘솔, 특권 EXEC | 실습 4-5(C4-48) |
| `C04-51-SW-NEW-reset.txt` | na-04c SW-NEW 콘솔, 특권 EXEC | 실습 4-5(C4-51·C4-52) |
| `C04-53-SW-ACC2-open.txt` | na-04c SW-ACC2 콘솔, 특권 EXEC | 실습 4-5(C4-53) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

붙여 넣는 순서가 결과를 바꾸는 곳이 두 군데 있다.

- na-04b: `C04-33`(HQ-A1)을 `C04-34`(HQ-A2)보다 먼저 넣는다. 거꾸로 넣으면 HQ-A2가 트렁크가 되는 순간 native 불일치 로그가 하나 더 남는다(채점에는 영향 없음).
- na-04c: `C04-43` → `C04-45` → `C04-46` → `C04-48` → `C04-51` → `C04-53` 순서로 넣는다. `C04-53`(SW-ACC2 Gi0/2 열기)을 `C04-51`보다 먼저 넣으면 C4-50의 사고가 난다.

파일을 원고 순서대로 붙여 넣으면 세 랩 모두 채점 100%가 되는 것을 2026-12-06에 확인했다(na-04a 25/25, na-04b 18/18, na-04c 26/26). PC 쪽 확인(ping)과 시뮬레이션 모드 관찰은 파일에 없다.

## 저자용 실측 스크립트

`verify-na-04a.txt`, `verify-na-04b.txt`, `verify-na-04c.txt`, `verify-na-04c-accident.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C4-NN` 주석이 원고의 명령 ID와 대응한다. `verify-na-04c-accident.txt`는 C4-50(준비 없이 SW-NEW를 연결한 사고)만 따로 재현한다. 첫 `# C4-50` 주석 앞의 줄은 C4-43~C4-48과 같은 상태를 만드는 준비이다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 04 --script examples/ch04/verify-na-04a.txt --script examples/ch04/verify-na-04b.txt --script examples/ch04/verify-na-04c.txt --script examples/ch04/verify-na-04c-accident.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-06 기준 불일치 0줄이다.

시뮬레이션 모드 화면(화면 4-1, 4-3)의 내용은 run_lab이 찍지 않는다. 이 두 화면은 `tools/shoot.py`의 `sim`·`simSelect` 지시로 찍었고, 같은 이벤트를 `src/sim.js`의 `startSim`으로 뽑아 대조했다.

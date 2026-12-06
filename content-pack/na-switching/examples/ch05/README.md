# 5장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C05-04-SW-A.txt` | na-05a SW-A 콘솔, 특권 EXEC | 실습 5-2(C5-04~C5-06, C5-17) |
| `C05-07-SW-B.txt` | na-05a SW-B 콘솔, 특권 EXEC | 실습 5-2(C5-07, C5-18) |
| `C05-09-GW1.txt` | na-05a GW1 콘솔, 특권 EXEC | 실습 5-2(C5-09~C5-12) |
| `C05-22-CORE1.txt` | na-05b CORE1 콘솔, 특권 EXEC | 실습 5-3·5-4(C5-22, C5-24, C5-26, C5-29, C5-32, C5-36) |
| `C05-25-FLOOR1.txt` | na-05b FLOOR1 콘솔, 특권 EXEC | 실습 5-3(C5-25) |
| `C05-42-HQ-D1.txt` | na-05c HQ-D1 콘솔, 특권 EXEC | 실습 5-6(C5-42~C5-44) |
| `C05-46-HQ-A1.txt` | na-05c HQ-A1 콘솔, 특권 EXEC | 실습 5-6(C5-46) |
| `C05-47-HQ-A2.txt` | na-05c HQ-A2 콘솔, 특권 EXEC | 실습 5-6(C5-47, C5-56) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 랩을 다시 불러온 뒤 끝 상태가 필요할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

- 본문에서 일부러 실패를 보이는 명령은 빠져 있다. 하위 인터페이스에 캡슐화보다 주소를 먼저 넣는 C5-09의 첫 시도, CORE1의 캡슐화 없는 `switchport mode trunk`(C5-23), FLOOR1(L2 스위치)의 `switchport trunk encapsulation dot1q`(C5-25), `no switchport` 전에 넣는 C5-32의 첫 `ip address`가 그렇다. 예제는 성공하는 명령만 담았다.
- `C05-47-HQ-A2.txt`에는 실습 5-6에서 일부러 뺐던 `ip default-gateway 10.20.99.1`(C5-56)이 들어 있다.
- na-05c의 PC 기본 게이트웨이(표 5-7)는 예제에 없다. 각 PC의 데스크톱 탭에서 넣는다.

붙여 넣는 순서로 run_lab에 넣어 채점한 결과(2026-12-06): na-05a 24/24, na-05b 22/22, na-05c 24/24(PC 게이트웨이를 더한 뒤).

## 저자용 실측 스크립트

| 스크립트 | 랩 | 원고 명령 ID |
|---|---|---|
| `verify-na-05c-gw.txt` | na-05c-hq-svi(시작 상태) | 실습 5-1(C5-01~C5-03) |
| `verify-na-05a.txt` | na-05a-router-on-a-stick | 실습 5-2(C5-04~C5-21), 실습 5-5 앞부분(C5-38·C5-39) |
| `verify-na-05b.txt` | na-05b-l3-switch-intervlan | 실습 5-3·5-4(C5-22~C5-37), 실습 5-5 뒷부분(C5-40·C5-41) |
| `verify-na-05c.txt` | na-05c-hq-svi | 실습 5-6(C5-42~C5-58) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C5-NN` 주석이 원고의 명령 ID와 대응한다. PC 데스크톱 탭의 입력은 `@host` 줄로, 시뮬레이션 패널은 `@sim` 줄로 대신한다. 세 랩 스크립트는 중간에 `@grade`로 채점한다(na-05a 24/24, na-05b 22/22, na-05c 24/24).

```
python content-pack/tools/check_outputs.py na-switching 05 --events --script examples/ch05/verify-na-05c-gw.txt --script examples/ch05/verify-na-05a.txt --script examples/ch05/verify-na-05b.txt --script examples/ch05/verify-na-05c.txt
```

2026-12-06 기준 불일치 0줄이다. `--events`는 시뮬레이션 이벤트 목록과 자세히 보기처럼 명령 블록 바로 뒤에 있지 않은 출력 블록도 전체 출력과 대조한다.

# 6장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C06-11-DIST-N-rpvst.txt` | na-06a DIST-N 콘솔, 특권 EXEC | 6.2~6.4 실습 6-1·6-3(C6-06·C6-11) |
| `C06-12-DIST-S-rpvst.txt` | na-06a DIST-S 콘솔, 특권 EXEC | 6.3~6.4 실습 6-2·6-3(C6-09·C6-12) |
| `C06-16-LINE-1-edge.txt` | na-06a LINE-1 콘솔, 특권 EXEC | 6.4~6.5 실습 6-3·6-4(C6-13·C6-16) |
| `C06-22-HQ-D1.txt` | na-06b HQ-D1 콘솔, 특권 EXEC | 6.6 실습 6-5(C6-22·C6-29) |
| `C06-23-HQ-D2.txt` | na-06b HQ-D2 콘솔, 특권 EXEC | 6.6 실습 6-5(C6-23·C6-27) |
| `C06-31-HQ-A1.txt` | na-06b HQ-A1 콘솔, 특권 EXEC | 6.6 실습 6-5(C6-24·C6-31) |
| `C06-35-HQ-A2.txt` | na-06b HQ-A2 콘솔, 특권 EXEC | 6.6 실습 6-5(C6-25·C6-35) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. 장비마다 그 장비의 끝 상태 설정을 한 파일에 모았다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. na-06a의 세 파일, na-06b의 네 파일을 각각 붙여 넣고 PC에서 ping을 한 번씩 보내면 채점이 19/19, 23/23(100%)이 된다(2026-12-06 run_lab으로 확인).

실습 6-1·6-2의 중간 단계(`priority 1000` 거부, `priority 24576`과 `root primary` 비교, 백업 루트를 넣기 전의 포트 역할)와 실습 6-5의 비교 단계(비용을 바꾸기 전 출력, err-disabled 포트 되살리기)는 예제 파일에 없다. 원고를 따라 한 줄씩 친다. MEET-SW 케이블의 「연결 해제」는 캔버스 조작이라 예제에 없다.

## 저자용 실측 스크립트

`verify-na-06a.txt`(실습 6-1~6-4), `verify-na-06b.txt`(실습 6-5)는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C6-NN` 주석이 원고의 명령 ID와 대응한다. `@grade`가 채점 결과를 찍는다(na-06a는 `# C6-99`에서 19/19, na-06b는 `# C6-98`에서 23/23). na-06b는 채점 뒤에 C6-40·C6-41(포트 되살리기)을 이어서 실행하고, C6-41 앞의 `@unlink HQ-A1 Fa0/6`이 캔버스의 「연결 해제」와 같다. 마지막 `# C6-90` 구간은 원고 표 6-9(Fa0/23 비용 6·8·9·19일 때의 포트 역할)의 근거이고 원고 명령 블록과 대응하지 않는다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 06 --script examples/ch06/verify-na-06a.txt --script examples/ch06/verify-na-06b.txt
```

2026-12-06(xoc-netsim 3d22508) 기준 결과는 `불일치 0`이다.

run_lab은 장비 로그를 콘솔 출력에 섞지 않는다. 브라우저의 콘솔 창에는 C6-31의 `spanning-tree bpduguard enable` 줄 뒤에 BPDU Guard 로그 네 줄이 찍힌다(C6-33의 `show logging`과 같은 내용).

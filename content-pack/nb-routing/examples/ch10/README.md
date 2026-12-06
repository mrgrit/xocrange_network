# 10장 예제

원고: `manuscript/ch10-routing-review.md`. 실측: xoc-netsim `ea4be68`, 2026-12-07.

## 장비별 설정 묶음(다시 할 때 붙여 넣는 용도)

파일 첫 줄의 `!` 주석에 실행 위치와 원고 위치가 있다. 모두 특권 EXEC 모드(`장비#`)에서 붙여 넣는다. 첫 줄이 `configure terminal`이고 마지막 줄이 `end`이다.

| 파일 | 랩 | 장비 | 원고 |
|---|---|---|---|
| `C10-07-SW1.txt` | nb-10a-skills-assessment | SW1 | 10.4 실습 10-1 단계 1(C10-07·C10-08) |
| `C10-07-SW2.txt` | nb-10a-skills-assessment | SW2 | 10.4 실습 10-1 단계 1(C10-07) |
| `C10-07-DIST.txt` | nb-10a-skills-assessment | DIST | 10.4 실습 10-1 단계 2·5·6·8·9 |
| `C10-07-EDGE.txt` | nb-10a-skills-assessment | EDGE | 10.4 실습 10-1 단계 4·5·7 |
| `C10-24-R1.txt` | nb-10b-routing-security-assessment | R1 | 10.5 실습 10-2 단계 1~3 |
| `C10-24-R2.txt` | nb-10b-routing-security-assessment | R2 | 10.5 실습 10-2 단계 1~6 |
| `C10-24-R3.txt` | nb-10b-routing-security-assessment | R3 | 10.5 실습 10-2 단계 1~3·6 |
| `C10-46-HQ-R1.txt` | nb-10c-n2-assessment | HQ-R1 | 10.6 실습 10-3 단계 2·4~7·9 |
| `C10-47-HQ-D1.txt` | nb-10c-n2-assessment | HQ-D1 | 10.6 실습 10-3 단계 3~5·8·9 |
| `C10-47-HQ-D2.txt` | nb-10c-n2-assessment | HQ-D2 | 10.6 실습 10-3 단계 3~5·8·9 |
| `C10-58-BS-R1.txt` | nb-10c-n2-assessment | BS-R1 | 10.6 실습 10-3 단계 7 |

- nb-10a: 네 파일을 넣은 뒤 PC-S1·PC-S2·PC-L1·PC-L2 창의 「데스크톱」 탭 「IP 구성」에서 DHCP를 고른다(과제 10). 채점 22항목 37/37.
- nb-10b: 세 파일만으로 40항목 100/100.
- nb-10c: 네 파일을 넣고 부서 PC에서 `ipconfig /renew`를 친 뒤, 네 장비에서 `copy running-config startup-config`를 친다(C10-70). 파일에는 저장 명령이 없다. 저장 전 92/100, 저장 뒤 57항목 100/100.
- 파일과 원고 안의 암호(`Br4nch!`, `Ops2026`, `NuriOps2026`, CHAP `nuriBusan30`)는 각 랩 지문에 있는 시험용 값이다.

## 실측 대조 스크립트(run_lab.mjs 형식)

첫 줄이 랩 id, `# C10-NN` 주석이 원고 명령 블록의 구간이다.

| 파일 | 원고 | 대조 |
|---|---|---|
| `verify-nb-10c-order.txt` | 10.2 「시뮬레이터에서 직접 확인」 C10-01~C10-06 | 불일치 0 |
| `verify-nb-10a.txt` | 10.4 실습 10-1 C10-07~C10-23 | 불일치 0 |
| `verify-nb-10b.txt` | 10.5 실습 10-2 C10-24~C10-43 | 불일치 0 |
| `verify-nb-10b-nodefault.txt` | 10.5 화면 10-4·표 10-11(80/100) | 불일치 0 |
| `verify-nb-10c.txt` | 10.6 실습 10-3 C10-44~C10-70, 10.3 표 10-7 | 불일치 0 |

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 10 --script examples/ch10/verify-nb-10c-order.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 10 --script examples/ch10/verify-nb-10a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 10 --script examples/ch10/verify-nb-10b.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 10 --script examples/ch10/verify-nb-10b-nodefault.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 10 --script examples/ch10/verify-nb-10c.txt
```

원고에 명령 블록이 없는 구간 번호가 있다. check_outputs는 이 구간에서 대조할 줄이 없으므로 결과에 영향이 없다. 출력은 `--keep`으로 남겨 손으로 본다.

| 구간 | 스크립트 | 내용 |
|---|---|---|
| C10-91 | verify-nb-10b-nodefault | 정답에서 R2 `no default-information originate` 뒤 채점(80/100, 실패 6항목) |
| C10-93 | verify-nb-10a | 채점(37/37) |
| C10-96 | verify-nb-10c | 저장 전 채점(92/100) |
| C10-97 | verify-nb-10c | 네 장비 저장 뒤 채점(100/100) |
| C10-98 | verify-nb-10b | 채점(100/100) |
| C10-99 | verify-nb-10c | 표 10-7 ping 표의 원본(PC-10, PC-40, PC-99, PC-BS1, INET에서 ping·ssh) |

- `verify-nb-10a.txt`의 `@apply {"hosts":...}` 줄은 원고 단계 6의 GUI 조작(네 PC를 DHCP로)이다.
- `verify-nb-10c-order.txt`는 정답의 일부만 넣는 확인이다. 실습 10-3은 랩을 다시 불러온 뒤 한다.
- 정답에서 한 줄을 빼는 시험은 랩을 새로 불러온 상태에서 해야 한다. 같은 랩에서 정답으로 시험한 뒤 빼면 NAT 항목이 남아 83/100이 나온다(editorial/ch10-notes.md).

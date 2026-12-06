# 1장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C1-06-HQ-R1.txt` | nf-01a HQ-R1 콘솔, 특권 EXEC | 1.2 실습 1-1(C1-06) |
| `C1-07-HQ-D1.txt` | nf-01a HQ-D1 콘솔, 특권 EXEC | 1.2 실습 1-1(C1-07) |
| `C1-08-HQ-A1.txt` | nf-01a HQ-A1 콘솔, 특권 EXEC | 1.2 실습 1-1(C1-08) |
| `C1-10-BS-R1.txt` | nf-01a BS-R1 콘솔, 특권 EXEC | 1.3 실습 1-1(C1-10·C1-11) |
| `C1-13-HQ-A1.txt` | nf-01a HQ-A1 콘솔, 특권 EXEC | 1.4 실습 1-1(C1-13~C1-15) |
| `C1-26-BS-R1.txt` | nf-01b BS-R1 콘솔, 특권 EXEC | 1.5 실습 1-2(C1-26·C1-28·C1-32) |
| `C1-40-HQ.txt` | nf-02a HQ 콘솔, 특권 EXEC | 1.6 실습 1-3(C1-40) |
| `C1-41-BR1.txt` | nf-02a BR1 콘솔, 특권 EXEC | 1.6 실습 1-3(C1-41) |
| `C1-42-SW-BR.txt` | nf-02a SW-BR 콘솔, 특권 EXEC | 1.6 실습 1-3(C1-42) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. 빈 줄은 엔터이다. `copy`의 질문(서버 주소, 파일 이름)과 `write erase`·`reload`의 `[confirm]`에 답하는 줄이 들어 있으므로 줄을 빼지 않는다.

붙여 넣는 순서는 다음과 같다.

- nf-01a: `C1-06` → `C1-07` → `C1-08` → `C1-10` → `C1-13`. `C1-13-HQ-A1.txt`는 `HQ-A1-20261206-base.cfg`를 내려받으므로 `C1-08-HQ-A1.txt`로 그 파일을 먼저 올려야 한다. 이 파일은 마지막에 `reload`를 치고, 부팅 뒤 `Press RETURN to get started!`에 엔터를 친다. 1.4의 병합·교체 비교(C1-18~C1-21)는 채점과 관계없는 연습이라 파일에 없다.
- nf-01b: `C1-26-BS-R1.txt` 하나. 병합, `no shutdown`, 저장을 한 번에 한다. C1-31·C1-33의 재시작 확인은 파일에 없다.
- nf-02a: `C1-40-HQ.txt` → `C1-41-BR1.txt` → `C1-42-SW-BR.txt`. 랩 처음 상태에는 15번 항목이 없으므로 C1-40의 `no 15`는 파일에 없다. BR1·SW-BR의 파일 이름은 과제 창이 정한 IOS 기본 이름(`BR1-confg`, `SW-BR-confg`)이고, 파일에서는 엔터(빈 줄)로 기본값을 받는다.

파일을 랩 처음 상태에 붙여 넣은 결과를 2026-12-07에 확인했다.

| 랩 | 처음 | 붙여 넣은 뒤 | 항목 |
|---|---|---|---|
| nf-01a | 2/17 (11.8%) | 17/17 (100%) | 9개 모두 통과 |
| nf-01b | 3/13 (23.1%) | 13/13 (100%) | 7개 모두 통과 |
| nf-02a | 1/18 (5.6%) | 6/18 (33.3%) | 11개 가운데 4개 통과(1단계 ACL, 2단계 백업 둘, 기존 이미지 유지) |

nf-02a는 2장 IOS 업그레이드 실습과 같이 쓰는 랩이다. 1장은 1~2단계까지만 다루므로 6/18이 1장의 끝 상태이다. 나머지 7개 항목은 2장에서 채운다.

nf-01b는 다른 답도 확인했다. `copy tftp: startup-config`로 전날 백업을 startup-config에 내려받고 `reload`, 저장 질문에 `no`로 답하면 Gi0/2가 `up`으로 올라오고 13/13이 된다(교체 방식). 원고는 병합 방식을 본 절차로 쓰고, 이 방법은 1.4의 교체와 같은 원리라 따로 싣지 않았다.

## 저자용 실측 스크립트

`verify-nf-01a.txt`, `verify-nf-01b.txt`, `verify-nf-02a.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. 첫 줄의 `# <랩 id>`가 불러올 랩이고, `# C1-NN` 주석이 원고의 명령 ID와 대응한다. `@장비` 줄은 그 장비의 새 세션을 사용자 모드로 열기 때문에 다시 열 때마다 `enable`을 넣었다. `@grade`가 채점 결과를 찍는다. `reload` 뒤에는 `[confirm]`과 `Press RETURN`에 해당하는 빈 줄 두 개를 넣었다.

- `verify-nf-01a.txt`(nf-01a-backup-restore): C1-01~C1-21. C1-05에서 `@sim on`, C1-06 뒤 `@sim list`로 TFTP 이벤트 12개를 찍고 `@sim off`로 끈다. `@grade`는 C1-11 뒤(12/17), C1-17 뒤(17/17), C1-21 뒤(17/17) 세 번이다.
- `verify-nf-01b.txt`(nf-01b-unsaved-reload): 처음 `@grade`(3/13), C1-22~C1-34. `@grade`는 C1-27 뒤(2/13), C1-30 뒤(9/13), C1-34 뒤(13/13)이다. C1-31은 `reload`의 저장 질문에 `no`, `[confirm]`에 `n`을 쳐서 재시작하지 않고 빠져나온다.
- `verify-nf-02a.txt`(nf-02a-backup-upgrade): 처음 `@grade`(1/18), C1-35~C1-43, 끝의 `@grade`(6/18).

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 01 --script examples/ch01/verify-nf-01a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 01 --script examples/ch01/verify-nf-01b.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 01 --script examples/ch01/verify-nf-02a.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-07 기준 결과는 verify-nf-01a 1줄, verify-nf-01b 0줄, verify-nf-02a 0줄이다. 세 스크립트를 한 번에 넣고 `--events`를 붙여도 1줄이다.

남는 1줄은 C1-04의 다음 줄이다.

```
    3  -rwx        1226  Dec 6 2026 20:47:08 +00:00  config.text
```

스위치의 `config.text` 날짜는 랩을 불러온 시각(장비의 부팅 시각)으로 정해져 실행할 때마다 바뀐다. 크기 1226과 파일 이름은 매번 같다. 원고는 촬영한 화면과 같은 값을 싣고, 본문에 이 날짜가 랩을 연 시각에 따라 달라진다고 적었다.

화면 1-2(시뮬레이션 이벤트 상세), 화면 1-3·1-4·1-6(NOC-SRV 창의 TFTP·FTP 탭과 파일 내용)은 웹 화면의 문구이므로 출력 블록으로 싣지 않았다. 이벤트 목록은 run_lab의 `@sim list` 출력으로, 서버의 파일 이름과 크기는 `copy` 명령의 `bytes copied` 줄로 확인했다.

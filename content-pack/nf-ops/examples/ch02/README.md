# 2장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C2-06-HQ-acl.txt` | nf-02a HQ 콘솔, 특권 EXEC | 실습 2-1(C2-06 DC-OUT 15·16번 UDP 허용) |
| `C2-08-SW-BR-backup.txt` | nf-02a SW-BR 콘솔, 특권 EXEC | 실습 2-1(C2-08 startup-config 백업 `SW-BR-confg`) |
| `C2-07-BR1-upgrade.txt` | nf-02a BR1 콘솔, 특권 EXEC | 실습 2-1(C2-07 백업, C2-09 이미지, C2-11 병합, C2-13 `boot system`, C2-15 저장, C2-16 재시작) |
| `C2-18-BR1-after.txt` | nf-02a BR1 콘솔, 재시작 뒤 사용자 EXEC | 실습 2-1(C2-17 `enable`, C2-18 작업 후 백업 `BR1-after.cfg`) |
| `C2-26-HQ-R1-upgrade.txt` | nf-02b HQ-R1 콘솔, 특권 EXEC | 실습 2-2(C2-26·C2-27 보관, C2-28·C2-29 삭제, C2-30 이미지, C2-32 `boot system`·저장, C2-33 재시작) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. `copy`·`delete`·`reload`가 묻는 질문의 답이 한 줄씩 들어 있고, 빈 줄은 기본값을 받는 엔터이다. 빈 줄이 빠지면 다음 명령이 질문의 답으로 들어가므로 파일을 고치지 않고 붙여 넣는다.

nf-02a는 HQ → SW-BR → BR1(`C2-07`) 순서로 넣고, BR1이 다시 켜져 `Press RETURN to get started!`가 보이면 엔터를 친 뒤 `C2-18`을 넣는다. 화면에서 넣는 값은 없다.

파일만 넣으면 두 랩 모두 채점 100%가 되는 것을 2026-12-07에 확인했다(nf-02a 11항목 18/18, nf-02b 10항목 16/16). 원고 절차를 끝까지 따라 해도 같은 점수이다. 실패한 첫 백업(C2-04), 상태 확인(C2-01~C2-03, C2-05, C2-10, C2-12, C2-14, C2-17, C2-23~C2-25, C2-31, C2-34, C2-35), 예비 이미지 부팅 시험(C2-19~C2-22)은 파일에 없다.

## 저자용 실측 스크립트

`verify-nf-02a.txt`, `verify-nf-02b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C2-NN` 주석이 원고의 명령 ID와 대응한다. C2-01~C2-22는 verify-nf-02a, C2-23~C2-35는 verify-nf-02b에 있다. `@grade`가 채점 결과를 찍는다(verify-nf-02a는 C2-18 뒤와 끝, verify-nf-02b는 처음과 끝).

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 02 --script examples/ch02/verify-nf-02a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 02 --script examples/ch02/verify-nf-02b.txt
```

2026-12-07 기준(레포 7ba57a9) 불일치는 verify-nf-02a 2줄, verify-nf-02b 1줄이고 모두 아래 이유이다.

- C2-10, C2-19, C2-31의 `show flash:` 2번 줄(`2    108140024 Dec 6 2026 21:53:.. +00:00 ...`): 새 이미지를 받은 시각이 날짜·시각 칸에 찍힌다(`src/ios/ops.js` `fetchFile`의 `date: Date.now()`, UTC). 실행할 때마다 시각이 달라진다. 원고에는 원고 실측 때의 값을 실었고 크기·이름·남은 용량 줄은 일치한다.

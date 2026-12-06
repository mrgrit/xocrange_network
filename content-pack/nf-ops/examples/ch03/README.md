# 3장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C3-15-EDGE-restore.txt` | nf-03a EDGE 콘솔, 0x2142로 부팅해 초기 설정 대화를 `no`로 건너뛴 뒤의 `Router>` | 실습 3-1(C3-12 `enable`, C3-15 설정 복사, C3-17 새 암호, C3-18 `no shutdown`, C3-19 `config-register 0x2102`, C3-21 저장) |
| `C3-34-HQ-A2-restore.txt` | nf-03b HQ-A2 콘솔, `config.text` 이름을 바꾸고 `boot`로 올라와 초기 설정 대화를 `no`로 건너뛴 뒤의 `Switch>` | 실습 3-2(C3-33 `enable`, C3-34 이름 되돌리기와 설정 복사, C3-36 새 암호와 저장) |
| `C3-51-BS-R1-boot.txt` | nf-03c BS-R1 콘솔, `tftpdnld`로 받은 이미지로 `reset`한 뒤의 `BS-R1#` | 실습 3-3(C3-51 `boot system`과 저장) |

파일에는 IOS에서 치는 부분만 들어 있다. 앞 단계는 ROMMON·부트 로더와 창의 단추라서 파일로 붙여 넣을 수 없다. ROMMON과 부트 로더는 `!`를 주석으로 받지 않고 `monitor: command "!" not found`를 낸다. 각 파일을 넣기 전에 아래 단계를 손으로 한다.

- nf-03a: EDGE 창 「전원 껐다 켜기」 → 「Break」 → `confreg 0x2142` → `reset` → 초기 설정 대화에 `no` → 엔터 → `C3-15-EDGE-restore.txt`
- nf-03b: HQ-A2 창 「전원 껐다 켜기」 → 「Mode 단추」 → `flash_init` → `rename flash:config.text flash:config.old` → `boot` → 초기 설정 대화에 `no` → 엔터 → `C3-34-HQ-A2-restore.txt`
- nf-03c: BS-R1 콘솔(이미 `rommon 1 >`) → 표 3-5의 변수 다섯 줄(`IP_ADDRESS=10.255.0.6`, `IP_SUBNET_MASK=255.255.255.252`, `DEFAULT_GATEWAY=10.255.0.5`, `TFTP_SERVER=10.20.100.20`, `TFTP_FILE=c2900-universalk9-mz.SPA.155-3.M4a.bin`) → `tftpdnld` → `y` → `reset` → 엔터 → `enable` → `C3-51-BS-R1-boot.txt`

`copy`·`rename`이 묻는 질문의 답이 빈 줄(기본값을 받는 엔터)로 들어 있다. 빈 줄이 빠지면 다음 명령이 질문의 답으로 들어가므로 파일을 고치지 않고 붙여 넣는다. 화면에서 넣는 값은 위 단계의 `0x2142`, 파일 이름, ROMMON 변수뿐이다.

위 단계와 파일만으로 세 랩 모두 채점 100%가 되는 것을 2026-12-07에 확인했다(nf-03a 9항목 14/14, nf-03b 6항목 11/11, nf-03c 7항목 11/11). 원고 절차를 끝까지 따라 해도 같은 점수이다. 상태 확인, 단추, ROMMON·부트 로더 단계(C3-01~C3-11, C3-13, C3-14, C3-16, C3-20, C3-22~C3-33, C3-35, C3-37~C3-50, C3-52~C3-55)는 파일에 없다. 이 가운데 C3-45·C3-46은 일부러 틀린 게이트웨이(`10.255.0.1`)로 받아 보는 단계이다.

## 저자용 실측 스크립트

`verify-nf-03a.txt`(C3-01~C3-25, C3-55), `verify-nf-03b.txt`(C3-26~C3-40), `verify-nf-03c.txt`(C3-41~C3-54)는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C3-NN` 주석이 원고의 명령 ID와 대응하고 `@grade`(`# C3-99`)가 끝에 채점 결과를 찍는다.

창의 단추는 이 장에서 `run_lab.mjs`에 더한 지시로 넣는다. `@power [장비]`는 「전원 껐다 켜기」, `@break [장비]`는 「Break」(스위치는 「Mode 단추」)와 같다. 장비를 빼면 지금 연 콘솔의 장비에 보낸다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 03 --script examples/ch03/verify-nf-03a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 03 --script examples/ch03/verify-nf-03b.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nf-ops 03 --script examples/ch03/verify-nf-03c.txt
```

2026-12-07 기준(엔진은 레포 7ba57a9와 같음) 불일치는 verify-nf-03a 0줄, verify-nf-03b 0줄, verify-nf-03c 1줄이다.

- C3-50의 `show flash:` 1번 줄(`1    108140024 Dec 6 2026 21:52:56 +00:00 c2900-universalk9-mz.SPA.155-3.M4a.bin`): `tftpdnld`로 받은 시각(UTC)이 날짜·시각 칸에 찍혀 실행할 때마다 달라진다. 원고에는 원고 실측 때의 값을 실었고 크기·이름·남은 용량 줄은 일치한다.

원고 출력 블록에서 일부러 뺀 줄이 있다. C3-10·C3-32 뒤의 초기 설정 대화 질문(`Would you like to enter the initial configuration dialog? [yes/no]:`)은 다음 명령(`no`)의 출력 앞부분으로 잡혀 대조가 어긋나므로 블록에서 빼고 본문에 적었다. ROMMON·부트 로더에 들어갈 때와 `tftpdnld` 때 장비 창에 찍히는 `%LINK`·`%LINEPROTO` 로그는 `run_lab.mjs` 출력에 없고 화면 3-3·3-5·3-7에만 있다.

표 3-3(흔한 실수)의 점수는 verify 스크립트에 없다. 재는 방법은 `editorial/ch03-notes.md`에 있다.

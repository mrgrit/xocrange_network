# 7장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C7-08-GW-A-hsrp.txt` | nb-07a GW-A 콘솔, 특권 EXEC | 실습 7-1(C7-08 버전·가상 IP, C7-19 우선순위 150, C7-20 preempt, C7-30 Gi0/1 추적 감소 60) |
| `C7-10-GW-B-hsrp.txt` | nb-07a GW-B 콘솔, 특권 EXEC | 실습 7-1(C7-10 버전·가상 IP, C7-21 우선순위 120·preempt) |
| `C7-42-HQ-D1-hsrp.txt` | nb-07b HQ-D1 콘솔, 특권 EXEC | 실습 7-2(C7-42·C7-44 Vlan10, C7-46 Vlan20·30·40·99. 실주소 `.2`와 HSRP 줄) |
| `C7-47-HQ-D2-hsrp.txt` | nb-07b HQ-D2 콘솔, 특권 EXEC | 실습 7-2(C7-47 SVI 10·20·30·40·99의 HSRP 줄) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

콘솔 파일 말고 화면에서 넣는 값이 있다.

- nb-07a PC1·PC2: 「데스크톱」 탭에서 기본 게이트웨이를 `10.20.10.1`로 넣고 「적용」. IP 주소(`10.20.10.11`, `10.20.10.12`)와 마스크 `255.255.255.0`은 그대로 둔다.
- nb-07b는 화면 값이 없다. PC는 DHCP로 받은 게이트웨이 `.1`을 쓴다.

nb-07b는 `HQ-D1` 파일을 먼저 붙여 넣고 `HQ-D2` 파일을 넣는다. 순서를 바꾸면 `HQ-D2`가 `HQ-D1` SVI와 같은 `.1`을 가상 IP로 갖게 된다(원고 표 7-8의 (가)).

파일과 화면 값만 넣으면 두 랩 모두 채점 100%가 되는 것을 2026-12-07에 확인했다(nb-07a 11항목 18/18, nb-07b 18항목 30/30). 원고 절차를 끝까지 따라 해도 같은 점수이다. 7.1의 게이트웨이 장애 시험(C7-04~C7-07), 시뮬레이션 모드 관찰(C7-12), 저장 후 다시 열기(C7-18), 장애·복구 시험(C7-22~C7-29, C7-32~C7-35, C7-52~C7-61), VLAN 10의 실주소만 먼저 바꾼 상태(C7-43)는 파일에 없다.

## 저자용 실측 스크립트

`verify-nb-07a.txt`, `verify-nb-07b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C7-NN` 주석이 원고의 명령 ID와 대응한다. 화면 조작은 지시 줄로 넣었다.

- `@host PC2 10.20.10.12/24 10.20.10.1`: PC 「데스크톱」 탭의 값 넣기와 「적용」.
- `@sim on`·`@sim clear`·`@sim list`·`@sim show N`·`@sim off`: 시뮬레이션 모드(C7-12).
- `@reopen`: 상단 「저장」으로 받은 파일을 「열기」로 다시 연 것과 같다(C7-18). 2026-12-07에 `content-pack/tools/run_lab.mjs`에 더한 지시이다. 지금 망을 JSON으로 내보낸 뒤 `net.load`로 다시 불러온다(`web/ui/app.js`의 「열기」와 같은 경로).

끝의 `# C7-99` 구간에서 `@grade`가 채점 결과를 찍는다. verify-nb-07b의 시작 상태는 랩의 시작 상태(nb-06c 정답)이다.

스크립트마다 한 번씩 돌린다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 07 --script examples/ch07/verify-nb-07a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 07 --script examples/ch07/verify-nb-07b.txt
```

2026-12-07 기준(레포 701d335, 엔진 코드는 3bd3aba와 같음) 두 스크립트 모두 불일치 0이다. 원고의 명령 ID는 C7-01~C7-62이다. C7-01~C7-36은 verify-nb-07a, C7-37~C7-62는 verify-nb-07b에 있다.

`--events`는 verify-nb-07a에 붙여 돌린다. 원고의 이벤트 상세 블록(7.2, 화면 7-2 아래)은 nb-07a의 것 하나뿐이고 불일치 0이다. 원고의 표 7-3(이벤트 목록)은 도구가 대조하지 않으므로 `--keep`으로 남긴 출력의 `@sim list` 부분과 눈으로 맞췄다.

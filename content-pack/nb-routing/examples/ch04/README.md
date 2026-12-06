# 4장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C04-04-GW-dhcp.txt` | nb-04a GW 콘솔, 특권 EXEC | 실습 4-1(C4-04 제외 범위·풀 FLOOR1, C4-18 Gi0/1 릴레이) |
| `C04-28-HQ-R1-pools.txt` | nb-04b HQ-R1 콘솔, 특권 EXEC | 실습 4-2(C4-28 제외 범위 네 줄·풀 VLAN10~VLAN40) |
| `C04-30-HQ-D1-helper.txt` | nb-04b HQ-D1 콘솔, 특권 EXEC | 실습 4-2(C4-30 SVI 10·20·30·40 릴레이) |
| `C04-31-HQ-D2-helper.txt` | nb-04b HQ-D2 콘솔, 특권 EXEC | 실습 4-2(C4-31 SVI 10·20·30·40 릴레이) |

본문은 한 줄씩 치는 절차로 되어 있다. 이 파일들은 실습을 다시 할 때 콘솔에 붙여 넣는 용도이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

콘솔 파일 말고 화면에서 넣는 값이 있다.

- nb-04a SRV 「서비스」 탭: 원고 표 4-8. DNS 서버 사용 켬, 레코드 `intra.nurimarket.example` / A / `10.20.100.5`, DHCP 서버 사용 켬, 풀 FLOOR2(게이트웨이 `10.20.20.1`, DNS `10.20.100.5`, 시작 IP `10.20.20.100`, 마스크 `255.255.255.0`, 최대 50).
- 두 랩의 PC 네 대: 「데스크톱」 탭에서 「DHCP」를 고르고 「적용」.

GW에 풀을 넣기 전에 PC를 DHCP로 바꾸면 게이트웨이·DNS가 빈 임대가 생길 수 있다(원고 C4-10). 파일을 먼저 붙여 넣고 SRV 값을 넣은 뒤 PC를 DHCP로 바꾼다.

파일과 화면 값만 넣으면 두 랩 모두 채점 100%가 되는 것을 2026-12-07에 확인했다(nb-04a 12항목 18/18, nb-04b 11항목 22/22). 원고 절차를 끝까지 따라 해도 같은 점수이다. 시뮬레이션 모드 관찰, 일찍 받은 임대 재현(C4-10~C4-14), HQ-D1 Vlan20 shutdown(C4-35~C4-39), VLAN 30 helper 제거와 복구(C4-40~C4-47), PC 쪽 확인(ipconfig, ping, nslookup)은 파일에 없다.

## 저자용 실측 스크립트

`verify-nb-04a.txt`, `verify-nb-04b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C4-NN` 주석이 원고의 명령 ID와 대응한다. 화면 조작(PC DHCP 적용, SRV 서비스 탭, 시뮬레이션 켜기·끄기·지우기)은 `@apply`·`@sim` 줄로 넣었다. 끝의 `# C4-99` 구간에서 `@grade`가 채점 결과를 찍는다. verify-nb-04b의 시작 상태는 랩의 시작 상태(nb-03c 정답 + PC-30·PC-40)이다.

스크립트마다 한 번씩 돌린다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 04 --script examples/ch04/verify-nb-04a.txt
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py nb-routing 04 --script examples/ch04/verify-nb-04b.txt
```

2026-12-07 기준(레포 bff949b, 엔진 코드는 bfba665와 같음) 두 스크립트 모두 불일치 0이다. 원고의 명령 ID는 C4-01~C4-47이다.

`--events`를 붙이면 명령 블록에 딸리지 않은 출력 블록(시뮬레이션 이벤트 상세)도 대조한다. 이 옵션은 원고 전체의 이벤트 상세를 그 스크립트 하나의 출력과 비교하므로, 한 스크립트씩 돌리면 다른 랩의 상세가 불일치로 나온다. verify-nb-04a에 `--events`를 붙이면 4.6(nb-04b)의 이벤트 상세 11줄이, verify-nb-04b에 붙이면 4.1~4.5(nb-04a)의 이벤트 상세 64줄이 불일치로 나온다. 각 줄이 다른 쪽 스크립트 출력에 있는 것을 확인했으므로 이벤트 상세의 실제 불일치는 0이다. 원고의 표 4-2·4-5·4-9(이벤트 목록)는 도구가 대조하지 않으므로 `--keep`으로 남긴 출력의 `@sim list` 부분과 눈으로 맞췄다.

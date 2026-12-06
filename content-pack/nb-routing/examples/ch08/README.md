# 8장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C8-07-HQ.txt` | nb-08a HQ 콘솔, 특권 EXEC | 8.2~8.6 실습 8-1(C8-07·C8-08·C8-12·C8-16·C8-17·C8-23)의 끝 상태 |
| `C8-13-BR.txt` | nb-08a BR 콘솔, 특권 EXEC | 8.4~8.6 실습 8-1(C8-13·C8-19·C8-21·C8-24)의 끝 상태 |
| `C8-30-HQ-OSPF.txt` | nb-08a HQ 콘솔, 특권 EXEC | 8.6 다른 정답(C8-30). `C8-07-HQ.txt` 다음에 넣는다 |
| `C8-31-BR-OSPF.txt` | nb-08a BR 콘솔, 특권 EXEC | 8.6 다른 정답(C8-31). `C8-13-BR.txt` 다음에 넣는다 |
| `C8-35-BS-R1.txt` | nb-08b BS-R1 콘솔, 특권 EXEC | 8.7 실습 8-2(C8-35·C8-37·C8-41·C8-44)의 끝 상태 |
| `C8-40-HQ-R1.txt` | nb-08b HQ-R1 콘솔, 특권 EXEC | 8.7 실습 8-2(C8-40·C8-43·C8-46)의 끝 상태 |

각 파일은 그 장비의 실습 끝 상태 설정이다. 본문의 중간 단계는 들어 있지 않다. 실습 8-1의 `username ISP secret …` 실패 단계(C8-06)와 터널 목적지를 일부러 틀리게 넣는 단계(C8-19), 실습 8-2의 재귀 경로 재현(C8-52)과 되돌리기(C8-55)가 여기에 해당한다. CHAP 암호(`chapLink7`, `nuriBusan30`)는 랩 파일에 정해진 시험용 값이다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

시작 상태의 랩에 파일을 붙여 넣은 뒤 「채점」을 누르면 nb-08a 13항목 20/20, nb-08b 20항목 30/30이 나온다. nb-08a는 정적 경로 정답(`C8-07-HQ.txt`, `C8-13-BR.txt`)만 넣어도, 그 뒤에 OSPF 정답 두 파일을 더 넣어도 20/20이다. OSPF 파일에는 터널 설정이 없으므로 정적 경로 정답 파일 다음에 넣는다.

8.1의 표·도식 설명과 시뮬레이션 모드의 재생·이벤트 선택은 화면 조작이거나 설정을 바꾸지 않으므로 파일을 두지 않았다.

## 저자용 실측 스크립트

| 스크립트 | 랩 ID | 원고 |
|---|---|---|
| `verify-nb-08a.txt` | `nb-08a-ppp-chap-gre` | 실습 8-1(C8-01~C8-33) |
| `verify-nb-08b.txt` | `nb-08b-branch-gre` | 실습 8-2(C8-34~C8-56) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C8-NN` 주석이 원고의 명령 ID와 대응한다. `@DEV`는 콘솔 전환, `@sim on|off|list|show N`은 시뮬레이션 모드 켜기·끄기·이벤트 목록·이벤트 상세, `@grade`는 채점이다. 채점 결과는 원고에 없는 ID의 구간이 찍는다.

- `verify-nb-08a.txt`의 `# C8-97`: 정적 경로 정답까지 넣은 뒤의 채점(13항목 20/20).
- `verify-nb-08a.txt`의 `# C8-98`: OSPF로 바꾼 뒤의 채점(13항목 20/20).
- `verify-nb-08b.txt`의 `# C8-99`: 재귀 경로를 되돌린 뒤의 채점(20항목 30/30).

C8-30과 C8-40은 설정만 넣는 단계라 원고에 출력 블록이 없다. ICMP 식별자와 PAT 번호(C8-51)는 랩을 불러온 뒤 보낸 패킷 수로 정해지므로 원고 순서를 바꾸면 값이 달라진다. `username … secret`의 해시(C8-06)는 넣을 때마다 달라지며 대조 도구는 `$1$` 줄을 건너뛴다.

```
node content-pack/tools/run_lab.mjs nb-08a-ppp-chap-gre content-pack/nb-routing/examples/ch08/verify-nb-08a.txt
node content-pack/tools/run_lab.mjs nb-08b-branch-gre content-pack/nb-routing/examples/ch08/verify-nb-08b.txt
```

원고 출력과의 대조는 `content-pack/`에서 스크립트마다 따로 한다.

```
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 08 --events --script examples/ch08/verify-nb-08a.txt
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 08 --script examples/ch08/verify-nb-08b.txt
```

`--events`는 명령 블록에 딸리지 않은 출력 블록(본문에 실은 이벤트 상세)도 스크립트 전체 출력과 대조한다. 본문의 이벤트 상세 블록(8.4의 PPP 프레임, 8.6의 GRE 이벤트)은 모두 nb-08a의 것이므로 `--events`는 `verify-nb-08a.txt`에만 붙인다. `verify-nb-08b.txt`에 붙이면 nb-08a 블록이 없다는 불일치만 나온다. 이벤트 목록은 표로 실었고, 표는 이 도구가 대조하지 않으므로 스크립트의 `@sim list` 출력과 손으로 대조했다.

2026-12-07(xoc-netsim 701d335) 기준 결과는 두 스크립트 모두 `불일치 0`(nb-08a는 `--events` 포함)이다.

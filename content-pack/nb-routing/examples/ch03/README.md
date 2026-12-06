# 3장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C3-08-NORTH.txt` | nb-03a NORTH 콘솔, 특권 EXEC | 3.2~3.5 실습 3-1(C3-08·C3-10·C3-13·C3-14·C3-26·C3-35) |
| `C3-15-SOUTH.txt` | nb-03a SOUTH 콘솔, 특권 EXEC | 3.3~3.5 실습 3-1(C3-15·C3-27·C3-36) |
| `C3-17-EDGE.txt` | nb-03a EDGE 콘솔, 특권 EXEC | 3.3~3.5 실습 3-1(C3-17·C3-28·C3-36·C3-38) |
| `C3-43-R1.txt` | nb-03b R1 콘솔, 특권 EXEC | 3.6 실습 3-2(C3-43·C3-52·C3-58) |
| `C3-45-R2.txt` | nb-03b R2 콘솔, 특권 EXEC | 3.6 실습 3-2(C3-45·C3-53) |
| `C3-45-R3.txt` | nb-03b R3 콘솔, 특권 EXEC | 3.6 실습 3-2(C3-45·C3-53·C3-60) |
| `C3-66-HQ-R1.txt` | nb-03c HQ-R1 콘솔, 특권 EXEC | 3.7 실습 3-3(C3-66·C3-73·C3-78) |
| `C3-67-HQ-D1.txt` | nb-03c HQ-D1 콘솔, 특권 EXEC | 3.7 실습 3-3(C3-67·C3-76) |
| `C3-68-HQ-D2.txt` | nb-03c HQ-D2 콘솔, 특권 EXEC | 3.7 실습 3-3(C3-68·C3-77) |

각 파일은 그 장비의 실습 끝 상태 설정이다. 본문의 중간 단계(잘못 넣은 `network` 줄, hello 간격 5초, 우선순위 0으로 내린 SOUTH, R1에만 넣은 비용 100 등)는 들어 있지 않다. 실습을 다시 할 때 시작 상태의 랩에 장비별로 붙여 넣으면 끝 상태가 된다. `!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다.

랩별로 세 파일을 모두 붙여 넣은 뒤 「채점」을 누르면 nb-03a 19/19, nb-03b 25/25, nb-03c 32/32가 나온다. nb-03c의 세 파일에는 1장 정적 경로를 지우는 `no ip route` 줄이 들어 있다. 한 장비만 붙여 넣은 상태에서는 PC 통신이 끊기므로 통신 확인은 세 파일을 모두 넣은 뒤에 한다.

3.1의 nb-02b 확인은 네 라우터에 같은 세 줄(`no router rip`, `router ospf 1`, `network 10.0.0.0 0.255.255.255 area 0`)만 넣으므로 따로 파일을 두지 않았다.

## 저자용 실측 스크립트

| 스크립트 | 랩 ID | 원고 |
|---|---|---|
| `verify-nb-02b-ospf.txt` | `nb-02b-rip-hopcount` | 3.1(C3-01~C3-07) |
| `verify-nb-03a.txt` | `nb-03a-ospf-single-area` | 실습 3-1(C3-08~C3-41) |
| `verify-nb-03b.txt` | `nb-03b-ospf-cost-p2p` | 실습 3-2(C3-43~C3-63) |
| `verify-nb-03c.txt` | `nb-03c-ospf-migration` | 실습 3-3(C3-65~C3-80) |

원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C3-NN` 주석이 원고의 명령 ID와 대응한다. `@DEV`는 콘솔 전환, `@grade`는 채점이다. 세 실습 스크립트는 끝의 `@grade`가 채점 결과를 찍는다(nb-03a 12항목 19/19, nb-03b 16항목 25/25, nb-03c 19항목 32/32).

```
node content-pack/tools/run_lab.mjs nb-03a-ospf-single-area content-pack/nb-routing/examples/ch03/verify-nb-03a.txt
```

원고 출력과의 대조는 `content-pack/`에서 다음 명령으로 한다.

```
PYTHONIOENCODING=utf-8 python tools/check_outputs.py nb-routing 03 --script examples/ch03/verify-nb-02b-ospf.txt --script examples/ch03/verify-nb-03a.txt --script examples/ch03/verify-nb-03b.txt --script examples/ch03/verify-nb-03c.txt
```

2026-12-07(xoc-netsim bfba665, 엔진 src·web·labs는 c0c57d5와 같음) 기준 결과는 `불일치 0`이다.

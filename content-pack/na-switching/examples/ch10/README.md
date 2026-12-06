# 10장 예제

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C10-02-R1.txt` | na-10a R1 콘솔, 특권 EXEC(`Router#`) | 실습 10-1(C10-02·C10-03·C10-09) |
| `C10-02-S1.txt` | na-10a S1 콘솔, 특권 EXEC(`Switch#`) | 실습 10-1(C10-04) |
| `C10-02-S2.txt` | na-10a S2 콘솔, 특권 EXEC(`Switch#`) | 실습 10-1(C10-07) |
| `C10-12-S1.txt` | na-10b S1 콘솔, 특권 EXEC | 실습 10-2(C10-12~C10-22) |
| `C10-12-S2.txt` | na-10b S2 콘솔, 특권 EXEC | 실습 10-2(C10-12~C10-22, 포트 보안 C10-20) |
| `C10-12-S3.txt` | na-10b S3 콘솔, 특권 EXEC | 실습 10-2(C10-12~C10-22, 포트 보안) |
| `C10-12-R1.txt` | na-10b R1 콘솔, 특권 EXEC | 실습 10-2(C10-17, DHCP C10-18·C10-19) |
| `C10-23-HQ-D1.txt` | na-10c HQ-D1 콘솔, 특권 EXEC | 실습 10-3(C10-23~C10-35) |
| `C10-23-HQ-D2.txt` | na-10c HQ-D2 콘솔, 특권 EXEC | 실습 10-3(C10-23~C10-35) |
| `C10-23-HQ-A1.txt` | na-10c HQ-A1 콘솔, 특권 EXEC | 실습 10-3(C10-23~C10-35) |
| `C10-23-HQ-A2.txt` | na-10c HQ-A2 콘솔, 특권 EXEC | 실습 10-3(C10-23~C10-35) |
| `C10-37-HQ-D1.txt` | na-10d HQ-D1 콘솔, 특권 EXEC | 실습 10-4(C10-37~C10-46) |
| `C10-37-HQ-A1.txt` | na-10d HQ-A1 콘솔, 특권 EXEC | 실습 10-4(C10-39, C10-48) |
| `C10-37-HQ-A2.txt` | na-10d HQ-A2 콘솔, 특권 EXEC | 실습 10-4(C10-40, C10-46) |

`!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. 파일은 `configure terminal`로 시작해 `end`로 끝난다. 저장 항목이 있는 랩(na-10a·na-10c·na-10d)은 마지막 줄이 `copy running-config startup-config`이고 그 뒤 빈 줄이 `Destination filename` 물음에 엔터를 친다.

- na-10b는 R1 파일을 마지막에 붙여 넣는다. PC는 DHCP 풀의 `network` 줄이 들어가는 순간 임대를 받으므로, 파일 안에서도 옵션(default-router, dns-server, domain-name)을 `network`보다 먼저 적었다. 직접 칠 때 순서를 바꿨으면 PC마다 `ipconfig /renew`를 친다(원고 C10-18).
- na-10b의 DHCP 제외 범위는 `.1`~`.50`이다. 지문 5번은 `.1 ~ .99`라고 적었지만 채점 항목과 「확인」 줄은 첫 임대 `.51`을 본다(원고 실습 10-2 단계 5, editorial 참고).
- na-10c 파일은 PortFast·BPDU Guard를 인터페이스마다 넣는다. 전역 기본값을 트렁크 전에 넣으면 업링크가 err-disabled 된다(원고 10.5).

## 설정 창에 넣는 값

PC와 무선 장비는 콘솔이 아닌 장비 창의 설정 탭에서 넣는다. 아래 값을 넣고 「적용」을 누른다.

na-10a PC(「데스크톱」 탭, 「고정 IP」와 「IPv6 고정」):

| PC | IP 주소 | 서브넷 마스크 | 기본 게이트웨이 | IPv6 주소/접두사 | IPv6 게이트웨이 |
|---|---|---|---|---|---|
| PC-A | 10.20.200.62 | 255.255.255.192 | 10.20.200.1 | 2001:db8:20:200::10/64 | fe80::1 |
| PC-B | 10.20.200.126 | 255.255.255.192 | 10.20.200.65 | 2001:db8:20:201::10/64 | fe80::1 |

na-10d 무선(원고 표 10-17):

| 장비 | 탭 | 값 |
|---|---|---|
| LAP1 | 「설정」 | 주소 방식 고정 IP, 10.20.99.21, 255.255.255.0, 게이트웨이 10.20.99.1, 컨트롤러 IP(수동) 10.20.99.5 |
| LAP2 | 「설정」 | 위와 같고 주소만 10.20.99.22 |
| WLC1 | 「컨트롤러」 | 관리 인터페이스 10.20.99.5, 255.255.255.0, 10.20.99.1, VLAN 99. RADIUS 인증 서버 10.20.99.10, 포트 1812, 공유 비밀은 랩 지문의 값 |
| WLC1 | 「인터페이스」 | `staff` VLAN 10, 10.20.10.5, 255.255.255.0, 10.20.10.1 / `guest` VLAN 40, 10.20.40.5, 255.255.255.0, 10.20.40.1 |
| WLC1 | 「WLAN」 | ID 1 `STAFF` `NURI-STAFF` WPA2-Enterprise `staff` / ID 2 `GUEST` `NURI-GUEST` WPA2-PSK(암호는 랩 지문의 값) `guest` |

na-10d PC: PC10-1, PC20-1, PC30-1, PC10-2, PC20-2, PC30-2의 「데스크톱」 탭에서 「IPv6 자동(SLAAC)」을 고른다. IPv4 칸은 바꾸지 않는다.

## 채점

예제 파일을 처음 상태에 붙여 넣고 위의 설정 창 값을 넣으면 네 랩 모두 100%이다(2026-12-06 확인).

| 랩 | 점수 | 항목 수 | 스크립트 |
|---|---|---|---|
| na-10a-basics-assessment | 100/100 | 49 | `grade-na-10a.txt` |
| na-10b-switching-assessment | 100/100 | 46 | `grade-na-10b.txt` |
| na-10c-hq-l2-build | 53/53 | 48 | `grade-na-10c.txt` |
| na-10d-hq-l3-complete | 38/38 | 34 | `grade-na-10d.txt` |

```
node content-pack/tools/run_lab.mjs na-10a-basics-assessment content-pack/na-switching/examples/ch10/grade-na-10a.txt
```

`grade-*.txt`는 예제 파일 내용을 장비별로 넣고, 설정 창 값은 `@apply`로 넣은 뒤 `@grade`를 친다.

## 저자용 실측 스크립트

`verify-na-10a.txt`~`verify-na-10d.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C10-NN` 주석이 원고의 명령 ID와 대응한다. 실습 10-2·10-3은 단계마다 예제 파일의 해당 부분만 넣고 확인 명령을 친다. C10-10(저장 뒤 설명 한 줄 추가), C10-28(Po1 비용 전), C10-46(HQ-A1 저장 전)의 중간 채점도 들어 있다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 10 --script examples/ch10/verify-na-10a.txt --script examples/ch10/verify-na-10b.txt --script examples/ch10/verify-na-10c.txt --script examples/ch10/verify-na-10d.txt
```

2026-12-06 기준 48개 구간 253줄, 불일치 0줄이다.

화면 10-4·10-10(Po1 비용 전)은 `shots/ch10.json`의 `apply`로 Po1 비용 두 줄만 뺀 정답과 저장을 넣고 찍었다. 화면 10-8은 정답에서 HQ-A1 저장만 빼고 찍었다. 원고 밖 실측(전역 PortFast 기본값을 트렁크 전에 넣은 경우의 err-disabled 로그)은 스크립트에 넣지 않았다. editorial에 재현 방법을 적었다.

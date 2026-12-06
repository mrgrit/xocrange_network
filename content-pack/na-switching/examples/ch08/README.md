# 8장 예제

무선 공유기·WLC·경량 AP·노트북에는 콘솔이 없어서 붙여 넣을 파일이 없다. 이 장치들은 아래 표의 값을 장비 창 설정 화면에 넣고 「적용」(노트북 무선은 「연결」)을 누른다. 콘솔이 있는 장비(SW1, R1)만 붙여 넣기 파일을 둔다.

| 파일 | 실행 위치 | 원고 |
|---|---|---|
| `C08-15-SW1-trunk.txt` | na-08b SW1 콘솔, 특권 EXEC | 실습 8-3(C8-15) |
| `C08-17-R1-ap-pool.txt` | na-08b R1 콘솔, 특권 EXEC | 실습 8-3(C8-17·C8-19의 끝 상태, 옵션 43 포함) |

`!`로 시작하는 첫 줄은 IOS가 주석으로 무시한다. `C08-17`은 옵션 43까지 한 번에 넣으므로, 옵션 43이 없을 때 조인하지 못하는 장면(화면 8-10)을 보려면 원고대로 한 줄씩 친다.

## na-08a 설정 창 입력값(실습 8-2)

| 장비 · 탭 | 칸 | 값 |
|---|---|---|
| WR1 · 인터넷·LAN | 연결 방식 | DHCP 자동(바꾸지 않음) |
| WR1 · 인터넷·LAN | LAN IP 주소 / 서브넷 마스크 | 10.20.10.1 / 255.255.255.0 |
| WR1 · 인터넷·LAN | DHCP 서버 사용 · 시작 주소 · 최대 사용자 수 · DNS 서버 | 켬 · 10.20.10.100 · 50 · 203.0.113.80 |
| WR1 · 인터넷·LAN | NAT 사용 | 켬 |
| WR1 · 무선 | 무선 사용 · SSID · SSID 숨김 | 켬 · NURIMARKET-OFFICE · 끔 |
| WR1 · 무선 | 채널 · 보안 · 암호(PSK) | 11 · WPA2-PSK · NuriOffice2026! |
| Laptop1, Laptop2 · 무선 | SSID · 보안 · 암호(PSK) → 「연결」 | NURIMARKET-OFFICE · WPA2-PSK · NuriOffice2026! |
| Laptop1, Laptop2, PC1 · 데스크톱 | IP 설정 → 「적용」 | DHCP |

입력 순서는 원고대로 Laptop1 → Laptop2 → PC1이다. 이 순서면 주소가 `.100`, `.101`, `.102`로 나간다.

## na-08b 설정 창 입력값(실습 8-3·8-4)

| 장비 · 탭 | 칸 | 값 |
|---|---|---|
| WLC1 · 컨트롤러 | 관리 인터페이스 IP 주소 / 마스크 / 게이트웨이 / VLAN | 10.20.100.5 / 255.255.255.0 / 10.20.100.1 / 100 |
| WLC1 · 컨트롤러 | RADIUS 인증 서버(서버 추가) | 10.20.100.10 · 1812 · Radius#Key1 |
| WLC1 · 인터페이스 | staff | VLAN 10 · 10.20.10.5 / 255.255.255.0 · 게이트웨이 10.20.10.1 · DHCP 서버 비움 |
| WLC1 · 인터페이스 | guest | VLAN 40 · 10.20.40.5 / 255.255.255.0 · 게이트웨이 10.20.40.1 · DHCP 서버 비움 |
| WLC1 · WLAN | ID 1 | 프로필 STAFF · SSID NURI-STAFF · WPA2-Enterprise · PSK 비움 · staff · 사용 켬 · 숨김 끔 |
| WLC1 · WLAN | ID 2 | 프로필 GUEST · SSID NURI-GUEST · WPA2-PSK · NuriGuest2026 · guest · 사용 켬 · 숨김 끔 |
| SRV · AAA | AAA 서버 사용 | 켬 |
| SRV · AAA | 클라이언트(추가) | WLC1 · 10.20.100.5 · Radius#Key1 · RADIUS |
| SRV · AAA | 사용자(추가) | kim / Kim#Pass1, lee / Lee#Pass2 (park은 넣지 않음) |
| STAFF-1 · 무선 | SSID · 보안 · 사용자 이름 · 암호 → 「연결」 | NURI-STAFF · WPA2-Enterprise · kim · Kim#Pass1 |
| STAFF-2 · 무선 | 같은 칸 | NURI-STAFF · WPA2-Enterprise · lee · Lee#Pass2 |
| GUEST-1 · 무선 | SSID · 보안 · 암호(PSK) → 「연결」 | NURI-GUEST · WPA2-PSK · NuriGuest2026 |
| STAFF-1, STAFF-2, GUEST-1 · 데스크톱 | IP 설정 → 「적용」 | DHCP |

LAP1·LAP2와 OLD-NB는 설정하지 않는다. 붙여 넣기 파일 두 개와 이 표의 값을 넣으면 두 랩 모두 채점 100%(na-08a 16/16, na-08b 18/18)가 되는 것을 2026-12-06에 확인했다.

## 저자용 실측 스크립트

`verify-na-08a.txt`, `verify-na-08b.txt`는 원고의 명령을 순서대로 넣는 `run_lab.mjs` 스크립트이다. `# C8-NN` 주석이 원고의 명령 ID와 대응한다. 설정 창 조작은 `@apply {정답 형식의 일부}` 줄로 넣었다. `@apply`는 이 장 작업 때 `run_lab.mjs`에 더한 지시이며 `labs/solutions`와 같은 형식의 값을 `tools/lab-kit.mjs`의 `applySolution`으로 적용한다. 설정 창의 「적용」이 부르는 `configureWireless`(무선), 데스크톱 탭의 DHCP 선택, 서버 「AAA」 탭과 같은 값을 넣는다. `@wlstate`는 LAP 조인·노트북 연결·실패 이유를 출력한다. 설정 창 상태 줄(「컨트롤러 주소를 찾지 못했습니다」 등)의 근거로 썼고 원고 출력 블록에는 없다.

```
PYTHONIOENCODING=utf-8 python content-pack/tools/check_outputs.py na-switching 08 --script examples/ch08/verify-na-08a.txt --script examples/ch08/verify-na-08b.txt
```

원고에 적은 출력 줄이 실제 출력에 없으면 그 줄을 보인다. 2026-12-06 기준 기대 출력 26개 구간 196줄, 불일치 0줄이다. 설정 창 화면(화면 8-2~8-5, 8-7, 8-8, 8-10~8-16)의 값은 run_lab이 찍지 않는다. 이 화면들은 `tools/shoot.py`의 `apply`·`solution` 지시로 찍었고 같은 상태를 `@wlstate`와 명령 출력으로 대조했다.

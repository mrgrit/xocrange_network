# 8장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 3d22508에서 실측했고, 마지막 대조는 95f8425에서 다시 했다(그 사이 커밋은 5~7장 원고와 도구뿐이라 src/·web/·labs/는 바뀌지 않았다). 작업 중 엔진 코드는 고치지 않았다.
- 원고의 모든 명령 블록(C8-01~C8-27)을 `examples/ch08/verify-na-08a.txt`·`verify-na-08b.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 26개 구간 196줄, 불일치 0줄.
- 채점: 원고 절차를 끝까지 따라 하면 na-08a 11항목 16/16, na-08b 13항목 18/18(모두 100%). 붙여 넣기 파일 두 개와 README 표의 설정 창 값만 넣어도 같은 점수가 나온다.
- 설정 창 조작의 실측 방법: 무선 공유기·WLC·경량 AP·노트북 무선·서버 AAA에는 콘솔이 없다. `tools/run_lab.mjs`에 지시 두 개를 더했다. `@apply {json}`은 정답 형식(labs/solutions)의 일부를 `tools/lab-kit.mjs`의 `applySolution`으로 넣는다. 설정 창 「적용」이 부르는 것과 같은 `configureWireless`·호스트 DHCP·서버 AAA 값이 들어간다. `@wlstate`는 LAP 조인(`조인 WLC1 (dhcp)`), 클라이언트 연결(SSID·AP·보안·채널·VLAN·사용자), 실패 이유(`security`, `psk`, `radius`, `reject`, `noip`, `nocontroller`)를 찍는다. 원고의 설정 창 상태 줄은 이 실패 이유를 `web/ui/wireless.js`의 문구 표와 맞춰 적었다. 기존 지시의 동작은 바꾸지 않았다.
- 화면 8-1~8-18은 `tools/shoot.py na-switching 08`(지시 `manuscript/shots/ch08.json`)로 찍고 하나씩 열어 원고와 대조했다. 설정 창 화면은 `apply`·`solution` 지시로 끝 상태를 만든 뒤 찍었고, 같은 상태를 `@wlstate`와 명령 출력으로 대조했다. shoot.py는 탭 줄이 숨은 창(경량 AP 「설정」)에서 탭 클릭을 건너뛰도록 고쳤다(탭이 보이면 예전과 같이 누른다).
- 화면 폭(픽셀, 배율 2): 창 화면 1520(8-2~8-5, 8-7, 8-8, 8-10, 8-12, 8-14, 8-16, 8-18), 1720(8-6, 8-11, 8-15), 1920(8-13, WLAN 표의 열이 많음), 캔버스 2368(8-1, 8-9, 8-17). 8-3·8-12~8-16은 처음 크기에서 아래가 잘려 창 크기를 다시 잡았다.
- 화면 8-8(공유기 「클라이언트」 탭)은 Laptop1·Laptop2만 DHCP로 둔 상태에서 찍었다. shoot.py가 상태를 export → load로 다시 불러오면 임대가 장비 순서대로 다시 나가서(결함 7) PC1까지 넣으면 원고의 순서와 주소가 달라진다.
- 도식 8-1~8-7을 렌더해 폭을 확인했다(674, 520, 908, 1462, 1474, 1396, 1152px, 모두 1550 이하). 도식 8-2·8-3·8-4·8-6은 처음 최대 2534px라 세로 배치·짧은 이름으로 다시 그렸다.
- 주요 실측값: na-08a WR1 WAN 203.0.113.2/29, 임대 순서 Laptop1 .100 → Laptop2 .101 → PC1 .102, 인터넷 서버 ping TTL 126, Laptop1 신호 61%, NEIGHBOR 42%, NEIGHBOR 실패 이유 `security`, 틀린 PSK `psk`, 채널 1로 바꾸면 `netsh wlan show interfaces`의 채널도 1. na-08b LAP 실패 순서 `noip` → `nocontroller` → 옵션 43 뒤 `조인 WLC1 (dhcp)`, LAP1 .11·LAP2 .12, AAA 설정 전 STAFF-1·OLD-NB `radius`, 설정 뒤 OLD-NB `reject`, STAFF-1 10.20.10.11·STAFF-2 .12·GUEST-1 10.20.40.11, 손님이 10.20.10.1에 ping 됨(ACL 필요), 공유 비밀을 틀리면 `radius`, 손님 WLAN을 staff에 매핑하면 10.20.10.13.
- 「결과가 다를 때」의 근거: SW1 Fa0/1을 access VLAN 100으로 두고 WLC 관리 VLAN을 0으로 하면 조인·인증은 되지만 클라이언트가 169.254.x(APIPA)를 받고 채점 14/18이 되는 것을 확인했다(원고 밖 실측).

## 대조한 근거

- 802.11 표준과 Wi-Fi 세대 이름, 2.4GHz 채널 중심 주파수(2407+5n MHz)와 1·6·11 비중첩: IEEE 802.11 WG https://www.ieee802.org/11/ , Cisco Meraki 채널 계획 https://documentation.meraki.com/MR/Wi-Fi_Basics_and_Best_Practices/Channel_Planning_Best_Practices
- WPA2-Personal(PSK 8~63자, CCMP)·Enterprise(802.1X/EAP): Wi-Fi Alliance https://www.wi-fi.org/discover-wi-fi/security
- RADIUS 포트 1812, NAS와 공유 비밀: RFC 2865 https://www.rfc-editor.org/rfc/rfc2865
- CAPWAP 제어 UDP 5246·데이터 UDP 5247, 발견·조인 순서: RFC 5415 https://www.rfc-editor.org/rfc/rfc5415 , 802.11 바인딩 RFC 5416 https://www.rfc-editor.org/rfc/rfc5416
- 표준 AC 발견 옵션 138(IPv4): RFC 5417 https://www.rfc-editor.org/rfc/rfc5417 . 옵션 43(벤더 정보) 형식: RFC 2132 https://www.rfc-editor.org/rfc/rfc2132
- Cisco 옵션 43 TLV(타입 f1, 길이 = 4×컨트롤러 수, 주소 16진): https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wireless-lan-wlan/97066-dhcp-option-43-00.html . 10.20.100.5 → `f104.0a14.6405`를 손으로 계산해 원고 예와 랩 정답이 같은 것을 확인했다.

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스의 「채점 상세에 보안 방식이 다르다는 항목이 뜬다」는 화면에서 볼 수 없다. 채점 대화 상자는 항목 이름과 점수만 보인다(결함 8). 원고는 NEIGHBOR 「무선」 탭의 상태 줄 「보안 방식이 다릅니다」로 바꿨다.
- LAP 채널은 사람이 고르지 않고 엔진이 이름 순서대로 1·6·11을 돌려 준다(LAP1 = 1, LAP2 = 6). 원고는 이 동작을 실측값으로 적고 실제 WLC의 RRM과 다르다고 8.7에 적었다.

## 확인이 필요한 사실(실제 장비와 다른 점)

- 간섭·신호 모델이 없다. 통신 거리는 캔버스 거리(기본 450)로만 정해지고 채널이 겹쳐도 성능이 바뀌지 않는다. 원고 8.2는 채널 계획을 개념으로만 설명하고 8.7에 적었다.
- 4-way 핸드셰이크·EAP 교환을 흉내 내지 않는다. 연결 성공·실패만 상태로 남는다.
- 공유 비밀이 틀리면 실제 RADIUS 서버는 요청을 버려 시간 초과가 나는 경우가 많다. 시뮬레이터도 「응답 없음」(`radius`)으로 처리해 방향은 같다. 실제 WLC의 로그 문구와는 다르다.
- 실제 WLC는 관리 인터페이스·동적 인터페이스를 GUI/CLI 양쪽으로 설정하고 AP 조인 뒤 펌웨어 확인 단계가 있다. 시뮬레이터는 설정 창만 있고 조인이 바로 된다.
- LAP 클라이언트의 BSSID가 LAP 유선 MAC과 같다(결함 4). 실제 BSSID는 무선 MAC에서 나온다.
- 8.6 본사 계획의 WLC 관리 주소(VLAN 99, 10.20.99.5)와 LAP 연결 포트(HQ-A1/A2 Fa0/20)는 이 장에서 제안한 값이다. 책 전체 주소 계획의 주인 확인이 필요하다. 직원 무선을 직원 VLAN 10에 둘지(시놉시스 열린 문제 3)는 정하지 않고 남겼다.

## 시놉시스(chapters/08-wireless.md)와 달라진 점

- 실습을 2개에서 4개로 나눴다(8-1·8-2는 na-08a, 8-3·8-4는 na-08b). 한 실습이 길어져서 공유기 구성 전후, LAP 조인과 WLAN 매핑을 나눴다.
- 화면을 4장에서 18장으로 늘렸다. 이 장은 설정 창이 중심이라 탭마다 한 장씩 넣었다. 도식은 학습 순서도를 포함해 7개.
- 표 번호가 시놉시스와 다르다(표 8-1~8-10).
- `option 43 ?` 도움말 화면은 넣지 않았다(결함 1). `show ip dhcp pool`은 제외 주소 수가 틀려(결함 2) `show ip dhcp binding`과 `show running-config | section dhcp`로 바꿨다.
- 손님 WLAN의 내부 접근 차단(ACL)은 이 장에서 다루지 않고 NB 6장과 NH 과정을 가리켰다.
- 8.6 본사 계획 값은 위 「확인이 필요한 사실」 참고.

## 발견한 엔진 결함

2026-12-07: 1·2는 엔진에서 고쳤다(engine-defects.md D-03·D-10). 원고에는 두 출력이 없어 바꿀 것이 없었다. 3~8은 UI·무선 항목이라 보류(B-23).


1. `option 43 ?` 도움말이 `ip  Global IP configuration subcommands`를 보인다(도움말 키 충돌). 재현: na-08b R1에서 `conf t` → `ip dhcp pool AP-POOL` → `option 43 ?`.
2. `show ip dhcp pool`의 `Excluded addresses`가 제외 주소 수가 아니라 `ip dhcp excluded-address` 문장 수(3)를 보인다. 재현: na-08b에서 C8-17까지 넣은 뒤 R1 `show ip dhcp pool`.
3. WR1 「인터넷·LAN」 탭에서 연결 방식이 DHCP 자동이면 읽기 전용 WAN 칸에 자리 표시 값(203.0.113.2 / 255.255.255.0 / 203.0.113.1 / 198.18.0.53)이 회색으로 보여 실제 값처럼 읽힌다. 마스크는 실제 /29와 다르다. 실제 값은 칸 아래 「현재 WAN 주소: 203.0.113.2/29」 줄에만 있다. 재현: na-08a WR1 창 → 「인터넷·LAN」(화면 8-3).
4. LAP를 거쳐 연결한 클라이언트의 BSSID가 LAP 유선 Gi0 MAC(00:a2:23:cc:5c:01)과 같다. 재현: na-08b 정답 적용 → STAFF-1 `netsh wlan show interfaces`.
5. `ipconfig /all`에 IPv6 없이도 `DNS Servers : ::` 줄이 나온다. 재현: na-08a Laptop1 DHCP 뒤 `ipconfig /all`.
6. `netsh wlan show interfaces`의 연결 끊김 상태가 `Radio status` 한 줄뿐이고, 연결 상태의 `Radio type`과 속도 값은 고정이다. 재현: na-08a 처음 상태 Laptop1에서 실행.
7. 내보내기 → 불러오기(`netsim.load(netsim.export())`)를 하면 DHCP 임대가 장비 순서대로 다시 나간다(PC1이 먼저 .100을 받음). 재현: na-08a에서 Laptop1 → Laptop2 → PC1 순서로 DHCP를 받은 뒤 브라우저 콘솔에서 `netsim.load(netsim.export())` → WR1 「클라이언트」 탭.
8. 채점 대화 상자에 항목별 상세 문구가 없다. 실패 항목도 이름과 점수만 보여 학습자가 무엇이 틀렸는지 알 수 없다. 재현: na-08a 처음 상태에서 「채점」.

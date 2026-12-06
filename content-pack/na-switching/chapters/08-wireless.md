# 8장. 무선 LAN: 공유기에서 컨트롤러까지

- 팩: NA 네트워크 기초와 스위칭 · 장 8 / 전체 10
- 선수: NA 1~5장(트렁크와 하위 인터페이스를 쓴다)
- 시나리오: 누리마켓 n1 진행. 창업 때 쓰던 무선 공유기 한 대(SOHO)를 정리하고, 본사에 무선 LAN 컨트롤러와 경량 AP를 들여 직원 무선(WPA2-Enterprise)과 손님 무선(VLAN 40, WPA2-PSK)을 나눈다
- 분량 목표: 교재 약 32쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(na-08a-wireless-soho), 검증+(na-08b-wlc-enterprise), 엔진 있음(test/wireless.test.js 전체) — 새 랩 없음

## 장의 질문
케이블 없이 붙는 노트북을 유선 LAN의 어느 VLAN에 어떤 인증으로 넣을지, 공유기 한 대일 때와 AP가 여러 대일 때 각각 어떻게 구성하는가?

## 학습 목표
1. 무선 클라이언트·AP·SSID·채널의 관계를 설명하고, AP가 무선 프레임을 유선 LAN으로 잇는 2계층 장비라는 것을 말한다.
2. 무선 공유기에서 SSID·보안·채널과 LAN 주소를 설정하고, 노트북을 연결해 `netsh wlan show interfaces`로 확인한다.
3. WPA2-PSK와 WPA2-Enterprise의 차이를 인증 주체(공유 암호, 사용자별 인증 서버) 기준으로 설명한다.
4. 경량 AP가 DHCP 옵션 43으로 WLC를 찾아 조인하는 과정을 설명하고, WLAN → 동적 인터페이스 → VLAN 대응을 설정한다.
5. 연결이 안 되는 노트북의 원인(SSID 범위, 보안 종류, 암호, 인증 거부)을 설정 창과 명령으로 찾는다.

## 새로 설명하는 개념
- 802.11: 무선 LAN 표준군, AP와 클라이언트, AP가 무선과 유선 사이를 잇는 브리지라는 것, 2.4GHz·5GHz 대역까지. 변조·프레임 형식은 다루지 않는다.
- SSID: 무선 네트워크 이름, 방송과 숨김, 한 AP가 여러 SSID를 낼 수 있다는 것.
- 채널: 대역 안의 주파수 구간, 2.4GHz에서 겹치지 않는 1·6·11, 이웃 AP와 채널을 달리하는 이유. 시뮬레이터는 채널 값만 있고 간섭이 없어 설명 위주(열린 문제 2).
- WPA2-PSK·WPA2-Enterprise: 공유 암호 방식과 사용자별 인증 방식, Enterprise에서 AP·WLC가 인증 서버(RADIUS)에 묻는다는 역할 구분까지. RADIUS 프로토콜과 AAA는 NH 5장, 802.1X·EAP는 NH 7장(열린 문제 1).
- WLC와 경량 AP: AP 설정을 컨트롤러 한 곳에서 관리하는 구조, 경량 AP(LAP)와 독립형 AP의 차이, WLAN·동적 인터페이스·관리 인터페이스.
- CAPWAP: LAP와 WLC 사이 제어(UDP 5246)·데이터(UDP 5247) 터널, WLC를 찾는 방법(같은 서브넷 방송, DHCP 옵션 43, 정적 지정)과 옵션 43의 TLV 형식(`f1` + 길이 + 주소).

## 준비와 완료 기준
- 준비: 랩 `na-08a-wireless-soho`, 랩 `na-08b-wlc-enterprise`.
- 완료 기준: 노트북이 의도한 SSID·보안으로 붙고 의도한 서브넷 주소를 받으며, 인증하지 못한 장치는 붙지 않고, 두 랩 채점 100%.

## 절 구성
### 8.1 무선 LAN의 구성 요소
노트북과 공유기가 놓인 캔버스에서 노트북의 무선 포트(Wireless0)에는 케이블이 없다는 것을 먼저 보인다. AP가 무선 클라이언트의 프레임을 받아 유선 LAN에 2계층으로 넘긴다는 것을 4장의 VLAN·트렁크와 이어 정의하고, SSID가 무선 네트워크 이름이라는 것을 설정 창의 SSID 칸으로 확인한다. 802.11 표준군과 대역 두 개를 표로 정리한다.
- 핵심 개념: 802.11, AP, 무선 클라이언트, SSID
- 확인 명령: `netsh wlan show networks`(노트북)
- 그림 후보: 도식 8-1 무선 클라이언트–AP–유선 LAN, 화면 8-1 노트북 장비 창의 무선 설정

### 8.2 채널과 신호 범위
2.4GHz 대역에서 채널이 서로 겹치는 이유와 1·6·11만 겹치지 않는다는 것을 그림으로 설명한다. 공유기 설정 창의 채널 칸을 바꿔 노트북의 `netsh wlan show interfaces`에 Channel이 따라 바뀌는 것을 확인한다. 시뮬레이터는 캔버스 거리로 신호 범위를 정하고 채널 간섭을 계산하지 않는다는 것을 밝혀 둔다.
- 핵심 개념: 채널, 겹치지 않는 채널, 신호 범위
- 확인 명령: `netsh wlan show interfaces`
- 그림 후보: 도식 8-2 2.4GHz 채널 겹침, 화면 8-2 Channel 칸이 보이는 `netsh wlan show interfaces`

### 8.3 무선 보안: 공유 암호와 사용자 인증
보안 없음, WPA2-PSK, WPA2-Enterprise 세 가지를 누가 접속을 허락하는가로 비교한다. PSK는 같은 암호를 아는 모든 기기가 붙고 퇴사자가 생기면 모두의 암호를 바꿔야 하며, Enterprise는 사용자마다 계정을 인증 서버에 묻는다는 차이를 적는다. 보안 없는 프로필의 이웃 노트북이 같은 SSID에 붙지 못하는 것과 그 이유("security type differs")를 설정 창과 채점 상세로 확인한다.
- 핵심 개념: WPA2-PSK, WPA2-Enterprise, 인증 서버, 공유 암호
- 확인 명령: `netsh wlan show interfaces`의 Authentication 칸
- 그림 후보: 표 8-1 보안 방식 비교, 도식 8-3 Enterprise 인증에서 클라이언트–AP/WLC–인증 서버

### 8.4 무선 공유기(SOHO)
공유기 한 대가 AP, 스위치(LAN 포트), 라우터(WAN 포트) 역할을 겸한다는 것을 포트 이름(Internet0, Ethernet1~4)으로 보인다. WAN을 DHCP로 두고 LAN 주소·DHCP 범위·DNS·무선을 설정 창에서 차례로 바꾼다. 공유기 안의 DHCP 서버와 주소 변환은 "공유기가 사설 주소를 나눠 주고 바깥으로 나갈 때 공인 주소 하나로 바꿔 준다"까지만 설명하고 NB 4·5장으로 넘긴다(열린 문제 1).
- 핵심 개념: SOHO 공유기, WAN·LAN 포트, 내장 DHCP 범위
- 확인 명령: `ipconfig /all`(노트북), 공유기 설정 창 "클라이언트" 탭
- 그림 후보: 화면 8-3 공유기 설정 창 무선 탭, 도식 8-4 공유기 안의 세 역할

### 8.5 컨트롤러와 경량 AP
AP가 여러 대면 설정을 한 곳에서 하려고 WLC를 둔다는 것에서 LAP와 CAPWAP를 정의한다. LAP가 DHCP로 주소를 받을 때 옵션 43에 WLC 관리 주소가 들어 있어야 다른 서브넷의 WLC를 찾는다는 것을 설명하고, `option 43 hex f104.0a14.6405`를 유형·길이·주소로 쪼개 읽는다. WLAN(SSID) → 동적 인터페이스 → VLAN 대응을 표로 만들고, WLC와 스위치 사이가 트렁크여야 하는 이유를 4장과 잇는다. WLC 설정 창의 "AP·클라이언트" 탭에서 조인 상태를 확인한다.
- 핵심 개념: WLC, LAP, CAPWAP, DHCP 옵션 43, WLAN, 동적 인터페이스
- 확인 명령: WLC 설정 창 "AP·클라이언트" 탭, `show running-config`(R1의 DHCP 풀 줄)
- 그림 후보: 도식 8-5 LAP 조인 순서(DHCP → 옵션 43 → CAPWAP), 표 8-2 WLAN–인터페이스–VLAN 대응, 화면 8-4 WLC 조인 목록

### 8.6 누리마켓 본사 무선 계획
손님 무선은 VLAN 40(`10.20.40.0/24`)에 WPA2-PSK, 직원 무선은 사용자 인증(WPA2-Enterprise)으로 나눈다는 계획을 정리한다. AP는 층마다 한 대씩 `HQ-A1`·`HQ-A2`에, WLC는 `HQ-D1`에 붙이는 배치안을 그린다. 직원 무선을 어느 VLAN에 둘지는 주소 계획에 없어 소유자 결정으로 남긴다(열린 문제 3).
- 핵심 개념: 무선 VLAN 분리, 손님망
- 확인 명령: 없음
- 그림 후보: 도식 8-6 누리마켓 n1 무선 배치안(코드 생성)

## 실습
### 실습 8-1 무선 공유기 WPA2-PSK와 DHCP (약 30분) — 랩 `na-08a-wireless-soho`
- 상황: 갓 창업한 누리마켓 사무실(평면망 `10.20.10.0/24`)에 들인 공유기 WR1이 공장 초기값(SSID Default, 보안 없음)이다. 노트북 두 대는 무선, PC1은 유선으로 붙는다.
- 하는 일: WR1 설정 창에서 WAN DHCP 유지 → LAN `10.20.10.1/24` → DHCP 시작 `.100`, 사용자 수, DNS → NAT 켬 → SSID NURIMARKET-OFFICE, WPA2-PSK, 채널 11 → Laptop1·Laptop2 무선 프로필과 DHCP → PC1 DHCP.
- 확인: 노트북 `netsh wlan show interfaces`(connected, WPA2-Personal, Channel 11), `ipconfig /all`, `ping www.nurimarket.example`, WR1 "클라이언트" 탭에서 NEIGHBOR가 없는지.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(na-08a-wireless-soho; test/wireless.test.js 다른 정답 100%와 핵심 설정 누락 실패)

### 실습 8-2 WLC와 경량 AP, 직원 WPA2-Enterprise·손님 WPA2-PSK (약 50분) — 랩 `na-08b-wlc-enterprise`
- 상황: 누리마켓 본사에 WLC1과 LAP1·LAP2를 설치한다. AP는 관리 VLAN 99, WLC는 서버 VLAN 100에 있다. 직원 무선은 VLAN 10(영업), 손님 무선은 VLAN 40으로 나간다.
- 하는 일: SW1 Fa0/1을 트렁크(VLAN 10·40·100) → R1에 AP용 DHCP 풀과 옵션 43 → WLC1 관리 인터페이스·동적 인터페이스 staff·guest → RADIUS 서버 등록 → WLAN NURI-STAFF(Enterprise, staff)·NURI-GUEST(PSK, guest) → SRV의 인증 서비스에 WLC1과 사용자 kim·lee 등록 → 노트북 세 대 연결과 DHCP.
- 확인: WLC1 "AP·클라이언트" 탭, STAFF-1 `netsh wlan show interfaces`(WPA2-Enterprise)와 `ipconfig`, STAFF-2 → SRV, GUEST-1 → WEB ping, OLD-NB 미연결.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(na-08b-wlc-enterprise; test/wireless.test.js 다른 정답(native VLAN 10 무태그 관리)과 누락 실패 시험)

## 채점
- na-08a-wireless-soho: `wireless`(WR1 SSID·보안·채널 11, Laptop1·Laptop2가 WR1의 NURIMARKET-OFFICE에 WPA2-PSK로 연결, NEIGHBOR expect:false), `hostIp`(노트북·PC1 DHCP `10.20.10.0/24`), `show`(Laptop1 `ipconfig` 주소가 `.100` 이후, `ping www.nurimarket.example` 응답), `ping`(Laptop2·PC1 → WEB).
- na-08b-wlc-enterprise: `wireless`(LAP1·LAP2가 WLC1에 조인, WLAN NURI-STAFF wpa2-ent VLAN 10·NURI-GUEST wpa2-psk VLAN 40, STAFF-1은 LAP1·STAFF-2는 LAP2 경유 연결, GUEST-1 연결, OLD-NB expect:false), `config`(R1 DHCP 풀의 `option 43 hex`), `hostIp`(STAFF-1 DHCP VLAN 10, GUEST-1 DHCP VLAN 40), `ping`(STAFF-2 → SRV, GUEST-1 → WEB).

## 영상
- 강의편(약 10분): 훅 — 퇴사한 직원 노트북이 아직도 사무실 와이파이에 붙어 있다면?(15초) → AP가 무선과 유선을 잇는 도식 → 채널 겹침 그림 → PSK와 Enterprise 비교 → 공유기 안의 세 역할 → LAP 조인 순서 도식과 옵션 43 쪼개 읽기 → WLAN–VLAN 대응 → 훅 답(Enterprise면 계정만 지우면 된다) → 정리와 다음 편(IPv6) 예고
- 실습편(약 10분): 랩 `na-08b-wlc-enterprise` 초기화 → WLC1 "AP·클라이언트" 탭에서 LAP가 조인하지 않은 것 확인 → 옵션 43 없이 풀만 만들어 여전히 실패 → 옵션 43 TLV를 계산해 추가, 조인 성공 → WLAN·RADIUS 설정 → OLD-NB가 거부되는 것까지 확인 → 채점 100% → `na-08a`는 `netsh wlan show interfaces` 결과만 보임

## 실제 장비와의 차이
- 무선 장비(공유기·AP·WLC·LAP)는 설정 창으로만 구성한다. 실제 WLC의 CLI와 웹 화면은 없다(SERIES.md 3절, content-pack-estimate.md 4절 "무선 장비 CLI").
- 채널은 값만 저장하고 간섭·겹침을 계산하지 않는다. 신호 범위는 캔버스 거리(기본 450, src/wireless/config.js 12행)로 정한다.
- CAPWAP 데이터 터널을 홉마다 따라가지 않는다. 조인 조건으로 UDP 5246·5247 도달만 확인한다(src/engine/wireless.js 10~11·204~205행).
- WPA2 4단계 핸드셰이크와 EAP 교환은 없다. Enterprise 인증은 RADIUS 요청이 망을 지나 서버에 닿는지와 계정 일치로 정한다(src/engine/wireless.js 머리 주석, grader/wireless.js REASON 표).
- 시뮬레이션 모드는 802.11 프레임을 기록하지 않는다(src/engine/trace.js에 무선 구간 없음). RADIUS는 UDP로 기록된다(docs/sim-mode.md).

## 확인 문제 후보
- 2.4GHz에서 이웃 AP 세 대의 채널을 정하라. 왜 1·6·11인가?
- 퇴사자가 생겼을 때 WPA2-PSK와 WPA2-Enterprise에서 각각 해야 할 일은?
- `option 43 hex f104.0a14.6405`가 가리키는 WLC 주소는? WLC가 `10.20.100.20`이면 값은?
- 노트북이 NURI-GUEST에 붙었는데 `10.20.10.x` 주소를 받았다. 어느 대응이 잘못되었는가?
- WLC와 스위치 사이 포트를 액세스 포트로 두면 어떤 WLAN이 동작하지 않는가?

## 참고 자료
- [1] IEEE 802.11 Wireless LAN Working Group. https://www.ieee802.org/11/
- [2] RFC 5415 Control And Provisioning of Wireless Access Points (CAPWAP) Protocol Specification. https://www.rfc-editor.org/rfc/rfc5415
- [3] RFC 5416 CAPWAP Protocol Binding for IEEE 802.11. https://www.rfc-editor.org/rfc/rfc5416
- [4] RFC 2132 DHCP Options and BOOTP Vendor Extensions(옵션 43). https://www.rfc-editor.org/rfc/rfc2132
- [5] RFC 2865 Remote Authentication Dial In User Service (RADIUS). https://www.rfc-editor.org/rfc/rfc2865
- [6] Cisco, "Configure DHCP Option 43 for Lightweight Access Points" 기술 문서 (원고 쓸 때 URL 확인)

## 열린 문제
1. 개념 순서 충돌: `na-08a`는 공유기 DHCP 범위·NAT(NB 4·5장), `na-08b`은 IOS DHCP 풀과 `option 43`(NB 4장), RADIUS 서버 등록(NH 5장)을 요구한다. 이 장에서는 "실습에 필요한 만큼"만 설명하고 각 장에서 자세히 다룰지, 무선 장을 NB 뒤로 옮길지 소유자가 정한다. 개념 색인의 "WPA2-Enterprise"(NA 8)와 "802.1X, WPA2-Enterprise"(NH 7)도 겹친다.
2. 엔진 빈 곳: 채널 간섭·겹침, 무선 장비 CLI가 없다(content-pack-estimate.md 4절 우선순위 3). 8.2절 채널 설명은 그림 위주가 된다.
3. 시나리오: SERIES.md 5절 VLAN 계획에 손님 무선(40)만 있고 직원 무선 VLAN이 없다. 직원 무선을 부서 VLAN에 넣을지, 새 VLAN을 둘지 정해야 10장 종합 평가를 쓸 수 있다.
4. 새 랩 없음: 목표 24개 배분에서 이 장은 보유 2개로 둔다. 10장 종합 평가 2번이 누리마켓 무선(WLC·LAP)을 다시 구성한다.

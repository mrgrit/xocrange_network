# E-03. 무선 LAN 통합

- 팩: NE 기능경기 IT네트워크시스템 4과제 실전 · 과제 3 / 전체 12
- 전제 팩: NA 4·5·8, NB 4·6, NH 7 권장(WPA2-Enterprise·손님망 격리)
- 시나리오: 없음(과제 문서 형식)
- 분량 목표: 풀이집 약 24쪽 · 과제 풀이 영상 1편(약 15분)
- 과제 시간: 4시간
- 엔진: 엔진 있음 — `test/wireless.test.js` "SOHO router: WPA2-PSK association, DHCP, NAT …", "autonomous AP: two SSIDs on two VLANs over an 802.1Q trunk, WPA2-Enterprise with RADIUS", "lightweight AP: discovery by option 43, static controller, broadcast; CAPWAP blocked by an ACL", 검증(na-08a-wireless-soho), 검증(na-08b-wlc-enterprise), 검증+(ne-e03-wireless). 빈 곳: IOS DHCP 풀의 `network <주소> /<길이>` 형식을 받지 않음(마스크 형식만). 서버 DHCP 풀의 옵션 43(WLC 주소)은 서버 화면 WLC 칸·`setServer` 풀의 `wlc`로 넣을 수 있다. 랩은 MLS1 IOS 풀의 `option 43 hex`를 채점한다
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 과제가 묻는 실무 역량
소형 매장의 무선 공유기, 회의실의 단독 AP, 본사의 컨트롤러 기반 무선을 한 망에서 SSID·VLAN·인증·주소 할당이 서로 맞게 짜는 능력.

## 학습 목표
1. 무선 공유기에 SSID·WPA2-PSK·DHCP 범위·NAT를 설정하고 노트북을 붙인다.
2. 단독 AP에 SSID 두 개를 VLAN 두 개로 내리고 스위치 트렁크와 맞춘다.
3. 경량 AP를 DHCP 컨트롤러 주소로 WLC에 붙이고 WLAN을 VLAN에 매핑한다.
4. RADIUS 서버로 WPA2-Enterprise 인증을 하고 손님 WLAN을 ACL로 내부와 격리한다.
5. 무선 단말의 연결·주소·도달을 단말 쪽 명령으로 확인한다.

## 새로 설명하는 개념
- 없음. 무선 설정 화면 조작이 많아 풀이집은 화면 캡처 위주로 쓴다(SERIES.md 3절).

## 준비와 완료 기준
- 준비: 랩 `ne-e03-wireless`. EDGE(인터넷·PAT), MLS1의 VLAN·SVI·라우팅, MLS1–SW1·SW2 트렁크, 서버 주소는 구성되어 있다. 퇴직자 노트북 OUT-NB는 수정 금지.
- 완료 기준: 매장·회의실·본사 노트북이 각자 SSID에 붙어 정해진 VLAN 주소를 받고, 직원은 내부 서버에, 손님은 인터넷에만 닿는다. LAP 두 대가 WLC에 붙어 있다. 채점 100%.

## 과제 구성
- 토폴로지(19대): INET·ISP·EDGE, MLS1, SW1(LAP 2대)·SW2(회의실 AP1), WLC1, SRV1(DHCP·RADIUS), 매장 WR-SHOP과 SHOP-PC·SHOP-NB, 본사 노트북 STAFF-NB·GUEST-NB·CONF-NB·BOARD-NB·OUT-NB. 주소는 대회형: 본사 172.16.v.0/24(VLAN 10 STAFF, 20 GUEST, 30 CONF, 99 AP-MGMT, 100 SERVER), EDGE–MLS1 10.1.1.0/30, ISP 쪽 203.0.113.0/30·.4/30, 매장 LAN 192.168.10.0/24, INET 198.51.100.100(웹·DNS `www.ws.example`).
- 요구사항 요지: 매장 공유기(WAN 정적, LAN·DHCP 범위 .50부터 30개·DNS, NAT, SSID WS-SHOP WPA2-PSK 채널 1), 회의실 AP1(관리 주소 정적, WS-CONF WPA2-Enterprise → VLAN 30, 숨긴 WS-BOARD WPA2-PSK → VLAN 10), SW2 AP 포트 트렁크(native 99, 허용 10,30,99)·MLS1 WLC 포트 트렁크(허용 10,20,100)·SW1 LAP access 포트, MLS1 AP 풀(옵션 43, 제외 범위), WLC1 관리·동적 인터페이스와 WLAN 두 개(WS-STAFF Enterprise → VLAN 10, WS-GUEST PSK → VLAN 20), SRV1 DHCP 풀 세 개와 MLS1 릴레이, RADIUS 클라이언트(WLC1·AP1)와 사용자(퇴직자 제외), 손님 VLAN → 172.16.0.0/16 차단 확장 ACL(MLS1 VLAN 20 SVI in), 스위치 저장.

## 과제 읽기
무선 요구를 "SSID → 보안 → VLAN → 주소 풀 → 도달 범위" 한 줄씩으로 바꿔 표를 만든다. 유선 쪽 준비(트렁크 허용 목록, SVI, DHCP 풀, RADIUS 서버 항목)를 무선 설정보다 먼저 해야 한다는 의존을 표시한다. 화면 설정이므로 항목 이름을 대회 환경과 대조할 목록을 따로 둔다.

## 설계(주소·VLAN·경로 표)
- SSID 표: SSID, 장비, 보안, VLAN, 숨김 여부.
- VLAN·주소 표: 직원·손님·AP 관리·서버 VLAN과 서브넷, 게이트웨이, DHCP 풀(AP 풀에는 컨트롤러 주소).
- RADIUS 표: 클라이언트(WLC·AP 주소)와 공유 키, 사용자 계정.

## 풀이 단계

| 순서 | 영역 | 시간 | 하는 일 |
|---|---|---|---|
| 1 | 과제 읽기·설계표 | 20분 | SSID 표, VLAN·주소 표, RADIUS 표 |
| 2 | 유선 준비 | 45분 | VLAN·트렁크, SVI, DHCP 풀·릴레이, RADIUS 서버 |
| 3 | 매장 공유기 | 25분 | SSID·PSK·DHCP·WAN, 노트북 연결 |
| 4 | 회의실 AP | 35분 | SSID 두 개·VLAN, Enterprise, 트렁크 |
| 5 | WLC·LAP | 50분 | 관리 주소, LAP 가입, WLAN 두 개, 매핑 |
| 6 | 손님 격리 | 20분 | ACL 위치와 방향 |
| 7 | 자가 채점·저장 | 30분 | 단말별 연결·주소·도달, 저장 |
| 8 | 예비 | 15분 | |

## 자가 채점
노트북 `netsh wlan show interfaces`(SSID·AP), `ipconfig`(VLAN 서브넷), 직원 노트북 → 내부 서버 `ping`, 손님 노트북 → 내부 `ping` 실패와 INET `curl` 성공, WLC 화면의 AP 목록 2대와 WLAN별 연결 수, 회의실 AP 화면의 SSID·VLAN, 스위치 `show interfaces trunk`.

## 해설 요점
- LAP는 주소를 받아야 컨트롤러를 찾는다. AP 풀에 컨트롤러 주소가 없으면 같은 L2에 WLC가 있을 때만 붙는다(엔진의 탐색 순서: 정적 → DHCP → 방송, `src/engine/wireless.js:185-197`).
- 단독 AP의 SSID별 VLAN은 스위치 트렁크 허용 목록과 native VLAN이 맞아야 한다.
- WPA2-Enterprise는 RADIUS 서버에 장비(클라이언트) 항목과 사용자 계정이 모두 있어야 한다.
- CAPWAP을 막는 ACL이 경로에 있으면 LAP가 붙지 않는다(`test/wireless.test.js` "CAPWAP blocked by an ACL").

## 실습
### 과제 E-03 (240분) — 검증+(ne-e03-wireless)
- 상황: 본사·회의실·매장 무선을 한 번에 정비한다.
- 하는 일: 위 풀이 단계 1~8.
- 확인: 자가 채점표 전 항목.
- 원상복구: 랩 다시 불러오기.

## 채점
- 검사 46개, 100점, 다섯 영역: 1. 유선 스위칭 18(`vlan` LAP 포트, `trunk` 3건, `show interfaces trunk` native 99, `config` 허용 목록 2건, `saved` 3건), 2. 매장 무선 공유기 16(`wireless` SSID·보안·채널, `wireless` 노트북 연결, `hostIp` 무선·유선, `show ipconfig` DHCP 범위, `show` 이름 ping, `ping` INET), 3. 회의실 AP 18(`wireless` SSID·VLAN·숨김 2건, 단말 연결 2건, `hostIp` 2건, `ping` AP 관리 주소·서버), 4. WLC와 경량 AP 24(`wireless` LAP 가입 2건, `config` 옵션 43, `wireless` WLAN·VLAN 2건, 단말 연결 2건, `hostIp` 2건, `ping` 서버), 5. 서비스와 손님 격리 24(`show ipconfig` 서버 풀 범위, `config` 릴레이·제외 범위·ACL 위치, `wireless` 퇴직자 연결 실패, `show` 이름 ping 2건, `tcp` INET 80 2건, `ping` expect false 손님 → 서버·회의실).

## 영상
- 과제 풀이편(약 15분): 훅 — LAP 두 대가 영영 컨트롤러를 못 찾는 WLC 화면 → SSID 표로 과제 정리 → 유선 준비 먼저 → 매장 공유기 빠르게 → 회의실 AP에서 트렁크 허용 목록을 빠뜨린 실패와 해결 → AP 풀 컨트롤러 주소로 LAP 가입 → 손님 격리 짝 시험 → 채점 결과 → 다음 과제(IP 전화) 예고.

## 실제 장비와의 차이
- 무선 장비는 화면 설정만 있다(SERIES.md 3절). 대회 환경의 무선 장비 CLI는 연습할 수 없다.
- 채널 간섭과 신호 세기 모델이 없고 거리 범위만 있다(`test/wireless.test.js` "association: nearest AP, range, hidden SSID, MAC filter").
- WPA2-Enterprise는 사용자·암호를 RADIUS로 확인한다(`src/engine/wireless.js:309`). EAP 방식(PEAP 등)을 고르는 항목은 없다.

## 확인 문제 후보
- LAP가 WLC에 붙지 않는다. 확인할 세 가지를 탐색 순서대로 쓴다.
- 회의실 AP의 둘째 SSID 단말이 주소를 못 받는다. 스위치에서 볼 출력은?
- 손님 격리 ACL을 어느 장비 어느 인터페이스에 거는 것이 좋은가?
- WPA2-PSK와 WPA2-Enterprise의 인증 주체를 비교한다.

## 참고 자료
- [1] RFC 5415, Control And Provisioning of Wireless Access Points (CAPWAP) Protocol Specification. https://www.rfc-editor.org/rfc/rfc5415
- [2] RFC 2865, Remote Authentication Dial In User Service (RADIUS). https://www.rfc-editor.org/rfc/rfc2865
- [3] IEEE 802.11, Wireless LAN Medium Access Control and Physical Layer Specifications (원고 쓸 때 URL 확인)
- [4] IEEE 802.1X, Port-Based Network Access Control (원고 쓸 때 URL 확인)

## 열린 문제
1. 무선 장비 CLI와 채널 간섭은 엔진 빈 곳(`docs/content-pack-estimate.md` 4절 우선 3).
2. PEAP 등 EAP 방식 선택은 범위 밖(2026-12-06 결정). 풀이집 머리말에 대회 범위와의 차이로만 적는다.

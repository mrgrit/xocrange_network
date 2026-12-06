# 4장. 서비스 구축

- 팩: ND 캠퍼스망 설계·구축 · 장 4 / 전체 5
- 선수: 3장, NB 4(DHCP·릴레이), NB 5(NAT·PAT), NA 8(WLC·경량 AP, 가지 실습)
- 시나리오: L3가 끝난 물류센터 → 서버 SRV1이 DHCP·DNS·NTP·Syslog를 맡고, EDGE가 인터넷과 웹 포트 포워딩을 연다. 창고 스캐너가 무선으로 붙는다
- 분량 목표: 교재 약 32쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nd-04a-services) — 오답 6종(CORE2 릴레이 누락, DNS 레코드 없음, 포트 포워딩 없음, ACC2 Syslog 누락, EDGE NTP 누락, SRV1 NTP 꺼짐). 가지 실습은 엔진 있음(`test/wireless.test.js` "lightweight AP: discovery by option 43, static controller, broadcast …", 서버 DHCP 풀의 `wlc` 칸 `src/engine/wireless.js:173-183`, 검증(na-08b-wlc-enterprise)) / 검증+(nd-04b-wireless) — `test/labs-ndnf.test.js`에 다른 정답(STP priority 값, 다른 풀·인터페이스 이름, 점 없는 옵션 43)과 오답 4종(CORE2 passive 누락, 옵션 43 누락, ACC3 업링크에 VLAN 40 누락, SC-2 PSK 틀림)
- 기준 커밋: 54ab2e9 (시놉시스 작성 시점)

## 장의 질문
단말이 전원을 켜는 순간부터 주소·이름·인터넷·시각·로그가 자동으로 맞춰지게 하려면 어떤 서비스를 어디에 두고, 망 장비는 무엇을 해 주어야 하는가?

## 학습 목표
1. 서버 한 대에 DHCP 풀을 만들고, 두 코어 모두에 릴레이를 거는 이유를 HSRP Active 변화와 연결해 설명한다.
2. DNS A 레코드로 사내 이름을 해석하게 하고 PC에서 이름으로 `ping`해 확인한다.
3. EDGE에 정적 기본 경로를 두고 OSPF로 전파해 코어에 `O*E2`로 들어오는 것을 읽는다.
4. PAT와 정적 PAT(포트 포워딩)를 구분해 설정하고 `show ip nat translations`로 두 종류의 항목을 확인한다.
5. 망 장비 여섯 대를 한 NTP 서버에 맞추고 로그를 Syslog 서버로 보낸다.

## 새로 설명하는 개념
- 서버 집중 배치와 이중 릴레이: 서비스를 서버 VLAN에 모으고, 게이트웨이가 어느 코어로 넘어가도 요청이 전달되게 두 코어의 SVI에 같은 `ip helper-address`를 거는 설계. 릴레이 동작은 NB 4.
- OSPF 기본 경로 전파: `default-information originate`가 정적 기본 경로를 외부 경로(E2)로 광고하는 것과 라우팅 표의 `O*E2` 표기.
- 정적 PAT(포트 포워딩): 공인 주소 하나의 TCP 80을 내부 웹 서버의 TCP 80으로 고정 연결하는 변환. PAT와 같은 표에 다른 모양의 항목으로 나온다는 것까지. NAT 기본은 NB 5.
- NTP와 Syslog 개요: 계층(stratum), 동기 상태 읽기, 로그 심각도 0~7과 trap 수준, 타임스탬프 형식. 개념 색인상 처음 설명은 NF 4이므로 여기서는 이 장 설정에 필요한 만큼만 쓴다(열린 문제 1).
- 무선 스캐너 VLAN: 창고 단말을 WLC의 WLAN에서 별도 VLAN으로 내리는 설계. WLC·경량 AP 동작은 NA 8.

## 준비와 완료 기준
- 준비: 랩 `nd-04a-services`(3장 정답 상태, PC 네 대는 아직 고정 주소), 새 랩 `nd-04b-wireless`.
- 완료 기준: PC들이 .101부터 주소를 받고 게이트웨이가 가상 주소 .1이며, PC에서 www.campus.nurimarket.example과 INET(203.0.113.200)으로 `ping`, INET에서 203.0.113.2:80으로 WEB 접속, 여섯 장비의 `show ntp status`가 10.80.100.10에 동기. 스캐너가 무선으로 VLAN 40 주소를 받아 SRV1에 닿는다. 두 랩 채점 100%.

## 절 구성
### 4.1 DHCP 서버와 이중 릴레이
SRV1 설정 화면에서 DHCP 서비스에 OFFICE·WAREHOUSE 풀(게이트웨이 .1, DNS 10.80.100.10, 시작 .101, 최대 100)을 만든다. CORE1·CORE2의 SVI 10·20에 릴레이를 걸고 PC를 DHCP로 바꾼 뒤 `ipconfig /all`의 DHCP Servers·Default Gateway 칸을 읽는다. 한 코어에만 릴레이를 건 상태에서 그 코어의 SVI를 내리면 `ipconfig /renew`가 실패하는 것을 보이고, 3장 장애 시험과 연결해 두 코어 모두에 거는 이유를 설명한다.
- 핵심 개념: 서버 DHCP 풀, ip helper-address, 이중 릴레이
- 확인 명령: PC `ipconfig /all`, `ipconfig /renew`
- 그림 후보: 화면 4-1 SRV1 DHCP 풀 설정 화면, 도식 4-1 DISCOVER가 코어를 거쳐 SRV1로 가는 길(시뮬레이션 모드)

### 4.2 DNS와 사내 웹
SRV1 DNS 서비스에 www.campus.nurimarket.example → 10.80.100.20, srv1.campus.nurimarket.example → 10.80.100.10을 넣는다. PC에서 `nslookup`과 이름 `ping`으로 확인하고, WEB의 HTTP 서비스에 사내 PC가 TCP 80으로 닿는 것을 `curl`로 본다.
- 핵심 개념: A 레코드, 이름 해석 순서
- 확인 명령: PC `nslookup`, `ping www.campus.nurimarket.example`, `curl http://www.campus.nurimarket.example/`
- 그림 후보: 화면 4-2 nslookup 결과

### 4.3 인터넷 연결: 기본 경로와 PAT
EDGE Gi0/2에 203.0.113.2/30을 넣고 ISP로 정적 기본 경로를 둔 뒤 `default-information originate`로 전파한다. 코어의 `show ip route`에서 `O*E2 0.0.0.0/0`을 읽고, NAT inside(Gi0/0·Gi0/1)·outside(Gi0/2)와 표준 이름 ACL NAT-INSIDE로 PAT를 건다. PC → INET `ping` 뒤 `show ip nat translations`의 Inside global(203.0.113.2:포트)·Inside local 칸을 읽는다.
- 핵심 개념: 정적 기본 경로, default-information originate, O*E2, NAT inside·outside, PAT
- 확인 명령: `show ip route`, `show ip nat translations`, `show ip nat statistics`
- 그림 후보: 화면 4-3 코어 라우팅 표의 O*E2 줄, 화면 4-4 PAT 항목

### 4.4 포트 포워딩으로 사내 웹 열기
`ip nat inside source static tcp 10.80.100.20 80 interface gi0/2 80`으로 INET에서 EDGE 공인 주소의 TCP 80을 WEB으로 보낸다. INET 명령 프롬프트에서 `telnet 203.0.113.2 80`으로 열리는지 보고, 변환 표에서 고정 항목(`tcp 203.0.113.2:80 10.80.100.20:80`)이 PAT 항목과 어떻게 다른지 비교한다.
- 핵심 개념: 정적 PAT, 고정 변환 항목
- 확인 명령: `show ip nat translations`, INET `telnet 203.0.113.2 80`
- 그림 후보: 표 4-1 PAT와 정적 PAT 비교

### 4.5 시각과 기록: NTP·Syslog
SRV1의 NTP·Syslog 서비스를 켜고 여섯 장비에 `ntp server`, `service timestamps log datetime msec`, `logging host`, `logging trap notifications`를 넣는다. `show ntp status`의 동기 상태·stratum·reference 칸과 `show logging`의 Trap logging 줄을 읽고, SRV1 로그 화면에서 각 장비 이름을 확인한다.
- 핵심 개념: NTP 서버·stratum, 로그 심각도, trap 수준, 타임스탬프
- 확인 명령: `show ntp status`, `show ntp associations`, `show logging`
- 그림 후보: 화면 4-5 `show ntp status`, 화면 4-6 SRV1 Syslog 수신 목록

### 4.6 가지 실습: 창고 스캐너 무선
WLC 하나와 경량 AP 두 대를 접근 스위치 빈 포트에 붙이고, 스캐너 VLAN 40을 만들어 트렁크 허용 목록·코어 SVI·HSRP·SRV1 DHCP 풀에 더한다. AP용 DHCP 풀의 컨트롤러 주소 칸으로 AP가 WLC에 붙는 것을 보고, WLAN을 VLAN 40에 매핑해 스캐너(노트북)가 WPA2-PSK로 붙어 주소를 받게 한다. 5장 보안 단계는 이 가지에 기대지 않는다.
- 핵심 개념: 스캐너 VLAN, AP 탐색(DHCP 컨트롤러 주소), WLAN–VLAN 매핑
- 확인 명령: WLC·LAP 설정 화면의 상태, 노트북 `netsh wlan show interfaces`, `ipconfig`
- 그림 후보: 도식 4-2 무선을 더한 구성도, 화면 4-7 WLC AP 목록

## 실습
### 실습 4-1 캠퍼스 서비스 구축 (약 70분) — 랩 `nd-04a-services`
- 상황: 물류센터 개통 전, 단말이 손대지 않아도 주소·이름·인터넷을 얻고 장비 시각과 로그가 한곳에 모이게 한다.
- 하는 일: SRV1 설정 화면에서 DHCP 풀·DNS 레코드·NTP·Syslog → CORE1·CORE2 콘솔에서 릴레이 → EDGE 콘솔에서 Gi0/2·기본 경로·전파·NAT·포트 포워딩 → 여섯 장비에 NTP·로그 설정 → PC를 DHCP로.
- 확인: PC `ipconfig /all`, `ping www.campus.nurimarket.example`, `ping 203.0.113.200`, INET `telnet 203.0.113.2 80`, `show ntp status`.
- 원상복구: 랩 다시 불러오기. 5장 랩은 이 단계의 정답 상태에서 시작한다.
- 엔진: 검증+(nd-04a-services).

### 실습 4-2 창고 스캐너 무선 붙이기 (약 50분) — 검증+(nd-04b-wireless)
- 상황: 창고 현장에서 핸디 스캐너를 무선으로 쓰겠다는 추가 요구가 들어왔다. 기존 서비스를 깨지 않고 VLAN 하나와 무선을 더한다.
- 하는 일: 시작 상태는 서비스 단계 정답(`buildStage(L, 4)`)에 WLC1(ACC3 Fa0/20), LAP1·LAP2(ACC1·ACC2 Fa0/21), 스캐너 노트북 SC-1·SC-2를 더한 것 → 다섯 스위치에 VLAN 40 SCANNER, 업링크·Po1 허용 목록에 40 추가(기존 목록 유지) → VLAN 40 STP 루트 CORE2 → LAP 포트는 VLAN 99 접근 포트, WLC 포트는 트렁크(native 999) → 두 코어 SVI 40(.2·.3)·HSRP 40(가상 .1, CORE2 Active)·릴레이·OSPF passive → AP 풀은 CORE1 IOS DHCP로, 옵션 43은 TLV hex로(SRV1 DHCP 화면의 WLC 칸으로도 되지만 이 랩은 IOS 풀을 채점; 10.80.99.0/24, 10.80.99.1~150 제외, 옵션 43에 WLC 관리 주소) → SRV1에 SCANNER 풀 → WLC에 관리 주소(VLAN 100), 동적 인터페이스(VLAN 40), WLAN NURI-SCAN(WPA2-PSK) → 스캐너 연결.
- 확인: WLC 화면의 AP 2대, 스캐너 `ipconfig`, 스캐너 → SRV1 `ping`, SC-2 → www.campus.nurimarket.example, PC-ST1 → INET `ping`이 그대로 되는지.
- 원상복구: 랩 다시 불러오기. 5장으로 넘기지 않는다.
- 엔진: 검증+(nd-04b-wireless).

## 채점
- `nd-04a-services`(100점, 네 영역): DHCP(`hostIp` dhcp·서브넷 4건, `show` ipconfig 임대 범위·게이트웨이·DNS 3건, `config` 릴레이 4건), DNS·웹(`show` 이름 ping 2건, `tcp` 사내 80, `tcp` INET → 203.0.113.2:80), NAT(`route` S·O*E2 3건, `ping` INET 4건, `show` PAT·포트 포워딩 항목 2건, `config` NAT inside), NTP·Syslog(`show` ntp status 5건, `syslog` 4건, `show` trap 수준 2건, `config` 타임스탬프 2건).
- `nd-04b-wireless`(56점, 31항목, 다섯 영역, 시작 7.1%): L2(`vlan` 다섯 스위치 VLAN 40 SCANNER, `show` Po1·ACC3 업링크 허용 목록에 40, `trunk` WLC 포트, `stpRoot` VLAN 40 CORE2, `vlan` LAP 포트 VLAN 99), L3(`show` SVI 40 주소 2건, standby brief CORE2 Active 110 P·CORE1 Standby P, OSPF passive 2건, `config` 릴레이 2건, AP 풀 옵션 43), 무선(`wireless` LAP1·LAP2 가입, WLAN NURI-SCAN wpa2-psk VLAN 40), 스캐너(`wireless` 연결 2건, `hostIp` dhcp 10.80.40.0/24 2건, `ping` SC-1 → SRV1, `show` SC-2 이름 ping), 유지(`ping` PC-ST1 → INET, `hostIp` PC-SU2 WAREHOUSE 풀, `show` CORE2 VLAN 20 Active).

## 영상
- 강의편(약 10분): 훅 — PC를 DHCP로 바꿨는데 169.254 주소가 뜨는 장면(릴레이 없음) → 서버 집중 배치 도식 → 시뮬레이션 모드로 DISCOVER가 코어 릴레이를 거쳐 SRV1로 가는 장면 → O*E2 줄 읽기 → PAT와 포트 포워딩 표 비교 → NTP stratum 계층 도식 → 교훈 "서비스는 한곳, 전달은 두 코어" → 다음 편 떡밥(이 망을 아무나 꽂아도 되는가).
- 실습편(약 10분): 랩 불러오기(초기화) → SRV1 풀 만들기 → CORE1에만 릴레이를 걸고 CORE1 SVI 10을 내린 뒤 `ipconfig /renew` 실패 → 되감기, 두 코어에 걸어 해결 → EDGE NAT와 포트 포워딩, INET에서 telnet 80 → NTP 동기 확인 → 채점 100% → 가지 실습 결과 장면(WLC AP 목록).

## 실제 장비와의 차이
- SRV1의 DHCP·DNS·NTP·Syslog는 서버 설정 화면의 항목이다. DHCP 풀은 이름·게이트웨이·DNS·시작 주소·마스크·최대 사용자 수만 받는다(`labs/lib/campus.mjs` STAGE3.servers).
- DNS는 A·CNAME만 해석한다(`src/engine/forward.js:400-408`).
- 서버 NTP는 stratum 1(`.LOCL.`)로 답한다(`src/engine/services.js:115`). 장비 쪽 `show ntp status`는 stratum 2와 reference 10.80.100.10을 낸다(nd-04a `ntpOk`).
- 웹 응답은 장비 이름만 담은 고정 페이지다(`src/host/web.js:40`).
- Syslog 채점은 채점 시점에 시험 메시지를 만들어 찾는다(`src/grader/index.js:227-238`).
- 무선 장비는 화면 설정만 있다(SERIES.md 3절).

## 확인 문제 후보
- `ipconfig /all` 출력에서 DHCP 서버와 게이트웨이를 읽고, 임대가 SRV1에서 왔는지 판단한다.
- 한 코어에만 릴레이를 건 망에서 그 코어가 멈춘 뒤 생기는 증상을 쓴다.
- `show ip nat translations`에서 PAT 항목과 포트 포워딩 항목을 구별한다.
- 코어 라우팅 표의 `O*E2 0.0.0.0/0` 줄에서 `*`와 `E2`의 뜻을 쓴다.
- `logging trap notifications`일 때 서버로 가는 심각도 범위를 답한다.

## 참고 자료
- [1] RFC 2131, Dynamic Host Configuration Protocol. https://www.rfc-editor.org/rfc/rfc2131
- [2] RFC 3022, Traditional IP Network Address Translator (Traditional NAT). https://www.rfc-editor.org/rfc/rfc3022
- [3] RFC 1035, Domain Names — Implementation and Specification. https://www.rfc-editor.org/rfc/rfc1035
- [4] RFC 5905, Network Time Protocol Version 4. https://www.rfc-editor.org/rfc/rfc5905
- [5] RFC 5424, The Syslog Protocol. https://www.rfc-editor.org/rfc/rfc5424
- [6] RFC 5415, Control And Provisioning of Wireless Access Points (CAPWAP) Protocol Specification. https://www.rfc-editor.org/rfc/rfc5415

## 열린 문제
1. NTP·Syslog는 개념 색인상 NF 4에서 처음 설명하는데 ND는 2권, NF는 3권이다. ND에서 개요를 설명하고 NF 4를 심화로 둘지 소유자가 정한다(OUTLINE 7절 5).
2. 가지 실습은 VLAN 40을 새로 넣는다. 1장 VLAN 표와 SERIES.md 주소 계획에 스캐너 VLAN을 미리 올릴지 정한다.
3. 대안으로 IP 전화(음성 VLAN·CUCME, 검증(nb-09a-voip-cucme))를 가지 실습으로 쓸 수 있다(OUTLINE 7절 6).
4. 서버 DHCP 풀의 옵션 43(`wlc` 칸)은 서버 설정 화면의 "WLC(옵션 43)" 칸과 랩 도구 `setServer`(`tools/lab-kit.mjs`, 풀의 `wlc`)로 넣을 수 있다(`src/engine/wireless.js:181`). `nd-04b`는 IOS 풀의 `option 43 hex` 형식을 익히려고 AP 풀을 CORE1에 둔다. SRV1 하나로 모으는 구성은 대안으로 원고에서 다룬다.

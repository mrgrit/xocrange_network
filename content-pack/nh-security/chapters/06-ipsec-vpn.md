# 6장. IPsec 사이트 간 VPN과 GRE over IPsec

- 팩: NH 네트워크 보안 · 장 6 / 전체 8
- 선수: NB 5장(NAT·PAT), NB 8장(GRE 터널), NB 3장(OSPF), 이 팩 4장(바깥 ACL)
- 시나리오: 누리마켓 n2 → 본사 HQ-R1과 부산 물류센터 BS-R1 사이 GRE가 인터넷 구간에서 평문이라는 감사 지적, 암호화로 보강
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti, nh-06d-ipsec-troubleshoot). 빈 곳: IKEv2·인증서·NAT-T, 시뮬레이션 모드의 ESP 표시

## 장의 질문
인터넷을 지나는 두 사업장 사이의 트래픽을 어떻게 암호화하고, 터널이 안 올라올 때 어느 단계에서 멈췄는지 어떻게 아는가?

## 학습 목표
1. IKE 1단계·2단계, SA, ESP, 터널·전송 모드의 관계를 그림으로 설명할 수 있다.
2. crypto map으로 사이트 간 VPN을 구성하고 NAT 예외와 바깥 ACL을 함께 맞출 수 있다.
3. GRE over IPsec과 VTI로 터널 위에 OSPF를 돌리고, crypto map 방식과의 차이를 비교할 수 있다.
4. `show crypto isakmp sa`의 상태와 `show crypto ipsec sa`의 계수로 1단계·2단계·데이터 평면 중 어디서 실패했는지 판단할 수 있다.

## 새로 설명하는 개념
- IPsec 구조: 보안 연관(SA), IKE(ISAKMP) 1단계·2단계, 사전 공유 키, DH 그룹까지
- ESP: 기밀성·무결성, 터널 모드와 전송 모드에서 헤더가 붙는 위치까지
- 변환 집합(transform-set), 관심 트래픽(crypto ACL)과 그 대칭 조건, crypto map
- NAT 예외: NAT가 암호화보다 먼저 일어나서 생기는 문제까지
- IPsec 프로파일과 `tunnel protection`(GRE over IPsec), VTI(`tunnel mode ipsec ipv4`)
- IKEv2: IKEv1과 무엇이 달라졌는지 한 문단(설명만)

## 준비와 완료 기준
- 준비: nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti, nh-06d-ipsec-troubleshoot.
- 완료 기준: 두 사이트 LAN 사이 ping이 성공하고 `show crypto ipsec sa`의 encaps·decaps가 늘며, ISP 라우터는 사설 대역 경로 없이도 트래픽을 전달하고, 인터넷 접속은 PAT로 계속되며 채점이 100%.

## 절 구성
### 6.1 GRE는 왜 감사에 걸렸나
NB 8장의 GRE 터널을 한 줄로 상기하고, GRE는 캡슐화만 하고 암호화하지 않는다는 사실을 시뮬레이션 모드의 GRE 캡슐화 기록으로 보인다. 기밀성·무결성·출발지 인증이라는 VPN의 요구를 정리한다.
- 핵심 개념: 캡슐화와 암호화의 차이, 기밀성·무결성·인증
- 확인 명령: 시뮬레이션 모드 패킷 기록, `show interfaces Tunnel0`
- 그림 후보: 화면 6-1 시뮬레이션 모드에서 본 GRE 안쪽 IP 헤더

### 6.2 IPsec의 구성 요소
IKE 1단계(ISAKMP SA: 암호화·해시·인증·DH 그룹·수명)와 2단계(IPsec SA: 변환 집합·관심 트래픽)를 순서도로 설명한다. ESP 터널 모드와 전송 모드의 헤더 배치를 그리고, SA가 방향마다 하나씩 생긴다는 점을 `show crypto ipsec sa`의 inbound·outbound 칸으로 확인한다.
- 핵심 개념: ISAKMP SA, IPsec SA, SPI, ESP, 터널·전송 모드
- 확인 명령: `show crypto isakmp policy`, `show crypto ipsec transform-set`
- 그림 후보: 도식 6-1 1단계·2단계 협상 순서, 도식 6-2 ESP 터널·전송 모드 헤더 배치

### 6.3 crypto map 사이트 간 VPN
securityk9 라이선스 → ISAKMP 정책 → 사전 공유 키 → 변환 집합 → 대칭 crypto ACL → crypto map → 바깥 인터페이스 적용 순서로 구성한다. 첫 관심 패킷이 협상 중 버려지는 것을 ping 결과로 보이고, QM_IDLE과 encaps·decaps 계수를 읽는다. NAT 예외가 없으면 PAT가 먼저 주소를 바꿔 crypto ACL에 맞지 않는 현상을 `show ip nat translations`로 보인다. 바깥 ACL에 UDP 500과 ESP를 허용한다.
- 핵심 개념: crypto ACL 대칭, crypto map, NAT 예외, 바깥 ACL
- 확인 명령: `show crypto isakmp sa`, `show crypto ipsec sa`, `show crypto map`, `show crypto session`, `show ip nat translations`, `show version`(라이선스)
- 그림 후보: 도식 6-3 패킷이 NAT → crypto map을 지나는 순서, 화면 6-2 `show crypto ipsec sa`의 계수 칸

### 6.4 GRE over IPsec과 VTI
crypto map은 멀티캐스트를 싣지 못해 터널 위 라우팅이 어렵다는 한계에서 출발한다. GRE 터널에 IPsec 프로파일을 `tunnel protection`으로 걸고(전송 모드), 터널 위 OSPF 인접을 확인한다. 같은 일을 VTI(`tunnel mode ipsec ipv4`)로 하고 두 방식의 `show crypto ipsec sa` 프록시 항목(GRE 프로토콜 47 호스트 간과 `0.0.0.0/0`)을 비교한다. 터널 목적지를 터널로 배우는 재귀 라우팅을 피하는 규칙을 다시 짚는다.
- 핵심 개념: IPsec 프로파일, tunnel protection, VTI, 재귀 라우팅
- 확인 명령: `show crypto ipsec profile`, `show ip ospf neighbor`, `show running-config interface Tunnel0`
- 그림 후보: 표 6-1 crypto map·GRE over IPsec·VTI 비교

### 6.5 터널이 안 올라올 때
1단계 정책 불일치·키 불일치(MM_NO_STATE, MM_KEY_EXCH), 2단계 변환 집합 불일치·비대칭 ACL(QM_IDLE이지만 IPsec SA 없음), NAT 예외 누락(SA는 있으나 encaps 0)을 증상별 표로 정리한다. NG 1장의 장애 처리 순서(증상 → 가설 → 확인 명령 → 원인 → 조치 → 재발 확인)로 하나씩 푼다. `clear crypto sa`로 다시 협상시키는 시점을 설명한다.
- 핵심 개념: MM_NO_STATE, MM_KEY_EXCH, QM_IDLE, encaps·decaps 0
- 확인 명령: `show crypto isakmp sa`, `show crypto ipsec sa`, `clear crypto sa`, `clear crypto isakmp`
- 그림 후보: 표 6-2 증상 → 실패 단계 → 확인 명령 → 원인

## 실습
### 실습 6-1 crypto map과 NAT 예외 (약 50분) — 랩 `nh-06a-ipsec-site-to-site`
- 상황: 본사(LAN 10.20.10.0/24, ISP1 203.0.113.2)와 부산 물류센터(LAN 10.30.10.0/24, ISP2 198.51.100.2)가 각자 PAT로 인터넷에 나가는 상태에서 LAN 사이를 IPsec으로 잇는다. 인터넷 서버 WEB은 203.0.113.80이다.
- 하는 일: HQ·BRANCH 라이선스 → 1단계 정책·키 → 변환 집합 → 대칭 crypto ACL → crypto map 적용 → NAT 예외 ACL로 PAT 교체 → BRANCH 바깥 ACL에 UDP 500·ESP 허용.
- 확인: PC-HQ → PC-BR ping(첫 패킷 버려짐), QM_IDLE, encaps·decaps 증가, NAT 표에 VPN 항목 없음, WEB ping 유지.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-06a-ipsec-site-to-site, `test/ipsec.test.js` 430·487줄)

### 실습 6-2 GRE over IPsec (약 45분) — 랩 `nh-06b-gre-over-ipsec`
- 상황: ISP가 사설 대역을 모르는 상태에서 본사(10.20.10.0/24)와 부산(10.30.10.0/24) 사이에 GRE 터널(10.255.0.0/30)을 만들고, 터널 위 OSPF로 경로를 배우고 IPsec으로 보호한다.
- 하는 일: Tunnel0 생성 → 터널·LAN만 OSPF 영역 0 → 1단계 정책·키 → 전송 모드 변환 집합 → IPsec 프로파일과 `tunnel protection`.
- 확인: Tunnel0 너머 OSPF FULL, 상대 LAN이 O 경로, `show crypto ipsec sa`의 interface Tunnel0과 GRE 47 프록시, Transport.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-06b-gre-over-ipsec, `test/ipsec.test.js` 517·544줄)

### 실습 6-3 누리마켓 본사·지사 VTI (약 40분) — 랩 `nh-06c-vti` 검증+(nh-06c-vti)
- 상황: 감사 지적 15번. HQ-R1·BS-R1 사이 NB 8장의 GRE 터널을 VTI로 바꿔 암호화한다.
- 하는 일: 기존 Tunnel0 설정 백업 확인 → 1단계 정책·키 → 터널 모드 변환 집합과 IPsec 프로파일 → Tunnel0에 `tunnel mode ipsec ipv4`와 `tunnel protection` → OSPF 인접 재확인.
- 확인: Tunnel0 OSPF FULL, 본사 PC → 부산 PC ping, IPsec SA 계수 증가, 한쪽만 VTI로 바꾸면 인접이 깨지는 것 확인 후 양쪽 맞춤.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-06c-vti; PC-HQ, HQ-R1, ISP, BS-R1, PC-BS 5대. 다른 정답·오답 검사 `test/labs-nh.test.js`)

### 실습 6-4 고장 난 VPN 고치기 (약 45분) — 랩 `nh-06d-ipsec-troubleshoot` 검증+(nh-06d-ipsec-troubleshoot)
- 상황: 장애 티켓. "어제 작업 뒤로 본사와 부산 LAN 사이 통신이 안 된다. 인터넷 웹은 된다." nh-06a 정답 상태에 BRANCH 1단계 DH 그룹 5(HQ는 14), BRANCH crypto ACL 목적지 오타(비대칭), HQ NAT 예외 누락 세 가지를 심어 둔다.
- 하는 일: 증상 기록 → IKE 시도조차 없는 원인(BRANCH crypto ACL, HQ 트래픽의 PAT) → ACL을 맞춘 뒤 MM_NO_STATE의 원인(DH 그룹) → QM_IDLE과 SA는 있으나 HQ encaps가 0인 원인(NAT 예외) → 재발 확인.
- 확인: 각 단계의 상태 변화(IKE 없음 → MM_NO_STATE → QM_IDLE·decaps만 증가 → encaps 증가), 최종 ping 성공, WEB 접속 유지.
- 원상복구: 랩 다시 불러오기. 장애 보고서를 제출한다.
- 엔진: 검증+(nh-06d-ipsec-troubleshoot; nh-06a 위의 고장 드릴. 고장 하나씩만 고친 오답 검사 `test/labs-nh.test.js`)

## 채점
- nh-06a-ipsec-site-to-site: `ping`(VPN 양방향, WEB), `ipsecSa`(HQ·BRANCH 피어별 encaps·decaps ≥ 1), `show`(QM_IDLE, 1단계 정책, 변환 집합·터널 모드, 라이선스), `config`(crypto map 적용, 바깥 ACL 유지).
- nh-06b-gre-over-ipsec: `ping`, `show`(OSPF Tunnel0 FULL, QM_IDLE, GRE 프록시, 전송 모드), `route`(상대 LAN O, ISP 구간 O expect false), `ipsecSa`, `config`(tunnel protection).
- nh-06c-vti: `show`(OSPF 이웃 FULL Tunnel0, `show crypto ipsec sa`의 interface Tunnel0·프록시 0.0.0.0·터널 모드, 1·2단계 정책), `route`(부산 LAN O), `ping`(양방향), `ipsecSa`(HQ-R1·BS-R1), `config`(양쪽 `tunnel mode ipsec ipv4`, `tunnel protection ipsec profile`).
- nh-06d-ipsec-troubleshoot: `ping`(LAN 양방향, 양쪽 → WEB), `ipsecSa`(HQ·BRANCH encaps·decaps), `show`(QM_IDLE, BRANCH 1단계 그룹 14, `show crypto map`의 BRANCH crypto ACL 대칭, `show ip nat translations`에 상대 LAN 주소 absent), `config`(BRANCH OUTSIDE-IN 유지).

## 영상
- 강의편(약 10분): GRE 패킷 안의 사설 주소가 그대로 보이는 시뮬레이션 모드 화면으로 훅 → 1단계·2단계 도식 → ESP 헤더 배치 → NAT가 먼저라서 생기는 함정 → GRE over IPsec·VTI 비교표 → 실패 상태 표(MM_NO_STATE, QM_IDLE) → 정리, 다음 편(무선 보안) 예고.
- 실습편(약 10분): nh-06a 초기화 → crypto map까지 구성 → ping이 되는데 encaps가 0인 장면 → NAT 표로 원인 확인(NAT 예외 누락) → 예외 ACL 적용 → encaps 증가 → 채점 100%. nh-06d는 실패 단계 표만 결과로 보인다.

## 실제 장비와의 차이
- IKEv1과 사전 공유 키만 있다. IKEv2, 인증서(rsa-sig), NAT-T, DMVPN이 없다(README 「아직 없는 것」).
- 시뮬레이션 모드의 기록 프로토콜 목록에 ESP가 없다(`docs/sim-mode.md` 37줄). 암호화 구간을 화면으로 보일 수 있는지 원고 쓸 때 확인한다.
- 협상은 첫 관심 패킷 때 즉시 계산되고 그 패킷은 버려진다(`test/ipsec.test.js` 107줄). 수명 만료에 따른 재협상 시점은 흉내 내지 않는다.
- securityk9 라이선스 명령은 "다음 부팅부터 적용" 안내를 내지만 실제로는 재부팅 없이 바로 켜진다(`src/ios/config-crypto.js` 196~204줄). 실제 장비는 저장 후 재부팅해야 한다.

## 확인 문제 후보
- 1단계·2단계 협상에서 정해지는 값을 나눠 적게 한다(목표 1).
- crypto ACL이 대칭이 아닐 때 `show crypto isakmp sa`와 `show crypto ipsec sa`가 어떻게 보이는지 고르게 한다(목표 2, 4).
- 터널 위에 OSPF를 돌려야 하는 지사 세 곳에 crypto map·GRE over IPsec·VTI 중 무엇을 쓸지 근거와 함께 고르게 한다(목표 3).
- encaps는 늘고 decaps가 0인 출력을 주고 가능한 원인을 쓰게 한다(목표 4).

## 참고 자료
- [1] RFC 4301 Security Architecture for the Internet Protocol https://www.rfc-editor.org/rfc/rfc4301
- [2] RFC 4303 IP Encapsulating Security Payload (ESP) https://www.rfc-editor.org/rfc/rfc4303
- [3] RFC 7296 Internet Key Exchange Protocol Version 2 (IKEv2) https://www.rfc-editor.org/rfc/rfc7296
- [4] RFC 2409 The Internet Key Exchange (IKE) — 엔진이 흉내 내는 IKEv1 (원고 쓸 때 URL 확인)
- [5] Cisco, Security for VPNs with IPsec Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: ISP 구간에 공격 단말을 두고 GRE 평문과 ESP를 엿보는 장면을 비교한다. 시뮬레이션 모드에 ESP 표시가 있어야 한다.
- 빈 곳: IKEv2, 인증서 인증, NAT-T, 시뮬레이션 모드의 ESP 기록.
- nh-06a·nh-06b는 2026-12-06 결정에 따라 누리마켓 주소(본사 ↔ 부산, ISP1·ISP2 대역)로 바꿨다. nh-06c, nh-06d는 2026-12-06에 썼다. nh-06c는 NB 8장 GRE 토폴로지의 주소(HQ-R1 ↔ BS-R1, 터널 10.255.0.0/30)를 이어받는다.
- 실습이 4개라 실습편 하나에 다 담을 수 없다. 실습편은 nh-06a를 녹화하고 나머지는 결과만 보인다.

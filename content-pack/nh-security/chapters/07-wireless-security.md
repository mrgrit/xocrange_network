# 7장. 무선 보안

- 팩: NH 네트워크 보안 · 장 7 / 전체 8
- 선수: NA 8장(802.11, SSID, WPA2-PSK·Enterprise, WLC와 경량 AP — na-08a, na-08b), 이 팩 4장(ACL), 5장(RADIUS)
- 시나리오: 누리마켓 n2 → 부산 물류센터 무선 감사(직원이 공유 암호 하나를 돌려 씀, 손님 무선이 사내 VLAN에 붙어 있음) 조치
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nh-07a-wlan-enterprise, nh-07b-guest-isolation). 빈 곳: WPA3, 클라이언트 격리, 유선 802.1X, EAP 방식·인증서

## 장의 질문
무선은 벽 밖에서도 들리는데, 누가 어느 망에 붙을 수 있는지를 무엇으로 정하는가?

## 학습 목표
1. 개방·WPA2-PSK·WPA2-Enterprise의 인증 주체와 위험을 비교하고, 숨김 SSID·MAC 필터가 보호 수단이 되지 못하는 이유를 설명할 수 있다.
2. 공유 암호를 쓰던 직원 무선을 WPA2-Enterprise(RADIUS)로 바꾸고, 계정 단위로 접속을 끊을 수 있다.
3. 손님 무선을 별도 VLAN으로 나누고 라우터 ACL로 사내망 접근을 막되 인터넷은 허용할 수 있다.
4. 무선 클라이언트의 연결 상태와 실패 원인을 장비 화면, `netsh wlan show interfaces`, 채점 결과로 확인할 수 있다.

## 새로 설명하는 개념
- 802.1X의 세 역할(요청자·인증자·인증 서버)과 WPA2-Enterprise의 관계: 무선에서 AP·WLC가 인증자가 된다는 것까지
- 공유 암호(PSK)의 운영 위험: 퇴사·유출 때 모두 바꿔야 한다는 것까지
- 손님망 분리: VLAN 분리 + 경계 ACL, 클라이언트 격리의 역할(설명만)
- 숨김 SSID·MAC 필터의 한계, WPA3의 개선점(설명만)

## 준비와 완료 기준
- 준비: nh-07a-wlan-enterprise(부산 물류센터 자율형 AP1, BS-R1·BS-SW·BS-SRV, 노트북 3대), nh-07b-guest-isolation(na-08b 정답 상태에서 시작하는 연결 실습).
- 완료 기준: 직원 노트북은 각자 계정으로 WPA2-Enterprise에 붙고, 옛 공유 암호만 아는 노트북은 붙지 못하며, 손님 노트북은 인터넷 웹에는 가고 사내 서버·관리망에는 가지 못하며 채점이 100%.

## 절 구성
### 7.1 무선 보안 방식 다시 보기
NA 8장의 세 보안 방식을 한 줄씩 상기하고, 인증 주체(없음, 공유 암호를 아는 모든 사람, 계정마다)를 기준으로 다시 비교한다. 숨김 SSID는 비콘에서 이름만 빼는 것이고 MAC 필터는 주소를 바꾸면 통과된다는 점을 원리로 설명한다(공격은 설명만). WPA3의 개선점은 엔진에 없어 원리만 다룬다.
- 핵심 개념: 인증 주체, 숨김 SSID, MAC 필터, WPA3
- 확인 명령: 노트북의 `netsh wlan show networks`, `netsh wlan show interfaces`
- 그림 후보: 표 7-1 보안 방식별 인증 주체와 퇴사자 처리 방법

### 7.2 802.1X와 WPA2-Enterprise
요청자(노트북), 인증자(AP 또는 WLC), 인증 서버(RADIUS)의 세 역할을 5장의 RADIUS와 연결한다. AP가 서버에 RADIUS 클라이언트로 등록되어야 한다는 점, 사용자가 서버에 없으면 거절된다는 점을 연결 실패 원인 표시로 확인한다. 유선 포트의 802.1X는 시뮬레이터에 없어 원리만 다룬다.
- 핵심 개념: 요청자, 인증자, 인증 서버, RADIUS 클라이언트 등록
- 확인 명령: AP·WLC 설정 창의 클라이언트 목록, 노트북의 `netsh wlan show interfaces`
- 그림 후보: 도식 7-1 802.1X 세 역할과 무선 연결 순서

### 7.3 직원 무선을 계정 단위로
부산 물류센터 자율형 AP의 직원 SSID를 WPA2-PSK에서 WPA2-Enterprise로 바꾸고 RADIUS 서버 주소·공유 비밀을 넣는다. 서버에 AP를 클라이언트로 등록하고 직원 계정을 만든다. 옛 공유 암호만 아는 노트북이 붙지 못하는 것, 계정 하나를 지우면 그 사람만 끊기는 것을 확인한다.
- 핵심 개념: 계정 단위 접속 해지, 공유 비밀
- 확인 명령: AP 설정 창, 서버 AAA 설정 창, `netsh wlan show interfaces`
- 그림 후보: 화면 7-1 자율형 AP의 SSID 보안 설정 창, 화면 7-2 서버의 RADIUS 클라이언트·사용자 목록

### 7.4 손님망 분리
손님 SSID를 VLAN 40에 두고, 라우터 서브인터페이스의 들어오는 방향 ACL로 사내 대역(`10.20.0.0/16`, `10.30.0.0/16`)과 관리 VLAN을 막은 뒤 DNS·웹만 바깥으로 허용한다. 손님끼리의 통신을 막는 클라이언트 격리는 엔진에 없어 원리만 설명하고, 같은 효과를 내려면 무엇이 필요한지 적는다.
- 핵심 개념: 손님 VLAN, 경계 ACL, 클라이언트 격리
- 확인 명령: `show access-lists`, 노트북의 `ping`·`curl http://<주소>/`
- 그림 후보: 도식 7-2 손님 트래픽이 허용·차단되는 지점

## 실습
### 실습 7-1 직원 무선을 WPA2-Enterprise로 (약 40분) — 랩 `nh-07a-wlan-enterprise` 검증+(nh-07a-wlan-enterprise)
- 상황: 감사 지적 16번. 부산 물류센터 직원 SSID `NURI-BS`가 공유 암호 하나를 쓰고, 그 암호가 퇴사자 노트북(OLD-NB)에도 저장되어 있다.
- 하는 일: AP 설정 창에서 현재 보안 확인 → 서버 AAA에 AP(RADIUS 클라이언트)와 직원 계정 등록 → AP의 `NURI-BS`를 WPA2-Enterprise와 RADIUS로 변경 → 직원 노트북 무선 설정을 계정 방식으로 변경 → OLD-NB 확인.
- 확인: 직원 노트북 두 대 연결(WPA2-Enterprise), OLD-NB 연결 실패, 직원 노트북 → 물류센터 서버 ping.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-07a-wlan-enterprise; 다른 정답·오답 검사 `test/labs-nh.test.js`)

### 실습 7-2 손님 무선 격리 (약 35분) — 랩 `nh-07b-guest-isolation` 검증+(nh-07b-guest-isolation)
- 상황: 감사 지적 17번. 손님 무선(VLAN 40) 노트북에서 사내 서버와 WLC 관리 주소에 접속된다.
- 하는 일: R1 서브인터페이스 Gi0/0.40의 현재 ACL 확인 → 이름 ACL `GUEST-IN` 작성(DHCP·DNS permit, 사내 대역 10.20.0.0/16 deny, 웹 80·443 permit) → 들어오는 방향 적용 → 손님·직원 노트북에서 시험.
- 확인: 손님 → 사내 서버 ping·웹 실패, 손님 → WLC 관리 주소(10.20.100.5) 실패, 손님 → 다른 VLAN 게이트웨이 실패, 손님 → 바깥 웹 TCP 80 성공, 직원 → 사내 서버 ping·웹 성공, 손님 노트북이 `ipconfig /renew` 뒤에도 DHCP 주소를 받음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-07b-guest-isolation; 시작 = na-08b 정답 + SRV·WEB 웹 서비스). DHCP 요청은 실제 장비처럼 Gi0/0.40의 들어오는 ACL을 거친다(`src/engine/forward.js` dhcpAclDenied). bootps를 빠뜨리면 이미 받은 임대는 남지만 `ipconfig /renew` 뒤 169.254 주소로 떨어지므로, 복사본에서 GUEST-1이 주소를 다시 받게 하는 `failover` 검사(`g-renew`)로 채점한다.

## 채점
- nh-07a-wlan-enterprise: `wireless`(AP1의 `NURI-BS` security wpa2-ent, 직원 노트북 두 대 연결·security wpa2-ent, OLD-NB expect false, AP1 연결 단말 2대), `ping`(직원 → BS-SRV), `hostIp`(직원 노트북 10.30.10.0/24).
- nh-07b-guest-isolation: `ping`(손님 → 사내 서버·WLC 관리 주소·10.20.10.1 expect false, 직원 → 사내 서버 성공), `tcp`(손님 → 사내 웹 80 expect false, 손님 → 바깥 웹 80 성공, 직원 → 사내 웹 성공), `hostIp`(손님 노트북 10.20.40.0/24), `failover`(GUEST-1 `ipconfig /release`·`/renew` 뒤 10.20.40.0/24 주소, bootps 허용), `wireless`(손님 연결 유지), `config`(Gi0/0.40에 `ip access-group GUEST-IN in`, GUEST-IN에 DNS 허용).

## 영상
- 강의편(약 10분): "퇴사자 노트북이 아직 회사 무선에 붙는다" 훅 → 보안 방식별 인증 주체 표 → 숨김 SSID·MAC 필터가 막지 못하는 이유 → 802.1X 세 역할 도식 → 손님망 분리 도식 → WPA3·클라이언트 격리는 무엇을 더 하는가 → 정리, 다음 편(보안 종합) 예고.
- 실습편(약 10분): nh-07a 초기화 → OLD-NB가 연결된 장면 → AP만 Enterprise로 바꾸고 서버 등록을 빠뜨려 직원까지 끊기는 장면(연결 실패 원인: RADIUS 서버 응답 없음) → 서버에 AP 등록 → 직원 연결, OLD-NB 실패 → 채점 100%. nh-07b는 결과만 보인다.

## 실제 장비와의 차이
- 무선 장비는 GUI 설정 창만 있고 CLI가 없다(README 지원 범위). 원고는 SERIES.md 3절에 따라 GUI로 쓴다.
- 보안 방식은 개방·WPA2-PSK·WPA2-Enterprise뿐이다(`src/wireless/config.js` 10줄). WPA3, WEP, 클라이언트 격리가 없다.
- WPA2-Enterprise는 노트북에 넣은 사용자 이름·암호를 RADIUS(UDP 1812)로 확인하는 것까지 흉내 내며, EAP 방식(PEAP 등)·서버 인증서는 없다(`src/engine/wireless.js` 212~226줄).
- MAC 필터는 무선 공유기에만 있다(`src/wireless/config.js` 37줄).
- 채널은 표시만 하고 간섭을 계산하지 않는다(README 지원 범위).

## 확인 문제 후보
- 직원 30명이 공유 암호를 쓸 때와 계정 방식을 쓸 때 퇴사자 처리 절차를 비교해 쓰게 한다(목표 1, 2).
- 숨김 SSID와 MAC 필터를 켠 개방 무선이 왜 보호되지 않는지 설명하게 한다(목표 1).
- 손님 VLAN ACL에서 DHCP를 허용하지 않으면 생기는 증상을 예측하게 한다(목표 3).
- 노트북 연결 실패 원인 표시(RADIUS 거절, 서버 응답 없음, 보안 방식 다름)를 주고 고칠 곳을 고르게 한다(목표 4).

## 참고 자료
- [1] IEEE 802.1X-2020 Port-Based Network Access Control (원고 쓸 때 URL 확인)
- [2] IEEE 802.11-2020 — RSN(WPA2) 보안 (원고 쓸 때 URL 확인)
- [3] RFC 2865 Remote Authentication Dial In User Service (RADIUS) https://www.rfc-editor.org/rfc/rfc2865
- [4] Wi-Fi Alliance, WPA3 Specification (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: 같은 SSID·같은 PSK를 쓰는 가짜 AP(evil twin)를 세워 노트북이 가까운 쪽에 붙는 장면, 무선 엿보기로 PSK 방식의 위험을 보인다. 엔진은 범위 안 가장 가까운 AP에 연결하므로(`test/wireless.test.js` 90줄) 가짜 AP 장면 일부는 지금도 만들 수 있다. 원고 쓸 때 시험해 보고 공격 단말 없이 쓸지 정한다.
- 빈 곳: WPA3, 클라이언트 격리, 유선 802.1X(`dot1x`, `authentication port-control`), EAP 방식·인증서.
- PLAN.md 4절 개념 색인의 「802.1X」는 무선 WPA2-Enterprise 안의 역할로만 다룬다. 유선 802.1X는 엔진이 생긴 뒤 이 장에 절을 더한다.
- 랩 nh-07a, nh-07b는 2026-12-06에 썼다. nh-07b는 na-08b을 고치지 않고 불러와 정답을 적용한 상태에서 시작한다. 손님 ACL의 10.30.0.0/16 차단은 na-08b에 부산 대역이 없어 랩에서는 다루지 않는다.

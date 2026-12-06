# 5장. AAA와 RADIUS·TACACS+

- 팩: NH 네트워크 보안 · 장 5 / 전체 8
- 선수: 이 팩 1장(로컬 계정, SSH 전용 VTY), NF 6장 권장(로컬 AAA)
- 시나리오: 누리마켓 n2 → 장비마다 따로 있던 관리 계정을 서버로 모으고, 서버가 죽어도 들어갈 비상 계정을 둔다
- 분량 목표: 교재 약 22쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nh-05a-aaa-ssh), 검증+(nh-05b-tacacs-fallback). 빈 곳: 권한 부여·계정 기록(authorization·accounting), 명령별 privilege 강제

## 장의 질문
관리자가 열 명, 장비가 스무 대일 때 계정을 어디에 두고, 그 서버가 응답하지 않으면 어떻게 들어가는가?

## 학습 목표
1. 인증·권한 부여·계정 기록(AAA)의 세 기능과 방식 목록(method list)의 평가 순서를 설명할 수 있다.
2. RADIUS 서버로 로그인을 인증하고, 서버가 거절할 때와 응답하지 않을 때의 동작 차이를 시험으로 확인할 수 있다.
3. TACACS+ 서버 그룹을 만들어 두 서버를 차례로 쓰게 하고, 모든 서버가 응답하지 않을 때 local 계정으로 들어갈 수 있다.
4. RADIUS와 TACACS+의 차이(전송 계층, 암호화 범위, 기능 분리)를 표로 비교할 수 있다.

## 새로 설명하는 개념
- AAA: 인증(authentication)·권한 부여(authorization)·계정 기록(accounting), `aaa new-model`까지
- 방식 목록: default와 이름 있는 목록, 방식의 평가 순서, "거절"과 "응답 없음"의 차이까지
- RADIUS: UDP 1812·1813(옛 1645·1646), 공유 비밀, 클라이언트(NAS) 등록까지
- TACACS+: TCP 49, 서버 그룹, 기능 분리 구조까지
- 비상 계정(break-glass)과 콘솔 분리 운영

## 준비와 완료 기준
- 준비: nh-05a-aaa-ssh, nh-05b-tacacs-fallback(ADMIN, HQ-R1, BS-R1, HQ-SW, TAC1, TAC2 6대).
- 완료 기준: 서버 계정으로 SSH 로그인이 되고, 틀린 암호는 서버가 거절하며, 서버가 응답하지 않을 때만 local 비상 계정이 통하고, 콘솔은 늘 local로 들어가며 채점이 100%.

## 절 구성
### 5.1 계정을 한곳에 모으는 이유
장비 스무 대에 같은 로컬 계정을 넣고 퇴사자 한 명을 지우는 작업량을 계산해 중앙 인증의 필요를 보인다. AAA의 세 기능을 정의하고, 이 장에서 실습하는 것은 인증이며 권한 부여·계정 기록은 엔진에 없어 원리만 다룬다는 범위를 밝힌다.
- 핵심 개념: 중앙 인증, AAA 세 기능
- 확인 명령: 없음
- 그림 후보: 도식 5-1 관리자 → 장비(NAS) → AAA 서버의 질의·응답

### 5.2 방식 목록의 평가 순서
`aaa authentication login default group radius local`을 왼쪽부터 평가하는 규칙을 설명한다. 서버가 "거절"하면 다음 방식으로 넘어가지 않고, "응답 없음"(도달 불가, 공유 비밀 불일치)일 때만 다음 방식으로 넘어간다는 점을 시험으로 확인한다. 콘솔에는 이름 있는 목록으로 local만 쓰게 한다.
- 핵심 개념: method list, default, 이름 있는 목록, 거절과 응답 없음
- 확인 명령: `test aaa group radius <사용자> <암호> legacy`, `show aaa servers`
- 그림 후보: 도식 5-2 방식 목록 평가 흐름도, 표 5-1 상황별 결과(실측)

### 5.3 RADIUS로 인증하기
nh-05a의 RAD 서버(본사 서버 대역 10.20.100.50)에 클라이언트(R1 10.20.100.1, SW1 10.20.99.2)와 사용자를 등록하고, 장비에 `radius server` 블록을 만든다. `show aaa servers`의 요청·수락·거절 계수를 읽고, 공유 비밀을 일부러 틀려 서버가 침묵하는 경우를 만든다. 서버 쪽 사용자 privilege가 세션 수준을 정하는 것을 `show privilege`로 확인한다.
- 핵심 개념: RADIUS 클라이언트, 공유 비밀, 서버 privilege
- 확인 명령: `show aaa servers`, `show privilege`, PC의 `ssh -l`
- 그림 후보: 화면 5-1 서버의 AAA 설정 창, 화면 5-2 `show aaa servers` 계수

### 5.4 TACACS+ 서버 그룹과 장애 대비
`tacacs server` 블록 두 개와 `aaa group server tacacs+ NURI-TAC`을 만들고 방식 목록에 그룹 이름을 쓴다. 첫 서버로 가는 링크를 내려 두 번째 서버가 응답하는지, 둘 다 내렸을 때 local이 쓰이는지 차례로 시험하고 다시 올린다. 시험 순서와 결과를 표로 남긴다.
- 핵심 개념: 서버 그룹, 장애 대체, 비상 계정
- 확인 명령: `test aaa group NURI-TAC <사용자> <암호> legacy`, `show aaa servers`
- 그림 후보: 표 5-2 장애 시험표(서버1·서버2 상태, 결과, 쓰인 방식)

### 5.5 RADIUS와 TACACS+ 비교와 남은 기능
전송 계층(UDP·TCP), 암호화 범위(암호만·본문 전체), 인증·권한 부여 분리 여부를 표로 비교한다. 명령 단위 권한 부여(`aaa authorization commands`)와 계정 기록(`aaa accounting`)은 실무에서 TACACS+를 쓰는 주된 이유지만 시뮬레이터는 명령을 받아들이기만 하므로 원리만 설명한다.
- 핵심 개념: 기능 분리, 명령 권한 부여, 계정 기록
- 확인 명령: 없음(설명만)
- 그림 후보: 표 5-3 RADIUS·TACACS+ 비교

## 실습
### 실습 5-1 RADIUS 인증과 SSH 전용 관리 (약 40분) — 랩 `nh-05a-aaa-ssh`
- 상황: 누리마켓 본사 장비 계정을 서버 대역의 RADIUS 서버로 모으고 비상 계정을 둔다. 관리 LAN은 10.20.99.0/24, RAD는 R1 Gi0/2 뒤 서버 대역(10.20.100.0/24)에 있어서 R1은 10.20.100.1에서 RADIUS 요청을 보낸다. 도메인은 hq.nurimarket.example, 공유 키는 Nuri#Radius다.
- 하는 일: RAD 서버 AAA 설정 → R1·SW1에 SSH 준비와 비상 계정 → `aaa new-model`, `radius server RAD-1` → default 목록(radius, local)과 콘솔 목록 CONSOLE(local) → VTY SSH 전용.
- 확인: `test aaa`로 성공·거절, ADMIN → R1 SSH 성공, 텔넷 거부.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nh-05a-aaa-ssh)

### 실습 5-2 TACACS+ 서버 그룹과 장애 시험 (약 40분) — 랩 `nh-05b-tacacs-fallback` 검증+(nh-05b-tacacs-fallback)
- 상황: 감사 지적 14번. 본사·지사 라우터가 TACACS+ 서버 한 대에만 기대고 있어 서버 점검 때 아무도 들어가지 못했다.
- 하는 일: TAC1·TAC2 서버에 클라이언트(각 라우터 Loopback0 주소)·사용자 등록 → HQ-R1·BS-R1에 `ip tacacs source-interface Loopback0`, `tacacs server` 두 개와 그룹 NURI-TAC → default 목록(NURI-TAC, local), 콘솔은 이름 목록 CONSOLE(local) → HQ-SW Fa0/1(TAC1)을 내려 TAC2 응답 확인 → Fa0/2까지 내려 비상 계정 breakglass 확인 → 포트 원상복구.
- 확인: 각 단계의 `test aaa` 결과와 `show aaa servers` 계수, ADMIN → HQ-R1 SSH 성공, 서버가 살아 있을 때 breakglass로 VTY에 들어가지 못함.
- 원상복구: 시험 중 내린 포트를 올린다(채점 항목). 랩 다시 불러오기.
- 엔진: 검증+(nh-05b-tacacs-fallback; 서버 장애는 `failover` 검사로 네트워크 복사본에서 HQ-SW 포트를 내려 채점한다. 다른 정답·오답 검사 `test/labs-nh.test.js`)

## 채점
- nh-05a-aaa-ssh: `config`(new-model, 방식 목록, 콘솔 목록, 비상 계정), `show`(`show aaa servers`, `test aaa` 성공·거절), `remote`(SSH 성공, 텔넷 거부).
- nh-05b-tacacs-fallback: `config`(두 라우터의 `aaa group server tacacs+ NURI-TAC` 서버 순서, `aaa authentication login default group NURI-TAC local`, `ip tacacs source-interface Loopback0`, 콘솔 목록 CONSOLE), `show`(두 라우터 `test aaa group NURI-TAC …` 성공, 틀린 암호 rejected), `failover`(Fa0/1을 내리면 TAC2가 인증, 둘 다 내리면 breakglass로 VTY 로그인), `cli`(BS-R1 → HQ-R1 SSH 서버 계정 성공·breakglass 실패, HQ-R1 콘솔 breakglass), `remote`(ADMIN → HQ-R1 ssh), `iface`(HQ-SW Fa0/1·Fa0/2 up).

## 영상
- 강의편(약 10분): "퇴사자 계정이 장비 스무 대에 남아 있다" 훅 → 중앙 인증 도식 → 방식 목록 평가 흐름(거절과 응답 없음) → 진행자가 "서버가 거절하면 local로 넘어간다"고 틀리게 말한 뒤 시험으로 뒤집기 → RADIUS·TACACS+ 비교표 → 정리, 다음 편(IPsec) 예고.
- 실습편(약 10분): nh-05b 초기화 → 서버 그룹 구성 → `test aaa` 성공 → TAC1 포트 내림 → TAC2 응답 → 둘 다 내림 → local → 포트 원상복구를 잊어 채점이 깎인 장면 → 복구 후 채점 100%.

## 실제 장비와의 차이
- `aaa authorization`·`aaa accounting`은 받아들이지만 동작하지 않는다(`src/ios/config-mgmt.js` 409~413줄 catch-all).
- 수준 2~14 세션은 특권 EXEC 전체를 쓴다. 명령별 권한이 강제되지 않는다(`src/ios/config-mgmt.js` 62~64줄).
- 서버는 사용자 이름·암호 표만 갖고, 암호화된 본문·속성 교환은 흉내 내지 않는다. 공유 비밀이 틀리면 서버가 응답하지 않는 것으로 처리한다(`src/engine/services.js` 270~276줄).
- `radius-server host`에 포트를 주지 않으면 1645를 쓴다(`src/engine/services.js` 268줄). 랩은 `auth-port 1812`를 적는다.

## 확인 문제 후보
- 방식 목록과 서버 상태 세 가지(수락, 거절, 응답 없음)를 주고 로그인 결과를 고르게 한다(목표 1, 2).
- `show aaa servers` 계수를 주고 어느 서버가 응답하지 않았는지 판단하게 한다(목표 2, 3).
- 콘솔에 이름 있는 목록을 따로 두는 이유를 장애 상황으로 설명하게 한다(목표 3).
- RADIUS와 TACACS+ 중 명령 단위 기록이 필요한 조직에 어느 것을 고를지 근거와 함께 쓰게 한다(목표 4).

## 참고 자료
- [1] RFC 2865 Remote Authentication Dial In User Service (RADIUS) https://www.rfc-editor.org/rfc/rfc2865
- [2] RFC 8907 The Terminal Access Controller Access-Control System Plus (TACACS+) Protocol https://www.rfc-editor.org/rfc/rfc8907
- [3] Cisco, Security Configuration Guide: Authentication, Authorization, and Accounting (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: 공격 단말에서 SSH 무차별 대입을 하고, AAA 서버의 거절 계수·장비 로그를 공격 일지와 대조한다. 계정 기록(accounting)이 엔진에 있어야 "누가 언제 무엇을 했는가"를 증거로 쓸 수 있다.
- 빈 곳: `aaa authorization exec|commands`, `aaa accounting exec|commands`, 명령별 privilege 강제. AAA 서버 화면에 인증 기록(시각·사용자·결과) 보기가 있으면 탐지 대조에 쓸 수 있다.
- 랩 nh-05b는 2026-12-06에 썼다. TAC1·TAC2는 서버 장비의 AAA 서비스(`proto: 'tacacs'`)다.

# 5장. 장비와 이웃 감시: SNMP·CDP·LLDP

- 팩: NF 네트워크 일상 운영 · 장 5 / 전체 8
- 선수: NF 4(NTP·Syslog), NB 6(ACL), NA 2(스위치 인터페이스)
- 시나리오: 누리마켓 n2 → 모든 장비 인터페이스에 이웃을 적은 설명이 붙고, ISP 쪽 CDP가 꺼지며, 모든 장비가 같은 SNMP 표준(읽기 전용 커뮤니티+ACL, 위치·담당자, 트랩 서버 NOC-SRV)을 갖는다
- 분량 목표: 교재 약 18쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nf-04a-mgmt-services) / 엔진 있음(test/mgmt.test.js 'LLDP neighbours (off by default, per-interface transmit)', src/ios/cli.js:199-200 `show cdp neighbors [detail]`·`show cdp`, src/ios/config-mgmt.js:239-250 `show snmp`·`show lldp`·`show interfaces description`) / 빈 곳: SNMP 조회(GET/WALK)와 트랩 전송

## 장의 질문
문서가 없는 망에서 무엇이 어디에 붙어 있는지 어떻게 알아내고 감시하는가?

## 학습 목표
1. `show cdp neighbors detail`·`show lldp neighbors detail`로 이웃 장비 이름·포트·주소를 읽어 구성도와 인터페이스 설명을 복원할 수 있다.
2. CDP와 LLDP의 차이(제조사 전용/표준, 기본 동작)를 설명하고 외부 쪽 포트에서 이웃 광고를 끄는 이유를 말할 수 있다.
3. SNMP 관리자·에이전트·MIB·OID의 관계와 v1·v2c·v3의 차이를 설명할 수 있다.
4. 읽기 전용 커뮤니티에 ACL을 붙이고 위치·담당자·트랩 서버를 설정한 뒤 `show snmp` 계열 명령으로 확인할 수 있다.

## 새로 설명하는 개념
- CDP: 시스코 전용 이웃 광고, 60초 주기·180초 보존, 장비 이름·플랫폼·포트·주소를 싣는다.
- LLDP: IEEE 802.1AB 표준 이웃 광고, IOS 기본값은 꺼짐, 포트별 송신·수신을 따로 끈다.
- SNMP 구성 요소: 관리자(NMS), 에이전트, MIB, OID, GET·SET·TRAP, UDP 161·162.
- SNMP 버전과 보안: v1·v2c 커뮤니티 문자열은 평문 암호이고, v3는 사용자·인증·암호화를 쓴다.
- 커뮤니티 ACL: 조회를 허용할 관리 서버 주소만 표준 ACL로 지정한다.

## 준비와 완료 기준
- 준비: nf-04a은 4장에서 NTP·Syslog 항목까지 했다면 이어서, 아니면 처음부터 한다. `nf-08`·`nf-09`는 4장 끝 상태의 누리마켓 n2 축소망(HQ-R1, HQ-D1, HQ-D2, HQ-A1, HQ-A2, BS-R1, ISP, NOC-SRV)에서 시작한다.
- 완료 기준: 모든 링크 인터페이스에 상대 장비·포트를 적은 `description`이 있고, HQ-R1의 ISP 쪽 CDP가 꺼져 있으며, 다섯 장비의 `show snmp community`가 같은 커뮤니티·ACL을 보이고 채점이 100%다.

## 절 구성
### 5.1 문서 없는 망 받기
인수인계 문서에 구성도가 없는 상황에서 시작한다. HQ-R1에서 `show cdp neighbors`로 바로 붙은 장비를 찾고, `detail`의 주소로 다음 장비에 접속해 한 단계씩 넓혀 가는 방법을 보인다. 결과를 장비·로컬 포트·이웃·이웃 포트 네 칸 표로 정리한다.
- 핵심 개념: 이웃 광고, 장비 단위로 넓혀 가는 조사
- 확인 명령: `show cdp neighbors`, `show cdp neighbors detail`, `show cdp`
- 그림 후보: 화면 5-1 `show cdp neighbors detail`, 표 5-1 이웃 조사표

### 5.2 LLDP와 이웃 광고 범위
`lldp run` 전후의 `show lldp neighbors`를 비교하고, LLDP가 다른 제조사 장비와 IP 전화에서 쓰이는 이유를 설명한다. ISP 쪽 포트에 `no cdp enable`, `no lldp transmit`을 넣어 외부에 장비 정보를 내보내지 않는 판단 기준을 세운다.
- 핵심 개념: 표준 이웃 광고, 정보 노출 범위
- 확인 명령: `show lldp`, `show lldp neighbors [detail]`, `show cdp neighbors`
- 그림 후보: 도식 5-1 CDP·LLDP 광고 범위(내부/외부)

### 5.3 인터페이스 설명으로 구성도 남기기
조사표를 바탕으로 각 인터페이스에 `description TO-HQ-D1-Gi0/1` 형식의 설명을 넣는다. `show interfaces description`과 LLDP의 Port Description 항목으로 설명이 이웃에게도 보이는 것을 확인한다. 설명 형식은 7장 문서화 규칙의 일부로 쓴다.
- 핵심 개념: 장비 안 문서화, 명명 규칙
- 확인 명령: `show interfaces description`, `show lldp neighbors detail`
- 그림 후보: 화면 5-2 `show interfaces description`

### 5.4 SNMP의 구조
설명만. 관리자가 에이전트에 OID로 값을 묻고(GET), 에이전트가 사건을 알리는(TRAP) 흐름을 도식으로 보인다. ifInOctets 같은 카운터를 주기적으로 읽어 사용률 그래프를 만드는 원리와, v2c 커뮤니티가 평문으로 오가는 위험을 설명한다.
- 핵심 개념: NMS·에이전트·MIB·OID, GET·TRAP, 버전별 보안
- 확인 명령: 없음
- 그림 후보: 도식 5-2 SNMP GET과 TRAP의 흐름, 표 5-2 v1·v2c·v3 비교

### 5.5 SNMP 표준 설정
`access-list 20 permit host 10.20.100.20`을 만들고 `snmp-server community <이름> ro 20`, `snmp-server location`, `snmp-server contact`, `snmp-server host 10.20.100.20 version 2c <이름>`, `snmp-server enable traps`를 넣는다. `show snmp community`의 access-list 항목과 `show snmp host`로 확인한다. 쓰기 커뮤니티(rw)를 두지 않는 이유를 함께 다룬다.
- 핵심 개념: 읽기 전용 커뮤니티, 커뮤니티 ACL, 트랩 서버
- 확인 명령: `show snmp`, `show snmp community`, `show snmp host`, `show running-config | include snmp`
- 그림 후보: 화면 5-3 `show snmp community`

## 실습
### 실습 5-1 부산 물류센터 관리 서비스 마무리 (약 25분) — 랩 `nf-04a-mgmt-services`
- 상황: 티켓 OPS-0501(요청: NOC). "부산 물류센터 OFFICE를 감시 대상에 넣어라. 커뮤니티 NocRead(읽기 전용), 위치(Nurimarket-Busan-2F)·담당자 등록, 사용자 LAN 쪽 CDP는 끄고 센터 쪽은 LLDP로도 보이게 하라."
- 하는 일: SNMP 커뮤니티·위치·담당자 → 사용자 LAN 쪽 인터페이스 `no cdp enable` → 양쪽 `lldp run` → DNS 항목(4장에서 안 했으면 NTP·Syslog 포함) → 저장.
- 확인: `show snmp`, `show snmp community`, `show cdp neighbors`, `show lldp neighbors`, PC-OPS에서 `ping noc.nurimarket.example`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nf-04a-mgmt-services)

### 실습 5-2 이웃 조사로 구성도 복원 (약 35분) — 새로 씀 `nf-05b-neighbor-discovery-docs`
- 상황: 티켓 OPS-0502(요청: 운영팀장). "인수받은 본사망의 구성도가 없다. 장비 이웃을 조사해 모든 링크 인터페이스에 설명을 달고, ISP에는 우리 장비 정보가 나가지 않게 하라."
- 하는 일: HQ-R1에서 CDP 조사 시작 → `detail` 주소로 SSH 접속하며 확장 → 조사표 작성 → 각 장비 `description` → 모든 장비 `lldp run` → HQ-R1 ISP 쪽 `no cdp enable`·`no lldp transmit` → 저장.
- 확인: 각 장비 `show interfaces description`, ISP에서 `show cdp neighbors`·`show lldp neighbors`(HQ-R1 없음).
- 원상복구: 랩 다시 불러오기. 설명만 지우려면 인터페이스마다 `no description`.
- 엔진: 엔진 있음(test/mgmt.test.js 'LLDP neighbours (off by default, per-interface transmit)', config.js:543 `cdp enable`, config.js:338 `description`)

### 실습 5-3 SNMP 감시 표준 적용 (약 25분) — 새로 씀 `nf-05c-snmp-standard`
- 상황: 티켓 OPS-0503(요청: 보안 점검). "점검 결과 BS-R1에 `public rw` 커뮤니티가 남아 있다. 모든 장비를 감시 표준(읽기 전용+ACL, 위치·담당자, 트랩 서버 NOC-SRV)으로 맞춰라."
- 하는 일: 각 장비 `show running-config | include snmp`로 현황 조사 → BS-R1 `no snmp-server community public` → ACL 20 → 표준 커뮤니티·위치·담당자·트랩 서버 → 저장.
- 확인: `show snmp community`(access-list 20), `show snmp host`, `show snmp`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(src/ios/config-mgmt.js:343-364 snmp-server 설정, :239-243 show) / 빈 곳: NOC-SRV에서 실제 조회·트랩 수신

## 채점
- nf-04a-mgmt-services: `show`(NTP 상태, Syslog 서버·trap 수준, 커뮤니티, 위치·담당자, CDP 이웃 있음·없음, LLDP 이웃, DNS ping), `config`(타임스탬프).
- nf-05b-neighbor-discovery-docs: `show`(`show interfaces description`에서 링크마다 상대 장비 이름 match), `show`(ISP의 `show cdp neighbors`에 HQ-R1 absent, `show lldp neighbors`에 HQ-R1 absent), `show`(HQ-D1 `show lldp neighbors`에 HQ-R1 있음), `saved`.
- nf-05c-snmp-standard: `show`(장비마다 `show snmp community`의 표준 이름·read-only·access-list 20), `config`(public 커뮤니티 absent), `show`(`show snmp host`에 10.20.100.20), `show`(위치·담당자), `saved`.

## 영상
- 강의편(약 10분): 훅 "구성도 없는 망을 인수받았다" → `show cdp neighbors detail` 실제 화면으로 이웃 한 칸씩 넓히기 → CDP·LLDP 비교 슬라이드 → ISP 쪽 노출 도식 → SNMP GET·TRAP 흐름 도식 → 평문 커뮤니티 위험 → 6장 떡밥("조사하면서 텔넷으로 접속했다").
- 실습편(약 10분): 실습 5-2·5-3 녹화. 초기화 → HQ-R1 CDP 조사 → 조사표 채우기(편집) → 설명 넣기 두 장비 → ISP에서 HQ-R1이 사라지는 화면 → BS-R1 `public rw` 발견 → 표준 적용 → `show snmp community` → 채점 100%. 나머지 장비 반복은 빨리 감기.

## 실제 장비와의 차이
- SNMP 에이전트가 응답하지 않는다. `snmp-server` 설정과 `show snmp` 출력만 있고, NOC-SRV에서 GET·WALK를 보내거나 트랩을 받는 기능이 없다. `show snmp`의 패킷 카운터는 0으로 고정이다(src/ios/show-mgmt.js:81-82).
- SNMPv3(`snmp-server group`, `snmp-server user`)는 문법 검사 없이 설정 줄로만 저장된다(src/ios/config-mgmt.js:364 catchAll). 원고에서 v3는 설명만 한다.
- `show cdp interface`, `show cdp entry`, `show cdp traffic`은 등록되어 있지 않다(src/ios/cli.js:199-200에 두 형식만). 원고에서는 `show cdp neighbors detail`을 쓴다.
- 이웃 정보는 광고 주기를 기다리지 않고 설정 즉시 반영된다. 실제 장비는 최대 60초(CDP)·30초(LLDP) 뒤에 보이고, 끈 뒤에도 보존 시간(180초·120초)이 지나야 사라진다.

## 확인 문제 후보
- `show cdp neighbors detail` 출력 두 개를 주고 두 장비 사이 링크를 구성도에 그리기(목표 1).
- ISP 쪽 포트에서 CDP를 켜 두었을 때 외부에 드러나는 정보 세 가지 쓰기(목표 2).
- 사용률 그래프를 그리는 NMS가 장비와 주고받는 메시지 종류와 포트 번호 고르기(목표 3).
- `show snmp community` 출력을 주고 감시 표준에서 어긋난 점 찾기(목표 4).

## 참고 자료
- [1] RFC 3411–3418, SNMP Version 3 Framework. https://www.rfc-editor.org/rfc/rfc3411 (3412–3418 같은 형식)
- [2] IEEE 802.1AB, Station and Media Access Control Connectivity Discovery (원고 쓸 때 URL 확인)
- [3] Cisco, Network Management Configuration Guide — CDP, LLDP, SNMP 장 (원고 쓸 때 URL 확인)

## 열린 문제
- SNMP 조회·트랩이 없어 5.4가 설명만으로 남는다. NOC-SRV에 SNMP 관리자 탭(GET·WALK, 트랩 목록)이 생기면 실습 5-3에 "트랩 수신 확인" 단계를 넣는다(OUTLINE 7절).
- `show snmp community`의 access-list 항목은 표시만 하고, ACL로 실제 조회를 막는 동작은 조회 기능이 없어 시험할 수 없다.
- nf-08은 조사하는 동안 SSH 접속을 쓰므로 6장보다 앞서 SSH 계정이 build에 들어 있어야 한다. 그 계정 설정은 6장 실습에서 표준으로 다시 맞춘다.

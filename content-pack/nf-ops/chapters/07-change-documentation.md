# 7장. 변경 절차와 문서화

- 팩: NF 네트워크 일상 운영 · 장 7 / 전체 8
- 선수: NF 1(백업·병합과 교체), NF 4(로그 타임스탬프), NF 6(SSH 관리 접속)
- 시나리오: 누리마켓 n2 → 부산 물류센터에 새 VLAN을 붙이는 변경을 티켓 하나로 수행하고, 실패한 변경을 작업 전 백업으로 되돌린다. 구성도·주소표·변경 기록이 NOC-SRV에 남는다
- 분량 목표: 교재 약 18쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 엔진 있음(grader `tftpFile` 내용 match·`saved`, src/grader/ops-checks.js:11-19, src/grader/index.js:239-245, 커밋 54ab2e9에서 시뮬레이터로 확인: `copy tftp: running-config`는 병합이라 추가한 줄이 남고, `copy tftp: startup-config` 뒤 `reload`하면 작업 전 상태로 돌아감) / 검증+(nf-07a-change-window), 검증+(nf-07b-config-rollback) — `test/labs-ndnf.test.js`에 랩마다 다른 정답과 오답 3~4종 / 빈 곳: `archive`·`configure replace`(`src/ios/config.js` 328행 부근에 없음)·`reload in`

## 장의 질문
설정을 바꾸고 실패했을 때 되돌릴 수 있게 하는 절차는 무엇인가?

## 학습 목표
1. 변경 티켓에 목적·영향 범위·작업 순서·확인 항목·되돌리기 계획을 빠짐없이 쓸 수 있다.
2. 작업 전후 설정을 서버에 남기고, 변경 하나마다 확인 명령으로 결과를 기록할 수 있다.
3. `copy tftp: running-config`가 병합이라 되돌리기가 되지 않는 이유를 설명하고, 작업 전 백업을 startup-config로 내려받아 재시작하는 방식으로 되돌릴 수 있다.
4. 변경 결과를 구성도·주소표·인터페이스 설명에 반영할 수 있다.

## 새로 설명하는 개념
- 변경 관리: 요청·승인·작업 창·수행·확인·종료의 흐름, 정상 변경과 긴급 변경.
- 확인 점검표: 변경 전후에 같은 명령을 실행해 결과를 비교하는 목록.
- 되돌리기 계획: 되돌릴 기준(언제 포기하는가), 방법, 걸리는 시간.
- 병합과 교체(복습 심화): 1장에서 본 병합 동작을 되돌리기 관점에서 다시 본다.
- 운영 문서 세트: 구성도, 주소표, 장비 목록, 변경 기록.

## 준비와 완료 기준
- 준비: `nf-07a-change-window`, `nf-07b-config-rollback`(공통 축소망. nf-07a는 부산 LAN을 라우터 온 어 스틱으로 바꾼 상태에서 시작).
- 완료 기준: NOC-SRV에 BS-R1·BS-SW1의 작업 전후 설정 파일이 있고, 새 VLAN이 동작하며(nf-07a), 실패한 변경이 작업 전 상태로 돌아가고(nf-07b) 두 랩 채점이 100%다.

## 절 구성
### 7.1 변경 티켓 쓰기
설명만. 티켓 양식(목적, 대상 장비, 영향 받는 사용자, 작업 창, 작업 순서, 확인 항목, 되돌리기 기준과 방법)을 보이고 nf-07a의 요청을 그 양식으로 옮긴다. 작업 순서는 "백업 → 변경 하나 → 확인 → 다음 변경 → 저장 → 작업 후 백업"으로 쓴다.
- 핵심 개념: 변경 관리, 작업 창, 영향 범위
- 확인 명령: 없음
- 그림 후보: 표 7-1 변경 티켓 양식, 도식 7-1 변경 흐름

### 7.2 작업 전 기록
작업 전에 설정을 `copy running-config tftp:`로 `BS-R1-OPS0701-pre.cfg` 같은 이름으로 올리고, 확인 점검표 명령(`show ip interface brief`, `show vlan brief`, `show ip route`)의 결과를 남긴다. 파일 이름에 티켓 번호와 전후 표시를 넣는 규칙을 정한다.
- 핵심 개념: 작업 전 백업, 기준 상태 기록, 파일 이름 규칙
- 확인 명령: `copy running-config tftp:`, `show ip interface brief`, `show vlan brief`
- 그림 후보: 표 7-2 확인 점검표(전/후 칸)

### 7.3 변경 수행과 확인
BS-SW1에 VLAN 201과 액세스 포트, BS-R1에 서브인터페이스와 DHCP 범위를 차례로 넣되 한 단계마다 점검표 명령을 실행한다. 모든 단계가 끝나면 저장하고 작업 후 백업을 올린다. `show logging`의 `%SYS-5-CONFIG_I` 줄 시각이 변경 기록과 맞는지도 본다.
- 핵심 개념: 단계별 확인, 저장 시점, 작업 후 백업
- 확인 명령: `show vlan brief`, `show ip interface brief`, `show ip dhcp binding`, `show logging`, `copy running-config startup-config`
- 그림 후보: 화면 7-1 `show logging`의 CONFIG_I 줄

### 7.4 실패한 변경 되돌리기
잘못된 변경을 넣은 상태에서 작업 전 파일을 `copy tftp: running-config`로 내려받아도 추가한 줄이 남는 것을 보인다. 작업 전 파일을 `copy tftp: startup-config`로 내려받고 저장하지 않은 채 `reload`해 작업 전 상태로 돌아가는 방법과, 그 대가(재시작 시간 동안의 중단)를 설명한다.
- 핵심 개념: 병합의 한계, startup-config 교체 후 재시작, 되돌리기 비용
- 확인 명령: `copy tftp: running-config`, `copy tftp: startup-config`, `reload`, `show running-config | include`
- 그림 후보: 도식 7-2 병합과 교체로 되돌린 결과 비교

### 7.5 문서 갱신
변경 결과를 주소표·구성도·인터페이스 설명에 반영하고, 변경 기록 한 줄(일시, 티켓, 장비, 결과, 파일 이름)을 남긴다. 실제 장비에서 쓰는 `archive`·`configure replace`·`reload in`이 이 절차를 어떻게 줄이는지 설명만 한다.
- 핵심 개념: 운영 문서 세트, 변경 기록
- 확인 명령: `show interfaces description`
- 그림 후보: 표 7-3 변경 기록 양식

## 실습
### 실습 7-1 변경 작업 창 수행 (약 40분) — 검증+(nf-07a-change-window)
- 상황: 티켓 OPS-0701(요청: 부산 물류센터). "포장 라인 단말용 VLAN 201(10.30.201.0/24, 부산 설비망)을 BS-SW1 Fa0/10-12에 만들고 BS-R1에서 게이트웨이와 DHCP를 제공하라. 작업 창 22:00-23:00, 작업 전후 설정을 NOC-SRV에 남겨라."
- 하는 일: 시작 상태의 부산 LAN은 라우터 온 어 스틱(BS-R1 Gi0/1.10·Gi0/1.99, BS-SW1 트렁크 허용 10,99)이고 포장 라인 단말 PK-PC1(BS-SW1 Fa0/10, DHCP)이 주소를 기다린다 → 티켓 양식 채우기 → BS-R1·BS-SW1 작업 전 백업(`<장비>-OPS0701-pre.cfg`) → BS-SW1 VLAN 201 PACK-LINE, Fa0/10-12, 트렁크에 `add 201` → BS-R1 Gi0/1.201(설명에 PACK-LINE과 티켓 번호), OSPF network, DHCP 풀 PACK-LINE(.1~.10 제외, DNS NOC-SRV) → PK-PC1 주소 받기 확인 → 저장 → 작업 후 백업.
- 확인: `show vlan brief`, `show interfaces trunk`, `show ip dhcp binding`, PK-PC1 `ipconfig /all`과 `ping noc.nurimarket.example`, HQ-R1 `show ip route 10.30.201.0`, NOC-SRV TFTP 탭의 파일 네 개.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-07a-change-window)

### 실습 7-2 실패한 변경 되돌리기 (약 30분) — 검증+(nf-07b-config-rollback)
- 상황: 티켓 OPS-0702(요청: 운영팀). "어젯밤 BS-R1에 라우팅 정리 변경을 넣은 뒤 부산 사용자가 본사 서버와 본사 사용자 PC에 닿지 못한다. 작업자는 작업 전 파일 `BS-R1-OPS0702-pre.cfg`만 올려 두었고 변경을 저장까지 했다. 작업 전 상태로 되돌려라." 시작 상태에서 BS-R1은 부산 LAN의 OSPF network 문(10.30.10.0/24)이 지워지고 본사 사용자 대역으로 가는 잘못된 정적 경로(10.20.10.0/24 → 10.30.10.254)가 더해진 채 저장되어 있다. BS-R1 자신은 WAN 주소로 NOC-SRV에 닿는다.
- 하는 일: 증상 확인(BS-PC1 → NOC-SRV·HQ-PC1 ping 실패, HQ-R1에 10.30.10.0 경로 없음) → 현재 설정을 `BS-R1-OPS0702-fail.cfg`로 올려 남김 → 작업 전 파일과 비교 → `copy tftp: running-config`로 병합해 보고 network 문은 돌아오지만 잘못된 경로는 남는 것 확인 → `copy tftp: startup-config` → 저장하지 않고 `reload` → 통신·경로 확인. 바뀐 두 줄을 손으로 되돌리고 저장해도 같은 결과로 채점된다.
- 확인: BS-R1 `show running-config | include ip route`, `show ip ospf interface brief`, HQ-R1 `show ip route 10.30.10.0`, BS-PC1 → NOC-SRV·10.20.10.11 `ping`, NOC-SRV의 실패 파일.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-07b-config-rollback) / 빈 곳: `configure replace`(되돌리기는 startup-config 교체 + reload로 한다)

## 채점
- nf-07a-change-window(22점, 14항목, 시작 13.6%): `tftpFile`(BS-R1·BS-SW1 pre 파일은 VLAN 201 흔적 없음, post 파일은 Gi0/1.201과 DHCP 풀 / `switchport access vlan 201`), `vlan`(BS-SW1 VLAN 201 PACK-LINE, Fa0/10-12), `show`(트렁크 허용 10,99,201), `config`(Gi0/1.201 설명에 PACK-LINE과 티켓 번호, DHCP 제외 주소), `hostIp`(PK-PC1 dhcp, 10.30.201.0/24), `show`(PK-PC1 이름 ping), `route`(HQ-R1 10.30.201.0/24 O), `ping`(BS-PC1 → NOC-SRV, 유지), `saved` 2건.
- nf-07b-config-rollback(14점, 8항목, 시작 7.1%): `tftpFile`(fail 파일에 잘못된 경로 줄), `config`(잘못된 정적 경로 absent, LAN network 문 있음), `route`(HQ-R1이 10.30.10.0/24를 O로), `ping`(BS-PC1 → NOC-SRV, BS-PC1 → HQ-PC1), `show`(startup-config에 잘못된 경로 없음·network 문 있음), `saved`.

## 영상
- 강의편(약 10분): 훅 "되돌리려고 백업을 내려받았는데 그대로다" → 변경 흐름 도식 → 티켓 양식 → 확인 점검표 → 병합으로 되돌린 화면(잘못된 줄이 남음) → startup-config 교체 후 재시작 화면 → `configure replace`·`reload in` 소개(설명) → 8장 예고.
- 실습편(약 10분): 실습 7-2 녹화. 초기화 → 본사 ping 실패 → 실패 상태 백업 → 병합 시도와 실패 확인 → startup-config 교체 → 재시작 → OSPF 이웃·ping 회복 → 채점 100%. 실습 7-1은 파일 네 개가 쌓인 TFTP 탭만 보인다.

## 실제 장비와의 차이
- `archive`는 받아들이되 무시하고(src/ios/config.js:328), `configure replace`와 `show archive config differences`는 없다. 실제 장비에서는 재시작 없이 교체할 수 있다. 원고에서 이 방법은 설명만 한다.
- `reload in <분>`·`reload cancel`이 없다(`reload`만 등록, src/ios/ops.js:692, src/ios/cli.js:63). 원격 작업에서 쓰는 "자동 재시작 예약" 안전장치는 설명만 한다.
- 재시작이 즉시 끝나 중단 시간이 드러나지 않는다. 원고에서 실제 장비의 재시작 시간(수 분)을 수치로 따로 적는다.
- 두 설정 파일의 차이를 장비에서 비교하는 명령이 없다. 작업 전후 비교는 NOC-SRV TFTP 탭에서 파일을 열어 눈으로 한다.

## 확인 문제 후보
- 변경 요청 하나를 주고 티켓 양식의 빈칸(영향 범위, 되돌리기 기준) 채우기(목표 1).
- 확인 점검표의 전/후 결과를 주고 변경이 의도대로 되었는지 판단하기(목표 2).
- 작업 전 파일을 `copy tftp: running-config`로 내려받은 뒤의 running-config를 예측하기(목표 3).
- 변경 기록 세 줄과 구성도를 주고 빠진 갱신 찾기(목표 4).

## 참고 자료
- [1] Cisco, Configuration Replace and Configuration Rollback (원고 쓸 때 URL 확인)
- [2] AXELOS, ITIL 4 Change Enablement practice (원고 쓸 때 URL 확인)
- [3] RFC 1350, The TFTP Protocol (Revision 2). https://www.rfc-editor.org/rfc/rfc1350

## 열린 문제
- `configure replace`가 엔진에 들어오면 7.4와 실습 7-2를 "재시작 없는 되돌리기"로 다시 쓸지 정해야 한다(OUTLINE 8절 결정 4).
- (해결) `nf-07b-config-rollback`의 시작 상태는 build에서 작업 전 running-config를 NOC-SRV TFTP 저장소에 파일로 넣은 뒤 잘못된 변경을 넣고 저장해 만든다.
- `reload in`이 생기면 7.3 작업 순서 맨 앞에 "자동 재시작 예약"을 넣는다.

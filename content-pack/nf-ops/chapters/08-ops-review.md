# 8장. 운영 종합

- 팩: NF 네트워크 일상 운영 · 장 8 / 전체 8
- 선수: NF 1~7
- 시나리오: 누리마켓 n2 → 인수받은 축소망 전체가 운영 표준(백업, 시간, 기록, 감시, 접속, 저장)을 만족하고, 작업 전후 기록이 NOC-SRV에 남는다. 이 상태가 NG 드릴과 NI 운영 자동화의 출발점이다
- 분량 목표: 교재 약 10쪽 · 강의 영상 약 6분 · 실습 영상 약 12분
- 엔진: 엔진 있음(1~7장 근거를 합친 것. grader `tftpFile`·`syslog`·`cli`·`remote`·`saved`, src/grader/ops-checks.js·src/grader/index.js. 커밋 54ab2e9에서 SSH 권한 15 진입, access-class 거부, NTP 인증 동기화, syslog 도착, FTP 백업을 한 망에서 함께 확인) / 검증+(nf-08a-ops-review) — `test/labs-ndnf.test.js`에 다른 정답(짧은 명령 형식, vty 0 4·5 15 두 블록)과 오답 4종(BS-R1 public 남김, HQ-D1이 NOC-SRV에 직접 동기, HQ-R1 vty 텔넷 허용, 작업 전 백업을 표준 적용 뒤에 받음)

## 장의 질문
인수 문서 한 장으로 망 전체에 운영 표준을 적용할 수 있는가?

## 학습 목표
1. 인수 문서를 읽고 장비별 작업 목록과 순서를 스스로 세울 수 있다.
2. 1~7장의 운영 표준을 시간 안에 여러 장비에 적용하고, 표준마다 확인 명령으로 증명할 수 있다.
3. 작업 중 스스로 잠기거나 저장을 빠뜨리는 사고를 절차로 막을 수 있다.
4. 작업 결과를 변경 기록과 인수 확인서로 정리할 수 있다.

## 새로 설명하는 개념
- 없음(종합). 작업 순서를 세우는 기준(먼저 백업, 접속 제한은 마지막에 가깝게, 저장은 표준마다)만 정리한다.

## 준비와 완료 기준
- 준비: `nf-08a-ops-review`(HQ-R1, HQ-D1, HQ-A1, BS-R1, NOC-SRV, OPS-PC. 공통 축소망이라 거부 시험용 사용자 PC HQ-PC1·BS-PC1이 있다). 시작 상태는 텔넷·공용 암호, 시간 미설정, 로그 서버 없음, BS-R1에 `public rw` 커뮤니티가 남은 상태다.
- 완료 기준: 90분 안에 채점 100%. OPS-PC에서만 SSH로 네 장비에 들어갈 수 있고, NOC-SRV에 작업 전후 백업 8개와 네 장비의 로그가 있다.

## 절 구성
### 8.1 인수 문서 읽기
인수 문서(장비 목록, 관리 주소, NOC-SRV 서비스, 운영 표준 여섯 영역)를 읽고, 장비 × 영역 표로 작업 목록을 만든다. 표준 문장을 확인 명령으로 바꿔 적는 연습을 한다(예: "모든 장비는 NOC-SRV에 시간을 맞춘다" → `show ntp status`의 기준 주소).
- 핵심 개념: 표준을 확인 명령으로 옮기기
- 확인 명령: 없음
- 그림 후보: 표 8-1 장비 × 운영 표준 작업표

### 8.2 작업 순서 세우기
작업 전 백업을 맨 앞에, 접속 제한(ACL·`transport input ssh`)을 거의 마지막에 두는 이유를 6장의 스스로 잠김 사고로 설명한다. 표준 하나를 끝낼 때마다 저장해 중간에 끊겨도 잃는 것을 줄인다. 시간 배분(조사 10분, 적용 60분, 확인·기록 20분)을 제안한다.
- 핵심 개념: 작업 순서, 중간 저장, 시간 배분
- 확인 명령: 없음
- 그림 후보: 도식 8-1 권장 작업 순서

### 8.3 증명과 인수 확인서
작업이 끝나면 영역마다 확인 명령 결과를 모아 인수 확인서를 쓴다. 허용과 거부를 둘 다 보여야 하는 항목(접속 제한, 외부 쪽 CDP)을 따로 표시한다. 변경 기록 한 줄씩을 7장 양식으로 남긴다.
- 핵심 개념: 증명 자료, 양쪽 시험
- 확인 명령: `show ntp status`, `show logging`, `show snmp community`, `show lldp neighbors`, `show ip ssh`, `show users`
- 그림 후보: 표 8-2 인수 확인서 양식

## 실습
### 실습 8-1 운영 표준 적용 종합 평가 (90분) — 검증+(nf-08a-ops-review)
- 상황: 티켓 OPS-0801(요청: 운영팀장). "다음 주부터 이 망을 우리 팀이 맡는다. 첨부한 인수 문서의 운영 표준을 오늘 작업 창 안에 모든 장비에 적용하고, 작업 전후 설정과 인수 확인서를 남겨라."
- 하는 일: 대상은 HQ-R1, HQ-D1, HQ-A1, BS-R1 네 대. 시작 상태는 HQ-A1 관리 주소 없음, 네 장비 공용 vty 암호(nuri123)로 텔넷, BS-R1 public RW, NTP·Syslog·LLDP 없음 → 작업표 작성 → HQ-A1 관리 SVI → 작업 전 백업(`<장비>-OPS0801-pre.cfg`, HQ-R1·HQ-D1은 TFTP, HQ-A1·BS-R1은 FTP) → NTP 계층·인증 → 시간대·타임스탬프·Syslog → LLDP와 HQ-R1 ISP 쪽 CDP·LLDP 끄기 → SNMP 표준(BS-R1 public 제거) → SSH·로컬 계정·`access-class` → 허용·거부 시험 → 저장 → 작업 후 백업 → 인수 확인서.
- 확인: 8.3의 확인 명령, OPS-PC `ssh -l netops`, 사용자 PC 접속 거부, NOC-SRV TFTP·FTP·Syslog 탭.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nf-08a-ops-review) / 빈 곳: SNMP 조회·트랩(감시 영역은 설정 확인까지만 채점)

## 채점
- nf-08a-ops-review(37점, 36항목, 여섯 영역, 시작 18.9%): OUTLINE 3절 표를 바탕으로 장비 4대에 맞춰 줄였다. 시간은 장비마다 `show ntp status`(HQ-R1·BS-R1 stratum 2, HQ-D1·HQ-A1 stratum 3 기준 10.0.20.1)와 HQ-A1 `ntp authenticate`, BS-R1 KST. 감시는 HQ-R1 LLDP 이웃, ISP1 LLDP에 HQ-R1 없음, HQ-R1 CDP 표에 ISP1 없음, BS-R1 커뮤니티, HQ-A1 위치·담당자. 접속은 장비마다 OPS-PC ssh, HQ-R1 telnet 거부, 사용자 PC 두 대 ssh 거부, HQ-A1 → NOC-SRV. 아래는 처음 계획의 요지다. 백업 `tftpFile`(pre 4개는 match로 표준 적용 전 내용, post 4개는 match로 `ntp server` 줄 확인, FTP 두 개는 `service:'ftp'`), 시간 `show`(`show ntp status` stratum 2·3과 기준 주소)·`config`(`ntp authenticate`), 기록 `syslog`(네 장비 → NOC-SRV)·`show`(`show logging` trap 수준)·`config`(타임스탬프), 감시 `show`(`show snmp community` access-list, HQ-D1 `show lldp neighbors`에 HQ-R1)·`config`(HQ-R1 외부 인터페이스 `no cdp enable`, BS-R1 public 커뮤니티 absent), 접속 `cli`(OPS-PC ssh 권한 15)·`remote`(사용자 PC ssh·OPS-PC telnet, expect false), 저장 `saved`(네 장비).

## 영상
- 강의편(약 6분): 훅 "인수 문서 한 장과 90분" → 작업표 만들기 화면 → 권장 작업 순서 도식 → 스스로 잠김·저장 누락 두 사고 복습 → 인수 확인서 양식 → NG 예고("이 망에 장애를 하나씩 넣는다").
- 실습편(약 12분): 실습 8-1 녹화, 장비 반복 구간은 빨리 감기. 초기화 → 작업표 → 백업 → 시간·기록 → 감시 → 접속 제한 → 사용자 PC 거부 확인 → 저장·작업 후 백업 → 채점 100% → 인수 확인서 화면.

## 실제 장비와의 차이
- 1~7장의 차이가 모두 그대로 적용된다(OUTLINE 6절). 이 장에서 특히 드러나는 것은 두 가지다.
- 감시 영역은 SNMP 설정만 채점한다. NOC-SRV가 장비를 실제로 조회하지 않으므로 "감시 화면에 장비가 뜬다"는 확인은 할 수 없다(src/ios/show-mgmt.js:81-82, src/ios/services.js:30).
- 재시작·파일 전송·키 생성이 즉시 끝나 90분 안의 작업량이 실제 장비보다 많다. 실제 장비로 같은 평가를 하면 시간을 늘려야 한다.

## 확인 문제 후보
- 인수 문서의 표준 문장 다섯 개를 확인 명령으로 바꿔 쓰기(목표 1).
- 작업 순서 두 가지를 주고 스스로 잠길 위험이 있는 쪽과 이유 고르기(목표 3).
- 확인 명령 결과 묶음을 주고 표준을 만족하지 못한 장비·영역 찾기(목표 2).
- 작업 기록을 주고 인수 확인서에 빠진 증명 항목 찾기(목표 4).

## 참고 자료
- [1] Cisco, Network Security Baseline (원고 쓸 때 URL 확인)
- [2] RFC 5905, Network Time Protocol Version 4. https://www.rfc-editor.org/rfc/rfc5905
- [3] RFC 5424, The Syslog Protocol. https://www.rfc-editor.org/rfc/rfc5424

## 열린 문제
- 시간 제한 90분은 시뮬레이터 기준 추정이다. 원고 전에 실제로 한 번 수행해 조정한다.
- 채점 항목은 36개(37점)다. 검사마다 영역(part)을 달아 두었다. 채점 화면에 영역별 부분 점수 표시가 필요한지는 소유자가 정한다.
- 끝난 상태를 NG 드릴의 바탕 망으로 쓰려면 랩 파일을 "다른 랩의 끝 상태에서 시작"하게 만드는 기능이 필요하다. 지금은 build에 끝 상태를 다시 적어야 한다.

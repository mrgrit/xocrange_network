# 3장. 시험과 검증 자동화

- 팩: NI AI 에이전트로 네트워크 운영 · 장 3 / 전체 6
- 선수: 이 팩 2장, NB 6·7장(ACL, HSRP), NF 7장(확인 점검표), NH 8장 권장(통과·차단 시험표)
- 시나리오: 누리마켓 n3 → 정기 점검(정책대로 통신되는지)과 이중화 장애 전환 시험을 에이전트에게 맡김
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 엔진 있음(`src/agent/tools.js` 178~198줄 ping·connectivity_matrix, run_cli). TCP 전용 시험 도구는 없고, 어시스턴트가 run_cli로 PC에서 `curl`을 쳐서 웹 시험을 한다. 빈 곳: 대화 기록 내보내기

## 장의 질문
에이전트가 돌린 시험이 "다 성공"이라고 할 때, 그 시험이 정책을 빠짐없이 덮었는지 어떻게 아는가?

## 학습 목표
1. 보안·이중화 정책을 기대 통신표(출발지, 목적지, 서비스, 기대 결과)로 바꿀 수 있다.
2. `connectivity_matrix` 결과를 기대 통신표와 대조해 정책 위반과 시험 빈칸을 찾을 수 있다.
3. 에이전트에게 장애 전환 시험(링크 내림 → 관찰 → 원상복구)을 맡기고, 원상복구까지 되었는지 직접 확인할 수 있다.
4. 에이전트 도구가 시험하지 못하는 항목(TCP 서비스, 차단의 이유, 시간에 따른 변화)을 구분하고 사람이 시험할 방법을 정할 수 있다.

## 새로 설명하는 개념
- 기대 통신표: 정책 → 표의 줄로 옮기는 방법, 허용 줄과 차단 줄을 함께 두는 이유까지
- 시험 범위와 빈칸: 시험이 성공했다는 것과 정책을 다 시험했다는 것의 차이까지
- 시험의 부작용과 원상복구: 장애 전환 시험이 망 상태를 바꾼다는 것까지

## 준비와 완료 기준
- 준비: 랩 ni-03a-policy-matrix(정책 위반 두 건을 심은 n3 본사), ni-03b-failover-test(HSRP preempt가 빠진 분배 스위치 쌍).
- 완료 기준: 기대 통신표의 모든 줄이 실제 결과와 같고, 장애 전환 시험 뒤 HQ-D1이 다시 Active이며 내렸던 링크가 올라와 있고 채점이 100%.

## 절 구성
### 3.1 정책을 기대 통신표로
누리마켓 보안 정책(손님 VLAN은 인터넷만, 영업은 사내 서버 HTTP 허용, 관리 VLAN만 장비 SSH)을 기대 통신표로 옮긴다. 허용 줄만 시험하면 차단 정책이 빠진다는 점을 보이고, 줄마다 실행 위치와 확인 명령을 정한다. NH 8장의 통과·차단 시험표와 같은 양식을 쓴다.
- 핵심 개념: 기대 통신표, 허용 줄, 차단 줄
- 확인 명령: 없음
- 그림 후보: 표 3-1 기대 통신표 양식과 누리마켓 예시

### 3.2 전체 통신 점검을 맡기기
"모든 PC·서버끼리 통신을 점검해줘"를 보내 `connectivity_matrix` 결과를 받는다. 결과는 주소가 있는 단말 쌍마다 ping 두 번의 성공 여부뿐이라는 도구 동작을 설명하고, 기대 통신표와 칸을 맞춰 대조한다. 기대와 다른 칸 두 개(정책 위반)를 찾는다.
- 핵심 개념: 통신 행렬, 기대와 실제의 차이
- 확인 명령: 학습자가 PC에서 `ping`, 라우터에서 `show access-lists`
- 그림 후보: 화면 3-1 `connectivity_matrix` 도구 결과, 표 3-2 행렬 ↔ 기대 통신표 대조

### 3.3 시험이 덮지 못하는 것
ping 행렬은 HTTP·SSH 같은 TCP 서비스, 차단된 이유(ACL인지 경로인지), 첫 패킷 손실 같은 시간 현상을 보여 주지 않는다. 에이전트에게 `run_cli`로 PC의 `telnet <주소> 80`이나 `curl`을 쓰게 하거나, 학습자가 직접 시험한다. 에이전트의 `ping` 도구는 ARP 해석 전 손실을 무시하므로 PC 명령 프롬프트의 첫 ping과 결과가 다를 수 있다.
- 핵심 개념: 시험 빈칸, TCP 시험, 첫 패킷 손실
- 확인 명령: PC의 `telnet <주소> 80`, `curl http://<주소>/`, `show access-lists`
- 그림 후보: 표 3-3 도구가 시험하는 것과 사람이 더 시험할 것

### 3.4 장애 전환 시험 맡기기
"HQ-D1의 업링크를 내렸다가 HSRP가 넘어가는지 보고 원상복구해줘"를 보내고, 도구 기록에서 `shutdown` → `show standby brief` → `no shutdown` → 다시 `show standby brief` 순서를 확인한다. 원상복구 뒤 HQ-D1이 Active로 돌아오지 않는 것을 학습자가 직접 발견하고(preempt 누락), 수정 요청과 재시험을 한다. 시험 전후의 상태를 표로 남긴다.
- 핵심 개념: 장애 전환 시험, 원상복구 확인, 시험으로 찾은 결함
- 확인 명령: `show standby brief`, `show interfaces status`, `show ip interface brief`
- 그림 후보: 표 3-4 장애 전환 시험 기록(단계, 명령, 기대, 실제), 도식 3-1 HSRP Active 이동

## 실습
### 실습 3-1 정책 대조 점검 (약 40분) — 랩 `ni-03a-policy-matrix` 검증+(ni-03a-policy-matrix)
- 상황: 정기 점검 티켓 NI-0301. 시작망은 공통 n3 축소판(`labs/src/ni-01a-first-session.mjs`의 `buildN3`, 장비 18대: 본사 분배 HQ-D1·HQ-D2와 접근 HQ-A1·HQ-A2, 데이터센터 DC-R1·DC-SW1·서버 3대, 부산 BS-R1·BS-SW1·PC 3대, OSPF 영역 0·30, ACL DC-IN). DC-IN에 정책 위반 두 건을 심어 두었다(손님 차단 줄이 허용 줄 뒤로 밀려 손님 → 서버 ping·웹 허용, 영업 → 업무 서버 허용 줄의 포트가 8080이라 영업 → SRV-APP 웹 차단). 학습자에게는 위반 내용을 알리지 않고 접근 정책표만 준다.
- 하는 일: 기대 통신표 작성 → 에이전트에게 전체 통신 점검 요청 → 행렬과 대조, `connectivity_matrix`가 ping만 한다는 점에서 시험 빈칸 표시 → 웹 줄은 PC의 `curl`로 시험(어시스턴트가 run_cli로 PC에서 curl을 칠 수 있다) → 위반 두 건의 원인을 `show access-lists` 적중 수로 확인 → 수정(에이전트 또는 직접) → 재점검 → 채점.
- 확인: 기대 통신표의 모든 줄 일치, ACL 적용 위치 유지, permit ip any any 같은 우회 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(`src/agent/tools.js` connectivity_matrix, PC `curl`, `src/grader/index.js` tcp 검사). 이름 ACL의 순번은 저장·불러오기 때 10 간격으로 다시 매겨진다(지문의 순번은 이 값에 맞췄다). 시험 `test/labs-ni.test.js`: 다른 풀이 100%, 틀린 답 3~5개, 같은 풀이를 가짜 모델이 어시스턴트 도구 호출로 실행해 100%.

### 실습 3-2 HSRP 장애 전환 시험 (약 40분) — 랩 `ni-03b-failover-test` 검증+(ni-03b-failover-test)
- 상황: 분기 이중화 시험 티켓 NI-0302. HQ-D1(우선순위 110, Gi0/1 추적 감소 20)이 VLAN 10·20의 Active이고, 시험 뒤 원상복구까지가 티켓 범위다. HQ-D1의 VLAN 10·20 그룹에 preempt가 빠져 있다(티켓에는 쓰지 않음).
- 하는 일: 시험 계획(기록 → HQ-D1 Gi0/1 shutdown → 전환 확인 → no shutdown → 원상복구 확인)을 요청문에 적어 전송 → 도구 기록으로 시험 단계 확인 → 원상복구 뒤 상태를 학습자가 확인(HQ-D1이 Standby에 머묾) → preempt 누락 발견과 수정 → 재시험 → 채점.
- 확인: 시험 중 HQ-D2가 Active이고 통신 유지, 시험 뒤 HQ-D1 Active 복귀, 내렸던 업링크 up, PC의 게이트웨이 ping 성공.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(HSRP 상태 기억과 preempt, 채점 `failover` 검사가 망 복사본에서 같은 시험을 재현). 시험 `test/labs-ni.test.js`: 다른 풀이 100%, 틀린 답 3~5개, 같은 풀이를 가짜 모델이 어시스턴트 도구 호출로 실행해 100%.

## 채점
- ni-03a-policy-matrix: `ping`(손님 → SRV-WEB·SRV-APP expect false, 개발 → SRV-APP, 부산 → SRV-PAY), `tcp`(손님 → SRV-WEB 80 expect false, 영업·개발·부산 → SRV-APP 80 성공, 경영지원 → SRV-APP 80 expect false, 경영지원 → SRV-WEB 80 성공, 영업 → SRV-PAY 443 expect false), `config`(ACL 적용 위치 유지, permit ip any any 없음).
- ni-03b-failover-test: `show`(HQ-D1 `show standby brief`의 Vl10·Vl20 Active·P), `config`(HQ-D1 standby 10·20 preempt), `iface`(HQ-D1 Gi0/1 up), `ping`(PC → 가상 게이트웨이, PC → SRV-WEB), `failover` 두 개(Gi0/1 장애 때 HQ-D2 Active와 통신 유지, Gi0/1 복구 뒤 HQ-D1 Active 복귀).
- 기대 통신표와 시험 기록은 제출물로 둔다.

## 영상
- 강의편(약 10분): "에이전트 점검 결과 전부 OK, 그런데 손님이 사내 서버에 들어간다"는 장면으로 훅(랩 ni-03a-policy-matrix에서 재현) → 기대 통신표의 허용·차단 줄 → 행렬이 보여 주는 것과 못 보여 주는 것 → 장애 전환 시험과 원상복구 → 시험으로 결함을 찾는 흐름 → 정리, 다음 편(변경 요청) 예고.
- 실습편(약 10분): ni-03b-failover-test 초기화 → 시험 요청 → 도구 기록 펼치기 → 에이전트 요약은 "정상 복구"인데 학습자가 `show standby brief`로 HQ-D2가 아직 Active인 것을 확인하는 장면 → preempt 수정 → 재시험 → 채점 100%.

## 실제 장비와의 차이
- `connectivity_matrix`는 단말 쌍마다 ping 2회만 보낸다(`src/agent/tools.js` 192줄). 실제 운영 점검 도구는 서비스 포트·지연·손실률을 함께 본다.
- 에이전트의 `ping`과 채점기는 ARP 해석 전 손실을 무시한다(`src/index.js` 46줄). PC 명령 프롬프트의 ping은 첫 패킷이 실패할 수 있다(`docs/sim-mode.md` 41줄).
- HSRP 전환은 즉시 일어난다. 실제로는 hello·hold 타이머만큼 걸린다.

## 확인 문제 후보
- 정책 문장 세 개를 기대 통신표의 줄로 바꾸게 한다(목표 1).
- 행렬 결과와 기대 통신표를 주고 위반과 시험 빈칸을 나눠 찾게 한다(목표 2).
- 장애 전환 시험 도구 기록을 주고 원상복구가 빠진 단계를 찾게 한다(목표 3).
- "ping이 실패했다"는 결과만으로 알 수 없는 것과 추가로 볼 명령을 쓰게 한다(목표 4).

## 참고 자료
- [1] RFC 2281 Cisco Hot Standby Router Protocol (HSRP) (원고 쓸 때 URL 확인)
- [2] NIST SP 800-115 Technical Guide to Information Security Testing and Assessment (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: TCP 서비스 시험 도구가 없다(`run_cli`로 PC의 `telnet <주소> <포트>`를 쓰게 할 수는 있음). 시험 도구를 더할지 정한다.
- 빈 곳: 대화·도구 기록을 파일로 내보내는 기능이 없어 시험 기록을 학습자가 옮겨 적어야 한다.
- 에이전트의 장애 전환 시험이 원상복구를 빠뜨리면 망이 바뀐 채로 남는다. 시험 전 상태 저장·되돌리기(archive, configure replace)가 엔진에 있으면 안전장치로 쓸 수 있다(`docs/content-pack-estimate.md` 4절 우선 2).
- 소유자의 「3층 AI 시스템」 연동은 보류다.

# 9장. IP 전화와 음성 VLAN

- 팩: NB 라우팅과 IP 서비스 · 장 9 / 전체 10
- 선수: NA 4장(VLAN, 트렁크, 802.1Q), NA 5장(라우터 하위 인터페이스), NB 4장(DHCP 풀·옵션)
- 시나리오: 누리마켓 본사에 IP 전화를 들이는 설계(음성 VLAN, CME 위치)를 정한다. 실습 9-1은 본사 영업팀 토폴로지(영업 VLAN 10 `10.20.10.0/24`, 음성 VLAN 50 `10.20.50.0/24`, CME가 DHCP를 직접 맡음)로 한다
- 분량 목표: 교재 약 26쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nb-09a-voip-cucme, test/voip.test.js 337·388행 다른 정답·오답). 등록 실패 사유·PoE·CDP 음성 VLAN 알림은 엔진 있음(test/voip.test.js 75~155행). 검증+(nb-09b-phone-registration-ts, test/labs-nb.test.js 다른 정답 1종·오답 3종)

## 장의 질문
전화기와 PC가 케이블 하나를 나눠 쓸 때 두 트래픽을 어떻게 가르고, 전화기는 전원·주소·설정 파일·내선 번호를 어떤 순서로 받아 통화할 수 있게 되는가?

## 학습 목표
1. 전화기 한 대에 스위치 포트와 PC 포트가 있을 때 음성은 음성 VLAN(태그), 데이터는 데이터 VLAN(태그 없음)으로 나뉘는 것을 MAC 주소 표로 확인한다.
2. 음성 VLAN, PoE, CDP의 역할을 설명하고 `switchport voice vlan`과 CoS 신뢰 설정을 한다.
3. 전화기 등록 순서(전원 → CDP로 음성 VLAN → DHCP와 옵션 150 → TFTP 설정 파일 → SCCP 등록)를 도식으로 설명한다.
4. CME의 `telephony-service`, `ephone-dn`, `auto assign`을 설정하고 `show ephone registered`로 등록과 내선 번호를 확인한다.
5. 등록되지 않은 전화기의 원인을 등록 순서를 따라 단계별로 좁혀 찾는다.

## 새로 설명하는 개념
- 음성 VLAN: 액세스 포트에 데이터 VLAN과 함께 두는 두 번째 VLAN. 전화기는 태그를 달고, 뒤의 PC는 태그 없이 보낸다.
- IP 전화 등록: 전화기가 통화 서버에 자기를 알리고 내선을 받는 과정. SCCP(TCP 2000).
- CME: 라우터에 들어간 통화 서버. `telephony-service`, `max-ephones`, `max-dn`, `ip source-address`, `create cnf-files`.
- 내선 번호(`ephone-dn`)와 전화기(`ephone`): 번호 묶음과 전화기의 구분, `auto assign`, `button`.
- PoE: 스위치 포트가 케이블로 전원을 주는 것. `show power inline`(색인에 없음, 열린 문제 참조).
- CDP의 음성 VLAN 알림: 스위치가 CDP로 전화기에 음성 VLAN 번호를 알려 주는 것. CDP 일반은 NF 5장(색인 조정 필요).
- CoS와 신뢰 경계: 802.1Q 태그의 우선순위 3비트, 전화기를 감지했을 때만 믿는 설정(설명 위주, 효과는 시뮬레이터에 없음).
- DHCP 옵션 150: 전화기에 TFTP 서버 주소를 알려 주는 옵션(TFTP 자체는 NF 1장).

## 준비와 완료 기준
- 준비: 8장까지 완료. 랩 `nb-09a-voip-cucme`.
- 완료 기준: `nb-09a`에서 Phone1~3이 1001~1003으로 등록되고 세 쌍의 통화가 "연결됨", PC1·PC2가 데이터 VLAN 주소를 받으며 채점 100%.

## 절 구성
### 9.1 케이블 하나에 전화기와 PC
`nb-09a`의 Phone1 뒤에 PC1이 붙은 구성을 보고, 스위치 포트 하나에 두 장비가 있다는 데서 출발한다. 설정이 끝난 뒤 SW1의 `show mac address-table`에 같은 Fa0/1에 VLAN 100(전화기 MAC)과 VLAN 10(PC MAC)이 함께 있는 것을 보여 음성 VLAN을 정의한다. 액세스 포트인데 VLAN이 둘이라는 점을 NA 4장의 트렁크와 비교한다.
- 핵심 개념: 음성 VLAN, 데이터 VLAN, 전화기의 PC 포트
- 확인 명령: `show mac address-table`, `show interfaces fa0/1 switchport`(Voice VLAN 줄)
- 그림 후보: 도식 9-1 전화기 하나를 지나는 두 트래픽, 화면 9-1 같은 포트의 두 VLAN

### 9.2 전원과 이웃 알림: PoE와 CDP
전화기는 전원 어댑터 없이 스위치 포트로 전원을 받는다는 것을 `show power inline`의 포트별 전력 칸으로 보이고 PoE를 정의한다. 스위치가 CDP로 전화기에 음성 VLAN 번호를 알려 준다는 것을 `show cdp neighbors`의 전화기 줄과 함께 설명하고, 포트에서 CDP를 끄면 전화기가 데이터 VLAN에 들어가는 것을 시험으로 보인다.
- 핵심 개념: PoE, CDP, 음성 VLAN 알림
- 확인 명령: `show power inline`, `show cdp neighbors`
- 그림 후보: 화면 9-2 `show power inline`, 화면 9-3 전화기가 보이는 `show cdp neighbors`

### 9.3 음성 VLAN과 CoS 신뢰 설정
SW1의 Fa0/1~3에 `switchport access vlan 10`, `switchport voice vlan 50`을 넣고 Gi0/1을 트렁크로 고정한다. 802.1Q 태그 안의 CoS 3비트를 정의하고, 전화기를 감지했을 때만 CoS를 믿게 하는 `mls qos trust device cisco-phone`의 뜻을 신뢰 경계로 설명한다. 시뮬레이터는 이 설정을 저장·표시만 하고 음질이나 대기열에 반영하지 않는다는 점을 밝힌다.
- 핵심 개념: `switchport voice vlan`, CoS, 신뢰 경계, `mls qos`
- 확인 명령: `show mls qos interface fa0/1`
- 그림 후보: 도식 9-2 802.1Q 태그 안의 CoS 위치

### 9.4 전화기가 등록되기까지
전원 → CDP로 음성 VLAN 확인 → 음성 VLAN에서 DHCP(옵션 150에 TFTP 주소) → TFTP에서 설정 파일 → CME에 SCCP 등록의 다섯 단계를 도식으로 정의한다. CME에 음성 풀과 `option 150 ip 10.20.50.1`을 만들고 `show ip dhcp binding`에 전화기 임대가 생기는 것을 확인한다. 이 순서가 9.7절 장애 진단의 순서가 된다.
- 핵심 개념: 등록 단계, 옵션 150, 설정 파일, SCCP
- 확인 명령: `show ip dhcp binding`, `show ip dhcp pool`
- 그림 후보: 도식 9-3 등록 다섯 단계(장비·프로토콜·포트)

### 9.5 CME와 내선 번호
`telephony-service` 모드에서 `max-ephones`, `max-dn`, `ip source-address 10.20.50.1 port 2000`, `auto assign 1 to 3`, `create cnf-files`를 한 줄씩 넣는다. `ephone-dn 1`~`3`에 번호를 주고, 등록한 전화기에 내선이 자동으로 붙어 `ephone` 블록(`mac-address`, `button 1:1`)이 생기는 것을 `show running-config`로 확인한다. `show ephone registered`와 `show telephony-service`의 칸을 읽는다.
- 핵심 개념: `telephony-service`, `ephone-dn`, `ephone`, `auto assign`, `button`
- 확인 명령: `show ephone registered`, `show telephony-service`, `show ephone-dn summary`
- 그림 후보: 표 9-1 `ephone-dn`과 `ephone`의 관계, 화면 9-4 `show ephone registered`

### 9.6 통화 시험
전화기 창에서 다른 내선을 걸어 "연결됨"을 확인하고, 통화 중인 번호·없는 번호·등록 안 된 전화기로 걸었을 때 나오는 결과("통화 중", "없는 번호", "등록 안 됨")를 차례로 보인다. `show call active voice brief`로 CME 쪽에서 통화를 확인한다.
- 핵심 개념: 통화 결과, 통화 상태 확인
- 확인 명령: 전화기 창, `show call active voice brief`
- 그림 후보: 화면 9-5 전화기 창 통화 결과

### 9.7 등록되지 않은 전화기 찾기
전화기 세 대가 각각 다른 이유로 등록되지 않은 실습 9-2에서, 9.4절의 순서대로 전원(`show power inline`) → 음성 VLAN(`show cdp neighbors`, 전화기 주소 대역) → DHCP 옵션 150(`show running-config | section dhcp`) → 등록(`show ephone`) 순으로 좁힌다. 한 번에 하나만 고치고 확인하는 절차를 SERIES.md의 장애 실습 순서(증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인)로 쓴다.
- 핵심 개념: 계층 순서 진단, 한 번에 하나 고치기
- 확인 명령: 위 명령 모음, `show ephone unregistered`
- 그림 후보: 도식 9-4 등록 실패 진단 흐름

## 실습
### 실습 9-1 음성 VLAN과 CME 전화기 등록 (약 45분) — 랩 `nb-09a-voip-cucme`
- 상황: 누리마켓 본사 영업팀에 IP 전화기 3대를 들인다. 라우터 CME가 통화 서버와 DHCP 서버를 함께 맡는다.
- 하는 일: (SW1) VLAN 10 SALES·50 VOICE, Gi0/1 트렁크, Fa0/1~3 데이터·음성 VLAN과 CoS 신뢰 → (CME) 제외 범위, 데이터·음성 풀(옵션 150) → (CME) `telephony-service`(전화기 3, 내선 3, SCCP 주소, `auto assign`, `create cnf-files`) → `ephone-dn` 1~3 번호.
- 확인: `show ephone registered`, `show interfaces fa0/1 switchport`, `show cdp neighbors`, `show power inline`, 전화기 창 통화 "연결됨", PC1 `ipconfig`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-09a-voip-cucme).

### 실습 9-2 등록되지 않은 전화기 (약 30분) — 랩 `nb-09b-phone-registration-ts`
- 상황(티켓): "새로 들인 전화기 3대가 모두 화면에 등록 중만 뜨고 전화가 안 된다. Phone1 뒤의 PC도 인터넷이 안 된다."
- 토폴로지: 실습 9-1과 같은 구성(CME, SW1, Phone1~3, PC1·PC2).
- 시작 상태: 9-1 정답에서 세 곳을 바꿈(`drill`로 주입). 음성 풀의 옵션 150이 `10.20.100.10`(없는 TFTP 서버), SW1 Fa0/1 `power inline never`, SW1 Fa0/2 `no cdp enable`.
- 하는 일: (CME) `show ephone`으로 증상 확인 → 옵션 150 주소를 바로잡고 Phone3 등록 확인 → (SW1) `show power inline`으로 Phone1 원인 찾기 → Phone2 주소 대역이 데이터 VLAN인 것에서 CDP 원인 찾기 → 고칠 때마다 재확인.
- 확인: `show ephone registered`에 세 대, 세 쌍 통화 "연결됨", PC1 데이터 VLAN 주소.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-09b-phone-registration-ts, test/labs-nb.test.js 다른 정답 1종·오답 3종). 근거: 실패 사유 `notftp`·`tftp`·`power` test/voip.test.js 75~155행, `phone`·`call` 검사 `src/grader/index.js`.

## 채점
- nb-09a-voip-cucme: `vlan`(VLAN 10 DATA, 100 VOICE), `trunk`(Gi0/1), `show`(Fa0/3 Voice VLAN 100), `config`(CoS 신뢰, 옵션 150, SCCP 주소, `auto assign`), `phone`(Phone1~3 등록·번호), `hostIp`(Phone1 음성 대역, PC1·PC2 데이터 대역), `call`(세 쌍), `ping`. 18항목 26점.
- nb-09b-phone-registration-ts: `nb-09a`의 검사 18항목 26점을 그대로 쓴다(`drill`). `vlan`, `trunk`, `show`(Voice VLAN), `config`(CoS 신뢰, 옵션 150 `10.20.50.1`, SCCP 주소, `auto assign`), `phone`(Phone1~3 등록·번호), `hostIp`(Phone1 음성 대역, PC1·PC2 데이터 대역), `call`(세 쌍), `ping`. 고장 세 곳이 각각 다른 검사를 떨어뜨리는지는 오답 3종으로 확인했다.

## 영상
- 강의편(약 10분): 훅 "전화기는 켜졌는데 뒤에 꽂은 PC가 인터넷이 안 된다. 범인은 스위치 포트 전원 설정 한 줄"(15초, PoE never 재현) → 같은 포트의 두 VLAN(MAC 주소 표) → PoE·CDP 화면 → CoS 위치 도식(효과는 시뮬레이터에 없다고 밝힘) → 등록 다섯 단계 도식 → `ephone-dn`과 `ephone` 관계 표 → 통화 결과 화면 → 정리: "전원, VLAN, 주소, 파일, 등록 순서대로" → 다음 편 예고(지금까지 배운 것을 한 번에).
- 실습편(약 10분): 실습 9-2 초기화 → `show ephone`으로 세 대 모두 미등록 확인 → 옵션 150 오류를 먼저 의심하는 근거 → 수정 후 Phone3만 등록 → `show power inline`으로 Phone1 → Phone2 주소 대역으로 CDP 추적 → 세 쌍 통화 "연결됨" → 채점 100% → 실습 9-1의 설정 요약 화면 → 10장 예고.

## 실제 장비와의 차이
- CoS 신뢰·`mls qos` 설정은 저장·표시만 하고 음성 품질이나 대기열에 영향을 주지 않는다(`src/ios/config-voice.js`, `show mls qos interface` 출력만 있음).
- 음성 매체(RTP)는 흐르지 않는다. 통화 시험은 등록 상태와 매체 경로 유무로 결과를 정한다(`src/engine/voice.js` `callCheck`, 결과 표 32~38행).
- 시뮬레이션 모드에 TFTP 설정 파일 요청과 SCCP 등록이 기록되지 않는다(`src/engine/trace.js`에 SCCP 없음). 9.4절은 도식으로 보인다.
- PoE 예산(스위치 전체 전력 한도)과 장비별 전력 등급 협상은 원고 쓸 때 엔진에서 확인한다.

## 확인 문제 후보
- `show mac address-table`에서 같은 포트에 두 VLAN이 보이는 이유를 쓰게 한다(목표 1).
- 포트에서 CDP를 끄면 전화기가 어느 VLAN에서 주소를 받는지 예측하게 한다(목표 2).
- 등록 다섯 단계를 순서대로 놓고 각 단계에서 쓰는 확인 명령을 짝짓게 한다(목표 3).
- `max-ephones 2`인 CME에 전화기 3대를 붙이면 어떻게 되는지 쓰게 한다(목표 4).
- 실습 9-2의 증상 세 개를 주고 확인 순서를 정당화하게 한다(목표 5).

## 참고 자료
- [1] IEEE 802.3af/at Power over Ethernet (원고 쓸 때 URL 확인)
- [2] IEEE 802.1Q Bridges and Bridged Networks (CoS 필드) (원고 쓸 때 URL 확인)
- [3] RFC 2132 DHCP Options and BOOTP Vendor Extensions. https://www.rfc-editor.org/rfc/rfc2132
- [4] Cisco, Cisco Unified Communications Manager Express System Administrator Guide (원고 쓸 때 URL 확인)
- [5] Cisco, Configuring Voice VLAN, Catalyst 스위치 설정 가이드 (원고 쓸 때 URL 확인)

## 열린 문제
- 개념 색인: PoE, CDP 음성 VLAN 알림, CoS 신뢰 경계, DHCP 옵션 150이 색인에 없거나(PoE·CoS·옵션 150) 다른 장(CDP는 NF 5장)에 있다. `nb-09a`가 모두 요구하므로 NB 9장에 넣자고 제안한다.
- 시나리오: 음성 VLAN은 50(`10.20.50.0/24`)으로 정했고 `nb-09a`가 이 번호를 쓴다. n2에 넣을 때 CME 위치(`HQ-R1`)를 정해야 한다. 그 경우 전화기 DHCP가 릴레이를 거치는데, 릴레이를 거친 전화기 등록은 엔진 시험이 없다(`src/engine/voice.js` 117~119행은 `serverDev`의 풀을 읽는다). 랩을 쓰기 전에 확인한다.
- 엔진 빈 곳: 시뮬레이션 모드의 TFTP·SCCP 기록.
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-09b-phone-registration-ts`). NG 팩의 장애 드릴과 겹치지 않게, 이 장은 등록 단계 이해를 목표로 하고 NG는 n2·n3 위의 고장 주입으로 둔다.

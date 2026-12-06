# D-11. HSRP preempt 누락

- 팩: NG 장애 처리 드릴 · 드릴 11 / 20 · 계층 L3 이중화 · 영상 V-10
- 선수: NG 3, NB(HSRP)
- 바탕 랩: `ccna-16-hsrp`(연구동 LAN, GW-A·GW-B·UP·SW-LAN)
- 예상 시간: 25분

## 상황(티켓)
INC-D11(신고: 네트워크 감시). "어젯밤 GW-A 업링크가 잠깐 끊겼다 돌아왔다. 업링크는 정상인데 연구동 트래픽이 아직 예비 라우터 GW-B로 나간다. 사용자 신고는 없다. 지난달 GW-A 설정을 정리한 적이 있다."

## 토폴로지(바탕 랩)
GW-A Gi0/0(172.16.60.2)·GW-B Gi0/0(172.16.60.3)이 SW-LAN에 붙고, 가상 IP 172.16.60.254로 HSRP 그룹 60(버전 2)을 쓴다. 설계는 GW-A 우선순위 150·선점, GW-B 120·선점, GW-A가 업링크 Gi0/1을 추적해 끊기면 60을 뺀다.

## 주입
```
GW-A
interface GigabitEthernet0/0
 no standby 60 preempt
interface GigabitEthernet0/1
 shutdown
 no shutdown
```
(업링크를 내렸다 올려 역할이 GW-B로 넘어간 상태를 만든다.)

## 증상
PC1·PC2 → SRV `ping`은 성공한다. GW-A `show standby brief`에서 우선순위 150인데 Standby이고, GW-B가 우선순위 120으로 Active다.

## 기대 진단 경로
1. 증상: 통신은 되지만 Active가 설계와 다르다. 업링크는 복구되었다.
2. 가설: (가) 추적 때문에 우선순위가 아직 낮음, (나) GW-A 선점 꺼짐, (다) GW-B 우선순위가 더 높게 바뀜.
3. 확인 명령: 양쪽 `show standby brief`(GW-A 150, GW-B 120 → (가)(다) 버림. GW-A 줄에 P 표시 없음) → GW-A `show standby`("Preemption disabled") → `show running-config interface GigabitEthernet0/0` → PC1 `tracert 10.16.100.10`(첫 홉 응답 주소로 지나는 라우터 확인).
4. 원인: 설정 정리 때 `standby 60 preempt`가 빠져, 우선순위가 돌아와도 Active를 되찾지 않는다.

## 조치
```
GW-A
interface GigabitEthernet0/0
 standby 60 preempt
```

## 재발 확인
GW-A `show standby brief`(150 P Active), GW-B(120 P Standby), 업링크를 다시 내렸다 올려 GW-A가 Active를 되찾는지 시험한다. 저장한다.

## 장애 보고서 요구 항목
양쪽 역할·우선순위·P 표시 비교, 장애 경과(업링크 끊김 → 추적 감소 → 넘어감 → 복구 → 되찾지 못함), 조치, 재발 방지(이중화 시험을 변경 확인 점검표에 포함).

## 난이도
상. 사용자 증상이 없고, 경과를 시간 순서로 재구성해야 하며, 시뮬레이터에는 HSRP 상태 변화 로그가 없다.

## 채점
바탕 랩 검사 전체. 주입 뒤 a-active, b-standby가 실패하고 조치 뒤 100%다. a-active는 "150 P Active"를 요구하므로 선점 설정까지 확인한다.

## 영상 시놉시스
V-10(약 8분): 티켓 → 통신 정상인데 왜 장애인가(단일 장애점·비대칭 경로) → `show standby brief` 두 장비 → P 표시 → 경과 도식 → 조치 → 업링크 다시 끊어 재시험 → 채점.

## 엔진
엔진 있음(바탕 랩 ccna-16-hsrp 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드·HSRP 상태 변화 로그·HSRP 역할 저장

## 실제 장비와의 차이
실제 장비는 `%HSRP-5-STATECHANGE` 로그로 경과를 남기지만 시뮬레이터에는 없다(`src/network.js` 220~268행). 원고에서 실제 로그 예시는 따로 싣는다.

## 열린 문제
HSRP 역할은 저장되지 않는다. 주입 상태를 저장한 뒤 다시 불러오면 GW-A가 Active로 돌아오고 a-active만 실패한다(선점 P 표시 없음). 랩 파일로 낼 때는 지문의 첫 단계에 "GW-A Gi0/1을 내렸다 올려 장애를 재현한다"를 넣거나, 랩 불러오기 후 실행 단계(power-cycle 같은 runStep)를 지원해야 한다.

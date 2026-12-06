# D-16. GRE 터널 목적지 오류

- 팩: NG 장애 처리 드릴 · 드릴 16 / 20 · 계층 L3 터널 · 영상 V-14
- 선수: NG 3, NB(GRE)
- 바탕 랩: `nb-08a-ppp-chap-gre`(누리마켓 본사–부산 물류센터, HQ·BR·ISP)
- 예상 시간: 20분
- 엔진: 검증+(ng-d16-gre-tunnel)

## 상황(티켓)
INC-D16(신고: 부산 물류센터). "부산 PC가 본사 PC에 닿지 않는다. 부산 인터넷은 된다. 어제 부산 라우터 BR을 교체하고 설정을 옮겼다."

## 토폴로지(바탕 랩)
HQ는 ISP1과 PPP·CHAP 직렬 회선(HQ Se0/1/0 203.0.113.2/30, ISP 203.0.113.1)으로, BR은 이더넷(BR Gi0/0 203.0.113.6/30, ISP 203.0.113.5)으로 ISP에 붙는다. HQ·BR은 Tunnel0(10.255.0.1/30 ↔ 10.255.0.2/30) GRE 터널로 본사 영업 LAN 10.20.10.0/24(PC-HQ 10.20.10.10)와 부산 영업 LAN 10.30.10.0/24(PC-BR 10.30.10.10)를 잇는다. ISP에는 사설망 경로가 없다.

## 주입
```
BR
interface Tunnel0
 tunnel destination 203.0.113.20
```

## 증상
PC-HQ ↔ PC-BR `ping`과 HQ → 10.255.0.2 `ping`이 실패한다. BR·HQ의 Tunnel0은 모두 up/up이다. 양쪽 인터넷 통신과 PPP 회선은 정상이다.

## 기대 진단 경로
1. 증상: 터널 너머만 안 된다. 터널 인터페이스는 up이라 "터널은 정상"으로 보인다.
2. 가설: (가) 터널 경로(다음 홉이 터널인지), (나) 터널 출발지·목적지, (다) 밑바탕 공인 경로.
3. 확인 명령: BR `show ip interface brief`(Tunnel0 10.255.0.2 up/up) → HQ `ping 10.255.0.2`(실패) → BR `show interfaces Tunnel0`(Tunnel source 203.0.113.6, destination 203.0.113.20) → HQ `show interfaces Tunnel0`(Tunnel source 203.0.113.2, destination 203.0.113.6) → 두 값 비교.
4. 원인: 설정을 옮기면서 목적지 주소를 잘못 적었다. GRE 터널은 목적지로 가는 경로(BR의 기본 경로)만 있으면 up이 되므로 상태로는 드러나지 않는다.

## 조치
```
BR
interface Tunnel0
 tunnel destination 203.0.113.2
```

## 재발 확인
HQ `ping 10.255.0.2`, PC-HQ ↔ PC-BR `ping`, 양쪽 `show interfaces Tunnel0`의 source·destination이 서로 엇갈려 맞는지 확인. 저장한다.

## 장애 보고서 요구 항목
터널 양 끝의 source·destination 표, "up/up인데 안 된다"의 이유, 조치, 재발 방지(터널 설정 후 터널 건너편 주소 `ping`을 확인 점검표에 넣기, keepalive 검토).

## 난이도
중. 인터페이스 상태를 믿으면 다른 곳을 찾게 된다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 tunnel-ping, pc-pc, pc-pc2가 실패했다(hq-tunnel·br-tunnel은 통과 유지). 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-14(약 6분): 티켓 → Tunnel0 up/up 화면 → "그런데 건너편이 안 된다" → 양쪽 `show interfaces Tunnel0` 나란히 → 주소 한 자리 차이(203.0.113.2와 203.0.113.20) → 조치 → 채점 → GRE keepalive 한 마디.

## 엔진
검증+(ng-d16-gre-tunnel). 랩 파일 `labs/src/ng-d16-gre-tunnel.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기

## 실제 장비와의 차이
실제 IOS도 keepalive가 없으면 목적지로 가는 경로만으로 터널이 up이 된다. 시뮬레이터의 GRE keepalive 지원 여부는 확인하지 않았으므로 원고에서 keepalive로 down을 만드는 시연은 하지 않는다.

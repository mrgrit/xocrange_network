# D-05. 의도하지 않은 STP 루트 선출

- 팩: NG 장애 처리 드릴 · 드릴 5 / 20 · 계층 L2 · 영상 V-05
- 선수: NG 2
- 바탕 랩: `na-06a-stp-tuning`(누리마켓 부산 물류센터 설비망, DIST-N·DIST-S·LINE-1 삼각형)
- 예상 시간: 20분
- 엔진: 검증+(ng-d05-stp-root)

## 상황(티켓)
INC-D05(신고: 네트워크 감시). "부산 물류센터 작업동 정기 점검에서 DIST-N과 DIST-S 사이 링크가 차단 상태로 보인다. 사용자 신고는 없다. 라인 스위치 LINE-1은 지난주 교체 장비다."

## 토폴로지(바탕 랩)
DIST-N·DIST-S·LINE-1이 삼각형으로 연결된다(설비망 10.30.200.0/23). 설계는 VLAN 200 MES(10.30.200.0/24) 루트 DIST-N, VLAN 201 QC(10.30.201.0/24) 루트 DIST-S, 서로 백업 루트(28672)이고, LINE-1 업링크 한쪽이 VLAN마다 차단된다(VLAN 200은 Gi0/2, VLAN 201은 Gi0/1). 분배 스위치 사이 링크(Gi0/1)는 두 VLAN 모두 전달해야 한다.

## 주입
```
LINE-1
spanning-tree vlan 200,201 priority 4096
```

## 증상
HMI-1 → MES-SRV(10.30.200.10), QC-PC → QC-SRV(10.30.201.10) `ping`은 성공한다. 그러나 DIST-N–DIST-S 링크가 차단되어 모든 트래픽이 라인 스위치를 거친다.

## 기대 진단 경로
1. 증상: 통신은 되지만 경로가 설계와 다르다. 2계층 경로를 정하는 것은 루트 위치다.
2. 가설: (가) 루트가 바뀜, (나) 링크 비용 변경, (다) 포트 우선순위 변경.
3. 확인 명령: LINE-1 `show spanning-tree vlan 200`("This bridge is the root", Bridge ID Priority 4296 (priority 4096 sys-id-ext 200), 모든 포트 Desg FWD) → DIST-N `show spanning-tree vlan 200`(Root ID가 LINE-1 MAC, Root 포트 Gi0/2) → 각 장비에서 Altn BLK 포트 위치 확인 → LINE-1 `show running-config | include spanning-tree`.
4. 원인: 교체 장비에 다른 현장의 루트 설정이 남아 있었다.

## 조치
```
LINE-1
no spanning-tree vlan 200,201 priority
```

## 재발 확인
DIST-N에서 VLAN 200 "This bridge is the root", DIST-S에서 VLAN 201 루트, LINE-1 Gi0/2(VLAN 200)·Gi0/1(VLAN 201) Altn BLK, DIST-S Gi0/1 Root FWD(분배 스위치 사이 링크 전달). 두 `ping`. 저장한다.

## 장애 보고서 요구 항목
영향(통신 정상, 경로 비효율·단일 장애점), 루트 ID 비교, 차단 포트 전후 위치, 조치, 재발 방지(교체 장비 투입 전 `show running-config | include spanning-tree` 점검, 루트 가드는 NH에서).

## 난이도
중. 사용자 증상이 없어 `show` 출력만으로 설계와 비교해야 한다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 root200, root201, blk200, blk201, core-link가 실패했다(p200·p201은 성공 유지). 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-05(약 7분): 티켓 "신고 없는 장애" → `ping`은 성공 → 루트 위치 도식(설계 vs 지금) → `show spanning-tree vlan 200` 세 장비 비교 → 원인 → 조치 → 차단 포트가 제자리로 → 채점.

## 엔진
검증+(ng-d05-stp-root). 랩 파일 `labs/src/ng-d05-stp-root.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·STP 루트 변화 로그

## 실제 장비와의 차이
시뮬레이터는 루트 변화와 토폴로지 변경을 로그로 남기지 않는다(`src/network.js` 220~268행). 실제 장비에서 쓰는 토폴로지 변경 횟수·시각 확인은 설명만 한다.

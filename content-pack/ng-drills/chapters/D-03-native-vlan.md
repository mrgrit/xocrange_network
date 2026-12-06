# D-03. native VLAN 불일치

- 팩: NG 장애 처리 드릴 · 드릴 3 / 20 · 계층 L2 · 영상 V-03
- 선수: NG 2, NF 4(로그 읽기)
- 바탕 랩: `na-05a-router-on-a-stick`(누리마켓 본사)
- 예상 시간: 20분
- 엔진: 검증+(ng-d03-native-vlan)

## 상황(티켓)
INC-D03(신고: 개발팀). "개발팀 PC에서 SW-B 관리 화면에 접속이 안 된다. 업무용 PC 통신은 모두 정상이다. 지난주 SW-B를 교체하면서 설정을 다시 넣었다."

## 토폴로지(바탕 랩)
D-02와 같다. 관리 VLAN 99를 트렁크의 native VLAN으로 쓰고, SW-B 관리 주소 10.20.99.12(게이트웨이 10.20.99.1)는 VLAN 99에 있다.

## 주입
```
SW-B
interface GigabitEthernet0/2
 no switchport trunk native vlan 99
```

## 증상
PC-LAB1 → SW-B 관리 주소 10.20.99.12 `ping`이 실패한다. 사용자 VLAN 20·30·40 사이 통신은 모두 정상이다. 양쪽 트렁크는 trunking 상태다.

## 기대 진단 경로
1. 증상: 사용자 VLAN은 정상이고 관리 통신만 안 된다. 관리 VLAN이 트렁크에서 태그 없이 다니는 native라는 점이 단서다.
2. 가설: (가) SW-B 관리 SVI·주소, (나) 기본 게이트웨이, (다) 트렁크 native VLAN.
3. 확인 명령: SW-B `show ip interface brief`(Vlan99 up) → 양쪽 `show interfaces trunk`의 Native vlan 칸 비교(SW-A Gi0/2 99, SW-B Gi0/2 1) → 양쪽 `show logging`의 `%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/2 (1), with SW-A GigabitEthernet0/2 (99).`
4. 원인: 교체 장비에 native VLAN 설정을 넣지 않아 기본값 1로 남았다.

## 조치
```
SW-B
interface GigabitEthernet0/2
 switchport trunk native vlan 99
```

## 재발 확인
PC-LAB1 → 10.20.99.12 `ping`, 양쪽 Native vlan 칸 일치, 이후 `show logging`에 불일치 메시지가 더 쌓이지 않는지 본다. 저장한다.

## 장애 보고서 요구 항목
영향(관리 통신만), 트렁크 양쪽 Native vlan 값, 로그 한 줄(시각 포함), 조치, 재발 방지(장비 교체 때 트렁크 설정 점검표에 native 항목 넣기).

## 난이도
중. 사용자 통신이 정상이라 트렁크를 의심하기 어렵고, 양쪽 출력을 비교해야 보인다.

## 채점
바탕 랩 검사 전체 + 추가 `show` 두 개(native-a2: SW-A Gi0/2 native VLAN 99, native-b: SW-B Gi0/2 native VLAN 99). 바탕 검사 native-sw는 SW-A Gi0/1만 보므로, SW-A Gi0/2를 1로 바꿔 "맞추는" 오답(관리 통신이 태그를 달고 넘어가 `ping`이 된다)을 잡으려고 넣었다. 랩 파일의 시작 상태에서 p-mgmt, native-b가 실패한다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-03(약 7분): 티켓 → 관리 통신만 안 되는 이상한 증상 → SVI 정상 → 트렁크 두 장비 출력을 나란히 → native 칸 차이 → CDP 로그로 재확인 → 조치·채점 → "native를 사용자 없는 VLAN으로 두는 이유" 한 마디(시나리오 계획의 native 전용 999).

## 엔진
검증+(ng-d03-native-vlan). 랩 파일 `labs/src/ng-d03-native-vlan.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기

## 실제 장비와의 차이
실제 장비는 CDP 광고 주기(60초)마다 불일치 메시지를 반복해서 남긴다. 시뮬레이터의 메시지 반복 횟수는 원고에서 단정하지 않는다.
랩 파일을 열면 `%CDP-4-NATIVE_VLAN_MISMATCH` 메시지는 로그에 없다. 시뮬레이터는 불일치가 처음 나타날 때만 남기고 불러오기는 로그 없이 계산한다(`src/network.js` diffAndLog). 트렁크 한쪽을 `shutdown`·`no shutdown` 하면 다시 남는다(2026-12-06 확인). 진단 경로의 로그 단계는 이 재현을 먼저 하거나 `show interfaces trunk` 비교로 대신한다.

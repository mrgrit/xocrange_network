# D-03. native VLAN 불일치

- 팩: NG 장애 처리 드릴 · 드릴 3 / 20 · 계층 L2 · 영상 V-03
- 선수: NG 2, NF 4(로그 읽기)
- 바탕 랩: `ccna-03-router-on-a-stick`(직업훈련원 "새솔캠퍼스")
- 예상 시간: 20분

## 상황(티켓)
INC-D03(신고: 실습실 강사). "실습실 PC에서 SW-B 관리 화면에 접속이 안 된다. 수업용 PC 통신은 모두 정상이다. 지난주 SW-B를 교체하면서 설정을 다시 넣었다."

## 토폴로지(바탕 랩)
D-02와 같다. 관리 VLAN 88을 트렁크의 native VLAN으로 쓰고, SW-B 관리 주소는 VLAN 88에 있다.

## 주입
```
SW-B
interface GigabitEthernet0/2
 no switchport trunk native vlan 88
```

## 증상
PC-LAB1 → SW-B 관리 주소 `ping`이 실패한다. 사용자 VLAN 11·22·33 사이 통신은 모두 정상이다. 양쪽 트렁크는 trunking 상태다.

## 기대 진단 경로
1. 증상: 사용자 VLAN은 정상이고 관리 통신만 안 된다. 관리 VLAN이 트렁크에서 태그 없이 다니는 native라는 점이 단서다.
2. 가설: (가) SW-B 관리 SVI·주소, (나) 기본 게이트웨이, (다) 트렁크 native VLAN.
3. 확인 명령: SW-B `show ip interface brief`(관리 SVI up) → 양쪽 `show interfaces trunk`의 Native vlan 칸 비교(SW-A 88, SW-B 1) → 양쪽 `show logging`의 `%CDP-4-NATIVE_VLAN_MISMATCH`.
4. 원인: 교체 장비에 native VLAN 설정을 넣지 않아 기본값 1로 남았다.

## 조치
```
SW-B
interface GigabitEthernet0/2
 switchport trunk native vlan 88
```

## 재발 확인
PC-LAB1 → SW-B 관리 주소 `ping`, 양쪽 Native vlan 칸 일치, 이후 `show logging`에 불일치 메시지가 더 쌓이지 않는지 본다. 저장한다.

## 장애 보고서 요구 항목
영향(관리 통신만), 트렁크 양쪽 Native vlan 값, 로그 한 줄(시각 포함), 조치, 재발 방지(장비 교체 때 트렁크 설정 점검표에 native 항목 넣기).

## 난이도
중. 사용자 통신이 정상이라 트렁크를 의심하기 어렵고, 양쪽 출력을 비교해야 보인다.

## 채점
바탕 랩 검사 전체. 주입 뒤 p-mgmt가 실패하고 조치 뒤 100%다.

## 영상 시놉시스
V-03(약 7분): 티켓 → 관리 통신만 안 되는 이상한 증상 → SVI 정상 → 트렁크 두 장비 출력을 나란히 → native 칸 차이 → CDP 로그로 재확인 → 조치·채점 → "native를 쓰지 않는 VLAN으로 두는 이유" 한 마디.

## 엔진
엔진 있음(바탕 랩 ccna-03-router-on-a-stick 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화와 양쪽 `%CDP-4-NATIVE_VLAN_MISMATCH` 로그 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드

## 실제 장비와의 차이
실제 장비는 CDP 광고 주기(60초)마다 불일치 메시지를 반복해서 남긴다. 시뮬레이터의 메시지 반복 횟수는 원고에서 단정하지 않는다.

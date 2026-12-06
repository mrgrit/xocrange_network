# D-01. 액세스 포트 VLAN 오배정

- 팩: NG 장애 처리 드릴 · 드릴 1 / 20 · 계층 L2 · 영상 V-01
- 선수: NG 2(2계층 점검표)
- 바탕 랩: `ccna-02-vlan-trunk`(디자인 스튜디오 "모래섬", DS1·AS1·AS2)
- 예상 시간: 15분

## 상황(티켓)
INC-D01(신고: 회계팀). "동쪽 구역 회계팀 PC-E2가 오늘 아침부터 서쪽 회계팀 PC-W2와 파일 공유가 안 된다. 어젯밤 동쪽 구역 자리 배치를 바꿨다."

## 토폴로지(바탕 랩)
DS1 아래 AS1(서쪽)·AS2(동쪽)가 트렁크로 붙는다. VLAN 30 DESIGN, 40 ACCOUNT, 50 음성, 99 관리, native 777. PC-E2는 AS2 Fa0/12(VLAN 40)에 있다.

## 주입
```
AS2
interface FastEthernet0/12
 switchport access vlan 30
```

## 증상
PC-W2 → PC-E2 `ping`이 실패한다. 다른 PC 사이 통신과 트렁크는 정상이다. PC-E2의 주소·게이트웨이 설정은 바뀌지 않았다.

## 기대 진단 경로
1. 증상: 회계 VLAN의 한 단말만 안 된다. 트렁크 문제라면 AS2의 다른 VLAN 40 단말도 안 되어야 하므로 범위는 PC-E2 포트다.
2. 가설: (가) 포트 상태, (나) access VLAN, (다) 단말 설정.
3. 확인 명령: AS2 `show interfaces status`(Fa0/12 connected) → `show vlan brief`(Fa0/12가 VLAN 30 줄에 있음) → `show interfaces fa0/12 switchport`(Access Mode VLAN: 30) → `show mac address-table`(PC-E2 MAC이 VLAN 30에서 배워짐).
4. 원인: 자리 배치 작업에서 Fa0/12를 DESIGN VLAN에 넣었다.

## 조치
```
AS2
interface FastEthernet0/12
 switchport access vlan 40
```

## 재발 확인
PC-W2 → PC-E2 `ping`, AS2 `show vlan brief`, `show mac address-table`에서 PC-E2 MAC이 VLAN 40에 있는지 본다. 저장한다.

## 장애 보고서 요구 항목
영향(단말 한 대), 확인 명령 세 개와 결과 한 줄씩, 원인 포트와 잘못된 VLAN, 조치 명령, 재발 방지(자리 배치 작업 때 포트별 VLAN 표와 대조).

## 난이도
하. 확인 명령 하나로 원인이 드러난다.

## 채점
바탕 랩 검사 전체. 주입 뒤 vlan-as2, ping-account가 실패하고 조치 뒤 100%다(저장·불러오기 후에도 100%).

## 영상 시놉시스
V-01(약 6분): 티켓 → "한 대만 안 된다"로 범위 좁히기 → `show vlan brief`에서 Fa0/12 위치 → `show interfaces switchport` → 조치 → `ping` → 채점 100%.

## 엔진
엔진 있음(바탕 랩 ccna-02-vlan-trunk 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드

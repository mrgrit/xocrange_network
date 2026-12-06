# D-02. 트렁크 허용 VLAN 누락

- 팩: NG 장애 처리 드릴 · 드릴 2 / 20 · 계층 L2 · 영상 V-02
- 선수: NG 2
- 바탕 랩: `ccna-03-router-on-a-stick`(직업훈련원 "새솔캠퍼스", GW1·SW-A·SW-B)
- 예상 시간: 15분

## 상황(티켓)
INC-D02(신고: 방문자 안내 데스크). "방문자 망(GUEST) PC가 교직원·실습실 PC에 닿지 않는다. 어제 스위치 보안 점검으로 트렁크 설정을 정리했다고 한다."

## 토폴로지(바탕 랩)
GW1이 SW-A Gi0/1에 router-on-a-stick으로 붙고, SW-A Gi0/2와 SW-B Gi0/2가 트렁크로 이어진다. VLAN 11 STAFF, 22 LAB, 33 GUEST, native 88(관리). PC-GUEST1은 SW-B Fa0/9(VLAN 33)에 있다.

## 주입
```
SW-A
interface GigabitEthernet0/2
 switchport trunk allowed vlan 11,22,88
```

## 증상
PC-STAFF1 → PC-GUEST1, PC-GUEST1 → PC-LAB1 `ping`이 실패한다. STAFF·LAB 사이와 관리 주소 통신은 정상이다. 트렁크는 양쪽 다 trunking 상태다.

## 기대 진단 경로
1. 증상: 한 VLAN(33)만 다른 VLAN과 안 된다. 단말이 SW-B에 있고 게이트웨이는 SW-A 너머에 있다.
2. 가설: (가) PC-GUEST1 포트 VLAN, (나) SW-A–SW-B 트렁크에서 VLAN 33이 빠짐, (다) GW1 서브인터페이스.
3. 확인 명령: SW-B `show vlan brief`(Fa0/9 VLAN 33, 정상) → SW-A `show interfaces trunk`(Gi0/2 허용 구역 11,22,88) → SW-B `show interfaces trunk`(Gi0/2 허용 구역은 전체. 두 출력을 비교해 SW-A 쪽에서 빠졌음을 확인).
4. 원인: 보안 점검에서 허용 목록을 쓰면서 33을 빠뜨렸다.

## 조치
```
SW-A
interface GigabitEthernet0/2
 switchport trunk allowed vlan all
```
(설계가 허용 목록 방식이면 `switchport trunk allowed vlan add 33`)

## 재발 확인
두 `ping` 재시험, 양쪽 `show interfaces trunk`의 허용·전달 구역 비교. 저장한다.

## 장애 보고서 요구 항목
영향(VLAN 33 전체), 트렁크 네 구역 중 어디서 빠졌는지, 조치 명령, 재발 방지(`allowed vlan` 대신 `allowed vlan add`를 쓰는 작업 규칙).

## 난이도
하. 트렁크 출력의 허용 구역만 읽으면 된다.

## 채점
바탕 랩 검사 전체. 주입 뒤 p-guest, p-guest-lab이 실패하고 조치 뒤 100%다.

## 영상 시놉시스
V-02(약 6분): 티켓 → VLAN 하나만 안 되는 증상 → 단말 포트 정상 확인 → `show interfaces trunk` 네 구역 짚기 → 허용 목록 누락 → `allowed vlan add`와 그냥 `allowed vlan`의 차이 → 조치·채점.

## 엔진
엔진 있음(바탕 랩 ccna-03-router-on-a-stick 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드

## 실제 장비와의 차이
없음. 실제 장비에서도 `switchport trunk allowed vlan <목록>`은 기존 목록을 덮어쓴다.

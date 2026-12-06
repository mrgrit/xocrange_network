# D-14. NAT inside·outside 뒤바뀜

- 팩: NG 장애 처리 드릴 · 드릴 14 / 20 · 계층 서비스 · 영상 V-12
- 선수: NG 3(NAT 점검 순서)
- 바탕 랩: `nb-05a-nat`(누리마켓 본사 경계, BORDER·ISP·REMOTE)
- 예상 시간: 20분
- 엔진: 검증+(ng-d14-nat-inside-outside)

## 상황(티켓)
INC-D14(신고: 전 직원·외부 고객). "사무실 PC가 인터넷에 안 나가고, 외부에서 공개 웹 서버에도 못 들어온다. 어젯밤 BORDER의 인터페이스 설정을 새 템플릿으로 다시 넣었다."

## 토폴로지(바탕 랩)
BORDER Gi0/0이 본사 LAN 10.20.10.0/24(10.20.10.1), Gi0/1이 ISP1 쪽 203.0.113.2/30(ISP 203.0.113.1)이다. 사내 PC는 ACL 1과 Gi0/1 overload로 PAT, 공개 서버 WEB-IN 10.20.10.80은 회사 공인 주소 192.0.2.20으로 정적 NAT된다. 인터넷 사용자 REMOTE는 ISP 뒤 198.51.100.10이다.

## 주입
```
BORDER
interface GigabitEthernet0/0
 no ip nat inside
 ip nat outside
interface GigabitEthernet0/1
 no ip nat outside
 ip nat inside
```
뒤이어 BORDER에서 `clear ip nat translation *`.

## 증상
PC1·PC2 → REMOTE `ping`, REMOTE → 192.0.2.20 접속이 모두 실패한다. `show ip nat translations`에 PAT 항목이 생기지 않는다. 라우팅과 인터페이스 상태는 정상이다.

## 기대 진단 경로
1. 증상: 안 → 밖, 밖 → 안 양방향이 모두 안 되고 변환표가 비어 있다. 라우팅이면 BORDER 자신의 통신도 안 되어야 한다.
2. 가설: (가) NAT 대상 ACL, (나) inside·outside 지정, (다) overload 인터페이스.
3. 확인 명령: BORDER `ping 203.0.113.1`(성공, 라우팅 정상) → `show ip nat statistics`(Outside Interfaces: GigabitEthernet0/0, Inside Interfaces: GigabitEthernet0/1) → `show ip interface GigabitEthernet0/0`("IP NAT is enabled, interface in domain outside") → `show ip nat translations`(정적 항목 192.0.2.20 ↔ 10.20.10.80만, PAT 항목 없음) → `show access-lists 1`.
4. 원인: 템플릿에서 inside와 outside를 바꿔 적었다.

## 조치
```
BORDER
interface GigabitEthernet0/0
 no ip nat outside
 ip nat inside
interface GigabitEthernet0/1
 no ip nat inside
 ip nat outside
```

## 재발 확인
`show ip nat statistics`의 Inside·Outside, PC1 → REMOTE `ping` 뒤 `show ip nat translations`(203.0.113.2:포트 항목), REMOTE → 192.0.2.20, REMOTE → 10.20.10.80 실패 유지. 저장한다.

## 장애 보고서 요구 항목
NAT 점검 순서(지정 → 대상 → 변환표)에 따른 결과, 조치, 재발 방지(템플릿에 인터페이스 역할 주석, 적용 후 `show ip nat statistics` 확인).

## 난이도
중. 변환표가 비어 있는 원인이 여러 가지라 점검 순서를 지켜야 한다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 inside, outside, ping-pc1, ping-pc2, pat-xlate, inbound가 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-12(약 6분): 티켓 → 양방향 실패와 빈 변환표 → BORDER 자신의 `ping` 성공으로 라우팅 배제 → `show ip nat statistics`의 두 줄 → 조치 → 변환표에 항목이 생기는 화면 → 채점.

## 엔진
검증+(ng-d14-nat-inside-outside). 랩 파일 `labs/src/ng-d14-nat-inside-outside.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·`debug ip nat`

## 열린 문제
`clear ip nat translation *`을 빼고 주입하면 정답 때 만들어진 PAT 항목이 남아 pat-xlate 검사가 계속 통과한다. 주입 단계에 반드시 넣는다.

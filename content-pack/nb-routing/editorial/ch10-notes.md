# 10장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 ea4be68(마감 때 레포 HEAD). 실측은 f54eb5b에서 시작했고, 그 사이 커밋(9장 원고)은 src·web·labs·test를 바꾸지 않았다. content-pack/tools는 `shoot.py`만 바뀌었다(`git diff --stat f54eb5b ea4be68 -- src web labs test content-pack/tools`). 마감 때 다섯 스크립트를 ea4be68에서 다시 돌려 원고의 출력과 점수를 맞췄다. 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 명령 블록 C10-01~C10-70(70개)을 다섯 스크립트로 넣고 `tools/check_outputs.py nb-routing 10 --script …`를 스크립트마다 따로 돌렸다. 모두 불일치 0.
  - `examples/ch10/verify-nb-10c-order.txt`(10.2, C10-01~C10-06)
  - `examples/ch10/verify-nb-10a.txt`(10.4, C10-07~C10-23)
  - `examples/ch10/verify-nb-10b.txt`(10.5, C10-24~C10-43)
  - `examples/ch10/verify-nb-10b-nodefault.txt`(10.5 화면 10-4·표 10-11)
  - `examples/ch10/verify-nb-10c.txt`(10.6, C10-44~C10-70, 10.3 표 10-7)
- 설정만 넣고 출력 블록이 없는 명령: C10-01, C10-02, C10-19, C10-31, C10-34. 여러 장비를 한 ID에 묶은 블록(C10-05, C10-12, C10-14, C10-17, C10-20, C10-22, C10-39, C10-40, C10-47, C10-50, C10-53, C10-55, C10-59, C10-60, C10-63, C10-65)은 입력 블록을 장비마다 나누고 출력 블록 하나 또는 둘을 붙였다. check_outputs는 ID 아래의 입력 블록 여러 개 뒤의 출력 블록을 모두 그 ID로 대조한다.
- 표 10-7(n2 ping 표)은 `verify-nb-10c.txt`의 `# C10-99` 구간 출력에서 손으로 옮겼다. 대각선(PC-10 → 10.20.10.11, PC-BS1 → 10.30.10.21)은 자기 자신이라 `TTL=128`이다.
- 채점(원고 절차를 끝까지 따라 한 결과와 예제 파일만 붙여 넣은 결과가 같다)
  - nb-10a: 22항목 37/37. 시작 5/37(PC-L1 → PRN 차단 2, PC-L2 → STAFF 게이트웨이 차단 1, PC-S1 → DIST SSH 거부 1, DIST 텔넷 차단 1).
  - nb-10b: 40항목 100/100. 시작 9/100(PC-12 → R2 텔넷 거부 3, PC-12 → WEB 차단 3, PC-31 → WEB ping 차단 3). 정답에서 R2 `default-information originate`만 빼면 80/100(실패 6항목 20점, 새로 불러온 랩 기준).
  - nb-10c: 57항목 100/100(OUTLINE 3절과 같음). 시작 12/100(차단·부재를 묻는 항목). 네 장비를 저장하지 않으면 92/100(저장 4항목 8점만 실패). 영역별 항목/배점: 라우팅 11/22, 서비스 12/22, 이중화 8/15, 보안 9/14, 부산 13/19, 저장 4/8.
  - nb-10a의 영역 묶음(표 10-8)은 랩 지문에 배점 표가 없어 채점 항목 이름으로 직접 나눴다: 2계층 5/8, 주소·VLAN 간 3/5, DHCP 3/5, OSPF 2/4, NAT 3/6, ACL 3/4, SSH 3/5.
- 화면 10-1~10-8은 `tools/shoot.py nb-routing 10`(지시 `manuscript/shots/ch10.json`)으로 찍고 하나씩 열어 원고와 대조했다. 크기(px): 680×1496, 1520×1376, 1720×600, 1520×1376, 2368×1496, 1720×600, 1720×640, 1520×1376. 화면 10-2는 37항목 가운데 앞 16행이 보이므로 캡션에 스크롤을 적었다. 화면 10-4·10-8은 `modalScroll: "fail"`로 틀린 항목이 보이는 곳까지 내렸다. 화면 10-8은 예제 네 파일을 저장 없이 적용한 상태이다.
- 도식 10-1~10-7을 렌더해 폭을 확인했다(938, 1446, 1474, 1386, 1470, 1194, 1074px). 처음 그린 도식 10-3(구축 순서, 2864px → 1576px)과 10-4(nb-10b 구성, 1642px)는 1550px을 넘어 라벨을 줄이고 subgraph 두 줄 배치로 바꿨다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지 줄·HTML 주석 제외)을 돌려 「그대로」 2곳, 「바로」 2곳, 「가 아니라·이 아니라」 6곳, 「것이다.」 1곳, 「와 같다」 1곳과 「~고,」·「~며,」 같은 쉼표 연결 36곳을 고쳤다. 남은 걸림은 10.4 실습 머리의 `Br4nch!`(랩 지문의 시험용 암호 값) 한 곳이다.
- DOCX: `tools/build_docx.py nb-routing 10` → `docx/ch10-routing-review.docx`.

## 대조한 근거(실제 장비 동작)

- ICMP 목적지 도달 불가의 코드(네트워크·호스트 도달 불가, 관리상 금지 13): RFC 1812 5.2.7.1(참고 자료 [1]).
- OSPF 외부 경로와 외부 유형 2 metric(기본 경로 `O*E2`): RFC 2328([2]).
- NAPT(PAT)의 포트 변환: RFC 3022([3]).
- 참조 대역폭과 비용(직렬 1.544 Mbps: 100 기준 64, 1000 기준 647): C10-27·C10-30의 metric 65·648과 IOS의 비용 계산식(참조 대역폭 ÷ 인터페이스 대역폭의 정수부, 최소 1)이 맞는다.
- HSRP 기본 타이머(hello 3초, hold 10초), 버전 1 그룹 범위 0~255: Cisco IOS 기본값.

## 확인이 필요한 사실

- 실제 IOS의 동적 NAT 제한 시간 기본값(ICMP 60초, DNS 60초, UDP 300초, TCP 86400초). 원고 10.7에 「ICMP·DNS 1분, UDP 5분, TCP 하루」로 적었다. Cisco NAT 명령 참조로 대조가 필요하다.
- vty의 `transport input` 기본값(IOS 버전·플랫폼별). 원고는 「버전과 플랫폼에 따라 다르다」로만 적었다.
- Windows `ping`이 ICMP 코드 0·1·13을 받았을 때 보이는 문구. 원고는 「운영체제가 코드마다 정한다」로만 적었다.
- 실제 IOS에서 vty 0 4만 설정했을 때 vty 5 15로 들어온 텔넷의 동작(`login`이 있고 암호가 없으면 `Password required, but none set`). IOS 기본 vty 설정에 `login`이 있다는 전제에서 엔진과 같다고 판단했으나 장비 대조는 하지 않았다.

## 고친 사실(시놉시스·랩 문구 대비)

- nb-10b 채점 항목 「참조 대역폭 1000 (R1 → LAN-R3 비용 2)」는 참조 대역폭을 바꾸지 않아도 통과한다. LAN-R3까지 Gigabit 링크 두 개이고 Gigabit의 비용은 기준 100에서도 1000에서도 1이라 metric이 2로 같다. 원고는 C10-27(DMZ metric 65)과 C10-30(648)을 나란히 두어 직렬 경로로 판단하게 했다. R1의 참조 대역폭은 이 항목 하나로만 채점되므로 R1에 `auto-cost`를 빠뜨려도 감점이 없다(아래 엔진 결함 1). 2026-12-07 항목을 「참조 대역폭 1000 (R1 직렬 비용 647)」(`show ip ospf interface Serial0/1/0`의 `Cost: 647`)로 고쳤다(engine-defects.md 3절). 원고 C10-30 아래 문장과 화면 10-4 캡션을 맞췄다.
- nb-10c 시작 설정에서 `HQ-D1`·`HQ-D2` Gi0/2의 `switchport mode trunk`가 거부되어 있다(running-config에 줄이 없다). 트렁크는 DTP 협상(`auto`, `n-802.1q`)으로 성립한다. 지문의 「HQ-A1 쪽 트렁크 Gi0/2」와 결과는 같지만 시작 설정이 의도와 다르다(아래 엔진 결함 2). 원고 C10-44는 이 출력을 DTP 협상으로 설명했다.
- nb-10c의 SSH 요구는 `VTY 0 4`만 정한다. 텔넷은 설정이 없는 vty 5로 들어가 `Password required, but none set`으로 끊기고, 채점 「PC-99 → HQ-R1 텔넷 거부(SSH만)」는 통과한다. `MGMT-ONLY`가 vty 5~15에 없으므로 관리 VLAN 밖(PC-10)에서도 텔넷 연결이 `Open`까지 간다. 원고 C10-65에 적고 NH 팩의 감사 대상으로 넘겼다.

## 실제 장비와 다른 점(원고 10.7에 반영)

- 경로 없음과 ACL 거부가 같은 `Destination host unreachable` 문구(C10-32, C10-20). 실제 라우터는 코드가 다르다.
- NAT 변환 항목이 만료되지 않는다(재현은 아래 엔진 결함 3).
- HSRP 넘김·OSPF 수렴이 즉시 끝난다(C10-67).
- DCE `clock rate` 없이 직렬 링크가 올라온다(1장 1.9).
- vty에 `transport input telnet`이 없어도 텔넷을 받는다(아래 재현 4).
- `show ip route ospf` 머리줄의 서브넷 수가 표시된 OSPF 경로만 센다(R1 `3 subnets, 2 masks`, C10-30. HQ-D1도 같다, C10-52). 실제 IOS는 라우팅 표 전체 기준이다.
- `line vty 0 15`가 running-config에서 `line vty 0 4`·`line vty 5 15`로 나뉘어 보이는 것(C10-39)은 실제 IOS와 같다. 차이가 아니므로 본문에 「실제 IOS도 같은 모양」으로 적었다.

## 엔진 결함(재현 방법)

엔진 코드는 고치지 않았다. 재현 스크립트는 run_lab.mjs 형식이며 첫 줄을 빼고 적었다(`node content-pack/tools/run_lab.mjs <랩> <파일>`).

1. nb-10b 참조 대역폭 검사(랩 채점 결함, `labs/nb-10b-routing-security-assessment.json`)
   ```
   # 랩: nb-10b-routing-security-assessment
   @solution
   @R1
   enable
   configure terminal
   router ospf 10
   no auto-cost reference-bandwidth 1000
   end
   @R2
   enable
   configure terminal
   router ospf 10
   no auto-cost reference-bandwidth 1000
   end
   @R3
   enable
   configure terminal
   router ospf 10
   no auto-cost reference-bandwidth 1000
   end
   @R1
   enable
   show ip route 10.20.30.0
   show ip route 10.20.100.0
   @grade
   ```
   결과: `metric 2`, `metric 65`, 98/100. 「참조 대역폭 1000 (R1 → LAN-R3 비용 2)」 3/3 통과, R2·R3 참조 대역폭 0/1. 제안: R1 → `10.20.100.0`의 metric 648(직렬 경유)을 보거나 R1에도 `config` 검사를 둔다.
2. nb-10c 시작 설정의 트렁크(랩 시작 설정 결함, `labs/nb-10c-n2-assessment.json`)
   ```
   # 랩: nb-10c-n2-assessment
   @HQ-D1
   enable
   show running-config interface GigabitEthernet0/2
   configure terminal
   interface GigabitEthernet0/2
   switchport mode trunk
   end
   ```
   결과: running-config의 Gi0/2에 줄이 없고, `switchport mode trunk`는 `Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.`로 거부된다. 실제 IOS와 같은 동작이므로 엔진은 맞고, 시작 설정에 `switchport trunk encapsulation dot1q`가 빠졌다. `show interfaces trunk`는 `Gi0/2 auto n-802.1q trunking 1`(C10-44). 같은 시작 설정을 쓰는 앞 장 누리마켓 랩(nb-07b 등)도 확인이 필요하다.
3. NAT 변환 항목이 만료되지 않음(엔진, NAT 표)
   ```
   # 랩: nb-10b-routing-security-assessment
   @solution
   @grade
   @R2
   enable
   configure terminal
   router ospf 10
   no default-information originate
   end
   @grade
   ```
   결과: 100/100 뒤 83/100. 새로 불러온 랩에서 같은 한 줄을 빼면 80/100(`verify-nb-10b-nodefault.txt`)이다. 첫 채점에서 생긴 PAT 항목이 남아 「R2 PAT 변환(풀 주소)」 3점이 통과한다. 실제 IOS는 ICMP 항목을 60초 뒤 지운다.
4. vty에 `transport input`이 없어도 텔넷을 받음(엔진, VTY)
   ```
   # 랩: nb-10b-routing-security-assessment
   @solution
   @R2
   enable
   configure terminal
   line vty 0 15
   no transport input telnet
   end
   show running-config | section line vty
   @PC-11
   telnet 10.255.0.2
   netops
   Ops2026
   exit
   @grade
   ```
   결과: vty 설정에 `transport input` 줄이 없는데 텔넷 로그인이 되고 100/100. 랩 정답에도 `transport input telnet`이 없다. 원고 예제(`C10-24-R2.txt`)와 C10-39에는 지문의 「텔넷 접속을 허용」에 맞춰 넣었다.
5. vty 5~15로 들어오는 텔넷(엔진 설계, `src` forward.js의 서비스 검사: 프로토콜을 받는 가장 낮은 빈 vty를 고른다)
   ```
   # 랩: nb-10c-n2-assessment
   @solution
   @PC-10
   telnet 10.0.20.1
   @PC-40
   telnet 10.0.20.1
   ```
   결과: PC-10은 `Trying 10.0.20.1 ...Open` 뒤 `Password required, but none set`, PC-40은 GUEST-IN에 막혀 `% Connection timed out; remote host not responding`. 실제 IOS에서도 vty 5~15에 기본 `login`이 있고 텔넷을 받는 버전이면 같은 결과가 예상된다(확인 필요). 결함보다 랩 요구사항의 빈틈이다.

2026-12-07: 1은 랩 채점 항목을 고쳤다(engine-defects.md 3절). 2는 랩 시작 설정 항목으로 보류(B-47), 3은 보류(B-33), 4는 버전 의존이라 보류(B-48), 5는 결함이 아니다(engine-defects.md 4절). 다른 장의 엔진 수정으로 원고에서 바꾼 곳: C10-18·C10-38·C10-57 NAT 항목(ping 한 번에 한 줄, D-33), C10-56 INET `ping 192.0.2.10`이 `TTL expired in transit.` 네 줄(D-32)과 설명, 표 10-7 아래 문장.

## 시놉시스와 달라진 점

- 도식 번호: 시놉시스는 도식 10-1을 nb-10a 구성도, 10-2를 구축 순서, 10-3을 n2 구성도로 잡았다. MANUSCRIPT-STYLE 3절에 맞춰 도식 10-1을 학습 순서로 두고 nb-10a 구성 10-2, 구축 순서 10-3, nb-10b 구성 10-4, n2 본사 10-5, n2 인터넷·부산 10-6, 다음 팩 10-7로 바꿨다. n2 구성도는 1550px 안에 주소를 담으려고 본사와 인터넷·부산 두 장으로 나눴다.
- 표 번호: 시놉시스의 표 10-1(문장 → 표), 10-2(점검표), 10-3(ping 표), 10-4(nb-10b 배점)는 각각 표 10-1, 10-6, 10-7, 10-9가 되었다. nb-10a 주소표·경로 표·NAT·ACL 표(10-2~10-4), 순서를 바꾼 사례(10-5), nb-10a 배점(10-8), 앞 장과 다른 값(10-10), 전파 누락 실패 항목(10-11), n2 설계 요약(10-12), n2 배점(10-13), 다음 팩(10-14)을 더했다.
- 화면: 시놉시스의 화면 10-1(nb-10a 채점)은 화면 10-2가 되었다. nb-10a 과제 창(10-1), nb-10b 점대점(10-3), 전파 누락 80점(10-4), n2 시작 상태(10-5), `show standby brief`(10-6), 부산 `tracert`(10-7), 저장 전 92점(10-8)을 더했다.
- 10.2의 「라우팅 전에 릴레이를 시험하면 실패」는 nb-10c에 최소 구성(HQ-R1 링크·루프백·VLAN10 풀, HQ-D1 SVI 10과 릴레이)만 넣어 실측했다(C10-01~C10-06). 「ACL을 먼저 걸면 확인 ping도 막힘」은 손님 VLAN의 게이트웨이 ping(C10-63)으로, 「VTY 제한을 먼저 걸면 원격 작업이 끊김」은 거부 출력(C10-23, C10-66)으로 보였다. 원격 세션 중에 `access-class`를 거는 장면은 재현하지 않았다.
- 시놉시스의 완료 기준(세 랩 가운데 두 개 100%, 권장 nb-10b·nb-10c)을 그대로 따랐다. 원고는 세 랩 모두를 절차로 보였다.
- nb-10a는 설정 저장 검사가 없다. 저장은 nb-10c에서만 채점한다.
- 9장의 IP 전화(음성 VLAN 50, CME)는 SERIES의 n2에 있지만 nb-10c 요구사항과 채점에 없다. 원고 10.6 끝에 「n2의 IP 전화 구성은 9장 실습의 결과를 따른다」고 적었다.
- 다음 팩: 시놉시스는 NF·NG·NH를 예고했다. 과제 지시에 따라 끝 상태를 NC 1장의 출발점으로 적고, NC를 표 10-14 첫 줄에 더했다(SERIES의 n3 = NC 끝).
- 명령 ID 배치: 실습 10-1 C10-07~C10-23, 실습 10-2 C10-24~C10-43, 실습 10-3 C10-44~C10-70. 채점·ping 표 구간(C10-91, C10-93, C10-96~C10-99)은 원고에 블록이 없다(examples/ch10/README.md).
- 영상 압축 편집 문제(시놉시스 「열린 문제」)는 원고 범위 밖이라 다루지 않았다.

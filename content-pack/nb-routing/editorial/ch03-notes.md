# 3장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 c0c57d5(실측 시작 시점). 마감 때 레포 HEAD는 bfba665이고, c0c57d5 이후 src·web·labs·test에는 변경이 없다(`git diff --stat c0c57d5 bfba665 -- src web labs test` 빈 결과). 마감 때 check_outputs와 채점을 bfba665에서 다시 돌려 같은 결과를 얻었다. 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 명령 블록(C3-01~C3-80, 명령 ID 78개)을 `examples/ch03/verify-nb-02b-ospf.txt`·`verify-nb-03a.txt`·`verify-nb-03b.txt`·`verify-nb-03c.txt`로 넣고 `tools/check_outputs.py nb-routing 03`으로 대조했다. 불일치 0.
- 채점: 원고 절차를 끝까지 따라 하면 nb-03a 12항목 19/19, nb-03b 16항목 25/25, nb-03c 19항목 32/32(모두 100%). 예제 파일(장비별 끝 상태 설정)만 시작 상태에 붙여 넣어도 같은 점수가 나온다.
- 화면 3-1~3-9는 `tools/shoot.py nb-routing 03`(지시 `manuscript/shots/ch03.json`)으로 찍고 하나씩 열어 원고 출력과 대조했다. 화면 3-1(nb-02b R3 LSDB)과 화면 3-7(nb-03c 정적 경로를 지우기 전 HQ-D1)은 `apply`로 해당 시점의 설정만 넣은 상태, 나머지는 정답 적용 상태이다. 화면 3-9(nb-03c 채점)는 19항목 가운데 아래 세 항목이 대화 상자 밖에 있다(캡션에 적음).
- 도식 3-1~3-8을 렌더해 폭을 PIL로 확인했다(850, 1524, 1212, 944, 1046, 1374, 1368, 954px). 도식 3-5는 처음 서브그래프를 쓴 배치에서 연결선이 서브그래프 제목을 가로질렀고, LR로 바꾸면 2796px이 되어 서브그래프 없는 세로 사슬로 다시 그렸다. 도식 3-8도 같은 이유로 서브그래프를 뺐다. 도식 3-6은 DROTHER 라벨을 붙여 다시 그렸다.
- 원고에 처음 나오는 순서대로 도식 3-3(라우터 ID 선택 순서)과 3-4(nb-03a 구성)의 번호를 맞바꿨고, 화면 번호도 원고 순서대로 다시 매겼다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지 줄 제외)을 돌려 「바로」·「그대로」·「것이다.」 등 20곳을 고쳤다. 남긴 것: 비교의 「처럼」(이더넷처럼, C3-21처럼 등), 개념 구분에 필요한 「~가 아니라」(`network`는 광고 명령이 아니라 인터페이스 선택 명령, 문제 해결의 오입력 예), 실제 장비 선출 설명의 「그대로 받아들인다」.
- DOCX: `tools/build_docx.py nb-routing 03` → `docx/ch03-ospf.docx`.

## 대조한 근거(실제 장비 동작)

- 링크 상태 동작, LSA·LSDB·SPF, 이웃 상태(Down~Full), DR/BDR 선출과 비선점(wait 타이머), 224.0.0.5/224.0.0.6, hello에서 맞아야 하는 항목, 점대점 유형: RFC 2328(참고 자료 [1]).
- IOS 동작(라우터 ID 선택 순서, 비용 = 참조 대역폭 ÷ 대역폭, `auto-cost reference-bandwidth`, `ip ospf cost`, `passive-interface default`, `default-information originate`, `clear ip ospf process`가 필요하다는 router-id 변경 메시지): Cisco 문서 참고 자료 [2](7039-1), [3](13685-13).

## 확인이 필요한 사실

- 참고 자료 [2]·[3]의 Cisco URL은 이번 작업에서 직접 열어 보지 않았다. 문서 번호는 Cisco 기술 문서의 알려진 번호이지만 마감 전에 주소가 살아 있는지 확인한다.
- `passive-interface default`일 때 `show ip protocols`의 `Passive Interface(s):` 목록에 OSPF에 들어간 인터페이스만 나온다(nb-03c HQ-D1). IOS는 OSPF에 넣지 않은 인터페이스까지 모두 나열할 수 있다. 원고는 시뮬레이터 출력을 실었다.
- 이웃이 하나도 없는 상태에서 `router-id`를 넣으면 NetSim은 즉시 적용한다(C3-10). 실제 IOS가 이 경우 즉시 적용하는지, `clear ip ospf process` 안내를 내는지는 장비에서 확인하지 못했다. 원고는 「NetSim에서는 즉시 바뀌었다」로 썼다.
- `show ip route ospf`처럼 걸러 볼 때 머리 줄의 `N subnets, M masks`가 걸러진 경로 기준으로 나온다(C3-03, C3-71 등). IOS는 전체 표 기준 수를 찍는다. 원고 본문에서는 이 수를 설명에 쓰지 않았다.
- 채점의 `ospfNeighbors` 검사(src/grader/index.js 111행)는 상태를 보지 않고 이웃 수를 센다. `2WAY` 이웃도 들어가므로 nb-03a의 「NORTH OSPF 이웃 2개」는 DROTHER끼리 2WAY여도 맞는다.
- 랩 데이터: nb-03a의 PC-N·PC-S는 접두사가 /26인데 과제 창의 주소표는 /24로 적는다(`labs/nb-03a-ospf-single-area.json`, PC `"prefix": 26`, 라우터 LAN은 255.255.255.0). .10과 게이트웨이 .1이 같은 /26 안이라 통신에는 영향이 없다. 원고는 주소표대로 /24로 적었다. 랩 쪽 수정이 필요하면 엔진 담당이 고친다.

## 고친 사실(시놉시스·랩 문구 대비)

- 3.1의 출발점: 시놉시스는 「2장 실습 2-2의 구성」이라고 했으나 2장 원고에서 nb-02b는 실습 2-4이다. 「2장 실습 2-4(nb-02b)」로 썼다(조정자 안내).
- nb-03c의 기본 경로: 분배 스위치에서 OSPF 기본 경로가 보이지 않는 원인은 1장의 정적 기본 경로(관리 거리 1)가 같은 `0.0.0.0/0`을 차지하고 있기 때문이다. `show ip ospf database external`로 외부 LSA가 들어와 있음을 보여 원인을 밝혔다(C3-74~C3-76). HQ-R1의 `10.20.0.0/16` 정적 요약 경로는 OSPF의 /24 경로와 접두사 길이가 달라 관리 거리 비교에 해당하지 않으며, 최장 일치로 /24가 쓰인다. 지우는 이유는 정리(분배 스위치 장애 때 정적 경로가 남는 문제)이다.

## 실제 장비와 다른 점(원고 3.8에 반영)

- DR·BDR 선출이 선점식이다(아래 D1).
- 이웃 상태는 `FULL`·`2WAY`만, `Dead Time` 고정값, hello·LSA 교환과 수렴 시간 없음, 시뮬레이션 모드에 OSPF 패킷 기록 없음.
- `debug ip ospf hello`가 한 번만 찍힌다(D5).
- hello 불일치로 끊길 때 ADJCHG 이유가 `Interface down or detached`이다(D2). (2026-12-07 고침, engine-defects.md D-24).
- LSDB의 `Age`(42)·`Seq#`·`Checksum` 고정값, 라우터 LSA의 `Link count`가 OSPF 인터페이스 수이다(D3). `Link count`는 2026-12-07 고침(D-25).
- 링크 양 끝의 네트워크 유형이 달라도 인접이 맺어진다(D4). (2026-12-07 고침, engine-defects.md D-26). 원고에서는 R1만 바꾼 중간 시점의 `show ip ospf neighbor`를 싣지 않고, 양쪽을 같이 바꾸라고만 적었다.
- 링크 장애 때 경로가 즉시 넘어간다.

## 엔진 결함(재현 방법)

재현은 `content-pack/`에서 `node tools/run_lab.mjs <랩 ID> <스크립트>`로 한다.

- D1. DR/BDR 선출이 선점식이다. src/sim/l3.js 340~348행 부근에서 설정이 바뀔 때마다 우선순위·라우터 ID로 다시 뽑는다. 재현: `verify-nb-03a.txt`의 C3-28(우선순위를 넣는 즉시 NORTH가 DR), C3-24(SOUTH의 hello를 되돌린 직후 역할 재선출), `verify-nb-03b.txt`의 C3-50(`clear ip ospf process` 뒤 라우터 ID에 따라 즉시 재선출). 실제 장비는 이미 있는 DR·BDR을 유지한다(RFC 2328 9.4).
- D2. hello 간격 불일치로 이웃이 끊길 때 `%OSPF-5-ADJCHG ... from FULL to DOWN, Neighbor Down: Interface down or detached`가 찍힌다. 실제 장비는 dead 간격 뒤 `Dead timer expired`이다. 재현: `verify-nb-03a.txt` C3-19~C3-23(SOUTH Gi0/0 `ip ospf hello-interval 5` 뒤 NORTH `show logging`).
- D3. 라우터 LSA의 `Link count`가 OSPF 인터페이스 수(R1 4)로 나온다. 실제 장비는 링크 항목 수(점대점 직렬은 항목 2개, 루프백 stub 1개 등으로 R1은 5). 재현: `verify-nb-02b-ospf.txt` C3-06(R1 `show ip ospf database`).
- D4. 링크 양 끝의 OSPF 네트워크 유형이 달라도 인접이 맺어지고 경로가 정상이다. 재현 스크립트(랩 `nb-03b-ospf-cost-p2p`):

  ```
  # nb-03b-ospf-cost-p2p D4
  @R1
  enable
  configure terminal
  interface Loopback0
  ip ospf 1 area 0
  interface GigabitEthernet0/0
  ip ospf 1 area 0
  interface GigabitEthernet0/1
  ip ospf 1 area 0
  interface GigabitEthernet0/2
  ip ospf 1 area 0
  end
  (R2·R3도 같은 열 줄)
  @R1
  enable
  configure terminal
  interface GigabitEthernet0/1
  ip ospf network point-to-point
  end
  show ip ospf neighbor
  show ip route ospf
  @R2
  enable
  show ip ospf neighbor
  ```

  결과: R1은 R2를 `0  FULL/  -`, R2는 R1을 `1  FULL/BDR`로 보고, R1의 `show ip route ospf`에 경로 5개가 정상으로 나온다. 실제 장비는 한쪽이 점대점, 다른 쪽이 broadcast이면 hello는 맞아 인접이 될 수 있으나 LSA의 링크 표현이 달라 SPF에서 경로가 빠진다.
- D5. `debug ip ospf hello`가 명령을 친 순간 불일치 세 줄을 한 번만 찍고, 이후 hello마다 다시 찍지 않는다. 재현: `verify-nb-03a.txt` C3-21.

2026-12-07: D2·D3·D4는 엔진에서 고쳤다(engine-defects.md D-24·D-25·D-26). 원고 C3-06·C3-07의 `Link count` 4 → 5와 설명, hello 불일치 뒤 ADJCHG(`Dead timer expired`)와 설명, 네트워크 유형 불일치 문장을 고치고 3.8의 세 항목을 지웠다. `tracert` 세 번 전송(D-19)으로 C3-04의 ARP 대기 칸이 `*`가 되었다. D1은 RFC로 확인했으나 큰 항목이라 보류(B-29), D5는 디버그 모델이 없어 보류(B-28). nb-03a PC의 /26을 /24로 고쳤다(engine-defects.md 3절).

## 시놉시스와 달라진 점

- 실습 구성: 실습 3-1을 3.2~3.5에 「실습 3-1 (이어서)」로 나눠 실었다. 4장이 「실습 3-3」을 가리키므로 번호는 3-1(nb-03a)·3-2(nb-03b)·3-3(nb-03c)을 유지했다.
- 3.1은 nb-02b에서 RIP을 지우고 OSPF를 켜 경로가 직렬(RIP `[120/1]`)에서 기가비트 두 홉(OSPF `[110/3]`)으로 바뀌는 것을 직접 확인하는 절로 썼다.
- 3.4: DROTHER끼리의 `2WAY`를 보이려고 SOUTH 우선순위를 잠시 0으로 내렸다가 100으로 되돌리는 단계를 더했다(C3-30~C3-32).
- 3.5: 참조 대역폭을 NORTH에만 먼저 넣어 `[110/11]`(두 라우터의 기준이 다른 상태)을 보인 뒤 세 라우터를 맞춰 `[110/20]`으로 만들었다.
- 실습 3-2: 라우터 ID 변경과 `clear ip ospf process`(C3-48~C3-51), 비용 2로 만든 ECMP 단계(C3-57), R1에만 비용 100을 넣어 R3 → R1 방향이 임대 회선으로 남는 비대칭 단계와 R3 쪽 수정(C3-58~C3-60)을 더했다.
- 실습 3-3: 정적 기본 경로가 남은 상태에서 OSPF 기본 경로가 표에 오르지 않는 것을 먼저 보이고(화면 3-7), `show ip ospf database external`로 원인을 밝힌 뒤 정적 경로를 지웠다(화면 3-8).
- 분량: 도식 8개, 화면 9개, 표 7개(표 3-1~3-7).
- 장 끝 줄: 「이 장의 끝 상태(nb-03c 정답, 누리마켓 본사 OSPF 영역 0)가 4장 실습 4-2의 출발점이다.」

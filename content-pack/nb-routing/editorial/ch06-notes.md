# 6장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 bff949b(실측 시작 시점). 마감 때 레포 HEAD는 3bd3aba이고, c0c57d5 이후 src·web·labs·test에는 변경이 없다(`git diff --stat c0c57d5 HEAD -- src web labs test` 빈 결과). 마감 때 check_outputs와 채점을 3bd3aba에서 다시 돌려 같은 결과를 얻었다. 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다. 작업 트리의 `content-pack/tools/run_lab.mjs` 변경(`@reopen` 추가)은 다른 장 작업자의 것이고, 6장 스크립트는 그 명령을 쓰지 않는다.
- 원고의 명령 블록(C6-01~C6-64, 명령 ID 64개)을 `examples/ch06/verify-nb-06b-first-match.txt`(6.1)·`verify-nb-06a.txt`(실습 6-1)·`verify-nb-06b.txt`(실습 6-2)·`verify-nb-06c.txt`(실습 6-3)로 넣고 `tools/check_outputs.py nb-routing 06 --script …`를 스크립트마다 따로 돌렸다. 네 번 모두 불일치 0. 대조한 기대 출력 줄은 324줄이고, 출력 블록이 없는 ID는 설정만 넣는 C6-02·C6-44·C6-60이다.
- 채점: 원고 절차를 끝까지 따라 하면 nb-06a 13항목 19/19, nb-06b 14항목 20/20, nb-06c 18항목 28/28(모두 100%). 예제 파일(장비별 끝 상태 설정)만 시작 상태에 붙여 넣어도 같은 점수가 나온다. 시작 상태 점수는 nb-06a 6/19, nb-06b 8/20, nb-06c 9/28이다.
- 화면 6-1~6-12는 `tools/shoot.py nb-routing 06`(지시 `manuscript/shots/ch06.json`)으로 찍고 하나씩 열어 원고 출력·캡션과 대조했다. 폭은 1720px(콘솔·명령 프롬프트 6장), 1520px(채점 대화 상자 3장), 798px(시뮬레이션 상세 3장)으로 다른 장의 촬영과 같은 배율이다. 화면 6-12(nb-06c 채점)는 18항목 가운데 아래 두 항목이 대화 상자 밖에 있다(캡션에 적음).
- 도식 6-1~6-7을 렌더해 폭을 PIL로 확인했다(742, 1414, 1090, 1296, 1282, 1292, 1542px). 처음 렌더에서 6-02(2888), 6-03(1582), 6-04(2360), 6-05(3226), 6-06(1656), 6-07(2116)이 1550px을 넘어 TB 배치로 바꾸고 라벨을 줄여 다시 그렸다.
- 표는 7개(6-1 와일드카드 범위, 6-2 네 PC 예측, 6-3 ACL 종류, 6-4 확장 항목의 칸, 6-5 정책 문장과 SRV-POLICY, 6-6 `ip access-group`과 `access-class`, 6-7 GUEST-IN 줄의 이유).
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지·주석 줄 제외)을 돌려 「바로」·「그대로」·「~가 아니라」·「것이다.」·「와 같다」 10곳을 고쳤다. 남긴 것: 비교의 「처럼」(C6-20처럼, 화면 6-2·6-5처럼 등), 인라인 코드 안의 `!`(VTY 암호 `Nuri!vty`, IOS 프롬프트 `Press RETURN to get started!`), 문장을 잇는 「~고,」·「~지만,」.
- 시뮬레이션 이벤트 상세는 화면(6-2, 6-5, 6-10)으로만 싣고 원고 안에는 상세의 결정 문구만 인라인 코드로 인용했다. 문구는 `verify-*` 스크립트의 `@sim show` 출력과 같다(C6-11 이벤트 4, C6-32 이벤트 2, C6-57 이벤트 3).
- DOCX: `tools/build_docx.py nb-routing 06` → `docx/ch06-acl.docx`.

## 대조한 근거(실제 장비 동작)

- Cisco "Configure IP Access Lists"(23602-confaccesslists): 번호 ACL에서 한 줄을 지우려고 `no access-list` 명령을 넣으면 목록 전체가 지워진다는 설명, 목록 끝의 암묵적 deny, 번호 ACL도 순서 번호로 고칠 수 있다는 설명, 표준 ACL은 호스트 항목을 순서 번호와 다르게 정렬해 보일 수 있다는 설명을 확인했다. 원고 C6-06·C6-10·6.4·6.8에 반영.
- Cisco "Configure Commonly Used IP ACLs"(26448-ACLsamples): 표준·확장·이름 ACL 예. 6.3에서 참고 자료로만 건다.
- RFC 2131 4.4.5: RENEWING 상태의 DHCPREQUEST는 임대를 준 서버로 유니캐스트한다. 표 6-7(10번 줄을 30번보다 위에 두는 이유)과 확인 문제 6에 반영.
- RFC 6335: 포트 번호·서비스 이름 등록 절차(6.3의 `www`·`domain`·`bootps`).

## 확인이 필요한 사실

- ACL로 버린 패킷에 대한 ICMP 목적지 도달 불가의 출발지 주소. NetSim은 ACL이 걸린 인터페이스의 주소(C6-03 `10.20.30.1`, C6-15 `10.20.100.1`)를 쓴다. 실제 IOS는 ICMP가 나가는 인터페이스(출발지 PC 쪽)의 주소를 쓸 수 있다. 원고는 NetSim 출력대로 적고 해석 문장에서 주소의 의미를 단정하지 않았다(C6-03은 "SRVGW(`10.20.30.1`)"로만 적음).
- 실제 장비가 보내는 ICMP는 type 3 code 13(관리상 금지)이고, Windows는 이를 `Destination net unreachable` 또는 `Communication administratively prohibited`처럼 다른 문구로 보일 수 있다. 6.8에 "운영체제에 따라 다를 수 있다"로 적었다. 실제 Windows·IOS 조합에서 문구 확인이 필요하다.
- 와일드카드 정규화(`10.20.10.77 0.0.0.63` → `10.20.10.64, wildcard bits 0.0.0.63`): IOS의 동작으로 알고 있으나 문서 근거를 찾지 못했다. 실제 장비 확인 필요.
- `show running-config | section line vty`의 줄 순서(`access-class`가 `password`·`login`보다 먼저). NetSim 출력대로 실었다. 실제 IOS의 순서는 버전에 따라 다를 수 있다.
- `access-class`를 `line vty 0 4`에만 거는 것은 랩 채점 기준이다. 실제 운영은 0~15 전체에 거는 것이 맞다(6.6 본문과 C6-46 해설에 적음). NetSim의 `line vty 5 15`는 `login`만 있고 암호가 없어 접속이 끊긴다(C6-43과 같은 동작).

## 실제 장비와 같은 동작(확인함)

- `no access-list 15 permit any`가 목록 15 전체를 지운다(C6-06).
- 인터페이스에 걸린 번호의 목록이 없으면 모든 패킷을 통과시킨다(C6-07).
- 암묵적 deny에 걸린 패킷은 적중 수에 나오지 않는다(C6-10, C6-28, C6-50).
- 라우터가 만든 패킷은 out ACL을 거치지 않는다(C6-10 SRVGW `ping`).
- in ACL은 라우터 자신으로 오는 패킷도 비교한다(C6-31 게스트의 `10.20.40.1`, C6-50 SRV-POLICY 50번 줄의 텔넷 요청).
- `access-class` 거절은 `% Connection refused by remote host`, 인터페이스 ACL에서 버려진 연결은 `% Connection timed out; remote host not responding`(C6-47, C6-61, C6-62).
- 이름 ACL의 순서 번호 끼워 넣기·`no <번호>` 지우기, 저장 후 다시 시작하면 10부터 다시 매김(C6-18, C6-19, C6-29).
- `remark`는 `show access-lists`에 나오지 않고 설정 파일에 남는다(C6-23, C6-28).

## 실제 장비와 다른 점(원고 6.8에 반영)

`log` 키워드, 적중 수의 단위(TCP 연결 1, DHCP 1, `tracert` 홉당 1), ICMP 문구, `resequence` 미지원, 순서 번호 중복, `any` 표시, 표준 ACL 정렬, SVI ACL의 시뮬레이션 상세. 원고 C6-29 뒤에 「실제 장비에서는」 상자(`ip access-list resequence`)를 두었다.

2026-12-07: `tracert` 홉당 1(D-19), `resequence`(D-38), 순서 번호 중복(D-37), `any` 표시(D-36), SVI ACL 상세(D-39)는 엔진에서 고쳐 6.8에서 지웠다. resequence 상자는 본문 문단으로 바꿨다.

## 엔진 결함(재현 방법)

재현은 xoc-netsim 루트에서 `node content-pack/tools/run_lab.mjs <랩 ID> <스크립트>`로 한다. 스크립트의 첫 줄은 장비 전환(`@R1`)부터 쓴다.

- D1. 표준 ACL에 `permit 0.0.0.0 255.255.255.255`로 넣은 항목이 `10 permit 0.0.0.0, wildcard bits 255.255.255.255`로 보인다. 실제 IOS는 `permit any`. 
- D2. 확장 ACL의 `10.20.10.70 0.0.0.0`과 `0.0.0.0 255.255.255.255`가 각각 `host 10.20.10.70`, `0.0.0.0 255.255.255.255`로 보인다(앞은 `host`로 바뀌고 뒤는 `any`로 바뀌지 않음). 실제 IOS는 `permit ip host 10.20.10.70 any`. src/engine/acl.js의 표시 함수(fmtAddr)가 `any`를 입력 키워드 여부로만 판단하는 것으로 보인다.
- D3. 이름 ACL에 이미 있는 순서 번호로 항목을 넣으면 그 줄을 덮어쓴다. 실제 IOS는 `% Duplicate sequence number`로 거절한다.
- D4. `ip access-list resequence <이름> <시작> <간격>`을 받지 않는다(`% Invalid input detected`).

  D1~D4 재현 스크립트(랩 `nb-06a-acl-wildcard-seq`):

  ```
  @R1
  enable
  configure terminal
  ip access-list standard T1
  permit 0.0.0.0 255.255.255.255
  exit
  ip access-list extended T2
  permit ip 10.20.10.70 0.0.0.0 0.0.0.0 255.255.255.255
  exit
  ip access-list extended SRV-IN
  10 deny ip any any
  exit
  ip access-list resequence SRV-IN 10 10
  end
  show access-lists
  ```

  결과: resequence 줄에 `% Invalid input detected at '^' marker.`, SRV-IN 10번이 `10 deny ip any any`로 바뀜, T1 `10 permit 0.0.0.0, wildcard bits 255.255.255.255`, T2 `10 permit ip host 10.20.10.70 0.0.0.0 255.255.255.255`.

- D5. `log` 키워드를 받아들이고 `show access-lists`에도 `log`가 보이지만 Syslog 메시지를 만들지 않는다. 실제 IOS는 `%SEC-6-IPACCESSLOGP`(TCP·UDP), `%SEC-6-IPACCESSLOGDP`(ICMP) 등을 남긴다. 원고는 출력을 지어내지 않고 6.8에 실제 장비 동작으로만 적었다.
- D8. 적중 수를 TCP 연결 하나에 1로 센다. 실제 IOS는 패킷마다 센다.

  D3·D5·D8 재현 스크립트(랩 `nb-06a-acl-wildcard-seq`):

  ```
  @R1
  enable
  configure terminal
  ip access-list extended SRV-IN
  20 deny ip 10.20.10.0 0.0.0.255 10.20.100.0 0.0.0.255 log
  end
  @PC-A
  ping 10.20.100.80
  @R1
  show access-lists SRV-IN
  show logging
  @PC-A
  telnet 10.20.100.80 80
  @R1
  show access-lists SRV-IN
  ```

  결과: 20번 줄이 오류 없이 `log`가 붙은 줄로 바뀜(D3), `20 … log (4 matches)`인데 `show logging`은 `0 messages logged`이고 로그 버퍼가 비어 있음(D5), 텔넷 연결이 열린 뒤 10번 줄이 `(1 match)`(D8).

- D6. SVI에 건 in ACL로 버린 패킷의 시뮬레이션 상세가 `ACL에 걸려 버림`만 보이고 목록 이름·줄 번호가 없다. 라우터 물리 인터페이스의 ACL은 `입력 ACL 15 10번 줄 "deny …"에 걸려 버림 (Gi0/1)`처럼 나온다. src/engine/trace.js의 ACL 문구 함수가 SVI(Vlan40)가 아니라 물리 수신 포트(Gi0/2)의 ACL을 찾는 것으로 보인다. 재현: `verify-nb-06c.txt` C6-57(`@sim show 3`). 원고 화면 6-10과 본문에 "NetSim이 이름과 줄을 표시하지 않는다"로 적었다.
- D7. DHCP 주소 받기 한 번을 첫 SVI의 `bootps` 줄에만 1로 센다. 같은 VLAN 40에 SVI가 있는 `HQ-D2`는 0이다. 실제 장비는 DISCOVER·REQUEST를 각각 세고, 브로드캐스트를 받는 두 SVI에서 모두 센다. 재현(랩 `nb-06c-guest-acl`): `HQ-D1`에 `examples/ch06/C6-52-HQ-D1.txt`, `HQ-D2`에 `C6-58-HQ-D2.txt`를 넣고 PC-40에서 `ipconfig /release`, `ipconfig /renew` 뒤 두 장비의 `show access-lists GUEST-IN`. 결과: `HQ-D1` `10 … eq bootps (1 match)`, `HQ-D2` 적중 수 없음.
- D9. PC의 `tracert`가 홉마다 요청을 하나만 보내고 결과 칸 세 개를 같은 값으로 채운다. 실제 Windows `tracert`는 홉마다 세 개를 보낸다. 재현(랩 `nb-06c-guest-acl`): `HQ-D1`에 GUEST-IN을 건 뒤 PC-40 `ping 203.0.113.200` → `HQ-D1` `show access-lists GUEST-IN`(40번 4) → PC-40 `tracert 203.0.113.200`(4홉) → 다시 보면 40번 8. 원고 C6-56 해설과 6.8에 적었다.

2026-12-07: D1·D2·D3·D4·D6·D9는 엔진에서 고쳤다(engine-defects.md D-36·D-37·D-38·D-39·D-19). 원고 C6-56은 `tracert` 네 홉 × 세 번으로 40번이 16 matches가 되어 출력과 설명을 고쳤고, 화면 6-10 캡션과 설명에 SVI ACL 줄(`Vl40`)을 넣었다. 6.8의 tracert·resequence·순서 번호 중복·any 표시·SVI ACL 항목을 지웠다. D5는 보류(B-34), D7·D8은 원고 적중 수가 크게 바뀌어 보류(B-35).

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스의 nb-06a 주소(`10.6.1.x`)는 랩 파일의 실제 주소(`10.20.10.x`, `10.20.100.x`, `10.20.200.x`)로 바꿨다. 확인 문제 2만 `10.6.1.x`로 두어 본문과 다른 주소에서 같은 계산을 하게 했다.
- 시놉시스는 GUEST-IN의 bootps 줄을 맨 앞에 두는 이유를 "끝 줄을 좁혔을 때 주소를 잃지 않게 하는 습관"으로 적었다. 원고는 지금 구성에서도 생기는 구체적인 이유, 곧 임대 갱신 때 PC가 DHCP 서버 `10.0.20.1`로 보내는 유니캐스트 REQUEST가 30번 `deny ip any 10.0.0.0 0.255.255.255`에 걸린다는 점(RFC 2131 4.4.5)으로 설명했다(표 6-7, 확인 문제 6). 처음 받기의 DISCOVER는 `255.255.255.255`로 가므로 bootps 줄이 없어도 통과한다는 시놉시스의 설명은 그대로 맞다. 다만 NetSim의 `ipconfig /renew`는 release 뒤 처음 받기로 동작하므로 갱신 유니캐스트가 30번에 걸리는 장면은 실측하지 않았다.
- 시놉시스는 "ACL 버림은 시뮬레이션 모드에 줄 번호까지 기록됨"이라고 적었으나, SVI에 건 ACL은 이름과 줄 번호가 나오지 않는다(D6). 원고는 라우터 인터페이스의 ACL(화면 6-2, 6-5)과 SVI의 ACL(화면 6-10)을 나눠 적었다.

## 시놉시스와 달라진 점

- 절 구성을 실습이 끊기지 않게 바꿨다. 6.1은 nb-06b로 첫 일치·암묵적 deny를 직접 확인하고 랩을 다시 불러온다. 실습 6-1(nb-06a)은 6.2~6.4, 실습 6-2(nb-06b)는 6.5~6.6, 실습 6-3(nb-06c)은 6.7에 이어서 둔다.
- 6.1에서 nb-06b SRVGW의 ACL 15로 `no access-list 15 permit any`가 목록 전체를 지우는 것과, 목록이 없는 번호가 걸린 인터페이스가 모든 패킷을 통과시키는 것을 보였다(시놉시스에는 설명만 있음).
- 실습 6-1에 저장 후 다시 시작해 순서 번호가 10부터 다시 매겨지는 단계(C6-29)를 넣었다. `ip access-list resequence`는 NetSim이 받지 않아 「실제 장비에서는」 상자로 돌렸다.
- 실습 6-1 앞에 시험용 목록 TEST로 와일드카드 저장 형태(`host` 표시, `.77` → `.64` 정규화)를 보는 단계(C6-12·C6-13)를 넣었다.
- 실습 6-2에서 표준 ACL을 출발지 가까이 건 부작용을 시뮬레이션 모드(C6-32, 화면 6-5)로 보였다.
- 실습 6-3에서 PC-10(`refused`)과 PC-40(`timed out`)의 SSH 거절 표시 차이를 비교했다(C6-61·C6-62).
- `log` 키워드는 엔진이 메시지를 만들지 않아(D5) 실습에서 빼고 6.8에 실제 장비 동작으로만 적었다.
- 도식 7개, 화면 12개, 표 7개.

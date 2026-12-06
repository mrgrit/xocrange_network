# ND 캠퍼스망 설계·구축 — 팩 구성안

- 상태: **초안, 소유자 검토 전.** 2026-12-06 작성. 기준 커밋 54ab2e9.
- 선수 팩: NA + NB 수료(NC 권장). VLAN·트렁크·STP·EtherChannel(NA 4·6·7), 단일 영역 OSPF·DHCP·NAT·ACL·HSRP(NB 3~7)를 안다고 가정한다.
- 시나리오: 누리마켓 물류센터 신축. 빈 부지 → 요구사항 문서·주소 계획 → L2 → L3 → 서비스 → 보안을 거쳐 인수 시험을 통과한 캠퍼스망.
- 장 5, 실습 8 / 목표 8(2026-12-06 새 랩 4개 `nd-01a-addressing`, `nd-03b-failover`, `nd-04b-wireless`, `nd-05b-final` 추가). 처음 보유한 랩 4개는 한 토폴로지를 단계별로 키우는 연작이고, 공통 코드는 `labs/lib/campus.mjs`(토폴로지 `buildTopology`, 단계 정답 `STAGE1`~`STAGE4`, 앞 단계 정답을 적용해 시작 상태를 만드는 `buildStage`)에 있다.
- 보유 랩의 검증 상태: 네 랩 모두 `test/labs.test.js`(시작 < 100%, 정답 100%, 저장·불러오기 후 100%)와 `test/labs-b.test.js`(다른 정답 `test/labs-b-alt.mjs`, 핵심 설정을 뺀 오답, 배점표 100점)를 통과한다. 2026-12-06 `node --test test/labs-b.test.js test/labs.test.js` 113건 통과.
- 새 랩 4개의 검증 상태: `test/labs.test.js`와 `test/labs-ndnf.test.js`(랩마다 다른 정답 1개 — 100%, 저장·불러오기 후 100% — 와 핵심 설정 하나를 바꾼 오답 3~4개, 실패 항목 id까지 대조)를 통과한다. 새 랩은 `buildStage`를 가져다 쓰기만 하고 `labs/lib/campus.mjs`는 고치지 않았다. 종합 평가는 자기 토폴로지를 따로 만든다.

## 1. 장 표

| 장 | 실습 | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 요구사항과 주소 계획 | `nd-01a-addressing` | 요구사항 문서에서 VLAN·단말 수를 뽑아 배정 블록 10.80.200.0/23 안에 VLSM 주소 계획표를 쓰고, CORE1 SVI·코어–EDGE 링크·정적 경로·ACC 관리 주소·단말에 적용한다 | 검증+(nd-01a-addressing) |
| 2 2계층 구축 | `nd-02a-layer2` | VTP transparent, VLAN 5개, 트렁크(native 999, 허용 목록), LACP Po1, Rapid PVST+ 루트 배치, PortFast, 관리 SVI | 검증+(nd-02a-layer2) |
| 3 3계층 구축 | `nd-03a-layer3`, `nd-03b-failover` | SVI·라우티드 포트·전송 VLAN 900, HSRP, OSPF passive·ECMP. HSRP 인터페이스 추적을 넣고 코어 업링크·Po1 멤버 장애를 시험한다(채점은 `failover`) | 검증+(nd-03a-layer3), 검증+(nd-03b-failover) |
| 4 서비스 구축 | `nd-04a-services`, `nd-04b-wireless` | 서버 DHCP·릴레이, DNS, 기본 경로 전파, PAT·포트 포워딩, NTP·Syslog. 창고 스캐너용 VLAN 40과 무선(WLC·LAP, AP 풀은 CORE1 IOS DHCP 옵션 43)을 가지 실습으로 붙인다 | 검증+(nd-04a-services), 검증+(nd-04b-wireless) |
| 5 보안 적용과 인수 시험 | `nd-05a-security`, `nd-05b-final` | 포트 보안·BPDU Guard, DHCP 스누핑과 옵션 82, DAI, SSH·관리 ACL, VLAN 간 정책 ACL. 팩 종합 평가 | 검증+(nd-05a-security), 검증+(nd-05b-final) |

## 2. 종합 평가 `nd-05b-final` (검증+, 약 150분, 82점)

연작 토폴로지를 외워서 풀지 못하게 다른 토폴로지를 쓴다: 사무동·창고동 두 건물, 코어 L3 스위치 CORE-A·CORE-B, 접근 스위치 OF-A1·OF-A2·WH-A1·WH-A2, EDGE 라우터 1대, ISP·INET은 미리 구성(모두 16대). 학습자에게는 요구사항 문서(사용자 집단과 필요 주소 수, 이중화 요구, 서비스 목록, 보안 정책, 배정 블록 10.80.128.0/22)만 준다. VLAN 번호·이름과 코어 역할(VLAN 10·99는 CORE-A, 20·100은 CORE-B가 루트이자 Active)은 문서가 정하고, 서브넷 위치·주소·HSRP 그룹 번호는 학습자가 정한다. 단말이 가상 게이트웨이를 쓰는지는 CORE-A 전체 고립 `failover`로 본다. 설계표(주소·VLAN·포트 배정)도 제출물로 받되 자동 채점은 장비 상태로만 한다.

| 영역 | 채점 항목 요지 | 검사 종류 |
|---|---|---|
| 주소 설계 | 사용자 VLAN마다 단말 수를 담는 가장 작은 서브넷, 배정 블록 안, 서로 겹치지 않음 | `subnet`(first 없이), `noOverlap` |
| L2 | VLAN 이름, 업링크 트렁크, 코어 간 LACP, VLAN별 루트가 두 코어에 나뉨 | `vlan`, `trunk`, `show`(etherchannel summary), `stpRoot` |
| L3·이중화 | HSRP Active가 각 VLAN의 STP 루트와 같은 코어, OSPF 이웃 수, 사용자 VLAN passive, EDGE의 경로, 코어 한 대 고립 시 통신 | `show`(standby brief, ospf interface), `ospfNeighbors`, `ping`(toHost), `failover` |
| 서비스 | 단말 DHCP 임대, 이름 해석, 인터넷 PAT, 웹 포트 포워딩, 로그 수신, NTP 동기 | `hostIp`, `show`(ping 이름), `ping`, `tcp`, `syslog`, `show`(ntp status) |
| 보안 | 포트 보안, 스누핑 바인딩, 관리 VLAN에서만 SSH, 사용자 VLAN 간 차단 | `show`, `remote`(expect false 포함), `ping`(expect false) |
| 마감 | 모든 망 장비 설정 저장 | `saved` |

## 3. 영상

강의 5 + 실습 5 + 소개 1 = 11편. 실습편은 장마다 보유 랩을 녹화하고(1장은 새 랩), 새 가지 실습(`nd-03b-failover`, `nd-04b-wireless`)과 종합 평가는 결과 장면만 넣는다. 소개편은 완성된 캠퍼스망에서 PC 하나가 DHCP로 주소를 받고 인터넷 웹에 닿기까지를 시뮬레이션 모드로 따라가며 다섯 장의 범위를 보여 준다.

## 4. 교재

2권 「엔터프라이즈 네트워크」(NC + ND)의 뒷부분. NC에서 배운 라우팅을 쓰지는 않으므로 NC를 건너뛴 독자도 읽을 수 있게 장 머리의 선수를 NB 기준으로 적는다.

## 5. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

- 수렴이 즉시 일어난다. 설정이 바뀔 때마다 망 전체를 다시 계산하므로(`src/network.js:136-148` `changed()` → `update()`) STP의 포트 상태 전이, HSRP hello·hold, OSPF dead 시간을 기다리지 않는다. 장애 전환에 걸리는 시간은 재지 못하고, 영상·원고에 초 단위 숫자를 쓰지 않는다.
- 서버 서비스는 장비 설정 화면의 항목으로 켠다. DHCP 풀은 이름·게이트웨이·DNS·시작 주소·마스크·최대 사용자 수만 받는다(`labs/lib/campus.mjs` STAGE3.servers). 실제 서버 운영체제의 설정 파일과는 다르다.
- 웹 서버 응답은 장비 이름을 담은 고정 페이지다(`src/host/web.js:40`). 서버 기본값에 `page` 칸이 있지만(`src/model.js:263`) 쓰이지 않는다.
- DNS 레코드는 A와 CNAME만 해석한다(`src/engine/forward.js:400-408`).
- 서버의 NTP 서비스는 stratum 1(`.LOCL.`)로 답하고(`src/engine/services.js:115`), 이를 받은 장비는 stratum 2가 된다(nd-04a 채점 정규식 `ntpOk`).
- Syslog 채점은 채점 시점에 장비에서 심각도 5 시험 메시지를 만들어 서버 수신 목록에서 찾는다(`src/grader/index.js:227-238`). 원고에서는 `show logging`과 서버 로그 화면으로 확인하게 쓴다.
- 무선 장비는 화면 설정만 있고 채널 간섭이 없다(SERIES.md 3절, `docs/content-pack-estimate.md` 4절).

## 6. 엔진에 더 있어야 하는 것

| 우선 | 항목 | 근거 | 쓰는 곳 |
|---|---|---|---|
| 1 | HSRP 가상 게이트웨이를 아는 단말 검사: 학습자가 고른 서브넷에서 단말의 게이트웨이가 그 SVI의 HSRP 가상 주소인지 | `hostIp`의 `gwIface`는 게이트웨이가 인터페이스 실제 주소인지 본다(`src/grader/index.js:157-165`) | 5장 종합 평가 |
| 1 | `subnet`의 `first`가 HSRP 관례(가상 .1, 실제 .2·.3)와 맞지 않음. 가상 주소 기준 옵션이 있어야 함 | `src/grader/index.js:69` | 1장, 5장 |
| (있음) | 장애 주입 검사: 망 복사본에 장애를 넣고 다시 채점 | 채점기 `failover` 검사로 생김. `nd-03b-failover`, `nd-05b-final`이 쓴다 | 3장, 5장 |
| 3 | `iface` 검사에 관리자 down(`administratively down`) 판정 추가 | `src/grader/index.js:179-183`는 `up/up`·`down/down`만 맞춤. `failover`가 생겨 3장에는 필요 없어짐 | (선택) |
| 2 | 서버 DHCP 풀의 옵션 43(`wlc`)을 랩 도구·서버 화면에서 넣기 | 엔진은 `src/engine/wireless.js:181`에서 지원, `tools/lab-kit.mjs` `setServer`가 칸을 버림 | 4장 `nd-04b-wireless`(지금은 CORE1 IOS DHCP로 대신) |
| 완료 | ~~HSRP 추적의 `decrement` 키워드·track 객체~~ `standby N track <인터페이스> decrement <n>`, `standby N track <객체> decrement <n>`, `show standby`의 Track interface·Track object 줄 | test/engine-ios.test.js | 3장 |
| 2 | 웹 페이지 편집(서버 `page` 칸을 응답에 반영) | `src/host/web.js:40`, `src/model.js:263` | 4장(선택) |
| 3 | 수렴 시간 모델(타이머를 따르는 상태 전이) | `src/network.js:136-148` | 2·3장 설명 |

## 7. 소유자가 정할 것

1. (정함, 2026-12-06) 물류 캠퍼스 주소 블록은 SERIES.md 5절의 사이트 80, `10.80.0.0/16`이다. 보유 네 랩과 `labs/lib/campus.mjs`를 이 블록으로 바꾸었다(VLAN v는 `10.80.v.0/24`, 서버 VLAN은 30에서 100으로, 캠퍼스 내부 링크는 `10.80.0.0/24`, 라우터 ID는 `10.0.80.n`, 인터넷 쪽은 `203.0.113.0/24`).
2. (정함, 2026-12-06) VLAN 이름은 OFFICE(10)·WAREHOUSE(20)·MGMT(99)·SERVER(100)·NATIVE(999)로 바꾸었다. `labs/lib/campus.mjs`, 네 랩의 정규식, `test/labs-b-alt.mjs`를 함께 고쳤다. 정책 ACL 이름도 WAREHOUSE-POLICY로 바꾸었다.
3. 장비 이름. 보유 랩은 CORE1·2, ACC1~3, EDGE다. SERIES.md 5절 규칙(`HQ-D1` 등)에 물류 캠퍼스 접두어를 정할지.
4. 보유 네 랩의 `track`이 '기능경기'로 되어 있다(`labs/src/nd-02a-layer2.mjs` 등). ND 소속으로 옮길지, NE 연습용으로도 겹쳐 쓸지.
5. 4·5장이 쓰는 NTP·Syslog·SSH·포트 보안·DHCP 스누핑은 개념 색인상 NF 4·NF 6·NH 2·NH 3에서 처음 설명한다. 교재 권 순서(2권 ND → 3권 NF·NH)와 어긋나므로 ND에서 개요를 설명할지, 선수에 NF·NH 해당 장을 넣을지.
6. 4장 가지 실습을 무선으로 할지 IP 전화(음성 VLAN·CUCME)로 할지.

# NA 네트워크 기초와 스위칭 — 팩 구성안

## 1. 머리

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 기준 커밋 54ab2e9.
- 선수 팩: 없음(TCP/IP 기초, [../SERIES.md](../SERIES.md) 2절).
- 시나리오: 누리마켓 n0(창업, 사무실 한 층, 스위치 1대 평면망) → n1(본사 2개 층, 부서 VLAN 10·20·30·40·99, 분배 L3 스위치 `HQ-D1`·`HQ-D2` + 접근 스위치 `HQ-A1`·`HQ-A2`, EtherChannel, Rapid-PVST, WLC와 경량 AP, 이중 스택).
- 장 10개, 실습 24개(보유 13 / 새로 쓴 11, 모두 검증+). 장 색인은 [chapters/README.md](chapters/README.md).
- 문서 규칙: [../SERIES.md](../SERIES.md), 장 양식: [../CHAPTER-TEMPLATE.md](../CHAPTER-TEMPLATE.md), 장·랩 배정: [../PLAN.md](../PLAN.md) 2절.

## 2. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 장비와 IOS 첫 설정 | na-01a-device-basics / na-01b-save-reload | 이름·암호·관리 SVI·SSH 설정, 저장 후 재시작해 남는지 확인 | 검증(na-01a), 검증+(na-01b) |
| 2 패킷이 지나가는 길 | na-02a-mac-arp / na-02b-broadcast-domain | 시뮬레이션 모드로 ARP·MAC 학습·플러딩 읽기, 잘못된 마스크 찾기, 라우터로 브로드캐스트 도메인 나누기 | 검증+(na-02a·02b, 관찰은 결과 상태로 채점), 빈 곳: 문답형 채점·허브 |
| 3 IPv4 주소 설계와 VLSM | na-03a-subnet-split / na-03b-vlsm | 같은 크기로 나누기, VLSM 주소표 작성과 적용 | 검증+(na-03a·03b) |
| 4 VLAN, 트렁크, VTP | na-04a-vlan-trunk / na-04b-dtp-native / na-04c-vtp | VLAN·액세스·트렁크, DTP 협상 진단과 native 불일치 수리, VTP 도메인과 새 스위치 추가 | 검증(na-04a), 검증+(na-04b·04c) |
| 5 VLAN 간 라우팅 | na-05a-router-on-a-stick / na-05b-l3-switch-intervlan / na-05c-hq-svi | 하위 인터페이스, L3 스위치 SVI·라우티드 포트, 누리마켓 `HQ-D1` 게이트웨이 | 검증(na-05a·05b), 검증+(na-05c) |
| 6 스패닝 트리 | na-06a-stp-tuning / na-06b-root-cost | 루트 배치, 비용 계산으로 막힌 링크 옮기기, PortFast·BPDU Guard | 검증(na-06a), 검증+(na-06b), 빈 곳: 폭주·수렴 |
| 7 EtherChannel | na-07a-etherchannel / na-07b-channel-mismatch | LACP·PAgP 묶음, 모드 불일치 진단, Port-channel 비용 재지정 | 검증(na-07a), 검증+(na-07b), 빈 곳: 부하 분산 |
| 8 무선 LAN | na-08a-wireless-soho / na-08b-wlc-enterprise | 공유기 WPA2-PSK, WLC·LAP 조인(옵션 43), WLAN–VLAN 대응, Enterprise 인증 | 검증+(na-08a·23), 빈 곳: 채널 간섭·무선 CLI |
| 9 IPv6 기초와 이중 스택 | na-09a-slaac-linklocal / na-09b-ipv6 | SVI IPv6·링크 로컬, SLAAC·EUI-64 확인, NDP 관찰, 이중 스택 | 검증(na-09b), 검증+(na-09a, L3 스위치 SVI IPv6 포함), 빈 곳: RS·RA 기록 |
| 10 스위칭 종합 | na-10a-basics-assessment / na-10b-switching-assessment / na-10c-hq-l2-build / na-10d-hq-l3-complete | 실기 평가 두 개(60·90분), 누리마켓 n1 요구사항으로 2계층 → 3계층·무선·IPv6 구축과 저장 | 검증+(na-10a·10b·10c·10d) |

새로 쓴 랩 11개: na-01b-save-reload, na-02a-mac-arp, na-02b-broadcast-domain, na-03a-subnet-split, na-04b-dtp-native, na-05c-hq-svi, na-06b-root-cost, na-07b-channel-mismatch, na-09a-slaac-linklocal, na-10c-hq-l2-build, na-10d-hq-l3-complete. 모두 검증+(test/labs.test.js, test/labs-na.test.js: 시작 상태 100% 미만, 정답 100%, 저장·불러오기 뒤 유지, 다른 정답 100%, 틀린 답 2~5개가 지정한 검사에서 실패). na-05c → na-06b → na-07b, na-05c → na-09a, na-10c → na-10d는 앞 랩 모듈을 불러와 정답을 적용한 상태에서 시작한다.

## 3. 종합 평가

팩 끝 10장의 새 랩 두 개를 종합 평가로 둔다. 학습자는 요구사항 문서(SERIES.md 5절 n1을 문서 형식으로 쓴 것)만 받고 설계 표(주소·VLAN·포트 배정·STP 루트)를 먼저 작성한 뒤 구축한다.

| 평가 | 범위 | 채점 항목(검사 종류) |
|---|---|---|
| na-10c-hq-l2-build (약 60분) | 4~7장: VLAN, 액세스·미사용 포트, 트렁크(nonegotiate, native 999, 허용 목록), LACP Po1, Rapid-PVST 루트·Po1 비용, PortFast·BPDU Guard, 관리 SVI, 저장 | `show`(vlan brief, interfaces status, interfaces trunk, etherchannel summary, spanning-tree), `vlan`, `stpRoot`, `config`, `ping`, `saved` — 48개 검사 53점 |
| na-10d-hq-l3-complete (약 60분) | 5·8·9장: `ip routing`과 SVI 게이트웨이, 층 스위치 기본 게이트웨이, WLC·LAP·WLAN 두 개, SVI IPv6와 SLAAC, 저장 | `config`, `show`(ip interface brief, ipv6 interface brief, interfaces trunk, PC ipv6config), `wireless`, `hostIp`, `ping`(IPv4·IPv6), `saved` — 34개 검사 38점 |

보유 실기 평가 `na-10a-basics-assessment`(1·3·9장 범위)와 `na-10b-switching-assessment`(4~7장 + DHCP·포트 보안)는 10장 실습으로 함께 쓴다. `na-10b`의 범위 밖 영역 처리는 8절 2번.

## 4. 영상

강의 10 + 실습 10 + 소개 1 = 21편(PLAN.md 1절과 같음).

- 소개편(약 5분): 훅 — 스위치 한 대짜리 창업 사무실이 2개 층 본사로 자라는 구성도 변화(15초) → 이 팩에서 만드는 누리마켓 n1 최종 구성도 → 시뮬레이터 화면 둘러보기(캔버스, 콘솔, 시뮬레이션 모드, 채점 단추) → 장 10개의 흐름 → 첫 편 예고.
- 장마다 강의편·실습편의 장면 흐름은 각 장 파일의 「영상」 칸에 있다. 실습편은 장마다 새 랩 또는 보유 랩 하나를 처음부터 끝까지 녹화하고 나머지 랩은 결과만 보인다.
- 녹화 조건: 랩 다시 불러오기로 초기화한다. 캔버스 장비·도구·시뮬레이션 이벤트에는 `data-dev`·`data-tool`·`data-proto`·`data-seq` 꼬리표가 있지만 채점 단추는 `title`만 있다(web/ui/app.js 104행). 자동 녹화 전에 꼬리표를 더한다(7절).

## 5. 교재

1권 「네트워크 기초」(NA + NB)의 앞 절반. NA 10장이 1권 1~10장이 된다(PLAN.md 3절).

## 6. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

장마다 「실제 장비와의 차이」에 근거와 함께 적었다. 여러 장에 걸치는 것만 모은다.

1. 제어 평면은 설정 즉시 수렴한다. STP·DTP·VTP 광고, RA는 시뮬레이션 모드에 나오지 않고 타이머·중간 상태가 없다(docs/sim-mode.md; src/engine/l2.js 373행 FWD·BLK 두 상태). 2·4·6·9장.
2. MAC 표 노화가 없고 MAC·ARP 표는 저장되지 않는다(src/network.js 208~219·269~292행). 2장.
3. 대역폭·지연·처리 성능 모델이 없다. router-on-a-stick 병목, EtherChannel 대역폭, RSTP 수렴 속도는 수치로 보일 수 없다. 5·6·7장.
4. 암호 저장 형식은 IOS를 흉내 냈지만 알고리즘이 다르다(src/ios/secrets.js 1~3행). 1장.
5. 무선 장비는 설정 창으로만 구성하고 채널 간섭·802.11 프레임·CAPWAP 터널 경로가 없다(src/engine/wireless.js 10~11행). 8장.
6. 스위치·L3 스위치 포트 구성이 Fa0/1~24 + Gi0/1~2로 같다(src/model.js 39~41행). 분배 스위치 사이를 Fa로 잇게 된다. 5·6·7장.
7. SLAAC PC는 EUI-64 인터페이스 ID만 쓴다(src/engine/l3v6.js 116행). 9장.
8. 출력 일부가 고정 문구다: `show spanning-tree`의 Type `P2p`·Aging Time 20, `show vtp status`의 Pruning·last modified, `show flash:`·`show users`(src/ios/show.js 189·194·608행, src/ios/cli.js 209~212행). 원고의 출력 해설에서 이 칸은 "시뮬레이터에서는 고정값"이라고 적는다.

## 7. 엔진에 더 있어야 하는 것 (빈 곳, 우선순위)

| 우선 | 항목 | 장 | 근거 |
|---|---|---|---|
| 1 | 문답형·관찰형 채점 검사(학습자 답 입력, 또는 시뮬레이션 이벤트 재생 여부) | 2 (다른 팩의 개념 장에도) | src/grader/index.js에 해당 검사 없음. MAC 표 `show` 검사는 채점 중 ping이 표를 채워 연결 검사와 같아짐 |
| 해결 | L3 스위치 SVI IPv6 시험 — na-09a·na-10d 정답으로 SVI IPv6, SLAAC, IPv6 ping이 동작함을 확인 | 9, 10 | test/labs-na.test.js |
| 2 | ARP 브로드캐스트가 지나간 스위치 전체에서 출발지 MAC을 배우지 않음(목적지까지 경로에서만 배움, DHCP는 전체 플러딩에서 배움). na-02b의 도메인 경계를 MAC 표 대신 인터페이스 상태로 채점함 | 2 | src/engine/forward.js 144~149행(DHCP는 464~466행) |
| 완료 | ~~channel-group으로 Port-channel을 만들 때 첫 멤버의 `switchport nonegotiate`를 복사하지 않음~~ 이제 IOS처럼 첫 멤버의 switchport 설정(nonegotiate 포함)을 물려받는다. na-07b 정답에서 Po1의 nonegotiate 줄을 뺐다(검사는 남김) | 7, 10 | src/ios/config.js 444~448행 |
| 완료 | ~~재시작 사유(`reload` 상태)가 저장·불러오기 뒤 남지 않음~~ 이제 남는다. na-01b에 `reloaded` 검사(show version "System returned to ROM by reload")를 더했다 | 1 | src/ios/ops.js bootDevice, 장비 toJSON |
| 1 | 채점 단추·설정 창·CLI 창의 안정 꼬리표(`data-*`) | 녹화 전체 | web/ui/app.js 104행 |
| 2 | 2계층 루프 폭주를 몇 단계까지 복제해 보이는 표시 | 6 | src/engine/l2.js 508~523행 방문 집합으로 폭주가 생기지 않음 |
| 2 | STP 상태 변화·타이머(Listening·Learning, RSTP 제안·동의)의 단계 표시 | 6 | src/engine/l2.js 298~390행 즉시 계산 |
| 2 | EtherChannel 부하 분산(`port-channel load-balance`, 흐름별 멤버 선택) | 7 | src/engine/l2.js 464행 첫 멤버 고정 |
| 2 | 시뮬레이션 모드에 RS·RA 기록 | 9 | docs/sim-mode.md 기록 프로토콜 목록 |
| 3 | `spanning-tree vlan <목록> port-priority`의 VLAN 구분(현재 모든 VLAN에 적용) | 6 | src/ios/config.js 437행 |
| 3 | `show spanning-tree summary`·`root`, `show etherchannel detail`·`load-balance` | 6, 7 | src/ios/cli.js 154~155행 |
| 3 | 허브(반이중, 충돌) | 2 | src/model.js defaultPorts |
| 3 | 채널 간섭, 무선 장비 CLI | 8 | content-pack-estimate.md 4절 |
| 3 | MAC 표 노화(`mac address-table aging-time`) | 2 | src/network.js flushTables |
| 3 | L3 EtherChannel 시험, L3 스위치 포트 구성 확장 | 7, ND | src/engine/l2.js 158행(코드 있음, 시험 없음), src/network.js 274행 `ports` |

## 8. 소유자가 정할 것

1. **개념 순서 충돌의 처리 방침.** 보유 랩 여럿이 뒤 팩 개념을 요구한다. 장마다 "따라 입력 + 뒤 장 예고"로 둘지, 랩 시작 상태에 미리 넣는 변형을 만들지, 랩을 옮길지 정한다.
   - `na-01a`·`na-10a`: SSH·로컬 사용자·배너·암호 암호화(색인상 NF 6, NH 1) → 제안: NA 1에서 최소 설정까지 설명, 색인 수정.
   - `na-03b`: OSPF(NB 3), 직렬 링크(NB 8) → 제안: OSPF 한 줄을 시작 상태에 넣는 변형.
   - `na-04a`: 음성 VLAN(NB 9).
   - `na-05a`·`na-05b`: 연결·기본 경로와 `route` 검사(NB 1).
   - `na-09b`: IPv6 정적·기본 경로(NB 1).
   - `na-08a`·`na-08b`: DHCP·NAT(NB 4·5), RADIUS(NH 5), WPA2-Enterprise가 NA 8과 NH 7에 겹침.
2. **`na-10b`의 DHCP(16점)·포트 보안(12점) 영역**: NB 10으로 옮김 / 변형 랩 / 뒤에 다시 풀기 중 선택(10장 열린 문제 1).
3. **시나리오 값**: n0 평면망 주소(제안 `10.20.10.0/24`), 실습용 임시 블록(제안 `10.20.200.0/24`), native 전용 VLAN(제안 999), 층별 포트 배정 규칙, 직원 무선 VLAN, NA 단계의 `HQ-D1` Vlan99·게이트웨이 주소(제안 `.1`, NB 7에서 HSRP로 전환).
4. **실습 랩의 주소**: 보유 랩은 각자 주소를 쓰고 새 랩은 누리마켓 주소를 쓴다. 보유 랩도 누리마켓으로 바꿀지(PLAN.md 6절 2번).
5. **종합 평가 수 세는 법**: 새 랩 두 개를 24개 안의 종합 평가로 셀지, 따로 셀지(content-pack-estimate.md 2절 "종합 평가 2").
6. **8장 위치**: 무선 장이 DHCP·NAT·RADIUS에 기대므로 NB 뒤로 옮길지.

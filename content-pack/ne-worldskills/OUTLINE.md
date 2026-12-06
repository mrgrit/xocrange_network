# NE 기능경기 IT네트워크시스템 4과제 실전 — 팩 구성안

- 상태: **초안, 소유자 검토 전.** 2026-12-06 작성. 기준 커밋 54ab2e9.
- 독자: 기능경기대회 IT네트워크시스템 직종 훈련생. 과제마다 전제 팩(NA~ND, 일부 NF·NG·NH)을 머리에 적는다.
- 시나리오: 없음. 과제 문서 형식을 따른다(SERIES.md 5절).
- 과제 12개, 보유 12 / 목표 12(E-02~E-12는 2026-12-06 검증+, 다른 정답·오답 시험 `test/labs-ne.test.js`). 과제 하나 = 4시간 = 랩 하나. 모든 과제가 종합 평가다.
- 대회 정보의 근거는 `docs/labs-research.md` 2절(마이스터넷 IT네트워크시스템 직종 설명서 2024 개정)뿐이다. 공개과제 원문은 아직 입수하지 않았으므로(PLAN.md 6절 5) 아래 과제는 설명서의 작업 항목과 NCS 능력단위에 맞춘 제안이고, 실제 출제 문장이 아니다.

## 1. 대회 4과제에 대해 확인된 것

- 직종 과제 4개(1과제 Linux, 2과제 Windows, 3과제 Network Environments, 4과제 Secret Challenges), 각 4시간. 3과제는 전국대회만 있다.
- 4과제는 대회 지정 상용 시뮬레이터만 쓰고, 범위는 그 시뮬레이터 최신 버전의 기능 전부이며 IoT와 Network Automation만 제외된다.
- 3·4과제의 NCS 능력단위: 스위치 환경, VLAN, 라우팅, 이중화, 백업·장애복구, 스위치 보안.
- 과제는 대회 15일 전 공개가 원칙이고 당일 수정 한도는 지방 20%, 전국 30%다.

## 2. 과제 표

| 과제 | 랩 | 학습자가 하는 일 | 전제 팩 | 엔진 |
|---|---|---|---|---|
| E-01 사내 네트워크 구축 | `ne-e01-campus` | VLAN·VTP·트렁크·LACP·STP, L3 스위치, DHCP 릴레이, OSPF, PAT, DNS, SSH, 포트 보안 | NA, NB | 검증(ne-e01-campus) |
| E-02 본사·지사 라우팅과 인터넷 | `ne-e02-hq-branch` | 지사 둘을 PPP CHAP·GRE로 잇고 OSPF, 지사 DHCP, PAT·정적 NAT, 표준·확장·이름 ACL | NA, NB | 검증+(ne-e02-hq-branch) |
| E-03 무선 LAN 통합 | `ne-e03-wireless` | SOHO 공유기, 자율 AP 두 SSID·트렁크, WLC·LAP, WPA2-Enterprise(RADIUS), 손님망 격리 | NA 8, NB 4·6, NH 7 권장 | 검증+(ne-e03-wireless) |
| E-04 IP 전화 구축 | `ne-e04-voip` | 음성 VLAN·PoE·option 150, CUCME 두 곳, 소프트폰, dial-peer 사이트 간 통화 | NB 9, NC 12 | 검증+(ne-e04-voip) |
| E-05 VPN으로 지사 연결 | `ne-e05-vpn` | crypto map과 NAT 제외, GRE over IPsec 위 OSPF, VTI | NB 5·8, NH 6 | 검증+(ne-e05-vpn) |
| E-06 장비 관리 | `ne-e06-device-mgmt` | TFTP·FTP 백업, IOS 업그레이드와 boot system, 라우터·스위치 암호 복구, NTP·Syslog | NF 1~5 | 검증+(ne-e06-device-mgmt) |
| E-07 IPv6 이중 스택 | `ne-e07-ipv6` | 이중 스택 주소, SLAAC, OSPFv3·기본 경로, IPv6 ACL | NA 9, NC 11 | 검증+(ne-e07-ipv6), 빈 곳: DHCPv6·AAAA·IPv6 HSRP |
| E-08 서버 서비스 | `ne-e08-servers` | DNS·DHCP·HTTP/HTTPS·FTP·TFTP·NTP·Syslog·AAA 서버, 정적 NAT, 서비스 ACL | NB 4~6, NF 1·4 | 검증+(ne-e08-servers), 빈 곳: 웹 페이지 편집 |
| E-09 이중화 | `ne-e09-redundancy` | VLAN별 루트·MST, LACP·PAgP, HSRP 추적·VRRP, IP SLA로 ISP 이중 기본 경로 | NA 6·7, NB 7, NC 8·10 | 검증+(ne-e09-redundancy) |
| E-10 ISP 이중 연결과 BGP | `ne-e10-bgp` | eBGP 두 ISP, iBGP next-hop-self, 광고 필터, local-preference·AS-path prepend | NC 5~7 | 검증+(ne-e10-bgp) |
| E-11 보안 | `ne-e11-security` | 장비 접근 보안, AAA, 포트 보안, 스누핑·DAI·IP Source Guard, established ACL | NF 6, NH 1~5 | 검증+(ne-e11-security) |
| E-12 고장 난 망 복구 | `ne-e12-troubleshoot` | 고장 12개가 주입된 망을 복구하고 장애 보고서 작성 | NG 1~3, NA, NB | 검증+(ne-e12-troubleshoot) |

## 3. 종합 평가 운영

- 과제마다 100점, 영역별 배점표(`labs/lib/util.mjs` `scoreTable`, `test/labs-b.test.js` "score tables: 100 points …"과 같은 방식). E-02~E-12는 100점·영역별 배점표로 만들었다(`test/labs-ne.test.js`의 배점표 시험). E-01은 지금 17항목 52점이라 4시간판으로 늘리며 100점으로 맞춘다(E-01 열린 문제).
- 모의 대회: 훈련 기간 중 E-01·E-09·E-11·E-12를 4시간 실전 조건으로 한 번씩 치르고, 나머지는 영역별로 나누어 연습한다. 시간 측정은 지금 사람이 한다(열린 문제: 시험 모드).
- 채점 결과 외에 과제마다 자가 채점표(요구사항 번호 → 확인 명령 → 기대 결과)를 내게 한다. 대회에서 채점표를 보여 주지 않는다는 가정에서 스스로 확인하는 습관을 기른다.

## 4. 영상

과제 풀이 12 + 해설 3 + 소개 1 = 16편. 과제 풀이편은 4시간 풀이를 설계표 → 핵심 설정 → 막히는 곳 → 자가 채점 → 채점 결과 순으로 줄인다. 길이는 약 15분으로 잡되 소유자가 정한다.

- 소개편: 대회 4과제의 구조(4시간, 지정 시뮬레이터, IoT·자동화 제외, 15일 전 공개와 수정 한도), 이 팩의 과제 지도, 4시간 풀이 흐름.
- 해설 1 「과제 문서 읽기와 4시간 배분」: 요구사항에 번호 매기기, 의존 순서(L2 → L3 → 서비스 → 보안), 설계표를 먼저 쓰는 이유, 영역별 시간 상한.
- 해설 2 「자주 잃는 점수」: VTP 리비전과 도메인, native·허용 목록, L3 스위치 캡슐화, passive 누락, NAT inside·outside, 옵션 82, access-class 위치, 저장 누락. 각 함정을 실패 → 되감기 → 해결로 보인다.
- 해설 3 「자가 채점과 마감」: show 명령으로 요구사항 대조표 채우기, 허용·거부 짝 시험, 마지막 20분 저장·점검 순서.

## 5. 교재

별권 「NE 기능경기 IT네트워크시스템 4과제 풀이집」. 과제마다 과제 요지, 설계표, 풀이 단계, 자가 채점표, 해설 요점. 설명은 전제 팩의 장을 가리키고 다시 쓰지 않는다.

## 6. 대회 지정 시뮬레이터·실제 장비와 달라서 적어야 하는 것 (팩 공통)

- 대회는 상용 시뮬레이터로 치른다. xOC NetSim은 클린룸 구현이므로 장비 모델 목록, 화면 배치, 서버 서비스 화면, 채점 방식이 대회 환경과 다르다. 풀이집은 IOS 명령과 확인 출력 중심으로 쓰고, 화면 조작은 xOC NetSim 기준임을 밝힌다.
- 라우터 기본 포트는 Gi0/0~0/2와 Se0/1/0~0/1, 스위치는 Fa0/1~24와 Gi0/1~2다(`src/model.js` `defaultPorts`). 과제 토폴로지는 이 포트 안에서 짠다.
- 수렴이 즉시 일어난다(`src/network.js:136-148`). 대회 환경에서 STP·HSRP·OSPF가 수렴하기를 기다리는 시간은 따로 연습해야 한다.
- 서버 서비스는 HTTP(80)·HTTPS(443)·FTP(21)·DNS(53)만 TCP로 열린다(`src/engine/forward.js:357`). DNS는 A·CNAME만(`:400-408`), 웹 응답은 고정 페이지(`src/host/web.js:40`).
- QoS 설정은 저장만 되고 전달에 효과가 없다(`src/engine/services.js:34` 주석 "config only, no effect on forwarding").
- 무선 장비는 화면 설정만 있다(SERIES.md 3절). 채널 간섭이 없다.
- 직렬 링크는 DCE 쪽 `clock rate`가 없어도 기본으로 올라온다(`src/engine/l2.js:56-59`, `src/network.js:22` `strictClockRate: false`). 대회 환경에 맞춰 NE 랩은 이 옵션을 켜는 안을 검토한다.
- `debug`는 `debug ip ospf adj|hello|events`만 내용을 낸다(`src/ios/cli.js:93-97`). 풀이집은 `show` 위주로 쓴다.

## 7. 엔진에 더 있어야 하는 것

| 우선 | 항목 | 근거 | 과제 |
|---|---|---|---|
| 2 | 웹 페이지 편집 | `src/model.js:263` `page` 미사용, `src/host/web.js:40` 고정 응답 | E-08 |
| 2 | DHCPv6, DNS AAAA, IPv6 HSRP | `ipv6 nd managed-config-flag` 등은 숨은 명령으로 받기만 함(`src/ios/config6.js:161`), `standby … ip`는 IPv4만(`src/ios/config.js:516`) | E-07 |
| 2 | BGP·HSRP 전용 검사, IPv6 `hostIp`, `iface`의 관리자 down 판정 (장애 주입은 `failover` 검사로 해결, E-07·E-08·E-09·E-10·E-11에서 씀) | 검사 목록 `src/grader/index.js:45-239`, `hostIp`는 IPv4만(`:149-167`), `iface`는 `up/up`·`down/down`만(`:179-183`) | E-09, E-10, E-07 |
| 2 | 서버 DHCP가 같은 MAC에 기존 임대를 풀과 상관없이 다시 내줌(VLAN을 옮긴 PC가 옛 대역 주소를 받음) | `src/engine/forward.js:446-447` | E-12(고장 배치로 피함) |
| 2 | 통화 중 busy를 채점할 수 없음 | `call` 검사가 `ignoreCalls: true`로 부름(`src/grader/index.js` call) | E-04 |
| 완료 | ~~`copy startup-config running-config` 뒤 인터페이스가 shutdown으로 돌아오지 않음~~ 병합은 이제 인터페이스를 켜지 않는다. E-06 채점이 R2 인터페이스·SW1 Vlan1의 `no shutdown`을 요구한다(오답 시험 추가) | `src/ios/cli.js` `applyConfig`(merge) | E-06 |
| 3 | 랩 도구 `setServer`에 DHCP 옵션 43(`wlc`)·HTTPS 항목 없음 | `tools/lab-kit.mjs` setServer (엔진은 옵션 43 지원 `src/engine/wireless.js:180`) | E-03, E-08 |
| 완료 | ~~`default-information originate`가 `metric` → `metric-type` 순서만 받음~~ 순서와 관계없이 받는다 | `src/ios/config.js` | E-07, E-10 |
| 완료 | ~~IOS DHCP 풀 `network`가 길이 표기(`/24`)를 받지 않음~~ `network 10.1.1.0 /24`를 받는다(running-config에는 마스크로 나온다) | `src/ios/config.js` DHCP pool | E-03 |
| 3 | 4시간 시험 모드(남은 시간, 제출 후 채점) | `web/ui`에 시험 타이머 없음(`web/ui/sim.js`의 timer는 시뮬레이션 단계용) | 전 과제 |
| 3 | `login block-for` 동작 | `dot1x` 0건, `login …`은 받아서 저장만(`src/ios/config.js:328`) | E-11 |
| 3 | 고장 자동 생성기 | `docs/content-pack-estimate.md` 4절 | E-12 |

## 8. 설명서 작업 항목과 과제의 대응

범위 밖 (2026-12-06 소유자 결정: 범위 밖): 엔진에 없는 프레임 릴레이, L2TP, 원격 접속 VPN(VPN 서버), PEAP 등 EAP 방식 선택, QoS 효과, 방화벽(ZPF·ASA), 이메일 서버. 과제에 넣지 않고, 풀이집 머리말에 대회 범위와의 차이로 한 번 적는다.

| 설명서 작업 항목(`docs/labs-research.md` 2절) | 과제 |
|---|---|
| 콘솔·텔넷, 암호·배너, 인터페이스, show/debug, ping·traceroute·telnet, 라우팅, VLSM | E-01, E-02, E-12 |
| IOS 파일 시스템, TFTP 백업·업그레이드, 암호 복구 | E-06 |
| 표준·확장·이름 ACL | E-02, E-11 |
| 시뮬레이션 모드 트래픽 관찰, SNMP 감시 | 해설 2, E-06(SNMP는 설정만) |
| 무선 파라미터·인프라, 보안 무선(PEAP은 범위 밖) | E-03 |
| STP·VTP, 고속 LAN 스위치, VLAN, inter-VLAN, NAT/PAT | E-01, E-09 |
| CIPC·VoIP(QoS는 범위 밖) | E-04 |
| IPv6 | E-07 |
| IPsec(L2TP·VPN 서버는 범위 밖) | E-05 |
| RADIUS·TACACS+, AAA | E-08, E-11 |
| 프레임 릴레이 | 범위 밖 |

## 9. 소유자가 정할 것

1. 공개과제 파일 입수(사람이 마이스터넷에서 받아야 함). 받으면 과제 요지와 배점 경향을 맞춘다.
2. 상용 시뮬레이터 이름 표기. SERIES.md 7절은 상용 시뮬레이터 이름·화면을 쓰지 않는다고 정했는데, 대회 안내에는 그 이름이 필요하다. 이 팩에서는 「대회 지정 시뮬레이터」로 썼다.
3. E-01을 4시간판으로 늘릴지(지금 120분, 52점), 2시간 모의과제로 두고 E-01b를 따로 쓸지.
4. (결정됨) 과제 랩 id는 `ne-eNN-…`, track은 「NE 기능경기」.
5. (결정됨) 방화벽·이메일이 범위 밖이 되어 E-08·E-11은 지금 엔진으로 만들 수 있다.
6. 과제 풀이 영상 길이와 4시간 풀이 중 녹화할 구간.
7. (결정됨) 8절 머리의 항목은 범위 밖.

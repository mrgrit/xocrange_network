# NA 네트워크 기초와 스위칭 — 장 색인

상태: **초안, 소유자 검토 전.** 2026-12-06. 장 양식은 [../../CHAPTER-TEMPLATE.md](../../CHAPTER-TEMPLATE.md), 팩 구성안은 [../OUTLINE.md](../OUTLINE.md). 이번에 새로 쓴 랩 11개는 모두 검증+(test/labs.test.js, test/labs-na.test.js)다.

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| 1 | [장비와 IOS 첫 설정](01-device-basics.md) | 새 장비에 무엇을 어떤 순서로 설정해야 안전하게 관리되고 재시작 뒤에도 남는가? | na-01a-device-basics, na-01b-save-reload | 스위치·라우터 역할, 콘솔, IOS 모드, running/startup-config, 장비 암호, 관리 SVI, 텔넷·SSH | 검증, 검증+(na-01b) |
| 2 | [패킷이 지나가는 길](02-packet-walk.md) | ping 하나에 PC와 스위치는 무엇을 보고 프레임을 어디로 보내는가? | na-02a-mac-arp, na-02b-broadcast-domain | 시뮬레이션 모드, ARP 흐름, MAC 주소 표·플러딩, 충돌·브로드캐스트 도메인 | 검증+(na-02a·02b, 관찰은 결과 상태로 채점), 빈 곳: 문답형 채점·허브 |
| 3 | [IPv4 주소 설계와 VLSM](03-ipv4-vlsm.md) | 블록 하나를 겹치지 않고 묶을 수 있게 어떻게 나누는가? | na-03a-subnet-split, na-03b-vlsm | 서브넷 나누기, VLSM, `/30`·`/32`, 요약 접두사 계산 | 검증+(na-03a·03b) |
| 4 | [VLAN, 트렁크, VTP](04-vlan-trunk-vtp.md) | 여러 스위치에 걸친 부서를 나누면서 같은 부서끼리는 잇는 방법은? | na-04a-vlan-trunk, na-04b-dtp-native, na-04c-vtp | VLAN, 액세스·트렁크, 802.1Q, native VLAN, DTP, VTP | 검증, 검증+(na-04b·04c) |
| 5 | [VLAN 간 라우팅](05-inter-vlan.md) | 부서 VLAN 사이 통신을 라우터와 L3 스위치 중 무엇으로 어떻게 하는가? | na-05a-router-on-a-stick, na-05b-l3-switch-intervlan, na-05c-hq-svi | 하위 인터페이스, SVI, L3 스위치, 라우티드 포트 | 검증, 검증+(na-05c) |
| 6 | [스패닝 트리](06-stp.md) | 이중 연결의 루프를 STP는 어떻게 끊고, 막을 링크를 어떻게 정하는가? | na-06a-stp-tuning, na-06b-root-cost | 2계층 루프, STP·Rapid-PVST, 루트 브리지, 포트 역할, PortFast·BPDU Guard | 검증, 검증+(na-06b), 빈 곳: 폭주·수렴 과정 |
| 7 | [EtherChannel](07-etherchannel.md) | 병렬 링크를 모두 쓰려면 어떻게 묶고 어떻게 확인하는가? | na-07a-etherchannel, na-07b-channel-mismatch | 링크 묶음, LACP·PAgP, 부하 분산 | 검증, 검증+(na-07b), 빈 곳: 부하 분산 |
| 8 | [무선 LAN](08-wireless.md) | 무선 노트북을 어느 VLAN에 어떤 인증으로 넣는가? | na-08a-wireless-soho, na-08b-wlc-enterprise | 802.11, SSID, 채널, WPA2-PSK·Enterprise, WLC·LAP, CAPWAP | 검증+, 빈 곳: 채널 간섭·무선 CLI |
| 9 | [IPv6 기초와 이중 스택](09-ipv6.md) | IPv6 주소를 어떻게 읽고 나누며 PC는 어떻게 스스로 주소를 얻는가? | na-09a-slaac-linklocal, na-09b-ipv6 | IPv6 표기, 접두사, 링크 로컬, EUI-64, SLAAC, NDP, 이중 스택 | 검증, 검증+(na-09a, L3 스위치 SVI IPv6 포함), 빈 곳: RS·RA 기록 |
| 10 | [스위칭 종합](10-switching-review.md) | 요구사항 문서만으로 사내망을 어떤 순서로 쌓고 확인하는가? | na-10a-basics-assessment, na-10b-switching-assessment, na-10c-hq-l2-build, na-10d-hq-l3-complete | 없음(구축 순서·점검표) | 검증+(na-10a·10b·10c·10d) |

실습 합계: 보유 13 + 새로 쓴 11(모두 검증+) = 24.

## 학습 흐름

1~2장은 장비 한 대를 다루는 법과 프레임 하나가 움직이는 모습을 먼저 보인다. 시나리오는 누리마켓 n0(창업, 스위치 한 대 평면망)이다.
3장은 주소 계산을 따로 떼어 연습하고, n1의 주소 계획(`10.20.v.0/24`)이 왜 그렇게 정해졌는지 계산으로 확인한다.
4~5장에서 본사가 2개 층으로 늘며 부서 VLAN과 트렁크가 생기고(n1 시작), 분배 L3 스위치 `HQ-D1`의 SVI가 부서 사이를 잇는다.
6~7장은 `HQ-D2`를 더해 이중화하면서 생기는 루프를 STP로 끊고, 분배 스위치 사이 병렬 링크를 EtherChannel로 묶는다. 6장의 링크 비용 설정이 7장 묶음에서 다시 문제가 되도록 랩을 이어 놓았다.
8~9장은 같은 본사에 무선(WLC·LAP, 손님 VLAN 40)과 IPv6(`2001:db8:20:v::/64`)를 올린다.
10장은 요구사항 문서 하나로 n1 전체를 처음부터 다시 구축하는 종합 평가로 끝난다. 그 끝 상태가 NB 1장(경계 라우터)의 출발점이다.
이어지는 랩(`na-05c` → `na-06b` → `na-07b`, `na-05c` → `na-09a`, `na-10c` → `na-10d`)은 앞 랩 모듈을 불러와 정답을 적용한 상태에서 시작하므로, 앞 랩 정답이 바뀌면 뒤 랩 시작 상태도 함께 고친다.

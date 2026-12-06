# NH 네트워크 보안 — 팩 구성안

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 기준 커밋 `54ab2e9`.
- 선수 팩: NA, NB (NF 권장. NF 6장의 SSH·VTY 제한을 건너뛴 독자는 1장의 요약 절로 보충한다)
- 시나리오: 누리마켓 n2(본사·부산 물류센터, OSPF, DHCP, NAT, ACL, HSRP, GRE) → 보안 감사 지적 사항을 모두 고친 n2 보강판
- 장·실습: 8장, 실습 보유 5 / 목표 18 (새로 씀 13, 종합 평가 1 포함)
- 규칙: [../SERIES.md](../SERIES.md), 장 양식: [../CHAPTER-TEMPLATE.md](../CHAPTER-TEMPLATE.md), 장 색인: [chapters/README.md](chapters/README.md)

## 1. 쓰는 방식

SERIES.md 3절에 따라 보안 교재 원칙(공격 일지·탐지 대조)은 공격 단말이 엔진에 들어온 뒤 적용한다. 그전까지 이 팩은 **방어 설정 → 통과 시험(허용해야 할 통신이 되는지) → 차단 시험(막아야 할 통신이 막히는지) → 계수기·로그 확인** 순서로 쓴다. 차단 시험의 상대는 지금 엔진으로 만들 수 있는 것만 쓴다: 불법 DHCP 서버(서버 장비의 DHCP 서비스, nh-03a의 ROGUE), 주소를 고정으로 바꾼 PC, 인증 키가 없는 라우터, 허가되지 않은 사용자 계정, 허가되지 않은 출발지 주소. 장마다 「열린 문제」에 공격 단말이 들어오면 무엇을 더 보일 수 있는지를 적는다.

## 2. 장 표

| 장 | 실습(랩 id 또는 새로 씀) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 장비 접근 보안 | nh-01a-device-passwords(새로 씀), nh-01b-mgmt-access(새로 씀) | enable secret·암호 암호화·배너·로컬 계정으로 콘솔 잠그기, SSH 전용 VTY와 관리 VLAN 출발지 제한, 바깥쪽 CDP 끄기 | 엔진 있음(config.js 96~148·556~569, mgmt.test.js). 빈 곳: login block-for, 명령별 privilege 강제, exec-timeout 동작 |
| 2 포트 보안 | nh-02a-port-security, nh-02b-access-edge-hardening(새로 씀) | sticky·maximum·위반 모드, err-disabled 복구, 빈 포트 차단·주차 VLAN, BPDU Guard, protected port | 검증(nh-02a), 엔진 있음(l2sec.test.js 140·229). 빈 곳: MAC 폭주 공격, port-security aging |
| 3 DHCP 스누핑·DAI·IP Source Guard | nh-03a-dhcp-snooping-dai, nh-03b-ip-source-guard(새로 씀), nh-03c-snooping-relay(새로 씀) | 불법 DHCP 서버 차단, 옵션 82와 릴레이, DAI와 ARP ACL, IP Source Guard와 고정 바인딩 | 검증(nh-03a), 엔진 있음(l2sec.test.js 42~140). 빈 곳: ARP 위장·IP 위장 공격, 속도 제한 동작 |
| 4 ACL 심화 | nh-04a-acl-established(새로 씀), nh-04b-control-plane-auth(새로 씀) | 이름 ACL 순번 편집, established로 돌아오는 TCP만 허용, OSPF MD5 인증과 NTP 인증으로 제어·관리 평면 보호 | 엔진 있음(acl.js 71~132, config.js 493~495, mgmt.test.js 21). 빈 곳: time-range, object-group, ACL log 메시지 |
| 5 AAA와 RADIUS·TACACS+ | nh-05a-aaa-ssh, nh-05b-tacacs-fallback(새로 씀) | RADIUS 방식 목록과 local 대체, TACACS+ 서버 그룹, 서버 장애 시 동작 확인 | 검증(nh-05a), 엔진 있음(mgmt.test.js 110·150). 빈 곳: 권한 부여·계정 기록(authorization·accounting) |
| 6 IPsec 사이트 간 VPN과 GRE over IPsec | nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti(새로 씀), nh-06d-ipsec-troubleshoot(새로 씀) | crypto map·NAT 예외·바깥 ACL, GRE over IPsec, VTI 위 OSPF, 1·2단계 실패 진단 | 검증+(nh-06a, nh-06b), 엔진 있음(ipsec.test.js 107~405). 빈 곳: IKEv2·인증서·NAT-T, 시뮬레이션 모드의 ESP 표시 |
| 7 무선 보안 | nh-07a-wlan-enterprise(새로 씀, na-08b 확장), nh-07b-guest-isolation(새로 씀) | 직원 WLAN을 WPA2-Enterprise로 바꾸고 퇴사자 계정 차단, 손님 VLAN을 ACL로 사내망과 분리 | 엔진 있음(wireless.test.js 90·136, na-08b). 빈 곳: WPA3, 클라이언트 격리, 유선 802.1X |
| 8 보안 종합 | nh-08a-security-audit(새로 씀, 종합 평가) | 감사 보고서의 지적 사항을 읽고 우선순위를 정해 누리마켓 n2 전체를 보강, 통과·차단 시험표 제출 | 엔진 있음(위 장들의 근거). 공격 단말 이후 공격 일지·탐지 대조로 확장 |

## 3. 종합 평가 (nh-08a-security-audit)

학습자에게 「누리마켓 사내망 보안 감사 보고서」(지적 사항 12건 안팎, 근거 출력 포함)와 n2 토폴로지를 준다. 학습자는 지적 사항마다 위험도와 조치를 정리하고, 1~7장의 방법으로 고친 뒤, 허용해야 할 통신과 막아야 할 통신을 표로 만들어 직접 시험한다. 채점은 영역별 점수표(`scoreTable`, nd-05a와 같은 방식)로 낸다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| 장비 접근 | enable secret만 있음(`config`, absent로 enable password 없음), SSH 성공·텔넷 거부(`remote`), 관리 VLAN 밖 출발지 SSH 거부(`remote` expect false), 콘솔 로그인 요구(`cli`) |
| 접근 포트 | 포트 보안 설정(`show` port-security), 빈 포트 down(`iface`), BPDU Guard(`config`) |
| DHCP·ARP | 스누핑 신뢰 포트(`show`), 단말 정상 주소(`hostIp`), DAI 활성(`show`), 고정 주소 단말 통신(`ping`) |
| 경계 ACL | 바깥에서 안쪽 TCP 연결 거부(`tcp` expect false), 안쪽에서 바깥 HTTP 허용(`tcp`), 손님 VLAN → 사내망 차단(`ping` expect false) |
| 제어 평면 | OSPF 인증 이웃 유지(`ospfNeighbors`), 키 없는 라우터와 인접 없음(`show` absent) |
| AAA | 서버 인증 성공(`show` test aaa), 서버 장애 시 local 로그인(`cli`) |
| VPN | 본사·지사 IPsec SA 패킷 증가(`ipsecSa`), 지사 LAN 통신(`ping`) |
| 저장 | 모든 장비 설정 저장(`saved`) |

## 4. 영상

강의 8 + 실습 8 + 소개 1 = 17편. 소개편은 감사 보고서 한 장을 훅으로 쓰고("지적 사항 12건, 이 중 몇 건을 지금 고칠 수 있나"), 팩 끝의 종합 평가 장면을 미리 보인다. 숫자(차단 계수, 채점 점수)는 녹화 때 실제로 나온 값만 쓴다. 보안 공격 실습 영상 규칙(영상 SKILL 12.6)은 공격 단말이 들어온 뒤의 개정판에 적용한다.

## 5. 교재

3권 「네트워크 운영·장애·보안」의 NH 부(PLAN.md 3절). NF·NG 부와 같은 누리마켓 n2 토폴로지를 쓴다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

- 암호 저장: `secret` 값은 실제 Cisco 알고리즘이 아니라 시뮬레이터 고유의 일방향 해시를 `5 $1$…` 모양으로 보인다. `password 7`은 되돌릴 수 있는 난독화다(`src/ios/secrets.js` 1~3줄). 출력 문자열을 실제 장비와 대조하지 않게 한다.
- 받아들이기만 하고 동작하지 않는 명령: `login block-for`, `security passwords min-length`(running-config에 남지만 동작 없음, `src/ios/config.js` 328줄), `privilege exec level N 명령`(저장만 됨, `src/engine/services.js` 36줄, `src/ios/runconfig-mgmt.js` 107줄), `exec-timeout`(저장만 됨, `src/ios/config.js` 569줄), `storm-control`과 DHCP 스누핑·DAI의 속도 제한(표시만 됨, `src/ios/show-l2sec.js` 30·75줄), `aaa authorization`·`aaa accounting`(`src/ios/config-mgmt.js` 409~413줄).
- IP Source Guard는 출발지 위장을 걸러 내는 기능인데, 시뮬레이터 단말은 주소를 위장하지 않으므로 보호 포트에 들어오는 단말 자신의 IP·MAC을 바인딩과 대조하는 것으로 근사한다(`src/engine/l2sec.js` 202~206줄).
- 시간: err-disabled 자동 복구는 실제 시간으로 흐른다(`src/engine/l2sec.js` 52~58줄). 제어 평면은 변경 즉시 수렴한다.
- IPsec: IKEv1·사전 공유 키만 있다. 첫 관심 패킷은 협상 중 버려진다(README 지원 범위, `test/ipsec.test.js` 107줄).
- 무선: 설정은 GUI 창으로만 하고, 보안 방식은 개방·WPA2-PSK·WPA2-Enterprise 세 가지다(`src/wireless/config.js` 10줄). WPA2-Enterprise는 사용자 이름·암호를 RADIUS로 확인하는 것까지 흉내 내며 EAP 방식·인증서는 없다.

## 7. 엔진에 더 있어야 하는 것 (빈 곳, 우선순위)

| 우선 | 항목 | 근거(없음을 확인한 방법) | 장 |
|---|---|---|---|
| 1 | 공격 단말(가짜 DHCP·ARP 위장·MAC 폭주·IP 위장·포트 검색·무차별 로그인 시도) | `docs/content-pack-estimate.md` 4절, `src/engine/l2sec.js` 204줄 "never spoofs" | 전 장 |
| 1 | ASA 또는 영역 기반 방화벽(ZPF) | README 「아직 없는 것」, `src/` 전체에 `zone-pair`·`ip inspect` 없음 | 4, 8 |
| 2 | ACL `log`의 `%SEC-6-IPACCESSLOGP` 메시지 생성 | `src/engine/acl.js` 56·76줄은 구문만 읽고, 이 메시지를 만드는 곳이 없음 | 4, 8 |
| 2 | `login block-for`·`login quiet-mode`의 실제 동작 | `src/ios/config.js` 328줄 catch-all | 1 |
| 2 | 명령별 privilege 강제(수준 2~14) | 수준 5로 들어가 `configure terminal`이 열리는 것을 확인(2026-12-06, 기준 커밋). `src/ios/config-mgmt.js` 62~64줄은 수준 2~14를 특권 EXEC로 보냄 | 1, 5 |
| 2 | `aaa authorization exec`·`aaa accounting` | `src/ios/config-mgmt.js` 409~413줄 catch-all | 5 |
| 2 | time-range, object-group ACL | `src/ios`·`src/engine`에 `time-range`·`object-group` 없음 | 4 |
| 3 | 유선 802.1X(`dot1x`, `authentication port-control`) | `src/`에 없음 | 7 |
| 3 | WPA3, 무선 클라이언트 격리 | `src/wireless/config.js` 10줄 보안 목록 | 7 |
| 3 | storm-control·스누핑·DAI 속도 제한의 동작, port-security aging | `src/engine`에서 해당 값을 읽는 곳 없음 | 2, 3 |
| 3 | IKEv2, 인증서 인증, NAT-T, 시뮬레이션 모드의 ESP 표시 | README 「아직 없는 것」, `docs/sim-mode.md` 37줄 기록 프로토콜 목록 | 6 |
| 3 | `secret` 형식 8·9(`algorithm-type scrypt`), SNMPv3 | `src/ios`에 `scrypt`·`snmp-server group|user` 없음 | 1 |

## 8. 소유자가 정할 것

1. 공격 단말을 넣기 전에 이 팩을 먼저 낼지(통과·차단 시험판), 공격 단말 이후에 한 번에 낼지. `docs/content-pack-estimate.md` 5절은 후자다.
2. 공격 단말의 범위와 공격 실습의 법적 범위 안내 문구(보안 교재 원칙 2).
3. 새 랩 id 규칙(`nh-NN-<요약>`으로 제안). 누리마켓 주소를 랩에 쓰는 것은 2026-12-06에 정했고(SERIES.md 5절), 보유 랩 nh-02a·03a·05a·06a·06b는 이미 바꿨다.
4. 명령은 받아들이지만 동작하지 않는 기능(6절 목록)을 원고에서 다룰지, 엔진에 동작을 넣은 뒤 다룰지.
5. 1장과 NF 6장(SSH·로컬 AAA·VTY 제한)의 겹침 처리.

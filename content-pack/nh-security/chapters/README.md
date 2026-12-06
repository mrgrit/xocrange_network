# NH 네트워크 보안 — 장 색인

상태: 초안, 소유자 검토 전(2026-12-06, 기준 커밋 `54ab2e9`). 팩 구성안은 [../OUTLINE.md](../OUTLINE.md).

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| 1 | [장비 접근 보안](01-device-access.md) | 누가, 어디에서, 어떤 방법으로 장비의 설정 모드에 들어올 수 있는가? | nh-01a-device-passwords, nh-01b-mgmt-access | 감사 지적 4칸 기록, 세 평면, enable secret·형식 7, 배너, CDP 노출 | 검증+. 빈 곳: login block-for, 명령별 privilege, exec-timeout, 상대 쪽 CDP |
| 2 | [포트 보안](02-port-security.md) | 허가하지 않은 장비가 꽂히면 스위치는 무엇을 할 수 있는가? | nh-02a-port-security, nh-02b-access-edge-hardening, nh-02c-threat-sim-access | 포트 보안, 위반 모드, err-disabled, 주차 VLAN, protected port, 시험 단말, MAC 표 채우기, root guard, 이중 태그 | 검증, 검증+. 빈 곳: aging, MST의 root guard |
| 3 | [DHCP 스누핑·DAI·IP Source Guard](03-dhcp-snooping-dai.md) | 스위치는 어떤 근거로 DHCP·ARP·출발지를 믿거나 버리는가? | nh-03a-dhcp-snooping-dai, nh-03b-ip-source-guard, nh-03c-snooping-relay, nh-03d-threat-sim-dhcp-arp | DHCP 위장과 스누핑, 옵션 82, ARP 위장과 DAI, IP Source Guard, 시험 단말로 확인 | 검증, 검증+. 빈 곳: DAI 속도 제한 |
| 4 | [ACL 심화](04-acl-advanced.md) | ACL만으로 어디까지 막고, 라우터끼리의 정보는 어떻게 믿는가? | nh-04a-acl-established, nh-04b-control-plane-auth, nh-04c-zone-firewall, nh-04d-asa-edge | 순번 편집, established, 영역 기반 방화벽(영역·영역 쌍·inspect), ASA(nameif·security-level·object NAT·access-group·packet-tracer), OSPF·NTP 인증 | 검증+. 빈 곳: time-range, IOS object-group, IOS ACL log, OSPF 인증 표시 |
| 5 | [AAA와 RADIUS·TACACS+](05-aaa.md) | 계정을 어디에 두고, 서버가 응답하지 않으면 어떻게 들어가는가? | nh-05a-aaa-ssh, nh-05b-tacacs-fallback | AAA, 방식 목록, RADIUS, TACACS+, 비상 계정 | 검증, 검증+. 빈 곳: authorization·accounting |
| 6 | [IPsec 사이트 간 VPN과 GRE over IPsec](06-ipsec-vpn.md) | 두 사업장 사이를 어떻게 암호화하고, 어디서 멈췄는지 어떻게 아는가? | nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti, nh-06d-ipsec-troubleshoot | SA, IKE 1·2단계, ESP, 변환 집합, crypto map, NAT 예외, IPsec 프로파일, VTI | 검증+. 빈 곳: IKEv2·인증서·NAT-T, ESP 표시 |
| 7 | [무선 보안](07-wireless-security.md) | 누가 어느 무선망에 붙을 수 있는지를 무엇으로 정하는가? | nh-07a-wlan-enterprise, nh-07b-guest-isolation | 802.1X 세 역할, PSK 운영 위험, 손님망 분리, WPA3(설명) | 검증+. 빈 곳: WPA3, 클라이언트 격리, 유선 802.1X, DHCP의 ACL 적용 |
| 8 | [보안 종합](08-security-review.md) | 무엇부터 고치고, 고쳤다는 것을 무엇으로 증명하는가? | nh-08a-security-audit(종합 평가) | 위험도 분류, 통과·차단 시험표, 심층 방어, 설정 충돌 | 검증+. 공격 단말 이후 확장 |

실습 22개(기존 5, 2026-12-06에 쓴 17, 모두 검증). 영상 17편(강의 8, 실습 8, 소개 1).

## 학습 흐름

팩 전체가 누리마켓이 받은 보안 감사 보고서 한 부를 따라간다. 지적 사항 17건을 장마다 나눠 조치하고(1장 1~5, 2장 6~8, 3장 9, 4장 10~13, 5장 14, 6장 15, 7장 16·17), 8장 종합 평가에서 그중 12건을 다시 망가뜨린 n2 토폴로지로 학습자가 처음부터 고친다.
순서는 장비 자체(1장, 관리 평면) → 접근 포트(2장) → 같은 VLAN 안의 위조(3장, 2계층) → 경계와 라우터 사이의 믿음(4장, 3계층·제어 평면) → 계정(5장) → 사업장 사이(6장) → 무선(7장)으로, 장비 안쪽에서 바깥쪽으로 넓어진다.
1장에서 정한 4칸 기록(근거 출력 → 위험 → 조치 → 확인 시험)과 통과·차단 시험을 모든 장에서 쓰고, 8장에서 시험표와 재감사 보고서로 모은다.
5장의 RADIUS는 7장의 WPA2-Enterprise에서 다시 쓰고, 4장의 바깥 ACL은 6장 IPsec(UDP 500·ESP 허용)과 8장 충돌 사례에서 다시 나온다.
2·3장의 2계층 공격은 교육용 시험 단말(실습 2-3, 3-4)로 재현해 방어 전후를 비교한다. 나머지 장은 공격을 원리로만 설명하고, 장마다 「열린 문제」에 공격 단말이 들어오면 더할 실습을 적었다. 들어온 뒤에는 보안 교재 원칙(공격 일지·조사 기록 대조)을 적용해 8장을 퍼플팀 형식으로 바꾼다.

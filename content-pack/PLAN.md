# 네트워크 과정 콘텐츠팩 — 팩과 장 목록

상태: **초안, 소유자 검토 전.** 2026-12-06. 규모의 근거는 [../docs/content-pack-estimate.md](../docs/content-pack-estimate.md). 규칙은 [SERIES.md](SERIES.md), 장 양식은 [CHAPTER-TEMPLATE.md](CHAPTER-TEMPLATE.md).

## 1. 규모

| 팩 | 장 | 실습(보유/목표) | 영상(강의+실습+소개) |
|---|---|---|---|
| NA 네트워크 기초와 스위칭 | 10 | 24 / 24 | 21 |
| NB 라우팅과 IP 서비스 | 10 | 24 / 24 | 21 |
| NC 엔터프라이즈 라우팅 심화 | 12 | 28 / 28 | 25 |
| ND 캠퍼스망 설계·구축 | 5 | 8 / 8 | 11 |
| NE 기능경기 4과제 실전 | 과제 12 | 12 / 12 | 16 (과제 12 + 해설 3 + 소개 1) |
| NF 네트워크 일상 운영 | 8 | 16 / 16 | 17 |
| NG 장애 처리 드릴 | 방법론 3 + 드릴 20 | 26 / 26 | 24 (방법론 6 + 드릴 묶음 17 + 소개 1) |
| NH 네트워크 보안 | 8 | 22 / 18 | 17 |
| NI AI 에이전트로 네트워크 운영 | 6 | 12 / 12 | 13 |
| 합계 | 62 + 과제 12 + 드릴 20 | 172 / 168 | 165 |

## 2. 장 목록

파일 이름은 `<팩 폴더>/chapters/<번호>-<영문 요약>.md`이다. 랩 id는 `labs/<id>.json`.

### NA 네트워크 기초와 스위칭 (`na-switching`) — n0 → n1

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-device-basics` | 장비와 IOS 첫 설정 | na-01a-device-basics, na-01b-save-reload |
| 2 | `02-packet-walk` | 패킷이 지나가는 길: 시뮬레이션 모드로 보는 ARP와 MAC 주소 표 | na-02a-mac-arp, na-02b-broadcast-domain |
| 3 | `03-ipv4-vlsm` | IPv4 주소 설계와 VLSM | na-03a-subnet-split, na-03b-vlsm |
| 4 | `04-vlan-trunk-vtp` | VLAN, 트렁크, VTP | na-04a-vlan-trunk, na-04b-dtp-native, na-04c-vtp |
| 5 | `05-inter-vlan` | VLAN 간 라우팅 | na-05a-router-on-a-stick, na-05b-l3-switch-intervlan, na-05c-hq-svi |
| 6 | `06-stp` | 스패닝 트리 | na-06a-stp-tuning, na-06b-root-cost |
| 7 | `07-etherchannel` | EtherChannel | na-07a-etherchannel, na-07b-channel-mismatch |
| 8 | `08-wireless` | 무선 LAN: 공유기에서 컨트롤러까지 | na-08a-wireless-soho, na-08b-wlc-enterprise |
| 9 | `09-ipv6` | IPv6 기초와 이중 스택 | na-09a-slaac-linklocal, na-09b-ipv6 |
| 10 | `10-switching-review` | 스위칭 종합 | na-10a-basics-assessment, na-10b-switching-assessment, na-10c-hq-l2-build, na-10d-hq-l3-complete |

### NB 라우팅과 IP 서비스 (`nb-routing`) — n1 → n2

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-static-routing` | 라우팅 표와 정적 경로 | nb-01a-route-lookup, nb-01b-static-routing, nb-01c-hq-edge |
| 2 | `02-ripv2` | 거리 벡터 라우팅과 RIPv2 | nb-02a-ripv2, nb-02b-rip-hopcount |
| 3 | `03-ospf` | 링크 상태 라우팅과 단일 영역 OSPF | nb-03a-ospf-single-area, nb-03b-ospf-cost-p2p, nb-03c-ospf-migration |
| 4 | `04-dhcp` | DHCP와 DHCP 릴레이 | nb-04a-dhcp, nb-04b-dhcp-relay |
| 5 | `05-nat` | NAT와 PAT | nb-05a-nat, nb-05b-pat-portforward |
| 6 | `06-acl` | ACL로 트래픽 거르기 | nb-06a-acl-wildcard-seq, nb-06b-acl, nb-06c-guest-acl |
| 7 | `07-hsrp` | 기본 게이트웨이 이중화: HSRP | nb-07a-hsrp, nb-07b-hsrp-svi |
| 8 | `08-wan-ppp-gre` | 지사 연결: PPP와 GRE 터널 | nb-08a-ppp-chap-gre, nb-08b-branch-gre |
| 9 | `09-voip` | IP 전화와 음성 VLAN | nb-09a-voip-cucme, nb-09b-phone-registration-ts |
| 10 | `10-routing-review` | 라우팅·서비스 종합 | nb-10a-skills-assessment, nb-10b-routing-security-assessment, nb-10c-n2-assessment |

### NC 엔터프라이즈 라우팅 심화 (`nc-enterprise`) — n2 → n3

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-ospf-multiarea` | OSPF 다중 영역과 stub 영역 | nc-01a-ospf-multiarea, nc-01b-areas |
| 2 | `02-ospf-nssa-vlink` | OSPF NSSA와 virtual-link | nc-02a-ospf-nssa-vlink, nc-02b-busan-nssa |
| 3 | `03-eigrp` | EIGRP | nc-03a-eigrp-named, nc-03b-acquired-eigrp-ts |
| 4 | `04-redistribution` | 재분배와 되먹임 차단 | nc-04a-redistribution, nc-04b-redist-feedback |
| 5 | `05-bgp-basics` | BGP 기초 | nc-05a-bgp-basics, nc-05b-dual-isp, nc-05c-bgp-neighbor-ts |
| 6 | `06-bgp-path-control` | BGP 경로 제어 | nc-06a-bgp-path-control, nc-06b-med-notransit |
| 7 | `07-bgp-scale` | BGP 확장: route reflector와 경로 집약 | nc-07a-bgp-route-reflector, nc-07b-rr-ts |
| 8 | `08-pbr-ipsla` | 정책 기반 라우팅과 IP SLA | nc-08a-pbr-ipsla, nc-08b-sla-default |
| 9 | `09-vrf-lite` | VRF-lite | nc-09a-vrf-lite, nc-09b-partner-vrf |
| 10 | `10-distribution-redundancy` | 분배 계층 이중화: VRRP·GLBP·MST | nc-10a-fhrp, nc-10b-mst, nc-10c-mst-region-ts |
| 11 | `11-ipv6-routing` | IPv6 라우팅: OSPFv3 | nc-11a-ipv6-ospfv3, nc-11b-ipv6-exit |
| 12 | `12-voip-multisite` | 사이트 간 IP 전화 | nc-12a-voip-two-sites, nc-12b-three-site-voice |
| 종합 | (OUTLINE 3절) | 팩 종합 평가 A·B | nc-final-a-igp, nc-final-b-edge |
| 종합 | (OUTLINE 3절) | 팩 종합 평가 A·B | nc-final-a-igp, nc-final-b-edge |
| 종합 | (OUTLINE 3절) | 팩 종합 평가 A·B | nc-final-a-igp, nc-final-b-edge |
| 종합 | (OUTLINE 3절) | 팩 종합 평가 A·B | nc-final-a-igp, nc-final-b-edge |

### ND 캠퍼스망 설계·구축 (`nd-campus`) — 물류 캠퍼스 신축

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-requirements-addressing` | 요구사항과 주소 계획 | nd-01a-addressing |
| 2 | `02-layer2` | 2계층 구축 | nd-02a-layer2 |
| 3 | `03-layer3` | 3계층 구축 | nd-03a-layer3, nd-03b-failover |
| 4 | `04-services` | 서비스 구축 | nd-04a-services, nd-04b-wireless |
| 5 | `05-security` | 보안 적용과 인수 시험 | nd-05a-security, nd-05b-final |

### NE 기능경기 IT네트워크시스템 4과제 실전 (`ne-worldskills`)

| 과제 | 파일 | 주제(4시간 종합 과제의 중심) | 보유 랩 |
|---|---|---|---|
| E-01 | `E-01-campus` | 사내 네트워크 구축 | ne-e01-campus |
| E-02 | `E-02-hq-branch-internet` | 본사·지사 라우팅과 인터넷 연결(OSPF·NAT·ACL) | ne-e02-hq-branch |
| E-03 | `E-03-wireless` | 무선 LAN 통합(SOHO·WLC·WPA2-Enterprise) | ne-e03-wireless |
| E-04 | `E-04-voip` | IP 전화 구축 | ne-e04-voip |
| E-05 | `E-05-vpn` | VPN으로 지사 연결(crypto map·GRE over IPsec·VTI) | ne-e05-vpn |
| E-06 | `E-06-device-management` | 장비 관리(백업·IOS 업그레이드·암호 복구) | ne-e06-device-mgmt |
| E-07 | `E-07-ipv6` | IPv6 이중 스택 사내망 | ne-e07-ipv6 |
| E-08 | `E-08-server-services` | 서버 서비스(DNS·HTTP·DHCP·TFTP·NTP) | ne-e08-servers |
| E-09 | `E-09-redundancy` | 이중화(HSRP·EtherChannel·STP·IP SLA) | ne-e09-redundancy |
| E-10 | `E-10-bgp-dual-isp` | ISP 이중 연결과 BGP | ne-e10-bgp |
| E-11 | `E-11-security` | 보안(장비 접근·AAA·포트 보안·DHCP 스누핑·ACL) | ne-e11-security |
| E-12 | `E-12-troubleshooting` | 고장 난 망 복구 | ne-e12-troubleshoot |

### NF 네트워크 일상 운영 (`nf-ops`) — n2·n3

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-config-backup` | 설정 파일과 백업·복원 | nf-01a-backup-restore, nf-01b-unsaved-reload |
| 2 | `02-ios-upgrade` | IOS 이미지 관리와 업그레이드 | nf-02a-backup-upgrade, nf-02b-flash-space-upgrade |
| 3 | `03-password-recovery` | 암호 복구와 설정 레지스터 | nf-03a-password-recovery, nf-03b-switch-password-recovery, nf-03c-rommon-image-restore |
| 4 | `04-ntp-syslog` | 시간과 기록: NTP·Syslog | nf-04a-mgmt-services, nf-04b-ntp-hierarchy, nf-04c-syslog-collection |
| 5 | `05-snmp-discovery` | 장비와 이웃 감시: SNMP·CDP·LLDP | nf-05b-neighbor-discovery-docs, nf-05c-snmp-standard |
| 6 | `06-remote-management` | 원격 관리: SSH·로컬 AAA·VTY 제한 | nf-06a-ssh-mgmt-access |
| 7 | `07-change-documentation` | 변경 절차와 문서화 | nf-07a-change-window, nf-07b-config-rollback |
| 8 | `08-ops-review` | 운영 종합 | nf-08a-ops-review |

### NG 장애 처리 드릴 (`ng-drills`) — n2·n3

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-method` | 장애 처리 방법론 | 없음 |
| 2 | `02-layer2-diagnosis` | 2계층 장애 진단 | ng-02a-l2-troubleshoot, ng-02b-ts-stp-etherchannel |
| 3 | `03-layer3-service-diagnosis` | 3계층·서비스 장애 진단 | ng-03a-routing-troubleshoot, ng-03b-ts-ospf-adjacency, ng-03c-ts-dhcp-nat, ng-03d-ts-acl-order |

| 드릴 | 파일 | 주입하는 고장 | 랩 |
|---|---|---|---|
| D-01 | `D-01-access-vlan` | 액세스 포트 VLAN 오배정 | ng-d01-access-vlan | ng-d01-access-vlan | ng-d01-access-vlan | ng-d01-access-vlan |
| D-02 | `D-02-trunk-allowed` | 트렁크 허용 VLAN 누락 | ng-d02-trunk-allowed | ng-d02-trunk-allowed | ng-d02-trunk-allowed | ng-d02-trunk-allowed |
| D-03 | `D-03-native-vlan` | native VLAN 불일치 | ng-d03-native-vlan | ng-d03-native-vlan | ng-d03-native-vlan | ng-d03-native-vlan |
| D-04 | `D-04-etherchannel-mode` | EtherChannel 모드 불일치 | ng-d04-etherchannel-mode | ng-d04-etherchannel-mode | ng-d04-etherchannel-mode | ng-d04-etherchannel-mode |
| D-05 | `D-05-stp-root` | 의도하지 않은 STP 루트 선출 | ng-d05-stp-root | ng-d05-stp-root | ng-d05-stp-root | ng-d05-stp-root |
| D-06 | `D-06-default-gateway` | 단말 기본 게이트웨이 오류 | ng-d06-default-gateway | ng-d06-default-gateway | ng-d06-default-gateway | ng-d06-default-gateway |
| D-07 | `D-07-static-next-hop` | 정적 경로 다음 홉 오류 | ng-d07-static-next-hop | ng-d07-static-next-hop | ng-d07-static-next-hop | ng-d07-static-next-hop |
| D-08 | `D-08-ospf-area` | OSPF 영역 번호 불일치 | ng-d08-ospf-area | ng-d08-ospf-area | ng-d08-ospf-area | ng-d08-ospf-area |
| D-09 | `D-09-ospf-timers` | OSPF hello·dead 타이머 불일치 | ng-d09-ospf-timers | ng-d09-ospf-timers | ng-d09-ospf-timers | ng-d09-ospf-timers |
| D-10 | `D-10-ospf-passive` | 잘못 건 passive-interface | ng-d10-ospf-passive | ng-d10-ospf-passive | ng-d10-ospf-passive | ng-d10-ospf-passive |
| D-11 | `D-11-hsrp-preempt` | HSRP 우선순위·preempt 누락 | ng-d11-hsrp-preempt | ng-d11-hsrp-preempt | ng-d11-hsrp-preempt | ng-d11-hsrp-preempt |
| D-12 | `D-12-dhcp-relay` | DHCP 릴레이 누락 | ng-d12-dhcp-relay | ng-d12-dhcp-relay | ng-d12-dhcp-relay | ng-d12-dhcp-relay |
| D-13 | `D-13-dhcp-excluded` | DHCP 제외 범위 누락으로 주소 충돌 | ng-d13-dhcp-excluded | ng-d13-dhcp-excluded | ng-d13-dhcp-excluded | ng-d13-dhcp-excluded |
| D-14 | `D-14-nat-inside-outside` | NAT inside·outside 뒤바뀜 | ng-d14-nat-inside-outside | ng-d14-nat-inside-outside | ng-d14-nat-inside-outside | ng-d14-nat-inside-outside |
| D-15 | `D-15-dns-server` | 단말·DHCP의 DNS 서버 주소 오류 | ng-d15-dns-server | ng-d15-dns-server | ng-d15-dns-server | ng-d15-dns-server |
| D-16 | `D-16-gre-tunnel` | GRE 터널 출발지·목적지 오류 | ng-d16-gre-tunnel | ng-d16-gre-tunnel | ng-d16-gre-tunnel | ng-d16-gre-tunnel |
| D-17 | `D-17-acl-order` | ACL 항목 순서 오류 | ng-d17-acl-order | ng-d17-acl-order | ng-d17-acl-order | ng-d17-acl-order |
| D-18 | `D-18-acl-direction` | ACL 적용 방향·위치 오류 | ng-d18-acl-direction | ng-d18-acl-direction | ng-d18-acl-direction | ng-d18-acl-direction |
| D-19 | `D-19-port-security` | 포트 보안 위반으로 err-disabled | ng-d19-port-security | ng-d19-port-security | ng-d19-port-security | ng-d19-port-security |
| D-20 | `D-20-dhcp-snooping-trust` | DHCP 스누핑 trust 누락 | ng-d20-dhcp-snooping-trust | ng-d20-dhcp-snooping-trust | ng-d20-dhcp-snooping-trust | ng-d20-dhcp-snooping-trust |

### NH 네트워크 보안 (`nh-security`) — n2 보안 감사

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-device-access` | 장비 접근 보안 | nh-01a-device-passwords, nh-01b-mgmt-access |
| 2 | `02-port-security` | 포트 보안 | nh-02a-port-security, nh-02b-access-edge-hardening, nh-02c-threat-sim-access |
| 3 | `03-dhcp-snooping-dai` | DHCP 스누핑·DAI·IP Source Guard | nh-03a-dhcp-snooping-dai, nh-03b-ip-source-guard, nh-03c-snooping-relay, nh-03d-threat-sim-dhcp-arp |
| 4 | `04-acl-advanced` | ACL 심화 | nh-04a-acl-established, nh-04b-control-plane-auth, nh-04c-zone-firewall, nh-04d-asa-edge |
| 5 | `05-aaa` | AAA와 RADIUS·TACACS+ | nh-05a-aaa-ssh, nh-05b-tacacs-fallback |
| 6 | `06-ipsec-vpn` | IPsec 사이트 간 VPN과 GRE over IPsec | nh-06a-ipsec-site-to-site, nh-06b-gre-over-ipsec, nh-06c-vti, nh-06d-ipsec-troubleshoot |
| 7 | `07-wireless-security` | 무선 보안 | nh-07a-wlan-enterprise, nh-07b-guest-isolation |
| 8 | `08-security-review` | 보안 종합 | nh-08a-security-audit |

### NI AI 에이전트로 네트워크 운영 (`ni-ai-agent`) — n3

| 장 | 파일 | 제목 | 보유 랩 |
|---|---|---|---|
| 1 | `01-connect-model` | 에이전트와 모델 연결 | ni-01a-first-session, ni-01b-tool-trace |
| 2 | `02-natural-language-config` | 자연어로 구성 요청하기 | ni-02a-nl-vlan, ni-02b-nl-ospf-branch |
| 3 | `03-test-automation` | 시험과 검증 자동화 | ni-03a-policy-matrix, ni-03b-failover-test |
| 4 | `04-change-request` | 변경 요청 처리 | ni-04a-change-acl, ni-04b-change-backup |
| 5 | `05-troubleshooting-assist` | 장애 진단 보조 | ni-05a-ts-ospf, ni-05b-ts-two-faults |
| 6 | `06-verify-limits` | 에이전트 결과 검증과 한계 | ni-06a-out-of-reach, ni-06b-ops-day |

## 3. 교재

| 권 | 팩 |
|---|---|
| 1 네트워크 기초 | NA + NB |
| 2 엔터프라이즈 네트워크 | NC + ND |
| 3 네트워크 운영·장애·보안 | NF + NG + NH (+ NI) |
| 별권 | NE 기능경기 풀이집 |

## 4. 개념 색인 (TCP/IP 기초 밖의 개념을 처음 설명하는 장)

| 개념 | 장 |
|---|---|
| 스위치·라우터의 역할, 콘솔, IOS 모드, running/startup-config, 장비 암호, SSH(미리 보기) | NA 1 |
| MAC 주소 표 학습과 플러딩, ARP 요청·응답의 실제 흐름, 충돌·브로드캐스트 도메인, 시뮬레이션 모드 | NA 2 |
| 서브넷 나누기 연습, VLSM, 경로 요약의 기초 | NA 3 |
| VLAN, 액세스·트렁크 포트, 802.1Q 태그, native VLAN, DTP, VTP | NA 4 |
| 라우터 하위 인터페이스, SVI, L3 스위치, 라우티드 포트 | NA 5 |
| 2계층 루프와 브로드캐스트 폭주, STP·Rapid-PVST, 루트 브리지, 포트 역할, PortFast·BPDU Guard | NA 6 |
| 링크 묶음, LACP·PAgP, 부하 분산 | NA 7 |
| 802.11, SSID, 채널, WPA2-PSK·Enterprise, WLC와 경량 AP, CAPWAP | NA 8 |
| IPv6 주소 표기, 접두사, 링크 로컬, EUI-64, SLAAC, NDP, 이중 스택 | NA 9 |
| 라우팅 표, 연결·정적·동적 경로, 최장 일치, 관리 거리, 플로팅 경로, 기본 경로, ECMP, 직렬 링크와 DCE `clock rate` | NB 1 |
| 거리 벡터, 홉 수, RIPv1·v2 차이, 자동 요약과 불연속 네트워크, passive-interface | NB 2 |
| 링크 상태, OSPF 이웃·인접, DR/BDR, 비용, 라우터 ID, 네트워크 유형, 와일드카드 마스크(`network` 명령에서 처음) | NB 3 |
| DHCP 4단계 교환(DORA), 풀, 제외 범위, 릴레이(ip helper-address) | NB 4 |
| 사설 주소, NAT inside/outside, 정적 NAT, 동적 NAT 풀, PAT(대상 지정용 표준 ACL은 미리 보기) | NB 5 |
| 표준·확장·이름 ACL, 암묵적 deny, 적용 방향과 위치, 순서 번호 편집, VTY `access-class` | NB 6 |
| FHRP, 가상 IP·가상 MAC, HSRP 버전·우선순위·preempt·인터페이스 추적 | NB 7 |
| PPP, CHAP, 터널, GRE | NB 8 |
| 음성 VLAN, PoE, CoS 신뢰, DHCP 옵션 150, IP 전화 등록, CUCME, 내선 번호(ephone-dn) | NB 9 |
| OSPF 영역, ABR, ASBR과 E1·E2(미리 보기), LSA 종류, stub·totally stub, 경로 요약 | NC 1 |
| NSSA, ASBR, virtual-link | NC 2 |
| EIGRP, DUAL, successor·feasible successor, variance, stub, named mode, key chain 인증 | NC 3 |
| 재분배, 시드 메트릭, route-map·prefix-list 기초, 경로 태그, `distance`, 되먹임 | NC 4 |
| 자율 시스템, eBGP·iBGP, BGP 이웃 상태, NEXT_HOP | NC 5 |
| BGP 경로 속성(weight, local-preference, AS-path, MED, community), 경로 선택 순서, route-map·prefix-list로 경로 고르기 | NC 6 |
| iBGP 전부 연결 문제, route reflector, aggregate-address | NC 7 |
| PBR, IP SLA, 객체 추적 | NC 8 |
| VRF, 라우팅 표 분리, 겹치는 주소 | NC 9 |
| VRRP, GLBP, MST 리전·인스턴스·리전 경계, STP 루트와 게이트웨이 정렬 | NC 10 |
| OSPFv3, IPv6 라우팅 표 | NC 11 |
| dial-peer, 사이트 간 호 연결 | NC 12 |
| 플래시·NVRAM, TFTP·FTP 백업 | NF 1 |
| IOS 이미지, boot system | NF 2 |
| ROMMON, 설정 레지스터(0x2102·0x2142), 암호 복구 절차 | NF 3 |
| NTP 계층(stratum), Syslog 심각도, 로그 타임스탬프 | NF 4 |
| SNMP 커뮤니티·버전, CDP·LLDP | NF 5 |
| SSH 키, 로컬 AAA, VTY 접근 제한을 여러 장비에 표준으로 적용하고 허용·거부 양쪽을 증명하는 절차 | NF 6 |
| 변경 관리, 확인 점검표, 구성도·주소표 문서화 | NF 7 |
| 요구사항 문서, 축소 코어, 전송 VLAN, 인수 시험 | ND 1·5 |
| 장애 처리 절차(증상 → 가설 → 확인 → 원인 → 조치 → 재발 확인), 계층별 접근 | NG 1 |
| 장비 접근 보안(enable secret, 암호 암호화, 배너, 특권 수준) | NH 1 |
| 포트 보안, sticky MAC, 위반 모드, err-disabled | NH 2 |
| DHCP 위장 공격과 스누핑, 옵션 82, ARP 위장과 DAI, IP Source Guard | NH 3 |
| `established` ACL, 관리 평면 보호, 제어 평면 인증(시간·객체 그룹 ACL은 엔진 빈 곳) | NH 4 |
| AAA, RADIUS, TACACS+ | NH 5 |
| IPsec(IKE, ESP, SA, 변환 집합), crypto map, VTI | NH 6 |
| WPA2-Enterprise와 RADIUS, 손님망 격리(ACL). 유선 802.1X는 엔진 빈 곳이라 설명만 | NH 7 |
| LLM, 도구 호출, 에이전트 | NI 1 |

## 5. 제작 순서

[../docs/content-pack-estimate.md](../docs/content-pack-estimate.md) 5절을 따른다: NA·NB → NF·NG → NC·ND → NH → NE → NI.

## 6. 소유자가 정할 것

1. (결정됨, 2026-12-06) 회사 이름은 누리마켓, 주소 계획은 [SERIES.md](SERIES.md) 5절.
2. (결정됨, 2026-12-06) 보유 실습도 누리마켓 주소·장비 이름으로 바꾼다. 기능경기 과제(NE)만 대회 형식 주소를 유지한다.
3. 장당 영상 길이(약 10분 기준)와 실습편에서 녹화할 실습의 선택.
4. 교재 권 구분과 NI를 3권에 넣을지 클라우드 J 팩과 묶을지.
5. NE 과제의 출제 경향 확인용 공개과제 파일 입수(사람이 받아야 함). 대회 설명서 범위 가운데 엔진에 없는 것(프레임 릴레이, L2TP, VPN 서버, PEAP, QoS 효과, 방화벽, 이메일)은 과제에서 뺀다(2026-12-06 결정).
6. (결정됨, 2026-12-06) 랩 id는 `<팩>-<장 두 자리><실습 순서 문자>-<요약>`(예: 실습 4-3 → `na-04c-vtp`). 기능경기 과제는 `ne-eNN-…`, 팩 종합 평가는 `nc-final-a-…`. 제목은 「NA 4-3 — …」, track은 팩 이름.
7. 종합 평가 랩을 팩의 목표 실습 수에 넣어 셀지(시놉시스는 넣어서 셌다). NG 종합 평가(드릴 3개, 60분)를 둘지.
8. NG 드릴을 방법론 장 앞에서 풀게 할지 뒤에서 풀게 할지(드릴 상당수가 보유 장애 랩 ng-02b·ng-03b~ng-03d와 같은 종류다).

## 7. 시놉시스 작업에서 드러난 엔진 빈 곳 (팩 공통 상위 항목)

팩마다 OUTLINE.md 7절과 장 파일의 「열린 문제」에 근거(파일·행)와 함께 자세히 적었다. 여러 팩에 걸친 것만 모은다.

| 우선 | 항목 | 영향 팩 |
|---|---|---|
| 완료 | 장애 전환 채점: `failover` 검사(망을 복제해 고장을 넣고 하위 검사 실행). NB·NC·ND·NE·NH·NI 랩이 쓴다 | NB, NC, ND, NE |
| 완료 | 고장 주입: `tools/lab-kit.mjs`의 `drill()`. NG 드릴 20개, NE E-12, NB 9-2가 쓴다 | NG, NE E-12, NI |
| 완료 | 영역 기반 방화벽(ZPF): `src/engine/zpf.js`, 랩 nh-04c-zone-firewall | NH |
| 완료 | ASA 방화벽 장비(`src/asa/`, 정적 경로만): nameif·보안 수준, 연결 표, ACL·object, object·twice NAT, `inspect icmp`, packet-tracer. 랩 nh-04d-asa-edge | NH |
| 완료 | 시험 단말(위협 시뮬레이션, `src/engine/threat.js`): 위장 DHCP, DHCP 고갈, ARP·IP 위장, MAC 표 채우기, STP 우선순위, 트렁크 협상, 이중 태그를 시뮬레이터 안에서 재현하고 기존 방어(스누핑, DAI, IPSG, 포트 보안, BPDU Guard·root guard, nonegotiate)가 막는지 확인. 채점 `threatSim`, 랩 nh-02c·nh-03d. 효과는 저장하면 사라짐 | NH |
| 2 | 시간 흐름: 수렴이 즉시 일어나고 제어 평면 메시지가 시뮬레이션 모드에 기록되지 않는다. STP 상태 전이, 라우팅 수렴, 무한대까지 세기를 보일 수 없다 | NA, NB, NC |
| 2 | `debug`가 OSPF 인접 실패만 내용을 낸다. 고정값 출력(인터페이스 카운터, 타이머, `show flash`·`show clock`) | NA, NB, NF, NG |
| 2 | 받기만 하고 동작하지 않는 명령: `login block-for`, `exec-timeout`, `privilege`, ACL `log`, `archive`, `maximum-paths`, NAT timeout, HSRP timers | NB, NF, NH |
| 2 | 없는 명령: `show spanning-tree root/summary`, `show line`, `show ssh`, `show ip dhcp conflict`, `reload in`, `configure replace`, `verify /md5` | NA, NB, NF, NG |
| 2 | 저장되지 않는 실행 상태: err-disabled, HSRP 역할, 스누핑 바인딩, MAC·ARP 표 | NG, NH |
| 3 | DHCP 충돌 검사·임대 만료, SNMP 조회·트랩, DHCPv6, IPv6 HSRP, 웹 페이지 편집, 유선 802.1X, time-range·object-group | NB, NE, NF, NH |
| 3 | EtherChannel 부하 분산·멤버 일치 검사, 브로드캐스트 폭주, 허브, 스위치 Gi 포트 수 | NA |
| 3 | BGP 이웃 상태 세분, community 효과, ORIGINATOR_ID·CLUSTER_LIST, stub 영역 ASBR 경로 누출(버그, 완료) | NC |
| 3 | 채점 보완: 관찰·문답형 항목, `iface`의 administratively down 판정, `hostIp` IPv6, HSRP 가상 주소 기준 `gwIface`, 랩 검사 정규식 끝 묶기(nb-04a a1-dns, 완료) | 전 팩 |
| 3 | AI 에이전트: 변경 전 승인 단계, 대화 기록 내보내기, 랩 지문 읽기 도구, run_cli가 로그인·AAA를 거치지 않음 | NI |

랩 168개를 쓰며 새로 드러난 것(2026-12-06)은 같은 날 모두 처리했다. 엔진 시험은 `test/engine-forward.test.js`, `test/engine-ios.test.js`, `test/engine-routing.test.js`, `test/engine-zpf.test.js`.

| 결과 | 항목 |
|---|---|
| 고침 | 서버·IOS DHCP가 같은 MAC에 다른 풀의 옛 임대를 다시 주던 것. DHCP 요청이 받는 인터페이스의 들어오는 ACL을 거침(nh-07b에 bootps 채점 추가). 새 ARP 요청 때 VLAN 안 모든 스위치가 출발지 MAC을 배움. 열린 원격 세션이 vty 줄을 차지함 |
| 고침 | `lab-kit` `setServer`와 서버 설정 화면에 옵션 43(wlc)·HTTPS. call 검사 `busyWith`로 통화 중 busy 채점(ne-e04) |
| 고침 | 설정 병합이 꺼진 인터페이스를 켜지 않음(ne-e06·nf-01b·nf-03a가 `no shutdown`을 요구). Port-channel이 첫 멤버의 nonegotiate를 물려받음. 재시작 사유 저장(na-01b `reloaded`) |
| 고침 | HSRP `track … decrement`·track 객체, `show standby` 인자. 표시: `show ip route <주소>`의 % Network not in table, Routing on Interfaces, ACL wildcard bits·remark·적중 수, `show ip ospf interface` 인증 줄, 점대점 Pri 0, Known via "eigrp 100", BGP 긴 접두사 줄바꿈, 상대 `no cdp enable` 반영. `default-information originate` 키워드 순서, DHCP 풀 `/24` |
| 고침 | OSPF stub 영역 ASBR 경로 누출. BGP `neighbor password`(맞지 않으면 Active, nc-05c 고장으로 다시 넣음). 상대 shutdown·한쪽 ebgp-multihop 때 한쪽만 Established로 보이던 것. EIGRP 이웃이 공통 서브넷을 검사 |
| 실제 IOS와 같음 | network 경로 MED = IGP 메트릭, 한쪽만 update-source여도 iBGP 세션 성립, NTP 키 type 7 표기, LLDP `no lldp transmit` 반영, vty 줄별 판정 |
| 고침(같은 날 2차) | 두 지점 상호 재분배: 동시 계산이 수렴하지 않으면 라우터를 이름순으로 하나씩 계산해 한 상태로 수렴(`test/engine-convergence.test.js`, nc-04b 시작 증상을 AQ-B2 우회로 바꿈). ZPF parameter-map·세션 유휴 만료·HTTP 검사·IPv6(`test/engine-zpf2.test.js`) |
| 남음 | ZPF의 HTTP 밖 응용 계층 검사와 TCP 종료(FIN·RST), ASA의 동적 라우팅·failover 쌍·VPN·연결 만료, `ip inspect`(CBAC) |

코드는 있으나 시험이 없는 기능(EIGRP VRF, IP SLA `vrf`, OSPF 조건부 기본 경로 전파, MED, RR 비클라이언트 규칙, L3 스위치 SVI IPv6, L3 EtherChannel)은 랩을 쓰기 전에 시험부터 더한다.

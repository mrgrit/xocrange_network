# 실습 조사와 콘텐츠팩 계획 (2026-12-06)

인터넷·유튜브에서 많이 쓰이는 네트워크 실습과 기능경기 출제 범위를 조사해, 현재 실습 33개(CCNA 19, CCNP 13, 기능경기 1)와 비교했다. 실습 본문은 옮기지 않고 주제만 참고한다. 지문·토폴로지·주소는 모두 새로 쓴다.

## 1. 조사한 출처

| 출처 | 성격 | 메모 |
|---|---|---|
| [Jeremy's IT Lab — CCNA 200-301 무료 강좌](https://courses.jeremysitlab.com/p/ccna) | 유튜브 무료, 63일 구성, 날마다 Packet Tracer 실습, 마지막 Mega Lab | 가장 많이 추천됨. 장애 처리 실습(예: VLAN 간 라우팅 고장)이 섞여 있음. 실습 목록 페이지([Class Central](https://classcentral.com/course/youtube-ccna-routing-switching-packet-tracer-labs-80211))는 자동 접근이 막혀 제목 단위 대조는 못 함 |
| [David Bombal — CCNA 실습 강좌](https://courses.davidbombal.com/p/cisco-ccna-200-301-exam-complete-course-with-practical-labs), [Udemy Ultimate Labs](https://www.udemy.com/course/cisco-ccna-packet-tracer-ultimate-labs-ccna-exam-prep-labs/) | 유료 위주 | VLAN·VTP·DHCP·NAT·IPv6, 캠퍼스망 단계별 구축, NTP·Syslog·SNMP, 포트 보안, DHCP 스누핑, CUCME VoIP |
| [Practical Networking 라이브 실습](https://www.practicalnetworking.net/?p=2969) | 유튜브 라이브 | Packet Tracer 실습을 생방송으로 풀이 |
| Cisco NetAcad CCNA v7 (ITN·SRWE·ENSA) [과정 범위표](https://netacad.fit.vutbr.cz/wp-content/uploads/ccna/ensa/ENSA%20v7.02%20Scope%20and%20Sequence.pdf) | 학교 수업 표준 | 과정마다 Packet Tracer 실기 평가(PTSA, 연습·최종)가 있음. 국내 학교·학원 수업이 이 형식을 많이 따름 |
| [GNS3 Academy ENARSI](https://gns3.teachable.com/p/enarsi-300-410), [EVE-NG 실습 포트폴리오 예](https://github.com/heechan2003/ccnp-lab-portfolio) | CCNP | route-map, 재분배와 태그로 되먹임 차단, PBR, BGP 속성(AS-path, next-hop, weight, local-pref), OSPF 다중 영역·요약·필터, HSRP/VRRP, VRF, IPsec |
| [마이스터넷 IT네트워크시스템 직종 설명서(2024 개정)](https://meister.hrdkorea.or.kr/uploads/jobMenual/N_337_IT%EB%84%A4%ED%8A%B8%EC%9B%8C%ED%81%AC%EC%8B%9C%EC%8A%A4%ED%85%9C.pdf), [시행자료·공개과제 게시판](https://meister.hrdkorea.or.kr/sub/3/6/4/informationSquare/enforceData.do) | 기능경기 | 아래 2절 |

## 2. 기능경기 IT네트워크시스템 직종 (2024 개정 설명서)

- 과제 4개
  - 1과제 Linux Environments 4시간
  - 2과제 Windows Environments 4시간
  - 3과제 Network Environments 4시간: 전국대회만. 네트워크 장비와 서버를 묶어 서비스·보안을 구성한다.
  - 4과제 Secret Challenges 4시간: **패킷트레이서만 사용**한다.
- 4과제 범위: 패킷트레이서 최신 버전의 기능 전부이며, IoT와 Network Automation만 제외된다.
- 3·4과제의 NCS 능력단위: 스위치 환경, VLAN, 라우팅, 이중화, 백업·장애복구, 스위치 보안
- 설명서에 적힌 시스코 네트워킹 작업 항목: 콘솔·텔넷 접속, 암호·배너, 인터페이스 설정, show/debug, 케이블링, ping·traceroute·telnet 시험, 라우팅 프로토콜, VLSM
  - IOS 파일 시스템, TFTP로 설정·IOS 백업과 업그레이드, 암호 복구
  - 표준·확장·이름 ACL
  - 패킷 캡처를 이용한 트래픽 관찰(시뮬레이션 모드), SNMP 감시
  - 무선 파라미터와 무선 인프라, STP·VTP, 고속 LAN 스위치 설정
  - VLAN, inter-VLAN, NAT/PAT, 프레임릴레이(구형), CIPC·VoIP, QoS, IPv6
  - 보안: IPsec·L2TP, RADIUS·TACACS+, AAA, PEAP 인증, VPN 서버, 보안 무선
- 지방대회 1~3과제는 전년도 전국대회 미선정 후보과제를 다시 쓸 수 있다. 과제는 대회 15일 전 공개가 원칙이고, 당일 수정 한도는 지방 20%, 전국 30%다. 공개과제 파일은 마이스터넷 게시판에서 연도별로 확인한다.

## 3. 현재 실습과의 대조

| 주제 | 현재 실습 | 상태 |
|---|---|---|
| 기본 설정·암호·SSH | na-01a | 있음 |
| VLAN·트렁크·VTP | na-04a, na-04c, skills | 있음 |
| inter-VLAN (서브인터페이스, SVI) | na-05a, na-05b | 있음 |
| STP·EtherChannel | na-06a, na-07a, nc-10b(MST) | 있음 |
| 스위치 보안 | nh-02a, nh-03a | 있음 |
| 정적·OSPF·DHCP·NAT·ACL·IPv6·HSRP | nb-01b, nb-03a, nb-04a, nb-05a, nb-06b, na-09b, nb-07a | 있음 |
| 관리(NTP·Syslog·SNMP·LLDP) | nf-04a | SNMP는 설정만 |
| 장애 처리 | ng-02a, ng-03a, ng-02b, ng-03b~ng-03d | 6개 |
| 종합 평가 | nb-10a, na-10a·na-10b·nb-10b, nd-02a~nd-05a, ne-e01 | 있음 |
| CCNP 라우팅·BGP·VRF·FHRP·AAA | nc-01a~nc-11a, nh-05a | 있음 |
| WAN: PPP CHAP, GRE | nb-08a | 있음 |
| RIPv2, VLSM | nb-02a, na-03b | 있음 |
| IOS·설정 백업(TFTP·FTP), IOS 업그레이드, 암호 복구 | nf-02a, nf-03a | 2026-12-06 시뮬레이터에 추가 |
| 무선(공유기·AP·WLC·LAP, WPA2-PSK·Enterprise) | na-08a, na-08b | 2026-12-06 추가(무선 장비는 GUI 설정만) |
| VoIP(CUCME·IP 전화·CIPC·dial-peer) | nb-09a, nc-12a | 2026-12-06 추가 |
| IPsec(crypto map, GRE over IPsec, VTI) | nh-06a, nh-06b | 2026-12-06 추가, L2TP 없음 |
| QoS | — | 설정만, 효과 없음 |
| 패킷 흐름 관찰(시뮬레이션 모드) | — | 2026-12-06 추가(`docs/sim-mode.md`) |

## 4. 추가할 실습 후보

2026-12-06 진행: 아래 1~7번 실습과 시뮬레이터 기능 1~6번을 만들었다(4번 암호 복구의 스위치 쪽, L2TP 제외). 남은 빈 곳은 `docs/content-pack-estimate.md` 4절.

시뮬레이터 수정 없이 바로 만들 수 있는 것:
1. VTP 서버·클라이언트·투명 모드와 리비전 함정 (VTP 폭탄 재현)
2. PPP CHAP과 GRE 터널(사설망 연결) WAN 실습
3. VLSM 설계와 주소 계획 실습 (주소표를 학생이 직접 채움)
4. 장애 처리 실습 추가 3~4개 (STP 루프·EtherChannel 불일치, DHCP·NAT 고장, OSPF 인접 실패 원인별, ACL 순서 오류)
5. NetAcad PTSA형 종합 평가 3종 (기초 장비 설정 / 스위칭·무선 제외 / OSPF·ACL·NAT)
6. 캠퍼스망 단계별 구축 시리즈 (1단계 L2 → 2단계 L3 → 3단계 서비스 → 4단계 보안)
7. RIPv2와 OSPF 재분배 기초 (선택)

시뮬레이터 기능을 먼저 넣어야 하는 것 (기능경기 4과제 범위):
1. TFTP 서버와 `copy running-config tftp:`, `copy tftp: flash:`, `boot system`, IOS 업그레이드
2. 암호 복구(ROMMON, confreg 0x2142)
3. 무선: 무선 공유기·AP·WLC, SSID, WPA2-PSK, WPA2-Enterprise(RADIUS·PEAP), 무선 단말
4. IPsec 사이트 간 VPN (ISAKMP 정책, transform-set, crypto map), L2TP
5. VoIP: CUCME(telephony-service), 음성 VLAN과 IP 전화 등록
6. 시뮬레이션 모드: 패킷이 지나가는 단계를 보여 주는 화면

## 5. 콘텐츠팩 검증 방식 (실습 하나마다)

1. 사람 또는 에이전트가 웹 화면에서 지문만 보고 처음부터 푼다(정답 파일을 보지 않음).
2. 막힌 곳, 지문의 모호한 부분, 지문과 채점이 어긋난 곳을 기록하고 고친다.
3. 모범 답안과 다른 정답 2가지 이상(명령 순서, 다른 명령)으로 채점이 맞게 나오는지 본다.
4. 틀린 답(핵심 설정 하나씩 빼기)에서 해당 항목이 실패하는지 본다.
5. 가능하면 실제 IOS 또는 Packet Tracer 출력과 대조한다(외부 관찰만).
6. 결과를 실습별 검증 기록으로 남기고, 통과한 실습만 콘텐츠팩에 넣는다.

# NE 기능경기 IT네트워크시스템 4과제 실전 — 과제 색인

상태: 초안, 2026-12-06. 팩 구성은 [../OUTLINE.md](../OUTLINE.md). 과제 파일은 CHAPTER-TEMPLATE.md의 NE 양식(과제가 묻는 실무 역량, 과제 읽기 → 설계 → 풀이 단계 → 자가 채점 → 해설 요점, 4시간 배분)을 따른다.

| 과제 | 제목 | 과제가 묻는 실무 역량 | 실습(랩) | 전제 팩 | 엔진 상태 |
|---|---|---|---|---|---|
| E-01 | [사내 네트워크 구축](E-01-campus.md) | 빈 스위치·라우터로 부서 VLAN부터 인터넷까지 한 번에 세우는 능력 | `ne-e01-campus` | NA, NB | 검증(ne-e01-campus) |
| E-02 | [본사·지사 라우팅과 인터넷](E-02-hq-branch-internet.md) | 성격이 다른 WAN 링크로 지사를 묶고 경계에서 주소 변환과 접근 제어를 맞추는 능력 | `ne-e02-hq-branch` | NA, NB | 검증+(ne-e02-hq-branch) |
| E-03 | [무선 LAN 통합](E-03-wireless.md) | 소형 공유기부터 컨트롤러 기반 무선까지 SSID·VLAN·인증을 일관되게 짜는 능력 | `ne-e03-wireless` | NA 8, NB 4·6, NH 7 권장 | 검증+(ne-e03-wireless) |
| E-04 | [IP 전화 구축](E-04-voip.md) | 전화 등록에 필요한 L2·DHCP·CUCME 조건을 맞추고 두 사이트 사이 통화를 여는 능력 | `ne-e04-voip` | NB 9, NC 12 | 검증+(ne-e04-voip) |
| E-05 | [VPN으로 지사 연결](E-05-vpn.md) | 인터넷 위에서 세 가지 방식의 IPsec 터널을 구분해 세우고 NAT·라우팅과 맞추는 능력 | `ne-e05-vpn` | NB 5·8, NH 6 | 검증+(ne-e05-vpn), 빈 곳: L2TP·원격 접속 |
| E-06 | [장비 관리](E-06-device-management.md) | 설정·이미지를 백업·복원하고 잠긴 장비를 되살리는 능력 | `ne-e06-device-mgmt` | NF 1~5 | 검증+(ne-e06-device-mgmt) |
| E-07 | [IPv6 이중 스택 사내망](E-07-ipv6.md) | IPv4 망에 IPv6을 더해 주소·라우팅·필터를 두 벌로 맞추는 능력 | `ne-e07-ipv6` | NA 9, NC 11 | 검증+(ne-e07-ipv6), 빈 곳: DHCPv6·AAAA |
| E-08 | [서버 서비스](E-08-server-services.md) | 서버 서비스를 올리고 망 장비 설정과 맞물리게 하는 능력 | `ne-e08-servers` | NB 4~6, NF 1·4 | 검증+(ne-e08-servers) |
| E-09 | [이중화](E-09-redundancy.md) | 장비·링크·회선 하나가 빠져도 서비스가 이어지게 L2·L3·경계를 설계하는 능력 | `ne-e09-redundancy` | NA 6·7, NB 7, NC 8·10 | 검증+(ne-e09-redundancy) |
| E-10 | [ISP 이중 연결과 BGP](E-10-bgp-dual-isp.md) | 두 ISP와 BGP로 연결하고 들어오고 나가는 경로를 정책대로 고르는 능력 | `ne-e10-bgp` | NC 5~7 | 검증+(ne-e10-bgp) |
| E-11 | [보안](E-11-security.md) | 장비·접근 계층·경계를 겹겹이 잠그고 허용·거부를 모두 시험하는 능력 | `ne-e11-security` | NF 6, NH 1~5 | 검증+(ne-e11-security) |
| E-12 | [고장 난 망 복구](E-12-troubleshooting.md) | 여러 계층에 흩어진 고장을 증상에서 원인까지 좁혀 고치고 기록하는 능력 | `ne-e12-troubleshoot` | NG 1~3, NA, NB | 검증+(ne-e12-troubleshoot) |

## 학습 흐름

E-01은 설명서의 기본 작업 항목(VLAN, inter-VLAN, 라우팅, NAT, SSH, 포트 보안)을 한 과제에 모은 출발점이다. 지금은 2시간 모의과제이며 4시간판으로 늘리는 안을 과제 파일에 적었다.
E-02~E-05는 사이트를 늘려 가는 순서다. WAN 링크와 경계(E-02), 무선(E-03), 전화(E-04), 인터넷 위 VPN(E-05)을 차례로 더한다. E-06~E-08은 장비와 서버를 다루는 운영 쪽 과제이고, E-07은 앞 과제의 망 위에 IPv6을 한 벌 더 얹는다.
E-09·E-10은 NCS 능력단위의 이중화를 L2·L3·회선 단위로 나눠 묻는다. E-11은 보안을 모으고, E-12는 앞 과제들에서 나온 함정을 고장으로 바꿔 진단을 묻는다.
훈련 순서는 E-01 → E-02 → E-09 → E-06 → E-11 → E-12를 뼈대로 하고, 나머지는 지역대회 공개과제의 경향을 보고 끼운다.

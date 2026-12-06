# NA 1권 엔진 결함 정리(2026-12-07)

ch01~ch10-notes.md의 「엔진 결함」과 「확인이 필요한 사실」 중 엔진 동작에 관한 항목을 모았다. 공식 문서(Cisco 문서, RFC, IEEE)로 실제 동작을 확인한 것만 고쳤고, 확인하지 못한 것과 규모가 큰 것은 보류했다. 고친 항목은 모두 `test/engine-defects.test.js`에 같은 번호의 회귀 테스트가 있다(D-09는 보류해 테스트 없음).

재현의 랩 이름과 명령은 각 장 노트의 원문을 줄였다. 원문은 장 노트에 그대로 남겼다.

## 1. 고친 결함

| 번호 | 장 | 증상 | 재현 | 실제 Cisco/Windows 동작과 근거 | 판정 | 테스트 |
|---|---|---|---|---|---|---|
| D-01 | 5, 7 (5장 결함 4, 7장 결함 2) | `interface range`와 하위 인터페이스의 프롬프트가 `(config-if)#` | 아무 스위치 `interface range fa0/21 - 22`, 라우터 `interface g0/0.10` | `Switch(config-if-range)#`, `Router(config-subif)#`. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swint.html , https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/14976-50.html | 고침. 프롬프트 표시만 바뀌고 설정 동작은 같다 | D-01 |
| D-02 | 5 (결함 3) | `ip routing`이 꺼진 스위치의 `show ip route`가 C·L 경로를 보인다 | verify-na-05b C5-26 뒤 CORE1 `show ip route` | 라우팅이 꺼지면 라우팅 표 대신 `Default gateway is ...`와 ICMP redirect 캐시를 보인다. https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/10594-8.html | 고침 | D-02 |
| D-03 | 7 (결함 1), 8 (결함 1) | `channel-group 1 mode ?`, `option 43 ?`의 설명이 다른 명령의 것이다(도움말이 낱말만으로 설명을 찾음) | na-07a HUB `interface range ...` → `channel-group 1 mode ?` / na-08b R1 `ip dhcp pool AP-POOL` → `option 43 ?` | active: LACP를 조건 없이, auto: PAgP 장치가 있을 때만, desirable: PAgP를 조건 없이, on: EtherChannel만, passive: LACP 장치가 있을 때만. option: ascii·hex·ip. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_4_e/command_reference/b_1524e_consolidated_2960x_cr/b_1524e_consolidated_2960x_cr_chapter_0101.html , https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-l1.html | 고침. 도움말 사전이 「명령 경로 + 낱말」 키를 먼저 찾는다(src/ios/grammar.js `helpText`) | D-03 |
| D-04 | 6 (결함 4) | `| include`가 대소문자를 가리지 않는다 | `show spanning-tree | include root` | 정규식은 대소문자를 가린다. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/fundamentals/configuration/xe-16/fundamentals-xe-16-book/cf-cli-search.html | 고침(`include`·`exclude`·`begin`·`section` 공통) | D-04 |
| D-05 | 6 (결함 5) | `spanning-tree vlan <목록> port-priority`가 VLAN 목록을 무시하고 모든 VLAN에 적용 | na-06b HQ-D2 Fa0/23 `spanning-tree vlan 10 port-priority 64` → `show spanning-tree vlan 30` | 지정한 VLAN(단일·범위·목록)에만 적용. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swstp.html | 고침. running-config에 VLAN별 줄로 저장 | D-05 |
| D-06 | 6 (결함 3) | `root primary`가 늘 24576 | na-06a DIST-S `priority 4096` 뒤 DIST-N `root primary` | 24576으로 루트가 되면 24576, 현재 루트가 그보다 낮으면 가장 낮은 값보다 4096 작게. 같은 문서(swstp) | 고침. `root secondary`(28672)는 그대로 | D-06 |
| D-07 | 4 (결함 1) | `vtp domain` 메시지의 이전 이름이 늘 `NULL` | na-04c SW-NEW `vtp domain OTHER` | `Changing VTP domain name from aaaa to migration`처럼 이전 이름을 보인다. https://www.cisco.com/c/en/us/support/docs/lan-switching/vtp/81682-vtp-migration.html | 고침 | D-07 |
| D-08 | 4 (결함 2) | 액세스 포트의 `Negotiation of Trunking`이 `On`, `Operational Trunking Encapsulation` 줄 없음 | na-04a AS1 Fa0/5 `switchport mode access` → `show interfaces fa0/5 switchport` | static access 포트는 `Operational Trunking Encapsulation: native`, `Negotiation of Trunking: Off`. 위 2960-X 명령 참조(chapter_0101, show interfaces switchport 예) | 고침 | D-08 |
| D-10 | 8 (결함 2) | `show ip dhcp pool`의 `Excluded addresses`가 제외 문장 수 | na-08b C8-17 뒤 R1 `show ip dhcp pool` | 「The number of excluded addresses」. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-r1.html | 고침. 풀 범위 안의 제외 주소 수를 센다(Leased/Excluded/Total 줄도) | D-10 |
| D-11 | 3 (결함 1) | IOS 라우터의 proxy ARP가 동작하지 않는다(`Proxy ARP is enabled`로 표시만 됨) | na-03a 정답 뒤 PC-IN2를 /24로 두고 `ping 10.20.200.74` | IOS는 ARP 가능한 인터페이스에서 proxy ARP가 기본으로 켜져 있고, 다른 인터페이스로 가는 경로가 있으면 자기 MAC으로 응답한다. https://www.cisco.com/c/en/us/support/docs/ip/dynamic-address-allocation-resolution/13718-5.html , https://www.rfc-editor.org/rfc/rfc1027 | 고침. 받은 인터페이스의 서브넷 밖이고, 기본 경로가 아닌 경로가 다른 인터페이스(Null0 제외)로 나갈 때만 응답. `no ip proxy-arp`로 끈다 | D-11 |
| D-12 | 2 (결함 1·3) | 모르는 유니캐스트를 플러딩한 스위치 이벤트의 종류가 `전달`이고 포트 하나만 적힌다. docs/sim-mode.md의 「첫 복사본만 보인다」도 실측과 다름 | na-02a `clear mac address-table dynamic` 뒤 시뮬레이션 `ping -n 1 10.20.10.10` → 이벤트 2 | 스위치는 모르는 목적지 프레임을 그 VLAN의 다른 모든 포트로 내보낸다(IEEE 802.1D 7.7). https://standards.ieee.org/ieee/802.1D/3387/ | 고침. 종류 `플러딩`, 결정에 나가는 포트 전부(이름 순). docs/sim-mode.md도 고침 | D-12 |
| D-13 | 4 (결함 4), 5 (결함 1), 6 (결함 2) | 브로드캐스트 플러딩 결정이 끝단 장치 쪽 포트만 적고, 내보낼 포트가 없는 스위치에 닿는 이벤트가 남지 않는다 | na-04a 트렁크 없이 PC-W1 `ping -n 1 10.20.20.31` / na-06a LINE-1 플러딩 결정 | 같은 근거(802.1D). 프레임은 스위치까지 가서 그 VLAN에 다른 포트가 없으면 버려진다 | 고침. 끝단 없는 스위치 쪽 포트도 적고, 막다른 스위치에 「버림」 이벤트(차단 포트·VLAN 불허·L3 없음 구분) | D-13 |
| D-14 | 2 (결함 2), 5 (결함 2), 9 (결함 7) | 라우터가 다음 홉 ARP를 시작하는 이벤트의 종류가 비어 있다(`ICMP`만) | na-05a 정답 뒤 PC-STAFF1 `ping -n 1 10.20.40.31` → 9번 이벤트 | IOS가 ARP 해석 전 첫 패킷을 버리는 동작 자체는 실제와 같다(2장 노트). 표시만 결함 | 고침. 그 이벤트의 종류가 「버림」, 결정에 「ARP 해석 전이라 이 패킷은 버림」. 따로 있던 버림 이벤트는 없앰 | D-14 |
| D-15 | 7 (결함 3) | 설정이 다른 멤버도 묶이고, `speed`·`duplex`를 넣어도 `show interfaces status`가 `auto a-100` | na-07a에서 Fa0/22 `speed 10`·`duplex half`, Fa0/21 액세스 VLAN 10 등으로 묶기 | 맞지 않는 포트는 묶이지 않고(on 모드에서도 suspended), native VLAN·VLAN이 다르면 EtherChannel이 생기지 않는다. 속도·이중은 같아야 한다. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/layer2/configuration_guide/b_layer2_1522e_2960x_cg/b_layer2_1522e_2960x_cg_chapter_0100.html | 고침. switchport 여부·모드·액세스 VLAN·native VLAN·허용 VLAN을 Port-channel과, 속도·이중을 다른 멤버와 비교해 다르면 `s`(suspended). LACP/PAgP 상대 포트는 `I`. 스위치포트 설정을 하나도 바꾸지 않은 멤버는 switchport 항목을 비교하지 않는다(아래 B-01 때문) | D-15 |
| D-16 | 9 (결함 2·10) | NS 출발 주소가 늘 링크 로컬. 라우터가 ND 캐시에 없는 상대로 가는 첫 IPv6 패킷을 버린다 | verify-na-09a C9-12 `@sim show 2` / verify-na-09b C9-41 | NS 출발 주소는 NS를 일으킨 패킷의 출발 주소가 나가는 인터페이스의 주소이면 그 주소(SHOULD). 주소 해석을 기다리는 동안 이웃마다 작은 패킷 대기열을 둔다(MUST). RFC 4861 7.2.2 https://www.rfc-editor.org/rfc/rfc4861#section-7.2.2 | 고침. 라우터는 IPv6 첫 패킷을 버리지 않는다. IPv4의 첫 패킷 버림은 그대로(IOS 동작) | D-16 |

고친 결함 때문에 바뀐 기존 테스트(실제 장비 동작으로 확인):

- test/sim.test.js: 모르는 유니캐스트 이벤트가 `flood`이고 포트 목록(Fa0/2, Gi0/1)을 적는다(D-12).
- test/ipv6.test.js: 라우터를 지나는 첫 `ping6`이 `!!!!`이다(D-16, RFC 4861 7.2.2).
- proxy ARP(D-11) 때문에 오답 시나리오에서 ping이 성공해 실패 항목 목록이 줄어든 랩 테스트 6곳. 오답은 여전히 해당 설정 검사에서 실패한다. 실제 IOS도 proxy ARP로 같은 ping이 성공한다.
  - labs-a.test.js na-03b 틀린 마스크 → `['pc-b']`
  - labs-b.test.js na-10a PC-B 틀린 마스크 → `['pcb-v4']`
  - labs-na.test.js na-03a PC-OUT2 틀린 게이트웨이 → `['ip-pc-out2']`
  - labs-ndnf.test.js nd-01a ADMIN 게이트웨이 → `['h-admin']`
  - labs-ng.test.js ng-d03 native 30 → `['p-mgmt','native-b']`, ng-d06 다른 VLAN 게이트웨이 → `['gw-sales']`

## 2. 보류한 결함

| 번호 | 장 | 증상 | 재현 | 실제 동작과 근거 | 판정 | 이유 |
|---|---|---|---|---|---|---|
| D-09 | 4 (결함 3) | 음성 VLAN 포트가 `show vlan brief`의 음성 VLAN 줄에 나오지 않는다 | C4-05 뒤 `show vlan brief` | 공식 문서는 음성 VLAN 설정을 `show interfaces switchport`로 확인하라고만 한다(예: https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst1000/software/releases/15_2_7_e/configuration_guides/vlan/b_1527e_vlan_c1000_cg/configuring_voice_vlan.html ). Cisco 커뮤니티 글은 「나온다」와 「나오지 않는다」가 섞여 있다 | 보류 | 공식 문서로 확인하지 못함. 한 번 고쳤다가 되돌렸다. 원고 4.7의 차이 문장은 「확인 필요」로 남긴다 |
| B-01 | 7 (결함 4) | Port-channel 설정이 멤버에 전파되지 않는다 | C7-11 | Port-channel에 한 설정은 멤버 모두에 적용된다(위 2960-X EtherChannel 안내서) | 보류 | 전파를 넣으면 ng-d04 진단 랩의 전제가 깨진다(LACP passive–passive의 I 포트가 트렁크가 되어 ping 성공). 저장 랩 JSON은 running-config에서 Port-channel을 먼저 읽으므로 불러올 때도 같은 일이 생긴다. NG 랩 담당과 함께 다시 설계해야 한다 |
| B-02 | 7 (결함 5) | on–협상 모드 불일치에서 협상 쪽 포트만 up | na-07b C7-19 | 실제 플래그·EtherChannel guard 동작을 문서로 확인하지 못함(7장 노트) | 보류 | 근거 없음 |
| B-03 | 7 (결함 6) | 부하 분산 없음(첫 멤버만 사용), `port-channel load-balance` 없음 | src/engine/l2.js `wireOut` | 2960-X 안내서·Cisco 12023-4 | 보류 | 큰 기능. 해시·명령·표시를 함께 만들어야 한다 |
| B-04 | 7 (확인 사항) | LACP 상대가 없을 때 늘 `I` | - | 버전·설정에 따라 I 또는 s | 보류 | 버전 의존 |
| B-05 | 6 (결함 1) | STP를 끈 루프에서 폭주가 없다. BPDU 이벤트, 듣기·학습 상태, 타이머 없음 | na-06a `no spanning-tree vlan 200` 뒤 ping | IEEE 802.1D, Cisco 24062-146 | 보류 | 큰 항목(STP 타이머·폭주 모델) |
| B-06 | 6 (결함 6) | err-disabled 첫 줄, `Port 25(…)` 빈칸, `Type P2p` 고정, Aging 단위, PortFast 경고 횟수, `show spanning-tree summary`·`root`·`interface` 없음 | 실습 6-5 | 항목마다 실장비 형식 확인 필요 | 보류 | 형식 근거를 항목별로 확인하지 못함. 원고 6.7에 적혀 있음. `show spanning-tree summary`는 2026-12-07 NB 작업에서 고쳤다(nb-routing/editorial/engine-defects.md D-45). 원고 6.7 문장에서 summary를 뺐다 |
| B-07 | 6 (결함 7) | 액세스 포트로 이어진 VLAN이 다른 스위치가 STP 인스턴스를 섞지 않는다 | na-06b MEET-SW | PVST+는 액세스 포트에서 IEEE BPDU를 주고받는다 | 보류 | STP 모델 개편 |
| B-08 | 4 (결함 5) | native VLAN 불일치에서 PVID inconsistent 차단이 없다 | 4장 실측 VLAN 1 ↔ 999 ping | https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24063-pvid-inconsistency-24063.html | 보류 | STP 모델 개편과 함께. 기존 랩의 native 불일치 진단 결과가 바뀐다 |
| B-09 | 9 (결함 1) | 받는 쪽 ND 캐시가 NS·NA 없이 채워진다 | verify-na-09a C9-14~16 | RFC 4861 7.2.3·7.2.5 | 보류 | ND 캐시 모델 개편(큰 항목) |
| B-10 | 9 (결함 3) | RS·RA가 이벤트로 남지 않는다 | na-09a `@host6 PC10-1 auto` | RFC 4861 6.3 | 보류 | 큰 항목 |
| B-11 | 9 (결함 4) | PC의 ND 캐시를 보거나 지우는 명령이 없다 | - | `netsh interface ipv6 show neighbors` | 보류 | 새 명령(우선순위 밖) |
| B-12 | 9 (결함 5) | NA 출발 주소가 대상 전역 주소 | C9-12 `@sim show 4` | RFC 4861 7.2.4: 보내는 인터페이스에 할당된 주소. 대상 전역 주소도 그 인터페이스 주소다 | 보류 | RFC에 맞는 동작. 결함 아님 |
| B-13 | 9 (결함 6) | `ipv6 unicast-routing` 전에도 `show ipv6 route`가 C·L 경로를 보인다 | verify-na-09a C9-05 뒤 | 공식 문서에서 출력 형식을 찾지 못함 | 보류 | 근거 없음 |
| B-14 | 9 (결함 8), 9 확인 사항 | Loopback 링크 로컬이 루프백 자신의 MAC에서 나온다 | na-09b C9-34 | 문서 미확인 | 보류 | 근거 없음 |
| B-15 | 9 (결함 9) | RA가 /64만 알린다 | - | RFC 4862(이더넷 SLAAC는 /64) | 보류 | 원고 영향 없음 |
| B-16 | 9 (결함 11) | DAD·DHCPv6 없음, Age 0, State REACH 고정 | - | RFC 4862 5.4 | 보류 | 큰 항목 |
| B-17 | 3 (결함 2) | `/32` 연결 경로에 C와 L이 함께 | na-03b Loopback0 /32 | 문서 미확인 | 보류 | 근거 없음 |
| B-18 | 3 (결함 3) | 루프백 `show interfaces`가 `Encapsulation ARPA`, MTU 1500 | 같은 랩 | 문서 미확인 | 보류 | 근거 없음 |
| B-19 | 1 (확인 사항) | running-config `version 15.4` 고정, startup-config 없을 때 `reload`가 저장을 묻지 않음 | C1-16 | 문서 미확인 | 보류 | 근거 없음. version 줄은 저장 랩 비교에 영향 |
| B-20 | 2 (확인 사항) | MAC 표 노화 없음, `show mac address-table`의 STATIC·CPU 항목과 합계 줄 없음, Windows `arp -a` 형식 | 2장 C2-08 등 | 2960 swadmin(기본 노화 300초), Microsoft arp 문서 | 보류 | 노화는 시간 모델이 필요(큰 항목). 출력 형식은 우선순위 밖 |
| B-21 | 5 (확인 사항) | `show ip default-gateway`가 `% Invalid input` | L2 스위치 | 실제 IOS 명령 | 보류 | 우선순위 목록 밖. 원고는 다른 명령을 쓴다 |
| B-22 | 4 (확인 사항) | VTP 리비전이 `vlan`·`name`마다 오른다 | na-04 | 문서 미확인 | 보류 | 근거 없음. 랩 값(리비전 22)이 이 방식에 기대고 있다 |
| B-23 | 8 (결함 3·4·5·6·7·8), 10 (랩 결함 3) | WR1 WAN 칸 자리 표시 값, LAP 클라이언트 BSSID, `ipconfig /all` DNS `::`, `netsh wlan` 고정 값, 내보내기·불러오기 뒤 DHCP 순서, 채점 대화 상자에 상세 없음 | 8장 노트 | 항목별 | 보류 | UI·무선 항목(우선순위 밖). 802.11 간섭 모델도 보류 |
| B-24 | 6 (결함 8) | run_lab이 장비 로그를 출력에 섞지 않는다 | - | - | 보류 | 저자용 도구. 엔진 결함 아님 |

## 3. 랩 수정

- na-10b 지문 5번 「각 서브넷의 .1 ~ .99은 임대하지 않는다」를 「.1 ~ .50」으로 고쳤다(labs/src/na-10b-switching-assessment.mjs, labs/na-10b-switching-assessment.json). 「확인」 줄(.51부터)과 검사 `dhcp-excl`(첫 임대 .51)에 맞춘 것이다. 10장 노트 랩 결함 1. JSON은 빌드 결과와 같은지 확인했다.

## 4. 결함이 아닌 것으로 정리한 항목

- 10장 랩 결함 2(풀에 `network`를 먼저 넣으면 뒤에 넣은 옵션을 PC가 다시 받지 않음): 실제 PC도 임대 갱신 전까지 옵션을 다시 받지 않는다.
- 라우터가 IPv4 ARP 해석 전 첫 패킷을 버리는 동작(9장 결함 10의 IPv4 부분): IOS 동작과 같다. 표시만 D-14로 고쳤다.

# NB 2권 엔진 결함 정리(2026-12-07)

ch01~ch10-notes.md의 「엔진 결함」과 「실제 장비와 다른 점」「확인이 필요한 사실」 중 엔진 동작에 관한 항목을 모았다. 번호는 NA 1권(content-pack/na-switching/editorial/engine-defects.md)의 D-01~D-16, B-01~B-24에 이어 붙였다. 공식 문서(Cisco 문서, RFC, Microsoft 문서)로 실제 동작을 확인한 것만 고쳤고, 확인하지 못한 것과 규모가 큰 것은 보류했다. 고친 항목은 모두 `test/engine-defects-nb.test.js`에 같은 번호의 회귀 테스트가 있다.

재현의 랩 이름과 명령은 각 장 노트의 원문을 줄였다. 원문은 장 노트에 그대로 남겼다. 장 칸의 「결함 n」「Dn」은 그 장 노트의 번호이다.

## 1. 고친 결함

| 번호 | 장 | 증상 | 재현 | 실제 Cisco/Windows 동작과 근거 | 판정 | 테스트 |
|---|---|---|---|---|---|---|
| D-17 | 1 (결함 1) | 다음 홉만 적은 정적 경로가 같은 접두사의 다른 경로로 다음 홉을 재귀 조회해 표에 남는다. 표는 Gi0/1 쪽, 패킷은 직렬 회선으로 어긋난다 | nb-01b 정답 뒤 HQ `interface g0/1` `shutdown` → DC `show ip route static` | 정적 경로의 다음 홉은 라우팅 표에서 재귀 조회하되 그 경로 자신(같은 접두사)으로는 풀지 않는다. https://www.cisco.com/c/en/us/td/docs/ios/iproute_pi/command/reference/iri_book/iri_pi1.html (`ip route`) | 고침. 재귀 조회에서 같은 접두사의 경로를 뺀다. 다음 홉이 기본 경로로 풀리는 경우는 실제와 같이 남는다(아래 3절 nb-01b) | D-17 |
| D-18 | 1 (결함 4) | 라우터 `traceroute`에서 ARP를 기다리는 홉이 `* * *` 한 줄로 찍히고 목적지가 한 홉 뒤로 밀린다 | nb-01a 정답 뒤 R1 `traceroute 10.30.100.10` | 홉마다 탐침 세 개를 보내고, ARP 해석 중 버려진 탐침은 그 칸만 `*`이다(예: `16 msec *  16 msec`). https://www.cisco.com/c/en/us/support/docs/ios-nx-os-software/ios-software-releases-121-mainline/12778-ping-traceroute.html | 고침. 탐침 세 개를 따로 보내 칸마다 결과를 적는다. 첫 칸이 `*`일 때 IOS가 주소를 별표 뒤에 찍는지는 문서로 확인하지 못해 NetSim은 주소를 먼저 찍는다 | D-18 |
| D-19 | 6 (D9), 2·3·7·8 원고 | Windows `tracert`가 홉마다 요청을 하나만 보내고 세 칸을 같은 값으로 채운다 | nb-06c PC-40 `tracert 203.0.113.200` 뒤 GUEST-IN 적중 수 | 홉마다 에코 요청 세 개(기본). https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert | 고침. 홉마다 세 개를 보내고, ARP로 버려진 요청은 그 칸만 `*` | D-19 |
| D-20 | 1 (결함 5) | `ip route … permanent`가 저장만 되고 인터페이스가 내려가면 경로가 빠진다 | nb-01a R1 `ip route 10.30.20.0 255.255.255.0 Serial0/1/0 permanent` 뒤 Se0/1/0 `shutdown` | permanent 경로는 인터페이스가 down이어도 표에서 빠지지 않는다. 같은 문서(iri_pi1, `ip route`의 `permanent`) | 고침 | D-20 |
| D-21 | 2 (결함 1) | `version`을 넣지 않은 RIP(보내기 v1, 받기 v1·v2)이 v2 갱신을 받아도 마스크를 v1식으로 짐작한다 | nb-02a R-B만 `router rip` + `network` 두 줄 → `show ip route rip` | 기본은 v1을 보내고 v1·v2를 받는다. v2 갱신에는 서브넷 마스크 칸이 있다. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_rip/configuration/xe-16-12/irr-xe-16-12-book/irr-cfg-info-prot.html , https://www.rfc-editor.org/rfc/rfc2453.txt (4.3) | 고침. 받은 갱신이 v2이면 실린 마스크를 쓴다 | D-21 |
| D-22 | 2 (결함 2) | passive 인터페이스로 갱신을 받아 경로를 배우는데 `Routing Information Sources`에 그 이웃이 없다 | nb-02a 정답 뒤 R-B `passive-interface default` → `show ip protocols` | passive 인터페이스는 갱신을 보내지 않을 뿐 받기는 계속한다. https://www.cisco.com/c/en/us/td/docs/ios/iproute_pi/command/reference/iri_book/iri_pi2.html (`passive-interface`) | 고침. 갱신을 받은 이웃을 인터페이스와 관계없이 적는다 | D-22 |
| D-23 | 2 (결함 3) | `no shutdown`·`shutdown` 때 `%LINK` 메시지가 없다 | nb-02b R1 `interface serial 0/1/0` `shutdown`·`no shutdown` → `show logging` | `no shutdown`은 `%LINK-3-UPDOWN: Interface …, changed state to up`, `shutdown`은 `%LINK-5-CHANGED: … changed state to administratively down`. https://www.cisco.com/en/US/docs/ios-xml/ios/interface/command/ir-s3.pdf (`shutdown`) | 고침. 로그에 남긴다. run_lab 출력에 콘솔 로그가 섞이지 않는 것은 도구 항목(NA B-24) | D-23 |
| D-24 | 3 (D2) | hello 간격 불일치로 이웃이 끊길 때 ADJCHG 이유가 `Interface down or detached` | verify-nb-03a C3-19~C3-23 | dead 간격이 지나 `Neighbor Down: Dead timer expired`. https://www.cisco.com/c/en/us/support/docs/software/secure-choice-enterprise-agreement/222679-troubleshoot-intermittent-routing-protoc.html | 고침. 인터페이스가 살아 있는데 이웃이 사라지면 `Dead timer expired` | D-24 |
| D-25 | 3 (D3) | 라우터 LSA의 `Link count`가 OSPF 인터페이스 수 | verify-nb-02b-ospf C3-06 R1 `show ip ospf database` | 링크 항목 수. 점대점 링크는 point-to-point 항목과 stub 항목 두 개. RFC 2328 12.4.1.1 https://www.rfc-editor.org/rfc/rfc2328.txt , https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/47865-ospfdb6.html | 고침(R1 4 → 5) | D-25 |
| D-26 | 3 (D4) | 링크 양 끝의 네트워크 유형(점대점·broadcast)이 달라도 인접과 경로가 정상 | nb-03b R1 Gi0/1만 `ip ospf network point-to-point` | hello가 맞아 FULL이 되어도 LSA의 링크 표현이 맞지 않아 SPF에서 경로가 빠진다. https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/7112-26.html | 고침. 인접은 맺되 유형이 다른 링크는 SPF에 쓰지 않는다 | D-26 |
| D-27 | 4 (D1) | 플러딩 안의 L3 스위치가 DISCOVER를 중계하지 않고 버리는 이벤트의 종류가 빈칸 | nb-04b 정답 뒤 `@sim on`, PC-30 `ipconfig /renew` → 4번 | 표시 결함. 버림 판정은 NA D-13과 같은 근거 | 고침. 결과가 없는 플러딩 끝점 이벤트는 「버림」 | D-27 |
| D-28 | 4 (D3) | 서버에 giaddr에 맞는 풀이 없어도 서버 → 릴레이 응답 중계(7·8번)가 기록되고, 중계한 장비의 DISCOVER 이벤트가 「버림」 | nb-04a 정답에 SRV 풀을 다른 대역으로 바꾸고 PC-B1 `/release`·`/renew` | 서버는 giaddr 대역에서 줄 주소가 없으면 OFFER를 보내지 않는다. RFC 2131 4.3.1 https://www.rfc-editor.org/rfc/rfc2131#section-4.3.1 | 고침. 풀이 맞지 않으면 응답 없음. 중계한 장비는 「전달」, 결정은 `ip helper-address … → 서버로 유니캐스트 중계 (giaddr …)` | D-28 |
| D-29 | 4 (D5) | `show ip dhcp pool <이름>`이 이름을 무시하고 모든 풀을 보인다 | nb-04b 정답 HQ-R1 `show ip dhcp pool VLAN30` | 이름을 주면 그 풀만. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-r1.html | 고침 | D-29 |
| D-30 | 4 (D6) | `show ip dhcp binding <주소>`, `show ip dhcp conflict`, `show ip dhcp server statistics`가 `% Invalid input`. `show ip dhcp ?`의 `pool` 설명이 빈칸. 바인딩 표가 임대 순서 | nb-04b 정답 HQ-R1에서 위 명령 | 세 명령과 출력 형식은 같은 문서(ipaddr-r1). 바인딩 표는 주소 순 | 고침. conflict는 충돌 검사가 없어 늘 빈 표(4.7에 적음). statistics는 메시지 종류별 수를 센다 | D-29 D-30 |
| D-31 | 4 (D7) | `ipconfig /release`가 서버의 바인딩을 지우지 않는다 | nb-04b 정답 PC-30 `/release` → HQ-R1 `show ip dhcp binding` | `/release`는 DHCP 서버에 DHCPRELEASE를 보낸다. https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig | 고침. 바인딩을 지우고 서버 통계의 DHCPRELEASE를 센다 | D-31 |
| D-32 | 5 (D1) | 라우팅 루프의 패킷이 TTL이 아니라 전달 횟수 64로 끝나고 ICMP 시간 초과가 없다. ping은 `Request timed out.` | nb-05b 정답 INET `ping 192.0.2.10` | TTL을 1씩 줄여 0이 된 라우터가 버리고 ICMP 시간 초과(type 11)를 보낸다. RFC 1812 5.3.1 https://www.rfc-editor.org/rfc/rfc1812 , RFC 792 https://www.rfc-editor.org/rfc/rfc792.txt | 고침. 호스트·라우터의 TTL로 끝나고 `TTL expired in transit.`. 안전 한도는 300 | D-32 |
| D-33 | 5 (D2) | PC `ping`이 에코 요청마다 새 ICMP 식별자를 써 PAT 항목이 ping 한 번에 네 줄 | verify-nb-05a C5-18~C5-20 | 식별자는 세션(ping 한 번)을 가리고, 순서 번호가 요청마다 는다. RFC 792(Echo의 Identifier·Sequence Number) | 고침. ping 한 번은 식별자 하나. 원고의 NAT 항목·이벤트 상세 식별자를 실측으로 바꿨다 | D-33 D-34 |
| D-34 | 5 (D4) | `show ip nat statistics`가 네 줄만, `Hits`가 한 방향만 센다 | verify-nb-05a C5-20 | `Total active translations: n (a static, b dynamic; c extended)`, `Peak translations`, 인터페이스, `Hits`/`Misses`, `Dynamic mappings`와 풀 줄. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_nat/configuration/15-mt/nat-15-mt-book/iadnat-monmain.html | 고침. 문서 예의 줄 구성으로 바꾸고 양방향 변환을 센다 | D-33 D-34 |
| D-35 | 5 (D5), 8 (D6), 1 원고 C1-20 | 경로 없음으로 버리며 보낸 ICMP 목적지 도달 불가가 시뮬레이션 이벤트로 남지 않는다. PAT로 나간 패킷의 도달 불가가 역변환되어 안쪽 PC로 가는 이벤트가 없다 | verify-nb-05b-private C5-02, nb-08b HQ-R1 공용 링크 OSPF 뒤 PC-BS1 `ping -n 1 10.20.10.11` | 라우터는 도달 불가를 출발지로 보낸다(RFC 792). NAT는 ICMP 오류 안의 원래 헤더까지 바꿔 안쪽 호스트로 보낸다. RFC 3022 4.3 https://www.rfc-editor.org/rfc/rfc3022 | 고침. 오류 패킷을 실제로 보내 이벤트로 남기고, PAT 장비에서 안쪽 주소로 역변환 | D-35 |
| D-36 | 6 (D1·D2) | `0.0.0.0 255.255.255.255`로 넣은 항목이 `any`로 보이지 않는다(표준 `0.0.0.0, wildcard bits 255.255.255.255`, 확장 `0.0.0.0 255.255.255.255`) | nb-06a R1 표준 T1·확장 T2 → `show access-lists` | `0.0.0.0 255.255.255.255`는 `any`, `<주소> 0.0.0.0`은 `host <주소>`. https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/23602-confaccesslists.html | 고침 | D-36 |
| D-37 | 6 (D3) | 이름 ACL에 이미 있는 순서 번호로 넣으면 그 줄을 덮어쓴다 | nb-06a SRV-IN `10 deny ip any any` | `% Duplicate sequence number`로 거절. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/xe-3e/sec-data-acl-xe-3e-book/sec-acl-seq-num.html | 고침 | D-37 D-38 |
| D-38 | 6 (D4) | `ip access-list resequence`가 `% Invalid input` | nb-06a `ip access-list resequence SRV-IN 10 10` | 시작 번호와 간격으로 다시 매긴다. 같은 문서(sec-acl-seq-num) | 고침. 원고 6장의 「실제 장비에서는」 상자를 본문으로 옮겼다 | D-37 D-38 |
| D-39 | 6 (D6) | SVI에 건 in ACL로 버린 패킷의 시뮬레이션 상세가 목록 이름·줄 없이 `ACL에 걸려 버림` | verify-nb-06c C6-57 `@sim show 3` | 표시 결함. ACL은 SVI(Vlan40)에 걸려 있다 | 고침. `입력 ACL GUEST-IN n번 줄 "…"에 걸려 버림 (Vl40)` | D-39 |
| D-40 | 7 (D2) | HSRP 상태 변화 로그가 없다 | nb-07a 넘김 뒤 `show logging` | `%HSRP-5-STATECHANGE: GigabitEthernet0/0 Grp 10 state Active -> Speak` 형식. https://www.cisco.com/en/US/docs/ios-xml/ios/ipapp_fhrp/configuration/15-0s/fhp-hsrp.html | 고침. `debug standby`가 한 줄뿐인 것은 보류(B-28) | D-40 |
| D-41 | 7 (D3) | `standby version`이 다른 두 장비가 한 그룹이 된다 | nb-07a GW-B만 `standby version 2` | 버전 1과 2는 패킷 형식과 멀티캐스트 주소(224.0.0.2·224.0.0.102)가 달라 함께 동작하지 않는다. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipapp_fhrp/configuration/xe-16/fhp-xe-16-book/fhp-hsrp-v2.html , https://www.rfc-editor.org/rfc/rfc2281.txt | 고침. 버전별로 그룹을 나눈다(서로 상대를 보지 못해 둘 다 Active) | D-41 |
| D-42 | 7 (D4), 7 차이 목록 | `standby timers`·`name`이 출력에 반영되지 않고, `Local virtual MAC`·`Group name` 줄이 없다 | nb-07a `standby 10 timers 1 3`, `standby 10 name …` → `show standby` | `Hello time 1 sec, hold time 3 sec`, `Local virtual MAC address is …`, `Group name is …`. https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipapp_fhrp/command/fhp-cr-book/fhp-s1.html , https://www.cisco.com/c/en/us/support/docs/ip/hot-standby-router-protocol-hsrp/10583-62.html | 고침. 타이머는 표시만(넘김은 여전히 즉시) | D-42 |
| D-43 | 8 (D2·D3) | 터널이 설정만으로 up/up. 재귀 경로에서 `%TUN-5-RECURDOWN`이 없다 | nb-08a 정답 HQ `no ip route 0.0.0.0 0.0.0.0 203.0.113.1` → `show ip interface brief`, verify-nb-08b C8-52~C8-53 | 목적지로 가는 경로가 없거나 출발지 인터페이스가 down이면 line protocol down. https://www.cisco.com/c/en/us/support/docs/ip/generic-routing-encapsulation-gre/118361-technote-gre-00.html . 재귀 경로는 `%TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing`. https://www.cisco.com/c/en/us/support/docs/ip/enhanced-interior-gateway-routing-protocol-eigrp/22327-gre-flap.html | 고침. 재귀가 생기면 메시지를 남기고 터널을 내린다. 내려갔다 올라오기를 되풀이하는 것은 시간 모델이 필요해 보류(B-38) | D-43 |
| D-44 | 9 (D1) | `show mac address-table interface <포트>`·`vlan <번호>`가 필터를 무시 | nb-09a 정답 SW1 `show mac address-table interface Fa0/2` | 지정한 포트·VLAN의 항목만. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/command/reference/cr2960/cli2.html | 고침. NA 9장(na-09a)도 같은 명령이 고쳐진다 | D-44 |
| D-45 | 7 (D10 일부), NA B-06 일부 | `show spanning-tree summary`를 받지 않는다 | 아무 스위치 `show spanning-tree summary` | `Switch is in pvst mode`, `Root bridge for:`, VLAN별 상태 수 표. https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15_2_6_e/command_reference/b_1526_2960x_cr/layer_2_commands.html | 고침(요약 명령만). `root`·`interface`는 보류(NA B-06) | D-45 |

고친 결함 때문에 바뀐 기존 테스트(실제 장비 동작으로 확인):

- test/engine-convergence.test.js: 두 곳의 `traceroute` 기대식이 ARP로 버려진 탐침의 `*`를 허용한다(D-18).
- test/labs-a.test.js nb-08a: 「username with secret」 오답에 `hq-tunnel`, 「BR without a default route」 오답에 `br-tunnel`이 실패 목록에 더해졌다. 터널 목적지로 가는 경로가 없으면 Tunnel0이 up/down이다(D-43, Cisco 118361).
- test/labs-nb.test.js nb-08b: 「BS-R1 without the CHAP user」에 `tun-bs`, 「public link put into OSPF on HQ-R1」에 `tun-bs`·`tun-ping`이 더해졌다. 직렬 회선이 내려가거나 재귀 경로가 생기면 BS-R1의 Tunnel0이 내려간다(D-43).
- test/labs-b.test.js nb-10b: 「R1 default reference bandwidth」 오답을 새로 넣었다(3절의 채점 항목 수정. `refbw-r1`만 실패).

## 2. 보류한 결함

| 번호 | 장 | 증상 | 재현 | 실제 동작과 근거 | 판정 | 이유 |
|---|---|---|---|---|---|---|
| B-25 | 1 (결함 2) | `show controllers serial`이 회선이 내려가 있으면 `No serial cable attached`, `clock rate`가 없는 DCE에 `clock rate 2000000` | nb-01b HQ·DC Serial0/1/0 | `no clock` 등 실제 표시는 문서 예에서 확인하지 못함 | 보류 | 근거 없음. 원고 1.9에 적혀 있음 |
| B-26 | 1 차이 목록 | 출구·다음 홉을 함께 적은 정적 경로가 `[1/0] via 10.255.0.2`로만 보이고, `show ip route <주소>`에 `Route metric is` 줄이 없다 | nb-01b 정답 HQ `show ip route static` | 공식 문서 예를 찾지 못함 | 보류 | 근거 없음 |
| B-27 | 2 (결함 4), 2 차이 목록 | `show ip rip database` 없음, `debug ip rip` 문구만, `timers basic` 없음, `maximum-paths` 저장만, 갱신 시간이 흐르지 않음 | - | IOS RIP 명령 참조 | 보류 | 시간 모델과 새 명령이 필요한 큰 항목 |
| B-28 | 3 (D5), 4 (D8), 7 (D2 일부), 8 (D4 일부) | `debug ip ospf hello`·`debug ip dhcp server events`·`debug standby`·`debug ppp` 가 켜는 문구만 내거나 한 번만 찍는다 | 각 장 노트 | 이벤트마다 찍힌다 | 보류 | 디버그 출력 모델이 없다(큰 항목). 원고는 디버그 출력을 싣지 않는다 |
| B-29 | 3 (D1) | DR·BDR 선출이 선점식 | verify-nb-03a C3-28, C3-24 | 이미 있는 DR·BDR을 유지한다. RFC 2328 9.4 | 보류 | 근거는 있으나 선출을 시간 순서로 기억해야 하는 큰 항목이고, 3장 실습·채점이 지금 결과에 기대고 있다. 원고 3.8에 적혀 있음 |
| B-30 | 4 (D2) | helper가 있는 두 번째 릴레이(HQ-D2)를 「DHCP 서버가 아님 → 버림」으로 기록하고 첫 릴레이만 중계 | nb-04b PC-30 `/renew` | 두 릴레이가 모두 중계해 서버가 DISCOVER를 두 번 받는다 | 보류 | DHCP 교환을 응답 여럿으로 바꾸는 큰 항목. 원고 실습 4-2 끝 상자로 설명 |
| B-31 | 4 (D4) | REQUEST·ACK의 릴레이 ↔ 서버 구간이 이벤트로 남지 않고, 중계 메시지 L7에 메시지 종류·giaddr이 없다 | verify-nb-04a C4-21 `@sim show 14` | 네 메시지 모두 중계된다(RFC 2131) | 보류 | 시뮬레이션 기록 구조 변경(큰 항목). 원고 4.7에 적힘 |
| B-32 | 5 (D3) | 사용 중인 동적 NAT 규칙을 지울 때 확인 없음, 항목이 남는다 | nb-05b HQ-R1 풀 NAT 뒤 `no ip nat inside source list 1 pool HQ-POOL` | 확인 문구(`%Dynamic mapping in use…`)는 공식 문서로 확인하지 못함 | 보류 | 근거 없음 |
| B-33 | 5 차이 목록, 10 (결함 3) | NAT 변환 항목이 만료되지 않는다 | nb-10b 정답 채점 뒤 `no default-information originate` 다시 채점(83/100) | 동적 항목마다 제한 시간이 있다(`ip nat translation timeout`) | 보류 | 시간 모델이 필요. 원고 5.8·10.7에 적힘 |
| B-34 | 6 (D5) | ACL `log`가 Syslog 메시지를 만들지 않는다 | nb-06a SRV-IN 20번 `log` | `%SEC-6-IPACCESSLOGP` 등. 첫 패킷 뒤 주기적으로 요약 | 보류 | 주기 기록이 시간 모델에 기댄다. 원고 6.8에 적힘 |
| B-35 | 6 (D7·D8) | 적중 수를 TCP 연결·DHCP 교환 하나에 1로 세고, 같은 VLAN의 두 SVI 중 하나만 센다 | nb-06a 텔넷, nb-06c PC-40 `/renew` | 패킷마다 센다 | 보류 | 패킷 단위 계수는 6장 원고의 적중 수 수십 곳을 바꾼다. 원고 6.8에 적힘 |
| B-36 | 7 (D1) | HSRP 넘김 때 gratuitous ARP 이벤트가 없고 스위치 MAC 표의 가상 MAC이 옛 포트에 남는다 | nb-07a 넘김 뒤 SW `show mac address-table` | 새 Active가 가상 MAC으로 gratuitous ARP를 보낸다(RFC 2281) | 보류 | hello·gratuitous ARP 이벤트 모델이 필요(큰 항목) |
| B-37 | 7 (D5·D6) | 실주소와 같은 가상 IP, 다른 장비 SVI와 겹치는 가상 IP에 경고가 없다 | nb-07b `HQ-D2` `standby 10 ip 10.20.10.1` | 메시지 형식을 문서로 확인하지 못함 | 보류 | 근거 없음 |
| B-38 | 8 (D3 일부) | 재귀 경로 뒤 터널이 내려간 채 머문다(내려갔다 올라오기 되풀이 없음) | verify-nb-08b C8-53 | 같은 문서(22327)의 플랩 | 보류 | 시간 모델이 필요. 원고 8.8에 적힘 |
| B-39 | 7 (D7·D8) | 가상 IP로 ping한 PC의 ARP 표에 Active 실주소 항목이 생기고, 인터페이스 주소를 바꾸면 PC ARP 항목이 즉시 지워진다 | nb-07a C7-13, nb-07b C7-43 | PC는 자기가 보낸 ARP의 응답만 캐시하고 만료 시간까지 둔다 | 보류 | ARP 모델 변경이 여러 장 원고 출력에 번진다 |
| B-40 | 7 (D10), 9 (D3) | `Current configuration : 120 bytes` 고정, 1번 이벤트 상세의 목적지 MAC, `show spanning-tree root` 없음 | nb-07b, nb-09a `show running-config interface …` | 문서로 형식을 확인하지 못함 | 보류 | 근거 없음. 원고는 이 줄을 싣지 않는다 |
| B-41 | 8 (D1) | 터널 양 끝이 맞물리지 않으면 보내는 라우터가 GRE로 싸지 않고 버리며 결정이 `ARP 요청에 응답이 없음` | verify-nb-08a C8-19~C8-20 | 바깥 헤더로 상대까지 보내고 상대가 버린다 | 보류 | src/engine/forward.js `resolveTunnel` 구조 변경. 원고는 건너편 주소 ping으로 설명 |
| B-42 | 8 (D4·D5) | PPP LCP·CHAP 교환이 이벤트에 없다. 터널 MTU·조각화 없음 | verify-nb-08a C8-09, HQ `ping 10.30.10.1 size 1500` | PPP 협상, GRE 24바이트 오버헤드와 MTU 1476 | 보류 | 큰 항목. 원고 8.8에 적힘 |
| B-43 | 9 (D2·D10) | 통화 중에도 `show ephone-dn summary`가 `IDLE`, `show ephone`에 요약 줄 없음 | nb-09a `@call Phone1 1002` | CME 명령 참조(cme_s2ht)의 형식을 다 확인하지 못함 | 보류 | 근거 부족. 원고는 `show ephone registered`로 확인 |
| B-44 | 9 (D4·D5) | 플러딩 포트가 `(Gi0/1, PC)`, CME → 전화기 응답 이벤트의 종류·이전 장비 칸이 빈다 | verify-nb-09a C9-34 | 표시 결함 | 보류 | 전화기 안 스위치를 장비로 다루는 구조 변경. 원고 9.8에 적힘 |
| B-45 | 9 (D6·D8) | 망이 바뀔 때마다 모든 전화기가 TFTP·SCCP를 처음부터 다시 하고, 임대 갱신 없이 새 옵션 150을 읽는다 | verify-nb-09a C9-34, verify-nb-09b C9-46 | 전화기는 TCP 연결을 유지하고 다시 시작해야 새 옵션을 받는다 | 보류 | 등록 모델 변경. 실습 9-2 흐름이 이 동작에 기댄다 |
| B-46 | 9 (D7·D9·D12) | 전원 없는 전화기 창의 음성 VLAN, CDP `Holdtme` 고정·Capability `M` 없음, `auto assign` 순서 | 9장 노트 | 항목별 | 보류 | UI 항목이거나 근거 없음 |
| B-47 | 10 (결함 2) | nb-10c 시작 설정의 `HQ-D1`·`HQ-D2` Gi0/2 `switchport mode trunk`가 거부되어 DTP로 트렁크가 된다 | nb-10c `show running-config interface Gi0/2` | 엔진은 실제 IOS와 같다(캡슐화가 `auto`면 trunk 모드 거부) | 보류 | 랩 시작 설정 결함. 같은 시작 설정을 쓰는 앞 장 랩과 원고 C10-44가 DTP 결과를 설명하므로 랩 담당과 함께 고친다 |
| B-48 | 10 (결함 4) | vty에 `transport input`이 없어도 텔넷을 받는다 | nb-10b R2 `no transport input telnet` | 기본값이 IOS 버전·플랫폼마다 다르다 | 보류 | 버전 의존 |
| B-49 | 5·6·10 원고 | Windows ping 통계의 `Received`가 `TTL expired`·`Destination host unreachable` 응답을 세지 않는다 | INET `ping 192.0.2.10` | 실제 Windows는 이런 응답도 받은 것으로 센다고 알려져 있으나 공식 문서를 찾지 못함 | 보류 | 근거 없음. 원고 C5-39 아래에 적힘 |
| B-50 | 4 (D7 관련) | `ipconfig /release`가 서버로 가는 경로를 확인하지 않고 바인딩을 지운다 | - | DHCPRELEASE는 유니캐스트라 경로가 없으면 서버에 닿지 않는다 | 보류 | 랩에서 생기지 않는 경우. 우선순위 밖 |
| D-09 | 9 (D11) | 음성 VLAN 포트가 `show vlan brief`의 음성 VLAN 줄에 없다 | verify-nb-09a C9-10 | NA D-09와 같다 | 보류 | NA D-09 참조 |
| B-24 | 2 (결함 3 일부) | run_lab 출력에 콘솔 로그가 섞이지 않는다 | - | - | 보류 | NA B-24와 같은 도구 항목. `%LINK` 메시지 자체는 D-23으로 고침 |

## 3. 랩 수정

- nb-10b 채점 항목 `refbw-r1`: 「참조 대역폭 1000 (R1 → LAN-R3 비용 2)」(`show ip route 10.20.30.0`의 metric 2)는 Gigabit 링크 비용이 기준 100에서도 1000에서도 1이라 R1에 `auto-cost`가 없어도 통과했다(10장 노트 고친 사실 1, 엔진 결함 1). R1 직렬 링크 비용을 보는 「참조 대역폭 1000 (R1 직렬 비용 647)」(`show ip ospf interface Serial0/1/0`의 `Cost: 647`)로 바꿨다(labs/src/nb-10b-routing-security-assessment.mjs, labs/nb-10b-routing-security-assessment.json). 정답 100/100, 정답에서 R1 `auto-cost`만 빼면 이 항목만 실패한다(test/labs-b.test.js).
- nb-01b 정답: HQ의 주 경로 `ip route 10.30.0.0 255.255.0.0 10.255.0.2`와 DC의 `ip route 0.0.0.0 0.0.0.0 10.255.0.1`을 출구·다음 홉 형식(`GigabitEthernet0/1 10.255.0.2`, `GigabitEthernet0/1 10.255.0.1`)으로 바꿨다(labs/src/nb-01b-static-routing.mjs, labs/solutions/nb-01b-static-routing.json). D-17을 고친 뒤 다음 홉만 적은 주 경로는 Gi0/1이 내려가도 다음 홉을 기본 경로로 풀어 표에 남고(실제 IOS와 같다) 플로팅 경로가 오르지 않아 정답의 채점이 15/19였다(바꾼 뒤 19/19). 원고 1.7이 누리마켓 규칙으로 정한 형식과 같다. 원고 C1-49 문단과 shots/ch01.json 01-05·01-06도 이에 맞췄다.
- nb-03a PC-N·PC-S의 접두사 /26을 과제 주소표와 같은 /24로 바꿨다(labs/src/nb-03a-ospf-single-area.mjs, labs/nb-03a-ospf-single-area.json). 3장 노트 확인 사항. 같은 원본에서 만드는 labs/ng-d08-ospf-area.json, ng-d09-ospf-timers.json, ng-d10-ospf-passive.json도 빌드로 함께 바뀌었다(PC 두 대의 `prefix` 26 → 24만, 채점 결과 같음).
- examples/ch08/verify-nb-08b.txt의 C8-53에 `show logging | include TUN`, `show ip interface brief | include Tunnel`을 더했다(D-43 확인용).

저장된 랩 JSON의 형식은 바뀌지 않았다. 바뀐 것은 위 항목의 값뿐이고 `node tools/build-labs.mjs` 결과와 같다.

## 4. 결함이 아닌 것으로 정리한 항목

- 1장 결함 3(단일 요청 ping 뒤 R3 ARP 표에 목적지가 없다): 시작 상태에서 요청은 R1이 R3의 MAC을 ARP로 찾는 동안 R1에서 버려져 R3까지 가지 않는다(R3 표에 R1의 `10.255.0.5`만 생김). IOS의 첫 패킷 버림과 같은 동작이다(NA 4절).
- 7장 D9(우선순위가 같을 때 설정 순서에 따라 Active가 다름, preempt가 있어도 같은 우선순위면 가져오지 않음): RFC 2281의 선점은 우선순위가 더 높을 때만 일어난다. 동시에 켜졌을 때의 실주소 비교는 RFC 2281과 같다.
- 10장 결함 5(vty 5~15로 들어온 텔넷이 `Password required, but none set`): IOS 기본 vty 설정과 같은 결과이다. 랩 요구사항(vty 0 4만 정함)의 빈틈이며 원고 C10-65에 적었다.

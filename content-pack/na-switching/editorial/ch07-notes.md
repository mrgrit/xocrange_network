# 7장 편집 기록

## 실측

- 날짜: 2026-12-06. 레포 HEAD 3d22508(엔진 src·labs의 마지막 변경은 9c60861). 작업 중 엔진 코드(src, web, labs, test)와 content-pack/tools는 고치지 않았다.
- 원고의 모든 명령 블록(C7-01~C7-40)을 `examples/ch07/verify-na-07a.txt`·`verify-na-07b.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 40개 구간 197줄, 불일치 0줄.
- 채점: 원고 절차를 끝까지 따라 하면 na-07a 12항목 22/22, na-07b 13항목 18/18(모두 100%). 예제 파일 다섯 개만 붙여 넣어도 같은 점수가 나온다. na-07b는 C7-36에서 내린 Fa0/23을 C7-39에서 되살린 뒤 채점해도 100%이다.
- 모드 조합 표(표 7-2)는 na-07a의 HUB Fa0/21-22와 LIB-SW Fa0/21-22에 on·active·passive·desirable·auto 25개 조합을 넣고 양쪽 `show etherchannel summary`의 묶음 줄을 읽어 만들었다(스크래치 스크립트, 원고 밖).
- 표 7-6(Po1 비용 12·8·6·4)은 na-07b에서 HQ-D1 active로 고친 뒤 양쪽 Po1에 같은 비용을 넣고 HQ-D2·HQ-A1의 `show spanning-tree vlan 10`을 읽어 만들었다(원고 밖). 8과 6의 결과가 같아 표에는 한 줄로 적었다.
- 「결과가 다를 때」의 문장 근거(모두 원고 밖 실측): HQ-D1 passive → 양쪽 (I), HQ-D2 Fa0/23 Root FWD·Fa0/24 Altn BLK / 묶은 뒤 멤버에만 `switchport mode trunk` → `show interfaces trunk` 빈 출력 / `no channel-group` 뒤 다시 넣어도 Po1 설정 유지·Creating 메시지 없음 / 양 끝 묶음 번호가 달라도(1과 5) 묶임(7.3 본문).
- 부하 분산 관찰: na-07a 정답 상태에서 시뮬레이션을 켜고 LIB-T·LIB-S ping을 보내면 모든 프레임이 Fa0/21(Po1)·Fa0/23(Po2)로 지나간다(`@sim show`로 확인). 원고는 na-07b의 C7-40 한 장면(화면 7-8)만 실었다.
- 화면 7-1~7-9는 `tools/shoot.py na-switching 07`(지시 `manuscript/shots/ch07.json`)로 찍고 하나씩 열어 원고 출력과 대조했다. 화면 7-3(HUB `show interfaces trunk`)·7-4(정상 summary)는 촬영을 간단히 하려고 na-07a 정답 적용 상태에서 찍었다. 출력은 C7-10·C7-16 시점과 같다(run_lab으로 대조). 화면 7-7은 `apply`로 HQ-D1 active만 적용한 상태이다.
- 화면 7-8은 처음 찍었을 때 브라우저의 ARP 표가 비어 ARP 이벤트가 먼저 나왔다. `pre`로 PC10-2 ping을 한 번 보내 ARP를 채운 뒤 다시 찍었다. 웹 화면은 받은 쪽을 `Port-channel1`, run_lab은 `Po1`로 적는다.
- 도식 7-1~7-5를 렌더해 폭을 확인했다(918, 918, 1486, 852, 1464px). 도식 7-2는 처음 가로 배치로 1574px라 세로 배치로 다시 그렸다.
- DOCX: `tools/build_docx.py na-switching 07` → `docx/ch07-etherchannel.docx`(표 7, 도식 5, 화면 9, 코드 블록 80).

## 대조한 근거(실제 장비 동작)

- 모드 조합, 묶음 조건, 독립(I) 상태: Cisco Catalyst 2960-X Layer 2 Configuration Guide 15.2(2)E 「Configuring EtherChannels」(참고 자료 [3]). desirable은 desirable·auto와, active는 active·passive와 묶이고 auto–auto·passive–passive는 묶이지 않는다. on은 양 끝이 모두 on일 때만 쓸 수 있는 묶음이 생기고, 잘못 설정하면 패킷 손실이나 STP 루프가 생길 수 있다. 상대가 협상하지 못하면 포트는 독립 상태로 보통 링크처럼 트래픽을 나른다. 시뮬레이터의 25개 조합 결과(묶이는 다섯 조합)는 이 설명과 맞는다.
- 묶음 조건(표 7-3): 같은 안내서. 속도·이중 일치, 모두 같은 VLAN이거나 모두 트렁크, 같은 캡슐화, 같은 허용 VLAN 범위, native VLAN이 다르면 묶이지 않음. 새 묶음의 포트는 처음 넣은 포트의 파라미터를 따르고, Port-channel에 한 설정은 멤버 모두에 적용된다.
- 부하 분산(표 7-7): 같은 안내서. 방식 dst-ip, dst-mac, src-dst-ip, src-dst-mac, src-ip, src-mac, 기본값 src-mac. 묶음 번호 1~24, PAgP 최대 8포트, LACP 16포트(활성 8). 해시가 같으면 같은 포트로 가 순서가 보존되고 2·4·8개가 아니면 고르게 나뉘지 않는다는 내용은 Cisco 「Understand EtherChannel Load Balance and Redundancy on Catalyst Switches」(참고 자료 [4]).
- EtherChannel guard: 같은 안내서의 「Configuring Optional Spanning-Tree Features」(참고 자료 [5]). 스위치 쪽은 묶였는데 상대는 묶이지 않은 오설정을 찾아 스위치 포트를 error-disabled로 만든다. 기본으로 켜져 있는지는 이 문서에 없다.
- Port-channel 비용: 2960-X 「Configuring Spanning Tree Protocol」(참고 자료 [6])은 `spanning-tree cost`를 Port-channel 인터페이스에도 줄 수 있다고만 적고 Port-channel 기본 비용 표는 없다.
- IEEE 802.1AX-2020: IEEE SA 표준 페이지(참고 자료 [1], 활성 표준, 2020-05-29 발행)와 802.1 작업반 페이지(참고 자료 [2], 802.1AX-2014 개정).

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스 「실제 장비와의 차이」의 「`show etherchannel`은 인자와 관계없이 summary 형식만 낸다」는 지금 엔진과 다르다. `show etherchannel port-channel`과 `show etherchannel load-balance`는 `% Invalid input detected at '^' marker.`로 거부된다(src/ios/cli.js 158행 `sh('etherchannel [summary]', ...)`). 원고 7.5·7.6은 실측대로 적었다.
- 시놉시스 7.5의 「비용이 Fa 하나(19)에서 묶음 값(12)으로 바뀐다」: na-07b의 Fa0/23은 6장에서 비용 4를 받아 둔 상태라 바뀌기 전 값은 4이다. 19 → 12는 na-07a의 LIB-SW(C7-02 → C7-06)에서 보였다.
- 시놉시스 학습 목표 4의 플래그 목록(SU, P, I, s, D)에 R을 표 7-5에 더했다(범례에 있고 3계층 묶음 구분에 쓰인다).

## 확인이 필요한 사실(실제 IOS와 다른 점)

- on–협상 모드 불일치: 시뮬레이터는 on 쪽 멤버를 `s`로 두고 링크를 내린다(src/engine/l2.js 130행). 실제 Catalyst에서는 on 쪽 Port-channel이 묶이고(P·SU) 협상 쪽이 I로 남거나, EtherChannel guard가 on 쪽을 err-disabled로 만들 것으로 본다. 실제 2960-X 15.2에서 이 상태의 `show etherchannel summary` 플래그와 로그(`%PM-4-ERR_DISABLE: channel-misconfig ...`)는 확인하지 못했다. 원고 7.6에는 문서로 확인된 범위만 적었다.
- Port-channel 기본 STP 비용: 시뮬레이터는 Fa 2개 12, 3개 이상 9, Gi 2개 3, 3개 이상 2(src/engine/l2.js `portCost`). Fa 2개 = 12는 널리 알려진 값과 같다. Fa 4개를 실제 장비는 8로 계산하는 것으로 알려져 있으나 Cisco 공식 문서에서 표를 찾지 못했다. 원고 7.6에 「알려져 있다」로 적었다.
- 멤버 포트에 남은 `spanning-tree cost`: 시뮬레이터는 무시한다. 실제 IOS에서 멤버 포트의 STP 설정이 묶음에 영향을 주는지(호환성 검사 대상인지)는 확인하지 못했다. 원고는 「STP가 보는 포트는 Po1」이라는 사실만 썼다.
- LACP `I`와 `s`: 실제 IOS는 LACP 상대가 없을 때 버전·설정(`port-channel standalone-disable`, `lacp suspend-individual` 계열)에 따라 I 또는 s가 된다. 시뮬레이터는 늘 I이다.
- `show etherchannel summary` 칸 간격: 시뮬레이터는 `Po1(SU)` 뒤에 공백 11칸, `LACP` 뒤 5칸이다. 실제 IOS의 간격과 다르다(원고 출력은 시뮬레이터 그대로).
- Port-channel 포트 번호: 시뮬레이터는 `128.65`(64 + 묶음 번호). 실제 2960 계열은 플랫폼마다 다른 번호(예: 128.56 근처)를 쓴다.
- 묶음 번호 범위: 시뮬레이터 1~64, 2960-X 1~24.

## 시놉시스(chapters/07-etherchannel.md)와 달라진 점

- 실습을 셋으로 나눴다. na-07a는 실습 7-1(7.3), na-07b는 실습 7-2(7.4, 모드 불일치)와 실습 7-3(7.5, Port-channel 비용)으로 나눴다(4장과 같은 방식). 시간은 시놉시스 30분을 20분 + 15분으로 나눴다.
- 7.1의 「6장 끝 상태에 Fa0/24를 이으면 STP가 막는다」는 장면을 na-07a의 VLAN 1(LIB-SW Fa0/22 Altn BLK)로 보였다. na-07b는 묶음 설정이 이미 들어 있어 묶기 전 STP 상태를 처음 상태에서 볼 수 없다. 같은 모습은 실습 7-2 「결과가 다를 때」(양쪽 passive → Fa0/24 Altn BLK)에 적었다.
- 표 번호: 시놉시스의 표 7-1(모드 조합)·7-2(플래그)는 원고에서 표 7-2·7-5이다. 표 7-1(LACP·PAgP 비교), 7-3(멤버 사이 일치 조건), 7-4(na-07a 묶음 계획), 7-6(Po1 비용별 역할), 7-7(부하 분산 방식)을 더했다.
- 도식: 시놉시스 후보 2개(묶기 전후, 해시)에 학습 순서(7-1), Port-channel 구조(7-3), 본사 비용 경로(7-4)를 더해 5개.
- 화면: 시놉시스 후보 5개(생성 메시지, Po1 트렁크, 정상 summary, 불일치 summary, Po1 STP)를 화면 7-2·7-3·7-4·7-5/7-6·7-7로 싣고, 묶기 전 STP(7-1), 멤버 선택 시뮬레이션(7-8), na-07b 채점(7-9)을 더해 9개. 불일치 출력은 양쪽을 따로 실었다.
- 부하 분산(빈 곳): 개념·명령·방식 표는 문서 기준으로 쓰고, 시뮬레이터가 첫 멤버로만 보내는 것을 화면 7-8로 보였다.
- 화면 7-5 캡션 등에서 Po1 줄을 「s와 I」로 짚었다. 영상 실습편의 「엉뚱한 곳을 먼저 의심」 장면은 C7-19(트렁크 가설 기각)로 넣었다.

## 발견한 엔진 결함

2026-12-07: 1·2·3은 엔진에서 고쳤다(engine-defects.md D-03·D-01·D-15). 원고 입력 블록의 `interface range` 프롬프트를 `(config-if-range)#`로 바꿨다(16줄). 7.3의 프롬프트 문장과 표 7-3 아래 문장(이제 시뮬레이터도 검사, 다른 멤버는 `s`, 협상 상대는 `I`)을 고치고, 7.6의 프롬프트·도움말 항목을 지우고 묶음 조건 항목을 「설정을 바꾸지 않은 멤버는 비교하지 않음」으로 바꿨다. 이 예외는 Port-channel 설정 전파(4)를 보류한 데 따른 것이다. 4는 ng-d04 진단 랩의 전제가 깨져 보류(B-01), 5·6도 보류(B-02·B-03). 2의 4장·7장 표기 불일치는 두 장 모두 `(config-if-range)#`로 맞춰져 해소됐다.


1. `channel-group 1 mode ?` 도움말의 설명이 다른 명령의 것이다. 재현: na-07a HUB `configure terminal` → `interface range FastEthernet0/21 - 22` → `channel-group 1 mode ?` → `auto Define automatic assignment`, `passive Suppress routing updates on an interface`가 나오고 active·desirable·on은 설명이 비어 있다. 실제 IOS: active 「Enable LACP unconditionally」, auto 「Enable PAgP only if a PAgP device is detected」, desirable 「Enable PAgP unconditionally」, on 「Enable Etherchannel only」, passive 「Enable LACP only if a LACP device is detected」. 도움말 사전이 키워드 이름만으로 설명을 찾는 것으로 보인다.
2. `interface range`의 프롬프트가 `(config-if)#`이다. 재현: 아무 스위치에서 `interface range FastEthernet0/21 - 22`. 실제 IOS는 `(config-if-range)#`. 원고 7.3에 차이를 적고 입력 블록은 시뮬레이터 프롬프트를 썼다. 4장 원고의 C4-13 등 입력 블록은 `(config-if-range)#`로 적혀 있어 두 장의 표기가 다르다(4장은 고치지 않았다. 소유자 결정 필요).
3. 묶음 조건 검사가 없다. 재현: na-07a에서 HUB Fa0/22에 `speed 10`·`duplex half`, Fa0/21에 `switchport mode access`·`switchport access vlan 10`, LIB-SW Fa0/22에 `switchport mode trunk`·`switchport trunk allowed vlan 20`을 넣고 양쪽을 active/passive로 묶으면 `Po1(SU) LACP Fa0/21(P) Fa0/22(P)`. 실제 장비는 맞지 않는 포트를 묶지 않는다. 또 `speed 10`·`duplex half`는 받아들이지만 `show interfaces status`는 `auto a-100`으로 남는다.
4. Port-channel 설정이 멤버에 전파되지 않는다. 재현: C7-11. 실제 장비는 Port-channel의 switchport 설정을 멤버에 적용하고 멤버의 running-config에도 보인다.
5. on–협상 모드 불일치에서 협상 쪽 포트가 혼자 up이다. 재현: na-07b 처음 상태의 HQ-D2 `show interfaces trunk`(C7-19)에 Fa0/23·Fa0/24가 trunking으로 나오고 `show spanning-tree vlan 10`에서 둘 다 `Desg FWD`인데, 상대 HQ-D1 쪽은 `show ip interface brief`에서 up/down, `show interfaces status`에서 notconnect이다. 링크 한쪽만 내린 상태라 양 끝 표시가 맞지 않는다.
6. 부하 분산 없음(시놉시스 열린 문제 1). src/engine/l2.js `wireOut`이 Port-channel의 첫 bundled 멤버만 고른다. `port-channel load-balance`, `show etherchannel load-balance`가 없다.

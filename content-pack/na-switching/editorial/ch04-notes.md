# 4장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 4994fae(작업 중 엔진 코드는 고치지 않았다).
- 원고의 모든 명령 블록(C4-01~C4-57)을 `examples/ch04/verify-na-04a.txt`·`verify-na-04b.txt`·`verify-na-04c.txt`·`verify-na-04c-accident.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 45개 구간 301줄, 불일치 0줄.
- 채점: 원고 절차를 끝까지 따라 하면 na-04a 13항목 25/25, na-04b 13항목 18/18, na-04c 18항목 26/26(모두 100%). 예제 파일만 붙여 넣어도 같은 점수가 나온다.
- DTP 모드 조합(표 4-4)은 na-04b의 Gi0/1 양 끝에 access·trunk·dynamic desirable·dynamic auto·trunk+nonegotiate·access+nonegotiate 36개 조합을 넣고 `show interfaces gi0/1 switchport`의 `Operational Mode`를 읽어 만들었다(스크래치 스크립트, 원고 밖).
- native 불일치로 VLAN이 섞이는 것(4.4 본문)은 na-04b에서 HQ-A1 Fa0/1을 VLAN 1, HQ-A2 Fa0/1을 VLAN 999에 넣고 PC10-1 → PC10-2 ping이 되는 것으로 확인했다(원고 밖 실측).
- C4-50 뒤 SW-CORE에서 VLAN 10·20·99를 다시 만들면 리비전 28이 되어 SW-NEW(리비전 22)까지 덮어쓰고 PC-11 → PC-21 ping이 돌아오는 것, 610·620은 남는 것을 확인했다(「결과가 다를 때」의 문장 근거).
- 화면 4-1~4-8은 `tools/shoot.py na-switching 04`(지시 `manuscript/shots/ch04.json`)로 찍고 하나씩 열어 원고 출력과 대조했다. 화면 4-1·4-3은 시뮬레이션 패널이다. 같은 작업 시간에 다른 작업자가 shoot.py에 시뮬레이션 지시(`sim`, `simWait`, `closeWindow`, `simSelect`, `pre`)를 넣어서, 이 장은 그 키를 썼다. 내가 넣으려던 같은 기능의 수정은 되돌렸다.
- 화면 4-6은 로그 줄이 860px 창에서 잘려 창 폭을 1000px로 찍었다. 화면 4-8(채점 대화 상자)은 아래 두 항목이 스크롤 밖이라 캡션에 적었다.
- 화면 4-3은 촬영을 간단히 하려고 na-04a 정답(native 999·허용 VLAN 정리까지)을 적용한 상태에서 찍었다. VLAN 20 프레임의 태그와 이벤트 번호는 C4-14 직후 상태와 같다(startSim으로 대조).
- 도식 4-1~4-5를 렌더해 폭을 확인했다(728, 1178, 1136, 718, 1072px). 도식 4-2는 처음 2278px라 세로 배치로 다시 그렸다.

## 대조한 근거(실제 Cisco 동작)

- DTP 조합: 시뮬레이터 결과가 Cisco 2960 설정 안내서의 모드 설명(auto+auto 액세스, desirable·trunk와 auto 트렁크, nonegotiate는 상대를 수동 트렁크로 둬야 함)과 일치한다. 참고 자료 [5]의 목록에서 각 IOS 판의 「Configuring VLANs」 장.
- VTP: Cisco "Understand VLAN Trunk Protocol (VTP)"(참고 자료 [3]) — VLAN 변경마다 리비전 1 증가, 같거나 낮은 리비전의 광고 무시, 도메인 이름이 다르면 무시, 도메인 이름이 없는 스위치는 처음 받은 광고의 도메인을 씀, 암호는 MD5 값으로 실림. 버전 1 transparent가 도메인·버전이 같을 때만 전달한다는 내용은 2960 설정 안내서 VTP 장(2차 사본으로 확인)에 있다. 원본 페이지 URL은 원고에 넣지 않고 안내서 목록 [5]로 대신했다.
- native 불일치: Cisco "Spanning Tree PVID- and Type-Inconsistencies"(참고 자료 [4]) — PVST+가 해당 VLAN에서 포트를 PVID inconsistent로 막는다.

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스 4.1의 「없는 VLAN에 포트를 넣었을 때 포트가 비활성이 된다」는 server·transparent 모드에서는 맞지 않는다. IOS와 시뮬레이터 모두 `% Access VLAN does not exist. Creating vlan N`을 보이고 VLAN을 만든다. 원고는 VLAN을 지웠을 때 `(Inactive)`가 되는 것(C4-07)으로 보이고, 자동 생성은 「결과가 다를 때」와 C4-52에 적었다. client 모드에서는 시뮬레이터가 `% Access VLAN does not exist.`를 보이고 만들지 않는다(na-04c 처음 상태의 SW-ACC1·2 포트가 비활성인 이유).
- 시놉시스 4.4의 위험 설명(「한쪽 VLAN 1 프레임이 상대편 VLAN 999로 들어간다」)은 시뮬레이터에서는 그대로 일어나지만 실제 Cisco 스위치에서는 PVST+가 막는다. 본문에 두 경우를 나눠 적고 4.7에 넣었다.
- 시놉시스 4.5의 「transparent로 바꿔 리비전을 0으로 만드는 절차」에 C4-52(포트 배정은 transparent일 때)를 더했다. client에서는 VLAN을 만들 수 없어 `switchport access vlan 10`이 거부되기 때문이다.

## 확인이 필요한 사실(실제 IOS와 다른 점)

- 리비전 증가 단위: 시뮬레이터는 `vlan N`과 `name X`를 각각 한 번의 변경으로 세어 VLAN 셋에 리비전 6이 된다(src/ios/config.js `vtpBump`). 실제 IOS는 VLAN 설정 모드를 빠져나갈 때 변경을 반영하므로 같은 입력에서 값이 더 작을 수 있다. 실장비 확인 전까지 원고는 시뮬레이터 값(6)을 쓰고 4.7에 적었다. 랩 SW-NEW의 리비전 22도 같은 세기 방식으로 만든 값이다.
- (2026-12-07 엔진에서 고침, engine-defects.md) 액세스 포트 `show interfaces switchport`: 실제 IOS는 `switchport mode access`에서 `Negotiation of Trunking: Off`, 그리고 `Operational Trunking Encapsulation: native` 줄을 보인다. 시뮬레이터는 `On`이고 줄이 없다(C4-07 출력은 이 줄을 생략해 실었다).
- (2026-12-07 보류: 공식 문서로 확인 못함, engine-defects.md D-09) 음성 VLAN 포트의 `show vlan brief`: 실제 IOS는 Fa0/18을 VLAN 30과 VLAN 50 줄에 모두 보인다. 시뮬레이터는 30 줄에만 보인다. 본문 C4-06 아래 문장은 시뮬레이터 화면 기준이다.
- `show vtp status`: 실제 2960 15.x는 `VTP Version capable : 1 to 3`, `MD5 digest` 줄, `Local updater ID is <SVI 주소> on interface Vl99 ...`를 보인다. 시뮬레이터는 `1 to 2`, MD5 줄 없음, 고정 문구다.
- CDP native 불일치 메시지: 실제 장비는 60초마다 되풀이하고 앞에 시각이 붙는다. 시뮬레이터는 불일치가 생길 때 한 번만, 시각 없이 기록한다.
- VTP 암호가 다른 server·client를 지나는 광고: 시뮬레이터는 트렁크로 이어진 모든 스위치를 한 묶음으로 보고, 암호가 다른 server/client(예: 설정 전의 SW-TEST)도 광고를 이어 준다(src/engine/l2.js `computeVtp`의 BFS). 실제 장비에서 MD5가 맞지 않는 server/client가 광고를 다시 내보내는지는 확인하지 못했다. 원고는 SW-TEST를 SW-ACC2보다 먼저 설정하는 순서로 써서 이 차이에 기대지 않게 했다.

## 시놉시스(chapters/04-vlan-trunk-vtp.md)와 달라진 점

- 실습 세 개를 절마다 하나씩 실습 4-1~4-5로 나눴다(1장과 같은 방식). na-04a는 4-1(4.1)·4-2(4.2), na-04b는 4-3(4.3)·4-4(4.4), na-04c는 4-5(4.5)이다.
- native VLAN과 허용 VLAN의 첫 설정을 4.2(실습 4-2)로 당겼다. na-04a 채점이 native 999·허용 목록을 요구해서, 4.4까지 미루면 na-04a를 한 실습 흐름으로 끝낼 수 없다. 4.4는 불일치 증상과 `add`·`remove`를 맡는다.
- 표 번호: 시놉시스의 표 4-1(DTP)·4-2(VTP)·4-3(VLAN 계획)은 원고에서 표 4-4·4-6·4-7이다. 앞에 표 4-1(액세스·트렁크), 4-2(na-04a VLAN), 4-3(`show interfaces trunk` 묶음), 4-5(허용 VLAN 형식)를 더했다.
- 화면: 시놉시스 후보 5개에 평면망 ARP 플러딩(화면 4-1), SW-NEW `show vtp status`(화면 4-7), na-04c 채점(화면 4-8)을 더해 8개. 도식은 시놉시스 4개에 학습 순서(도식 4-1)를 더해 5개.
- C4-50(사고 재현)을 넣었다. 시놉시스는 사고를 「설명」하라고 했지만 실측 출력이 있는 쪽이 정확해서 단계로 만들고, 확인 뒤 랩을 다시 불러와 예제 파일로 되돌리게 했다.
- 열린 문제 1(중간 관찰 미채점): 원고에서 C4-27~C4-31로 관찰만 하고 채점 항목은 언급하지 않았다.
- 열린 문제 2(음성 VLAN): 「전화기용 두 번째 VLAN」 한 문장과 NB 9장 참조로만 다뤘다. 채점 항목이라 C4-05는 남겼다. 소유자 결정 전이다.
- 열린 문제 3(CDP): 메시지 형식만 읽고 NF 5장을 참조했다.
- 열린 문제 4(포트 배정 규칙): na-04b 랩 주석의 「4~10장 새 랩 공통」 배정(Fa0/1~6·7~12·13~18)과 VLAN 999 NATIVE를 표 4-7로 확정해 적었다. VLAN 40의 포트는 「8장에서 정함」으로 두었다. SERIES.md 5절에는 아직 반영하지 않았다(다른 파일이라 손대지 않음). 소유자 확인 필요.
- na-04a는 VLAN 30 이름이 `OFFICE`이고 VLAN 50 VOICE가 있어 표 4-7(VLAN 30 ADMIN)과 다르다. 랩 문구를 따랐고, 랩을 표 4-7에 맞출지는 소유자 결정 사항이다.

## 발견한 엔진 결함

2026-12-07: 1·2·4는 엔진에서 고쳤다(engine-defects.md D-07·D-08·D-13). C4-07 출력에 `Administrative/Operational Trunking Encapsulation`, `Negotiation of Trunking: Off` 줄을 넣고 본문에 한 문장을 더했다. 4.7의 Negotiation 항목은 지웠다. 3(음성 VLAN의 `show vlan brief`)은 Cisco 공식 문서로 실제 동작을 확인하지 못해 보류하고(D-09), 4.7 문장을 「확인하지 못했다」로 바꿨다. 5는 STP 모델 개편과 함께 보류(B-08).


1. `vtp domain` 메시지가 이전 이름을 항상 `NULL`로 보인다. 재현: na-04c SW-NEW(도메인 NURI-HQ)에서 `configure terminal` → `vtp domain OTHER` → `Changing VTP domain name from NULL to OTHER`. 실제 IOS는 `from NURI-HQ to OTHER`. 원인: src/ios/config.js 258행 근처, 삼항식의 두 갈래가 모두 `'NULL'`이고 이름을 바꾼 뒤에 비교한다.
2. 액세스 포트의 `Negotiation of Trunking`이 `On`이다. 재현: na-04a AS1 `interface Fa0/5` → `switchport mode access` → `show interfaces Fa0/5 switchport`. 실제 IOS는 `Off`(src/ios/show.js `showSwitchport`는 `nonegotiate`만 본다).
3. 음성 VLAN이 있는 포트가 `show vlan brief`의 음성 VLAN 줄에 나오지 않는다. 재현: C4-05 뒤 `show vlan brief`(VLAN 50 줄 비어 있음). src/ios/show.js의 포트 목록이 `accessVlan`만 본다.
4. 시뮬레이션 모드에서 플러딩할 포트가 없는 ARP 요청은 스위치에 닿는 이벤트가 기록되지 않는다. 재현: na-04a에서 C4-03~C4-09까지 한 뒤(트렁크 없음) 시뮬레이션을 켜고 PC-W1 `ping -n 1 10.20.20.31` → 이벤트가 PC-W1의 1개(「ARP 요청에 응답이 없음 → 보내지 못함」)뿐이고 PC-W1 → AS1 Fa0/5 구간이 없다. 실제로는 프레임이 AS1까지 가서 VLAN 20에 다른 포트가 없어 버려진다. 원고는 이 장면을 쓰지 않았다.
5. native VLAN 불일치에서 PVST+의 PVID inconsistent 차단이 없다(4.7). 동작 차이이자 결함 후보. 재현은 위 「실측」의 VLAN 1 ↔ VLAN 999 ping.

# 6장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 3d22508(f31289d 이후 엔진 코드 변경 없음, 마무리 시점 HEAD 918833c와 src·web·labs·test 차이 없음). content-pack/tools/run_lab.mjs·shoot.py에 옵션만 더한 작업 트리.
- 원고의 모든 명령 블록(C6-01~C6-41)을 `examples/ch06/verify-na-06a.txt`·`verify-na-06b.txt`로 다시 넣고 `tools/check_outputs.py`로 대조했다. 불일치 0.
- 채점: na-06a는 원고 절차(실습 6-1~6-4) 끝에서 13개 항목 19/19점(100%). na-06b는 실습 6-5 끝에서 20개 항목 23/23점(100%). 원고에 두 점수를 그대로 적었다(C6-99, C6-98 블록과 화면 6-4·6-9).
- na-06b의 err-disabled 되살리기(C6-40·C6-41)는 채점 뒤에 실행한다. MEET-SW 케이블을 빼야 BPDU가 다시 들어오지 않으므로 run_lab에서는 `@unlink HQ-A1 Fa0/6`으로 캔버스의 「연결 해제」를 대신했다.
- 표 6-9(Fa0/23 양 끝 비용 4·5~7·8·9·19일 때의 포트 역할)는 `verify-na-06b.txt`의 `# C6-90` 구간(비용 6·8·9·기본값)과 C6-27(비용 4)로 확인했다. 비용 8은 `HQ-D2` 쪽에서 두 길의 비용이 같아(8 대 4 + 4) 보낸 쪽 브리지 ID로 Fa0/23이 루트 포트가 된다.
- 예제 `C06-*.txt` 일곱 개를 콘솔에 붙여 넣는 순서로 run_lab에 넣고 PC ping을 더해 na-06a 19/19, na-06b 23/23을 확인했다. 첫 줄 `!` 주석은 오류 없이 무시된다.
- 브리지 ID 계산값(32768 + 200 = 32968, 24576 + 10 = 24586, 28672 + 30 = 28702 등)과 경로 비용(19, 4 + 4 = 8)은 원고 출력과 손으로 대조했다.
- 화면 6-1~6-9는 `tools/shoot.py na-switching 06`(지시 `manuscript/shots/ch06.json`)로 찍고 PNG를 모두 열어 봤다. 폭: 장비 창 1720px(6-07만 1960px), 캔버스 2368px(6-01·6-08), 채점 대화 상자 약 1520px(6-04·6-09). 화면 6-7은 정답 상태에서 찍으면 로그가 두 줄만 남아, 부분 설정을 `apply`로 넣고 HQ-A1의 BPDU Guard 명령을 `hidden`으로 친 뒤 `show logging`을 찍었다(로그 네 줄).
- 브라우저 콘솔 창에서 `spanning-tree bpduguard enable` 직후 로그 네 줄(`%SPANTREE-2-BLOCK_BPDUGUARD`, `%PM-4-ERR_DISABLE`, `%LINK-3-UPDOWN`, `%LINEPROTO-5-UPDOWN`)이 찍히는 것을 임시 화면으로 확인했다(원고 C6-31 설명의 근거, 화면은 싣지 않음). run_lab은 로그를 출력에 섞지 않는다.
- 도식 6-1~6-7 렌더 폭: 762, 998, 1222, 1170, 1290, 664, 1476px. 6-2·6-5·6-7은 처음에 2122·2412·1988px로 넘어 TB 배치, LR + 안쪽 `direction TB`와 보이지 않는 연결로 다시 그렸다.

## 도구 변경(content-pack/tools, 기존 동작 유지)

- `run_lab.mjs`: `@unlink 장비 포트` 줄. 캔버스에서 그 포트의 케이블을 「연결 해제」한 것과 같다(`net.disconnect`). 머리 주석에 한 줄 추가. 다른 장 작업자의 `@apply`·`@wlstate`와 함께 있다.
- `shoot.py`: `"fit": true` 키. 찍기 전에 캔버스 오른쪽 아래 「전체 보기」(⤢)를 누른다. 캔버스 화면에서 장비가 작게 찍히고 빈 칸이 넓던 문제를 풀었다.
- 옵션이 없는 지시·스크립트는 이전과 같이 처리한다.
- 참고: shoot.py가 화면을 다 쓴 뒤 브라우저를 닫는 단계에서 멈추는 일이 잦았다. 내가 띄운 프로세스만 PID로 끝냈다.

## 고친 사실(시놉시스·통념 대비, 근거)

- 브리지 ID: 우선순위 4비트(4096 단위) + 확장 시스템 ID 12비트(VLAN 번호) + MAC 48비트. 출력의 `Priority`는 설정값 + VLAN 번호이다[3].
- `root primary`는 24576을 넣고, 현재 루트가 24576보다 낮으면 그보다 4096 작은 값을 넣는다. `root secondary`는 28672[3]. 시뮬레이터는 항상 24576(아래 「실제 IOS와 다른 점」).
- 짧은 경로 비용 기본값: 10Mb/s 100, Fa 19, Gi 4, 10Gb/s 2[3]. 비용은 BPDU를 받은 포트에서 더한다.
- 포트 역할 결정 순서: 루트 경로 비용 → 보낸 쪽 브리지 ID → 보낸 쪽 포트 ID → 자기 포트 ID[1][3].
- RSTP 포트 상태는 discarding·learning·forwarding 셋이고 Cisco 출력은 discarding을 `BLK`로 보인다. 대체 포트(`Altn`)·백업 포트, 제안·동의 핸드셰이크[2].
- PVST+는 `protocol ieee`, Rapid-PVST+는 `protocol rstp`로 보인다[2][3].
- BPDU Guard는 PortFast 포트에서 BPDU를 받으면 포트를 err-disabled로 만든다. 원인을 없앤 뒤 `shutdown`·`no shutdown`으로 되살리거나 `errdisable recovery`를 쓴다[4][5][6].
- IEEE 802.1D-2004는 IEEE 802.1Q로 대체되었다고 참고 자료 [1]에 적었다.
- 처음 고른 Cisco 문서 5234-5는 STP와 무관한 페이지라 쓰지 않았다.

## 확인이 필요한 사실(실제 IOS와 다른 점)

- `root primary`: 2026-12-07 고침(D-06). 6.7 항목 지움. 실습은 모든 스위치가 기본값(32768)에서 시작하므로 실제 장비와 결과가 같다.
- `| include`: 2026-12-07 고침(D-04). 이전 기록: 대소문자를 가리지 않았다. 실제 IOS는 가린다. 원고 C6-32는 `connected|err`처럼 출력과 같은 소문자로 써서 실제 장비에서도 같은 결과가 나오게 했다. 원고 6.7에 적었다.
- `show spanning-tree`의 `Port 25(GigabitEthernet0/1)`에 빈칸이 없다. 실제 IOS는 `Port 25 (GigabitEthernet0/1)`. 원고 6.7.
- `Type`이 항상 `P2p`, `Aging Time`이 단위 없는 `20`. 실제 장비는 `Aging Time  300 sec`(Rapid-PVST에서 토폴로지 변경 중에는 짧아짐). 원고 6.7.
- PortFast 경고가 `interface range`에 한 번만, 짧은 포트 이름(`Fa0/1, Fa0/2, …`)으로 나온다. 실제 장비는 포트마다 경고를 찍는다. 원고 6.7.
- err-disabled 포트의 `show interfaces` 첫 줄이 `is down (err-disabled), line protocol is down (err-disabled)`이다. 실제 IOS는 `is down, line protocol is down (err-disabled)`로 알고 있다. 확인 전이라 원고는 `show interfaces status`만 싣는다.
- `show spanning-tree summary`·`root`·`interface`가 없다. 원고 6.7.
- `spanning-tree vlan <목록> port-priority`: 2026-12-07 고침(D-05). 6.7 항목 지움.
- MEET-SW(기본 VLAN 1, 액세스 포트)와 HQ-A1 Fa0/6(VLAN 10)의 STP: 실제 PVST+는 액세스 포트에서 IEEE BPDU(VLAN 1)를 주고받아 두 스위치의 인스턴스가 섞인다. 시뮬레이터는 섞지 않는다. 원고는 BPDU Guard가 막는 결과만 다루므로 영향이 없지만, 확장 실습을 만들 때 주의.
- 첫 ping에서 ARP 때문에 첫 응답을 잃는 PC(PC30-2, PC20-2)가 있다. 실제 Windows도 비슷하므로 원고에 그대로 실었다.

## 시놉시스(chapters/06-stp.md)와 달라진 점

- 실습을 다섯 개로 나눴다. 6-1 루트 정하기, 6-2 포트 역할, 6-3 Rapid-PVST, 6-4 PortFast·BPDU Guard(여기까지 na-06a), 6-5 본사 루트 배치와 링크 비용(na-06b).
- na-06b를 다루는 6.6절 「본사 루트 배치와 링크 비용」을 새로 두었다. 비용 도식을 6.3에서 6.6으로 옮겨 도식 6-6으로 실었다.
- 도식 번호가 밀렸다(6-1이 학습 순서 도식). 시놉시스의 화면 6-1·6-2·6-3은 화면 6-2·6-6·6-7이 되었고 화면은 9개, 표는 9개다.
- 영상 계획의 Fa0/20, VLAN 60·70은 랩의 실제 값 Fa0/6, VLAN 200·201(na-06a)과 VLAN 10·20·30(na-06b)으로 썼다. 확인 문제 4만 일반 예로 Fa0/20을 남겼다.
- 표 6-9에 비용이 같은 경우(8)를 더했다.
- err-disabled 되살리기 시연을 채점 뒤에 두었다(케이블을 뽑아야 하므로 채점 결과와 섞이지 않게).
- 시놉시스의 루프 폭주 재현과 타이머(듣기·학습 상태) 관찰은 시뮬레이터가 지원하지 않아 표 6-1의 설명과 6.7로 대신했다.
- 참고 자료에 [5] 69980(errdisable 복구), [6] 10586-65(PortFast·BPDU Guard)를 더했고 [3]·[4]는 Catalyst 2960 구성 안내서로 바꿨다.

## 발견한 엔진 결함(재현 방법. 1·3·4·5·7은 2026-12-06 run_lab으로 재현 확인)

2026-12-07: 2·3·4·5는 엔진에서 고쳤다(engine-defects.md D-13·D-06·D-04·D-05). 원고 입력 블록의 `interface range` 프롬프트를 `(config-if-range)#`로 바꿨고(9줄), 6.7의 `root primary`·`port-priority`·`| include` 항목을 지웠다. 원고의 출력과 설명(표 6-2의 root primary 규칙, C6-32의 소문자 필터)은 원래 실제 장비 기준이라 바꿀 것이 없었다. 1·6·7은 보류(B-05·B-06·B-07), 8은 도구 항목(B-24).


1. STP를 끈 루프에서 브로드캐스트 폭주가 재현되지 않는다. 플러딩이 장비·VLAN마다 한 번만 방문한다. 시뮬레이션 모드에 BPDU 이벤트가 없고, 듣기·학습 상태와 타이머가 없어 설정 즉시 수렴한다.
   - 재현: na-06a 정답 적용 뒤 세 스위치에 `no spanning-tree vlan 200`, HMI-1에서 `ping 10.30.200.10`. 정상 응답이 오고 MAC 표가 흔들리지 않는다.
2. 시뮬레이션 모드의 플러딩 결정 문장이 끝단 장치 쪽 포트만 적는다.
   - 재현: na-06a, `@sim on`, HMI-1에서 `ping -n 1 10.30.200.10`, `@sim show 2`. LINE-1의 플러딩이 `(Gi0/2)`만 적고 DIST-N 쪽 Gi0/1(뒤에 끝단 장치가 없음)을 빠뜨린다.
3. `root primary`가 항상 24576을 넣는다. 재현: na-06a에서 DIST-S에 `spanning-tree vlan 200 priority 4096`, DIST-N에 `spanning-tree vlan 200 root primary`, `show running-config | include priority`. 실제 IOS라면 DIST-N에 4096보다 작은 값(0)이 들어가야 한다.
4. `| include`가 대소문자를 가리지 않는다. 재현: 아무 스위치에서 `show spanning-tree | include root`가 `Root ID`·`Root`가 든 줄을 모두 보인다.
5. (경미) `spanning-tree vlan <목록> port-priority`가 VLAN 목록을 무시한다. 재현: na-06b HQ-D2 Fa0/23에 `spanning-tree vlan 10 port-priority 64`, `show spanning-tree vlan 30`에서 Fa0/23 `Prio.Nbr`이 `64.23`.
6. (경미) err-disabled 포트의 `show interfaces` 첫 줄 형식, `Port 25(…)` 빈칸, `Type` `P2p` 고정, `Aging Time` 단위 없음, PortFast 경고 한 번만, `show spanning-tree summary`·`root`·`interface` 없음. 재현은 실습 6-5(C6-31 뒤 `show interfaces fa0/6`)와 아무 스위치의 `show spanning-tree`.
7. (경미) 액세스 포트로 이어진 서로 다른 VLAN의 스위치(MEET-SW VLAN 1 대 HQ-A1 Fa0/6 VLAN 10)가 STP 인스턴스를 섞지 않는다. 재현: na-06b에서 BPDU Guard를 켜기 전 MEET-SW의 `show spanning-tree vlan 1`과 HQ-A1의 `show spanning-tree vlan 10`의 루트가 각자 다르다.
8. (도구) run_lab은 장비 로그를 출력에 섞지 않는다. 브라우저 콘솔에는 찍힌다. check_outputs 대조에서 로그 줄은 `show logging`으로만 확인할 수 있다.

## 참고 자료 URL

- [1] https://standards.ieee.org/ieee/802.1D/3387/
- [2] https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24062-146.html
- [3] https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swstp.html
- [4] https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swstpopt.html
- [5] https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/69980-errdisable-recovery.html
- [6] https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10586-65.html
- [7] https://1.ieee802.org/

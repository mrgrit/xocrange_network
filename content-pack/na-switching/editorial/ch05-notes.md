# 5장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 9ac01d8에서 실측했고, 마무리 시점 HEAD 3d22508에서 다시 대조했다. 두 커밋 사이에 엔진 코드(src/, web/, labs/, test/) 변경은 없다. 이 장 작업에서 content-pack/tools/는 고치지 않았다(작업 트리의 run_lab.mjs `@apply`·`@wlstate`, shoot.py `fit`는 다른 장 작업자의 변경).
- 원고의 모든 명령 블록(C5-01~C5-58)을 `examples/ch05/verify-*.txt` 네 개로 다시 넣고 `tools/check_outputs.py --events`로 대조했다. 불일치 0줄. 시뮬레이션 이벤트 목록·자세히 보기 블록도 `--events`로 함께 대조했다.
- 채점(원고 절차 끝):
  - na-05a: 13개 항목 24/24점(100%). GW1 Gi0/1.99에서 `native`를 빼면(`encapsulation dot1Q 99`) 20/24점(native 서브인터페이스, PC-LAB1 → SW-B 관리 주소 실패).
  - na-05b: 13개 항목 22/22점(100%).
  - na-05c: 20개 항목 24/24점(100%). 실습 5-6에서 일부러 HQ-A2의 `ip default-gateway`를 빼 둔 상태는 22/24점(HQ-A2 관리 주소와 기본 게이트웨이, PC20-1 → HQ-A2 관리 주소 실패). C5-56 뒤 24/24점.
- 예제 `C05-*.txt` 여덟 개를 콘솔에 붙여 넣는 순서로 run_lab에 넣어(na-05c는 PC 게이트웨이를 `@host`로 더함) na-05a 24/24, na-05b 22/22, na-05c 24/24를 확인했다. 첫 줄 `!` 주석은 오류 없이 무시된다.
- 하위 인터페이스 .20·.30·.40·.99와 물리 Gi0/1이 같은 MAC(`002e.0913.4302`)을 쓰는 것을 `show interfaces`로 확인했다(본문 5.2의 문장 근거).
- SVI가 `down down`이 되면 그 SVI의 C·L 경로가 라우팅 표에서 빠지는 것을 na-05b에서 Vlan50(포트 없는 VLAN)으로 확인했다(스크립트는 남기지 않음).
- 화면 5-1~5-10은 `tools/shoot.py na-switching 05`(지시 `manuscript/shots/ch05.json`)로 찍고 모두 열어 캡션과 맞췄다. 화면 5-10(na-05c 채점)은 대화 상자 높이 때문에 ping 4개 항목이 잘린다. 화면 5-4는 화면을 찍는 별도 실행이라 이벤트 번호가 본문과 다르다(본문 21번, 화면 5번). 두 가지 모두 캡션에 적었다.
- 도식 5-1~5-5 렌더 폭: 894, 1414, 586, 1094, 1054px. 5-3은 처음에 2820px(서브그래프를 넣자 4286px)로 넘어 세로 사슬로 다시 그렸다. 5-4는 연결선이 서브그래프 제목을 가로질러 서브그래프를 뺐다.
- 명령 해설은 Cisco 문서 [2]·[3]·[4](원고 참고 자료)와 대조했다. 하위 인터페이스의 캡슐화 → 주소 순서, `native` 키워드, `ip routing`, SVI, `no switchport`, autostate 조건이 문서와 같다.

## 고친 사실(시놉시스 대비)

- 시놉시스 5.1의 「4장 끝 상태」는 na-05c 시작 상태(층 스위치에 VLAN과 PC 포트 배정, 업링크 기본값, PC 게이트웨이 없음)를 썼다. 4장 랩을 이어 쓰지 않고 이 장에서 바로 불러올 수 있게 하려는 것이다.
- 시놉시스 열린 문제 2의 「다음 랩은 이 랩 모듈을 불러온다」와 달리 na-05c 자체는 앞 장 랩을 불러오지 않는 독립 랩이다(labs/src/na-05c-hq-svi.mjs). 이 장 원고에는 영향이 없다.
- 시놉시스 참고 자료 [2]·[3]의 문서 제목은 실제 문서 제목으로 바꿨다. 「Configure Inter VLAN Routing with the Use of an External Router」(14976-50), 「Configure Inter-VLAN Routing with Catalyst Switches」(41260-189). autostate 근거로 [4] 「Understanding and Troubleshooting the Autostate Feature in Catalyst Switches」(41141-188)를 더했다.

## 확인이 필요한 사실(실제 IOS와 다른 점)

- (2026-12-07 엔진에서 고침, engine-defects.md) 설정 모드 프롬프트: 실제 IOS는 하위 인터페이스에서 `(config-subif)#`, `interface range`에서 `(config-if-range)#`이다. NetSim은 둘 다 `(config-if)#`이다. 원고 입력 블록은 NetSim 프롬프트로 쓰고 본문과 5.7에 적었다.
- SVI autostate: 활성 포트가 없는 SVI를 NetSim은 `down down`으로 보인다. 실제 장비는 플랫폼·버전에 따라 `up down`일 수 있다[4]. 5.7에 적었다.
- (2026-12-07 엔진에서 고침, engine-defects.md) `ip routing`이 꺼진 L3 스위치의 `show ip route`: NetSim은 C·L 경로를 보인다(엔진 결함 3). 실제 IOS는 `Default gateway is ...` 형식으로 라우팅 표 대신 기본 게이트웨이를 보인다. 원고는 이 시점의 라우팅 표를 싣지 않았고 5.7에 적었다.
- L3 스위치(3560 형식)의 `ip routing` 기본값: NetSim은 꺼져 있다. Catalyst 3560/3750은 기본이 꺼짐이고 일부 최신 플랫폼(Catalyst 9000)은 기본이 켜짐이다. 원고 5.3은 「NetSim의 L3 스위치는 처음에 `ip routing`이 꺼져 있다」로만 썼다.
- SVI MAC: NetSim은 SVI마다 다른 MAC을 쓴다(na-05c HQ-D1 Vlan20 `009a.1e00.a381`, Vlan99 `009a.1e00.a384`). 실제 Catalyst는 SVI 전체가 장비 기준 MAC 하나를 함께 쓰는 경우가 많다. 원고에 SVI MAC에 기대는 문장은 넣지 않았다.
- `show ip default-gateway`(L2 스위치)가 `% Invalid input`이다. 실제 IOS에는 있는 명령이다. 원고는 `show running-config | include default-gateway`를 썼다.
- 하위 인터페이스 `show interfaces`의 `Encapsulation 802.1Q Virtual LAN, Vlan ID  30` 줄 끝에 마침표가 없다. 실제 IOS는 `Vlan ID  30.`처럼 마침표로 끝나는 것으로 알고 있다. 원고는 NetSim 출력 그대로 실었다.
- `show running-config | section interface Vlan10`은 현재 엔진에서 해당 블록을 출력한다(3장 기록 「출력 없음」과 다름). 원고는 쓰지 않았다.

## 시놉시스(chapters/05-inter-vlan.md)와 달라진 점

- 실습 세 개를 여섯 개로 나눴다. 5-1 게이트웨이가 없는 VLAN 사이 ping(5.1, na-05c 시작 상태, 시뮬레이션 모드), 5-2 router-on-a-stick(5.2, na-05a), 5-3 L3 스위치 SVI(5.3, na-05b), 5-4 라우티드 업링크와 기본 경로(5.4, na-05b 이어서), 5-5 시뮬레이션으로 경로 비교(5.5, 앞 두 랩의 끝 상태), 5-6 본사 게이트웨이 SVI(5.6, na-05c).
- 5.3의 「`ip routing` 없이 ping 실패」와 autostate는 SVI를 먼저 만들고(C5-26) FLOOR1 트렁크를 연 뒤 ping하는 순서로 보였다. `ip routing`은 C5-29에서 넣는다. 정답(labs)의 순서와 다르지만 결과는 같다.
- 5.5는 시놉시스의 「VLAN 10 → 20」 대신 각 랩의 실제 VLAN으로 비교했다(na-05a 40 → 30, 30 → 20, na-05b 20 → 10, 20 → 100). 이벤트 수와 지나는 장비를 표 5-6으로 정리했다(10/4, 14/6, 10/4, 8/3).
- 실습 5-6에 장애 실습을 넣었다. HQ-A2의 `ip default-gateway`를 빼고 진행해 PC20-1 → HQ-A2 관리 주소 ping 실패를 보고(C5-53), 원인을 찾아(C5-55) 고친다(C5-56). 시놉시스 「엔진」 줄의 검증 변형 중 하나이다.
- 열린 문제 1(기본 경로와 라우팅 표): 랩을 바꾸지 않았으므로 「따라 입력, NB 1장에서 설명」으로 썼다. `S*`, `C`, `L` 코드와 `Gateway of last resort`만 읽는다.
- 열린 문제 3(VLAN 40 SVI): 트렁크로만 허용된 VLAN 40의 SVI가 up인 것을 실측했고, Cisco 문서 [4]의 autostate 조건(STP 전달 상태의 포트, 트렁크 포함)과 같다. 실제 장비와 같은 동작으로 보고 본문 표 5-3에 썼다.
- 확인 문제는 시놉시스 후보 다섯 개(1번은 native VLAN 관리 SVI의 게이트웨이까지 넓힘)에 6번(층 스위치 기본 게이트웨이 누락을 시뮬레이션 결정 문장으로 찾기)을 더했다.

## 발견한 엔진 결함(재현 방법)

2026-12-07: 1~4 모두 엔진에서 고쳤다(engine-defects.md D-13·D-14·D-02·D-01). 원고 입력 블록의 하위 인터페이스 프롬프트를 `(config-subif)#`, `interface range` 프롬프트를 `(config-if-range)#`로 바꿨다(23줄). C5-03은 이벤트 3개(1 생성, 2 HQ-A1 ARP 버림, 3 PC10-1 ICMP 버림)로 다시 쓰고 화면 5-2를 3번 이벤트로 다시 찍었다(verify-na-05c-gw.txt에 `@sim show 2`·`@sim show 3` 추가). 5.7의 프롬프트·`show ip route`·ARP 이벤트 항목은 지웠다. `show ip default-gateway`(확인 사항)는 보류(B-21).


1. 플러딩할 포트가 없는 ARP 요청이 시뮬레이션 이벤트로 남지 않는다. PC가 ARP를 내보내 스위치에 닿는 이벤트도 없고 PC의 `ICMP 버림` 한 줄만 남는다.
   - 재현: `node content-pack/tools/run_lab.mjs na-05c-hq-svi <스크립트>`에 `@host PC10-1 10.20.10.21/24 10.20.10.1`, `@PC10-1`, `@sim on`, `ping -n 1 10.20.20.21`, `@sim list`. 이벤트 1개(`ICMP 버림`)뿐이다. PC → HQ-A1 ARP 플러딩 이벤트와 HQ-A1에서 버려지는 이벤트가 있어야 한다. 원고 실습 5-1(C5-03)과 5.7은 현재 동작대로 썼다. 고치면 C5-03과 화면 5-2를 다시 실측한다.
2. 라우터가 다음 홉 ARP를 시작하는 순간의 이벤트에 종류가 비어 있다(`ICMP ` 뒤 공란).
   - 재현: na-05a에서 `@solution`, `@PC-STAFF1`, `@sim on`, `ping -n 1 10.20.40.31`, `@sim list`. 9번 이벤트(SW-A → GW1)의 종류가 `ICMP`만 있고 `전달`·`수신` 같은 결정이 없다. 원고 실습 5-5는 이 줄을 싣지 않고 이벤트 수만 센다.
3. `ip routing`이 꺼진 L3 스위치의 `show ip route`가 SVI의 C·L 경로를 보인다(`show running-config | include ip routing`은 빈 출력).
   - 재현: `examples/ch05/verify-na-05b.txt`의 C5-26까지 넣은 뒤 CORE1에서 `show ip route`. `10.20.10.0/24`·`10.20.20.0/24`·`10.20.100.0/24`의 C·L 여섯 줄이 나온다. 같은 시점 PC-ENG → PC-SALES ping은 실패한다(C5-27). 전달 동작은 맞고 표시만 실제 IOS와 다르다.
4. (경미) 하위 인터페이스와 `interface range` 설정 모드 프롬프트가 `(config-if)#`이다. 위 「확인이 필요한 사실」 첫 항목.

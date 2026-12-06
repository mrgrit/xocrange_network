# 9장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 f54eb5b(마감 때 레포 HEAD). 엔진 코드(src, web, labs, test)는 be1550c 뒤로 바뀌지 않았다(`git log -1 -- src web labs test` → be1550c). 작업 중 엔진 코드는 고치지 않았다.
- content-pack/tools 변경:
  - `run_lab.mjs`: 전화기 지시어 `@phone 장비`(전화기 창 상태 칸), `@call 장비 번호`(`placeCall` 결과 줄), `@hangup 장비`를 더했다. 이 변경은 다른 장 작업자의 f54eb5b 커밋에 함께 들어갔다.
  - `shoot.py`(작업 트리, 커밋 안 됨): 지시 키 `calls`(pre 뒤 `placeCall`, 망 재계산 없음), `dial`(전화기 창 번호 칸 입력 뒤 「통화」), `preQuiet`(pre 단계 뒤 `net.changed()` 생략)를 더했다. 세 키가 없는 지시 파일은 이전과 같이 동작한다. `preQuiet`는 화면 9-8의 MAC 주소 표를 run_lab 결과(C9-33, 항목 4개)와 맞추려고 넣었다. 이전에는 pre 뒤 망 재계산이 전화기 등록 교환을 다시 돌려 항목이 6개 찍혔다.
- 원고의 명령 블록(C9-01~C9-48, 명령 ID 48개. C9-06·C9-08·C9-13·C9-15·C9-19·C9-23은 설정만 넣어 출력 블록 없음)을 `examples/ch09/verify-nb-09a.txt`·`verify-nb-09b.txt`로 넣고 `tools/check_outputs.py nb-routing 09 --script …`를 스크립트마다 따로 돌렸다. 두 스크립트 모두 불일치 0.
- check_outputs는 16진 12자리 이상이 든 줄을 건너뛴다. 이 장에는 그런 줄이 많다(CDP `SEP…`, `%IPPHONE` 로그, 바인딩 MAC, `show ephone` 줄). 저장한 실행 출력과 원고 출력 블록 전체(건너뛰는 줄 포함 261줄)를 따로 문자열 대조해 모두 있음을 확인했다.
- 전화기 창의 값(표 9-2, 9-6, 9-9와 본문 목록)과 통화 결과(표 9-7, 9.6 본문)는 `@phone`·`@call` 출력에서 옮겼다. 표 9-8(시뮬레이션 이벤트)은 `@sim list` 출력에서 옮겼다. 표는 check_outputs가 대조하지 않으므로 손으로 대조했다.
- 확인 문제 4번(`max-ephones 2` → `Max 2, Registered 2, …`, Phone3 「ephone 수 초과 (max-ephones)」)과 표 9-5의 `ephone-dn 4` 거절 문구는 별도 스크립트로 실측했다(examples/ch09/README.md 끝 문단).
- 채점: 예제 파일만 시작 상태에 넣고 `@grade`. nb-09a 18항목 0/26 → 26/26, nb-09b 18항목 8/26 → 26/26(모두 100%). 검증 스크립트 끝의 `@grade`도 같다.
- 화면 9-1~9-13은 `tools/shoot.py nb-routing 09`(지시 `manuscript/shots/ch09.json`)로 찍고 모두 열어 원고와 대조했다. 폭: 콘솔·전화기 창 1720px(09-01~09-04, 09-06~09-08, 09-12), 09-05 2200px(`show ephone registered`의 긴 줄 때문에 창을 넓힘), 채점 대화 상자 1520px(09-11, 09-13), 이벤트 상세 798px(09-09, 09-10). 화면 9-11은 18항목 가운데 16항목까지 보여 캡션에 적었다. 화면 9-10의 출발 포트(49244)는 run_lab 실행(49231)과 다르므로 본문은 포트 번호를 「실행할 때마다 다르다」로만 적었다.
- 도식 9-1~9-6을 렌더해 폭을 확인했다(728, 798, 896, 1412, 836, 1156px). 처음 그림 9-2(2770px), 9-4(2312px), 9-6(2172px → 1838px)이 1550px을 넘어 9-2는 TB 배치, 9-4는 하위 그래프 두 개, 9-6은 상자 네 개 사슬로 바꿨다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지 줄 제외)을 돌려 「바로」 2곳, 「것이다.」 5곳, 「이 장은」, 「위와 같다」, 비교 아닌 「처럼」 1곳을 고쳤다. 남긴 것: 표를 가리키는 「표 9-3처럼 읽는다」·「표 9-6처럼 바뀌었다」, 비교의 「~와 같다」(C9-19 상태와 같음, nb-09a와 같음), 「전화기를 바꿔도 번호는 그대로 쓸 수 있고」, UI 문구 인용(「내선 번호가 없습니다」), HTML 주석의 `!`, 목록·설명에 필요한 「~고,」 연결.
- DOCX: `tools/build_docx.py nb-routing 09` → `docx/ch09-voip.docx`.

## 대조한 근거(실제 장비 동작)

- PoE 802.3af 15.4W, 802.3at 30W, PSE·PD, 검출 뒤 급전: IEEE 802.3 WG([1]).
- 802.1Q 태그의 PCP 3비트(CoS): IEEE 802.1Q([2]). NA 4.2와 같은 설명.
- DHCP 옵션 66(TFTP 서버 이름): RFC 2132([3]). 옵션 150은 Cisco 사설 옵션(TFTP 서버 IPv4 주소 목록)이다.
- TFTP UDP 69: RFC 1350([4]). RTP: RFC 3550([5]).
- 음성 VLAN, CDP로 음성 VLAN 알림, `mls qos trust device cisco-phone`: Cisco Catalyst 음성 VLAN 설정 안내서([7], NA 4.7 D-09가 인용한 문서).
- CME `telephony-service`, `ephone-dn`, `ephone`, `auto assign`, `ip source-address`, `create cnf-files`, `%IPPHONE-6-REGISTER`: Cisco CME 문서 목록([6]). 이번 작업에서 문서를 새로 열어 보지 않았고 엔진 출력과 일반 지식으로 썼다(아래 확인 필요).

## 확인이 필요한 사실

- Cisco IP Phone 7960의 PoE 방식과 `show power inline` 표시. 7960은 802.3af 이전의 Cisco 사전 표준 PoE를 쓰는 모델이라 실제 장비는 `Class`가 `n/a`이고 전력이 6.3W 부근으로 나올 수 있다. NetSim 값(6.3W, Class n/a, Max 15.4)이 실제와 맞는지 장비에서 확인한다.
- 실제 `show cdp neighbors detail`에서 전화기 묶음의 `Native VLAN`·`Voice VLAN`(또는 `VTP Management Domain`, `Power drawn`, `Power request` 등) 줄 구성. NetSim은 `Native VLAN: 10`, `Voice VLAN: 50` 두 줄이다.
- `show cdp neighbors`의 전화기 Capability 표시(`H P M`)와 머리줄 Capability Codes. 최근 IOS는 머리줄에 `D - Remote, C - CVTA, M - Two-port Mac Relay`를 더 보인다.
- `show vlan brief`에서 음성 VLAN 포트가 음성 VLAN 줄에 나오는지(NA 4.7 D-09와 같은 미확인 사항).
- CME에서 `auto assign`이 이미 등록된(단추 없는) 전화기에 나중에 만든 `ephone-dn`을 붙여 주는지. NetSim은 붙인다. 원고는 이 차이를 피하려고 `ip source-address`를 맨 끝에 넣는 순서로 썼다.
- `show telephony-service`의 기본값 줄 구성과 버전 표기(NetSim `Version 8.6`).
- `show call active voice brief`의 call leg 줄 형식(NetSim `1000 : 1 0ms.1 +0 pid:20001 Answer 1001 active`).
- `auto qos voip cisco-phone`이 넣는 줄 구성(원고는 「신뢰 설정과 대기열·대역폭 설정을 함께 넣는다」로만 적었다).

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스의 채점 설명이 음성 VLAN을 100으로 적었으나 랩과 SERIES.md 5절은 VLAN 50 `VOICE` `10.20.50.0/24`이다. 원고는 50을 썼다.
- 시놉시스는 「시뮬레이션 모드에 전화기 등록 교환이 보이지 않는다」고 예상했으나 실측은 TFTP를 UDP 69, SCCP를 TCP 2000 SYN 이벤트로 기록한다. 9.6에 표 9-8과 화면 9-10으로 실었고, 파일 내용·SCCP 메시지가 없다는 점을 9.8에 적었다.
- 데이터 풀을 `network` 먼저 넣으면 PC가 게이트웨이 `0.0.0.0` 임대를 먼저 받는다(NB 4.3의 일찍 받은 임대). 원고와 예제는 옵션 줄을 먼저 넣고 그 이유를 C9-15 아래에 적었다. 실행 중 설정은 `network`를 먼저 보인다(C9-17).
- `show ephone`은 등록된 전화기가 없으면 빈 출력이다. 시작 상태 확인은 `show ephone summary`(C9-36)로 바꿨다.

## 실제 장비와 다른 점(원고 9.8에 반영)

- 음성(RTP) 없음, 통화 시간·패킷 수 0.
- CoS 신뢰·`mls qos`·`auto qos`가 대기열에 영향 없음.
- TFTP·SCCP가 포트 이벤트로만 기록됨, 망이 바뀔 때마다 모든 전화기의 4·5단계를 다시 돔.
- 전화기가 다시 시작하지 않아도 새 VLAN·옵션 150을 받음(9.4 「실제 장비에서는」 상자).
- `show vlan brief` 음성 VLAN 줄 빈칸(D-09), CDP `Holdtme` 고정, Capability 코드 일부 없음.
- 전원 없는 전화기 창에 음성 VLAN 값이 나옴.
- `show ephone-dn summary` 통화 중 `IDLE`, `show mac address-table` 필터 무시, `show running-config interface` 바이트 수 고정, 이벤트 상세의 플러딩 포트 표시. (2026-12-07 `show mac address-table` 필터는 고침, D-44. 9.8 항목 지움)

## 엔진 결함(재현 방법)

재현은 레포 루트에서 `node content-pack/tools/run_lab.mjs <랩 ID> <스크립트>`로 한다. 아래 스크립트는 모두 `nb-09a-voip-cucme`에서 2026-12-07에 돌려 확인했다.

- D1. `show mac address-table interface <포트>`와 `show mac address-table vlan <번호>`가 필터를 무시하고 전체 표를 보인다.

  ```
  @solution
  @SW1
  enable
  clear mac address-table dynamic
  @PC1
  ping 10.20.10.1
  @SW1
  enable
  show mac address-table interface FastEthernet0/2
  show mac address-table vlan 50
  ```

  결과: 두 명령 모두 `10 00ca.d318.5c01 Fa0/1`, `10 00ea.c7a9.e501 Gi0/1`을 보인다(Fa0/2·VLAN 50 항목이 아님). NA 9장(na-09a)에서도 같은 증상이 있다.
- D2. 통화 중에도 `show ephone-dn summary`의 `ST`가 `IDLE`이다. `show ephone registered`는 `CONNECTED`를 보인다(C9-30).

  ```
  @solution
  @call Phone1 1002
  @CME
  enable
  show ephone-dn summary
  ```

  결과: `ephone-dn 1 IDLE`, `ephone-dn 2 IDLE`. 실제 CME는 통화 중인 회선을 `CONNECTED` 등으로 보인다.
- D3. `show running-config interface <포트>`의 `Current configuration :` 바이트 수가 늘 120이다.

  ```
  @solution
  @SW1
  enable
  show running-config interface FastEthernet0/4
  show running-config interface GigabitEthernet0/1
  ```

  결과: 줄 수가 다른 두 포트 모두 `Current configuration : 120 bytes`.
- D4. 시뮬레이션 이벤트 상세의 플러딩 포트 목록이 `(Gi0/1, PC)`이다. 실제 출력 포트는 Gi0/1과 Fa0/1이고, `PC`는 Phone1 안의 포트 이름으로 보인다. 재현: `verify-nb-09a.txt` C9-34(`@sim on`, PC2 `ipconfig /release`·`/renew`, `@sim show 2`). 결과 마지막 줄 `1. 브로드캐스트 → VLAN 10의 다른 포트로 플러딩 (Gi0/1, PC)`.
- D5. 같은 이벤트 목록에서 CME가 전화기에 보내는 TFTP·TCP 응답 이벤트가 불완전하다. SW1을 지나는 줄(17·23·29번 등)은 종류 칸의 동작이 비어 있고(`UDP `), 전화기가 받는 줄(18·24·30번 등)은 이전 장비가 `-`이다. 상세 화면의 장비 표시가 `CME Gi0/0 → SW1 Switch`처럼 전화기 쪽 포트 이름이 섞이는 경우도 있었다. 재현: D4와 같은 스크립트에서 `@sim list`.
- D6. PC 하나의 DHCP 갱신에도 세 전화기의 TFTP·SCCP 교환 36개 이벤트가 함께 기록된다. 망 변경(`net.changed()`)마다 모든 전화기의 등록을 처음부터 다시 확인하기 때문이다. 실제 전화기는 등록 뒤 TCP 연결을 유지하고 keepalive를 보낸다. 재현: D4와 같다(48개 가운데 13~48번).
- D7. 전원 없는 전화기의 창에 「음성 VLAN: 50」이 나온다(스위치 포트 설정 값). 재현(랩 `nb-09b-phone-registration-ts`): `@phone Phone1` → `상태: 등록 안 됨 (전원 없음)`, `음성 VLAN: 50`, `전원: 없음`.
- D8. 전화기가 임대를 갱신하지 않고도 풀의 현재 옵션 150을 읽는다. 재현: `verify-nb-09b.txt` C9-46(VOICE 풀 `option 150 ip 10.20.50.1`만 바꾸면 세 전화기가 즉시 `REGISTERED`). 실제 전화기는 다시 시작하거나 임대를 갱신해야 새 옵션을 받는다.
- D9. `show cdp neighbors`의 `Holdtme`이 전화기 163, 라우터 171로 고정이고, 머리줄 Capability Codes에 전화기 줄이 쓰는 `M`이 없다. 재현: `verify-nb-09a.txt` C9-04.
- D10. `show ephone`이 등록된 전화기가 없을 때 아무 줄도 보이지 않는다(실제 CME도 등록 전 ephone이 없으면 비슷할 수 있으나 `Max`·`Registered` 요약이 없다). 재현: 시작 상태 `@CME`, `enable`, `show ephone`.
- D11. NA 4.7 D-09와 같다: `show vlan brief`에 음성 VLAN 줄이 비어 있다. 실제 장비 표시는 확인하지 못했다. Voice VLAN은 `show interfaces switchport`로 확인한다. 재현: `verify-nb-09a.txt` C9-10.
- D12(동작 차이, 확인 필요). `auto assign`이 이미 등록되어 단추가 없는 전화기에 나중에 만든 `ephone-dn`을 붙인다. `ip source-address`를 `ephone-dn`보다 먼저 넣으면 전화기가 번호 없이 등록했다가 번호를 받는다. 원고는 `ip source-address`를 맨 끝에 넣는 순서로 이 경우를 피했다.

2026-12-07: D1은 엔진에서 고쳤다(engine-defects.md D-44). 원고 C9-33은 전체 표를 읽으므로 출력은 그대로이고 9.8의 필터 항목만 지웠다. D2·D10 보류(B-43), D3 보류(B-40), D4·D5 보류(B-44), D6·D8 보류(B-45), D7·D9·D12 보류(B-46), D11은 NA D-09와 같아 보류.

## 시놉시스와 달라진 점

- 9.4: 시놉시스는 CDP를 끄는 시험을 9.2(CDP 소개)에 두었다. DHCP 풀이 있어야 전화기가 데이터 대역 주소를 받는 결과가 보이므로 풀을 만든 뒤(C9-19~C9-22)로 옮겼다.
- 9.1 → 9.6: 시놉시스는 같은 포트의 두 VLAN을 9.1에서 MAC 주소 표로 보이게 했다. 설정 전에는 두 VLAN이 없으므로 9.1은 설정 전 상태(전화기 창, C9-01~C9-02)만 보이고, MAC 주소 표(C9-31~C9-33)와 태그 비교(C9-34)는 통화 시험 뒤로 옮겼다. 통화가 있어야 Phone2의 MAC도 VLAN 50에 실린다.
- 9.5: `telephony-service`의 줄 순서를 상한·자동 배정 → `ephone-dn` → `ip source-address`·`create cnf-files`로 정했다(D12). 중간 상태 「설정 파일에 CUCME 주소 없음」(C9-24)을 보이는 단계가 생겼다.
- 실습 9-2: 시놉시스 「하는 일」의 수정 순서(옵션 150 → 전원 → CDP)를 등록 단계 순서(전원 → CDP → 옵션 150)로 바꿨다. 아래 단계부터 고치면 앞의 두 전화기가 고친 뒤 다음 단계에서 다시 멈추는 모습이 보이고, 마지막 옵션 150 수정에서 세 대가 함께 등록한다. 옵션 150부터 고치는 경우는 본문 끝 문단과 확인 문제 6번에 결과(Phone3만 등록, 1001)를 적었다.
- 시작 상태 확인을 `show ephone`에서 `show ephone summary`로 바꿨다(D10). 시놉시스의 `show ephone unregistered`는 쓰지 않았다(전화기 창 상태 칸이 멈춘 이유를 직접 보인다).
- 분량: 도식 6개, 화면 13개, 표 10개(표 9-1~9-10), 확인 문제 6개.
- 장 끝 줄: 실습 토폴로지가 누리마켓 n2와 따로이므로 「이 장의 끝 상태(nb-09a 정답 …)와 그 설정 순서가 10장 종합 구축의 출발점이다.」로 썼다.

# 7장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 머리의 커밋은 3bd3aba(실측 시작 시점). 마감 때 레포 HEAD는 701d335(NB 6장 원고 커밋)이다. 3bd3aba 이후 src·web·labs·test에는 변경이 없다(`git diff --stat 3bd3aba HEAD -- src web labs test content-pack/tools` 빈 결과). 작업 트리의 `content-pack/tools/run_lab.mjs`에는 이 장에서 더한 `@reopen` 지시(아래)와 다른 장 작업자가 더한 `@phone`·`@call`·`@hangup` 지시가 커밋되지 않은 채 있다. 마감 때 check_outputs와 채점을 이 작업 트리에서 다시 돌려 같은 결과를 얻었다. 엔진 코드는 고치지 않았다.
- 도구 변경: `content-pack/tools/run_lab.mjs`에 `@reopen` 지시를 더했다. 「저장」으로 받은 JSON을 「열기」로 다시 연 것과 같게 `net.load(net.toJSON())`을 부른다(`web/ui/app.js`의 열기와 같은 경로). 기존 지시의 동작은 바꾸지 않았다. 7.4의 동점 규칙(C7-18)을 재현하는 데 쓴다.
- 원고의 명령 블록(C7-01~C7-62)을 `examples/ch07/verify-nb-07a.txt`(C7-01~C7-36)·`verify-nb-07b.txt`(C7-37~C7-62)로 넣고 `tools/check_outputs.py nb-routing 07 --script ...`를 스크립트마다 한 번씩 돌렸다. 두 스크립트 모두 불일치 0. verify-nb-07a에 `--events`를 붙여도 불일치 0(원고의 이벤트 상세 블록은 nb-07a 4번 이벤트 하나). 표 7-3(이벤트 목록)은 `--keep` 출력의 `@sim list`와 눈으로 맞췄다.
- 채점: 원고 절차를 끝까지 따라 하면 nb-07a 11항목 18/18, nb-07b 18항목 30/30(모두 100%). 예제 파일 네 개와 PC1·PC2 게이트웨이 화면 값만 넣어도 같은 점수가 나온다.
- 화면 7-1~7-9는 `tools/shoot.py nb-routing 07`(지시 `manuscript/shots/ch07.json`)로 찍고 하나씩 열어 원고 출력·캡션과 대조했다. 화면 7-1은 페이지 전체(2368px), 나머지는 장비 창·상세 창·채점 창이다. shoot.py의 `apply`·`solution`은 망을 내보낸 뒤 다시 불러오므로 HSRP를 apply로 넣으면 C7-18(다시 연 뒤 GW-B Active)의 상태가 된다. 화면 7-2·7-3은 GW-A가 Active인 상태가 필요해 HSRP 줄을 `pre`(콘솔 명령)로 넣었다. 화면 7-4는 이 성질을 써서 C7-18 시점을 찍었다. 화면 7-9는 대화 상자 높이 때문에 마지막 두 항목(guest-still, guest-inet)이 잘려 캡션에 적었다.
- 도식 7-1~7-6을 렌더해 폭을 PIL로 확인했다(870, 980, 1520, 1176, 1394, 1526px). 처음 그린 도식 7-5가 3028px이라 세로 한 줄 그래프로 다시 그렸다. 도식 7-3은 두 부분 그래프의 순서가 뒤집혀 나와 `S1 ~~~ S2`로 순서를 고정했다. 도식 7-2와 7-3은 원고 등장 순서에 맞춰 번호를 바꿨다.
- 원고 8절 점검(MANUSCRIPT-STYLE 8절 grep 두 줄, 코드 블록·이미지·주석 줄 제외)으로 「그대로」 6곳, 「바로」 2곳, 「와 같다」 2곳, 「처럼」·「이 장에서는」 각 1곳, 연결 어미 뒤 쉼표 12곳을 고쳤다. 남긴 것 없음.
- DOCX: `tools/build_docx.py nb-routing 07` → `docx/ch07-hsrp.docx`.

## 대조한 근거(실제 장비 동작)

- HSRP 상태(Initial·Learn·Listen·Speak·Standby·Active), hello·hold 기본 3초·10초, UDP 1985, 우선순위 기본 100과 동점 시 IP 주소가 큰 쪽, preempt, 버전 1 가상 MAC `0000.0c07.acXX`, 224.0.0.2: RFC 2281(참고 자료 [1]).
- VRRP의 존재와 표준 여부: RFC 5798([2]).
- 버전 2의 그룹 범위 0~4095, 가상 MAC `0000.0c9f.fXXX`, 224.0.0.102, 기본 버전 1, `standby track`의 기본 감소값 10, 새 Active의 gratuitous ARP: Cisco IOS FHRP 구성 안내의 알려진 내용. 아래 「확인이 필요한 사실」 참조.

## 확인이 필요한 사실

- Cisco 문서 URL은 4장 작업 때 403이 나와 확인하지 못했으므로 참고 자료에 넣지 않았다. Cisco IOS First Hop Redundancy Protocols 구성 안내(HSRP 버전 2, `standby track`, `show standby`)를 마감 전에 확인해 참고 자료에 더한다.
- 우선순위가 같고 preempt가 있을 때 실주소가 큰 라우터가 Active를 가져오는지: RFC 2281은 우선순위가 같으면 IP 주소로 비교한다고 적는다. 시뮬레이터는 preempt가 있어도 우선순위가 엄격히 높을 때만 가져온다(src/engine/l3.js computeFhrp). 원고는 이 경우를 다루지 않았다(실습의 preempt는 모두 우선순위가 다르다).
- 인터페이스 실주소와 같은 가상 IP를 IOS가 받아들이는지(시뮬레이터는 경고 없이 받는다, 아래 D5). 원고 7.7에는 「대역 안의 비어 있는 주소를 쓴다」로만 적었다.
- 7.1의 Windows 「여러 게이트웨이와 TCP 재전송 실패에 기댄 전환」(dead gateway detection)은 일반적인 Windows 동작으로 적었다.
- 7.6 「실제 장비에서는」 상자: 실주소를 바꾼 뒤에도 PC의 ARP 캐시가 남아 있는 동안 통신이 이어질 수 있다는 설명은 IOS가 자기 인터페이스 MAC으로 온 프레임을 라우팅한다는 일반 동작에 기댄 것이다.

## 고친 사실·시놉시스와 달라진 점

- 그룹 번호: 시놉시스의 그룹 60을 랩에 맞춰 10으로 썼다(nb-07a 과제 「그룹 10(VLAN 번호와 같게)」). 가상 MAC도 `0000.0c9f.f00a`로 썼다. 확인 문제 1은 그룹 25(`ac19`·`f019`)로 냈다.
- 동점 규칙: 설정을 하나씩 넣으면 먼저 Active가 된 쪽이 남아 실주소 비교가 보이지 않는다. 「저장」→「열기」로 두 장비가 함께 켜진 상태를 만들어(C7-18, `@reopen`) 실주소가 큰 GW-B가 Active가 되는 것을 보이고, 이어서 우선순위만 올렸을 때(C7-19)와 preempt를 넣었을 때(C7-20)를 비교했다.
- 실습 7-1은 7.2~7.5에 걸쳐 「(이어서)」로 이어 갔다. 7.1의 「직접 확인」도 같은 랩(nb-07a)을 쓴다.
- 7.4에 시놉시스에 없던 「LAN 인터페이스 장애 뒤 돌아오는 길」 관찰(C7-24·C7-25)을 넣었다. GW-A Gi0/0을 내리면 HSRP는 GW-B로 넘어가지만 UP의 정적 경로가 GW-A를 가리켜 ping이 실패한다. HSRP가 첫 홉만 이중화한다는 점을 보이고, 7.6에서 OSPF가 돌아오는 길을 바꾸는 것과 대비했다.
- 주소 이전 순서: 시놉시스는 「가상 IP 먼저 준비 → 실주소 변경」이었다. 가상 IP를 먼저 `HQ-D2`에 준비하면 `HQ-D1` SVI의 `.1`과 겹친다(D6). `HQ-D1`에 먼저 가상 IP `.1`을 넣으면 실주소와 같아진다(D5). 그래서 표 7-8로 세 순서를 비교하고 「`HQ-D1`의 같은 인터페이스 모드에서 실주소 변경과 HSRP 줄을 이어서 넣은 뒤 `HQ-D2`」를 권하는 순서로 썼다. (나)의 끊김은 C7-42·C7-43으로 실측해 보였다.
- 루트 배치: NA 6장 표 6-8은 VLAN 10·20·99를 `HQ-D1`, 30·40을 `HQ-D2`의 루트로 둔다. nb-07b 랩(nb-06c 정답에서 이어짐)은 10·30·99가 `HQ-D1`, 20·40이 `HQ-D2`이다. 원고는 랩을 따르고 7.6 본문에 차이를 적었다. 랩에는 분배 스위치 사이 링크가 없어 어긋남의 영향은 확인 문제 5로만 다뤘다.
- 7.6에 시놉시스에 없던 `HQ-D1` 하향 트렁크 장애(C7-57~C7-61)를 넣었다. 4장 4.6 C4-37(게이트웨이 장비가 멈춘 VLAN의 PC가 밖으로 못 나감)이 해결되는 것을 보이고 채점 항목 fo-d1-down의 근거로 썼다.
- 표 번호: 표 7-1 주소, 7-2 버전, 7-3 이벤트 목록, 7-4 설정 명령, 7-5 brief 칸, 7-6 상태, 7-7 누리마켓 계획, 7-8 이전 순서.

## 실제 장비와 다른 점(원고 7.7과 「실제 장비에서는」 상자에 반영)

- 넘김이 즉시 일어나고 hold time이 없다.
- `show standby`의 타이머 줄이 고정이고, timers·authentication·name은 저장만 된다. Local virtual MAC, Next hello, Standby 우선순위·만료, Group name 줄이 없다. (2026-12-07 timers·name 반영, Local virtual MAC·Group name 줄 추가, D-42)
- 상태는 Init·Listen·Standby·Active만. `%HSRP-5-STATECHANGE` 로그 없음. `debug standby`는 한 줄만. (2026-12-07 STATECHANGE 로그 고침, D-40)
- 시뮬레이션 모드에 hello·gratuitous ARP가 없다.
- 버전이 달라도 한 그룹으로 묶인다. (2026-12-07 고침, engine-defects.md D-41).
- 가상 IP 중복·실주소와 같은 가상 IP에 경고가 없다.
- PC ARP 표에 Active 실주소 항목이 생기고, 인터페이스 주소를 바꾸면 PC ARP 항목이 즉시 지워진다.

## 엔진 결함(재현 방법)

재현 스크립트는 `node content-pack/tools/run_lab.mjs <랩> <스크립트>` 형식이다. 701d335 작업 트리에서 다시 확인했다.

D1. 넘김 때 시뮬레이션 이벤트가 0개이고 스위치 MAC 표가 고쳐지지 않는다. 실제 장비는 새 Active가 가상 MAC을 출발지로 gratuitous ARP를 보내 스위치가 가상 MAC을 새 포트로 배운다. 시뮬레이터는 MAC 표에 `0000.0c9f.f00a`가 옛 Active 쪽(Gi0/1)으로 남는다. 다음 프레임의 전달 결정은 새 Active 쪽(Gi0/2)으로 간다.

```
# nb-07a-hsrp
@solution
@host PC1 10.20.10.11/24 10.20.10.1
@PC1
ping 10.20.100.10
@sim on
@sim clear
@GW-A
enable
configure terminal
interface GigabitEthernet0/1
shutdown
end
@sim list
@SW-LAN
enable
show mac address-table
```

결과: `시뮬레이션 이벤트 0개`, `1    0000.0c9f.f00a    DYNAMIC     Gi0/1`.

D2. HSRP 상태 변화 로그가 없다. 위 스크립트 끝에 `@GW-A` / `show logging`을 더하면 `%LINK-5-CHANGED`·`%LINEPROTO-5-UPDOWN` 두 줄만 있다. 실제 장비는 `%HSRP-5-STATECHANGE: GigabitEthernet0/0 Grp 10 state Active -> Speak` 같은 줄을 남긴다. `debug standby`는 `STANDBY debugging is on`만 찍고 이후 아무것도 내지 않는다.

D3. 버전이 다른 두 장비가 한 그룹이 된다.

```
# nb-07a-hsrp
@GW-A
enable
configure terminal
interface GigabitEthernet0/0
standby version 2
standby 10 ip 10.20.10.1
end
@GW-B
enable
configure terminal
interface GigabitEthernet0/0
standby 10 ip 10.20.10.1
end
show standby
@GW-A
show standby brief
```

결과: GW-B `State is Standby`, `Active virtual MAC address is 0000.0c07.ac0a`(버전 1), GW-A brief의 Standby 칸 `10.20.10.3`. 실제 장비는 버전 1·2 hello를 서로 받지 못해 둘 다 Active가 된다.

D4. timers·name이 저장만 되고 출력에 반영되지 않는다(아래 D5 스크립트의 `show standby`에 `Hello time 3 sec, hold time 10 sec`, Group name 줄 없음).

D5. 인터페이스 실주소와 같은 가상 IP를 경고 없이 받는다.

```
# nb-07a-hsrp
@GW-A
enable
configure terminal
interface GigabitEthernet0/0
standby version 2
standby 10 ip 10.20.10.2
standby 10 timers 1 3
standby 10 name SALES
end
show standby brief
show standby
```

결과: `Gi0/0       10   100   Active   local           unknown         10.20.10.2`, 오류 메시지 없음. nb-07b의 `HQ-D1` Vlan10(실주소 `.1`)에 `standby 10 ip 10.20.10.1`을 넣어도 같다.

D6. 같은 대역에서 한 장비의 SVI 실주소와 다른 장비의 가상 IP가 같아도 충돌 로그가 없고 통신도 된다. nb-07b 시작 상태에서 `HQ-D2` `interface vlan 10` / `standby version 2` / `standby 10 ip 10.20.10.1`을 넣으면 `HQ-D2`가 `Active local unknown`이 되고 `HQ-D1` SVI는 `.1` 그대로이며 `show logging`에 충돌 메시지가 없고 PC-10 → INET ping이 성공한다(4개 중 2개, 앞의 둘은 ARP 대기). 실제 장비는 `%IP-4-DUPADDR` 또는 HSRP 주소 충돌 메시지가 나올 것으로 본다(확인 필요).

D7. PC가 가상 IP로 ping하면 PC의 ARP 표에 Active 라우터 실주소 항목(`10.20.10.2  0066.f820.c601`)이 생긴다(원고 C7-13). 라우터가 응답을 보낼 때 ARP를 해석하는 쪽에서 상대 ARP 표에도 역방향 항목을 넣는 동작으로 보인다(src/engine/forward.js resolve 부근). 실제 PC는 이 항목을 갖지 않는다.

D8. 인터페이스 주소를 바꾸면 그 주소에 대한 PC의 ARP 항목이 즉시 지워진다(원고 C7-43 `No ARP Entries Found`). 실제 PC는 캐시가 만료될 때까지 갖고 있다.

D9. 우선순위가 같을 때 설정 순서에 따라 결과가 다르다. 하나씩 넣으면 먼저 Active가 된 쪽이 남고(C7-11), 「저장」→「열기」 뒤에는 실주소가 큰 쪽이 Active가 된다(C7-18). preempt가 있고 우선순위가 같으면 실주소가 커도 가져오지 않는다. 원고는 두 경우를 그대로 설명했다.

D10. 사소한 것: 시뮬레이션 1번 이벤트(ICMP 생성) 상세에 ARP를 하기 전인데 목적지 MAC이 `0000.0c9f.f00a`로 나온다. `show running-config interface Vlan10`의 `Current configuration : 120 bytes`는 내용과 상관없이 같은 값이다(원고 C7-62 출력에서 이 줄을 뺐다). `show spanning-tree summary`·`show spanning-tree root`는 받아들이지 않는다(원고에서 쓰지 않고 `show spanning-tree vlan N | include root`를 썼다).

2026-12-07: D2·D3·D4와 D10의 `show spanning-tree summary`는 엔진에서 고쳤다(engine-defects.md D-40·D-41·D-42·D-45). 원고 C7-16·C7-17·C7-49의 `show standby` 출력에 `Local virtual MAC`·`Hello time`·`Group name` 줄을 넣고 설명을 더했다. 버전 불일치 문장, STATECHANGE 언급, 7.7 항목을 고쳤다. `tracert` 세 번 전송(D-19)으로 C7-41의 ARP 대기 칸이 `*`가 되었고, C7-43의 `arp -a`에 `10.20.10.3` 항목이 생겨(HQ-D2가 tracert 중 PC-10을 ARP로 찾음) 설명을 고쳤다. D1은 보류(B-36), D5·D6은 보류(B-37), D7·D8은 보류(B-39), D10 나머지는 보류(B-40), `debug standby`는 보류(B-28). D9는 RFC 2281과 같아 결함이 아니다(engine-defects.md 4절).

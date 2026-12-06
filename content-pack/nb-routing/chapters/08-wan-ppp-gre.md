# 8장. 지사 연결: PPP와 GRE 터널

- 팩: NB 라우팅과 IP 서비스 · 장 8 / 전체 10
- 선수: NB 1장(직렬 인터페이스, 기본 경로), NB 3장(OSPF, 점대점 네트워크 유형), NB 5장(PAT)
- 시나리오: 누리마켓 본사 HSRP → 부산 물류센터 `BS-R1`이 ISP와 PPP CHAP 직렬 회선으로 연결되고, 본사 `HQ-R1`과 GRE 터널 위 OSPF로 사설망이 이어진다
- 분량 목표: 교재 약 26쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(nb-08a-ppp-chap-gre, test/labs-a.test.js 110행 다른 정답·오답 4종). 터널 위 OSPF는 엔진 있음(test/labs-a.test.js "OSPF forms an adjacency over a GRE tunnel"). GRE 캡슐화는 시뮬레이션 모드에 기록됨. 검증+(nb-08b-branch-gre, test/labs-nb.test.js 다른 정답 1종·오답 5종)

## 장의 질문
멀리 떨어진 지사를 통신사 회선과 인터넷 위로 이을 때, 회선 위에서는 상대를 어떻게 확인하고, 사설 주소는 공인망을 어떻게 건너가는가?

## 학습 목표
1. 직렬 회선의 캡슐화(HDLC·PPP)가 양쪽에서 맞아야 line protocol이 올라온다는 것을 출력으로 확인한다.
2. PPP CHAP 인증을 양방향으로 설정하고 `show interfaces serial`의 LCP 상태로 성립을 확인한다. PAP와의 차이를 설명한다.
3. GRE 터널 인터페이스를 출발지·목적지로 설정하고, 시뮬레이션 모드에서 바깥 IP 헤더와 안쪽 패킷을 구분한다.
4. 터널 위로 정적 경로 또는 OSPF를 보내 두 사설 LAN을 잇고, `tracert`에서 ISP 주소가 보이지 않는 이유를 설명한다.
5. 터널 목적지를 터널로 배우면 생기는 재귀 경로 문제를 설명하고 OSPF 광고 대상을 정한다.

## 새로 설명하는 개념
- 직렬 링크의 캡슐화: Cisco 직렬 기본값 HDLC와 표준 PPP(DCE·`clock rate`는 1장).
- PPP: LCP(링크 설정·인증), NCP(IPCP). `encapsulation ppp`.
- PAP와 CHAP: 암호를 그대로 보내는 PAP, 도전·응답으로 확인하는 CHAP(3단계, 해시). `username <상대 호스트 이름> password <공유 암호>`.
- 터널: 패킷을 다른 패킷 안에 넣어 보내는 것. 바깥 주소(전송)와 안쪽 주소(사설)의 구분.
- GRE: IP 안에 IP를 싣는 터널 프로토콜. `tunnel source`, `tunnel destination`, 오버헤드 24바이트와 MTU(설명만).
- 재귀 경로: 터널 목적지로 가는 경로가 터널 자신을 가리키는 상태.

## 준비와 완료 기준
- 준비: 7장 실습 7-2의 결과(누리마켓 HSRP). 랩 `nb-08a-ppp-chap-gre`.
- 완료 기준: `nb-08a`에서 HQ Se0/1/0 up/up(LCP Open), PC-HQ ↔ PC-BR ping 성공, ISP에 사설 경로 없음, 채점 100%. 누리마켓 부산 PC가 본사 PC와 `INET`에 닿는다.

## 절 구성
### 8.1 지사를 잇는 두 가지 길
본사·지사를 잇는 방법을 통신사 전용 회선(직렬)과 인터넷 위 터널로 나눠 비용·관리 범위를 비교한다. `nb-08a`의 구성(HQ는 ISP와 직렬, BR은 이더넷)을 보며 ISP가 사설 대역을 라우팅하지 않는다는 조건을 ISP의 `show ip route`로 확인한다. 이 장은 회선 구간(PPP)과 그 위의 사설망 구간(GRE)을 차례로 다룬다.
- 핵심 개념: WAN, 전용 회선, 인터넷 위 터널
- 확인 명령: ISP `show ip route`
- 그림 후보: 도식 8-1 회선 구간과 터널 구간을 겹쳐 그린 구성도

### 8.2 직렬 회선의 캡슐화: HDLC와 PPP
HQ의 Se0/1/0만 PPP로 바꾸면 line protocol이 down이 되는 것을 보이고 `show interfaces serial 0/1/0`의 Encapsulation 줄로 원인을 찾는다. HDLC가 Cisco 직렬의 기본값이며 PPP는 여러 제조사가 쓰는 표준이라는 것, PPP의 LCP·NCP 역할을 정의한다. 양쪽을 맞추면 `LCP Open`, `Open: IPCP`가 나오는 것을 확인한다.
- 핵심 개념: HDLC, PPP, LCP, IPCP, line protocol
- 확인 명령: `show interfaces serial 0/1/0`(Encapsulation, LCP 줄)
- 그림 후보: 화면 8-1 캡슐화 불일치와 일치 비교

### 8.3 PPP 인증: PAP와 CHAP
ISP가 CHAP을 요구하는 상태에서 HQ에 사용자 항목이 없으면 `LCP Listen`에 머무는 것을 보인다. CHAP의 3단계(도전 → 응답 → 성공)를 도식으로 정의하고, 응답 계산에 쓸 공유 암호가 양쪽에 평문 형태로 있어야 하므로 `username ISP password …`로 넣고 `secret`으로는 응답할 수 없다는 점을 오답 시험(labs-a)으로 보인다. HQ도 ISP를 인증하는 양방향 CHAP을 걸고, PAP는 암호를 그대로 보낸다는 차이를 표로 비교한다.
- 핵심 개념: CHAP 3단계, 공유 암호, 사용자 이름 = 상대 호스트 이름, 양방향 인증, PAP
- 확인 명령: `show interfaces serial 0/1/0`, `show running-config | include username`
- 그림 후보: 도식 8-2 CHAP 3단계, 표 8-1 PAP·CHAP 비교

### 8.4 사설망을 공인망 위로: 터널과 GRE
PC-HQ에서 PC-BR로 ping을 보내면 ISP가 사설 목적지를 모르므로 버린다는 것을 시뮬레이션 모드로 확인한다. 터널을 "사설 패킷에 공인 주소 헤더를 하나 더 씌워 보내는 것"으로 정의하고, GRE 헤더가 바깥 IP와 안쪽 IP 사이에 들어가는 구조를 그린다. 터널을 만든 뒤 시뮬레이션 모드에서 "GRE 패킷 수신 → 역캡슐화" 줄과 안쪽 패킷 요약을 찾는다.
- 핵심 개념: 터널, 캡슐화·역캡슐화, GRE, 바깥 주소·안쪽 주소, 오버헤드와 MTU
- 확인 명령: 시뮬레이션 모드 GRE 필터
- 그림 후보: 도식 8-3 GRE 캡슐화 헤더 구조, 화면 8-2 GRE 이벤트 상세

### 8.5 터널 인터페이스 만들기
HQ·BR에 `interface Tunnel0`, 주소 `/30`, `tunnel source`(인터페이스 또는 주소), `tunnel destination`(상대 공인 주소)을 넣는다. `show interfaces tunnel 0`의 Tunnel source·destination·protocol 줄을 읽고, 터널 건너편 주소(`10.255.0.2`)로 ping 한다. 출발지·목적지를 서로 맞춰야 한다는 조건을 목적지 오타 오답(labs-a)으로 보인다.
- 핵심 개념: 터널 인터페이스, `tunnel source`, `tunnel destination`, 전송 경로(기본 경로)
- 확인 명령: `show interfaces tunnel 0`, `show ip interface brief`(Tunnel0 줄)
- 그림 후보: 화면 8-3 `show interfaces tunnel 0`

### 8.6 터널 위로 경로 보내기와 재귀 경로
정적 경로(다음 홉 = 터널 건너편 주소)로 두 LAN을 잇고 `show ip route 10.30.10.0`의 `via Tunnel0`를 확인한다. 같은 일을 터널과 LAN만 넣은 OSPF로 하는 다른 정답을 보이고, 터널이 점대점 유형이라 DR 선출이 없다는 것을 3장과 연결한다. 공인 인터페이스까지 OSPF에 넣으면 터널 목적지를 터널로 배우는 재귀 경로가 된다는 것을 도식으로 설명하고, PC `tracert`에 ISP 주소가 보이지 않는 이유를 정리한다.
- 핵심 개념: 터널 위 정적 경로, 터널 위 OSPF, 재귀 경로, 홉 수에서 사라지는 ISP
- 확인 명령: `show ip route <주소>`, `show ip ospf neighbor`(Tunnel0), PC `tracert`
- 그림 후보: 도식 8-4 재귀 경로가 생기는 과정, 화면 8-4 `tracert` 결과

### 8.7 누리마켓: 부산 물류센터 연결
`BS-R1`의 직렬 회선을 ISP 조건(PPP, CHAP)대로 올리고, `HQ-R1`과 `BS-R1` 사이에 GRE 터널(`10.255.1.0/30`)을 만들어 기존 OSPF 영역 0에 터널과 부산 LAN을 넣는다. 부산 PC의 인터넷은 `BS-R1`에서 직접 PAT로 나가게 하여(5장) 본사를 거치지 않는다는 설계 판단을 다룬다. `HQ-D1` 표에 `10.30.10.0/24`가 OSPF로 들어오는 것으로 본사 전체에 지사 경로가 퍼진 것을 확인한다.
- 핵심 개념: 지사 회선 + 터널 + 동적 라우팅의 조합, 지사 인터넷 직접 출구
- 확인 명령: `show ip route ospf`(HQ-D1), `show ip nat translations`(BS-R1)
- 그림 후보: 도식 8-5 누리마켓 n2 본사·부산 구성도(주소 포함)

## 실습
### 실습 8-1 PPP CHAP 인증과 GRE 터널로 지사 연결 (약 45분) — 랩 `nb-08a-ppp-chap-gre`
- 상황: 누리마켓 본사(HQ)는 통신사(ISP1)와 직렬 회선으로, 부산 물류센터 지사(BR)는 이더넷으로 연결되어 있다. 통신사는 사설 주소를 라우팅하지 않는다.
- 하는 일: (HQ Se0/1/0) PPP와 CHAP, `username ISP password …` → (HQ·BR) ISP 쪽 기본 경로 → (HQ·BR) Tunnel0 주소·출발지·목적지 → 정적 경로 또는 OSPF로 두 LAN 잇기(공인 인터페이스는 OSPF에 넣지 않음).
- 확인: `show interfaces serial 0/1/0`의 LCP Open, HQ → `10.255.0.2` ping, HQ `show ip route 10.30.10.0`의 `10.255.0.2, via Tunnel0`, PC-HQ ↔ PC-BR ping, `tracert`에 ISP 주소 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nb-08a-ppp-chap-gre).

### 실습 8-2 누리마켓 부산 물류센터 연결 (약 45분) — 랩 `nb-08b-branch-gre`
- 상황: 부산 물류센터가 문을 연다. 통신사가 직렬 회선(PPP, CHAP)을 깔아 주었고, 본사와는 인터넷 위 터널로 잇는다.
- 토폴로지: 7장 실습 7-2의 결과 + `BS-R1`(Se0/1/0 `203.0.113.6/30`, Loopback0 `10.0.30.1`), 접근 스위치 `BS-A1`, 부산 LAN(`10.30.10.0/24`, PC-BS1·PC-BS2). `ISP1`의 Se0/1/0(`203.0.113.5`)이 DCE이고 `username BS-R1 password …`와 CHAP이 설정되어 있다.
- 시작 상태: 7-2 정답. `BS-R1`은 인터페이스 주소만 있다.
- 하는 일: (BS-R1 Se0/1/0) PPP·CHAP과 사용자 항목 → (BS-R1) `ISP1` 쪽 기본 경로, 부산 LAN PAT → (HQ-R1·BS-R1) Tunnel0(출발지 각자 바깥 인터페이스, 목적지 상대 공인 주소) → (HQ-R1·BS-R1) OSPF에 Tunnel0과 부산 LAN 넣기(부산 LAN passive, 공인 대역 제외) → `HQ-R1`의 공인 링크를 OSPF에 넣었다가 빼며 재귀 경로를 관찰. 이 엔진에서는 경로가 흔들리지 않고 `HQ-R1`의 BS-R1 이웃이 사라지며 PC-BS1 → PC-10 ping이 실패한다(실제 장비는 `%TUN-5-RECURDOWN` 뒤 터널이 내려갔다 올라오기를 되풀이한다).
- 확인: `BS-R1` LCP Open, `HQ-R1`의 OSPF 이웃 3개(HQ-D1, HQ-D2, BS-R1), `HQ-D1` `show ip route 10.30.10.0`의 `Known via "ospf 1"`, 부산 PC → VLAN 10 PC ping과 `tracert 10.20.30.5`(ISP 주소 없음), 부산 PC → `INET` ping.
- 원상복구: 9장으로 넘기지 않는다(9장은 별도 토폴로지). 10장 실습 10-3에서 같은 구성을 처음부터 다시 짓는다.
- 엔진: 검증+(nb-08b-branch-gre, test/labs-nb.test.js 다른 정답 1종·오답 5종). 근거: PPP CHAP `src/engine/l2.js` 74~95행, 터널 위 OSPF test/labs-a.test.js, PAT `src/engine/acl.js`.

## 채점
- nb-08a-ppp-chap-gre: `iface`(HQ Se0/1/0 up), `show`(Encapsulation PPP), `config`(HQ `ppp authentication chap`), `show`(HQ·BR 기본 경로, Tunnel0 up/up, 터널 경유 경로), `ping`(HQ → 터널 건너편, PC 간), `show` absent(ISP `show ip route`에 `10.10.0.0`·`10.20.0.0` 없음). 13항목 20점.
- nb-08b-branch-gre: `iface`(BS-R1 Se0/1/0 up/up), `show`(`show interfaces serial 0/1/0`의 `LCP Open`), `config`(BS-R1 `ppp authentication chap`, 양방향), `show`(BS-R1 기본 경로 → 203.0.113.5, PAT 항목 `203.0.113.6:포트`), `show`(두 장비 Tunnel0 up/up), `ping`(HQ-R1 → 10.255.1.2), `ospfNeighbors`(HQ-R1 3개), `show`(BS-R1 Router ID 10.0.30.1·부산 LAN passive, HQ-D1 `show ip route 10.30.10.0`의 `Known via "ospf 1"`, BS-R1 `show ip route 10.20.10.0`의 Tunnel0 경유), `show` absent(두 장비 `show ip ospf interface brief`에 공인 링크 없음), `ping`(PC-BS1 → PC-10·INET, PC-20 → PC-BS2), `show`(PC-BS1 `tracert 10.20.30.5`에 `203.0.113.` 없음), `show` absent(ISP1 `show ip route`에 사설 대역 없음). 20항목 30점.

## 영상
- 강의편(약 10분): 훅 "본사와 지사는 서로 ping이 되는데 중간의 통신사 라우터는 우리 주소를 하나도 모른다"(15초, ISP `show ip route` 화면) → 전용 회선·터널 비교 → 캡슐화 불일치로 line protocol down 장면 → CHAP 3단계 도식 → GRE 헤더 구조 도식 → 시뮬레이션 모드의 GRE 역캡슐화 줄 → 재귀 경로 도식 → 정리: "회선 위에서는 인증, 그 위에서는 포장" → 다음 편 예고(같은 케이블로 전화도 쓴다).
- 실습편(약 10분): `nb-08a` 초기화 → `username … secret`으로 넣어 회선이 안 올라오는 실패 장면 → 되감기 → `password`로 고치고 LCP Open 확인 → 기본 경로 → 터널 설정과 `show interfaces tunnel 0` → 정적 경로 → PC 간 `tracert` → 채점 100% → 실습 8-2 결과(부산 PC의 `tracert`) → 9장 예고.

## 실제 장비와의 차이
- 터널 인터페이스는 출발지와 목적지만 있으면 up/up이 된다(`src/engine/l2.js` 34~38행). 실제 IOS는 터널 목적지로 가는 경로가 없거나 출발지 인터페이스가 down이면 line protocol이 down이다. 이 차이 때문에 `show ip interface brief`만으로는 전송 경로 문제를 볼 수 없다. 원고는 터널 건너편 ping으로 확인하게 쓴다.
- GRE keepalive(`keepalive` 인터페이스 명령)가 없다.
- 직렬 링크는 DCE 쪽 `clock rate` 없이도 올라온다(`src/network.js` 22행, 1장과 같음).
- `debug ppp authentication`, `debug ppp negotiation`은 "debugging is on"만 나온다(`src/ios/cli.js` 93행). CHAP 3단계는 도식으로만 보인다.
- GRE 오버헤드로 생기는 MTU·조각화 동작은 원고 쓸 때 엔진에서 확인한다(확인 전에는 "설명만").

## 확인 문제 후보
- 한쪽 HDLC·한쪽 PPP일 때 두 장비의 `show interfaces serial` 상태를 예측하게 한다(목표 1).
- CHAP에서 `username`에 넣을 이름이 자기 이름인지 상대 이름인지, 왜 `secret`을 못 쓰는지 쓰게 한다(목표 2).
- GRE로 싼 패킷의 바깥 출발지·목적지와 안쪽 출발지·목적지를 채우게 한다(목표 3).
- PC-HQ → PC-BR `tracert`에 홉이 몇 개 나오고 어떤 주소인지 예측하게 한다(목표 4).
- 공인 인터페이스를 OSPF `network`에 넣었을 때 생기는 문제를 순서대로 쓰게 한다(목표 5).

## 참고 자료
- [1] RFC 1661 The Point-to-Point Protocol (PPP). https://www.rfc-editor.org/rfc/rfc1661
- [2] RFC 1994 PPP Challenge Handshake Authentication Protocol (CHAP). https://www.rfc-editor.org/rfc/rfc1994
- [3] RFC 1334 PPP Authentication Protocols. https://www.rfc-editor.org/rfc/rfc1334
- [4] RFC 2784 Generic Routing Encapsulation (GRE). https://www.rfc-editor.org/rfc/rfc2784
- [5] Cisco, Interface and Hardware Component Configuration Guide: Implementing Tunnels (원고 쓸 때 URL 확인)

## 열린 문제
- 엔진 빈 곳: 터널 line protocol이 전송 경로를 따르지 않는다. NG 드릴 D-16(GRE 출발지·목적지 오류)의 증상이 실제와 달라질 수 있다.
- ~~엔진 확인 필요: 재귀 경로가 엔진에서 어떻게 나타나는지.~~ 확인(2026-12-06): 터널 인터페이스는 up/up으로 남고 터널 위 OSPF 인접만 조용히 사라진다(`src/engine/tunnel.js` underlay 도달성 검사, `src/engine/l2.js` 34~38행). 그래서 `nb-08b`는 "공인 링크가 OSPF에 없음"을 `show ip ospf interface brief`로 채점한다.
- 개념 색인: 직렬 링크의 DCE·`clock rate`는 1장으로 옮기자고 제안했다(1장 열린 문제). 이 장은 캡슐화·PPP·CHAP을 맡는다.
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-08b-branch-gre`). `ISP1`의 CHAP 암호는 랩 파일에만 두고 원고·영상에서는 랩이 준 값을 쓴다.

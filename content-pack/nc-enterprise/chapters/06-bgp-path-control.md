# 6장. BGP 경로 제어

- 팩: NC 엔터프라이즈 라우팅 심화 · 장 6 / 전체 12
- 선수: NC 5장(BGP 기초), NC 4장(route-map, prefix-list)
- 시나리오: 두 ISP가 붙은 누리마켓이 "평소에는 ISP1로 나가고 들어오게, 데이터센터 대역은 데이터센터 회선으로 들어오게, 두 ISP 사이의 중계는 하지 않게"라는 정책을 세운다
- 분량 목표: 교재 약 30쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nc-06a-bgp-path-control). weight·local-preference·prepend는 엔진 있음(routing-adv.test.js 'BGP: local-preference, prepend, weight, ...'). MED와 neighbor prefix-list out은 엔진 코드만 있음(`src/engine/l3.js` 937행, 1002행, 저자 실행으로 MED 동작 확인, 시험 없음). community는 설정만 되고 보이거나 쓰이지 않는다

## 장의 질문
같은 목적지로 가는 BGP 경로가 여럿일 때 라우터는 무엇으로 하나를 고르고, 운영자는 그 선택을 어떻게 바꾸는가?

## 학습 목표
1. BGP 최적 경로 선택 순서의 앞부분(weight → local-preference → 자체 생성 → AS_PATH 길이 → origin → MED → eBGP 우선 → IGP 비용 → 라우터 ID)을 출력에 대어 설명한다.
2. 나가는 트래픽을 local-preference(AS 전체)와 weight(라우터 하나)로 정하고 차이를 구분한다.
3. 들어오는 트래픽을 AS-path prepend와 MED로 유도하고, 각각이 영향을 미치는 범위를 설명한다.
4. route-map과 prefix-list를 BGP 이웃에 in·out으로 적용하고 `show ip bgp`로 결과를 확인한다.
5. 회사망이 두 ISP 사이의 중계(transit) 경로가 되지 않게 광고를 제한한다.

## 새로 설명하는 개념
- **BGP 경로 속성**: 구체적 대상(R1의 `show ip bgp`에 같은 대역이 두 줄, `>`가 한 줄) → 정의(경로에 붙는 값. 이 장에서는 weight, LOCAL_PREF, AS_PATH, ORIGIN, MED) → 동작 원리(어느 속성이 어디까지 전달되는지: weight는 라우터 안, LOCAL_PREF는 AS 안, MED는 이웃 AS까지, AS_PATH는 끝까지) → 확인(`show ip bgp`의 Metric·LocPrf·Weight·Path 칸).
- **경로 선택 순서**: 위 순서를 표로 두고, 이 장의 실습에서 실제로 결정을 낸 단계를 화면마다 짚는다. 뒤쪽 단계(IGP 비용, 라우터 ID)는 설명만 한다.
- **weight와 local-preference**: Cisco 고유의 weight(기본 0, 자기가 만든 경로는 32768)와 표준 속성 LOCAL_PREF(기본 100)의 범위 차이를 R1·R2 출력으로 비교한다.
- **AS-path prepend**: 자기 AS 번호를 덧붙여 경로를 길어 보이게 해서 상대가 다른 입구를 고르게 한다. 상대 AS의 정책(local-preference)이 우선한다는 한계를 같이 설명한다.
- **MED**: 같은 이웃 AS에 회선이 둘 이상일 때 어느 입구를 쓰라고 알리는 값(낮을수록 우선). 기본으로는 같은 AS에서 온 경로끼리만 비교한다는 조건까지 설명한다.
- **BGP에서의 route-map·prefix-list**: 4장에서 배운 도구를 `neighbor ... route-map ... in/out`, `neighbor ... prefix-list ... out`으로 붙이는 위치와 적용 방향을 설명한다.
- **BGP community(설명만)**: 경로에 붙이는 표시값과 well-known 값(no-export 등)의 역할을 소개한다. 시뮬레이터에서 보이지 않으므로 실습하지 않는다.

## 준비와 완료 기준
- 준비: 5장 누리마켓 랩 정답 상태. 보유 랩 `nc-06a-bgp-path-control`.
- 완료 기준: `nc-06a`에서 PC-HQ → WEB이 XA 경유, PC-LAB → WEB이 XB 직접, XB에서 연구소 대역 최적 경로가 XA 경유로 바뀌고 채점 100%. 누리마켓 랩에서 ISP1이 데이터센터 대역을 데이터센터 회선으로 받고, ISP2의 BGP 표에 누리마켓을 거치는 ISP1 경로가 없다.

## 절 구성
### 6.1 같은 목적지, 여러 경로
`nc-06a` 시작 상태에서 R1·R2의 `show ip bgp`를 읽고 지금 어느 경로가 왜 최적인지 선택 순서를 따라 판정한다. 정책과 다른 지점을 찾는다.
- 핵심 개념: 최적 경로(`>`), 경로 선택 순서
- 확인 명령: `show ip bgp`, `show ip bgp <접두사>`
- 그림 후보: 표 6-1 선택 순서, 화면 6-1 `show ip bgp <접두사>`의 "best #"

### 6.2 나가는 길: local-preference와 weight
R1에서 XA에서 받는 경로에 local-preference 200을 붙이고 R2의 표까지 값이 전달되는 것을 확인한다. R2만 예외로 XB를 쓰게 weight 300을 주고, weight가 R1에는 전달되지 않는 것을 확인한다.
- 핵심 개념: LOCAL_PREF 범위, weight 범위, `neighbor ... route-map in`
- 확인 명령: `show ip bgp`(LocPrf·Weight 칸), `tracert`(PC)
- 그림 후보: 도식 6-1 속성별 전달 범위, 화면 6-2 R2의 LocPrf 200과 Weight 300

### 6.3 들어오는 길: AS-path prepend
R2가 XB로 광고할 때 자기 AS를 두 번 더 붙이고 XB의 BGP 표에서 직접 경로가 세 번 반복된 AS로 보이며 최적에서 밀리는 것을 확인한다.
- 핵심 개념: AS_PATH 길이, `set as-path prepend`, `neighbor ... route-map out`
- 확인 명령: `show ip bgp`(XB), `show ip route 192.0.2.0`(XB)
- 그림 후보: 화면 6-3 XB의 `64500 64500 64500 i`

### 6.4 들어오는 길: MED와 같은 ISP의 두 입구
ISP1에 회선이 두 개(본사, 데이터센터)인 누리마켓 구성으로 넘어가 대역마다 다른 MED를 붙여 ISP1이 입구를 고르게 한다. 다른 AS에서 온 경로끼리는 MED를 비교하지 않는다는 조건을 ISP2 쪽 경로로 확인한다.
- 핵심 개념: MED, `set metric`, 같은 AS 비교 조건
- 확인 명령: `show ip bgp <접두사>`(ISP1, metric 값과 best)
- 그림 후보: 도식 6-2 ISP1의 두 입구와 MED, 화면 6-4 ISP1의 metric 10/50

### 6.5 중계 막기와 정책 확인
아무 필터 없이 두 ISP와 BGP를 맺으면 ISP1에서 받은 경로를 ISP2에 다시 알려 누리마켓이 중계 AS가 될 수 있음을 ISP2의 BGP 표로 보인다. 자기 공인 대역만 허용하는 prefix-list를 두 ISP 방향 out에 걸고, 정책 전체를 점검표로 확인한다. community로 같은 일을 하는 방법은 설명만 한다.
- 핵심 개념: transit AS, `neighbor ... prefix-list out`, 정책 점검표
- 확인 명령: `show ip bgp`(ISP2), `show ip prefix-list`
- 그림 후보: 도식 6-3 transit이 생기는 경로, 표 6-2 누리마켓 BGP 정책 점검표

## 실습
### 실습 6-1 local-preference, weight, prepend (약 50분) — 랩 `nc-06a-bgp-path-control`
- 상황: 누리마켓(AS 64500)의 R1은 ISP1(XA, AS 64501, 링크 `203.0.113.0/30`), R2는 ISP2(XB, AS 64502, 링크 `198.51.100.0/30`)에 붙어 있다. 본사 공인 대역 `192.0.2.0/25`(R1)와 데이터센터 공인 대역 `192.0.2.128/25`(R2)를 광고하고, 두 ISP는 각자 `203.0.113.64/26`·`198.51.100.64/26`(WEB)을 광고한다.
- 하는 일: (R1) route-map `FROM-ISPA`로 local-preference 200, XA 이웃 in → (R2) XB 이웃 weight 300 → (R2) route-map `PREPEND-ISPB`로 `64500 64500` 덧붙이기, XB 이웃 out → 필요하면 `clear ip bgp *` → 각 장비 `show ip bgp`와 PC `tracert`.
- 확인: R1 `198.51.100.64/26` 최적 경로 다음 홉 203.0.113.1, R2 `203.0.113.64/26` 최적 경로 Weight 300, XB `192.0.2.128/25` 최적 경로가 203.0.113.5(XA 경유), PC-HQ `tracert`의 2번째 홉 203.0.113.1.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nc-06a-bgp-path-control)

### 실습 6-2 MED로 입구 정하기와 중계 막기 (약 50분) — 검증+(`nc-06b-med-notransit`)
- 상황: 데이터센터에 ISP1 두 번째 회선(`DC-R1`)이 들어왔다. 데이터센터 대역은 데이터센터 회선으로, 본사 대역은 본사 회선으로 들어오게 하고, 두 ISP 사이 중계를 막으라는 보안 감사 지적을 반영한다.
- 토폴로지: 실습 5-2 정답 + `DC-R1`(AS 64500, ISP1의 두 번째 라우터 `ISP1-B`와 eBGP). ISP1·ISP1-B는 서로 iBGP. 데이터센터 공인 대역 `192.0.2.16/28`, 데이터센터 서버 `DC-WEB`(`192.0.2.20`). `HQ-R1`·`HQ-R2`·`DC-R1`은 iBGP 풀 메시.
- 시작 상태: `HQ-R1`·`DC-R1` 모두 앞 담당자가 건 `route-map ISP1-OUT`(모든 광고 MED 0)으로 두 공인 대역을 ISP1에 광고한다. network로 만든 경로의 MED에는 라우팅 표의 IGP 메트릭이 그대로 들어가므로(실제 IOS와 같음) 이 route-map을 시작점으로 둔다. 두 경계 라우터에 out 필터가 없어 ISP2 BGP 표에 `64500 64501` 경로가 보인다.
- 하는 일: (HQ-R1) 기존 route-map을 지우고 본사 대역 MED 10·데이터센터 대역 MED 50으로 다시 쓴다, (DC-R1) 그 반대 → (ISP1·ISP1-B) `show ip bgp <접두사>`로 best 확인(관찰만) → (HQ-R1·HQ-R2·DC-R1) 회사 공인 대역만 허용하는 prefix-list를 ISP 방향 out에 적용 → (ISP2) BGP 표 재확인.
- 확인: ISP1의 `192.0.2.16/28` best가 `DC-R1` 쪽 경로(metric 10), ISP2 `show ip bgp`에 `64500 64501` 경로 없음, `ISP1-B`에서도 본사 대역 best가 `HQ-R1` 쪽, `INET` → 데이터센터 서버·공개 서버 `tracert`가 각자의 회선 경유, ISP1에도 ISP2 경로가 없음.
- 원상복구: 랩 다시 불러오기.
- 엔진: 엔진 있음(코드 근거 l3.js 937행 MED 비교, 1002행 prefix-list out, 1066행 `set metric` → MED). 검증+(nc-06b-med-notransit). 시험 test/labs-nc.test.js(대체 정답과 틀린 답)

## 채점
- nc-06a-bgp-path-control: `show`(R1 LocPrf 200 최적·예비 경로, R2 iBGP 경로 LocPrf 200, R2 Weight 300 최적, XB prepend와 XA 경유 최적, XB `show ip route 192.0.2.0`, PC-HQ·PC-LAB `tracert`), `config`(R2 weight), `ping`(PC-HQ·PC-LAB → WEB).
- nc-06b-med-notransit: `show`(ISP1 `show ip bgp 192.0.2.16`에서 best 줄의 metric, ISP1-B의 본사 대역 best, ISP2 `show ip bgp`에 `64500 64501` 없음 → `absent`, 데이터센터 서버 `tracert`), `config`(HQ-R2 prefix-list가 ISP2 이웃 out에 적용), `ping`(본사·데이터센터 서버 → INET).

## 영상
- 강의편(약 10분): 훅(설정 한 줄로 회사 전체의 인터넷 출구가 바뀌는 `tracert` 전후) → 같은 대역 두 줄의 `show ip bgp` → 경로 선택 순서 표 → 속성별 전달 범위 도식 → local-preference·weight 실제 화면 → prepend와 MED로 들어오는 길 → 중계 AS 도식 → 정리 한 줄("나가는 길은 내가, 들어오는 길은 상대가 정한다")과 7장 예고(iBGP 라우터가 늘어날 때).
- 실습편(약 10분): 랩 `nc-06a` 초기화 → 정책과 다른 현재 경로를 `tracert`로 확인 → 진행자가 weight를 R1에 넣어 R2가 안 바뀌는 실패 → 되감기, local-preference로 → R2 weight 예외 → prepend 후 XB 표 → 채점 100% → MED 실습 결과 화면 짧게 → 7장 예고.

## 실제 장비와의 차이
- community는 `set community`로 붙고 `send-community`가 있으면 전달되지만 `show ip bgp <접두사>`에 Community 줄이 없고, `ip community-list`·`match community`를 받지 않는다(l3.js 1068행에서 저장만, 저자 실행으로 확인). well-known community의 동작(no-export 등)도 없다.
- `ip as-path access-list`와 `neighbor ... filter-list`를 받지 않는다(저자 실행). AS 경로 기준 필터는 이 팩에서 prefix-list로 대신한다.
- `bgp always-compare-med`, `bgp bestpath ...`, `bgp deterministic-med`는 설정 줄로 저장만 하고 선택에 쓰지 않는다(`src/ios/config-routing.js` 395행). MED는 첫 AS가 같을 때만 비교한다(l3.js 937행). 이 점은 IOS 기본 동작과 같다.
- 정책을 바꾸면 즉시 다시 계산한다. 실제 장비에서는 `clear ip bgp * soft` 같은 재적용이 필요할 수 있다.

## 확인 문제 후보
- 같은 대역 두 줄의 `show ip bgp` 출력에서 최적 경로가 결정된 선택 단계를 짚는다.
- weight와 local-preference 중 "회사 전체가 ISP1으로 나가게" 하려면 무엇을 어디에 넣는지와 이유를 쓴다.
- prepend를 했는데도 상대가 계속 그 입구로 들어오는 경우의 원인 하나를 설명한다.
- MED를 서로 다른 두 ISP에 보냈을 때 효과가 없는 이유를 쓴다.
- prefix-list out 없이 두 ISP와 BGP를 맺었을 때 생길 수 있는 문제를 ISP2의 BGP 표 예시로 설명한다.

## 참고 자료
- [1] RFC 4271, A Border Gateway Protocol 4 (BGP-4) 9.1절 Decision Process. https://www.rfc-editor.org/rfc/rfc4271
- [2] RFC 1997, BGP Communities Attribute. https://www.rfc-editor.org/rfc/rfc1997
- [3] Cisco, "BGP Best Path Selection Algorithm" 기술 문서 (원고 쓸 때 URL 확인)

## 열린 문제
- 빈 곳: BGP community 표시·매칭(`show ip bgp`의 Community 줄, `ip community-list`, `match community`, no-export 동작). 원고의 6.5절과 NE E-10 과제(ISP 이중 연결)에 필요하다.
- 빈 곳: `ip as-path access-list`·`filter-list`. 중계 막기의 정석인 `^$` 필터를 실습할 수 없다.
- 개념 색인 NC 6에 community를 넣을지(설명만이라도) 소유자가 정한다. route-map·prefix-list는 4장으로 옮기는 것을 4장에서 제안했다.
- 데이터센터 공인 대역 `192.0.2.16/28`, `DC-R1`의 ISP1 회선, `ISP1-B`는 이 팩의 제안값이다.

# 5장. NAT와 PAT

- 팩: NB 라우팅과 IP 서비스 · 장 5 / 전체 10
- 선수: NB 1장(기본 경로), NB 3장(OSPF 기본 경로 전파), NB 4장(누리마켓 DHCP)
- 시나리오: 누리마켓 본사 DHCP → `HQ-R1`이 회사 공인 블록 `192.0.2.0/28`과 바깥 인터페이스 주소로 주소를 변환해 본사 PC가 인터넷에 나가고, 사내 웹 서버 하나가 포트 포워딩으로 공개된다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nb-05a-nat). 동적 NAT 풀·포트 포워딩은 엔진 있음(`src/engine/acl.js` `natOut`, nd-04a-services 포트 포워딩). NAT 변환은 시뮬레이션 모드에 기록됨. 검증+(nb-05b-pat-portforward, test/labs-nb.test.js 다른 정답 1종·오답 4종)

## 장의 질문
인터넷에서 라우팅되지 않는 사설 주소의 PC들이 공인 주소 몇 개로 어떻게 인터넷에 나가고, 바깥에서는 안쪽 서버에 어떻게 들어오는가?

## 학습 목표
1. 사설 주소 대역 세 개를 쓰고, ISP가 사설 대역 경로를 갖지 않아 생기는 통신 실패를 라우팅 표로 설명한다.
2. 내부 로컬·내부 글로벌 주소를 구분해 `show ip nat translations`의 칸을 읽는다.
3. 정적 NAT, 동적 NAT 풀, PAT(overload)를 설정하고 각각 변환 항목이 언제 생기는지 확인한다.
4. 동적 NAT 풀이 바닥났을 때의 증상을 `show ip nat statistics`로 확인하고 PAT로 해결한다.
5. 포트 포워딩(정적 PAT)으로 안쪽 웹 서버 하나를 공인 주소의 TCP 80으로 공개한다.

## 새로 설명하는 개념
- 사설 주소: RFC 1918의 `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`. 인터넷 경로표에 없는 이유.
- NAT의 inside·outside 인터페이스와 주소 이름: 내부 로컬, 내부 글로벌, 외부 로컬, 외부 글로벌(이 과정에서는 앞의 둘을 주로 쓴다).
- 정적 NAT: 내부 주소 하나와 공인 주소 하나를 고정으로 짝짓기. 바깥에서 먼저 들어올 수 있는 이유까지.
- 동적 NAT 풀: 공인 주소 풀에서 내부 주소마다 하나씩 빌려 주기. 풀이 바닥나는 경우까지(색인에 없음, 열린 문제 참조).
- PAT(overload): 공인 주소 하나를 포트 번호로 나눠 쓰기.
- 포트 포워딩(정적 PAT): 공인 주소의 특정 포트를 내부 서버의 포트로 잇기.
- 변환 대상을 고르는 표준 ACL: `access-list 1 permit <네트워크> <와일드카드>` 한 줄을 "주소 목록"으로 쓰는 법만(ACL 전체는 6장. 색인 조정 필요, 열린 문제 참조).

## 준비와 완료 기준
- 준비: 4장 실습 4-2의 결과(누리마켓 DHCP). 랩 `nb-05a-nat`.
- 완료 기준: `nb-05a`에서 PC1·PC2 → REMOTE ping 성공, REMOTE → `192.0.2.20` 성공·`10.20.10.80` 실패, 채점 100%. 누리마켓 부서 PC가 `INET`에 ping이 되고 `INET`에서 `192.0.2.10:80`으로 사내 웹 서버에 접속된다.

## 절 구성
### 5.1 사설 주소는 왜 돌아오지 못하는가
1장 실습 1-3의 누리마켓에서 PC → `INET` ping이 실패한 장면으로 돌아가, 시뮬레이션 모드에서 요청은 `INET`까지 가고 응답이 `ISP1`에서 버려지는 것을 본다. `ISP1`의 `show ip route`에 `10.20.0.0` 경로가 없음을 확인하고, RFC 1918 사설 주소를 정의한다. 문서용 대역(`192.0.2.0/24` 등)을 이 과정의 "공인 주소"로 쓰는 이유도 한 줄로 밝힌다.
- 핵심 개념: 사설 주소, 공인 주소, 인터넷 경로표
- 확인 명령: ISP `show ip route`, 시뮬레이션 모드 ICMP 필터
- 그림 후보: 도식 5-1 사설 주소 패킷의 갈 때·올 때, 표 5-1 RFC 1918 대역

### 5.2 NAT가 주소를 바꾸는 자리
`nb-05a`의 BORDER에 inside·outside를 지정하고 정적 NAT를 건 뒤, 시뮬레이션 모드의 BORDER 상세 창에서 "NAT: … (내부 로컬 → 내부 글로벌)" 줄과 들어온 계층·나간 계층의 출발지 주소 차이를 본다. 네 가지 주소 이름을 정의하고 `show ip nat translations`의 Inside global·Inside local·Outside local·Outside global 칸에 대응시킨다. 라우팅이 끝난 뒤 inside → outside로 나갈 때 변환된다는 순서를 짚는다.
- 핵심 개념: `ip nat inside`, `ip nat outside`, 내부 로컬, 내부 글로벌, 변환 시점
- 확인 명령: `show ip nat translations`, 시뮬레이션 모드 상세 창
- 그림 후보: 도식 5-2 네 가지 주소 이름, 화면 5-1 NAT 전후 출발지 비교

### 5.3 정적 NAT로 서버 공개하기
WEB-IN을 `192.0.2.20`으로 정적 변환하고, 변환 항목이 트래픽이 없어도 표에 늘 있다는 것(`---` 줄)을 확인한다. REMOTE에서 공인 주소로는 닿고 사설 주소로는 닿지 않는 것을 보인다. ISP가 `203.0.113.16/29`를 BORDER 쪽으로 라우팅해 주어야 정적 NAT가 동작한다는 전제를 ISP의 표로 확인한다.
- 핵심 개념: 정적 NAT, 바깥에서 시작하는 연결, 공인 블록 라우팅
- 확인 명령: `show ip nat translations`
- 그림 후보: 화면 5-2 정적 항목 한 줄

### 5.4 변환할 주소를 고르는 표준 ACL
"사내 대역 전체를 변환한다"를 장비에 알리려면 주소 목록이 필요하다는 데서 출발해, `access-list 1 permit 10.20.10.0 0.0.0.255` 한 줄을 3장의 와일드카드 마스크로 읽는다. 이 장에서는 ACL을 "고르는 목록"으로만 쓰고, 트래픽을 막는 쓰임과 순서·암묵적 deny는 6장에서 다룬다는 경계를 둔다.
- 핵심 개념: 표준 번호 ACL(주소 목록으로서), 와일드카드 마스크 재사용
- 확인 명령: `show access-lists`
- 그림 후보: 없음

### 5.5 동적 NAT 풀과 풀이 바닥날 때
실습 5-2에서 공인 주소 두 개짜리 풀을 overload 없이 걸고 PC 세 대로 `INET`에 ping 하면 세 번째가 실패하는 것을 보인다. `show ip nat statistics`의 Misses 증가와 `show ip nat translations`의 항목 두 개로 원인을 확인하고, 동적 NAT 풀을 정의한다. 변환 항목이 남아 있는 동안 주소가 반납되지 않는다는 점을 `clear ip nat translation *`로 보인다.
- 핵심 개념: `ip nat pool`, 동적 NAT, 풀 소진, 변환 항목 삭제
- 확인 명령: `show ip nat statistics`, `clear ip nat translation *`
- 그림 후보: 화면 5-3 Misses가 늘어난 통계

### 5.6 PAT: 주소 하나를 포트로 나눠 쓰기
같은 풀에 `overload`를 붙이거나 바깥 인터페이스 주소로 PAT를 걸고, 변환 항목이 `주소:포트` 형태가 되는 것을 본다. PC 두 대가 같은 공인 주소를 쓰면서 포트로 구분되는 것을 항목 두 줄로 확인하고 PAT를 정의한다. ICMP는 포트 대신 질의 ID로 구분된다는 점을 한 줄로 덧붙인다.
- 핵심 개념: PAT, overload, 포트 번호로 흐름 구분
- 확인 명령: `show ip nat translations`(`203.0.113.2:포트` 칸)
- 그림 후보: 도식 5-3 PAT 변환 표의 흐름별 줄

### 5.7 포트 포워딩과 누리마켓 인터넷 연결
누리마켓 VLAN 30의 사내 웹 서버(`10.20.30.5`, 제외 범위 안의 고정 주소)를 `192.0.2.10`의 TCP 80으로 공개한다. `INET`에서 `telnet 192.0.2.10 80`으로 연결이 열리는 것과 같은 주소로 ping을 보냈을 때의 결과(원고 쓸 때 시뮬레이터에서 확인)를 함께 보여, 포트 단위 변환과 주소 단위 변환의 차이를 정리한다. 본사 PC 전체의 PAT와 웹 서버 공개가 함께 있는 `show ip nat translations`를 읽는다.
- 핵심 개념: 정적 PAT, 포트 포워딩, 고정 주소와 DHCP 제외 범위
- 확인 명령: PC `telnet <주소> 80`, `show ip nat translations`
- 그림 후보: 도식 5-4 누리마켓 NAT 구성(inside 두 링크, outside 한 링크, 공인 블록)

## 실습
### 실습 5-1 정적 NAT와 PAT (약 35분) — 랩 `nb-05a-nat`
- 상황: 누리마켓 본사가 ISP1과 `203.0.113.0/30` 회선, 서버 공개용 공인 블록 `192.0.2.16/29`를 받았다. 경계 라우터 BORDER에서 주소를 변환한다.
- 하는 일: (BORDER) ISP 쪽 기본 경로 → Gi0/0 inside, Gi0/1 outside → WEB-IN 정적 NAT → ACL 1과 Gi0/1 주소 PAT.
- 확인: PC1·PC2 → REMOTE ping 후 `show ip nat translations`의 `203.0.113.2:포트` 항목, 정적 항목, REMOTE → `192.0.2.20` 성공·`10.20.10.80` 실패.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nb-05a-nat).

### 실습 5-2 누리마켓 인터넷 연결: 풀 소진에서 PAT와 포트 포워딩까지 (약 40분) — 랩 `nb-05b-pat-portforward`
- 상황: 본사 PC가 인터넷에 나가야 한다. ISP가 `192.0.2.0/28`을 회사 몫으로 라우팅해 준다. 사내 웹 서버 하나를 바깥에 공개한다.
- 토폴로지: 4장 실습 4-2의 결과 + VLAN 30 웹 서버 `WEB-HQ`(`10.20.30.5`, `HQ-A1` Fa0/5). `ISP1`에는 `192.0.2.0/28 → HQ-R1`(203.0.113.2) 정적 경로가 있다.
- 시작 상태: 4-2 정답.
- 하는 일: (HQ-R1) G0/0·G0/1 inside, G0/2 outside → ACL 1(`10.20.0.0/16`)과 풀 `192.0.2.1`~`192.0.2.2`로 동적 NAT(overload 없이) → PC 세 대로 `INET` ping, 세 번째 실패와 `show ip nat statistics` 확인 → 풀 규칙을 지우고(`clear ip nat translation *` 뒤) 같은 ACL을 G0/2 주소 PAT로 교체 → `WEB-HQ` TCP 80을 `192.0.2.10:80`으로 포트 포워딩.
- 확인: 네 PC → `INET` ping, `show ip nat translations`의 `203.0.113.2:포트` 항목과 정적 항목, `INET`에서 `telnet 192.0.2.10 80` 연결, `INET` → `192.0.2.10` ping은 응답 없음(포트 하나만 공개).
- 원상복구: 6장 실습 6-3의 시작 상태로 넘긴다.
- 엔진: 검증+(nb-05b-pat-portforward, test/labs-nb.test.js 다른 정답 1종·오답 4종). 근거: 동적 풀·소진 `src/engine/acl.js` 180~191행, 정적 PAT `src/ios/config.js` 795~802행, 포트 포워딩 `nd-04a-services`.

## 채점
- nb-05a-nat: `route`(BORDER 기본 경로), `config`(inside·outside, 정적 NAT, ACL 1 + overload), `ping`(PC → REMOTE, REMOTE → 192.0.2.20), `show`(PAT 항목, 정적 항목), `ping` expect false(REMOTE → 10.20.10.80). 11항목 18점.
- nb-05b-pat-portforward: `config`(HQ-R1 inside 두 곳·outside, ACL 1 = `10.20.0.0/16`, `ip nat inside source list 1 interface GigabitEthernet0/2 overload`, 풀을 쓰는 규칙 없음), `ping`(VLAN 10·20·30·40 PC → INET), `show`(`show ip nat translations`의 `203.0.113.2:포트` 항목, 정적 항목 `192.0.2.10:80`), `tcp`(INET → `192.0.2.10:80`), `ping` expect false(INET → `192.0.2.10`, 포트 하나만 공개). 14항목 22점.

## 영상
- 강의편(약 10분): 훅 "PC 세 대 중 세 번째만 인터넷에 못 나간다. 공인 주소 두 개짜리 풀이 바닥났다"(15초) → 사설 주소 응답이 ISP에서 버려지는 재생 → RFC 1918 표 → NAT 전후 출발지 비교(시뮬레이션 모드) → 네 가지 주소 이름 도식 → 정적 NAT·동적 NAT·PAT 비교 표 → 포트 포워딩 한 장면 → 정리: "NAT는 나갈 때 출발지를, 들어올 때 목적지를 바꾼다" → 다음 편 예고(들어오는 트래픽을 고르는 ACL).
- 실습편(약 10분): `nb-05a` 초기화 → inside·outside를 반대로 지정해 변환이 안 되는 실패 장면 → 되감기 → 정적 NAT와 REMOTE 접속 → ACL 1과 PAT → `show ip nat translations` 칸 읽기 → 채점 100% → 실습 5-2의 풀 소진 장면과 `show ip nat statistics`만 보이고 6장 예고.

## 실제 장비와의 차이
- 변환 항목에 시간 초과가 없다. `ip nat translation timeout`은 받아들이기만 한다(`src/ios/config.js` 307행). 동적 항목은 `clear ip nat translation *`로만 지워진다(`src/ios/cli.js` 72행). 실제 장비에서는 일정 시간 뒤 풀 주소가 반납된다.
- `ip nat inside source list … interface …`는 `overload`가 없어도 PAT로 동작한다(`src/engine/acl.js` 196행 `r.overload || r.iface`). 실제 IOS 동작과 대조가 필요하다. 원고는 `overload`를 항상 붙이게 쓴다.
- PAT 풀의 `overload`는 풀의 첫 주소만 쓴다(같은 파일 182행). 실제 장비는 포트가 모자라면 다음 주소로 넘어간다.
- `show ip nat translations verbose`는 일반 출력과 같다(`src/ios/cli.js` 191행).
- `debug ip nat`은 "debugging is on"만 나온다(`src/ios/cli.js` 93행).

## 확인 문제 후보
- 주소 `172.31.5.1`, `172.32.0.1`, `192.168.255.1` 중 사설 주소를 고르게 한다(목표 1).
- `show ip nat translations` 한 줄의 네 칸이 각각 어느 장비의 어느 주소인지 쓰게 한다(목표 2).
- 정적 NAT만 걸었을 때 다른 PC가 인터넷에 나가지 못하는 이유를 쓰게 한다(목표 3).
- `show ip nat statistics`의 Misses가 늘어나는 상황과 조치를 쓰게 한다(목표 4).
- 웹 서버를 TCP 80만 공개할 때와 주소 전체를 공개할 때 바깥에서 보이는 차이를 쓰게 한다(목표 5).

## 참고 자료
- [1] RFC 1918 Address Allocation for Private Internets. https://www.rfc-editor.org/rfc/rfc1918
- [2] RFC 3022 Traditional IP Network Address Translator (Traditional NAT). https://www.rfc-editor.org/rfc/rfc3022
- [3] RFC 5737 IPv4 Address Blocks Reserved for Documentation. https://www.rfc-editor.org/rfc/rfc5737
- [4] Cisco, IP Addressing: NAT Configuration Guide (원고 쓸 때 URL 확인)

## 열린 문제
- 개념 색인: 동적 NAT 풀이 색인에 없다. `nb-10b`이 풀 PAT를 요구하므로 이 장에 넣는다.
- 개념 색인: 표준 ACL을 주소 목록으로 쓰는 법이 이 장에서 먼저 필요하다(ACL은 6장). 5장과 6장의 순서를 바꾸는 방법(ACL → NAT)도 있다. 소유자 결정.
- 엔진 빈 곳: NAT 변환 시간 초과. 5.5절의 "항목이 남아 있는 동안 반납되지 않음"은 실제 장비에서는 시간이 지나면 풀린다는 설명을 덧붙여야 한다.
- ~~새 랩 1개를 써야 한다.~~ 완료(2026-12-06, `nb-05b-pat-portforward`). 웹 서버 주소를 DHCP 제외 범위 안(`.5`)에 둔 것은 엔진에 충돌 검사가 없어서이기도 하다(4장 열린 문제).

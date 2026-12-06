# 10장. 스위칭 종합

- 팩: NA 네트워크 기초와 스위칭 · 장 10 / 전체 10
- 선수: NA 1~9장
- 시나리오: 누리마켓 n1 완성. 요구사항 문서 하나로 본사 2개 층 사내망(부서 VLAN, 분배 L3 스위치 2대 + 접근 스위치, EtherChannel, Rapid-PVST, WLC와 경량 AP, 이중 스택)을 처음부터 구축하고 저장한다
- 분량 목표: 교재 약 24쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증+(na-10a-basics-assessment), 검증+(na-10b-switching-assessment), 엔진 있음(1~9장의 검사 종류 전부, `saved`); 검증+(na-10c-hq-l2-build), 검증+(na-10d-hq-l3-complete) (test/labs-na.test.js)

## 장의 질문
요구사항 문서만 받았을 때, 1~9장에서 배운 설정을 어떤 순서로 쌓고 단계마다 무엇으로 확인해야 실수 없이 사내망 하나를 완성하는가?

## 학습 목표
1. 요구사항 문서에서 장비별 설정 항목을 뽑아 주소표·VLAN 표·포트 배정표·STP 루트 표로 정리한다.
2. 장비 기본 설정 → VLAN·트렁크 → EtherChannel → STP → VLAN 간 라우팅 → 무선 → IPv6 → 저장 순서로 구축하고, 단계마다 확인 명령을 정한다.
3. 시간 제한이 있는 실기 평가에서 배점표를 보고 작업 순서를 정한다.
4. 채점 결과의 실패 항목에서 원인을 찾아 고치고, 고친 뒤 다시 저장한다.

## 새로 설명하는 개념
- 없음. 이 장은 1~9장의 개념을 묶어 쓴다. 다만 구축 순서와 단계별 점검표(요구사항 → 설계 → 구축 → 확인 → 저장)를 작업 방법으로 정리한다. 변경 관리·문서화 개념은 NF 7장에서 다룬다.

## 준비와 완료 기준
- 준비: 랩 `na-10a-basics-assessment`, 랩 `na-10b-switching-assessment`, 랩 `na-10c-hq-l2-build`·`na-10d-hq-l3-complete`. 요구사항 문서(랩 지문).
- 완료 기준: 네 랩 채점 100%. 두 실기 평가는 제한 시간(60분, 90분) 안에 끝내는 것을 목표로 한다.

## 절 구성
### 10.1 종합 실습을 읽는 방법
요구사항 문서를 장비 단위로 쪼개 표 네 개(주소표, VLAN 표, 포트 배정표, STP 루트 표)로 옮기는 방법을 `na-10b` 지문으로 시연한다. 배점표에서 점수가 큰 항목과 다른 항목의 바탕이 되는 항목(VLAN·트렁크)을 먼저 하는 순서를 정한다. 손으로 쓴 표가 이후 모든 확인의 기준이 된다는 것을 밝힌다.
- 핵심 개념: 요구사항 분해, 설계 표, 작업 순서
- 확인 명령: 없음
- 그림 후보: 표 10-1 요구사항 → 설계 표 대응, 도식 10-1 구축 순서 흐름

### 10.2 기초 장비 설정 점검: `na-10a`
1장과 3장·9장의 내용을 60분 실기 평가로 다시 한다. `/26` 네 개로 나눈 주소를 지문 규칙(첫 주소 라우터, 둘째 주소 스위치, 마지막 주소 PC)에 맞춰 계산하고, 장비 세 대의 기본 보안·SSH·IPv4/IPv6 주소·저장까지 끝낸다. 저장한 뒤 바꾸면 다시 저장해야 한다는 `saved` 검사의 뜻을 짚는다.
- 핵심 개념: 실기 평가 시간 배분, 저장 확인
- 확인 명령: `show running-config`, `show startup-config`, `show ip interface brief`, `show ipv6 interface brief`
- 그림 후보: 표 10-2 `na-10a` 배점 영역과 해당 장

### 10.3 스위칭 종합 점검: `na-10b`
4~7장의 내용을 90분 실기 평가로 묶는다. VLAN·액세스 포트·미사용 포트 → 트렁크와 DTP 끔 → LACP Port-channel → router-on-a-stick → STP 루트·우선순위·엣지 포트 순서로 진행하고, 단계마다 `show vlan brief`, `show interfaces trunk`, `show etherchannel summary`, `show spanning-tree vlan`으로 확인한다. DHCP 풀과 포트 보안 영역은 아직 배우지 않았으므로 처리 방법을 열린 문제 1에 따른다.
- 핵심 개념: 단계별 확인, 바탕 항목 먼저
- 확인 명령: `show interfaces status`, `show vlan brief`, `show interfaces trunk`, `show etherchannel summary`, `show spanning-tree vlan`
- 그림 후보: 표 10-3 `na-10b` 단계별 확인 명령 점검표

### 10.4 누리마켓 n1 요구사항 문서
SERIES.md 5절 n1을 요구사항 문서 형식(목적, 장비와 케이블, VLAN·주소, 이중화, 무선, IPv6, 관리, 저장)으로 다시 쓴 것을 소개한다. 학습자는 이 문서로 설계 표를 만들고 두 단계(2계층, 3계층·무선·IPv6)로 나눠 구축한다. 1~9장 새 랩에서 조금씩 만든 구성이 하나로 합쳐진다는 것을 구성도로 보인다.
- 핵심 개념: 요구사항 문서 형식
- 확인 명령: 없음
- 그림 후보: 도식 10-2 누리마켓 n1 최종 구성도(코드 생성, 실제 포트·주소)

### 10.5 2계층 구축과 점검표
`na-10c-hq-l2-build`의 순서와 단계별 확인 명령을 점검표로 만든다. 트렁크가 올라오기 전에 STP를 보면 결과가 달라지므로 VLAN·트렁크·EtherChannel을 먼저 끝내고 STP를 마지막에 확인한다는 순서의 이유를 적는다. Port-channel 비용 재지정(7장)처럼 앞 단계 설정이 뒤 단계에서 바뀌는 곳을 표시한다.
- 핵심 개념: 구축 순서, 점검표
- 확인 명령: 4~7장 확인 명령
- 그림 후보: 표 10-4 2계층 점검표

### 10.6 3계층·무선·IPv6 마무리와 저장
SVI와 `ip routing`, 층 스위치 기본 게이트웨이, WLC·LAP와 두 WLAN, SVI의 IPv6까지 올리고 마지막에 모든 장비를 저장한다. 채점에서 실패한 항목의 상세(detail) 칸을 읽고 해당 장의 확인 명령으로 돌아가는 흐름을 보인다. NB에서 경계 라우터·DHCP·HSRP가 붙을 자리(게이트웨이 주소 `.1`이 HSRP 가상 주소로 바뀜)를 예고한다.
- 핵심 개념: 마무리 저장, 실패 항목 추적
- 확인 명령: `show ip interface brief`, WLC 설정 창, `show ipv6 interface brief`, `copy running-config startup-config`
- 그림 후보: 화면 10-1 채점 결과 창의 실패 항목과 detail

## 실습
### 실습 10-1 실기 평가 1 — 기초 장비 설정 (60분) — 랩 `na-10a-basics-assessment`
- 상황: 공장 초기 상태 장비 세 대(R1, S1, S2)와 PC 두 대. 본사 실습용 임시 블록 `10.20.200.0/24`를 `/26` 넷으로 나눠 LAN-A·LAN-B에 쓴다.
- 하는 일: 주소 계산 → 세 장비 호스트 이름·enable secret·콘솔 암호·암호 암호화·배너·`no ip domain-lookup` → SSH(도메인, 사용자, RSA 1024, 버전 2, VTY SSH만) → R1 IPv4·IPv6·링크 로컬 `FE80::1`·설명, 스위치 관리 SVI와 게이트웨이 → PC 주소 → 저장.
- 확인: PC-A ↔ PC-B IPv4·IPv6 ping, S1 → PC-B, S2 → PC-A ping, PC-A `ssh -l netadmin 10.20.200.1`.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(na-10a-basics-assessment; test/labs-b.test.js·labs-b-alt.mjs)

### 실습 10-2 실기 평가 2 — 스위칭 종합 (90분) — 랩 `na-10b-switching-assessment`
- 상황: 누리마켓 본사 R1과 스위치 세 대, PC 네 대. VLAN 10·20·99·998·999, LACP 묶음, router-on-a-stick, DHCP, 포트 보안, Rapid-PVST를 요구한다.
- 하는 일: 지문 1~7 영역 순서대로. DHCP(5)·포트 보안(6) 영역은 열린 문제 1의 결정에 따른다.
- 확인: PC DHCP 주소(`.51`부터)와 `www.hq.nurimarket.example` ping, ADMIN → S1~S3·SRV ping, S3 VLAN 10 Fa0/4 Altn.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(na-10b-switching-assessment; test/labs-b.test.js·labs-b-alt.mjs)

### 실습 10-3 누리마켓 본사 2계층 구축 (약 60분) — 랩 `na-10c-hq-l2-build`(종합 평가 1)
- 상황: 본사 2개 층 장비가 케이블만 연결된 채 도착했다. 요구사항 문서의 2계층 부분을 구축한다.
- 토폴로지: `HQ-D1`·`HQ-D2`(L3 스위치, Fa0/23-24 직결 2가닥), `HQ-A1`·`HQ-A2`(Gi0/1 → `HQ-D1`, Gi0/2 → `HQ-D2`), 층마다 부서 PC 3대(VLAN 10·20·30, Fa0/1·7·13), 관리 PC NMS1(`HQ-A1` Fa0/24, VLAN 99, `10.20.99.100`).
- 시작 상태: 호스트 이름만 있음. PC 주소·게이트웨이는 들어 있음(IPv4).
- 하는 일: 네 스위치 VLAN 10·20·30·40·99·999와 이름 → 층 스위치 액세스 포트(Fa0/1-6 VLAN 10, 7-12 VLAN 20, 13-18 VLAN 30, Fa0/24 VLAN 99)와 미사용 포트 Fa0/19-23 shutdown → 업링크 트렁크(nonegotiate, native 999, 허용 10,20,30,40,99) → `HQ-D1`–`HQ-D2` LACP Po1 트렁크 → Rapid-PVST, VLAN 10·20·99 루트 `HQ-D1`, 30·40 루트 `HQ-D2`, Po1 비용 → 사용자 포트 PortFast·BPDU Guard → 관리 SVI(`HQ-D1` `10.20.99.1`, `HQ-D2` `.3`, 층 스위치 `.11`·`.12`)와 기본 게이트웨이 → 네 스위치 저장.
- 확인: 4~7장 확인 명령, 같은 VLAN 층 사이 ping, NMS1 → 네 스위치 관리 주소 ping.
- 원상복구: 랩 다시 불러오기. 실습 10-4 `na-10d`는 이 끝 상태를 시작 상태로 넣어 둔다.
- 엔진: 검증+(na-10c-hq-l2-build; test/labs-na.test.js에서 다른 정답(priority 값, Po1 비용 3, 전역 PortFast·BPDU Guard 기본값, `write memory`) 100%, `HQ-A2` 저장 안 함·Po1 비용 없음·Po1 비용 6·미사용 포트 켜 둠·`HQ-A2` 업링크 VLAN 99 누락이 각각 실패). 전역 PortFast 기본값을 업링크를 트렁크로 바꾸기 전에 넣으면 업링크가 BPDU Guard로 err-disabled 된다(실제 장비와 같음, 원고의 주의 상자).

### 실습 10-4 누리마켓 본사 3계층·무선·IPv6 완성 (약 60분) — 랩 `na-10d-hq-l3-complete`(종합 평가 2)
- 상황: 2계층이 끝난 본사에 부서 사이 통신, 무선, IPv6를 올리고 n1을 완성한다.
- 토폴로지: 실습 10-3 끝 상태 + WLC1(`HQ-D1` Fa0/1 트렁크), LAP1·LAP2(층 스위치 Fa0/19), 직원 노트북 STAFF1(LAP1 근처)·손님 노트북 GUEST1(LAP2 근처), RADIUS 서버 SRV(`HQ-A2` Fa0/24, VLAN 99, `10.20.99.10`).
- 시작 상태: 2계층 정답 적용·저장됨. `HQ-D1`의 무선 사용자용 DHCP 풀(VLAN 10·40, `.1`~`.50` 제외), SRV의 RADIUS 서비스(클라이언트 WLC1, 직원 계정), 노트북 두 대의 무선 프로필과 DHCP 설정은 미리 넣어 두었다(NB 4장·NH 5장 전이므로, 열린 문제 2).
- 하는 일: `HQ-D1` `ip routing`과 SVI `10.20.v.1`(v = 10·20·30·40) → `HQ-D1` Fa0/1 트렁크(nonegotiate, native 999, 허용 10,40,99) → 층 스위치 Fa0/19를 VLAN 99 액세스로 열고 PortFast·BPDU Guard → LAP 고정 주소(`10.20.99.21`·`.22`)와 정적 컨트롤러 `10.20.99.5` → WLC 관리 인터페이스(`10.20.99.5`, VLAN 99)·동적 인터페이스(staff VLAN 10, guest VLAN 40), RADIUS 등록, WLAN 직원(NURI-STAFF, WPA2-Enterprise, staff)·손님(NURI-GUEST, WPA2-PSK, guest) → `HQ-D1` `ipv6 unicast-routing`과 SVI `2001:db8:20:v::1/64`·`fe80::1`(v = 10·20·30) → PC SLAAC → 바꾼 스위치 저장.
- 확인: `show ip interface brief`, `show ipv6 interface brief`, WLC "AP·클라이언트" 탭, 노트북 `netsh wlan show interfaces`·`ipconfig`, VLAN 사이 IPv4·IPv6 ping.
- 원상복구: 랩 다시 불러오기. NB 1장이 이 끝 상태에 경계 라우터를 더해 시작한다.
- 엔진: 검증+(na-10d-hq-l3-complete; test/labs-na.test.js에서 다른 정답(WLAN ID·프로필·인터페이스 이름 다름) 100%, `ip routing` 누락·WLC 트렁크 VLAN 99 누락·LAP2 포트 꺼짐·`HQ-A1` 저장 안 함이 각각 실패). 직원 무선 VLAN은 10(영업)으로 두었다. IPv6 PC 사이 ping의 목적지(SLAAC 주소)는 랩 파일이 장비 MAC에서 계산한다.

## 채점
- na-10a-basics-assessment: 배점표 6영역. `config`(호스트 이름, enable secret, 콘솔, 암호 암호화, 배너, `no ip domain-lookup`, 도메인·사용자·SSH v2, IPv6 라우팅, 설명, 스위치 게이트웨이), `remote`(SSH 성공·텔넷 거부), `show`(`show ip interface brief`, `show ipv6 interface brief`, PC `ipconfig` 주소·마스크·게이트웨이), `saved`(세 장비), `ping`(IPv4·IPv6·스위치 → PC).
- na-10b-switching-assessment: 배점표 7영역(합계 100점). `show`(`show vlan brief` 이름, `show interfaces status` disabled, `show interfaces trunk` native·허용, `show etherchannel summary`, `show ip dhcp binding`, `show port-security interface`, `show spanning-tree vlan` rstp·우선순위·Altn), `vlan`, `trunk`, `config`(nonegotiate, 하위 인터페이스, 게이트웨이, sticky, 엣지 포트), `hostIp`(DHCP 3대), `stpRoot`(VLAN 20·30·50 S1), `ping`.
- na-10c-hq-l2-build(검사 48개, 53점): `vlan`(이름), `show`(`show vlan brief`의 액세스 포트, `show interfaces status`의 미사용 포트 disabled, `show interfaces trunk`의 native 999·허용 목록, `show interfaces … switchport`의 Negotiation Off, `show etherchannel summary`의 Po1 SU LACP, `show spanning-tree`의 rstp·우선순위 28672·Po1 Root FWD·층 스위치 Altn BLK·Edge), `stpRoot`(VLAN 10·20·99 `HQ-D1`, 30·40 `HQ-D2`), `config`(Po1 nonegotiate, BPDU Guard, 관리 주소와 기본 게이트웨이), `ping`(같은 VLAN 층 사이, NMS1 → 네 관리 주소), `saved`(네 스위치).
- na-10d-hq-l3-complete(검사 34개, 38점): `config`(`ip routing`, `ipv6 unicast-routing`, Fa0/19 PortFast·BPDU Guard), `show`(`show ip interface brief` SVI up/up, `show interfaces trunk`의 Fa0/1 native 999·허용 10,40,99, `show ipv6 interface brief`, PC `ipv6config`), `vlan`(Fa0/19·Fa0/24 VLAN 99), `wireless`(LAP 조인, WLAN 보안·VLAN, 노트북 연결과 AP), `hostIp`(노트북 DHCP 주소), `ping`(IPv4 4쌍, IPv6 2쌍), `saved`(`HQ-D1`·`HQ-A1`·`HQ-A2`).

## 영상
- 강의편(약 10분): 훅 — "요구사항 두 쪽, 장비 열 대, 제한 시간 90분. 어디부터 손대시겠어요?"(15초) → 요구사항을 표 네 개로 쪼개는 장면 → 구축 순서 흐름도와 순서가 바뀌면 생기는 문제(트렁크 전에 STP 확인) → 단계별 점검표 → 채점 실패 항목 detail을 읽고 장으로 돌아가는 흐름 → 누리마켓 n1 최종 구성도 → 정리: 팩 전체 요약과 NB(경계 라우터·DHCP·HSRP) 예고
- 실습편(약 10분): 랩 `na-10c-hq-l2-build` 초기화 → 설계 표를 화면 문서에 작성 → 단계별 구축(명령은 한 줄씩, 반복 구간은 결과만) → 중간 채점에서 Po1 비용 누락으로 STP 항목 실패 → 되감기, 비용 지정 → 저장 후 채점 100% → `na-10d-hq-l3-complete`의 무선·IPv6 확인 장면만 보임

## 실제 장비와의 차이
- 이 장 고유의 차이는 없다. 1~9장의 차이(STP 즉시 수렴, 부하 분산 없음, 무선 설정 창, SLAAC의 EUI-64 등)가 모두 적용된다. 원고에는 OUTLINE.md 6절의 팩 공통 목록을 가리킨다.
- `saved` 검사는 startup-config와 running-config를 줄 단위로 비교한다(src/grader/index.js 239~246행). 저장 뒤 아무 설정이나 바꾸면 실패한다는 것을 실습 전에 알린다.

## 확인 문제 후보
- 요구사항 문서 한 쪽을 주고 VLAN 표·포트 배정표를 작성하게 한다.
- 구축 순서를 "STP 루트 설정 → 트렁크 설정"으로 하면 어떤 확인 결과가 달라질 수 있는가?
- 채점 결과에 "S3 트렁크 native VLAN 99" 실패, detail에 `Fa0/3 on 802.1q trunking 1`이 보인다. 고칠 장비와 명령은?
- 실기 평가에서 설정을 모두 마친 뒤 마지막 1분에 해야 할 일과 그 확인 방법은?
- 누리마켓 n1에서 `HQ-D1`이 고장 나면 어떤 기능이 멈추는가? NB 7장에서 이것을 어떻게 보완하는지 예상해 쓰라.

## 참고 자료
- [1] Cisco Networking Academy, CCNA 과정의 Skills Assessment 형식(형식만 참고, 지문·주소는 새로 씀) (원고 쓸 때 URL 확인)
- [2] 1~9장 참고 자료 목록

## 열린 문제
1. 개념 순서 충돌: `na-10b`의 DHCPv4 영역(16점, NB 4장)과 포트 보안 영역(12점, NH 2장)은 NA에서 배우지 않는다. 100점 중 28점이다. 선택지: (가) `na-10b`를 NB 10장으로 옮기고 NA 10장은 새 랩 두 개로 평가, (나) 랩 변형을 만들어 두 영역을 시작 상태에 넣고 배점에서 뺌, (다) 그대로 두고 "NB·NH 뒤 다시 풀기" 과제로 지정. 소유자 결정.
2. `na-10d-hq-l3-complete`는 무선 클라이언트 DHCP(`HQ-D1` 풀)와 RADIUS 서버(SRV)를 시작 상태에 넣었다. 8장 열린 문제 1의 결정에 따라 학습자 과제로 옮길 수 있다. 직원 무선 VLAN은 10(영업)으로 두었다(SERIES.md 5절 "가칭"과 같음).
3. 종합 평가 수: content-pack-estimate.md 2절은 NA 종합 평가를 2개로 센다. 이 시놉시스는 새 랩 2개(`na-10c-hq-l2-build`, `na-10d-hq-l3-complete`)를 종합 평가로 두고, 목표 24개 안에 센다. 종합 평가를 24개와 따로 셀지 정한다.
4. 관리 주소: n1에서 `HQ-D1` Vlan99를 `10.20.99.1`, `HQ-D2`를 `.3`으로 두면 NB 7장 HSRP 도입 때 `HQ-D1`을 `.2`로 바꿔야 한다. SERIES.md 5절 규칙(가상 `.1`, 실제 `.2`·`.3`)에 맞춰 NA에서부터 `HQ-D1` `.2`·`HQ-D2` `.3`을 쓰고 게이트웨이만 `.1`로 둘 방법은 FHRP 없이는 없으므로, NA에서는 `.1`로 시작하는 것을 제안한다.

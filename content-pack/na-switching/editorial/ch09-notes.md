# 9장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 33c93fe에서 실측했고, 마무리 시점 HEAD 4dc6efc에서 check_outputs와 채점을 다시 돌렸다. 두 커밋 사이에 엔진 코드(src/, web/, labs/, test/) 변경은 없다.
- 도구 변경: `content-pack/tools/run_lab.mjs`에 `@host6 장비 주소/접두사 게이트웨이 | auto | off` 줄을 더했다(데스크톱 탭의 「IPv6 고정·자동(SLAAC)·끔」 + 「적용」과 같은 효과). 기존 줄의 동작은 바꾸지 않았다. 이 변경은 8장 커밋 4dc6efc에 함께 들어갔다. 작업 트리의 shoot.py `modalScroll`은 다른 장 작업자의 변경이다.
- 원고의 모든 명령 블록(C9-01~C9-45)을 `examples/ch09/verify-na-09a.txt`, `verify-na-09b.txt`로 다시 넣고 `tools/check_outputs.py --events`로 대조했다. 불일치 0줄(명령 ID 40개 284줄, 블록 밖 50줄). 출력이 없는 설정 블록은 C9-04, C9-19, C9-21, C9-33, C9-35이다.
- 채점(원고 절차 끝):
  - na-09a: 15개 항목 18/18점(100%). 시작 상태 1/18점(IPv4 ping만 통과). 정답 상태에서 `no ipv6 unicast-routing`을 넣으면 8/18점(routing, PC SLAAC 주소 3개, PC10-2 게이트웨이, 부서 PC가 보내는 IPv6 ping 3개 실패. 같은 VLAN의 PC30-2 → FS1도 전역 주소가 없어 실패). 원고 실습 9-3의 해당 문장을 이 실측으로 고쳤다.
  - na-09b: 12개 항목 18/18점(100%). 시작 상태 1/18점.
- 예제 `C09-*.txt` 세 개를 붙여 넣는 순서로 run_lab에 넣었다. na-09a는 HQ-D1 붙여 넣기만으로 5/18점, PC IPv6 설정(`@host6`)을 더한 뒤 18/18점. na-09b는 PC 설정을 더한 뒤 18/18점. 첫 줄 `!` 주석은 오류 없이 무시된다.
- 주소 계산: 원고의 모든 압축 표기, EUI-64 인터페이스 ID, 링크 로컬, 요청 노드 멀티캐스트 주소를 python `ipaddress`로 계산해 맞췄다(HQ-D1 Vlan10 `009a.1e00.a380` → `FE80::29A:1EFF:FE00:A380`, FS1, PC10-1, PC30-1, EAST Gi0/0 `00b6.0b4d.3101` → `2001:DB8:30:10:2B6:BFF:FE4D:3101`, PC-E1, PC-W1, 확인 문제 1·2의 답).
- RFC 대조: 표기(RFC 4291 2.2, RFC 5952 4절), 주소 종류와 범위(RFC 4291 2.4·2.5.6·2.7), 문서용 접두사(RFC 3849), NDP 메시지 종류·홉 제한 255·요청 노드 멀티캐스트(RFC 4861 4절·7.1.1·7.2.2), SLAAC 절차(RFC 4862 5.3~5.5), 이더넷 멀티캐스트 MAC `33:33`(RFC 2464 7절), EUI-64 변환(RFC 4291 부록 A), 이중 스택(RFC 4213), 임시 주소(RFC 8981), 고정 IID 권고(RFC 8064). URL은 원고 참고 자료 [1]~[11].
- Windows 기본값 근거: 이 PC(Windows 11 Pro 10.0.26300)에서 `netsh interface ipv6 show global`의 `Randomize Identifiers : enabled`, `netsh interface ipv6 show privacy`의 `Use Temporary Addresses : enabled`를 확인했다.
- 화면 9-1~9-8은 `tools/shoot.py na-switching 09`(지시 `manuscript/shots/ch09.json`)로 찍고 모두 열어 캡션과 맞췄다. 픽셀 크기: 1720×860, 800×1496, 798×844, 1720×1040, 1720×1120, 800×1496, 1520×1344, 1720×860(배율 2, 조판에서 1400px 판면에 맞춰 줄어든다). 화면 9-6은 재생이 16단계 중 15단계에서 멈춘 상태이며 캡션에 적었다. 화면 9-2·9-6은 화면을 찍는 별도 실행이다.
- 도식 9-1~9-7 렌더 폭: 756, 1066, 634, 1232, 1430, 906, 1294px. 9-2(1574px), 9-4(2486px), 9-7(1578px)은 처음에 1550px를 넘어 세로 배치·서브그래프 제거·라벨 줄이기로 다시 그렸다.

## 고친 사실(작성 중 실측으로 바로잡음)

- C9-12 8번 이벤트 시간: 처음 원고의 0.008을 실측 0.007로 고쳤다.
- 인터페이스 모드에서 `ipv6 unicast-routing`을 치면 `% Invalid input`이 난다고 썼던 문장을 지웠다. NetSim은 전역 명령으로 받아들이고 프롬프트가 `(config)#`로 바뀐다(실습 9-1 「결과가 다를 때」에 실측대로 씀).
- `ipv6 unicast-routing`을 뺀 상태의 채점 문장을 실측(8/18점, 같은 VLAN ping도 실패)으로 고쳤다.

## 확인이 필요한 사실(실제 장비와 다른 점)

- Windows의 SLAAC 인터페이스 ID: Windows는 기본으로 임의 IID와 임시 주소를 쓴다. 이 PC 한 대의 netsh로만 확인했다. 원고 9.7에 적었다.
- 라우터가 보내는 NA의 출발 주소: NetSim은 대상 주소(`2001:DB8:20:30::1`)를 출발 주소로 쓴다. RFC 4861 7.2.4는 NA를 보내는 인터페이스의 주소 하나를 쓰라고 하며, 실제 IOS가 전역 주소와 링크 로컬 중 무엇을 쓰는지는 확인하지 못했다. 원고는 출발 주소를 강조하지 않았다.
- (2026-12-07 엔진에서 고침, engine-defects.md) NS 출발 주소: NetSim은 늘 링크 로컬이다. RFC 4861 7.2.2는 NS를 일으킨 패킷의 출발 주소를 쓰도록 권한다(SHOULD). 원고 9.7에 적었다.
- Catalyst 3560·3750의 SDM 템플릿(`sdm prefer dual-ipv4-and-ipv6`) 요구: 모델·버전에 따라 다르다. 원고 9.7에 「일부 모델」로 적었다.
- 실제 IOS의 `show running-config` 안 IPv6 줄 순서: 원고에서 running-config를 싣지 않았다.
- Loopback 인터페이스의 자동 링크 로컬: NetSim은 Loopback0 자신의 MAC으로 만든다(WEST Loopback0 `FE80::272:F4FF:FE95:BB6A`). 실제 IOS는 장비의 이더넷 인터페이스 MAC을 빌려 쓰는 것으로 알고 있다. 원고는 이 값을 설명하지 않았다.
- Windows에서 존 ID 없이 `ping fe80::1`: 원고에서 쓰지 않았다.

## 시놉시스(chapters/09-ipv6.md)와 달라진 점

- 실습 두 개를 다섯 개로 나눴다. 9-1 HQ-D1 SVI 주소(9.3), 9-2 ARP와 NS·NA 비교(9.4), 9-3 SLAAC(9.5), 9-4 같은 PC의 IPv4·IPv6 ping 비교와 채점(9.6), 9-5 na-09b 두 사이트 이중 스택과 정적 경로. 시놉시스의 실습 9-1(30분)은 10분짜리 네 개가 됐다.
- 도식 번호: 도식 9-1을 학습 순서 도식으로 넣어 시놉시스의 도식 9-1~9-4가 9-2·9-3·9-4·9-5·9-6으로 밀렸고, 도식 9-7(na-09b 토폴로지)을 더했다. 화면은 9-1~9-8로 다시 매겼다.
- 9.4는 2장 토폴로지 대신 같은 VLAN 30에 FS1을 두고 IPv4 ping(ARP)과 IPv6 ping(NS·NA)을 나란히 보였다. 같은 SVI MAC이 두 방식으로 찾아지는 것을 비교하기 위해서이다.
- `clear ipv6 neighbors` 뒤 NS가 다시 보이는 시연은 엔진 결함 1 때문에 「NS 없이 표가 다시 채워진다」는 현재 동작으로 썼고 9.7에 차이를 적었다.
- `no ipv6 unicast-routing`으로 RA가 끊긴 증상(`No router advertisement received.`)을 실습 9-3에 더했다.
- IPv6를 끄고 IPv4 ping을 보내는 독립성 시험(C9-29)을 더했다.
- 시놉시스의 「두 ping 목록을 나란히 놓은 화면」 대신 표 9-6으로 두 ping의 이벤트를 비교했다.
- 열린 문제 1(정적 경로): 「따라 입력, NB 1장에서 설명」으로 썼다. 열린 문제 3(RS·RA를 시뮬레이션에서 볼 수 없음): 도식 9-5(순서도)로 보이고 9.7에 적었다. 열린 문제 4: 9.2에 썼다.
- 확인 문제는 시놉시스 후보 여섯 개를 따랐다. 2번은 링크 로컬 주소까지 묻도록 넓혔다.

## 발견한 엔진 결함(재현 방법)

2026-12-07: 2와 10의 IPv6 부분, 7은 엔진에서 고쳤다(engine-defects.md D-16·D-14). NS 출발 주소는 NS를 일으킨 패킷의 출발 주소(그 인터페이스의 주소일 때), 라우터는 ND가 끝날 때까지 IPv6 패킷을 보관한다(RFC 4861 7.2.2). 원고 C9-12 NS·NA의 L3 줄과 설명, 9.4 NA(6번)의 목적지, C9-41(이제 네 번 모두 응답)과 설명을 고치고 9.7의 NS 출발 주소 항목을 지웠다. 화면 9-3을 다시 찍었다. 10의 IPv4 부분(C9-32 두 개 손실)은 IOS 동작과 같아 그대로 둔다. 1·3·4·6·8·9·11은 보류, 5는 RFC에 맞는 동작이라 결함 아님(engine-defects.md B-09~B-16).


1. 패킷을 받은 쪽의 ND 캐시가 NS·NA 없이 채워진다. `clear ipv6 neighbors` 뒤 FS1이 ping을 보내면 HQ-D1의 이웃 표가 NS 없이 다시 채워지고, HQ-D1이 응답할 때도 NS를 보내지 않는다.
   - 재현: `examples/ch09/verify-na-09a.txt`의 C9-14~C9-16. 또는 C9-14 뒤 `@FS1`, `@sim on`, `ping -n 1 2001:db8:20:30::1`, `@sim list`. 이벤트 6개, NS·NA 없음. RFC 4861에서 이웃 캐시 항목은 NS·NA·RA 같은 ND 메시지로 생기며(7.2.3·7.2.5·6.3.4), 일반 패킷을 받은 것만으로는 생기지 않는다. 실제 장비는 캐시에 없는 상대에게 응답하기 전에 NS로 주소를 찾는다(7.2.2).
2. NS의 출발 주소가 늘 링크 로컬이다. RFC 4861 7.2.2는 NS를 일으킨 패킷의 출발 주소를 권한다.
   - 재현: C9-12의 `@sim show 2`. 전역 주소 `2001:DB8:20:30::10`에서 시작한 ping의 NS 출발 주소가 `FE80::29A:2BFF:FE06:7C01`이다.
3. RS·RA가 시뮬레이션 이벤트로 남지 않는다. PC를 IPv6 자동으로 바꾸면 바로 주소가 생기고 이벤트 목록은 비어 있다.
   - 재현: na-09a 정답 상태에서 `@sim on`, `@host6 PC10-1 off`, `@host6 PC10-1 auto`, `@sim list`. 이벤트 0개.
4. PC의 ND 캐시를 보거나 지우는 명령이 없다. `arp -d`는 ARP 표만 지운다. PC의 ND 캐시는 IPv6를 껐다 켜야 지워진다(실제 Windows는 `netsh interface ipv6 show neighbors`, `netsh interface ipv6 delete neighbors`).
5. NA의 출발 주소가 대상 전역 주소이다(위 「확인이 필요한 사실」). C9-12 `@sim show 4`.
6. `ipv6 unicast-routing` 전에도 `show ipv6 route`가 SVI의 C·L 경로를 보인다(5장 결함 3과 같은 계열).
   - 재현: `verify-na-09a.txt`의 C9-05까지 넣은 뒤 HQ-D1에서 `show ipv6 route`. 원고는 C9-08(routing 뒤)에서만 라우팅 표를 싣는다.
7. 5장 결함 2(라우터가 ARP를 시작하는 이벤트의 종류가 빈 칸)를 다시 확인했다.
   - 재현: na-09a 정답 상태에서 HQ-D1 `clear arp-cache`, `@PC10-1`, `@sim on`, `ping -n 1 10.20.30.10`, `@sim list`.
8. Loopback의 자동 링크 로컬이 루프백 자신의 MAC에서 나온다(위 「확인이 필요한 사실」). na-09b C9-34 출력.
9. SVI·라우터 인터페이스의 RA는 `/64` 접두사만 알린다. 다른 길이의 접두사로 SLAAC를 시험할 수 없다(RFC 4862도 이더넷 SLAAC는 /64 전제라 원고 영향 없음).
10. 라우터가 ND 캐시에 없는 다음 홉·목적지로 보내는 첫 패킷을 버린다. na-09b PC-W2 → PC-E2 첫 ping에서 3개가 손실된다(WEST → `2001:db8:ff::2`, EAST → PC-E2, 응답 길의 EAST → `2001:db8:ff::1`). 실제 IOS는 ND가 끝날 때까지 패킷을 잠시 보관하므로 첫 ping 손실이 이보다 적다. IPv4에서도 같은 동작(C9-32 `ping 10.30.10.99` 2개 손실).
    - 재현: `verify-na-09b.txt` C9-41. `@sim on`으로 같은 ping을 보내면 버림 이벤트 3개가 보인다.
11. DAD와 DHCPv6가 없다. `show ipv6 neighbors`의 Age는 늘 0, State는 늘 `REACH`이다. `show ipv6 interface`에는 `ND DAD is enabled` 줄이 있으나 DAD 이벤트는 없다. 원고 9.7에 적었다.

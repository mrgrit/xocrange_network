# 2장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 4994fae(2026-12-06 22:04). 엔진 코드(src/, web/, labs/, test/)는 고치지 않았다.
- 원고의 모든 명령 블록(C2-01~C2-29)과 본문에 실은 이벤트 상세·목록을 `examples/ch02/verify-na-02a.txt`·`verify-na-02b.txt`로 다시 넣고 `tools/check_outputs.py ... --events`로 대조했다. 결과 `불일치 0`.
- 채점: na-02a-mac-arp 14/14점(100%, 10개 항목 모두 통과), na-02b-broadcast-domain 15/15점(100%, 12개 항목 모두 통과). 두 스크립트 끝의 `@grade`로 확인했다. na-02a는 화면 2-5(브라우저 채점 창)에서도 같은 결과이다. na-02b 채점 창은 찍지 않았다.
- 화면 2-1~2-8(8장)은 `tools/shoot.py na-switching 02`(지시 `manuscript/shots/ch02.json`)로 찍었다. 찍은 화면의 이벤트 번호·MAC·TTL은 run_lab 출력과 같다.
- 도식 2-1~2-5(5개)는 `tools/render_diagrams.py`로 그렸다. 폭은 714·1472·1252·1276·922px. 도식 2-2는 처음에 2136px라 이름표를 줄여 다시 그렸다.

## 이 장 작업 중 고친 저자용 도구(content-pack/tools/)

기존 동작은 그대로 두고 기능만 더했다. ch01 검사 결과(불일치 2, README에 설명된 것)는 바뀌지 않았다.

- `run_lab.mjs`: `@sim on|off|clear`, `@sim list [ARP,ICMP]`, `@sim show N` 지시를 더했다. 목록은 화면의 이벤트 표와 같은 칸, 상세는 화면의 들어온 계층·나간 계층·장비 안 결정과 같은 문장을 찍는다.
- `shoot.py`: `pre`(촬영 전에 장비 명령을 화면 밖에서 넣음), `simWait`, `closeWindow`, `simFilter`, `simSelect`, `simCloseDetail` 키와 대상 `simdetail`(상세 창이 화면 높이 50%에서 잘리는 것을 피해 상세만 찍음)을 더했다. 이 키가 없는 지시 파일은 예전과 똑같이 동작한다.
- `check_outputs.py`: `--events` 옵션. 명령 블록에 딸리지 않은 언어 없는 코드 블록을 스크립트 전체 출력과 대조한다. 옵션을 주지 않으면 예전과 같다.

## 고친 사실(쓰는 도중)

- 표 2-3 8번 이벤트(PRN1이 보낸 ARP 응답)의 결정 문장을 `10.20.10.10 = 00fa.5f8c.3d01`로 바로잡았다. 처음에 대상 주소를 PC1 주소로 잘못 옮겨 적고 엔진 결함으로 오해했다. 엔진 출력은 처음부터 맞았다.
- 시놉시스 2.2의 `arp -d`를 본문에서는 `arp -d *`로 썼다. 실제 Windows에서 전체를 지우는 형태이다. 시뮬레이터는 둘 다 같은 결과이다.
- 시놉시스 「실제 장비와의 차이」의 "모르는 유니캐스트를 플러딩할 때 첫 복사본 이후는 이벤트를 생략한다"는 실측과 달라 원고에 넣지 않았다. 스위치 한 대에서는 플러딩한 복사본 네 개가 모두 이벤트로 나온다(아래 엔진 결함 3).

## 확인이 필요한 사실(실제 IOS·Windows와 다른 점)

원고 2.6에 적었다. 실장비·실제 Windows에서 출력 형식을 한 번 더 확인할 것.

- MAC 주소 표 노화가 없다. 실제 Catalyst 2960 기본 노화 시간 300초. 참고: https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/12-2_55_se/configuration/guide/scg_2960/swadmin.html (「Managing the MAC Address Table」, URL 확인 필요)
- 실제 2960의 `show mac address-table`에는 `STATIC`·`CPU` 항목(`0100.0ccc.cccc` 등)과 끝의 `Total Mac Addresses for this criterion:` 줄이 나온다. 시뮬레이터는 학습한 항목만 찍는다. C2-08·C2-17·C2-21 출력은 시뮬레이터 그대로이다.
- Cisco IOS 기본 ARP 시간 제한 4시간(본문 2.2). 참고: https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_arp/configuration/15-mt/arp-15-mt-book/arp-config-arp.html (URL 확인 필요)
- PC의 `arp -a` 형식: 실제 Windows는 `Interface: 10.20.10.11 --- 0xb` 머리 줄과 `00-ca-d3-18-5c-01` 형식 MAC을 쓴다. 시뮬레이터 `arp -d`는 인자와 관계없이 표 전체를 지운다. 실제 `arp -d *`는 관리자 권한이 필요하다. 참고: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/arp
- 주소가 없는 PC4의 `ipconfig`가 `0.0.0.0`을 보인다. 실제 Windows는 보통 DHCP, 서버가 없으면 169.254.0.0/16 자동 주소이다. 원고는 "고정 IP 모드에 주소가 없는 상태"로 설명했다.
- 실습 2-4에서 PC3(10.20.10.33/28)은 다른 네트워크의 PC1이 보낸 ARP 요청에 응답한다(대상 IP가 자기 주소이므로). 실제 Windows도 같게 응답하는지 실장비 확인 필요. 원고 설명은 시뮬레이터 동작을 따랐다.
- R1이 ARP를 시작하게 한 첫 패킷을 버리는 동작(C2-27 첫 `Request timed out.`)은 실제 IOS와 같다. 실제로는 첫 ping의 첫 응답이 `.`으로 빠지는 것이 흔하다.

## 시놉시스(chapters/02-packet-walk.md)와 달라진 점

- 실습 두 개(2-1 na-02a 30분, 2-2 na-02b 25분)를 절마다 나눠 실습 2-1~2-6으로 썼다. na-02a는 2-1~2-4(10·10·10·15분), na-02b는 2-5·2-6(10·15분). 합계 약 70분으로 시놉시스(55분)보다 길다.
- 실습 2-1~2-3은 PC1 → PRN1 ping으로 관찰하고, 시놉시스 실습 2-1의 문의 처리(PC3 마스크, PC4 주소)는 실습 2-4로 모았다.
- 그림 번호: 시놉시스의 도식 2-1~2-4는 원고에서 도식 2-2~2-5가 되었다(도식 2-1은 학습 순서 도식). 화면은 시놉시스 5장 후보에서 8장으로 늘었다(채점 화면 2장, ARP 상세, PC3 버림 이벤트 등). 표는 11개.
- 명령 줄임형 소개는 C2-25(`sh ip int br`) 한 곳에서 했다.
- 확인 문제는 6개. 시놉시스 후보 5개를 모두 쓰고, 실습 2-4 고장 찾기 문제(6번)를 더했다.
- 참고 자료: [4] IEEE 802.1Q 학습 절은 IEEE 802.1 작업 그룹 페이지(https://www.ieee802.org/1/)로 바꾸고, RFC 791(TTL)과 Microsoft `arp` 명령 설명서를 더했다. 원고 [1]~[7].

## 엔진 결함(재현 방법)

2026-12-07: 1~3은 엔진에서 고쳤다(engine-defects.md D-12·D-14). 원고 표 2-4·표 2-5와 2번 이벤트 결정, 실습 2-6의 8번·16번 이벤트(버림 이벤트가 8번에 합쳐져 이벤트가 44개 → 43개, 두 번째 에코 요청의 R1 통과가 17번 → 16번), 화면 2-8, 2.6의 결함 문장을 고쳤다. docs/sim-mode.md 「알아 둘 점」도 고쳤다.


1. 모르는 유니캐스트를 플러딩한 스위치 이벤트의 종류가 `전달`로 표시되고, 결정 3에 목적지 포트 하나만 적힌다(결정 2는 "VLAN 1에 플러딩"). 실제로는 다음 이벤트들에서 네 포트로 나간다.
   - 재현: 랩 na-02a-mac-arp → PC1 `ping 10.20.10.10` → HQ-A1 `enable`, `clear mac address-table dynamic` → 시뮬레이션 켬 → PC1 `ping -n 1 10.20.10.10` → 이벤트 2. 기대: 종류 `플러딩`, 결정 3에 Fa0/2·Fa0/3·Fa0/4·Fa0/10. 실제: 종류 `ICMP 전달`, 결정 3 "Fa0/10로 태그 없이 보냄". (run_lab: `@sim show 2`)
2. 라우터가 다음 홉 ARP를 기다리게 한 이벤트의 처리 결과가 비어 있다. 목록 종류 칸이 `ICMP`만 나온다.
   - 재현: 랩 na-02b-broadcast-domain → 정답 적용 → 시뮬레이션 켬 → PC1 `ping 10.20.20.15` → 이벤트 8(HQ-A1 Gi0/1 → R1 Gi0/0). 나간 계층 없음, 결정 3 "ARP 표에 10.20.20.15 없음 → ARP 요청 브로드캐스트". 종류 칸에 결과(예: 보류·대기)가 없다.
3. docs/sim-mode.md 「알아 둘 점」의 "모르는 유니캐스트를 플러딩할 때는 첫 복사본만 보이고 그 뒤 복사본은 생략한다"가 실측과 다르다. 결함 1의 재현에서 이벤트 3~6에 네 복사본이 모두 나온다(PC2·PC3·PC4는 버림, PRN1 수신). 문서와 엔진 중 어느 쪽이 맞는지 소유자 확인 필요.
4. (참고) 채점이 ping 검사를 실제로 실행하므로 `@grade`·채점 단추 뒤에는 ARP 표·MAC 주소 표가 채워진다. 시놉시스 열린 문제 2에 적힌 것과 같다. 원고에서는 채점을 각 실습의 마지막에만 두었다.

# 2장. 포트 보안

- 팩: NH 네트워크 보안 · 장 2 / 전체 8
- 선수: NA 2장(MAC 주소 표), NA 4장(액세스 포트), NA 6장(PortFast·BPDU Guard)
- 시나리오: 누리마켓 n2 → 본사 접근 스위치 HQ-A1의 감사 지적(빈 포트가 VLAN 1에 살아 있음, 아무 장비나 꽂으면 통신됨) 조치
- 분량 목표: 교재 약 20쪽 · 강의 영상 약 10분 · 실습 영상 약 10분
- 엔진: 검증(nh-02a-port-security), 검증+(nh-02b-access-edge-hardening). 빈 곳: MAC 폭주 공격, port-security aging

## 장의 질문
접근 스위치의 포트에 허가하지 않은 장비가 꽂히면 스위치는 무엇을 할 수 있는가?

## 학습 목표
1. 포트 보안의 최대 주소 수, sticky 학습, 고정 보안 주소를 설정하고 `show port-security` 출력으로 상태를 읽을 수 있다.
2. 위반 모드 shutdown·restrict·protect의 차이를 통신 결과와 위반 계수로 구분할 수 있다.
3. err-disabled 포트를 수동·자동으로 복구하고 원인을 기록할 수 있다.
4. 빈 포트 차단·주차 VLAN, BPDU Guard, protected port를 묶어 접근 포트 보강 기준을 세울 수 있다.

## 새로 설명하는 개념
- 포트 보안: 보안 MAC 주소 표, 최대 주소 수, 학습 방식(동적·sticky·고정)까지
- 위반 모드와 err-disabled 상태, `errdisable recovery`의 원인·간격
- 주차 VLAN(쓰지 않는 포트를 넣어 두는 VLAN)과 빈 포트 shutdown
- protected port: 같은 스위치의 보호 포트끼리 2계층 전달을 막는 동작까지(사설 VLAN과의 차이는 한 줄)
- MAC 폭주 공격의 원리: MAC 주소 표를 채워 플러딩을 유도한다는 것까지(설명만)

## 준비와 완료 기준
- 준비: nh-02a-port-security, nh-02b-access-edge-hardening.
- 완료 기준: 허가한 PC는 통신하고, 허가하지 않은 MAC은 위반 모드대로 처리되며, 빈 포트는 down, 키오스크 포트끼리는 통신하지 않고 채점이 100%.

## 절 구성
### 2.1 접근 포트가 위험한 이유
NA 2장의 MAC 주소 표 학습을 한 줄로 상기하고, 표가 가득 차면 스위치가 플러딩한다는 사실에서 MAC 폭주 공격의 원리를 설명한다. 회의실에 몰래 꽂은 소형 스위치처럼 허가하지 않은 장비가 생기는 경로를 누리마켓 감사 지적으로 보인다. 공격 자체는 엔진에 공격 단말이 없어 설명만 한다.
- 핵심 개념: MAC 주소 표, 플러딩, MAC 폭주
- 확인 명령: `show mac address-table`
- 그림 후보: 도식 2-1 MAC 주소 표가 찬 뒤의 플러딩 흐름

### 2.2 포트 보안의 구성 요소
`switchport port-security`를 켜고 최대 주소 수와 학습 방식을 바꿔 가며 `show port-security interface`의 각 칸(Port Status, Violation Mode, Maximum, Total MAC, Sticky, Last Source Address, Security Violation Count)을 읽는다. sticky로 배운 주소가 running-config에 들어가는 것을 확인하고 저장의 의미를 설명한다.
- 핵심 개념: 보안 MAC, sticky, 고정 보안 주소, 최대 주소 수
- 확인 명령: `show port-security`, `show port-security interface Fa0/1`, `show port-security address`
- 그림 후보: 화면 2-1 `show port-security interface` 출력의 칸 설명, 표 2-1 학습 방식 비교

### 2.3 위반 모드와 err-disabled
같은 위반을 shutdown·restrict·protect로 각각 일으켜 통신 결과, 포트 상태, 위반 계수를 표로 비교한다. shutdown 뒤의 err-disabled를 `show interfaces status`로 보고, `shutdown` → `no shutdown` 수동 복구와 `errdisable recovery cause psecure-violation` 자동 복구를 비교한다. 자동 복구는 실제 시간으로 흐르므로 간격을 짧게 잡는다.
- 핵심 개념: shutdown, restrict, protect, err-disabled, errdisable recovery
- 확인 명령: `show interfaces status`, `show errdisable recovery`, `show logging`
- 그림 후보: 표 2-2 위반 모드별 결과(실측), 화면 2-2 err-disabled 포트

### 2.4 접근 포트 보강 기준
빈 포트는 `shutdown`하고 주차 VLAN(예: VLAN 999)에 넣는다. 사용자 포트는 PortFast와 BPDU Guard를 함께 걸고, BPDU Guard 원인의 err-disabled도 자동 복구 대상으로 넣는다. 손님용 키오스크 포트끼리는 `switchport protected`로 2계층 통신을 막고 업링크로는 나가게 한다.
- 핵심 개념: 주차 VLAN, BPDU Guard, protected port
- 확인 명령: `show vlan brief`, `show spanning-tree`, `show interfaces status`
- 그림 후보: 도식 2-2 HQ-A1 포트 역할 배치(사용자·키오스크·빈 포트·업링크), 표 2-3 접근 포트 보강 점검표

## 실습
### 실습 2-1 포트 보안과 err-disabled 복구 (약 40분) — 랩 `nh-02a-port-security`
- 상황: 누리마켓 본사 경영지원팀에서 자리를 바꾼 PC 때문에 포트가 err-disabled 되었다는 신고. OFFICE-SW의 포트는 경영지원 VLAN 30(10.20.30.0/24)에 있고, NAS는 10.20.30.10이다.
- 하는 일: OFFICE-SW에서 장애 재현 → 옛 sticky 주소 삭제와 포트 재시작 → Fa0/1·Fa0/2 sticky·최대 1·shutdown → 회의실 Fa0/10 최대 2·restrict·고정 주소 → psecure-violation 자동 복구 120초.
- 확인: MEET-3 → NAS ping 실패, Fa0/10은 up 유지, `show port-security`의 위반 계수 증가.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증(nh-02a-port-security)

### 실습 2-2 접근 스위치 보강 (약 40분) — 랩 `nh-02b-access-edge-hardening` 검증+(nh-02b-access-edge-hardening)
- 상황: 감사 지적 6~8번. HQ-A1의 빈 포트가 모두 영업 VLAN 10에 켜져 있고 Fa0/20에는 허가하지 않은 노트북(STRAY-NB)이 붙어 있음, 사용자 포트에 포트 보안·BPDU Guard 없음, 매장 키오스크 두 대(KIOSK-A·B, VLAN 10)가 서로 접근됨. 게이트웨이는 HQ-D1 Vlan10(10.20.10.1).
- 하는 일: HQ-A1 콘솔에서 VLAN 999(PARKING) 생성 → 빈 포트(Fa0/3~10, Fa0/13~24, Gi0/2) access·VLAN 999·shutdown → 사용자 포트 네 개(Fa0/1·2, 키오스크 Fa0/11·12) 포트 보안(최대 2, restrict)·PortFast·BPDU Guard → 키오스크 포트 `switchport protected` → `errdisable recovery cause bpduguard`.
- 확인: KIOSK-A → KIOSK-B ping 실패, KIOSK-A → 게이트웨이 ping 성공, SALES-1 → KIOSK-B ping 성공(보호 포트끼리만 막힘), STRAY-NB → 게이트웨이 실패, 빈 포트 disabled.
- 원상복구: 랩 다시 불러오기.
- 엔진: 검증+(nh-02b-access-edge-hardening; 다른 정답·오답 검사 `test/labs-nh.test.js`)

## 채점
- nh-02a-port-security: `ping`(허용·차단), `show`(port-security, interfaces status, errdisable recovery), `config`(sticky·고정 주소, 옛 주소 absent), `iface`(Fa0/10 up).
- nh-02b-access-edge-hardening: `show`(`show interfaces status`의 Fa0/20 disabled·VLAN 999, notconnect 줄 absent로 빈 포트 모두 꺼짐 — 케이블 없는 포트는 shutdown 전에도 down/down이라 `iface`로는 가릴 수 없다), `vlan`(VLAN 999 PARKING에 빈 포트 소속), `show`(port-security interface의 restrict·최대 2, errdisable recovery의 bpduguard Enabled), `config`(PortFast·BPDU Guard, `switchport protected`), `ping`(STRAY-NB expect false, 키오스크 간 expect false, 키오스크 → 게이트웨이, SALES → 키오스크·게이트웨이 성공).

## 영상
- 강의편(약 10분): 회의실에 몰래 꽂힌 소형 스위치 한 대로 훅 → MAC 주소 표와 플러딩 도식 → 포트 보안 세 가지 학습 방식 → 위반 모드 비교표(실측) → err-disabled와 복구 → 접근 포트 보강 점검표 → 정리, 다음 편(DHCP 스누핑) 예고.
- 실습편(약 10분): nh-02a 초기화 → PC-NEW ping 실패와 err-disabled 확인 → sticky 주소를 먼저 안 지우고 `no shutdown`만 해서 다시 꺼지는 장면 → 원인 확인 후 제대로 복구 → 회의실 restrict와 위반 계수 → 채점 100%. nh-02b는 결과(키오스크 간 차단)만 보인다.

## 실제 장비와의 차이
- err-disabled 자동 복구 타이머는 실제 시간으로 흐른다(`src/engine/l2sec.js` 51~59줄). 녹화 때는 간격을 최소값(30초)으로 잡는다.
- port-security aging(`switchport port-security aging`)이 없다(`src/`에 `aging` 없음).
- `storm-control`은 설정과 표시만 되고 전달에 영향이 없다(`src/ios/config-l2sec.js` 162~170줄, `src/engine`에서 읽는 곳 없음).
- 단말 MAC 주소는 장비 이름에서 결정적으로 만들어진다(nh-02a 랩 주석). 실제 장비에서는 NIC마다 다르다.

## 확인 문제 후보
- `show port-security interface` 출력을 주고 위반이 몇 번, 어느 주소로 일어났는지 읽게 한다(목표 1).
- 같은 상황에서 restrict와 protect의 결과 차이를 위반 계수로 설명하게 한다(목표 2).
- err-disabled 포트에서 `no shutdown`만 하면 다시 꺼지는 이유를 답하게 한다(목표 3).
- 포트 24개짜리 스위치의 포트 역할표를 주고 보강 설정을 설계하게 한다(목표 4).

## 참고 자료
- [1] Cisco, Catalyst Switch Software Configuration Guide: Configuring Port Security (원고 쓸 때 URL 확인)
- [2] Cisco, Configuring Port-Based Traffic Control: Protected Ports (원고 쓸 때 URL 확인)
- [3] IEEE 802.1Q Bridges and Bridged Networks — MAC 주소 학습과 플러딩 (원고 쓸 때 URL 확인)

## 열린 문제
- 공격 단말이 들어오면: MAC 폭주 도구로 HQ-A1의 MAC 주소 표를 채우는 공격을 보이고, 포트 보안 전후의 MAC 주소 표·위반 계수·Syslog를 공격 일지와 대조한다. 지금은 허가하지 않은 PC를 꽂는 차단 시험까지만 한다.
- 빈 곳: MAC 폭주 공격, port-security aging, storm-control의 실제 동작.
- 랩 nh-02b는 2026-12-06에 썼다. nh-02a는 2026-12-06 결정에 따라 누리마켓 본사 경영지원 대역(VLAN 30, 10.20.30.0/24)으로 바꿨다.

# D-12. DHCP 릴레이 누락

- 팩: NG 장애 처리 드릴 · 드릴 12 / 20 · 계층 서비스 · 영상 V-11(앞부분)
- 선수: NG 3(DHCP 점검 순서)
- 바탕 랩: `nb-04a-dhcp`(누리마켓 본사 1·2층과 서버 대역, GW·SRV·SW-A·SW-B)
- 예상 시간: 20분
- 엔진: 검증+(ng-d12-dhcp-relay)

## 상황(티켓)
INC-D12(신고: 2층 개발팀). "2층 PC들이 오늘 아침 켜자마자 네트워크가 안 된다. 1층은 정상이다. 어제 GW 인터페이스 설명을 정리했다."

## 토폴로지(바탕 랩)
GW Gi0/0은 1층 영업 LAN-A(10.20.10.0/24, VLAN 10, GW가 풀 FLOOR1로 DHCP 서버), Gi0/1은 2층 개발 LAN-B(10.20.20.0/24, VLAN 20), Gi0/2는 서버 대역(10.20.100.0/24)이다. SRV(10.20.100.5)가 LAN-B용 DHCP 풀 FLOOR2(10.20.20.100부터)와 사내 DNS(intra.nurimarket.example → 10.20.100.5)를 맡는다. LAN-B 요청은 GW Gi0/1의 `ip helper-address 10.20.100.5`로 SRV에 중계된다.

## 주입
```
GW
interface GigabitEthernet0/1
 no ip helper-address 10.20.100.5
```
뒤이어 PC-B1·PC-B2에서 `ipconfig /release`, `ipconfig /renew`.

## 증상
PC-B1·PC-B2가 169.254.x.x 주소를 받는다. 2층에서 이름 풀이와 서버 통신이 모두 안 된다. 1층 PC와 SRV는 정상이다.

## 기대 진단 경로
1. 증상: 한 층 전체가 주소를 못 받는다. 그 층의 DHCP 서버는 다른 서브넷(서버 대역의 SRV)에 있다.
2. 가설: (가) SRV DHCP 서비스·풀, (나) GW 릴레이, (다) 2층 스위치·VLAN.
3. 확인 명령: PC-B1 `ipconfig /all`(169.254.x.x/16, DHCP Servers 0.0.0.0) → GW `show ip interface GigabitEthernet0/1`("Helper address is not set") → `show running-config interface GigabitEthernet0/1`.
4. 원인: 인터페이스를 정리하면서 helper 줄을 지웠다. 브로드캐스트 DHCP 요청이 라우터를 넘지 못한다.

## 조치
```
GW
interface GigabitEthernet0/1
 ip helper-address 10.20.100.5
```
PC-B1·PC-B2에서 `ipconfig /renew`.

## 재발 확인
PC-B1 `ipconfig /all`(10.20.20.100 이상, DNS 10.20.100.5), PC-B1 `ping intra.nurimarket.example`(Reply from 10.20.100.5), `ping` SRV. 저장한다.

## 장애 보고서 요구 항목
DHCP 요청이 라우터를 넘는 원리(브로드캐스트 → 유니캐스트 중계), 확인 명령과 결과, 조치, 재발 방지(인터페이스 정리 작업 전후 `show running-config interface` 비교).

## 난이도
중. 1층이 정상이라 서버 문제를 먼저 의심하기 쉽다.

## 채점
바탕 랩 검사 전체. 시뮬레이터에서 주입 뒤 helper, b1, b2, b1-range, dns가 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-11 앞부분(약 5분): 티켓 → 169.254 주소의 뜻 → DHCP 경로 도식(PC → GW → SRV) → `show ip interface`의 Helper 줄 → 조치·재요청 → 채점. 이어서 D-13으로 "주소는 받는데 충돌" 사례.

## 엔진
검증+(ng-d12-dhcp-relay). 랩 파일 `labs/src/ng-d12-dhcp-relay.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·`debug ip dhcp server`

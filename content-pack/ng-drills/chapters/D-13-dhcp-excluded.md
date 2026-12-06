# D-13. DHCP 제외 범위 누락으로 주소 충돌

- 팩: NG 장애 처리 드릴 · 드릴 13 / 20 · 계층 서비스 · 영상 V-11(뒷부분)
- 선수: NG 3, D-12
- 바탕 랩: `nb-04a-dhcp` + 고정 주소 프린터 PRN-A(10.20.10.2/24, 게이트웨이 10.20.10.1, 웹 관리 화면, SW-A Fa0/3)를 더한 변형
- 예상 시간: 25분
- 엔진: 검증+(ng-d13-dhcp-excluded)

## 상황(티켓)
INC-D13(신고: 1층 영업팀). "2층에서 1층 프린터 PRN-A 웹 관리 화면이 안 열린다. 그런데 `ping 10.20.10.2`는 된다. 어제 GW의 DHCP 설정을 정리하고 임대 기록을 지웠다."

## 토폴로지(바탕 랩)
D-12와 같다. LAN-A(10.20.10.0/24)의 10.20.10.1~20은 장비용으로 남기고 DHCP로 주지 않는 것이 설계다(`ip dhcp excluded-address 10.20.10.1 10.20.10.20`, 첫 임대 10.20.10.21). 변형에서는 PRN-A를 SW-A Fa0/3에 붙이고 10.20.10.2를 고정으로 준다.

## 주입
```
GW
no ip dhcp excluded-address 10.20.10.1 10.20.10.20
clear ip dhcp binding *
```
뒤이어 PC-A1·PC-A2에서 `ipconfig /release`, `ipconfig /renew`.

## 증상
PC-A1이 10.20.10.2를, PC-A2가 10.20.10.3을 받는다. 2층 PC-B1에서 10.20.10.2로 `ping`은 응답하지만 `curl http://10.20.10.2`는 "Connection refused"로 거부된다. GW `show ip arp`의 10.20.10.2 항목이 PRN-A가 아닌 PC-A1의 MAC이다.

## 기대 진단 경로
1. 증상: 주소 하나에서 `ping`과 웹이 다르게 반응한다. 응답하는 장비가 프린터가 아닐 수 있다.
2. 가설: (가) 프린터 웹 서비스 중지, (나) 주소 중복, (다) ACL.
3. 확인 명령: GW `show ip arp`(10.20.10.2의 MAC) → PC-A1 `ipconfig /all`(10.20.10.2, 같은 MAC) → GW `show ip dhcp binding`(10.20.10.2를 PC-A1에 임대) → `show running-config | include excluded`(출력 없음) → `show ip dhcp pool`(Excluded addresses 0, 범위 10.20.10.1~254).
4. 원인: 제외 범위가 지워진 상태에서 임대 기록을 비우자 풀의 앞쪽 주소부터 나가 고정 장비 주소와 겹쳤다.

## 조치
```
GW
ip dhcp excluded-address 10.20.10.1 10.20.10.20
clear ip dhcp binding *
```
PC-A1·PC-A2에서 `ipconfig /release`, `ipconfig /renew`.

## 재발 확인
PC-A1 `ipconfig`(10.20.10.21), GW `show ip dhcp binding`(10.20.10.21, 10.20.10.22), GW `show ip arp`의 10.20.10.2가 PRN-A의 MAC, PC-B1 `curl http://10.20.10.2`(HTTP/1.1 200 OK). 저장한다.

## 장애 보고서 요구 항목
ARP 표로 실제 응답 장비를 찾은 과정, 임대 기록, 원인, 조치, 재발 방지(고정 주소 장비 목록과 제외 범위 대조, `clear ip dhcp binding *` 전 확인).

## 난이도
중. `ping` 성공이 "프린터가 살아 있다"는 뜻이 아니라는 것을 알아야 한다.

## 채점
바탕 랩 검사 전체 + 추가 `tcp`(prn-web: PC-B1 → 10.20.10.2:80). 변형 랩(PRN-A 추가)도 정답 상태에서 100%다. 시뮬레이터에서 주입 뒤 excl, binding, prn-web이 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-11 뒷부분(약 6분): 티켓 "ping은 되는데 웹은 안 된다" → GW ARP 표의 MAC 비교 → 임대 기록 → 제외 범위 없음 → 조치·재요청 → ARP가 프린터로 돌아옴 → 채점.

## 엔진
검증+(ng-d13-dhcp-excluded). 랩 파일 `labs/src/ng-d13-dhcp-excluded.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기·DHCP 충돌 확인

## 실제 장비와의 차이
IOS DHCP 서버는 주소를 주기 전에 ping으로 사용 여부를 확인하고, 응답이 있으면 그 주소를 충돌 목록(`show ip dhcp conflict`)에 넣고 건너뛴다. 단말도 받은 주소를 ARP로 확인한다. 시뮬레이터에는 두 확인이 모두 없어(`src/engine/forward.js` 419~435행) 충돌이 그대로 생긴다. 실제 장비에서 같은 고장은 "주소가 몇 개 건너뛰어 나간다"는 덜 분명한 증상이 된다.

## 열린 문제
바탕 랩에 PRN-A를 더해야 하므로 nb-04a를 고친 변형 랩이 필요하다. 충돌 확인이 엔진에 들어오면 증상과 진단 경로(`show ip dhcp conflict`)를 다시 써야 한다(OUTLINE 8절 결정 5).

# D-15. DHCP의 DNS 서버 주소 오류

- 팩: NG 장애 처리 드릴 · 드릴 15 / 20 · 계층 서비스 · 영상 V-13
- 선수: NG 3(이름 풀이 확인)
- 바탕 랩: `nb-04a-dhcp`
- 예상 시간: 15분
- 엔진: 검증+(ng-d15-dns-server)

## 상황(티켓)
INC-D15(신고: 1층 영업팀). "1층에서 사내 포털(intra.nurimarket.example)이 안 열린다. 2층은 된다. 1층 PC의 인터넷 설정은 건드리지 않았다."

## 토폴로지(바탕 랩)
D-12와 같다. 1층 LAN-A는 GW의 풀 FLOOR1에서 주소를 받고, DNS 서버로 SRV 10.20.100.5를 받아야 한다. 2층은 SRV의 풀 FLOOR2에서 받는다.

## 주입
```
GW
ip dhcp pool FLOOR1
 no dns-server 10.20.100.5
 dns-server 10.20.100.6
```
뒤이어 PC-A1·PC-A2에서 `ipconfig /renew`.

## 증상
PC-A1에서 `ping intra.nurimarket.example`이 "Ping request could not find host"로 이름을 풀지 못한다. `ping 10.20.100.5`는 성공한다. 2층 PC는 정상이다.

## 기대 진단 경로
1. 증상: 주소로는 되고 이름으로는 안 된다. 1층만 그렇다.
2. 가설: (가) DNS 서버 장애, (나) 1층 PC가 받은 DNS 주소, (다) 경로상 UDP 53 차단.
3. 확인 명령: PC-A1 `ipconfig /all`(DNS Servers 10.20.100.6) → `nslookup intra.nurimarket.example`(Server: [10.20.100.6], DNS request timed out) → 2층 PC-B1 `nslookup`(Server 10.20.100.5, Address 10.20.100.5로 성공, (가) 버림) → GW `show ip dhcp pool FLOOR1`, `show running-config | section dhcp pool`(dns-server 10.20.100.6).
4. 원인: 풀 설정의 DNS 주소 오타.

## 조치
```
GW
ip dhcp pool FLOOR1
 no dns-server 10.20.100.6
 dns-server 10.20.100.5
```
PC-A1·PC-A2에서 `ipconfig /renew`.

## 재발 확인
PC-A1 `ipconfig /all`(DNS 10.20.100.5), `ping intra.nurimarket.example`(Reply from 10.20.100.5). 저장한다.

## 장애 보고서 요구 항목
"주소로 되고 이름으로 안 됨"에서 세운 가설, 비교 대상(2층)으로 서버 장애를 배제한 근거, 조치, 재발 방지(풀 설정 변경 후 단말 한 대로 이름 풀이 확인).

## 난이도
하.

## 채점
바탕 랩 검사 전체 + 추가 `show`(a1-name: PC-A1 `ping intra.nurimarket.example`에 "Reply from 10.20.100.5:"). 시뮬레이터에서 주입 뒤 a1-dns, a1-name이 실패했다. 조치 뒤 100%, 저장·불러오기 후에도 100%다.

## 영상 시놉시스
V-13(약 5분): 티켓 → 주소 `ping` 성공·이름 실패 → `ipconfig /all`의 DNS 줄 → 2층과 비교 → 풀 설정 → 조치·재요청 → 채점.

## 엔진
검증+(ng-d15-dns-server). 랩 파일 `labs/src/ng-d15-dns-server.mjs`(`tools/lab-kit.mjs`의 `drill()`: 바탕 랩 정답 상태 + 주입). `test/labs.test.js`(시작 < 100%, 조치 100%, 저장·불러오기 후 100%)와 `test/labs-ng.test.js`(저장한 시작 상태의 실패 검사 목록, 다르게 쓴 조치 100%, 틀린 조치 두 가지의 남는 실패 검사) 통과, 2026-12-06. / 빈 곳: 드릴 자동 생성기

## 열린 문제
바탕 검사 a1-dns(`labs/src/nb-04a-dhcp.mjs` 71행)의 정규식이 `10.20.100.5` 뒤를 묶지 않아, 잘못된 주소를 10.20.100.50으로 주입하면 a1-dns가 그대로 통과한다(2026-12-06 재확인, 이때는 추가 검사 a1-name만 실패). 그래서 잘못된 주소를 10.20.100.6으로 하고 `ping` 응답 주소를 끝까지 묶은 추가 검사를 넣었다. 바탕 랩 검사 정규식에 끝 경계를 넣는 수정이 필요하다(랩 수정은 이 작업 범위 밖).

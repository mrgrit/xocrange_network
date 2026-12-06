# NF 네트워크 일상 운영 — 팩 구성안 (초안)

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 엔진 근거의 기준 커밋 `54ab2e9`.
- 선수 팩: NB 라우팅과 IP 서비스(NA 포함). NC는 필요 없다.
- 시나리오: 누리마켓 n2(본사·부산 물류센터, OSPF·DHCP·NAT·ACL·HSRP) 위에서 매일 하는 운영 업무를 한다. 팩이 끝나면 모든 장비가 같은 시간·같은 로그 서버·같은 관리 접속 규칙을 쓰고, 장비별 백업 파일과 변경 기록이 관제 서버 NOC-SRV에 쌓인 상태가 된다.
- 규모: 8장, 실습 16개(16 / 목표 16). 처음 보유한 3개는 nf-04a-mgmt-services, nf-02a-backup-upgrade, nf-03a-password-recovery이고, 2026-12-06에 새 랩 13개를 썼다(아래 표).
- 새 랩 13개의 검증 상태: `test/labs.test.js`(시작 < 100%, 정답 100%, 저장·불러오기 후 100%)와 `test/labs-ndnf.test.js`(랩마다 다른 정답 1개와 핵심 설정 하나를 바꾼 오답 3~4개, 실패 항목 id까지 대조)를 통과한다. 새 랩은 공통 축소망을 `labs/src/nf-01a-backup-restore.mjs`의 `buildOps`·`OPS_TOPOLOGY`로 나눠 쓴다(ISP1, HQ-R1, HQ-D1, NOC-SRV, HQ-A1, OPS-PC, HQ-PC1, BS-R1, BS-SW1, BS-PC1).
- 형식: 운영 팩이므로 실습의 「상황」은 운영 티켓(번호, 요청자, 요청 내용, 완료 조건)으로 쓴다. 변경 실습은 백업 → 한 가지 변경 → 확인 → 저장 → 원상복구 순서를 지킨다(SERIES.md 3절).

## 1. 시나리오 주소(제안)

PLAN.md 6절 2번(실습을 시나리오 주소로 바꿀지)은 2026-12-06에 정했다(SERIES.md 5절). 보유 3개 랩은 누리마켓 주소로 바꿨다. nf-02a는 부산 BR1(LAN `10.30.10.0/24`, 본사와 링크 `10.255.0.0/30`)과 본사 서버 대역의 TFTP 서버 SRV `10.20.100.10`, nf-03a는 부산 경계 라우터 EDGE(LAN `10.30.10.0/24`, ISP2 `198.51.100.0/30`), nf-04a는 부산 OFFICE(LAN `10.30.10.0/24`)와 본사 관제 서버 NOC `10.20.100.20`(도메인 `nurimarket.example`)을 쓴다. 새로 쓰는 13개 랩은 아래 주소를 쓰는 것으로 제안한다.

| 장비 | 역할 | 관리 주소 |
|---|---|---|
| NOC-SRV | 관제 서버(TFTP·FTP·Syslog·NTP·DNS) | `10.20.100.20/24` (본사 서버 대역, nf-04a의 NOC와 같은 주소) |
| HQ-R1 | 본사 경계 라우터 | 루프백 `10.0.20.1/32` |
| HQ-D1 | 분배 L3 스위치(VLAN 10·99·100 게이트웨이) | 루프백 `10.0.20.2/32`, SVI `10.20.99.1`(새 랩에서는 HQ-D2 없이 HQ-D1이 게이트웨이를 맡는다) |
| HQ-A1·HQ-A2 | 접근 스위치 | `10.20.99.11`·`.12`, 기본 게이트웨이 `10.20.99.1`(HQ-A2는 nf-03b·nf-06a에만 있다) |
| BS-R1 | 부산 물류센터 라우터 | 루프백 `10.0.30.1/32` |
| BS-SW1 | 부산 접근 스위치 | Vlan1 `10.30.10.2/24`(nf-07a는 Vlan99 `10.30.99.2`) |
| OPS-PC | 운영자 PC | `10.20.99.20/24` |

## 2. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 설정 파일과 백업·복원 | `nf-01a-backup-restore`, `nf-01b-unsaved-reload`, 참고 `nf-02a-backup-upgrade`(백업 단계) | 저장소를 확인하고 TFTP·FTP로 백업, 옛 startup-config를 백업으로 복원, 저장 누락 사고 복구 | 검증+(nf-01a-backup-restore), 검증+(nf-01b-unsaved-reload), 검증(nf-02a) |
| 2 IOS 이미지 관리와 업그레이드 | `nf-02a-backup-upgrade`, `nf-02b-flash-space-upgrade` | 플래시 용량 계산, 옛 이미지 정리, 업그레이드와 boot system 예비 이미지 | 검증+(nf-02a), 검증+(nf-02b-flash-space-upgrade) |
| 3 암호 복구와 설정 레지스터 | `nf-03a-password-recovery`, `nf-03b-switch-password-recovery`, `nf-03c-rommon-image-restore` | 라우터·스위치 암호 복구, ROMMON에서 이미지 내려받기 | 검증+(nf-03a), 검증+(nf-03b-switch-password-recovery), 검증+(nf-03c-rommon-image-restore) |
| 4 시간과 기록: NTP·Syslog | `nf-04a-mgmt-services`(NTP·Syslog 부분), `nf-04b-ntp-hierarchy`, `nf-04c-syslog-collection` | NTP 계층과 인증, 시간대, 로그 수준·출발지와 수집 서버 | 검증(nf-04a), 검증+(nf-04b-ntp-hierarchy), 검증+(nf-04c-syslog-collection) |
| 5 장비와 이웃 감시: SNMP·CDP·LLDP | `nf-04a-mgmt-services`, `nf-05b-neighbor-discovery-docs`, `nf-05c-snmp-standard` | 이웃 발견으로 구성도·설명 복원, SNMP 설정 표준화 | 검증(nf-04a), 검증+(nf-05b-neighbor-discovery-docs), 검증+(nf-05c-snmp-standard) / 빈 곳: SNMP 조회 도구·트랩 송신 |
| 6 원격 관리: SSH·로컬 AAA·VTY 제한 | `nf-06a-ssh-mgmt-access` | 관리 VLAN, SSH v2, 로컬 계정, VTY 제한·시간 제한을 장비 전체에 표준으로 적용 | 검증+(nf-06a-ssh-mgmt-access) |
| 7 변경 절차와 문서화 | `nf-07a-change-window`, `nf-07b-config-rollback` | 변경 티켓 수행(전후 백업·확인·저장), 실패한 변경 되돌리기(startup-config 교체 + reload) | 검증+(nf-07a-change-window), 검증+(nf-07b-config-rollback) / 빈 곳: archive·configure replace |
| 8 운영 종합 | `nf-08a-ops-review` | 운영 요구사항 문서를 받아 백업·시간·로그·감시·접속 규칙을 한 번에 적용 | 검증+(nf-08a-ops-review) |

## 3. 종합 평가 (`nf-08a-ops-review`)

운영팀 인수 문서 한 장(장비 목록, 관제 서버 주소, 운영 표준)을 주고, 학습자가 n2 축소망의 장비 네 대(HQ-R1, HQ-D1, HQ-A1, BS-R1)에 운영 표준을 적용한다. 시간 제한 90분. 실제 랩은 37점, 36항목이다(아래 표의 영역을 장비 네 대에 맞춰 줄임).

| 영역 | 채점 항목 | 검사 종류 |
|---|---|---|
| 백업 | 작업 전 백업 파일 4개(장비별 이름 규칙), 작업 후 백업 4개 | `tftpFile`(TFTP·FTP) |
| 시간 | 모든 장비 NTP 동기화, HQ-R1 stratum 2, 스위치 stratum 3, 인증 키 사용 | `show`(show ntp status), `config` |
| 기록 | 로그 타임스탬프, 수집 서버 도착, trap 수준 | `syslog`, `show`(show logging), `config` |
| 감시 | SNMP 읽기 전용 커뮤니티+ACL, 위치·담당자, LLDP, 외부 쪽 CDP 끔 | `show`(show snmp community, show lldp neighbors, show cdp neighbors) |
| 접속 | SSH만 허용, 운영자 PC만 접속, 일반 PC 거부, 로컬 계정 로그인 | `cli`(PC에서 ssh -l), `remote` |
| 저장 | running과 startup 일치 | `saved` |

## 4. 영상

강의 8 + 실습 8 + 소개 1 = 17편. 소개편은 "어느 날 아침의 운영 티켓 여섯 장"으로 팩 전체를 훑는다. 실습편은 장마다 상태 변화가 큰 실습을 고른다(1장 저장 누락 사고, 3장 라우터 암호 복구, 7장 되돌리기).

## 5. 교재

3권 「네트워크 운영·장애·보안」의 1부. NG가 2부, NH가 3부다.

## 6. 실제 장비와 달라서 원고에 적어야 하는 것 (팩 공통)

- 장비 시계는 브라우저 시계를 바탕으로 한다. NTP는 동기화 여부·stratum·기준 주소를 계산해서 보여 주고, 오프셋은 늘 0으로 나온다(`src/ios/show-mgmt.js`, test/mgmt.test.js).
- 파일 전송은 순간에 끝난다. 전송 속도·시간 값은 계산한 값이다(nf-02a 지문의 출력, `src/ios/ops.js`).
- IOS 이미지는 이름과 크기만 있는 가상 파일이다. 이미지 이름의 버전 문자열로 `show version`의 버전이 정해진다(test/ops.test.js 'reload boots the boot system image').
- 로그는 링크·라인 프로토콜, OSPF·EIGRP·BGP 이웃, CDP native VLAN 불일치, 포트 보안·BPDU Guard, DHCP 스누핑 등 일부 사건에서만 만들어진다(`src/network.js` 220~268행 등). HSRP 상태 변화와 STP 토폴로지 변화는 로그가 없다.
- `debug`는 OSPF(adj·hello·events) 말고는 "debugging is on" 한 줄만 낸다(`src/ios/cli.js` 93~126행).
- 인터페이스 카운터·전송률은 고정 값이다(`src/ios/show.js` 77~79행). 사용량 감시는 설명만 한다.

## 7. 엔진에 더 있어야 하는 것 (우선순위)

| 우선 | 항목 | 근거 | 쓰는 장 |
|---|---|---|---|
| 1 | 설정 되돌리기: `archive`, `configure replace`, `show archive config differences` | `archive`는 받기만 하고 무시한다(`src/ios/config.js` 328행) | 7, 8, NG |
| 2 | SNMP 관리자 도구(get·walk)와 트랩 송신 | SNMP 카운터가 0으로 고정(`src/ios/show-mgmt.js` 81~82행), 엔진에 SNMP 동작 없음(`src/engine/services.js` 30행은 설정만) | 5 |
| 2 | `reload in`·`reload cancel`(변경 안전장치) | `reload`만 등록(`src/ios/ops.js` 692행, `src/ios/cli.js` 63행) | 7 |
| 3 | `verify /md5`, `more flash:`, `show file systems` | 등록된 명령 없음(grep 결과) | 1, 2 |
| 완료 | ~~마지막 재시작 이유가 저장·불러오기 뒤 남기~~ `opsToJSON`이 저장한다. 라우터 `show version`에 "Last reload reason"도 나온다 | `src/engine/storage.js` `opsToJSON` | 1 |
| 완료 | ~~상대 장비의 `no cdp enable`이 이쪽 CDP 표에 반영~~ 반영한다(LLDP `no lldp transmit`은 전부터 반영) | `src/ios/show.js` `showCdp` | 5 |
| 완료 | ~~병합(`copy … running-config`)이 꺼진 인터페이스를 켜지 않기~~ 병합(`copy … running-config`, `configure memory`)은 켜지 않고, 부팅 때 startup-config 적재만 켠다. nf-01b·nf-03a 오답 시험 추가 | `src/ios/cli.js` `applyConfig`(merge) | 1, 3 |
| 3 | `exec-timeout`이 실제로 세션을 끊기 | 값만 저장 | 6 |
| 3 | `login block-for` 동작 | 받기만 하고 무시(`src/ios/config.js` 328행 `login <x:LINE>`) | 6(NH 1과 공유) |
| 3 | HSRP·STP 상태 변화 로그 | `src/network.js` 220~268행에 없음 | 4 |
| 3 | 인터페이스 카운터·사용률 | `src/ios/show.js` 77~79행 고정 문자열 | 5 |

## 8. 소유자가 정할 것

1. (정함) 새 랩 13개는 위 시나리오 주소를 쓴다. 다만 HQ-D2는 두지 않고 HQ-D1 SVI가 게이트웨이(`10.20.99.1`)다.
2. 6장(원격 관리)의 범위. SSH·로컬 계정은 NA 1(na-01a)에서, VTY access-class는 NB 6(nb-06b)에서 이미 다룬다. NF 6을 "장비 전체에 같은 규칙을 적용하는 운영 표준" 장으로 둘지, NH 1과 합칠지.
3. SNMP 조회 도구가 들어오기 전까지 5장 SNMP 절을 설정·확인만으로 둘지.
4. 7장 되돌리기 실습을 `configure replace`가 들어온 뒤 다시 쓸지.
5. 종합 평가 시간(90분 제안).

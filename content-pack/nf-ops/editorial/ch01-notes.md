# 1장 편집 기록

## 실측

- 날짜: 2026-12-07. 레포 HEAD 7ba57a9에서 실측했고(엔진 src·labs·web의 마지막 변경은 18c61c0), 마감 시점 HEAD는 afade14이다. 18c61c0 이후 src·labs·web 변경은 없다. 엔진 코드(src, web, labs, test)는 고치지 않았다. content-pack/tools/shoot.py는 고쳤다(아래 「도구 변경」).
- 원고의 명령 블록 C1-01~C1-43을 `examples/ch01/verify-nf-01a.txt`·`verify-nf-01b.txt`·`verify-nf-02a.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 불일치는 verify-nf-01a 1줄, verify-nf-01b 0줄, verify-nf-02a 0줄이다. 세 스크립트를 함께 넣고 `--events`를 붙여도 1줄이다. 남는 1줄은 C1-04의 `config.text` 날짜이다. 이 날짜는 랩을 불러온 시각으로 정해져 실행마다 바뀐다(결함 3, examples/ch01/README.md).
- 채점(원고 절차를 끝까지 따른 결과)
  - nf-01a-backup-restore: 처음 2/17(11.8%), C1-11 뒤 12/17(70.6%), C1-17 뒤 17/17, 병합·교체 비교를 마친 C1-21 뒤 17/17. 항목 9개.
  - nf-01b-unsaved-reload: 처음 3/13(23.1%), 병합 직후 C1-27 2/13(15.4%), C1-30 9/13(69.2%), C1-34 13/13. 항목 7개.
  - nf-02a-backup-upgrade: 처음 1/18(5.6%), C1-43 뒤 6/18(33.3%). 항목 11개 가운데 1장이 다루는 1~2단계 3개와 「기존 IOS 이미지 유지」가 통과한다. 나머지는 2장 실습이 채운다.
- 예제 파일만 각 랩 처음 상태에 붙여 넣어도 17/17, 13/13, 6/18이 나온다(스크래치 스크립트로 확인).
- 다른 정답 확인: nf-01b에서 `copy tftp: startup-config`로 `BS-R1-20261205.cfg`를 내려받고 `reload`, 저장 질문에 `no`로 답하면 Gi0/2가 `up`으로 올라오고 13/13이다(교체 방식). 원고는 병합 방식만 싣는다.
- 표 1-4는 C1-12, 표 1-5는 C1-18~C1-21, 표 1-7은 C1-25와 NOC-SRV 「보기」의 `BS-R1-20261205.cfg` 내용(화면 1-6)으로 채웠다.
- 화면 1-1~1-9는 `tools/shoot.py nf-ops 01`(지시 `manuscript/shots/ch01.json`)로 찍고 하나씩 열어 원고 출력과 대조했다. 폭은 1720, 798, 1720, 1720, 1520, 1720, 1720, 1520, 1720px이다(조판기가 판면 폭으로 줄인다). 화면 1-5·1-8은 `solution`을 적용한 채점 창이다. 화면 1-7은 병합과 `no shutdown` 뒤 `reload`를 쳐서 저장 질문에서 멈춘 상태이다. 화면 1-9는 ping 없이 찍어 20번 ACL 항목에 카운터가 없다(본문 캡션에 적음).
- 도식 1-1~1-6을 렌더해 폭을 PIL로 확인했다(556, 878, 1330, 1494, 1294, 1190px). 도식 1-2·1-3·1-5는 처음 2126·1944·1694px라 라벨을 줄여 다시 그렸고, 도식 1-6은 배치를 다시 잡았다. 글자 요소는 그림마다 8개 안팎이다.
- MANUSCRIPT-STYLE 8절 grep 두 줄을 코드 블록·이미지 줄을 빼고 돌려 걸린 문장을 고쳤다. 남긴 것은 비교의 「처럼」·「와 같다」, 인라인 코드 안의 `!`, 「~고, ~」 형태의 연결문이다.
- DOCX: `tools/build_docx.py nf-ops 01` → `docx/ch01-config-backup.docx`(표 8, 도식 6, 화면 9, 코드 블록 85).

## 도구 변경(content-pack/tools/shoot.py)

다른 장 작업자의 기존 지시가 그대로 동작하게 덧붙이기만 했다.

- 탭 선택: `tab` 값과 이름이 정확히 같은 탭을 먼저 찾고, 없으면 예전처럼 부분 일치로 찾는다. 「FTP」를 고르면 「TFTP」 탭이 눌리던 문제를 막는다.
- `viewFile`: 서버 창 파일 목록에서 그 파일 줄의 「보기」를 누르고 내용 칸이 보이게 스크롤한다.
- `viewLine`: 내용 칸(`pre`)을 그 문자열이 든 줄까지 스크롤한다.

## 고친 사실(시놉시스·랩 문구 대비)

- 시놉시스는 startup-config가 `nvram:`에 있다고만 적었다. 스위치(시뮬레이터와 실제 Catalyst 2960 모두)는 플래시의 `config.text`에 두고 `nvram:`은 그 파일을 보여 준다(C1-04). 1.1과 표 1-1에 스위치의 경우를 더했다.
- nf-01b 티켓은 「정전」이라고 적지만 장비 기록은 `System returned to ROM by reload`, `Last reload reason: Reload Command`이다. 원고는 장비 기록을 그대로 읽게 하고, 티켓과 기록이 다를 때 기록을 적는다고 썼다(C1-23). 랩 수정 권고는 결함 7.

## 실제 장비와 다른 점(원고 1.8과 「실제 장비에서는」 상자에 반영)

- TFTP 첫 응답이 서버의 69번 포트에서 나가고, 데이터 단계에서 장비 쪽 포트도 바뀐다(결함 1). 실제는 서버가 첫 응답부터 새 TID를 쓰고 클라이언트 포트는 전송 내내 같다. 데이터도 512바이트 블록마다 확인을 주고받는다. 원고 1.8에 적었다.
- FTP는 TCP 21 연결과 계정 확인만 모델링하고 데이터 연결이 없다(결함 2). 원고 1.8에 적었다.
- 전송이 즉시 끝나고 `bytes copied in … secs`의 시간·속도는 크기로 계산한 값이다. `!`는 1,000바이트마다 하나 찍힌다. 원고 1.8.
- 설정 파일의 `version` 줄이 15.4이다. 실행 중 IOS는 15.1(4)M4이다(결함 4). 원고에는 설정 파일 전체를 싣지 않아 독자에게 드러나지 않는다.
- 라우터 startup-config에서 `interface Loopback0`이 Serial 뒤에 온다(결함 5). 실제 IOS는 Loopback을 물리 인터페이스보다 앞에 둔다. 원고에 영향 없음.
- `reload`의 저장 질문을 running·startup 텍스트 비교로 정한다(결함 6). C1-15 뒤 「실제 장비에서는」 상자에 적었다.
- `show file systems`, `more flash:`, `verify`가 없다(`% Invalid input`). 원고는 `show flash:`·`dir nvram:`만 쓴다.
- 서버 창의 「TFTP」·「FTP」 탭으로 파일 목록과 내용을 본다. 실제 서버 프로그램 화면은 지어내지 않았고 원고 1.8에 차이만 적었다.

## 확인이 필요한 사실

- 실제 IOS에서 `write erase` 뒤 `copy tftp: startup-config`로 내려받고 `reload`할 때 저장 질문이 나오는지. 시뮬레이터는 running과 새 startup이 같아 묻지 않는다(C1-15). 상자에서는 질문이 「나올 수 있다」고 적고 나오면 `no`로 답하게 했다.
- 실제 IOS의 `| section`이 하위 줄(들여쓴 줄)에 맞을 때 그 상위 블록을 보이는지. 시뮬레이터는 상위 줄에만 맞는다(`| section …|network`가 network 줄을 보이지 않았다). 원고는 상위 줄 이름(`router ospf`, `FastEthernet0/11`)으로만 걸러 영향이 없다.
- IOS FTP 클라이언트의 passive 기본값. 원고는 데이터 연결 방식을 다루지 않는다.
- ACL 카운터: C1-35의 ping은 `..!!!`(3/5)인데 HQ DC-OUT 20번이 `4 matches`이다. 첫 요청은 BR1이 ARP를 기다리는 동안 버려지고, 둘째 요청은 HQ에서 나가는 ACL을 지난 뒤 SRV의 ARP를 기다리다 버려졌다고 보면 맞는 수이다. 실제 IOS도 나가는 ACL을 ARP보다 먼저 적용하므로 같은 결과일 것으로 보지만 시뮬레이션으로 확인하지 않았다. 원고는 카운터의 절대값을 설명하지 않고 늘어난 양(C1-39)만 읽게 했다.

## 시놉시스와 달라진 점

- 실습 1-1을 1.2~1.4에 걸쳐 「실습 1-1 (이어서)」로 나눴다. 프로토콜·복원 개념을 설명한 절 바로 뒤에서 해당 단계를 하게 하려는 것이다.
- ACL과 TFTP를 1.6으로 따로 두고(실습 1-3, nf-02a), 백업 운영 규칙을 1.7로 밀었다.
- 백업 파일 이름 규칙: 시놉시스의 `<장비>-<날짜>-<작업>.cfg` 대신 정기 백업 `<장비>-<YYYYMMDD>-base.cfg`, 작업 전후 `<장비>-<티켓>-pre.cfg`/`-post.cfg`로 했다. 7장 nf-07a(`OPS0701`)와 8장 nf-08a(`OPS0801`) 랩의 채점이 이 형식을 쓴다.
- HQ-A1에서 병합과 교체를 비교하는 실험(C1-18~C1-21, `TEMP-TEST` 설명과 VLAN 바꾸기)을 더했다. 채점 뒤 교체로 되돌리므로 점수는 바뀌지 않는다.
- `ip tftp source-interface`는 설명만 하고 실습하지 않았다.
- 화면 1-3이 시놉시스의 reload 저장 질문 화면이 아니라 NOC-SRV의 TFTP 탭이 되었다. 저장 질문은 화면 1-7에 있다.
- 도식 번호를 바꿨다. 시놉시스의 도식 1-3(병합과 교체 비교)은 도식 1-5가 되었고, 도식 1-3은 공통 축소망 토폴로지이다.
- 장 끝에 2장 출발점 줄을 넣었다.
- 참고 자료의 Cisco 설정 파일 관리 문서는 URL을 확인하지 못해 뺐다. RFC 1350, RFC 959만 싣는다.

## 발견한 엔진 결함

모두 레포 루트에서 `node content-pack/tools/run_lab.mjs <랩 id> <스크립트>`로 재현한다(2026-12-07, afade14).

1. TFTP 첫 응답이 서버의 UDP 69에서 나간다. RFC 1350은 서버가 새 TID(임시 포트)로 응답하게 한다. 또 데이터 단계에서 장비 쪽 포트가 49153에서 49154로 바뀐다. 실제로는 클라이언트 TID가 전송 내내 같다. 서버 쪽 ACL이 「출발지 포트 69」로 응답을 허용하는 식의 설정을 시험하면 실제와 결과가 달라진다. src/engine/storage.js tftpExchange(69 요청·응답 한 번 + nextTid 데이터 한 번).
   ```
   # nf-01a-backup-restore
   @HQ-R1
   enable
   ping 10.20.100.20
   @sim on
   copy running-config tftp:
   10.20.100.20
   r1.cfg
   @sim list
   ```
   결과: 4~6번 `UDP 10.20.100.20:69 → 10.255.0.1:49153`, 7번 `UDP 10.255.0.1:49154 → 10.20.100.20:49152`. 기대: 서버 첫 응답의 출발지 포트가 69가 아닌 임시 포트이고, 장비 쪽은 49153을 유지.
2. FTP가 제어 연결(TCP 21 SYN·SYN/ACK)과 계정 확인만 하고, 로그인 명령과 데이터 연결은 패킷으로 보이지 않는다. `copy running-config ftp:`의 시뮬레이션 이벤트가 TCP SYN·SYN/ACK뿐이다. src/engine/storage.js ftpOpen.
   ```
   # nf-01a-backup-restore
   @BS-R1
   enable
   @sim on
   copy running-config ftp:
   10.20.100.20
   b.cfg
   @sim list
   ```
   결과: TCP 이벤트는 `TCP SYN … → 10.20.100.20:21`과 `TCP SYN, ACK`뿐이고 `%Error opening ftp://10.20.100.20/b.cfg (Incorrect Login/Password)`.
3. 스위치 `config.text`의 날짜가 장비 부팅(랩 불러오기) 시각으로 고정되고 `copy running-config startup-config`로 저장해도 바뀌지 않는다. 크기만 바뀐다. 실제는 저장한 시각이 된다. 이 때문에 C1-04의 날짜 줄이 실행마다 다르다.
   ```
   # nf-01a-backup-restore
   @HQ-A1
   enable
   show flash:
   configure terminal
   interface FastEthernet0/24
   description T
   end
   copy running-config startup-config

   show flash:
   ```
   결과: `1226  Dec 6 2026 22:05:57 … config.text` → 저장 뒤 `1266  Dec 6 2026 22:05:57 … config.text`(날짜 같음).
4. 설정 파일의 `version` 줄이 실행 중 IOS와 다르다(15.4 대 15.1).
   ```
   # nf-01a-backup-restore
   @HQ-R1
   enable
   show version | include Version
   show startup-config | include ^version
   ```
   결과: `Version 15.1(4)M4`, `version 15.4`. 기대: `version 15.1`.
5. 라우터 설정에서 `interface Loopback0`이 Serial 인터페이스 뒤에 나온다.
   ```
   # nf-01a-backup-restore
   @HQ-R1
   enable
   show startup-config | include ^interface
   ```
   결과: Gi0/0, Gi0/1, Gi0/2, Se0/1/0, Se0/1/1, Loopback0 순. 기대: Loopback0이 맨 앞.
6. `reload`의 저장 질문을 running·startup 텍스트 비교로 정한다. 설정을 바꿨다가 원래 값으로 되돌리면 묻지 않는다. 실제 IOS는 설정 모드에서 변경이 있었으면 내용이 같아도 묻는다. src/ios/ops.js(`dirty && startup != null`).
   ```
   # nf-01a-backup-restore
   @HQ-R1
   enable
   configure terminal
   hostname X
   hostname HQ-R1
   end
   reload

   ```
   결과: `Proceed with reload? [confirm]`만 나오고 바로 재시작한다. 기대: `System configuration has been modified. Save? [yes/no]:`가 먼저 나온다.
7. (랩 내용) nf-01b-unsaved-reload의 시작 상태를 `reload`로 만들어 `System returned to ROM by reload`, `Last reload reason: Reload Command`가 나온다. 티켓은 정전이라고 하므로 build에서 전원 차단(run_lab의 `@power`와 같은 동작)으로 재시작하면 `power-on`이 나와 티켓과 맞는다. labs/src/nf-01b-unsaved-reload.mjs 53행 `L.exec('BS-R1', ['reload', 'no', ''])`. 원고는 지금 기록에 맞춰 썼으므로 랩을 고치면 C1-23 출력과 그 뒤 문단, 1.8의 마지막 항목을 함께 고친다.
   ```
   # nf-01b-unsaved-reload
   @BS-R1
   enable
   show version | include uptime|returned
   ```
8. `show file systems`, `more flash:<파일>`, `verify flash:`가 `% Invalid input`이다. 운영 장에서 이미지·설정 파일 확인에 흔히 쓰는 명령이다(2장 이미지 관리에서 필요할 수 있다).
   ```
   # nf-01a-backup-restore
   @HQ-R1
   enable
   show file systems
   more flash:c2900-universalk9-mz.SPA.151-4.M4.bin
   verify flash:
   ```

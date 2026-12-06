# 3장 편집 기록

## 실측

- 날짜: 2026-12-07. 원고 실측은 레포 HEAD 7ba57a9(원고 머리의 커밋)에서 했다. 마무리 중에 HEAD가 afade14(NF 2장 원고 커밋)로 올라갔으나 `git diff 7ba57a9 afade14 -- src web labs test`가 비어 있어 엔진은 같다. 엔진 코드(src·web·labs·test)는 고치지 않았다.
- `content-pack/tools/`에 두 가지를 더했다. 기존 동작은 그대로이다.
  - `run_lab.mjs`: `@power [장비]`, `@break [장비]` 지시. 장비 창 CLI 위쪽의 「전원 껐다 켜기」, 「Break」(스위치는 「Mode 단추」)와 같고 `src/index.js`의 `powerCycle`, `sendBreak`, `syncSession`을 부른다. 출력 첫 줄은 창의 단추 옆 안내 문구와 같게 찍는다. 장비를 빼면 지금 연 콘솔의 장비에 보낸다.
  - `shoot.py`: 화면 지시에 `"steps": [{"click": "전원 껐다 켜기"}, {"click": "Break"}, {"lines": [...]}]`를 받는다. `.ns-ops-bar` 안의 단추를 글자로 찾아 누르고 입력 칸에 다시 초점을 둔 뒤 다음 줄을 친다. `steps`가 없는 기존 지시(1·2장 등)는 전과 같이 찍힌다.
- 원고의 명령 블록 C3-01~C3-55를 `examples/ch03/verify-nf-03a.txt`(C3-01~C3-25, C3-55), `verify-nf-03b.txt`(C3-26~C3-40), `verify-nf-03c.txt`(C3-41~C3-54)로 넣고 `tools/check_outputs.py nf-ops 03 --script ...`를 스크립트마다 한 번씩 돌렸다. 불일치는 verify-nf-03a 0줄, verify-nf-03b 0줄, verify-nf-03c 1줄(C3-50 `show flash:`의 날짜·시각 칸, 받은 시각이라 실행마다 다르다. examples/ch03/README.md).
- C3-10·C3-32 뒤의 초기 설정 대화 질문 줄은 `run_lab.mjs`가 다음 입력(`no`)의 출력으로 잡아 블록 경계가 어긋난다. 출력 블록에서 빼고 본문에 적었다.
- 채점(랩 파일의 항목 수·배점과 시작 점수는 `@grade`로 확인):
  - nf-03a 9항목 14점, 시작 9/14. 원고 절차 끝에 14/14.
  - nf-03b 6항목 11점, 시작 6/11(54.5%). 원고 절차 끝에 11/11.
  - nf-03c 7항목 11점, 시작 0/11. 원고 절차 끝에 11/11.
  - 예제 파일(`C3-15-EDGE-restore.txt`, `C3-34-HQ-A2-restore.txt`, `C3-51-BS-R1-boot.txt`)을 README의 ROMMON·부트 로더 단계 뒤에 넣어도 14/14, 11/11, 11/11.
- 화면 3-1~3-8은 `tools/shoot.py nf-ops 03`(지시 `manuscript/shots/ch03.json`)로 찍고 하나씩 열어 원고 출력·캡션과 대조했다. PNG 크기 1800×1400, 1800×660, 1800×1040, 1520×896, 1800×1280, 1720×1040, 1800×840, 1520×744(창 크기의 2배 촬영). 화면 3-3·3-5·3-7에는 `run_lab.mjs` 출력에 없는 `%LINK`·`%LINEPROTO` 로그가 찍힌다(아래 엔진 결함 1). 캡션에 그 로그를 적었다.
- 도식 3-1~3-4를 렌더해 폭을 PIL로 확인했다(766, 1392, 610, 566px). 처음 그린 도식 3-4(이미지 받는 경로)가 가로 배치로 2438px이라 세로 배치로 다시 그렸다.
- 원고 8절 점검(grep 두 줄, 코드 블록·이미지 줄 제외): 연결 어미 뒤 쉼표 24곳, 「그대로」, 「바로」, 「처럼」, 「것이다.」를 고쳤다. 남은 것은 첫 줄 grep의 `!`(코드 글꼴의 `Press RETURN to get started!`, TFTP 진행 표시 `!`, ROMMON 경고 문구)와 둘째 줄 grep의 「그대로」 1곳(티켓 OPS-0302 인용문)이다.
- DOCX: `tools/build_docx.py nf-ops 03` → `docx/ch03-password-recovery.docx`.

## 대조한 근거(실제 장비 동작)

- 참고 자료 [1]~[6]의 URL은 검색으로 찾아 열어 확인했다. [1] Cisco ISR 2900 암호 복구(112033), [2] Catalyst 2900XL~2960 계열 스위치 암호 복구(12040), [3] 설정 레지스터 사용(50421), [4] `tftpdnld`(12714), [5] 15SY `no service password-recovery`, [6] RFC 1350.
- 0x2102 = 0x2000 + 0x0100(Break 무시) + 0x0002(boot 필드), 0x2142 = 0x2102 + 0x0040(NVRAM 내용 무시): [3].
- 라우터 복구 순서(`copy startup-config running-config` → 인터페이스 `no shutdown` → 새 암호 → `config-register 0x2102` → 저장): [1].
- 스위치 복구(Mode 단추, `flash_init`, `rename flash:config.text ...`, `boot`, 이름 되돌리기, `copy flash:config.text system:running-config`): [2].
- `tftpdnld` 변수 다섯 개와 받기 전 플래시 경고: [4].
- 엔진 동작 근거: `src/ios/ops.js`(`bootDevice`, `sendBreak`는 `o.bootWindow`가 있거나 레지스터 0x100 비트가 꺼졌을 때만 받음, 콘솔 입력이 있으면 `bootWindow`를 지움, `enterMonitor`, `confregSummary`, `rommonDownload`는 시리얼이 아닌 첫 포트를 씀, 스위치 부트 로더 명령 목록), `web/ui/ops.js`(단추와 안내 문구), `src/engine/storage.js`(스위치 `config.text` = startup, `vlan.dat`, TFTP 기본 이미지 크기 108,140,024바이트).

## 확인이 필요한 사실

- 실제 장비에서 부팅 중 Break를 받는 시간(원고 3.1 「실제 장비에서는」의 「60초 안쪽」). 플랫폼·ROM 버전마다 다르다는 설명이 많아 마감 전에 [1]·[3]과 다시 대조한다.
- [1](ISR 2900)은 Break 대신 CompactFlash 카드를 빼고 켜는 방법을 안내한다. 원고는 이 점을 「실제 장비에서는」에 적었다. 2900에서 Break로도 ROMMON에 들어가는지는 확인하지 못했다.
- `no service password-recovery`를 넣은 장비의 실제 동작(라우터는 ROMMON에서 NVRAM을 지울지 묻고, 스위치는 Mode 단추를 눌렀을 때 설정 파일을 지울지 묻는다). 플랫폼마다 다르다. 원고 3.6은 [5]의 일반 설명까지만 썼다.
- 실제 Catalyst 스위치에서 이 명령 뒤 `show version`이 `The password-recovery mechanism is disabled.`를 찍는지(원고 C3-55 아래 본문).
- `tftpdnld`로 100MB 이미지를 받는 시간(원고 3.7의 「수 분에서 수십 분」)과 `tftpdnld -r` 지원 플랫폼.

## 실제 장비와 다른 점(원고 3.7과 「실제 장비에서는」 상자에 적음)

- 전원·Break·Mode 단추는 창의 단추이다. Break 허용 시간은 「전원 껐다 켜기」 뒤 콘솔에 처음 입력하기 전까지이다.
- ROMMON `confreg`는 값 없이 치면 요약만 보이고 비트를 하나씩 묻는 대화가 없다.
- 부팅 메시지가 짧고 시간이 걸리지 않는다. `tftpdnld`도 순간에 끝난다.
- 초기 설정 대화에 `yes`로 답하면 안내 한 줄 뒤 사용자 EXEC로 간다.
- ROMMON 변수 이름의 대소문자와 등호 앞뒤 공백을 가리지 않는다.
- `no service password-recovery`가 없다.

## 시놉시스와 달라진 점

- 3.1: 시놉시스의 `show version`(System returned to ROM 줄)은 EDGE에서 칠 수 없다(콘솔 암호를 모름). ISP에서 쳤다(C3-02). 라우터 `show version`에는 password-recovery 줄이 없고 스위치에만 있어 그 줄은 실습 3-2 끝(C3-40)에서 읽는다.
- 실습 3-1이 3.2(Break와 `confreg`)와 3.3(0x2142 부팅 뒤 복구)에 걸쳐 있어 3.3 쪽을 「실습 3-1 (이어서)」로 나눴다.
- 표 번호: 시놉시스의 표 3-1(레지스터)·3-2(흔한 실수)·3-3(라우터·스위치 비교)을 등장 순서에 따라 표 3-2·3-3·3-4로 바꾸고 표 3-1(nf-03a 주소), 표 3-5(`tftpdnld` 변수)를 더했다. 도식은 학습 순서(3-1), 부팅 순서(3-2), 라우터 복구 절차(3-3), 이미지 받는 경로(3-4) 네 개이다. 화면은 시놉시스의 2개에서 8개로 늘었다.
- 표 3-3(흔한 실수)에 시놉시스의 두 가지 외에 (다) `no shutdown` 빠뜨림, (라) 저장하지 않고 `reload`를 더했다. (라)를 재는 재시작 확인 C3-25를 실습 3-1 끝에 더했다.
- 3.5: 변수 누락 오류(C3-44) 외에 틀린 게이트웨이 `10.255.0.1`로 시간 초과를 낸 뒤 고치는 단계(C3-45~C3-47)를 넣었다. 파일 이름이 틀렸을 때의 `File not found on the TFTP server`는 본문에만 적었다.
- 3.6: 시놉시스는 설명만이었으나 `no service password-recovery`가 시뮬레이터에 없다는 것을 C3-55로 실측해 보였다.
- 채점 결과 화면은 nf-03a(화면 3-4)와 nf-03c(화면 3-8)만 실었다. nf-03b는 C3-40의 새 암호 로그인으로 확인을 대신했다.
- 시놉시스 참고 자료 [2](Catalyst 2960 암호 복구)는 2960을 포함한 계열 문서 [2]로 실었고, 레지스터 문서 [3], 15SY 문서 [5], RFC 1350 [6]을 더했다.

## 표 3-3 재는 방법

nf-03a를 불러와 C3-10까지(`@EDGE`, `@power`, `@break`, `confreg 0x2142`, `reset`, `no`, 빈 줄, `enable`) 넣은 뒤 아래를 넣고 `@grade`를 본다.

- (가) `copy running-config startup-config`, 빈 줄 → `copy startup-config running-config`, 빈 줄 → `@grade` → 2/14.
- (나) 원고 절차에서 `config-register 0x2102`만 빼고 저장 → `@grade` → 11/14. 이어서 `reload`, 빈 줄, `no`, 빈 줄 → `Router>`로 올라온다.
- (다) 원고 절차에서 두 인터페이스의 `no shutdown`만 빼고 저장 → `@grade` → 12/14.
- (라) 원고 절차에서 저장만 빼고 → `@grade` → 12/14 → 같은 콘솔에서 `reload`, `no`(Save?), 빈 줄 → 옛 암호를 묻는다 → `@grade` → 9/14.

## 엔진 결함·한계(엔진은 고치지 않음)

모든 재현은 `node content-pack/tools/run_lab.mjs <랩> <스크립트>`로 한다. `@power`·`@break`는 이 장에서 더한 지시이다.

1. ROMMON·부트 로더에 들어갈 때와 `tftpdnld` 중에 인터페이스 로그가 찍힌다. 장비 창에는 `%LINK-5-CHANGED ... administratively down`, `%LINEPROTO-5-UPDOWN ...`이 찍히고(화면 3-3, 3-5는 스위치 포트 수만큼 여러 줄, 3-7은 Gi0/0이 up 뒤 administratively down) 로그 버퍼에도 남는다. IOS가 돌지 않는 동안 장비는 로그를 내지 않는다. 재현:
   ```
   @ISP
   @power
   @break
   reset

   enable
   show logging
   ```
   (nf-03a) → `Log Buffer`에 `%LINK-5-CHANGED: Interface GigabitEthernet0/0, changed state to administratively down`부터 네 줄. `run_lab.mjs` 출력에는 ROMMON 진입 순간의 로그가 찍히지 않는다(화면 쪽 비동기 로그).
2. `no service password-recovery`가 없다. `configure terminal` → `no service password-recovery` → `% Invalid input detected at '^' marker.`(C3-55, nf-03a ISP). 스위치 `show version`은 늘 `The password-recovery mechanism is enabled.`(nf-03b HQ-A2 C3-40). `src/ios/config.js`의 `service`가 timestamps·dhcp·config·tcp-keepalives만 받는다.
3. ROMMON `confreg`에 값을 주지 않으면 요약만 찍고 끝난다(C3-06). 실제 장비의 `do you wish to change the configuration? y/n` 대화가 없다.
4. ROMMON 변수 이름이 대소문자를 가리지 않고 등호 앞뒤 공백을 받는다. 재현(nf-03c): `@BS-R1`, `ip_address = 10.255.0.6`, `set` → `IP_ADDRESS=10.255.0.6`으로 저장된다.
5. Break 허용 시간이 「콘솔 첫 입력 전까지」이다. 재현(nf-03a): `@EDGE`, `@power`, 빈 줄, `@break` → `Break를 무시했다. IOS가 이미 동작 중이다.` 시간 기준이 없어 부팅 직후 입력 없이 오래 두어도 Break가 듣는다.
6. 받은 이미지의 `show flash:` 날짜 칸이 받은 시각(UTC)이라 실행마다 다르다(C3-50, check_outputs 불일치 1줄의 원인).
7. 0x2142 부팅 뒤 초기 설정 대화에 `yes`로 답하면 `% 이 시뮬레이터는 초기 설정 대화를 제공하지 않는다. configure terminal로 설정한다.`를 찍고 `Router>`로 간다. 재현(nf-03a): `@EDGE`, `@power`, `@break`, `confreg 0x2142`, `reset`, `yes`, 빈 줄.
8. `tftpdnld`에서 `IP_SUBNET_MASK`를 `255.255.255.0`으로 잘못 넣어도 게이트웨이 `10.255.0.5`가 같은 대역에 들어 받기가 성공한다. 실제 장비도 대개 같으므로 결함으로 보기 어렵다. 원고에는 쓰지 않았다.

참고로 확인한 정상 동작: 레지스터를 0x2002(Break 비트 꺼짐)로 저장하고 `reload`하면 IOS 동작 중에도 `@break`가 ROMMON으로 들어간다(nf-03a ISP: `config-register 0x2002`, `write memory`, `reload`, 빈 줄 두 개, `enable`, `show version | include register` → `0x2002`, `@break` → `rommon 1 >`, `confreg` → `break/abort has effect`). 원고 3.7 마지막 항목의 근거이다.

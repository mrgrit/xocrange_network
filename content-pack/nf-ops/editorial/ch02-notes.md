# 2장 편집 기록

## 실측

- 날짜: 2026-12-07. 레포 HEAD 7ba57a9(원고 머리의 커밋). 엔진 코드(src·web·labs·test)와 `content-pack/tools/`는 고치지 않았다.
- 원고의 명령 블록 C2-01~C2-35를 `examples/ch02/verify-nf-02a.txt`(C2-01~C2-22)·`verify-nf-02b.txt`(C2-23~C2-35)로 넣고 `tools/check_outputs.py nf-ops 02 --script ...`를 스크립트마다 한 번씩 돌렸다. 불일치는 verify-nf-02a 2줄(C2-10, C2-19), verify-nf-02b 1줄(C2-31)이고 모두 `show flash:`의 새 이미지 날짜·시각 줄이다. 이미지를 받은 시각(UTC)이 찍혀 실행마다 달라진다(examples/ch02/README.md).
- 채점: nf-02a 11항목 18점(시작 1/18, 5.6%), nf-02b 10항목 16점(시작 3/16, 18.8%). 원고 절차를 끝까지 따르면 둘 다 100%. 예제 파일(`C2-06`·`C2-08`·`C2-07`·`C2-18`, `C2-26`)만 시작 상태에 넣어도 18/18, 16/16(@grade로 확인). 예비 이미지 부팅 시험(C2-19~C2-22) 뒤에도 18/18.
- 화면 2-1~2-10은 `tools/shoot.py nf-ops 02`(지시 `manuscript/shots/ch02.json`)로 찍고 하나씩 열어 원고 출력·캡션과 대조했다. 화면 2-2·2-4는 `show version` 첫 줄이 보이도록 창 높이를 740으로, 화면 2-5는 `BR1-after.cfg`까지 보이도록 660으로 키웠다. 화면 2-3·2-8의 날짜 칸은 촬영 시각이라 원고 C2-10과 다르다.
- 브라우저 콘솔에는 BR1 재시작 뒤 `%SYS-6-LOGGINGHOST_STARTSTOP: Logging to host 10.20.100.10 port 514 started - CLI initiated`가 찍히지만(화면 2-7) `run_lab.mjs` 출력에는 없다. 비동기 로그가 화면 쪽에서만 찍힌다. 원고는 C2-16 아래 본문에서 화면 기준으로 설명하고 출력 블록에는 넣지 않았다.
- 도식 2-1~2-5를 렌더해 폭을 PIL로 확인했다(880, 562, 1468, 960, 654px). 처음 그린 구성도(2-2)와 작업 순서(2-5)가 가로 배치로 2590px·2750px이라 세로 배치로 다시 그렸다. 도식 2-2와 2-3은 원고 등장 순서에 맞춰 번호를 바꿨다.
- 원고 8절 점검(grep 두 줄, 코드 블록·이미지·주석 줄 제외): 연결 어미 뒤 쉼표 23곳, 「그대로」 2곳을 고쳤다. 첫 줄 grep의 `!`는 본문 코드 글꼴의 `!`(TFTP 진행 표시)만 걸려 두었다.
- DOCX: `tools/build_docx.py nf-ops 02` → `docx/ch02-ios-upgrade.docx`.

## 대조한 근거(실제 장비 동작)

- TFTP의 512바이트 블록 단위 lock-step 전송: RFC 1350(참고 자료 [1]).
- MD5: RFC 1321([2]).
- 이미지 이름 규칙(플랫폼, universalk9·npe, mz, SPA, 버전 표기), `boot system` 목록과 실패 시 플래시 첫 이미지, 0x2102의 뜻, `verify /md5`: Cisco ISR G2 소프트웨어 설치·업그레이드 안내의 알려진 내용. 아래 「확인이 필요한 사실」.
- 엔진 동작 근거: `src/ios/ops.js`(`bootDevice`: startup-config의 `boot system` 목록을 차례로 시도 → 실패하면 `boot of "flash:<파일>" failed` / `error returned: File not found` → 플래시에서 플랫폼이 맞는 첫 이미지 → 없으면 ROMMON), `src/engine/storage.js`(`imageInfo`, `IMAGE_SIZES`, 2911 플래시 256,487,424바이트).

## 확인이 필요한 사실

- Cisco 문서 URL(시놉시스 참고 자료 [1] Software Images and Upgrading on Cisco ISR G2)은 확인하지 못해 참고 자료에 넣지 않았다. NB 편집 기록에도 Cisco 문서가 403이었다는 기록이 있다. 마감 전에 확인해 더한다.
- 버전 표기의 조각 이름(15.5 릴리스, (3) 유지보수 번호, M 장기 유지보수 계열, 4 재빌드, a 재빌드 수정판)과 `SPA`의 뜻(Cisco 서명 운영용 이미지). 일반적으로 알려진 설명으로 적었다.
- 실제 ISR G2에서 `boot system` 첫 줄의 파일이 없을 때 찍히는 메시지 문구. 원고 2.7에는 「장비와 ROM 버전에 따라 다르다」로만 적었다.
- `delete`가 동작 중인 이미지를 경고 없이 지우는지(시뮬레이터는 경고 없이 지운다. C2-25 본문). ISR G2는 IOS를 RAM에서 실행하므로 지워진다고 알려져 있다.
- `!` 하나가 나타내는 전송량(실제 장비)과 2.7의 「100MB 이미지 TFTP 수 분 이상」.

## 고친 사실·시놉시스와 달라진 점

- 시놉시스 「열린 문제」와 nf-02b 랩 머리 주석은 「두 이미지를 지워야만 새 이미지가 들어가게 크기를 정했다」고 적었다. 실측으로는 하나만 지워도 들어간다. 남은 83,867,048바이트에 npe 이미지(41,234,568)만 더해도 125,101,616 ≥ 108,140,024이고, 15.3 이미지만 지워도 181,661,088이다. npe만 지우고 받아 남은 용량 16,961,592바이트를 확인했다(아래 스크립트). 원고는 「최소 삭제는 npe 하나, 티켓이 둘 다 지우라고 정했다」로 쓰고 확인 문제 2를 이 계산으로 냈다. 랩 채점은 두 이미지 삭제를 요구하므로 바꾸지 않았다.

```
# nf-02b-flash-space-upgrade
@HQ-R1
enable
delete flash:c2900-universalk9_npe-mz.SPA.154-3.M2.bin


copy tftp: flash:
10.20.100.20
c2900-universalk9-mz.SPA.155-3.M4a.bin

show flash:
```

결과: `[OK - 108140024 bytes]`, `16961592 bytes available (239525832 bytes used)`.

- 절 구성: 시놉시스는 2.1~2.5였다. 실습 2-2(nf-02b)는 `boot system`과 재시작(2.3·2.4)을 쓰므로 2.2 안에 두지 않고 2.5 「플래시가 모자란 라우터」를 새로 두었다. 2.2에는 용량 계산·지울 파일 고르는 순서·파일 명령 표만 두었다. 시놉시스의 2.5(작업 계획)는 2.6이 되었다.
- 실습 2-1은 2.3~2.4에 걸쳐 이어 간다. 2.1의 「직접 확인」도 같은 랩이다. 1장 실습 1-3(같은 랩의 ACL·백업 단계)을 마친 독자는 C2-04~C2-07을 건너뛰게 썼다.
- 2.4의 「새 이미지를 지운 상태로 재시작」(시놉시스: 화면 밖 시험 결과만)은 지우지 않고 `rename`으로 이름을 바꿔 실측했다(C2-19~C2-22, 화면 2-7). 시험 뒤 이름을 되돌려 채점 상태가 유지된다.
- 시놉시스 영상 칸의 「동작 중 이미지를 지우려다 멈추고」는 원고에서 `show version | include Version|image`로 동작 이미지를 먼저 확인하는 단계(C2-25)로 바꿨다. 동작 이미지를 실제로 지우는 절차를 책에 싣지 않았다.
- 확인 문제 3(저장하지 않은 `boot system`)의 답은 아래 스크립트로 확인했다. 저장 질문에 `no` → 15.1(4)M4로 부팅.

```
# nf-02a-backup-upgrade
@HQ
enable
configure terminal
ip access-list extended DC-OUT
15 permit udp 10.255.0.0 0.0.0.3 host 10.20.100.10
end
@BR1
enable
copy tftp: flash:
10.20.100.10
c2900-universalk9-mz.SPA.155-3.M4a.bin

configure terminal
boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
end
reload
no


enable
show version | include image
```

결과: `System configuration has been modified. Save? [yes/no]: no`, `System image file is "flash:c2900-universalk9-mz.SPA.151-4.M4.bin"`.

- 표 번호: 표 2-1 nf-02a 주소, 2-2 이미지 이름 조각, 2-3 BR1 플래시 전후, 2-4 플래시 파일 명령, 2-5 `boot system`과 재시작 결과, 2-6 HQ-R1 단계별 용량, 2-7 작업 계획서.
- 3장 연결: 3장은 자기 랩(nf-03a~c)에서 시작한다. 장 끝 문장은 「이 장의 끝 상태가 3장의 출발점, 3장 3.5가 예비 이미지까지 잃은 라우터를 되살린다」로 썼다.

## 실제 장비와 다른 점(원고 2.7과 「실제 장비에서는」 상자에 반영)

- 이미지는 이름·크기만 가진 가상 파일. 플랫폼·버전을 이름에서 정한다(2.1 상자).
- 전송·재시작이 즉시 끝난다. 전송 시간·전송률은 계산값(`copied()`: 0.05 + 크기/1,500,000초), `!`는 1MiB마다 2개, 최대 210개(`marks()`)(2.3 상자).
- 부팅 메시지가 짧다. 이미지 압축 해제 `#`는 48개 고정.
- running-config의 `version 15.4`(아래 D1).
- `show flash:` 날짜가 브라우저 시계의 UTC.
- `verify /md5`, `more flash:`, `show file systems`, 라우터 `show boot`가 없다(`% Invalid input detected`). OUTLINE 7절 우선 3과 같다.
- 사용자 EXEC의 `show running-config | include`(아래 D2), `boot` 표시 줄(D3).

## 엔진 결함(재현 방법)

재현 스크립트는 `node content-pack/tools/run_lab.mjs <랩> <스크립트>` 형식이다. 7ba57a9에서 확인했다.

D1. running-config·startup-config의 첫 `version` 줄이 동작 중인 이미지와 관계없이 `version 15.4`이다. 시작 상태(15.1(4)M4)와 15.5(3)M4a로 재시작한 뒤가 같다. 실제 IOS는 동작 중인 릴리스(`version 15.1`, `version 15.5`)를 적는다. 랩 JSON의 config 문자열에 `version 15.4`가 박혀 있고 runningConfig도 같은 값을 낸다.

```
# nf-02a-backup-upgrade
@solution
@BR1

enable
show version | include Version
show running-config | include ^version
```

결과: `Version 15.5(3)M4a`와 `version 15.4`.

D2. 사용자 EXEC 모드에서 `show running-config`에 파이프(`| include`)를 붙이면 오류 없이 빈 출력이다. 파이프 없이 치면 `% Invalid input detected`가 나온다(`^` 표시 줄은 없다). 실제 IOS는 두 경우 모두 `% Invalid input detected at '^' marker.`를 낸다. 재시작 뒤 `enable` 없이 확인하면 「설정이 사라졌다」로 오해할 수 있다.

```
# nf-02a-backup-upgrade
@BR1
show running-config
show running-config | include hostname
```

결과: 첫 명령 `% Invalid input detected`, 둘째 명령 출력 없음.

D3(경미). `show running-config | include boot`에서 `boot-start-marker`·`boot-end-marker`는 `boot system` 줄이 있을 때만 나온다. 실제 IOS 15.x는 `boot system`이 없어도 두 표시 줄을 늘 적는다. 원고 C2-14(startup-config에 목록이 없을 때 출력 없음)는 시뮬레이터 출력을 실었다. 실제 장비에서는 두 표시 줄만 나온다.

```
# nf-02a-backup-upgrade
@BR1
enable
show running-config | include boot
```

결과: 출력 없음.

D4(도구). 브라우저 콘솔에 찍히는 비동기 로그(재시작 뒤 `%SYS-6-LOGGINGHOST_STARTSTOP`)가 `run_lab.mjs` 출력에는 나오지 않는다. 화면과 실측 스크립트의 출력이 한 줄 다르다. 원고는 본문에서 화면 기준으로 적었다.

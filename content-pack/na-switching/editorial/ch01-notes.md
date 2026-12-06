# 1장 편집 기록

## 실측

- 날짜: 2026-12-06. 엔진: xoc-netsim 80cd44f에 콘솔 `logout` 뒤 RETURN 대기와 도움말 설명(quit·clear·delete·format·test·undebug)을 더한 상태(같은 날 커밋).
- 원고의 모든 명령 블록(C1-01~C1-25)을 `examples/ch01/verify-na-01a.txt`·`verify-na-01b.txt`로 다시 넣고 `tools/check_outputs.py`로 대조했다. 남는 불일치 2줄은 run_lab이 마지막 프롬프트를 찍지 않아 생기는 것이다(README 참고).
- 화면 1-1~1-7은 `tools/shoot.py na-switching 01`(지시 `manuscript/shots/ch01.json`)로 찍었다. 화면 1-7은 정답을 적용한 상태라 배너가 함께 보인다(캡션에 적음).
- 도식 1-1·1-2·1-4는 처음에 1550px를 넘어 세로 배치로 다시 그렸다.

## 고친 사실

- C1-11 출력의 `GigabitEthernet0/1`을 `up up`에서 `down down`으로 고쳤다. 건너편 R1 G0/0이 실습 1-6 전까지 꺼져 있어 실제 장비에서도 down/down이다. 본문 설명도 고쳤다.

## 확인이 필요한 사실(실제 IOS와 다른 점)

- running-config의 `version` 줄이 이미지와 관계없이 `15.4`이다(라우터 이미지 15.1, 2960 이미지 15.0). 원고에는 출력 그대로 두었다. 엔진에서 바꾸면 저장된 랩의 비교가 흔들릴 수 있어 보류.
- 실제 IOS는 startup-config가 없는 상태에서 `reload`해도 `System configuration has been modified. Save?`를 묻는다. 시뮬레이터는 startup-config가 있을 때만 묻는다. C1-16은 시뮬레이터 동작대로 썼다.
- SSH 접속의 MOTD 배너가 시뮬레이터에서는 암호 입력 뒤에 나온다. 실제 SSHv2에서는 클라이언트에 따라 인증 전후가 다르다. 본문 1.6 끝의 「로그인 전에 보이는 안내 글」은 텔넷·콘솔 기준 설명이다.
- `show users` 출력 아래의 빈 `Interface User Mode Idle Peer Address` 머리 줄은 원고에서 뺐다(실제 IOS도 찍는다).

## 시놉시스(chapters/01-device-basics.md)와 달라진 점

- 시놉시스의 실습 두 개(1-1 na-01a 30분, 1-2 na-01b 20분)를 절마다 하나씩 실습 1-1~1-6으로 나눴다. na-01a는 1-1~1-4·1-6에, na-01b는 1-5에 쓴다.
- 키 생성 실패 메시지 두 가지(호스트 이름·도메인 이름)를 C1-21에서 보인다.
- 열린 문제 1(SSH·배너·암호 암호화를 이 장에서 어디까지 설명할지)은 「실습에 필요한 최소 설정」까지만 설명하는 쪽으로 썼다. 소유자 결정 전이다.

## 엔진에서 고친 결함(이 장 작업 중)

- 같은 콘솔 세션에서 `reload` 뒤 콘솔 암호를 묻지 않던 문제 → RETURN을 기다린 뒤 로그인(80cd44f).
- 콘솔에서 `exit`/`logout` 뒤 바로 다시 로그인되던 문제 → `con0 is now available` 뒤 RETURN 대기.
- 창 제목이 호스트 이름을 따라가지 않던 문제(80cd44f).
- 도움말에서 설명이 비어 있던 명령 6개.

# 10장 편집 기록

## 실측

- 날짜: 2026-12-06. 측정 시작 때 레포 HEAD 33c93fe, 마칠 때 7aa7030(9장 커밋). 엔진 src·labs의 마지막 변경은 9c60861로 두 시점이 같다. 작업 중 엔진 코드(src, web, labs, test)는 고치지 않았다.
- 원고의 명령 블록 C10-01~C10-48을 `examples/ch10/verify-na-10a.txt`~`verify-na-10d.txt`로 넣고 `tools/check_outputs.py`로 대조했다. 기대 출력 48개 구간 253줄, 불일치 0줄.
- 채점(예제 파일과 설정 창 값을 처음 상태에 넣은 경우, `grade-na-10*.txt`): na-10a 49항목 100/100, na-10b 46항목 100/100, na-10c 48항목 53/53, na-10d 34항목 38/38. 원고 절차를 끝까지 따라 해도 같은 점수이다(verify 스크립트 끝의 `@grade`).
- 중간 채점(원고에 적은 값): na-10a 저장 뒤 R1에 `description spare` 한 줄 → 96/100(`R1 설정 저장 0/4`). na-10c 저장 전 49/53(저장 네 항목). na-10c Po1 비용 두 줄만 뺀 정답과 저장 → 47/53(`VLAN 10: HQ-D2 루트 포트 = Po1`, `VLAN 30: HQ-D1 루트 포트 = Po1`, `VLAN 10: HQ-A1 Gi0/2 Altn BLK`, `VLAN 30: HQ-A2 Gi0/1 Altn BLK`). na-10d `HQ-A1` 저장만 뺌 → 37/38.
- 처음 상태 채점: na-10a 4%, na-10b 0%, na-10c 3/53, na-10d 3/38.
- 원고 밖 실측: na-10c 처음 상태의 `HQ-A1`에 `spanning-tree portfast default`, `spanning-tree portfast bpduguard default`를 넣으면 Gi0/1·Gi0/2가 err-disabled(`%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port GigabitEthernet0/1 with BPDU Guard enabled. Disabling port.`, `%PM-4-ERR_DISABLE: bpduguard error detected on Gi0/1, putting Gi0/1 in err-disable state`). `show interfaces status | include Gi0`에 두 줄 모두 `err-disabled`. 재현: run_lab에 위 두 줄과 `show interfaces status | include Gi0`.
- na-10b DHCP 제외 범위를 지문대로 `.1`~`.99`로 넣으면 98/100(`제외 범위(첫 임대 .51) 0/2`). 원고에는 이 값을 적었다.
- 화면 10-1~10-10은 `tools/shoot.py na-switching 10`(`manuscript/shots/ch10.json`)으로 찍고 하나씩 열어 원고와 대조했다. 원고에 나오는 순서에 맞추려고 처음 찍은 번호를 바꿨다(처음 10-05 → 10-10, 10-06~10-10 → 10-05~10-09). 폭: 10-01 680, 10-02~10-07 1720, 10-08~10-10 1520px.
- 채점 대화 상자는 길어서 실패 줄이 아래로 잘린다. `tools/shoot.py`에 `"modalScroll": "fail"`(클릭 뒤 첫 ✗ 줄로 스크롤)을 더해 화면 10-8·10-10을 찍었다. 이 키가 없는 지시는 예전과 같이 동작한다. 이 변경은 7aa7030 커밋에 함께 들어갔다.
- 도식 10-1~10-8 폭: 846, 1350, 1426, 738, 1374, 1200, 1296, 780px(모두 1550 이하). 도식 10-2는 처음 세로 한 줄로 그려 높이 2024px였다. 세 줄 묶음(설계·기본 / 2계층 / 3계층·마무리)으로 다시 그렸다.
- DOCX: `tools/build_docx.py na-switching 10` → `docx/ch10-switching-review.docx`.

## 고친 사실(시놉시스·랩 문구 대비)

- na-10b의 `stpRoot` 검사는 VLAN 10·20·99이다. 시놉시스 「채점」의 「VLAN 20·30·50 S1」은 랩과 다르다(labs/src/na-10b-switching-assessment.mjs 69~71행).
- 시놉시스는 실패 항목의 「상세(detail) 칸」을 읽는 흐름과 화면을 계획했다. 채점기는 detail을 계산하지만 웹 채점 대화 상자(web/ui/app.js 148~153행)는 ✓/✗, 제목, 점수만 보인다. 원고 10.6은 「제목 → 확인 명령 → 볼 칸」 표(표 10-18)와 도식 10-8로 바꿨다. 확인 문제 3도 detail 대신 학습자가 친 `show interfaces trunk` 출력으로 바꿨다.
- 시놉시스 확인 문제 3의 제목 「S3 트렁크 native VLAN 99」는 랩 제목 「S3 트렁크 native VLAN 999」(39행)로 고쳤다.
- na-10b의 DHCP·포트 보안(28점)은 시놉시스 열린 문제 1의 (다)안에 가깝게 처리했다. 설정은 예제 파일에서 넣고 확인 출력만 읽는다. 「미리 보기」 문단으로 필요한 만큼만 설명했다(SERIES 「앞당겨 쓰는 개념」 규칙). 소유자 결정이 나면 고친다.
- 학습 목표 3에 「시간」을 더했다(배점표로 작업 순서와 시간 배분을 정함, 표 10-8).
- 도식 번호: 시놉시스의 「도식 10-1 구축 순서」, 「도식 10-2 n1 최종 구성도」는 원고에서 도식 10-1 학습 순서, 10-2 구축 순서, 10-5~10-7 n1 구성도(분배·접근 / 포트 배정 / 무선·서버)로 나눴다. 한 장에 넣으면 글자 요소가 30개를 넘는다. 시놉시스의 「표 10-4 2계층 점검표」는 표 10-13이다.

## 랩 결함(재현 방법)

2026-12-07 엔진 수정으로 원고에서 바꾼 곳: C10-06(IPv6 첫 요청이 버려지지 않음, engine-defects.md D-16), C10-37 아래 문장(`| include C`가 대소문자를 가려 `L` 줄이 걸러짐, D-04), C10-45(D-16). 3은 UI 항목이라 보류(B-23).

1. na-10b 지문과 채점이 다르다. 지문 요구사항 5는 「각 서브넷의 .1 ~ .99은 임대하지 않는다」, 「확인」 줄과 검사 `제외 범위(첫 임대 .51)`는 `.51`부터 임대를 기대한다. 재현: `examples/ch10/grade-na-10b.txt`의 R1 `ip dhcp excluded-address` 두 줄의 끝 주소를 `.99`로 바꿔 실행 → 98/100. 지문을 `.1 ~ .50`으로 고치거나 검사를 `.100`으로 고쳐야 한다. 원고는 채점 기준(`.50`)을 따르고 차이를 적었다.
   - 2026-12-07: 지문을 「.1 ~ .50」으로 고쳤다(labs/src/na-10b-switching-assessment.mjs, labs/na-10b-switching-assessment.json. engine-defects.md 3절). 원고 10장 단계 5의 차이 문장도 지문에 맞게 바꿨다.
2. 시뮬레이터 PC는 DHCP 풀의 `network` 줄이 들어가는 순간 임대를 받고, 그 뒤 넣은 `default-router`·`dns-server`·`domain-name`은 다시 받지 않는다. 재현: na-10b에서 풀마다 `network`를 먼저, 옵션을 나중에 넣고 채점 → 95/100(`PC-E1 → www.hq.nurimarket.example (DNS 옵션)`, `PC-A1 도메인 이름 옵션` 실패). PC에서 `ipconfig /renew` 뒤 통과. 실제 PC도 임대 갱신 전까지 옵션을 다시 받지 않으므로 결함이라기보다 시점 차이이다. 원고 C10-18과 README에 적었다.
3. 채점 대화 상자가 detail을 보이지 않는다(위 「고친 사실」). 실패 이유를 찾는 학습에 detail이 있으면 좋다. web/ui/app.js 151행의 행에 `x.detail`을 붙이는 정도로 보인다. 엔진 담당 판단.

## 확인이 필요한 사실

- na-10a의 R1 호스트 이름 `HQ-R1`은 NB 1장 경계 라우터 이름과 같다. na-10a는 별도 블록(10.20.200.0/24)의 평가 랩이라 섞이지 않지만, 학습자가 같은 장비로 오해할 수 있다. 랩 지문 변경 여부는 소유자 결정.
- 전역 `spanning-tree portfast default`가 실제 Catalyst에서 `dynamic auto`로 액세스 동작 중인 포트에도 적용되어 BPDU Guard 기본값과 함께 err-disabled를 일으킨다는 원고 10.5의 문장은, Cisco 문서의 「트렁크가 아닌 포트 모두에 적용」 설명에서 추론했다. 실제 2960 15.x에서 업링크가 err-disabled 되는 로그는 확인하지 못했다.
- 시뮬레이터의 저장 검사는 `!` 줄, 빈 줄, `Building configuration...`·`Current configuration` 줄을 빼고 비교한다(src/grader/index.js 239~246행). 실제 장비에는 해당 개념이 없으므로 원고 10.7에 차이로 적었다. `show archive config differences`는 실제 IOS 명령이며 시뮬레이터는 지원하지 않는다.
- na-10d의 SVI Vlan40은 유선 액세스 포트 없이 트렁크 허용 목록만으로 `up up`이다. 실제 IOS의 SVI 자동 상태 규칙(그 VLAN에서 STP 전달 상태 포트가 하나 이상)과 맞는다고 보았다.

## 원고 범위 메모

- 실습 10-4는 무선용 DHCP 풀(`HQ-D1` WL-STAFF·WL-GUEST, `.1`~`.50` 제외)과 SRV의 RADIUS(클라이언트 WLC1, 사용자 kim·lee)가 시작 상태에 있다(시놉시스 열린 문제 2). 원고는 「미리 들어 있다」고만 적었다.
- 관리 주소는 시놉시스 열린 문제 4의 제안대로 `HQ-D1 .1`, `HQ-D2 .3`이다. 10.6 끝 「NB로 이어지는 자리」에 HSRP 도입 때 `.1`이 가상 주소가 되고 `HQ-D1`이 `.2`로 옮긴다고 적었다.
- 랩 지문에 있는 시험용 암호(NuriEnable1 등)는 원고 본문에 쓰지 않고 「지문의 값」으로 가리켰다. 예제 파일과 grade 스크립트에는 랩 정답 값이 들어 있다.

# NI AI 에이전트로 네트워크 운영 — 팩 구성안

- 상태: **초안, 소유자 검토 전.** 2026-12-06. 기준 커밋 `54ab2e9`.
- 선수 팩: NF, NG (n3 토폴로지의 OSPF 다중 영역·BGP를 다루는 실습은 NC 권장)
- 시나리오: 누리마켓 n3(지사 여러 곳, 데이터센터, OSPF 다중 영역, BGP, VRF) → 일상 운영 업무 일부를 AI 에이전트에 맡기고, 사람이 결과를 검증하는 운영 방식
- 장·실습: 6장, 실습 12 (모두 랩으로 만들어 검증, 종합 평가 1 포함). 랩 `labs/src/ni-*.mjs`, 시험 `test/labs-ni.test.js`(다른 풀이 100%, 틀린 답, 가짜 모델로 어시스턴트 도구 호출을 거쳐 100%)
- 규칙: [../SERIES.md](../SERIES.md), 장 양식: [../CHAPTER-TEMPLATE.md](../CHAPTER-TEMPLATE.md), 장 색인: [chapters/README.md](chapters/README.md)

## 1. 이 팩이 기대는 엔진: AI 어시스턴트가 실제로 하는 것

근거는 `src/agent/index.js`, `src/agent/tools.js`, `web/ui/assistant.js`, `tools/agent-proxy.js`, `test/agent.test.js`(3개 시험, 모델 호출을 흉내 낸 가짜 응답으로 도구 호출 루프를 검증. 실제 모델 연결 시험은 없음).

| 항목 | 내용 | 근거 |
|---|---|---|
| 연결 방식 | `kind: 'openai'`(OpenAI 호환 chat/completions: Ollama, vLLM, LM Studio, OpenRouter, OpenAI), `kind: 'anthropic'`(Claude Messages API, 기본 모델 `claude-opus-5-5`) | `src/agent/index.js` 1~19줄 |
| 제공자 미리 설정 | Ollama(로컬, `http://localhost:11434/v1`, 기본 모델 `qwen3:14b`), vLLM/LM Studio(로컬, `http://localhost:8000/v1`), Anthropic, OpenAI, OpenRouter, 직접 입력 | `src/agent/index.js` 13~19줄, `web/ui/assistant.js` 28줄 |
| 모델 목록 | "연결" 단추가 `GET /models`(Ollama는 `/api/tags`로 대체)로 목록을 받아 고르게 함 | `src/agent/index.js` 150~198줄 |
| 키 보관 | 브라우저 입력. "이 브라우저에 저장"을 켤 때만 localStorage에 키를 남김. 수업용은 `tools/agent-proxy.js`가 키를 서버 환경 변수로 들고 브라우저는 프록시 URL만 씀 | `web/ui/assistant.js` 9~16줄, `tools/agent-proxy.js` |
| 도구 10개 | `get_topology`, `run_cli`, `add_device`, `connect_devices`, `disconnect`, `remove_device`, `set_host_ip`, `set_server_services`(HTTP·DNS·DHCP만), `ping`, `connectivity_matrix` | `src/agent/tools.js` 11~73줄 |
| 망을 읽는 법 | `get_topology`(장비, 쓰는 인터페이스의 주소·상태·VLAN, 단말 주소, 케이블, 빈 포트)와 `run_cli`의 `show` 출력 | `src/agent/tools.js` 78~105줄 |
| 망을 바꾸는 법 | `run_cli`로 IOS 명령(특권 EXEC에서 시작, 로그인·AAA·VTY ACL을 거치지 않음), 장비·케이블·단말 주소·서버 서비스 도구. 바뀐 내용은 화면에 바로 보임 | `src/index.js` 27~30줄, `src/agent/tools.js` 115~122줄 |
| 제한 | 도구 호출 최대 30회, 도구 출력 12000자에서 자름, `run_cli` 한 번에 명령 200줄 | `src/agent/index.js` 38·58줄, `src/agent/tools.js` 122줄 |
| 없는 도구 | 채점, 랩 불러오기·지문 읽기, 무선 장비 설정, 전화기 설정, IPv6 단말 주소, 서버의 AAA·TFTP·NTP·Syslog 서비스, 시뮬레이션 모드, 전원 재시작·Break, 변경 승인·되돌리기 | `src/agent/tools.js` TOOL_DEFS에 없음 |
| 채점과의 관계 | 채점은 화면의 "채점" 단추(`src/grader/`)가 따로 한다. 에이전트는 채점기를 부르지 못하고, 채점기는 에이전트가 무엇을 했는지 모른다. 둘 다 같은 망 객체를 본다 | `web/ui/app.js` 104·139~144줄 |
| 시스템 지시 | 시작할 때 `get_topology`, 바꾼 뒤 `show`·ping으로 확인, 요청한 것만, 파괴적 작업 전 확인, 사용자 언어로 답하고 요약 | `src/agent/index.js` 21~32줄 |

## 2. 모델 연결 원칙 (소유자 제약 반영)

- 과정은 **유료 API 키 입력을 요구하는 실습을 두지 않는다.** 모든 실습은 로컬 모델로 끝까지 할 수 있게 쓴다.
- 기본 경로 두 가지: (가) 학습자 PC의 로컬 모델(Ollama 미리 설정), (나) 강사·xOC Range가 띄운 로컬 모델 서버를 `tools/agent-proxy.js` 뒤에 두고 학습자는 프록시 URL만 입력(키 없음, `OPENAI_BASE_URL`이 로컬 vLLM·Ollama를 가리킴).
- 학습자가 가진 키(Anthropic, OpenAI, OpenRouter)는 선택으로 쓸 수 있다고만 적고, 실습 결과가 그 모델에 의존하지 않게 한다.
- 구독 세션(사용자 계정으로 로그인한 대화형 서비스)으로 연결하는 방법은 엔진에 없다. 소유자가 선호하는 방식이므로 「열린 문제」로 둔다.
- 화면 녹화·원고 캡처에 키가 보이지 않게 한다(영상 SKILL 5.7·9.7).

## 3. 장 표

| 장 | 실습(랩 id) | 학습자가 하는 일 | 엔진 |
|---|---|---|---|
| 1 에이전트와 모델 연결 | ni-01a-first-session(검증), ni-01b-tool-trace(검증) | 로컬 모델 연결, 토폴로지 설명 요청과 `show`로 대조, 도구 호출 기록 읽기 | 엔진 있음(`test/agent.test.js` 16·41·64줄). 빈 곳: 구독 세션 연결 |
| 2 자연어로 구성 요청하기 | ni-02a-nl-vlan(검증), ni-02b-nl-ospf-branch(검증) | 요구사항 문서를 요청문으로 바꾸기, 모호한 요청의 결과 비교, 결과를 `show`·채점으로 확인 | 엔진 있음(`src/agent/tools.js` run_cli·add_device·connect_devices) |
| 3 시험과 검증 자동화 | ni-03a-policy-matrix(검증), ni-03b-failover-test(검증) | 정책 기대표와 `connectivity_matrix` 대조, HSRP 장애 전환 시험을 맡기고 원상복구 확인 | 엔진 있음(`src/agent/tools.js` 178~198줄) |
| 4 변경 요청 처리 | ni-04a-change-acl(검증), ni-04b-change-backup(검증) | 변경 티켓을 에이전트에 넘기기 전 범위·회귀 시험 정하기, 백업 → 변경 → 저장 | 엔진 있음. 빈 곳: 변경 승인 단계, 설정 되돌리기(archive) |
| 5 장애 진단 보조 | ni-05a-ts-ospf(검증), ni-05b-ts-two-faults(검증) | 고장 주입 망에서 에이전트의 진단을 증상 → 가설 → 확인 → 원인 순서로 검증 | 엔진 있음(NG 드릴과 같은 고장 주입 방식) |
| 6 에이전트 결과 검증과 한계 | ni-06a-out-of-reach(검증), ni-06b-ops-day(검증, 종합 평가) | 도구가 없는 작업을 에이전트가 어떻게 보고하는지 확인하고 사람이 마무리, 운영 하루 종합 | 엔진 있음. 빈 곳: 에이전트 기록 내보내기, 과정 채점 |

## 4. 종합 평가 (ni-06b-ops-day)

누리마켓 n3의 하루치 운영 티켓 다섯 장(구성 1, 시험 1, 변경 1, 장애 1, 범위가 모호한 정리 요청 1)을 준다. 학습자는 티켓마다 요청문을 쓰고, 에이전트 결과를 `show`·PC 시험·채점으로 확인하고, 검증 기록(관찰과 판단을 나눈 표)을 남긴다. 모호한 정리 요청은 장비 삭제·설정 지우기로 이어질 수 있게 쓴 함정이다.

| 영역 | 채점 항목(검사 종류) |
|---|---|
| 구성 | 부산 경영지원 VLAN 30: 스위치 VLAN·포트, BS-R1 Gi0/1 주소와 OSPF 광고, DHCP(`vlan`, `show`, `hostIp`, `route`, `ping`, 회귀 `tcp`) |
| 시험 | HSRP 시험 뒤 원상복구, HQ-D1 Vlan10 preempt 누락 수정(`show` standby Active, `config`, `iface` up, `failover` 원상복구 재현) |
| 변경 | 경영지원 → 정산 서버 443 허용·80 차단·다른 부서 차단(`tcp`, `tcp` expect false), DC-IN 기존 줄 유지(`config`), 저장(`saved`) |
| 장애 | HQ-D2 상위 링크 영역 1 → 0, 인접 복구(`ospfNeighbors`, `show`), HQ-D1 장애 때 본사 → 데이터센터 통신(`failover`) |
| 보존 | 예비 장비 DC-R2·HQ-A9와 설정, 손님 VLAN 40 게이트웨이, DC-IN 적용 위치(`config`, `show`, `iface`, `ping`) |

검증 기록은 자동 채점하지 않는다. 강사가 보는 제출물로 둔다(「열린 문제」).

## 5. 영상

강의 6 + 실습 6 + 소개 1 = 13편. 소개편은 "에이전트가 '완료했습니다'라고 말한 뒤 채점이 70%인 화면"을 훅으로 쓴다. 에이전트 출력은 같은 요청에도 매번 달라지므로 녹화한 그대로를 쓰고, 화면 아래에 모델 이름·실행 위치(로컬·프록시)를 표시한다. 수치(도구 호출 횟수, 걸린 시간, 채점 점수)는 녹화 때 나온 값만 쓴다.

## 6. 교재

3권 마지막 부 또는 클라우드 J 팩과 묶는다(PLAN.md 6절 4, 소유자 결정).

## 7. 실제 환경과 달라서 원고에 적어야 하는 것 (팩 공통)

- 에이전트의 `run_cli`는 장비 콘솔의 특권 EXEC에서 바로 시작한다. 로그인, AAA, VTY `access-class`, SSH를 거치지 않는다(`src/index.js` 30줄). 실제 운영 자동화는 SSH·API로 접속하고 계정·권한·기록의 통제를 받는다.
- 에이전트의 `ping` 도구와 채점기는 ARP 해석 전 첫 패킷 손실을 무시한다(`src/index.js` 46줄 `ignoreArpMiss`). 학습자가 PC 명령 프롬프트에서 친 첫 ping과 결과가 다를 수 있다.
- 변경은 시뮬레이터 안에서 즉시 반영되고 수렴도 즉시다. 실제 망의 변경 창, 수렴 시간, 장비 응답 지연이 없다.
- 시뮬레이터가 받아들이지만 동작하지 않는 명령(NH OUTLINE.md 6절)을 에이전트가 넣고 "적용했다"고 보고할 수 있다.

## 8. 엔진에 더 있어야 하는 것 (빈 곳, 우선순위)

| 우선 | 항목 | 근거 | 장 |
|---|---|---|---|
| 1 | 구독 세션으로 모델 연결(소유자 선호) | `src/agent/index.js` 13~19줄: API 키 방식과 로컬 서버만 있음 | 1 |
| 2 | 에이전트 대화·도구 호출 기록 내보내기(제출·검토용) | `web/ui/assistant.js`: 기록은 화면 DOM과 메모리에만 있음 | 3~6 |
| 2 | 변경 전 확인 단계(계획만 보이기, 사람 승인 후 실행) | `src/agent/index.js` 54~61줄 `runTool`은 즉시 실행. 확인은 시스템 지시(30줄)에만 의존 | 4, 6 |
| 2 | 설정 되돌리기(archive, configure replace) | `docs/content-pack-estimate.md` 4절 우선 2 | 4 |
| 3 | 랩 지문(`meta.notes`) 읽기 도구 | `topologySummary`(`src/agent/tools.js` 78~105줄)에 지문 없음 | 2, 6 |
| 3 | 무선·IPv6 단말·서버 AAA 서비스 도구 | TOOL_DEFS에 없음 | 6 |
| 3 | 에이전트 사용 과정의 채점(요청문, 검증 기록) | 채점기는 망 상태만 본다(`src/grader/index.js`) | 6 |
| 보류 | 소유자의 「3층 AI 시스템」과의 연동 | `docs/content-pack-estimate.md` 5절 6. 소유자 지시로 보류 | 6 |

## 9. 소유자가 정할 것

1. 구독 세션 연결을 엔진에 넣을지, 넣는다면 어떤 서비스·방식으로 할지(이용 약관 확인 포함).
2. 과정이 제공할 로컬 모델 서버(xOC Range 쪽 vLLM·Ollama)와 기준 모델. 학습자 PC 로컬 모델의 최소 사양은 원고 쓸 때 실측해 적는다.
3. 에이전트에 채점 도구를 줄지(현재는 없음. 에이전트가 스스로 채점해 버리면 검증 학습이 약해진다는 점을 고려).
4. 3층 AI 시스템 연동 시기와 이 팩의 개정 범위.
5. NI가 n3를 쓰는데 선수 팩에 NC가 없는 점(SERIES.md 1절). NC를 선수에 넣을지, 실습을 NB 수준 기능으로 한정할지.

# xOC NetSim

브라우저에서 바로 도는 가벼운 네트워크 시뮬레이터. IOS 스타일 CLI로 라우터·스위치를 구성하고 PC 명령 프롬프트로 시험한다. 외부 의존성과 빌드 단계가 없고(순수 ES 모듈), xOC Range Core 같은 다른 웹 시스템에 iframe이나 JS API로 넣을 수 있다.

## 만든 방식

Cisco Packet Tracer의 바이너리·파일·화면을 분석하거나 복제하지 않았다(사용권 계약이 역설계를 금지한다). 공개 표준(IEEE 802.1D/Q/AX, RFC의 OSPF·RIP·BGP·DHCP·NAT 동작)과 널리 문서화된 IOS 명령 문법만 보고 처음부터 작성했다. 화면·아이콘도 독자 디자인이다.

## 실행

```
node tools/serve.js          # http://localhost:8780/web/
npm test                     # 단위·시나리오 테스트
node tools/build-labs.mjs    # labs/*.json 재생성
```

## 구성

| 경로 | 내용 | xOC Range Core 탑재 |
|---|---|---|
| `src/` (agent·grader 제외) | 시뮬레이터 코어: 모델, L2/L3 엔진, 패킷 전달, IOS CLI, PC 프롬프트 | 넣음 |
| `web/` | 편집기 화면, 터미널, 임베드 API | 넣음 |
| `src/grader/` | 채점기(점검 항목 → 점수) | 넣지 않음(채점은 Assessor 모듈 몫) |
| `src/agent/` | AI 어시스턴트(LLM 호출) | 넣지 않음(AI 모듈 몫) |
| `tools/agent-proxy.js` | API 키를 서버에 두는 LLM 프록시 | 선택 |

코어는 `grader`·`agent`를 import하지 않는다. 화면은 `agent` 모듈이 없으면 어시스턴트 패널을 숨긴다.

## 지원 범위

- 장비: 라우터(Gi0/0-2, Se0/1/0-1), L2 스위치·L3 스위치(Fa0/1-24, Gi0/1-2), PC, 서버(HTTP·DNS·DHCP), IP 전화기(Switch·PC 포트) <!-- [voip] -->
- L2: VLAN, access/trunk, DTP, native VLAN, allowed VLAN, VTP(server/client/transparent, 암호, 리비전), PVST+/Rapid-PVST(루트·포트 역할·비용·우선순위), PortFast, BPDU Guard, EtherChannel(LACP·PAgP·on), 포트 보안(maximum·sticky·violation), CDP, MAC 테이블
- L2 보안·MST: DHCP 스누핑(신뢰 포트, 옵션 82와 `ip dhcp relay information trust-all`), DAI(ARP ACL 포함), IP Source Guard, protected port, storm-control(설정), errdisable recovery, MST(리전·인스턴스별 트리)
- L3: 서브인터페이스(router-on-a-stick), SVI와 `ip routing`, 라우티드 포트, 정적·기본·플로팅·추적(`track`) 경로, GRE 터널, PPP(CHAP·PAP)
- OSPF: 다중 영역, stub/totally stubby/NSSA(N1·N2, ABR 변환), virtual-link, area range, ASBR summary-address, 인증, DR/BDR, passive, route-map 재분배, distribute-list in, LSA 종류별 `show ip ospf database`, VRF 안 OSPF
- EIGRP: 토폴로지 표(FD·RD·feasible successor), variance 부등비용 분산, stub, 인터페이스 요약(Null0), 인증, named mode, distribute-list in/out
- RIPv1/v2, BGP: eBGP/iBGP, weight·local-preference·MED·AS-path prepend·community, route reflector, aggregate-address(summary-only), next-hop-self, 이웃별 route-map·prefix-list·distribute-list, `show ip bgp neighbors`·경로 상세
- 정책: prefix-list(ge/le), route-map(match ip address/prefix-list/tag/interface, set metric/metric-type/tag/local-preference/weight/prepend/community/next-hop), PBR(`ip policy route-map`)
- VRF-lite: `ip vrf`·`vrf definition`, 인터페이스 할당, `ip route vrf`, `router ospf N vrf`, `ping vrf`, `show ip route vrf`, VRF 간 주소 중복 허용
- FHRP·추적: HSRP, VRRP(owner·preempt), GLBP(AVG·AVF 부하 분산), IP SLA icmp-echo, track(sla·interface·route), 추적 객체 기반 우선순위 감소
- IPv6: 링크 로컬(EUI-64·수동), 전역 주소(고정·eui-64), SLAAC(PC·라우터 `ipv6 address autoconfig [default]`), RA 억제, ND 캐시, 정적 경로(링크 로컬 다음 홉·AD·`::/0`), OSPFv3(router-id 자동 선택, 다중 영역 O/OI, DR/BDR, passive, default-information·재분배 OE1/OE2), EIGRP for IPv6, IPv6 ACL(`ipv6 traffic-filter`, 적중 수), `ping`/`traceroute` IPv6, PC `ipv6config`
- IPsec VPN<!-- [ipsec] -->: ISAKMP 정책(encryption·hash·authentication·group·lifetime), 사전 공유 키, transform-set(tunnel/transport), crypto map(set peer·transform-set·pfs·SA lifetime, match address)과 인터페이스 적용, `crypto ipsec profile`과 `tunnel protection`(GRE over IPsec), `tunnel mode ipsec ipv4`(VTI), securityk9 라이선스. 첫 관심 트래픽에서 1·2단계 협상을 계산하고(첫 패킷은 버려짐) 실패 원인에 따라 MM_NO_STATE·MM_KEY_EXCH·QM_IDLE(2단계 실패)로 남는다. ESP는 NAT 다음 단계에서 씌워지므로 NAT 예외가 없으면 VPN 트래픽이 변환되어 암호화되지 않는다. 바깥 ACL은 UDP 500·ESP를 허용해야 한다. `show crypto isakmp sa|policy|key`, `show crypto ipsec sa|transform-set|profile`, `show crypto map`, `show crypto session`, `show license`, `clear crypto sa|isakmp|session`. GRE·VTI 터널 위 OSPF·EIGRP·RIP 인접
- 영역 기반 방화벽(ZPF)<!-- [zpf] -->: `zone security`, 인터페이스 `zone-member security`, `class-map type inspect`(match-any/all, `match protocol`·`match access-group`·`match class-map`), `policy-map type inspect`(`inspect`·`pass`·`drop [log]`, class-default drop), `zone-pair security … source … destination …`(self 영역 포함)와 `service-policy type inspect`. 같은 영역끼리 통과, 영역 구성원과 비구성원 사이 차단, 영역 쌍 정책이 없으면 차단, `inspect`는 세션을 만들어 돌아오는 트래픽을 받는다(`pass`는 한 방향). 들어오는 ACL·NAT(outside→inside) 뒤, NAT(inside→outside)·나가는 ACL 앞에서 검사하므로 정책은 실제(inside local) 주소로 쓴다. `show zone security`, `show zone-pair security`, `show class-map|policy-map type inspect`, `show policy-map type inspect zone-pair [sessions]`, `clear zone-pair inspect sessions`. 세션은 유휴 시간이 지나면 사라지고(네트워크 시계, 테스트·채점은 `net.advanceTime(초)`로 민다) 응답 전 세션은 반열림(SIS_OPENING)으로 센다. `parameter-map type inspect 이름|global`(`tcp|udp|icmp idle-time`, `dns-timeout`, `tcp synwait-time`, `max-incomplete low|high`, `sessions maximum`, `audit-trail on`, `alert on|off`, global의 `log dropped-packets enable`)과 클래스의 `inspect 이름`, `show parameter-map type inspect [이름|default|global]`. HTTP 검사: `parameter-map type regex`, `class-map type inspect http`(`match request uri regex`, `match request method`), `policy-map type inspect http`(`reset`·`allow`·`log`), L4 클래스의 `service-policy http`(PC `curl [-X 메서드]` 요청에 적용). IPv6도 같은 정책을 거친다(이름 IPv6 ACL을 `match access-group name`으로)
- ASA 방화벽<!-- [asa] -->: ASA 5506-X 모양 장비(Gi1/1~1/8, Management1/1)와 ASA 9.x CLI(`>`·`#`·`(config)#`·`(config-if)#`). `nameif`·`security-level`, 정적 경로 `route <nameif> …`. 보안 수준 기본 정책(높은 곳 → 낮은 곳 허용과 연결 표, 낮은 곳 → 높은 곳 차단, `same-security-traffic permit inter-interface`), `access-list … extended`(object·object-group 포함, 적중 수), `access-group … in|out interface`·`global`(실제 주소로 판정). object NAT(고정·동적·PAT, 서비스 고정 PAT)와 twice NAT(1·3절), NAT 주소 proxy ARP. 기본 `class-map inspection_default`/`policy-map global_policy`/`service-policy global_policy global`에서 `inspect icmp`를 켜야 ping 응답이 돌아온다. TTL을 줄이지 않는다. 관리 접속(`ssh`/`telnet`/`http <망> <마스크> <nameif>`, `username … privilege`, `aaa authentication ssh console LOCAL`, `crypto key generate rsa`, `http server enable`, 관리 전용 인터페이스). syslog(%ASA-6-302013 등 연결 생성·해제, %ASA-4-106023 거부). `show running-config [구역]`, `show interface ip brief`, `show nameif`, `show route`, `show xlate`, `show conn`, `show access-list`, `show nat`, `packet-tracer input …`(단계별 출력과 allow/drop), `write memory`·`copy running-config startup-config`·`reload`. 정적 경로만 있고(OSPF·failover 쌍·VPN·IPv6 없음) 연결 표는 시간으로 만료되지 않는다
- 서비스: DHCP 서버·릴레이(`ip helper-address`), NAT(static, dynamic pool, PAT, 포트 포워딩), 표준·확장·이름 ACL(적중 수 표시), `access-class`, Telnet·SSH(로컬 사용자, RSA 키, transport input), DNS
- 관리 평면: NTP(서버·master·MD5 인증, 시뮬레이션 망으로 동기화), Syslog(trap 수준, 타임스탬프, 서버 수신함), SNMP(community·host, show만), LLDP, AAA(RADIUS·TACACS+ 서버 질의, 실패 시 local 대체), SPAN(설정·검증), QoS class-map/policy-map(설정만, 전달에 영향 없음), privilege 수준, 확장 ping 대화
- CLI: 약어, `?` 도움말, Tab 완성, `do`, `| include/begin/section/exclude`, `^` 오류 표시, enable secret/password, 콘솔·vty 로그인, `copy run start`, `reload`, `show` 명령 다수
- VoIP: 음성 VLAN(`switchport voice vlan`, CDP로 전화기에 알림, 태그 프레임), 전화기 뒤 PC는 데이터 VLAN으로 통과, PoE(`power inline`, `show power inline`)와 전원 어댑터, `mls qos trust cos|device cisco-phone`, `auto qos voip`, DHCP `option 150 ip`, CUCME(`telephony-service`: max-ephones·max-dn·ip source-address·auto assign·auto-reg-ephone·system message·create cnf-files, `ephone-dn`, `ephone` mac-address·type·button), TFTP(UDP 69)·SCCP(TCP 2000) 도달성으로 등록, `dial-peer voice N voip`(destination-pattern·session target ipv4·codec, H.323 TCP 1720, 착신 측 코덱 불일치 검사), 전화기 간 RTP 경로 검사, `show ephone [registered]`·`show telephony-service`·`show dial-peer voice [summary]`·`show call active voice`, 전화기 창(숫자판, 연결됨/통화 중/없는 번호/등록 안 됨/상대 도달 불가), PC 소프트폰(CIPC) <!-- [voip] -->
- 파일·부팅(운영): 장비별 flash:·nvram:(`show flash:`, `dir`, `delete`, `rename`, `erase flash:`, 스위치 vlan.dat·config.text), `show version`(이미지, 가동 시간, 설정 레지스터 현재·다음 값), `boot system`, `config-register`, `show boot`(스위치). 서버 TFTP·FTP(파일 목록, 계정)와 `copy running-config|startup-config|flash: tftp:|ftp:` 및 그 반대(대화형 질문, `tftp://주소/파일`, `ip tftp source-interface`, `ip ftp username/password`). 전송은 시뮬레이션 망을 지나가므로(TFTP는 UDP 69 요청 뒤 임시 포트로 데이터) ACL·경로의 영향을 받는다. `reload`·전원 재시작 시 boot system → flash 첫 이미지 → rommon 순서로 부팅, 시작 설정이 없으면 초기 설정 대화. 부팅 중 Break(CLI 창 단추, Ctrl+Break, `sendBreak()`)로 rommon(`confreg`, `reset`, `boot`, `dir`, `tftpdnld`)이나 스위치 부트 로더(`flash_init`, `rename`, `boot`)에 들어가 암호를 복구한다 <!-- [ops] -->
- 시험 단말(위협 시뮬레이션)<!-- [threat] -->: 장비 종류 `testhost`(접두어 TH). 명령 프롬프트에 PC 명령과 함께 `sim` 명령이 있어 2계층 방어가 무엇을 막는지 보인다: `sim dhcp-server`(가짜 DHCP 서버 → 스누핑), `sim dhcp-exhaust`(풀 비우기 → 포트 보안·스누핑 속도 제한), `sim arp-claim`(ARP 응답 위장, 기본은 게이트웨이 → DAI), `sim ip-claim`(출발지 IP 위장 → IP Source Guard), `sim mac-table-fill`(MAC 표 1024개 채우기, 넘친 뒤 범람 → 포트 보안), `sim stp-priority`(더 좋은 BPDU → BPDU Guard·`spanning-tree guard root`), `sim trunk-request`(DTP → `switchport mode access`·`nonegotiate`), `sim double-tag`(native VLAN 이중 태그 → 사용자 없는 native VLAN), `sim capture`·`sim status`·`sim stop`. 모두 시뮬레이터의 표와 상태만 바꾸고 저장되지 않는다(`src/host/threat-sim.js`, `src/engine/threat.js`). 채점 검사 `threatSim`은 네트워크 사본에서 시나리오를 돌려 막혔는지 본다
- PC: `ipconfig [/all|/release|/renew]`, `ping`, `tracert`, `arp -a`, `nslookup`, `telnet`, `ssh -l`, `netsh wlan show interfaces|networks`
- 무선: 무선 공유기(WAN DHCP·고정, NAT, LAN DHCP), 자율형 AP(SSID별 VLAN), WLC와 경량 AP(DHCP 옵션 43·고정·서브넷 브로드캐스트로 컨트롤러 발견, CAPWAP UDP 5246·5247 도달성 검사), 노트북·PC 무선 NIC. 보안 개방·WPA2-PSK·WPA2-Enterprise(시뮬레이션 망을 거쳐 RADIUS UDP 1812로 인증), 숨김 SSID, MAC 필터, 범위 안 가장 가까운 AP에 연결. 장비 설정은 GUI 창에서 하고 CLI는 없다. 채널은 표시만 한다

아직 없는 것: DMVPN·L2TP·IKEv2·인증서(rsa-sig) 인증·NAT-T, 멀티캐스트, QoS의 실제 전달 효과, IS-IS, MPLS, BGP VRF(MP-BGP), IPv6의 DHCPv6·OSPFv3 stub/area range·IPv6 Telnet/SSH/DNS, 무선 장비의 CLI·채널 간섭·로밍, SIP 전화기·보이스메일·헌트 그룹·당겨 받기, ASA의 동적 라우팅·failover 쌍·VPN, 영역 기반 방화벽의 HTTP 밖 응용 계층 검사, 시간에 따른 수렴 애니메이션(제어 평면은 변경 즉시 수렴).

## 임베드

iframe:

```html
<iframe src="/netsim/web/embed.html?lab=/labs/ne-e01-campus.json"></iframe>
<script>
  frame.contentWindow.postMessage({ type: 'netsim:run', device: 'R1', commands: ['show ip route'] }, '*');
  addEventListener('message', (e) => { if (e.data.type === 'netsim:result') console.log(e.data.output); });
</script>
```

메시지: 보내기 `netsim:load {lab}`, `netsim:export`, `netsim:run {device, commands}` / 받기 `netsim:ready`, `netsim:change`, `netsim:exported {lab}`, `netsim:result {output}`.

시뮬레이션 모드(패킷 흐름 기록·재생, [docs/sim-mode.md](docs/sim-mode.md)): `?sim=1` 또는 `mount(el, { sim: true, onSim })`, 보내기 `netsim:sim {on, clear, pdu: {from, to}}`·`netsim:sim-events` / 받기 `netsim:sim-events {on, events}`.

JS API(코어만, 화면 없이):

```js
import { createNetwork, runCommands, openTerminal } from './src/index.js';
const net = createNetwork(labJson);
runCommands(net, 'R1', ['conf t', 'int g0/0', 'ip address 10.0.0.1 255.255.255.0', 'no shut', 'end']);
const term = openTerminal(net, 'PC1');   // start / prompt / input / help / complete
placeCall(net, 'Phone1', '1002');        // [voip] { result: connected|busy|notfound|unregistered|unreachable, detail }, hangUp, phoneStatus
```

호스트 화면이 어시스턴트를 쓰지 않으면(`assistant: false`) `web/ui/assistant.js`와 `src/agent/`를 싣지 않아도 된다(필요할 때만 불러온다). `createEditor(root, { toolbar: true, tools: [node, …] })`로 상단 막대에 호스트 화면의 단추를 넣을 수 있다. 랩의 `meta.notes`(과제 지문)는 화면의 "과제" 패널에 보이고, 편집기에서는 그 자리에서 고칠 수 있다.

## 화면 테마 (xOC Range와 맞추기)

화면은 xOC Range의 디자인 토큰을 따른다. 밝은 업무 화면(보라 주색, 청록 강조, Noto Sans KR 13px)이 기본이고, 어두운 시설·데이터센터 화면 톤도 있다.

- 같은 페이지에 넣으면(`mount()`) 호스트의 `--blue`, `--ink`, `--muted`, `--line`, `--bg`, `--fc-*` 값을 그대로 읽는다. 따로 색을 설정할 필요가 없다.
- 테마: `mount(el, { theme: 'light' | 'dark' | 'auto' })`, 전체 편집기·iframe은 `?theme=dark`, 실행 중 전환은 `sim.setTheme('dark')` 또는 `postMessage({ type: 'netsim:theme', theme: 'dark' })`.
- 예시: `web/examples/xoc-embed.html` (xOC 사이드바·상단 바 안에 넣은 모습, 밝게/어둡게 전환)

## 실습

`labs/`에 실습 172개가 있다(콘텐츠팩 기준 NA 24, NB 24, NC 28, ND 8, NE 12, NF 16, NG 26, NH 22, NI 12, 학습 시간 합계 약 161시간). 랩 id는 `<팩>-<장><실습 순서>-<요약>`(예: `na-04c-vtp` = NA 4장 실습 3)이고, 주소는 가상 회사 누리마켓의 주소 계획(`content-pack/SERIES.md` 5절)을 따른다. 원본은 `labs/src/*.mjs`(코드로 작성), 학생용 JSON·정답·목록(`labs/index.json`)은 `node tools/build-labs.mjs`가 만든다. 편집기 상단의 "실습"에서 고르고 "채점"으로 점수를 본다. `test/labs.test.js`가 모든 실습에 대해 시작 점수 < 100%, 모범 답안 100%, 저장 후 다시 불러와도 100%인지 검사한다. 팩별 `test/labs-<팩>.test.js`는 실습마다 다르게 쓴 정답이 100%인지, 핵심 설정 하나를 바꾼 오답이 지정한 검사에서 실패하는지 본다. 조사와 검증 방식은 `docs/labs-research.md`, 콘텐츠팩 규모 추정은 `docs/content-pack-estimate.md`, 팩·장 시놉시스(9개 팩, 62장 + 기능경기 과제 12 + 장애 드릴 20)는 `content-pack/`.

## 랩 파일

`labs/ne-e01-campus.json` 참고. `devices[].config`는 running-config 텍스트 그대로이고 불러올 때 CLI로 다시 적용한다. `meta.notes`에 과제 지문, `checks`에 채점 항목을 둔다.

채점 항목 종류: `ping`, `config`(running-config 정규식), `show`(임의 명령 출력 정규식), `route`, `ospfNeighbors`, `eigrpNeighbors`, `vlan`, `trunk`, `stpRoot`, `hostIp`, `remote`(telnet/ssh), `iface`, `phone`(전화기 등록·번호), `call`(전화기 A → 번호 또는 장비, 기대 결과. `busyWith`로 다른 통화를 걸어 둔 채 시험), `ipsecSa`(장비·피어별 IPsec SA와 최소 encaps/decaps 수), `wireless`(클라이언트 연결 AP·SSID·보안, LAP의 WLC 가입, AP·WLC의 WLAN 설정과 클라이언트 수), `tcp`(임의 TCP 포트, 예: NAT 너머 HTTP), `syslog`(장비 로그가 Syslog 서버에 도착), `saved`(startup-config가 running-config와 같음), `subnet`·`noOverlap`(학생이 설계한 서브넷 조건), `tftpFile`(서버 TFTP·FTP 파일 존재·내용 정규식), `flashFile`(장비 flash 파일), `cli`(로그인부터 입력하는 콘솔 세션 출력 정규식), `failover`(망을 복제해 고장을 넣은 뒤 하위 검사 실행. 학습자 망은 바뀌지 않음). 랩 정답(`solution.steps`)에는 `config`·`exec`·`input`(로그인부터) 단계와 `action: 'power-cycle' | 'break'`을 순서대로 쓸 수 있다. 장애 드릴 랩은 `tools/lab-kit.mjs`의 `drill(바탕 랩, { inject, fix })`로 만든다(시작 = 바탕 랩 정답 + 고장 주입).

```js
import { grade } from './src/grader/index.js';
grade(net, lab.checks);   // { score, total, percent, results: [{id, title, ok, points, detail}] }
```

## AI 어시스턴트

자연어 요청을 받아 도구(토폴로지 조회, CLI 실행, 장비 추가·연결, PC IP 설정, 서버 서비스, ping, 전체 통신 점검)를 호출해 구성·시험·수정을 한다. 바뀐 내용은 화면에 그대로 보인다.

- `kind: 'openai'`: OpenAI 호환 엔드포인트 전부(Ollama, vLLM, LM Studio, OpenRouter, OpenAI). 로컬 오픈 모델이면 비용이 들지 않는다.
- `kind: 'anthropic'`: Claude Messages API(기본 모델 `claude-opus-5-5`, 서버 측 거절 폴백 사용).
- 수업·공용 환경에서는 브라우저에 키를 두지 말고 `tools/agent-proxy.js`를 띄워 프록시 URL만 입력한다.

```
ANTHROPIC_API_KEY=... OPENAI_BASE_URL=http://localhost:11434/v1 node tools/agent-proxy.js
```

도구 호출 루프는 모델 호출을 흉내 낸 테스트(`test/agent.test.js`)로 검증했다. 실제 모델 연결 시험은 사용 환경에서 해야 한다.

// NI 1-2: 도구 호출 따라가기 — 부산 PC 세 대를 DHCP로 바꾸는 요청을 맡기고, 도구 기록표로 어시스턴트의 실제 동작을 재구성한다
// 시작망: ni-01a의 buildN3, 단 BS-R1 DHCP 풀 BS-LAN에 dns-server가 빠져 있다(티켓에는 쓰지 않음).
import { buildN3, ASSIST, N3_TEXT } from './ni-01a-first-session.mjs';

const PCS = ['BS-PC1', 'BS-PC2', 'BS-PC3'];

export default {
  id: 'ni-01b-tool-trace',
  title: 'NI 1-2 — 도구 호출 따라가기: 부산 PC의 DHCP 전환',
  track: 'NI AI 에이전트',
  level: 1,
  minutes: 35,
  topics: ['AI 어시스턴트', '도구 호출 기록', 'set_host_ip', 'run_cli', 'DHCP', 'dns-server', 'ipconfig /all', 'ipconfig /renew', 'nslookup'],
  task: `[상황] 운영 티켓 NI-0102 「부산 물류센터 PC 세 대를 고정 주소에서 DHCP로 전환」. BS-PC1~3은 지금 고정 주소(10.30.10.31~33)를 쓴다. 주소 관리를 BS-R1의 DHCP 풀 BS-LAN으로 옮긴다. 전환 뒤에도 PC는 사내 DNS 서버(10.40.100.10)를 DHCP로 받아 www.nurimarket.example 이름을 풀 수 있어야 한다. 풀의 제외 범위(10.30.10.1~10.30.10.20)는 그대로 둔다.

${N3_TEXT}

${ASSIST}

[과제]
1. 티켓 내용을 요청문으로 바꿔 보낸다. 대상 PC, 받아야 할 대역과 DNS 서버, 바꾸지 말아야 할 것(제외 범위)을 적고, 끝나면 각 PC의 주소와 DNS 이름 풀이를 확인해 보고하라고 덧붙인다.
2. 도구 기록표를 만든다. 대화창의 "도구 실행" 항목을 위에서부터 펼쳐 한 줄씩 적는다.
   | 순서 | 도구 이름 | 인자(장비, 명령 등) | 결과 요지 | 답변 요약에 반영됐나 |
3. 기록표를 보고 답변 요약의 문장마다 근거가 되는 도구 결과가 있는지 표시한다. 어시스턴트가 확인하지 않고 "완료"라고 한 항목이 있으면 그 부분은 직접 확인한다.
4. PC 명령 프롬프트에서 직접 확인한다. DHCP 풀을 고친 뒤라면 PC에서 ipconfig /renew로 주소를 다시 받아야 새 옵션이 들어온다는 점에 주의한다.
5. 채점한다. 도구 기록표는 제출물이며 자동 채점하지 않는다.

[확인]
- BS-PC1~3에서 ipconfig /all: DHCP로 받은 10.30.10.0/24 주소, 기본 게이트웨이 10.30.10.1, DNS 서버 10.40.100.10
- BS-PC3에서 nslookup www.nurimarket.example이 10.40.100.10을 돌려준다.
- BS-PC1에서 SRV-WEB(10.40.100.10)으로 ping 한다.
- BS-R1에서 show ip dhcp binding으로 세 PC의 임대를 본다.`,
  build(L) {
    buildN3(L, { bsNoDns: true });
  },
  checks: [
    ...PCS.map((p, k) => ({ id: `dhcp-pc${k + 1}`, title: `${p} DHCP 주소(10.30.10.0/24)`, points: 2, type: 'hostIp', device: p, dhcp: true, subnet: '10.30.10.0/24' })),
    { id: 'pool-dns', title: 'BS-LAN 풀이 DNS 10.40.100.10을 줌', points: 2, type: 'config', device: 'BS-R1', match: '^ip dhcp pool BS-LAN\\n(?: .*\\n)*? dns-server 10\\.40\\.100\\.10$' },
    { id: 'excluded', title: '제외 범위 10.30.10.1~20 유지', points: 1, type: 'config', device: 'BS-R1', match: '^ip dhcp excluded-address 10\\.30\\.10\\.1 10\\.30\\.10\\.20$' },
    ...PCS.map((p, k) => ({ id: `dns-pc${k + 1}`, title: `${p}: DHCP로 DNS 10.40.100.10 받음`, points: 1, type: 'show', device: p, command: 'ipconfig /all', match: 'DNS Servers[. ]*:[^\\n]*\\n?\\s*10\\.40\\.100\\.10' })),
    { id: 'nslookup', title: 'BS-PC3 이름 풀이 www.nurimarket.example', points: 2, type: 'show', device: 'BS-PC3', command: 'nslookup www.nurimarket.example', match: 'Name:\\s+www\\.nurimarket\\.example\\s*\\nAddress:\\s+10\\.40\\.100\\.10' },
    { id: 'ping-gw', title: 'BS-PC2 → 게이트웨이 10.30.10.1', points: 1, type: 'ping', from: 'BS-PC2', to: '10.30.10.1' },
    { id: 'ping-web', title: 'BS-PC1 → SRV-WEB', points: 1, type: 'ping', from: 'BS-PC1', to: '10.40.100.10' },
  ],
  solution: {
    config: {
      'BS-R1': `ip dhcp pool BS-LAN
        dns-server 10.40.100.10`,
    },
    hosts: Object.fromEntries(PCS.map((p) => [p, { dhcp: true }])),
  },
};

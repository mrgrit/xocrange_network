// NA 2-1: 평면망에서 ARP와 MAC 주소 표 관찰, 잘못된 마스크 찾기
// 관찰(시뮬레이션 모드 재생)은 채점할 수 없으므로 결과 상태를 본다: PC 주소·마스크, 연결,
// 그리고 채점 중 ping이 채운 HQ-A1 MAC 주소 표와 PC ARP 표. MAC·ARP 표는 저장되지 않으므로
// 표 검사는 반드시 ping 검사 뒤에 둔다.
export default {
  id: 'na-02a-mac-arp',
  title: 'NA 2-1 — 평면망에서 ARP와 MAC 주소 표 관찰',
  track: 'NA 기초·스위칭',
  level: 1,
  minutes: 30,
  topics: ['시뮬레이션 모드', 'ARP 요청·응답', 'MAC 주소 표', '플러딩', '서브넷 마스크', 'arp -a', 'show mac address-table'],
  task: `[상황] 누리마켓 창업 사무실(평면망 10.20.10.0/24)에서 문의가 두 건 들어왔다.
- 티켓 1: "PC3에서만 다른 PC와 프린터 서버로 통신이 안 됩니다."
- 티켓 2: "새로 들인 PC4가 네트워크에 안 붙습니다."
스위치 HQ-A1은 설정이 끝나 있고, MAC 주소 표는 비어 있다. 프레임이 실제로 어떻게 오가는지 시뮬레이션 모드로 읽고 원인을 찾아 고친다.

[주소]
| 장비 | 포트 | 주소 |
|---|---|---|
| HQ-A1 | Vlan1 | 10.20.10.2/24 (관리 주소) |
| PC1 | HQ-A1 Fa0/1 | 10.20.10.11/24 |
| PC2 | HQ-A1 Fa0/2 | 10.20.10.12/24 |
| PC3 | HQ-A1 Fa0/3 | 10.20.10.33/24 |
| PC4 | HQ-A1 Fa0/4 | 10.20.10.14/24 |
| PRN1 | HQ-A1 Fa0/10 | 10.20.10.10/24 (프린터 서버) |
이 사무실에는 아직 라우터가 없어 기본 게이트웨이는 쓰지 않는다.

[과제]
1. HQ-A1에서 show mac address-table로 표가 비어 있는 것을 확인한다. PC1에서 arp -a를 본다.
2. 시뮬레이션 모드에서 PC1 → PRN1 ping을 재생한다. 첫 ARP 요청이 어느 포트로 플러딩되는지, ARP 응답과 에코 요청·응답이 어느 포트로만 나가는지 이벤트마다 읽는다. 재생 뒤 HQ-A1 MAC 주소 표와 PC1 ARP 표에 무엇이 생겼는지 기록한다.
3. PC1 → PC3 ping을 재생한다. ARP 요청과 응답이 오간 뒤 어느 장비에서 무엇 때문에 에코 응답이 나가지 못하는지 이벤트의 결정 문장으로 찾는다. PC3의 ipconfig와 주소표를 비교해 원인을 정한다.
4. PC3의 주소 설정을 주소표대로 고친다.
5. PC4에 주소표의 주소를 넣는다.
6. PC1 → PC3, PC4 → PC1, PC3 → PRN1 ping을 다시 재생하고, HQ-A1 MAC 주소 표에 ping에 참여한 네 장비가 각자의 포트로 학습되었는지, 아무 프레임도 보내지 않은 PC2는 표에 없는지 확인한다.

[확인]
- PC: ipconfig, arp -a
- HQ-A1: show mac address-table
- 시뮬레이션 모드 이벤트 목록의 결정 문장`,
  build(L) {
    L.dev('switch', 'HQ-A1', 480, 150);
    L.dev('pc', 'PC1', 160, 380);
    L.dev('pc', 'PC2', 340, 420);
    L.dev('pc', 'PC3', 520, 420);
    L.dev('pc', 'PC4', 700, 400);
    L.dev('server', 'PRN1', 820, 220);
    L.link('PC1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'HQ-A1', 'Fa0/2');
    L.link('PC3', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.link('PC4', 'Fa0', 'HQ-A1', 'Fa0/4');
    L.link('PRN1', 'Fa0', 'HQ-A1', 'Fa0/10');
    L.cfg('HQ-A1', `hostname HQ-A1
      interface vlan 1
      ip address 10.20.10.2 255.255.255.0
      no shutdown`);
    L.host('PC1', { ip: '10.20.10.11/24' });
    L.host('PC2', { ip: '10.20.10.12/24' });
    L.host('PC3', { ip: '10.20.10.33/28' }); // 마스크 오류: PC1(.11)을 다른 네트워크로 본다
    L.host('PRN1', { ip: '10.20.10.10/24' });
  },
  checks: [
    { id: 'pc3-mask', title: 'PC3 서브넷 마스크 255.255.255.0', points: 2, type: 'show', device: 'PC3', command: 'ipconfig', match: 'IPv4 Address[.]+: 10\\.20\\.10\\.33\\n\\s+Subnet Mask[.]+: 255\\.255\\.255\\.0$' },
    { id: 'pc4-ip', title: 'PC4 주소 10.20.10.14/24', points: 2, type: 'show', device: 'PC4', command: 'ipconfig', match: 'IPv4 Address[.]+: 10\\.20\\.10\\.14\\n\\s+Subnet Mask[.]+: 255\\.255\\.255\\.0$' },
    { id: 'p-prn', title: 'PC1 → PRN1', points: 1, type: 'ping', from: 'PC1', to: '10.20.10.10' },
    { id: 'p-pc3', title: 'PC1 → PC3', points: 2, type: 'ping', from: 'PC1', to: '10.20.10.33' },
    { id: 'p-pc4', title: 'PC4 → PC1', points: 2, type: 'ping', from: 'PC4', to: '10.20.10.11' },
    { id: 'p-3prn', title: 'PC3 → PRN1', points: 1, type: 'ping', from: 'PC3', to: '10.20.10.10' },
    // 아래는 위 ping이 채운 표를 읽는다(순서 유지)
    { id: 'mac-pc3', title: 'HQ-A1 MAC 주소 표: Fa0/3(PC3) 학습', points: 1, type: 'show', device: 'HQ-A1', command: 'show mac address-table', match: '^\\s+1\\s+\\S+\\s+DYNAMIC\\s+Fa0/3$' },
    { id: 'mac-pc4', title: 'HQ-A1 MAC 주소 표: Fa0/4(PC4) 학습', points: 1, type: 'show', device: 'HQ-A1', command: 'show mac address-table', match: '^\\s+1\\s+\\S+\\s+DYNAMIC\\s+Fa0/4$' },
    { id: 'arp-pc4', title: 'PC4 ARP 표에 PC1', points: 1, type: 'show', device: 'PC4', command: 'arp -a', match: '^\\s+10\\.20\\.10\\.11\\s+[0-9a-f.]+\\s+dynamic$' },
    { id: 'arp-pc3', title: 'PC3 ARP 표에 PRN1', points: 1, type: 'show', device: 'PC3', command: 'arp -a', match: '^\\s+10\\.20\\.10\\.10\\s+[0-9a-f.]+\\s+dynamic$' },
  ],
  solution: {
    hosts: {
      PC3: { ip: '10.20.10.33/24' },
      PC4: { ip: '10.20.10.14/24' },
    },
  },
};

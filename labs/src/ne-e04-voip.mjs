// NE E-04: IP 전화 구축 (4시간 종합 과제)
// 본사·지사 CUCME 두 곳, 음성 VLAN·PoE·auto qos, 라우터 하위 인터페이스와 DHCP(옵션 150),
// 소프트폰(CIPC), 사이트 간 라우팅과 VoIP dial-peer.
import { ifLine, scoreTable } from '../lib/util.mjs';

const PARTS = [
  ['l2', '1. 스위칭·PoE'],
  ['addr', '2. 라우터 주소·DHCP·라우팅'],
  ['cme', '3. CUCME와 전화 등록'],
  ['call', '4. 통화'],
  ['fin', '5. dial-peer와 마감'],
];

const brief = (ifn, ip) => `^${ifn}\\s+${ip.replace(/\./g, '\\.')}\\s+YES \\S+\\s+up\\s+up`;
const all = (...res) => `^${res.map((r) => `(?=[\\s\\S]*${r})`).join('')}`;
const pool150 = (ip) => `^ip dhcp pool \\S+\\n(?: .*\\n)*? option 150 ip ${ip.replace(/\./g, '\\.')}$`;
const dialPeer = (pat, ip) => `^dial-peer voice \\d+ voip\\n(?: .*\\n)*? destination-pattern ${pat}\\n(?: .*\\n)*? session target ipv4:${ip.replace(/\./g, '\\.')}$`;
const HQN = ['1001', '1002', '1003', '1004'];
const BRN = ['2001', '2002'];

const checks = [
  // 1. 스위칭·PoE
  { id: 'hq-vlan', part: 'l2', title: 'HQ-SW VLAN 10 DATA, 110 VOICE', points: 2, type: 'show', device: 'HQ-SW', command: 'show vlan brief', match: '^10\\s+DATA\\s[\\s\\S]*^110\\s+VOICE\\s' },
  { id: 'br-vlan', part: 'l2', title: 'BR-SW VLAN 20 DATA, 120 VOICE', points: 2, type: 'show', device: 'BR-SW', command: 'show vlan brief', match: '^20\\s+DATA\\s[\\s\\S]*^120\\s+VOICE\\s' },
  { id: 'hq-voice-port', part: 'l2', title: 'HQ-SW Fa0/3 음성 VLAN 110', points: 2, type: 'show', device: 'HQ-SW', command: 'show interfaces fa0/3 switchport', match: '^Voice VLAN: 110\\b' },
  { id: 'br-voice-port', part: 'l2', title: 'BR-SW Fa0/2 음성 VLAN 120', points: 2, type: 'show', device: 'BR-SW', command: 'show interfaces fa0/2 switchport', match: '^Voice VLAN: 120\\b' },
  { id: 'hq-access', part: 'l2', title: 'HQ-SW Fa0/1·Fa0/5 데이터 VLAN 10 access', points: 2, type: 'vlan', device: 'HQ-SW', vlan: 10, ports: ['Fa0/1', 'Fa0/5'] },
  { id: 'hq-trunk', part: 'l2', title: 'HQ-SW Gi0/1 트렁크', points: 1, type: 'trunk', device: 'HQ-SW', port: 'Gi0/1' },
  { id: 'br-trunk', part: 'l2', title: 'BR-SW Gi0/1 트렁크', points: 1, type: 'trunk', device: 'BR-SW', port: 'Gi0/1' },
  { id: 'hq-poe', part: 'l2', title: 'HQ-SW Fa0/24 PoE 공급 안 함', points: 2, type: 'config', device: 'HQ-SW', match: ifLine('FastEthernet0/24', 'power inline never') },
  { id: 'br-poe', part: 'l2', title: 'BR-SW Fa0/24 PoE 공급 안 함', points: 1, type: 'config', device: 'BR-SW', match: ifLine('FastEthernet0/24', 'power inline never') },
  { id: 'hq-autoqos', part: 'l2', title: 'HQ-SW 전화 포트 auto qos voip cisco-phone', points: 2, type: 'config', device: 'HQ-SW', match: ifLine('FastEthernet0/1', 'auto qos voip cisco-phone') },
  { id: 'br-autoqos', part: 'l2', title: 'BR-SW 전화 포트 auto qos voip cisco-phone', points: 1, type: 'config', device: 'BR-SW', match: ifLine('FastEthernet0/1', 'auto qos voip cisco-phone') },
  // 2. 라우터 주소·DHCP·라우팅
  { id: 'hq-sub', part: 'addr', title: 'HQ-CME 하위 인터페이스 .10·.110', points: 2, type: 'show', device: 'HQ-CME', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0\\.10', '192.168.10.1'), brief('GigabitEthernet0/0\\.110', '192.168.110.1')) },
  { id: 'br-sub', part: 'addr', title: 'BR-CME 하위 인터페이스 .20·.120', points: 2, type: 'show', device: 'BR-CME', command: 'show ip interface brief', match: all(brief('GigabitEthernet0/0\\.20', '192.168.20.1'), brief('GigabitEthernet0/0\\.120', '192.168.120.1')) },
  { id: 'clock', part: 'addr', title: 'HQ-CME Se0/1/0(DCE) clock rate 2000000', points: 1, type: 'config', device: 'HQ-CME', match: ifLine('Serial0/1/0', 'clock rate 2000000') },
  { id: 'hq-opt150', part: 'addr', title: 'HQ-CME 음성 풀 옵션 150', points: 2, type: 'config', device: 'HQ-CME', match: pool150('192.168.110.1') },
  { id: 'br-opt150', part: 'addr', title: 'BR-CME 음성 풀 옵션 150', points: 2, type: 'config', device: 'BR-CME', match: pool150('192.168.120.1') },
  { id: 'hq-excl', part: 'addr', title: 'HQ-CME 음성 대역 .1 ~ .10 제외', points: 1, type: 'config', device: 'HQ-CME', match: '^ip dhcp excluded-address 192\\.168\\.110\\.1 192\\.168\\.110\\.10$' },
  { id: 'br-excl', part: 'addr', title: 'BR-CME 데이터 대역 .1 ~ .10 제외', points: 1, type: 'config', device: 'BR-CME', match: '^ip dhcp excluded-address 192\\.168\\.20\\.1 192\\.168\\.20\\.10$' },
  { id: 'hq-p1-ip', part: 'addr', title: 'HQ-P1 음성 VLAN 주소', points: 2, type: 'hostIp', device: 'HQ-P1', dhcp: true, subnet: '192.168.110.0/24' },
  { id: 'br-p1-ip', part: 'addr', title: 'BR-P1 음성 VLAN 주소', points: 2, type: 'hostIp', device: 'BR-P1', dhcp: true, subnet: '192.168.120.0/24' },
  { id: 'hq-pc1-ip', part: 'addr', title: 'HQ-PC1(전화기 뒤) 데이터 VLAN 주소', points: 2, type: 'hostIp', device: 'HQ-PC1', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'br-pc1-ip', part: 'addr', title: 'BR-PC1(전화기 뒤) 데이터 VLAN 주소', points: 1, type: 'hostIp', device: 'BR-PC1', dhcp: true, subnet: '192.168.20.0/24' },
  { id: 'hq-pc2-ip', part: 'addr', title: 'HQ-PC2 데이터 VLAN 주소', points: 1, type: 'hostIp', device: 'HQ-PC2', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'hq-route', part: 'addr', title: 'HQ-CME에 지사 음성 대역 경로', points: 2, type: 'route', device: 'HQ-CME', prefix: '192.168.120.0/24' },
  { id: 'br-route', part: 'addr', title: 'BR-CME에 본사 데이터 대역 경로', points: 2, type: 'route', device: 'BR-CME', prefix: '192.168.10.0/24' },
  { id: 'pc-pc', part: 'addr', title: 'HQ-PC1 → BR-PC1', points: 2, type: 'ping', from: 'HQ-PC1', toHost: 'BR-PC1' },
  // 3. CUCME와 등록
  { id: 'hq-src', part: 'cme', title: 'HQ-CME SCCP 주소 192.168.110.1:2000', points: 2, type: 'config', device: 'HQ-CME', match: '^ ip source-address 192\\.168\\.110\\.1 port 2000$' },
  { id: 'br-src', part: 'cme', title: 'BR-CME SCCP 주소 192.168.120.1:2000', points: 1, type: 'config', device: 'BR-CME', match: '^ ip source-address 192\\.168\\.120\\.1 port 2000$' },
  { id: 'hq-max', part: 'cme', title: 'HQ-CME 전화 4대·내선 4개', points: 2, type: 'config', device: 'HQ-CME', match: all('^ max-ephones 4$', '^ max-dn 4$') },
  { id: 'br-max', part: 'cme', title: 'BR-CME 전화 2대·내선 2개', points: 1, type: 'config', device: 'BR-CME', match: all('^ max-ephones 2$', '^ max-dn 2$') },
  { id: 'hq-dn4', part: 'cme', title: 'HQ-CME ephone-dn 4 = 1004', points: 2, type: 'config', device: 'HQ-CME', match: '^ephone-dn\\s+4\\n number 1004$' },
  { id: 'br-dn2', part: 'cme', title: 'BR-CME ephone-dn 2 = 2002', points: 1, type: 'config', device: 'BR-CME', match: '^ephone-dn\\s+2\\n number 2002$' },
  { id: 'hq-p1', part: 'cme', title: 'HQ-P1 HQ-CME 등록(1001~1004)', points: 3, type: 'phone', device: 'HQ-P1', cme: 'HQ-CME', number: HQN },
  { id: 'hq-p2', part: 'cme', title: 'HQ-P2 HQ-CME 등록', points: 2, type: 'phone', device: 'HQ-P2', cme: 'HQ-CME', number: HQN },
  { id: 'hq-p3', part: 'cme', title: 'HQ-P3 HQ-CME 등록', points: 2, type: 'phone', device: 'HQ-P3', cme: 'HQ-CME', number: HQN },
  { id: 'br-p1', part: 'cme', title: 'BR-P1 BR-CME 등록(2001~2002)', points: 3, type: 'phone', device: 'BR-P1', cme: 'BR-CME', number: BRN },
  { id: 'br-p2', part: 'cme', title: 'BR-P2 BR-CME 등록', points: 2, type: 'phone', device: 'BR-P2', cme: 'BR-CME', number: BRN },
  { id: 'cipc', part: 'cme', title: 'HQ-PC2 소프트폰 HQ-CME 등록', points: 4, type: 'phone', device: 'HQ-PC2', cme: 'HQ-CME', number: HQN },
  // 4. 통화
  { id: 'hq-local', part: 'call', title: 'HQ-P1 → HQ-P2 (내선)', points: 3, type: 'call', from: 'HQ-P1', to: 'HQ-P2' },
  { id: 'br-local', part: 'call', title: 'BR-P1 → BR-P2 (내선)', points: 2, type: 'call', from: 'BR-P1', to: 'BR-P2' },
  { id: 'hq-br', part: 'call', title: 'HQ-P2 → BR-P1 (사이트 간)', points: 4, type: 'call', from: 'HQ-P2', to: 'BR-P1' },
  { id: 'br-hq', part: 'call', title: 'BR-P2 → HQ-P3 (사이트 간)', points: 4, type: 'call', from: 'BR-P2', to: 'HQ-P3' },
  { id: 'cipc-br', part: 'call', title: 'HQ-PC2 소프트폰 → BR-P2', points: 3, type: 'call', from: 'HQ-PC2', to: 'BR-P2' },
  { id: 'br-cipc', part: 'call', title: 'BR-P1 → HQ-PC2 소프트폰', points: 3, type: 'call', from: 'BR-P1', to: 'HQ-PC2' },
  { id: 'busy', part: 'call', title: 'HQ-P1과 HQ-P2가 통화 중일 때 HQ-P3 → HQ-P2는 통화 중', points: 1, type: 'call', from: 'HQ-P3', to: 'HQ-P2', expect: 'busy', busyWith: { from: 'HQ-P1', to: 'HQ-P2' } },
  { id: 'no-3xxx', part: 'call', title: '번호 계획 밖 3001은 연결되지 않음', points: 1, type: 'call', from: 'HQ-P1', number: '3001', expect: 'notfound' },
  // 5. dial-peer와 마감
  { id: 'hq-dp', part: 'fin', title: 'HQ-CME dial-peer 2... → 192.168.120.1', points: 2, type: 'config', device: 'HQ-CME', match: dialPeer('2\\.\\.\\.', '192.168.120.1') },
  { id: 'br-dp', part: 'fin', title: 'BR-CME dial-peer 1... → 192.168.110.1', points: 2, type: 'config', device: 'BR-CME', match: dialPeer('1\\.\\.\\.', '192.168.110.1') },
  { id: 'hq-codec', part: 'fin', title: 'HQ-CME dial-peer 코덱 g711ulaw', points: 1, type: 'config', device: 'HQ-CME', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? codec g711ulaw$' },
  { id: 'br-codec', part: 'fin', title: 'BR-CME dial-peer 코덱 g711ulaw', points: 1, type: 'config', device: 'BR-CME', match: '^dial-peer voice \\d+ voip\\n(?: .*\\n)*? codec g711ulaw$' },
  { id: 'hq-saved', part: 'fin', title: 'HQ-CME 설정 저장', points: 2, type: 'saved', device: 'HQ-CME' },
  { id: 'br-saved', part: 'fin', title: 'BR-CME 설정 저장', points: 1, type: 'saved', device: 'BR-CME' },
  { id: 'hqsw-saved', part: 'fin', title: 'HQ-SW 설정 저장', points: 1, type: 'saved', device: 'HQ-SW' },
  { id: 'brsw-saved', part: 'fin', title: 'BR-SW 설정 저장', points: 1, type: 'saved', device: 'BR-SW' },
];

export default {
  id: 'ne-e04-voip',
  title: 'NE E-04 — IP 전화 구축',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['음성 VLAN', 'PoE', 'auto qos voip', '라우터 하위 인터페이스', 'DHCP 옵션 150', 'CUCME', 'ephone-dn', 'auto assign', '소프트폰(CIPC)', 'OSPF 또는 정적 경로', 'dial-peer voice voip', 'codec'],
  task: `[과제 안내] 제한 시간 4시간. 본사와 지사에 IP 전화를 깔고 내선·사이트 간 통화를 연다. 이미 구성된 것: 호스트 이름, 두 라우터 사이 직렬 WAN 링크의 주소. 나머지 스위치·라우터 설정과 소프트폰 설정은 직접 한다. 전화기는 스위치의 PoE로 전원을 받는다. QoS는 설정만 채점하고 효과는 보지 않는다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ-CME | Gi0/0.10 | 192.168.10.1/24 | 본사 데이터 VLAN 10 |
| HQ-CME | Gi0/0.110 | 192.168.110.1/24 | 본사 음성 VLAN 110 |
| HQ-CME | Se0/1/0 (DCE) | 10.0.12.1/30 | BR-CME Se0/1/0 |
| BR-CME | Gi0/0.20 | 192.168.20.1/24 | 지사 데이터 VLAN 20 |
| BR-CME | Gi0/0.120 | 192.168.120.1/24 | 지사 음성 VLAN 120 |
| BR-CME | Se0/1/0 | 10.0.12.2/30 | HQ-CME Se0/1/0 |

| 사이트 | 스위치 포트 | 연결 | 비고 |
|---|---|---|---|
| 본사 | HQ-SW Fa0/1, Fa0/2, Fa0/3 | HQ-P1, HQ-P2, HQ-P3 | HQ-PC1은 HQ-P1의 PC 포트 뒤 |
| 본사 | HQ-SW Fa0/5 | HQ-PC2 | 소프트폰(CIPC)을 쓰는 PC |
| 본사 | HQ-SW Gi0/1 | HQ-CME Gi0/0 | |
| 지사 | BR-SW Fa0/1, Fa0/2 | BR-P1, BR-P2 | BR-PC1은 BR-P1의 PC 포트 뒤 |
| 지사 | BR-SW Gi0/1 | BR-CME Gi0/0 | |

[번호 계획]
| 사이트 | 내선 | 비고 |
|---|---|---|
| 본사 | 1001 ~ 1004 (ephone-dn 1 ~ 4) | 전화기 3대 + 소프트폰 1대 |
| 지사 | 2001 ~ 2002 (ephone-dn 1 ~ 2) | 전화기 2대 |

[요구사항]
1. 스위칭·PoE
   - HQ-SW에 VLAN 10 DATA, VLAN 110 VOICE를, BR-SW에 VLAN 20 DATA, VLAN 120 VOICE를 만든다.
   - 전화기 포트(HQ-SW Fa0/1-3, BR-SW Fa0/1-2)는 데이터 VLAN access, 음성 VLAN은 각 사이트의 음성 VLAN으로 한다. HQ-SW Fa0/5는 데이터 VLAN access로 한다.
   - 전화기 포트에는 전화기를 감지해 QoS 표시를 신뢰하는 자동 QoS(전화기용)를 켠다.
   - 두 스위치의 Fa0/24는 공용 포트이므로 PoE 전원을 공급하지 않는다. 전화기 포트의 PoE는 끄지 않는다.
   - 라우터 쪽 Gi0/1은 802.1Q 트렁크로 한다.
2. 라우터 주소·DHCP·라우팅
   - 주소표대로 하위 인터페이스를 만든다. DCE 쪽 직렬 인터페이스에 clock rate 2000000을 넣는다.
   - 각 라우터에 데이터 풀과 음성 풀을 만든다. 게이트웨이는 각 하위 인터페이스 주소이고, 음성 풀은 TFTP 서버(옵션 150)로 자기 음성 게이트웨이 주소를 준다. 네 대역 모두 .1 ~ .10은 나눠 주지 않는다. 풀을 고친 뒤에는 PC에서 ipconfig /renew로 주소를 다시 받는다.
   - 두 사이트의 네 대역이 서로 통하게 라우팅한다. OSPF(프로세스 1, 영역 0)와 정적 경로 중 하나를 고른다.
3. CUCME
   - 각 라우터에서 telephony-service를 켠다. 전화기 수와 내선 수는 번호 계획에 맞춰 정확히 제한한다(본사 4·4, 지사 2·2). SCCP 주소는 음성 게이트웨이 주소, 포트 2000이다.
   - 번호 계획대로 ephone-dn을 만들고, 내선을 전화기에 자동으로 붙인다.
   - HQ-PC2에서 소프트폰을 켜고 TFTP 서버를 192.168.110.1로 넣는다. 소프트폰도 본사 내선 하나를 받아야 한다.
4. 사이트 간 통화
   - HQ-CME는 2로 시작하는 네 자리 번호를 BR-CME 음성 게이트웨이(192.168.120.1)로, BR-CME는 1로 시작하는 네 자리 번호를 HQ-CME 음성 게이트웨이(192.168.110.1)로 보낸다. 두 dial-peer 모두 코덱은 G.711 μ-law로 한다.
   - 번호 계획 밖의 번호(예: 3001)는 연결되지 않아야 한다.
5. 마감: 네 장비(HQ-CME, BR-CME, HQ-SW, BR-SW)의 설정을 저장한다. 전화기가 모두 등록된 뒤에 저장한다.

[확인]
- show interfaces fa0/1 switchport, show power inline, show cdp neighbors
- show ip dhcp binding, show ephone registered, show telephony-service
- show dial-peer voice summary, show ip route
- 전화기 창에서 같은 사이트·다른 사이트 번호로 걸어 "연결됨"이 나오는지, 통화 중인 전화기로 걸면 "통화 중"이 나오는지 본다(두 전화기를 연결해 둔 채 세 번째 전화기로 건다).

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('router', 'HQ-CME', 300, 80);
    L.dev('router', 'BR-CME', 760, 80);
    L.dev('switch', 'HQ-SW', 300, 260);
    L.dev('switch', 'BR-SW', 760, 260);
    L.dev('phone', 'HQ-P1', 100, 430);
    L.dev('phone', 'HQ-P2', 240, 430);
    L.dev('phone', 'HQ-P3', 380, 430);
    L.dev('pc', 'HQ-PC1', 100, 590);
    L.dev('pc', 'HQ-PC2', 500, 430);
    L.dev('phone', 'BR-P1', 680, 430);
    L.dev('phone', 'BR-P2', 840, 430);
    L.dev('pc', 'BR-PC1', 680, 590);
    L.link('HQ-CME', 'Se0/1/0', 'BR-CME', 'Se0/1/0');
    L.link('HQ-CME', 'Gi0/0', 'HQ-SW', 'Gi0/1');
    L.link('BR-CME', 'Gi0/0', 'BR-SW', 'Gi0/1');
    L.link('HQ-P1', 'Switch', 'HQ-SW', 'Fa0/1');
    L.link('HQ-P2', 'Switch', 'HQ-SW', 'Fa0/2');
    L.link('HQ-P3', 'Switch', 'HQ-SW', 'Fa0/3');
    L.link('HQ-PC1', 'Fa0', 'HQ-P1', 'PC');
    L.link('HQ-PC2', 'Fa0', 'HQ-SW', 'Fa0/5');
    L.link('BR-P1', 'Switch', 'BR-SW', 'Fa0/1');
    L.link('BR-P2', 'Switch', 'BR-SW', 'Fa0/2');
    L.link('BR-PC1', 'Fa0', 'BR-P1', 'PC');
    L.cfg('HQ-CME', `hostname HQ-CME
      interface Serial0/1/0
      ip address 10.0.12.1 255.255.255.252
      no shutdown`);
    L.cfg('BR-CME', `hostname BR-CME
      interface Serial0/1/0
      ip address 10.0.12.2 255.255.255.252
      no shutdown`);
    L.cfg('HQ-SW', 'hostname HQ-SW');
    L.cfg('BR-SW', 'hostname BR-SW');
    for (const p of ['HQ-PC1', 'HQ-PC2', 'BR-PC1']) L.host(p, { dhcp: true });
  },
  checks,
  solution: {
    config: {
      'HQ-SW': `vlan 10
        name DATA
        vlan 110
        name VOICE
        interface GigabitEthernet0/1
        switchport mode trunk
        interface range FastEthernet0/1 - 3
        switchport mode access
        switchport access vlan 10
        switchport voice vlan 110
        auto qos voip cisco-phone
        interface FastEthernet0/5
        switchport mode access
        switchport access vlan 10
        interface FastEthernet0/24
        power inline never
        do write memory`,
      'BR-SW': `vlan 20
        name DATA
        vlan 120
        name VOICE
        interface GigabitEthernet0/1
        switchport mode trunk
        interface range FastEthernet0/1 - 2
        switchport mode access
        switchport access vlan 20
        switchport voice vlan 120
        auto qos voip cisco-phone
        interface FastEthernet0/24
        power inline never
        do write memory`,
      'HQ-CME': `interface Serial0/1/0
        clock rate 2000000
        interface GigabitEthernet0/0
        no shutdown
        interface GigabitEthernet0/0.10
        encapsulation dot1Q 10
        ip address 192.168.10.1 255.255.255.0
        interface GigabitEthernet0/0.110
        encapsulation dot1Q 110
        ip address 192.168.110.1 255.255.255.0
        ip dhcp excluded-address 192.168.10.1 192.168.10.10
        ip dhcp excluded-address 192.168.110.1 192.168.110.10
        ip dhcp pool HQ-DATA
        network 192.168.10.0 255.255.255.0
        default-router 192.168.10.1
        ip dhcp pool HQ-VOICE
        network 192.168.110.0 255.255.255.0
        default-router 192.168.110.1
        option 150 ip 192.168.110.1
        router ospf 1
        network 10.0.12.0 0.0.0.3 area 0
        network 192.168.10.0 0.0.0.255 area 0
        network 192.168.110.0 0.0.0.255 area 0
        telephony-service
        max-ephones 4
        max-dn 4
        ip source-address 192.168.110.1 port 2000
        auto assign 1 to 4
        create cnf-files
        ephone-dn 1
        number 1001
        ephone-dn 2
        number 1002
        ephone-dn 3
        number 1003
        ephone-dn 4
        number 1004
        dial-peer voice 20 voip
        destination-pattern 2...
        session target ipv4:192.168.120.1
        codec g711ulaw`,
      'BR-CME': `interface GigabitEthernet0/0
        no shutdown
        interface GigabitEthernet0/0.20
        encapsulation dot1Q 20
        ip address 192.168.20.1 255.255.255.0
        interface GigabitEthernet0/0.120
        encapsulation dot1Q 120
        ip address 192.168.120.1 255.255.255.0
        ip dhcp excluded-address 192.168.20.1 192.168.20.10
        ip dhcp excluded-address 192.168.120.1 192.168.120.10
        ip dhcp pool BR-DATA
        network 192.168.20.0 255.255.255.0
        default-router 192.168.20.1
        ip dhcp pool BR-VOICE
        network 192.168.120.0 255.255.255.0
        default-router 192.168.120.1
        option 150 ip 192.168.120.1
        router ospf 1
        network 10.0.12.0 0.0.0.3 area 0
        network 192.168.20.0 0.0.0.255 area 0
        network 192.168.120.0 0.0.0.255 area 0
        telephony-service
        max-ephones 2
        max-dn 2
        ip source-address 192.168.120.1 port 2000
        auto assign 1 to 2
        create cnf-files
        ephone-dn 1
        number 2001
        ephone-dn 2
        number 2002
        dial-peer voice 10 voip
        destination-pattern 1...
        session target ipv4:192.168.110.1
        codec g711ulaw`,
    },
    // PC는 풀에 default-router가 들어가기 전에 임대를 받았으므로 다시 받는다(ipconfig /renew)
    hosts: { 'HQ-PC1': { dhcp: true }, 'BR-PC1': { dhcp: true }, 'HQ-PC2': { dhcp: true, cipc: { tftp: '192.168.110.1' } } },
    steps: [
      { device: 'HQ-CME', exec: ['write memory'] },
      { device: 'BR-CME', exec: ['write memory'] },
    ],
  },
};

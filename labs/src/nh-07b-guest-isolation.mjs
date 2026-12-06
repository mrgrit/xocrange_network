// NH 7-2: 손님 무선(VLAN 40)을 사내망과 분리 — R1 서브인터페이스 Gi0/0.40에 들어오는 방향 이름 ACL GUEST-IN
// 연결 실습: 시작 = na-08b-wlc-enterprise 정답 상태(WLC1·LAP 조인, NURI-STAFF/NURI-GUEST 연결) + SRV·WEB 웹 서비스 켬.
// 엔진 메모: 무선 클라이언트 격리(같은 SSID 안의 단말끼리 차단)는 엔진에 없어 다루지 않는다.
import base from './na-08b-wlc-enterprise.mjs';
import { applySolution } from '../../tools/lab-kit.mjs';
import { ifLine } from '../lib/util.mjs';

export default {
  id: 'nh-07b-guest-isolation',
  title: 'NH 7-2 — 손님 무선 격리',
  track: 'NH 보안',
  level: 2,
  minutes: 35,
  topics: ['손님망 분리', '확장 이름 ACL', '서브인터페이스 ACL', 'DHCP 허용', '통과·차단 시험', 'WLC 관리 주소 보호'],
  task: `[상황] 보안 감사 보고서의 지적 17번. 본사 손님 무선 NURI-GUEST(VLAN 40)에 붙은 노트북에서 사내 서버 SRV의 웹 페이지와 무선 컨트롤러 WLC1의 관리 주소에 접속된다. 손님 무선은 인터넷 웹만 쓰면 된다. NA 8장 2절(na-08b)에서 만든 무선망이 그대로 동작하는 상태에서 시작한다.
라우터 R1이 VLAN 40의 게이트웨이(서브인터페이스 Gi0/0.40)이자 DHCP 서버다. WLC1, AP, 서버, 노트북 설정은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R1 | Gi0/0.10 | 10.20.10.1/24 | 직원 무선(VLAN 10) |
| R1 | Gi0/0.40 | 10.20.40.1/24 | 손님 무선(VLAN 40), DHCP 풀 GUEST |
| R1 | Gi0/0.99 / Gi0/0.100 | 10.20.99.1/24, 10.20.100.1/24 | 관리(AP), 서버 |
| R1 | Gi0/1 | 203.0.113.1/24 | 외부망 |
| SRV | | 10.20.100.10 | 사내 서버(RADIUS, 사내 웹) |
| WLC1 | 관리 인터페이스 | 10.20.100.5 | 무선 컨트롤러 |
| WEB | | 203.0.113.80 | 인터넷 웹 서버 |
| GUEST-1 | 무선 NURI-GUEST | DHCP (10.20.40.0/24) | 손님 노트북 |
| STAFF-1, STAFF-2 | 무선 NURI-STAFF | DHCP (10.20.10.0/24) | 직원 노트북 |

[과제]
1. R1에서 show ip interface GigabitEthernet0/0.40으로 지금 걸린 ACL이 없는지 확인하고, GUEST-1에서 SRV·WLC1·WEB로 시험해 현재 상태를 기록한다.
2. 확장 이름 ACL GUEST-IN을 만든다. 다음 순서를 지킨다.
   - 손님 단말이 주소를 받을 수 있게 DHCP(서버 쪽 포트 bootps)를 허용한다.
   - 이름 풀이를 위해 DNS(UDP 53)를 허용한다.
   - 본사 사내 대역 10.20.0.0/16(서버·관리 대역 포함)으로 가는 나머지 IP는 모두 막는다.
   - 그 밖의 목적지로 가는 웹(TCP 80, 443)만 허용한다. 나머지는 ACL 끝의 암묵적 deny에 맡긴다.
3. GUEST-IN을 Gi0/0.40에 들어오는 방향으로 건다.
4. GUEST-1에서 ipconfig /renew로 주소를 다시 받고(DHCP가 막히지 않았는지), 손님·직원 노트북에서 통과·차단 시험을 한다.

[확인]
- show access-lists GUEST-IN(적중 수), show ip interface GigabitEthernet0/0.40
- GUEST-1: ping 10.20.100.10(차단), telnet 10.20.100.10 80(차단), ping 10.20.100.5(차단), telnet 203.0.113.80 80(통과)
- STAFF-2: ping 10.20.100.10(통과), telnet 10.20.100.10 80(통과)`,
  build(L) {
    base.build(L);
    applySolution(L.net, base.solution);
    L.server('SRV', { http: true });
    L.server('WEB', { http: true });
  },
  checks: [
    { id: 'g-srv', title: 'GUEST-1 → SRV ping(차단)', points: 2, type: 'ping', from: 'GUEST-1', to: '10.20.100.10', expect: false },
    { id: 'g-srv-web', title: 'GUEST-1 → SRV 사내 웹(차단)', points: 2, type: 'tcp', from: 'GUEST-1', to: '10.20.100.10', port: 80, expect: false },
    { id: 'g-wlc', title: 'GUEST-1 → WLC1 관리 주소(차단)', points: 2, type: 'ping', from: 'GUEST-1', to: '10.20.100.5', expect: false },
    { id: 'g-gw', title: 'GUEST-1 → 다른 VLAN 게이트웨이 10.20.10.1(차단)', points: 1, type: 'ping', from: 'GUEST-1', to: '10.20.10.1', expect: false },
    { id: 'g-web', title: 'GUEST-1 → 인터넷 웹(통과)', points: 3, type: 'tcp', from: 'GUEST-1', to: '203.0.113.80', port: 80 },
    { id: 'g-ip', title: 'GUEST-1 DHCP 주소 유지(10.20.40.0/24)', points: 2, type: 'hostIp', device: 'GUEST-1', dhcp: true, subnet: '10.20.40.0/24' },
    // DHCP DISCOVER meets GUEST-IN on Gi0/0.40: without the bootps line a renewed lease fails
    { id: 'g-renew', title: 'GUEST-1 ipconfig /renew 뒤에도 DHCP 주소를 받음(bootps 허용)', points: 2, type: 'failover', fault: [{ device: 'GUEST-1', exec: ['ipconfig /release', 'ipconfig /renew'] }], checks: [{ id: 'g-renew-ip', type: 'hostIp', device: 'GUEST-1', dhcp: true, subnet: '10.20.40.0/24' }] },
    { id: 'g-assoc', title: 'GUEST-1 NURI-GUEST 연결 유지', points: 1, type: 'wireless', device: 'GUEST-1', ssid: 'NURI-GUEST' },
    { id: 's-srv', title: 'STAFF-2 → SRV ping(통과)', points: 1, type: 'ping', from: 'STAFF-2', to: '10.20.100.10' },
    { id: 's-srv-web', title: 'STAFF-2 → SRV 사내 웹(통과)', points: 1, type: 'tcp', from: 'STAFF-2', to: '10.20.100.10', port: 80 },
    { id: 'applied', title: 'Gi0/0.40에 GUEST-IN in', points: 1, type: 'config', device: 'R1', match: ifLine('GigabitEthernet0/0.40', 'ip access-group GUEST-IN in') },
    { id: 'dns', title: 'GUEST-IN에 DNS 허용', points: 1, type: 'config', device: 'R1', match: '^ip access-list extended GUEST-IN\\n(?: .*\\n)*? permit udp any (?:any|host \\S+|\\S+ \\S+) eq (?:domain|53)$' },
  ],
  solution: {
    config: {
      R1: `ip access-list extended GUEST-IN
        permit udp any any eq bootps
        permit udp any any eq domain
        deny ip any 10.20.0.0 0.0.255.255
        permit tcp any any eq www
        permit tcp any any eq 443
        exit
        interface GigabitEthernet0/0.40
        ip access-group GUEST-IN in`,
    },
    // ipconfig /renew
    hosts: { 'GUEST-1': { dhcp: true } },
  },
};

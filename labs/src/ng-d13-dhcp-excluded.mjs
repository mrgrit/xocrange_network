// NG D-13: DHCP 제외 범위 누락으로 주소 충돌 — 드릴. 시작 = nb-04a-dhcp 정답 상태 + 변형(고정 주소 프린터 PRN-A 10.20.10.2, SW-A Fa0/3)
//   + 고장 하나(GW 제외 범위 삭제, 임대 기록 초기화) + 1층 PC 재요청.
// 추가 검사 prn-web: PC-B1 → 10.20.10.2:80(프린터 웹 관리 화면). PC-A1이 같은 주소를 받으면 ARP가 PC-A1로 풀려 거부된다.
// 엔진 차이: IOS DHCP 서버의 사전 ping 확인과 show ip dhcp conflict가 없어 충돌이 그대로 생긴다(src/engine/forward.js allocRouter).
import base from './nb-04a-dhcp.mjs';
import { drill } from '../../tools/lab-kit.mjs';
import { DHCP_DESIGN } from './ng-d12-dhcp-relay.mjs';

export default drill(base, {
  id: 'ng-d13-dhcp-excluded',
  title: 'NG D-13 — DHCP 제외 범위 누락으로 주소 충돌',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 25,
  topics: ['장애 처리', 'DHCP excluded-address', '주소 중복', 'show ip arp', 'show ip dhcp binding', 'clear ip dhcp binding', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D13(신고: 1층 영업팀). "2층에서 1층 프린터 PRN-A 웹 관리 화면이 안 열린다. 그런데 ping 10.20.10.2는 된다. 어제 GW의 DHCP 설정을 정리하고 임대 기록을 지웠다."

${DHCP_DESIGN}
| PRN-A | SW-A Fa0/3 | 10.20.10.2/24 고정, GW 10.20.10.1 | 1층 프린터, 웹 관리 화면(HTTP) |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다. 잘못 나간 임대는 정리하고 영향받은 PC가 주소를 다시 받게 한다. 첫 임대 주소는 설계대로 10.20.10.21이어야 한다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-B1: ping 10.20.10.2, 웹 브라우저 또는 curl로 http://10.20.10.2
- GW: show ip arp, show ip dhcp binding, show ip dhcp pool, show running-config
- PC-A1, PC-A2: ipconfig /all`,
  extra(L) {
    L.dev('server', 'PRN-A', 380, 680);
    L.link('PRN-A', 'Fa0', 'SW-A', 'Fa0/3');
    L.host('PRN-A', { ip: '10.20.10.2/24', gw: '10.20.10.1', dns: '10.20.100.5' });
  },
  inject: [
    { device: 'GW', config: 'no ip dhcp excluded-address 10.20.10.1 10.20.10.20' },
    { device: 'GW', exec: ['clear ip dhcp binding *'] },
    { device: 'PC-A1', exec: ['ipconfig /release', 'ipconfig /renew'] },
    { device: 'PC-A2', exec: ['ipconfig /release', 'ipconfig /renew'] },
  ],
  fix: {
    config: { GW: 'ip dhcp excluded-address 10.20.10.1 10.20.10.20' },
    steps: [
      { device: 'GW', exec: ['clear ip dhcp binding *'] },
      { device: 'PC-A1', exec: ['ipconfig /release', 'ipconfig /renew'] },
      { device: 'PC-A2', exec: ['ipconfig /release', 'ipconfig /renew'] },
    ],
  },
  checks: [
    ...base.checks,
    { id: 'prn-web', title: 'PC-B1 → PRN-A 웹 관리 화면(10.20.10.2:80)', points: 2, type: 'tcp', from: 'PC-B1', to: '10.20.10.2', port: 80 },
  ],
});

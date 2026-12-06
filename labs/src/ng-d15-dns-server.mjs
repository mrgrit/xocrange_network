// NG D-15: DHCP의 DNS 서버 주소 오류 — 드릴. 시작 = nb-04a-dhcp 정답 상태 + 고장 하나(GW 풀 FLOOR1 dns-server 10.20.100.6) + 1층 PC 재요청.
// 추가 검사 a1-name: PC-A1에서 사내 이름 ping이 10.20.100.5로 풀림.
import base from './nb-04a-dhcp.mjs';
import { drill } from '../../tools/lab-kit.mjs';
import { DHCP_DESIGN } from './ng-d12-dhcp-relay.mjs';

export default drill(base, {
  id: 'ng-d15-dns-server',
  title: 'NG D-15 — DHCP의 DNS 서버 주소 오류',
  track: 'NG 장애 처리',
  level: 1,
  minutes: 15,
  topics: ['장애 처리', 'DHCP 옵션', 'dns-server', 'nslookup', 'ipconfig /all', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D15(신고: 1층 영업팀). "1층에서 사내 포털(intra.nurimarket.example)이 안 열린다. 2층은 된다. 1층 PC의 인터넷 설정은 건드리지 않았다."

${DHCP_DESIGN}

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다. 고친 뒤 영향받은 PC는 주소를 다시 받게 한다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-A1: ping intra.nurimarket.example, ping 10.20.100.5, ipconfig /all, nslookup intra.nurimarket.example
- PC-B1: nslookup intra.nurimarket.example
- GW: show ip dhcp pool, show running-config`,
  inject: [
    { device: 'GW', config: 'ip dhcp pool FLOOR1\n no dns-server 10.20.100.5\n dns-server 10.20.100.6' },
    { device: 'PC-A1', exec: ['ipconfig /renew'] },
    { device: 'PC-A2', exec: ['ipconfig /renew'] },
  ],
  fix: {
    config: { GW: 'ip dhcp pool FLOOR1\n no dns-server 10.20.100.6\n dns-server 10.20.100.5' },
    steps: [
      { device: 'PC-A1', exec: ['ipconfig /renew'] },
      { device: 'PC-A2', exec: ['ipconfig /renew'] },
    ],
  },
  checks: [
    ...base.checks,
    { id: 'a1-name', title: 'PC-A1 → intra.nurimarket.example 이름 풀이', points: 2, type: 'show', device: 'PC-A1', command: 'ping intra.nurimarket.example', match: 'Reply from 10\\.20\\.100\\.5:' },
  ],
});

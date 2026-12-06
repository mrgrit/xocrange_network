// NG D-12: DHCP 릴레이 누락 — 드릴. 시작 = nb-04a-dhcp 정답 상태 + 고장 하나(GW Gi0/1 ip helper-address 삭제) + 2층 PC 재요청.
import base from './nb-04a-dhcp.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export const DHCP_DESIGN = `[설계] 1층 영업 LAN(LAN-A, VLAN 10)은 라우터 GW가 풀 FLOOR1로 직접 주소를 나눠 준다(10.20.10.1~20은 장비용으로 남김). 2층 개발 LAN(LAN-B, VLAN 20)은 서버 대역의 SRV가 풀 FLOOR2(10.20.20.100부터)로 나눠 주고, GW가 LAN-B의 DHCP 요청을 SRV로 중계한다. 모든 PC의 DNS 서버는 SRV(10.20.100.5)이고, 사내 이름 intra.nurimarket.example은 10.20.100.5다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| GW | Gi0/0 | 10.20.10.1/24 | LAN-A (1층, SW-A) |
| GW | Gi0/1 | 10.20.20.1/24 | LAN-B (2층, SW-B) |
| GW | Gi0/2 | 10.20.100.1/24 | 서버 대역 |
| SRV | Fa0 | 10.20.100.5/24, GW 10.20.100.1 | DHCP·DNS 서버 |
| PC-A1, PC-A2 | | DHCP | LAN-A |
| PC-B1, PC-B2 | | DHCP | LAN-B |`;

export default drill(base, {
  id: 'ng-d12-dhcp-relay',
  title: 'NG D-12 — DHCP 릴레이 누락',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'DHCP 릴레이', 'ip helper-address', 'APIPA(169.254)', 'ipconfig /all', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D12(신고: 2층 개발팀). "2층 PC들이 오늘 아침 켜자마자 네트워크가 안 된다. 1층은 정상이다. 어제 GW 인터페이스 설명을 정리했다."

${DHCP_DESIGN}

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다. 고친 뒤 영향받은 PC는 주소를 다시 받게 한다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-B1, PC-B2: ipconfig /all, ping intra.nurimarket.example
- GW: show ip interface GigabitEthernet0/1, show running-config, show ip dhcp binding`,
  inject: [
    { device: 'GW', config: 'interface GigabitEthernet0/1\n no ip helper-address 10.20.100.5' },
    { device: 'PC-B1', exec: ['ipconfig /release', 'ipconfig /renew'] },
    { device: 'PC-B2', exec: ['ipconfig /release', 'ipconfig /renew'] },
  ],
  fix: {
    config: { GW: 'interface GigabitEthernet0/1\n ip helper-address 10.20.100.5' },
    steps: [
      { device: 'PC-B1', exec: ['ipconfig /renew'] },
      { device: 'PC-B2', exec: ['ipconfig /renew'] },
    ],
  },
});

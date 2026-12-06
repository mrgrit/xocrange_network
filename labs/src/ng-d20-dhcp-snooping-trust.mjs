// NG D-20: DHCP 스누핑 trust 누락 — 드릴. 시작 = nh-03a-dhcp-snooping-dai 정답 상태 + 고장 하나(CLASS-SW Gi0/1 snooping trust 삭제) + PC 재요청.
// 스누핑 바인딩은 저장되지 않는다: 랩 파일을 불러오면 바인딩이 비어 binding 검사도 실패한 채로 시작한다(티켓에서 말한
// "남아 있는 예전 바인딩"은 보이지 않는다). 고장 자체는 설정이라 불러온 뒤에도 그대로 재현된다.
import base from './nh-03a-dhcp-snooping-dai.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d20-dhcp-snooping-trust',
  title: 'NG D-20 — DHCP 스누핑 trust 누락',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 25,
  topics: ['장애 처리', 'DHCP snooping', '신뢰/비신뢰 포트', 'DAI', 'show ip dhcp snooping', 'show logging', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D20(신고: 교육 담당자). "교육실 PC들이 오늘 아침 주소를 못 받는다. 지난달 불법 공유기 사건 뒤로 보안 설정을 했는데, 어제 스위치 업링크 포트를 교체 작업하며 설정을 다시 넣었다." 불법 공유기 ROGUE는 아직 교육실 포트에 꽂혀 있다.

[설계] 교육실은 영업 VLAN 10(10.20.10.0/24)을 같이 쓴다. 정상 DHCP 서버는 게이트웨이 라우터 EDU-GW(풀 SALES)다. CLASS-SW는 VLAN 10에 DHCP 스누핑과 DAI를 켜고, 정상 서버로 가는 업링크 Gi0/1만 신뢰 포트로 둔다. EDU-GW는 Gi0/0에서 릴레이 정보(옵션 82)를 신뢰한다. 고정 주소 NVR은 ARP ACL NVR-STATIC으로 허용한다.
| 장비 | CLASS-SW 포트 | 주소 |
|---|---|---|
| EDU-GW Gi0/0 | Gi0/1 (업링크) | 10.20.10.1 (DHCP 서버, 풀 SALES) |
| PC-01, PC-02, PC-03 | Fa0/1, Fa0/2, Fa0/3 | DHCP |
| ROGUE | Fa0/7 | 불법 DHCP 서버 (건드리지 말 것) |
| NVR (CCTV 녹화기) | Fa0/12 | 10.20.10.50 고정, MAC 0032.7D62.2401 |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 스누핑·DAI를 끄지 않는다. 고친 뒤 PC-01~03이 주소를 다시 받게 한다.
4. 증상이 사라졌는지, 스누핑 바인딩에 세 PC가 올라왔는지 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-01~03: ipconfig, ping 10.20.10.1
- CLASS-SW: show logging, show ip dhcp snooping, show ip dhcp snooping binding, show ip arp inspection vlan 10`,
  inject: [
    { device: 'CLASS-SW', config: 'interface GigabitEthernet0/1\n no ip dhcp snooping trust' },
    { device: 'PC-01', exec: ['ipconfig /release', 'ipconfig /renew'] },
    { device: 'PC-02', exec: ['ipconfig /release', 'ipconfig /renew'] },
    { device: 'PC-03', exec: ['ipconfig /release', 'ipconfig /renew'] },
  ],
  fix: {
    config: { 'CLASS-SW': 'interface GigabitEthernet0/1\n ip dhcp snooping trust' },
    steps: [
      { device: 'PC-01', exec: ['ipconfig /renew'] },
      { device: 'PC-02', exec: ['ipconfig /renew'] },
      { device: 'PC-03', exec: ['ipconfig /renew'] },
    ],
  },
});

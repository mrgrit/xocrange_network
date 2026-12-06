// NG D-16: GRE 터널 목적지 오류 — 드릴. 시작 = nb-08a-ppp-chap-gre 정답 상태 + 고장 하나(BR Tunnel0 tunnel destination).
import base from './nb-08a-ppp-chap-gre.mjs';
import { drill } from '../../tools/lab-kit.mjs';

export default drill(base, {
  id: 'ng-d16-gre-tunnel',
  title: 'NG D-16 — GRE 터널 목적지 오류',
  track: 'NG 장애 처리',
  level: 2,
  minutes: 20,
  topics: ['장애 처리', 'GRE 터널', 'tunnel source/destination', 'show interfaces tunnel', '장애 보고서'],
  task: `[상황] 운영 티켓 INC-D16(신고: 부산 물류센터). "부산 PC가 본사 PC에 닿지 않는다. 부산 인터넷은 된다. 어제 부산 라우터 BR을 교체하고 설정을 옮겼다." 두 라우터의 터널 인터페이스는 up/up으로 보인다.

[설계] 본사 HQ는 ISP1과 PPP·CHAP 직렬 회선으로, 부산 BR은 이더넷으로 ISP에 붙는다. 두 사설 LAN은 HQ–BR 사이 GRE 터널(Tunnel0, 출발지·목적지 = 양쪽 공인 주소)로 잇고, 상대 LAN 경로의 다음 홉은 터널 건너편 주소다. ISP에는 사설망 경로를 넣지 않는다.
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| HQ | Gi0/0 | 10.20.10.1/24 | 본사 영업 LAN (PC-HQ 10.20.10.10) |
| HQ | Se0/1/0 | 203.0.113.2/30 | ISP 쪽 직렬, 공인 주소 |
| BR | Gi0/1 | 10.30.10.1/24 | 부산 영업 LAN (PC-BR 10.30.10.10) |
| BR | Gi0/0 | 203.0.113.6/30 | ISP 쪽, 공인 주소 |
| ISP | Se0/1/0 / Gi0/0 | 203.0.113.1/30 / 203.0.113.5/30 | |
| HQ / BR | Tunnel0 | 10.255.0.1/30 / 10.255.0.2/30 | GRE |

[과제]
1. 티켓의 증상을 직접 재현해 확인한다.
2. 확인 명령으로 가설을 하나씩 버리거나 남기며 원인을 찾는다. 원인은 한 곳이다.
3. 위 설계를 기준으로 원인이 된 설정만 고친다. 설계와 맞는 다른 설정은 바꾸지 않는다.
4. 증상이 사라졌는지 다시 확인하고 설정을 저장한다. 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남긴다.

[확인]
- PC-BR → PC-HQ ping, HQ: ping 10.255.0.2
- HQ, BR: show ip interface brief, show interfaces Tunnel0, show ip route`,
  inject: [{ device: 'BR', config: 'interface Tunnel0\n tunnel destination 203.0.113.20' }],
  fix: { config: { BR: 'interface Tunnel0\n tunnel destination 203.0.113.2' } },
});

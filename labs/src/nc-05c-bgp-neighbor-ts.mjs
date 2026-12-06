// NC 5-3: BGP 이웃이 안 붙을 때(고장 진단 랩)
// 시작 상태 = nc-05b 정답 + 주입한 고장(지문에는 쓰지 않음):
// HQ-R2의 ISP2 이웃 remote-as 64520, 같은 이웃이 관리상 shutdown, 같은 이웃에 새 계약의 MD5 비밀번호 누락
// (ISP2 쪽에만 password가 있음), iBGP 두 쪽 모두 update-source 누락.
// update-source는 한쪽에만 있어도 그쪽이 루프백에서 TCP를 열어 세션이 생기므로(실제 IOS와 같음) 두 쪽에서 모두 뺐다.
// 고치는 순서에 따라 ISP2 이웃 줄이 Idle (Admin) → Active(비밀번호) → Idle(remote-as) → 숫자로 바뀐다.
import { drill } from '../../tools/lab-kit.mjs';
import base from './nc-05b-dual-isp.mjs';

export default drill(base, {
  id: 'nc-05c-bgp-neighbor-ts',
  title: 'NC 5-3 — BGP 이웃이 안 붙을 때',
  level: 3,
  minutes: 35,
  topics: ['BGP 이웃 상태', 'Idle', 'Active', 'Established', 'remote-as', 'update-source', 'neighbor password', 'neighbor shutdown', '장애 기록'],
  task: `[티켓] "ISP2 회선 공사(회선 계약 변경) 뒤 HQ-R2의 BGP 세션 두 개가 올라오지 않음. 작업자가 공사 중 세션을 잠시 내려 두었다고 함. 본사 두 경계 라우터 사이 iBGP도 공사 중 설정을 정리한 뒤로 올라오지 않음. ISP2 담당자는 자기 쪽 설정이 계약서대로라고 확인함. ISP2 경로(198.51.100.128/25)가 본사 BGP 표에서 사라짐."

[상황] 실습 5-2에서 구성한 두 ISP 연결이다. 새 회선 계약서에 적힌 ISP2 쪽 값은 다음과 같다: ISP2 AS 64502, ISP2 주소 198.51.100.9, 누리마켓 쪽 주소 198.51.100.10, BGP 세션 MD5 비밀번호 NuriIsp2Key. 본사 두 경계 라우터 사이 iBGP는 Lo0 주소(10.0.20.1, 10.0.20.4)로 맺고 두 라우터 모두 Lo0을 출발 주소로 쓰는 것이 회사 기준이다. ISP1·ISP2·INET은 수정하지 않는다.

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| HQ-R1 | Lo0 / Gi0/0 (ISP1) / Gi0/1 (HQ-D1) | 10.0.20.1/32, 203.0.113.2/30, 10.255.0.1/30 |
| HQ-R2 | Lo0 / Gi0/0 (ISP2) / Gi0/1 (HQ-D1) | 10.0.20.4/32, 198.51.100.10/30, 10.255.0.5/30 |
| ISP1 (AS 64501) | Gi0/0 | 203.0.113.1/30 |
| ISP2 (AS 64502) | Gi0/0 | 198.51.100.9/30 |
| PUB / INET | 서버 | 192.0.2.10/28, 203.0.113.200/25 |

[과제]
1. HQ-R1·HQ-R2에서 show ip bgp summary로 수립되지 않은 이웃 줄(Idle, Idle (Admin), Active)을 찾아 증상을 기록한다.
2. 이웃마다 show ip bgp neighbors <주소>와 show running-config의 BGP 부분을 계약서·회사 기준과 비교해 원인을 찾는다.
3. 한 번에 한 가지씩 고치고, 고칠 때마다 이웃 상태가 어떻게 바뀌는지 기록한다.
4. 장애 기록(증상, 확인 결과, 원인, 조치)을 작성한다.

[확인]
- show ip bgp summary: 모든 이웃 줄이 숫자(받은 접두사 수)로 끝나는지
- show ip bgp neighbors 198.51.100.9, show ip bgp neighbors 10.0.20.1
- ISP1·ISP2의 show ip bgp에 192.0.2.0/28`,
  inject: [
    { device: 'HQ-R2', config: `router bgp 64500
      neighbor 198.51.100.9 remote-as 64520
      neighbor 198.51.100.9 shutdown
      no neighbor 10.0.20.1 update-source Loopback0` },
    { device: 'HQ-R1', config: `router bgp 64500
      no neighbor 10.0.20.4 update-source Loopback0` },
    { device: 'ISP2', config: `router bgp 64502
      neighbor 198.51.100.10 password NuriIsp2Key` },
  ],
  checks: [
    { id: 'r2-ebgp', title: 'HQ-R2–ISP2 eBGP 수립', points: 3, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^198\.51\.100\.9\s+4\s+64502\s.*\s\d+$` },
    { id: 'r2-ibgp', title: 'HQ-R2 쪽 iBGP(10.0.20.1) 수립', points: 3, type: 'show', device: 'HQ-R2', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.1\s+4\s+64500\s.*\s\d+$` },
    { id: 'r1-ibgp', title: 'HQ-R1이 iBGP로 접두사를 받음', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip bgp summary', match: String.raw`^10\.0\.20\.4\s+4\s+64500\s.*\s[1-9]\d*$` },
    { id: 'no-shut', title: 'HQ-R2 ISP2 이웃 관리상 shutdown 해제', points: 1, type: 'config', device: 'HQ-R2', match: String.raw`^ neighbor 198\.51\.100\.9 shutdown`, absent: true },
    { id: 'upd-src', title: 'HQ-R2 iBGP update-source Loopback0', points: 1, type: 'show', device: 'HQ-R2', command: 'show ip bgp neighbors 10.0.20.1', match: 'Update source is Loopback0' },
    { id: 'upd-src-r1', title: 'HQ-R1 iBGP update-source Loopback0(회사 기준)', points: 1, type: 'show', device: 'HQ-R1', command: 'show ip bgp neighbors 10.0.20.4', match: 'Update source is Loopback0' },
    { id: 'r1-isp2', title: 'HQ-R1에 B 198.51.100.128/25(다음 홉 HQ-R2 루프백)', points: 2, type: 'show', device: 'HQ-R1', command: 'show ip bgp', match: String.raw`\*>i\s?198\.51\.100\.128/25\s*10\.0\.20\.4\s` },
    { id: 'isp2-pub', title: 'ISP2에 192.0.2.0/28(경로 64500 i)', points: 2, type: 'show', device: 'ISP2', command: 'show ip bgp', match: String.raw`\*>\s+192\.0\.2\.0/28\s+198\.51\.100\.10\s.*\s64500 i` },
    { id: 'isp1-pub', title: 'ISP1에 192.0.2.0/28', points: 1, type: 'route', device: 'ISP1', prefix: '192.0.2.0/28', code: 'B' },
    { id: 'ping-inet', title: 'PUB → INET', points: 1, type: 'ping', from: 'PUB', to: '203.0.113.200' },
  ],
  fix: {
    config: {
      'HQ-R2': `router bgp 64500
        neighbor 198.51.100.9 remote-as 64502
        no neighbor 198.51.100.9 shutdown
        neighbor 198.51.100.9 password NuriIsp2Key
        neighbor 10.0.20.1 update-source Loopback0`,
      'HQ-R1': `router bgp 64500
        neighbor 10.0.20.4 update-source Loopback0`,
    },
  },
});

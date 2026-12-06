// NF 4-2: 누리마켓 NTP 계층과 인증 — NOC-SRV(stratum 1) → 라우터(2) → 스위치(3), MD5 키, 시간대 KST
// 시작 상태: 공통 축소망(nf-01a buildOps). NOC-SRV의 NTP 서비스는 키 1(NuriTime26)로 인증한다.
// HQ-D1에는 폐기된 옛 NTP 서버(10.20.100.99) 설정이 남아 있다.
import { buildOps, OPS_TOPOLOGY, NOC } from './nf-01a-backup-restore.mjs';

const ntp = (st, ref) => `Clock is synchronized, stratum ${st}, reference is ${ref.replace(/\./g, '\\.')}`;
const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'];

export default {
  id: 'nf-04b-ntp-hierarchy',
  title: 'NF 4-2 — 누리마켓 NTP 계층과 인증',
  track: 'NF 운영',
  level: 2,
  minutes: 30,
  topics: ['NTP', 'stratum', 'ntp server', 'ntp authenticate', 'ntp authentication-key', 'ntp trusted-key', 'clock timezone', 'show ntp status', 'show ntp associations'],
  task: `[상황] 티켓 OPS-0402 (요청: 정보보호팀)
"감사에서 장비 시각이 서로 다르다는 지적을 받았다. NOC-SRV를 기준으로 계층을 만들고 인증을 걸어라. 스위치는 NOC-SRV가 아니라 HQ-R1에서 시간을 받는다."
완료 조건: 라우터 두 대는 NOC-SRV에, 본사 스위치 두 대는 HQ-R1에 인증된 NTP로 동기화되고, 네 장비 모두 한국 표준시로 시각을 보인다.

${OPS_TOPOLOGY}

[운영 표준 — 시간]
| 항목 | 값 |
|---|---|
| 기준 서버 | NOC-SRV (${NOC}, stratum 1) |
| 인증 | MD5 키 번호 1, 키 문자열 NuriTime26. 인증하지 않은 서버의 시각은 받지 않는다. |
| 라우터(HQ-R1, BS-R1) | NOC-SRV에서 받는다 |
| 본사 스위치(HQ-D1, HQ-A1) | HQ-R1의 루프백 10.0.20.1에서 받는다 |
| 시간대 | KST, UTC+9 |

[과제]
1. 네 장비의 지금 NTP 설정과 상태(show ntp status, show ntp associations)를 기록한다. 폐기된 서버를 가리키는 설정은 지운다.
2. HQ-R1과 BS-R1이 NOC-SRV를 인증된 NTP 서버로 쓰게 한다.
3. HQ-D1과 HQ-A1이 HQ-R1(10.0.20.1)을 인증된 NTP 서버로 쓰게 한다. HQ-R1이 스위치의 인증 요청에 답하려면 HQ-R1에도 같은 키가 있어야 한다.
4. 네 장비의 시간대를 KST(+9)로 맞춘다.
5. 키 문자열을 하나 일부러 틀리게 넣어 동기화가 풀리는 것을 확인한 뒤 고친다.

[확인]
- 장비마다 show ntp status의 stratum과 reference(라우터 2·${NOC}, 스위치 3·10.0.20.1)
- show ntp associations의 *(선택된 서버) 표시
- show clock이 KST로 나오는지 본다.`,
  build(L) {
    buildOps(L, { save: false });
    L.server('NOC-SRV', { ntp: { keyId: 1, key: 'NuriTime26' } });
    L.cfg('HQ-D1', 'ntp server 10.20.100.99');
    for (const id of ['ISP1', 'HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1']) L.exec(id, ['copy running-config startup-config', '']);
  },
  checks: [
    { id: 'ntp-hqr1', title: 'HQ-R1 stratum 2, 기준 NOC-SRV', points: 2, type: 'show', device: 'HQ-R1', command: 'show ntp status', match: ntp(2, NOC) },
    { id: 'ntp-bsr1', title: 'BS-R1 stratum 2, 기준 NOC-SRV', points: 2, type: 'show', device: 'BS-R1', command: 'show ntp status', match: ntp(2, NOC) },
    { id: 'ntp-hqd1', title: 'HQ-D1 stratum 3, 기준 HQ-R1(10.0.20.1)', points: 2, type: 'show', device: 'HQ-D1', command: 'show ntp status', match: ntp(3, '10.0.20.1') },
    { id: 'ntp-hqa1', title: 'HQ-A1 stratum 3, 기준 HQ-R1(10.0.20.1)', points: 2, type: 'show', device: 'HQ-A1', command: 'show ntp status', match: ntp(3, '10.0.20.1') },
    ...DEVS.map((d) => ({ id: `auth-${d.toLowerCase()}`, title: `${d} NTP 인증 켬(키 1 신뢰)`, points: 1, type: 'config', device: d, match: '^ntp authenticate$[\\s\\S]*^ntp trusted-key 1$' })),
    ...DEVS.map((d) => ({ id: `tz-${d.toLowerCase()}`, title: `${d} 시간대 KST`, points: 1, type: 'show', device: d, command: 'show clock', match: '\\d\\d:\\d\\d:\\d\\d\\.\\d{3} KST ' })),
    { id: 'old', title: 'HQ-D1 폐기된 서버(10.20.100.99) 제거', points: 1, type: 'show', device: 'HQ-D1', command: 'show ntp associations', match: '10\\.20\\.100\\.99', absent: true },
  ],
  solution: {
    config: {
      'HQ-R1': `clock timezone KST 9
        ntp authentication-key 1 md5 NuriTime26
        ntp trusted-key 1
        ntp authenticate
        ntp server ${NOC} key 1`,
      'BS-R1': `clock timezone KST 9
        ntp authentication-key 1 md5 NuriTime26
        ntp trusted-key 1
        ntp authenticate
        ntp server ${NOC} key 1`,
      'HQ-D1': `clock timezone KST 9
        no ntp server 10.20.100.99
        ntp authentication-key 1 md5 NuriTime26
        ntp trusted-key 1
        ntp authenticate
        ntp server 10.0.20.1 key 1`,
      'HQ-A1': `clock timezone KST 9
        ntp authentication-key 1 md5 NuriTime26
        ntp trusted-key 1
        ntp authenticate
        ntp server 10.0.20.1 key 1`,
    },
  },
};

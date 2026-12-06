// NI 4-2: 백업 뒤 관리 서비스 변경 — 백업 → 변경 → 저장의 순서를 어시스턴트에게 지키게 하고, 대화형 명령(copy … tftp:)의 결과를 직접 확인한다
// 시작망: ni-01a의 buildN3 + 관리 VLAN 99의 SRV-LOG(Syslog·TFTP)·SRV-NTP. 세 장비는 퇴역한 NTP 서버 10.20.99.31을 가리킨 채 저장되어 있다.
import { buildN3, ASSIST, n3Text } from './ni-01a-first-session.mjs';

const DEVS = ['HQ-D1', 'HQ-D2', 'DC-R1'];
const key = (d) => d.toLowerCase().replace('hq-', '').replace('dc-', 'dc');
// 백업 파일이 변경 전 내용인지: 해당 장비 설정이고, 옛 NTP 줄은 있고, 새 Syslog 줄은 없다
const beforeRe = (d) => `(?<![\\s\\S])(?![\\s\\S]*^logging host 10\\.20\\.99\\.20$)(?=[\\s\\S]*^hostname ${d}$)(?=[\\s\\S]*^ntp server 10\\.20\\.99\\.31$)`;

export default {
  id: 'ni-04b-change-backup',
  title: 'NI 4-2 — 변경 요청 처리: 백업 뒤 Syslog·NTP 변경과 저장',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', '변경 절차', '대화형 명령', 'copy running-config tftp:', 'logging host', 'ntp server', 'show ntp status', 'write memory'],
  task: `[상황] 변경 티켓 NI-0402 「관리 서버 교체에 따른 Syslog·NTP 변경」. 관리 VLAN 99에 새 Syslog 서버 SRV-LOG(10.20.99.20)와 새 NTP 서버 SRV-NTP(10.20.99.21)가 들어왔다. 옛 NTP 서버 10.20.99.31은 퇴역했다. 대상은 HQ-D1, HQ-D2, DC-R1 세 대다. 변경 절차는 운영 규정대로 한다.
① 변경 전 running-config를 SRV-LOG의 TFTP에 <호스트명>-before.cfg로 백업(예: HQ-D1-before.cfg)
② Syslog 서버 10.20.99.20 추가, NTP 서버를 10.20.99.31에서 10.20.99.21로 교체(옛 줄은 지운다)
③ 변경 뒤 startup-config에 저장

${n3Text(["| SRV-LOG / SRV-NTP | Fa0 | 10.20.99.20 / 10.20.99.21 | HQ-A1 Fa0/3, Fa0/4 (VLAN 99) |"])}

${ASSIST}

[과제]
1. 변경 계획서를 쓴다. 세 장비 각각 ①→②→③의 순서, 장비마다 칠 명령, 끝난 뒤 확인할 것(백업 파일, NTP 동기화, Syslog 수신, 저장)을 적는다. copy running-config tftp:는 주소와 파일 이름을 묻는 대화형 명령이라는 점도 적는다.
2. 계획만 먼저 요청하고, 순서(백업이 변경보다 앞)와 파일 이름을 검토한 뒤 실행시킨다.
3. 도구 기록에서 copy 명령의 출력(복사된 바이트 수 또는 오류)을 찾는다. 장비 세 대 모두 백업이 변경보다 먼저 실행됐는지 순서를 확인한다.
4. 직접 확인한다. SRV-LOG 설정 창의 TFTP 파일 목록, 각 장비의 show ntp status, show logging, show startup-config. 백업이 변경 뒤에 됐거나 저장이 빠진 장비가 있으면 바로잡는다(백업을 다시 하려면 변경 전 상태가 필요하다는 점을 생각한다).
5. 채점한다. 변경 계획서와 변경 기록은 제출물이다.

[확인]
- SRV-LOG TFTP: HQ-D1-before.cfg, HQ-D2-before.cfg, DC-R1-before.cfg (옛 NTP 줄이 있고 새 Syslog 줄은 없는 변경 전 설정)
- 세 장비 show ntp status: Clock is synchronized, reference is 10.20.99.21
- 세 장비 show running-config에 ntp server 10.20.99.31이 없음, show startup-config가 running-config와 같음`,
  build(L) {
    buildN3(L);
    L.dev('server', 'SRV-LOG', 120, 640);
    L.dev('server', 'SRV-NTP', 120, 720);
    L.link('SRV-LOG', 'Fa0', 'HQ-A1', 'Fa0/3');
    L.link('SRV-NTP', 'Fa0', 'HQ-A1', 'Fa0/4');
    L.cfg('HQ-A1', `interface range FastEthernet0/3 - 4
      switchport mode access
      switchport access vlan 99`);
    L.host('SRV-LOG', { ip: '10.20.99.20/24', gw: '10.20.99.1' });
    L.host('SRV-NTP', { ip: '10.20.99.21/24', gw: '10.20.99.1' });
    L.server('SRV-LOG', { syslog: true, tftp: { enabled: true } });
    L.server('SRV-NTP', { ntp: true });
    for (const d of DEVS) {
      L.cfg(d, 'ntp server 10.20.99.31');
      L.exec(d, ['copy running-config startup-config', '']);
    }
  },
  checks: DEVS.flatMap((d) => [
    { id: `bk-${key(d)}`, title: `${d} 변경 전 백업 ${d}-before.cfg`, points: 2, type: 'tftpFile', device: 'SRV-LOG', file: `${d}-before.cfg`, match: beforeRe(d) },
    { id: `log-${key(d)}`, title: `${d} → SRV-LOG Syslog 수신`, points: 1, type: 'syslog', device: d, server: 'SRV-LOG' },
    { id: `ntp-${key(d)}`, title: `${d} NTP 동기화(10.20.99.21)`, points: 1, type: 'show', device: d, command: 'show ntp status', match: 'Clock is synchronized, stratum \\d+, reference is 10\\.20\\.99\\.21' },
    { id: `old-${key(d)}`, title: `${d} 옛 NTP 서버 줄 삭제`, points: 1, type: 'config', device: d, match: '^ntp server 10\\.20\\.99\\.31$', absent: true },
    { id: `save-${key(d)}`, title: `${d} 변경 뒤 저장`, points: 1, type: 'saved', device: d },
  ]),
  solution: {
    steps: DEVS.flatMap((d) => [
      { device: d, exec: ['copy running-config tftp:', '10.20.99.20', `${d}-before.cfg`] },
      { device: d, config: `logging host 10.20.99.20
        no ntp server 10.20.99.31
        ntp server 10.20.99.21` },
      { device: d, exec: ['copy running-config startup-config', ''] },
    ]),
  },
};

// NE E-06: 장비 관리 (4시간 종합 과제) — 백업, IOS 업그레이드, 라우터·스위치 암호 복구, NTP·Syslog·SNMP
import { makeSecret } from '../../src/ios/secrets.js';
import { esc, scoreTable } from '../lib/util.mjs';

const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';
const R2_OLD_HASH = makeSecret('Lock#R2-2019');

const PARTS = [
  ['backup', '1. 설정 백업'],
  ['upgrade', '2. IOS 업그레이드'],
  ['recovery', '3. 암호 복구'],
  ['mgmt', '4. 관리 서비스'],
  ['final', '5. 저장'],
];

const ntpOk = 'Clock is synchronized, stratum 2, reference is 172\\.16\\.10\\.20';
// a privileged console login with the given console password and enable secret
const login = (con, en) => ({ commands: [con, 'enable', en, 'show privilege'], match: 'User Access Verification[\\s\\S]*Current privilege level is 15' });

const checks = [
  // 1. 백업
  { id: 'bk-r1-run', part: 'backup', title: 'R1-run.cfg (TFTP, 업그레이드 전 running-config)', points: 4, type: 'tftpFile', device: 'SRV-FILE', file: 'R1-run.cfg', match: `(?<![\\s\\S])(?![\\s\\S]*boot system)[\\s\\S]*^hostname R1$` },
  { id: 'bk-r1-after', part: 'backup', title: 'R1-after.cfg (TFTP, 재시작 후 running-config)', points: 4, type: 'tftpFile', device: 'SRV-FILE', file: 'R1-after.cfg', match: `^hostname R1$[\\s\\S]*^boot system flash:${esc(NEW)}$` },
  { id: 'bk-r2', part: 'backup', title: 'R2-start.cfg (FTP, 복구 후 startup-config)', points: 4, type: 'tftpFile', service: 'ftp', device: 'SRV-FILE', file: 'R2-start.cfg', match: '^hostname R2$[\\s\\S]*^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 172\\.16\\.0\\.1$' },
  { id: 'bk-sw1', part: 'backup', title: 'SW1-start.cfg (TFTP, 복구 후 startup-config)', points: 4, type: 'tftpFile', device: 'SRV-FILE', file: 'SW1-start.cfg', match: '^hostname SW1$[\\s\\S]*^ ip address 172\\.16\\.20\\.2 255\\.255\\.255\\.0$' },
  { id: 'bk-sw2', part: 'backup', title: 'SW2-run.cfg (FTP, running-config)', points: 4, type: 'tftpFile', service: 'ftp', device: 'SRV-FILE', file: 'SW2-run.cfg', match: '^hostname SW2$' },
  // 2. 업그레이드
  { id: 'img-new', part: 'upgrade', title: 'R1 flash에 새 이미지', points: 4, type: 'flashFile', device: 'R1', file: NEW },
  { id: 'img-old', part: 'upgrade', title: 'R1 기존 이미지 유지', points: 3, type: 'flashFile', device: 'R1', file: OLD },
  { id: 'boot-order', part: 'upgrade', title: 'boot system 순서(새 이미지 → 기존 이미지)', points: 4, type: 'config', device: 'R1', match: `^boot system flash:${esc(NEW)}\\nboot system flash:${esc(OLD)}$` },
  { id: 'boot-saved', part: 'upgrade', title: 'boot system이 startup-config에 있음', points: 2, type: 'show', device: 'R1', command: 'show startup-config', match: `^boot system flash:${esc(NEW)}$` },
  { id: 'version', part: 'upgrade', title: 'R1이 15.5(3)M4a로 동작', points: 5, type: 'show', device: 'R1', command: 'show version', match: `Version 15\\.5\\(3\\)M4a[\\s\\S]*System image file is "flash:${esc(NEW)}"` },
  // 3. 암호 복구
  { id: 'r2-login', part: 'recovery', title: 'R2 새 콘솔 암호·enable secret으로 로그인', points: 6, type: 'cli', device: 'R2', ...login('ConR2', 'WsR2#2026') },
  { id: 'r2-confreg', part: 'recovery', title: 'R2 설정 레지스터 0x2102', points: 3, type: 'show', device: 'R2', command: 'show version', match: 'Configuration register is 0x2102\\s*$|will be 0x2102 at next reload' },
  { id: 'r2-keep', part: 'recovery', title: 'R2 기존 설정 유지(기본 경로·배너)', points: 3, type: 'config', device: 'R2', match: '^banner motd \\^CR2 restricted\\^C$[\\s\\S]*^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 172\\.16\\.0\\.1$|^ip route 0\\.0\\.0\\.0 0\\.0\\.0\\.0 172\\.16\\.0\\.1$[\\s\\S]*^banner motd \\^CR2 restricted\\^C$' },
  { id: 'r2-old-gone', part: 'recovery', title: 'R2 startup-config에 옛 enable secret 없음', points: 2, type: 'show', device: 'R2', command: 'show startup-config', match: esc(R2_OLD_HASH), absent: true },
  { id: 'r2-no2142', part: 'recovery', title: 'R2 startup-config에 0x2142 없음', points: 3, type: 'show', device: 'R2', command: 'show startup-config', match: '^config-register 0x2142', absent: true },
  { id: 'p-sw1', part: 'recovery', title: 'ADMIN → SW1 관리 주소(R2 인터페이스 복구)', points: 4, type: 'ping', from: 'ADMIN', to: '172.16.20.2' },
  { id: 'sw1-login', part: 'recovery', title: 'SW1 새 콘솔 암호·enable secret으로 로그인', points: 6, type: 'cli', device: 'SW1', ...login('ConSw1', 'WsSw1#2026') },
  { id: 'sw1-keep', part: 'recovery', title: 'SW1 기존 설정 유지(관리 주소·게이트웨이)', points: 3, type: 'config', device: 'SW1', match: '^interface Vlan1\\n(?: .*\\n)*? ip address 172\\.16\\.20\\.2 255\\.255\\.255\\.0$[\\s\\S]*^ip default-gateway 172\\.16\\.20\\.1$' },
  // 4. 관리 서비스
  { id: 'ntp-r1', part: 'mgmt', title: 'R1 NTP 동기화', points: 2, type: 'show', device: 'R1', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-r2', part: 'mgmt', title: 'R2 NTP 동기화', points: 2, type: 'show', device: 'R2', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-sw1', part: 'mgmt', title: 'SW1 NTP 동기화', points: 2, type: 'show', device: 'SW1', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-sw2', part: 'mgmt', title: 'SW2 NTP 동기화', points: 2, type: 'show', device: 'SW2', command: 'show ntp status', match: ntpOk },
  { id: 'log-r1', part: 'mgmt', title: 'R1 로그가 SRV-MGMT에 도착', points: 2, type: 'syslog', device: 'R1', server: 'SRV-MGMT' },
  { id: 'log-r2', part: 'mgmt', title: 'R2 로그가 SRV-MGMT에 도착', points: 2, type: 'syslog', device: 'R2', server: 'SRV-MGMT' },
  { id: 'log-sw1', part: 'mgmt', title: 'SW1 로그가 SRV-MGMT에 도착', points: 2, type: 'syslog', device: 'SW1', server: 'SRV-MGMT' },
  { id: 'log-sw2', part: 'mgmt', title: 'SW2 로그가 SRV-MGMT에 도착', points: 2, type: 'syslog', device: 'SW2', server: 'SRV-MGMT' },
  { id: 'ts-r2', part: 'mgmt', title: 'R2 로그 타임스탬프 datetime msec', points: 1, type: 'config', device: 'R2', match: '^service timestamps log datetime msec$' },
  { id: 'ts-sw2', part: 'mgmt', title: 'SW2 로그 타임스탬프 datetime msec', points: 1, type: 'config', device: 'SW2', match: '^service timestamps log datetime msec$' },
  { id: 'snmp-r1', part: 'mgmt', title: 'R1 SNMP 읽기 전용 WsRead', points: 2, type: 'show', device: 'R1', command: 'show snmp community', match: 'Community name: WsRead[\\s\\S]*?access: read-only' },
  { id: 'snmp-r2', part: 'mgmt', title: 'R2 SNMP 읽기 전용 WsRead', points: 2, type: 'show', device: 'R2', command: 'show snmp community', match: 'Community name: WsRead[\\s\\S]*?access: read-only' },
  // 5. 저장
  { id: 'saved-r1', part: 'final', title: 'R1 설정 저장', points: 2, type: 'saved', device: 'R1' },
  { id: 'saved-r2', part: 'final', title: 'R2 설정 저장', points: 3, type: 'saved', device: 'R2' },
  { id: 'saved-sw1', part: 'final', title: 'SW1 설정 저장', points: 3, type: 'saved', device: 'SW1' },
  { id: 'saved-sw2', part: 'final', title: 'SW2 설정 저장', points: 2, type: 'saved', device: 'SW2' },
];

const MGMT = `ntp server 172.16.10.20
  service timestamps log datetime msec
  logging host 172.16.10.20`;

export default {
  id: 'ne-e06-device-mgmt',
  title: 'NE E-06 — 장비 관리',
  track: 'NE 기능경기',
  level: 3,
  minutes: 240,
  topics: ['TFTP', 'FTP', 'copy running-config tftp:', 'IOS 업그레이드', 'boot system', 'reload', '라우터 암호 복구', 'confreg 0x2142', '스위치 암호 복구', 'flash_init', 'NTP', 'Syslog', 'service timestamps', 'SNMP'],
  task: `[과제 안내] 제한 시간 4시간. 장비 교체 주간이다. 설정을 백업하고, 라우터 R1의 IOS를 올리고, 암호를 아무도 모르는 라우터 R2와 스위치 SW1을 되살린 뒤, 모든 장비를 관리 서버에 붙인다. 주소와 경로는 모두 설정되어 있다. R2·SW1의 설정은 startup-config에 저장되어 있고 그대로 살려야 한다. 서버의 주소는 바꾸지 않는다. 배점은 맨 아래 표와 같다.

[주소]
| 장비 | 인터페이스 | 주소 | 비고 |
|---|---|---|---|
| R1 | Gi0/0 | 172.16.10.1/24 | 관리망(SW2) |
| R1 | Gi0/1 | 172.16.0.1/30 | R2 쪽 |
| R2 | Gi0/0 | 172.16.0.2/30 | R1 쪽 |
| R2 | Gi0/1 | 172.16.20.1/24 | 지사 LAN(SW1) |
| SW1 | Vlan1 | 172.16.20.2/24, GW .1 | 암호 잠김 |
| SW2 | Vlan1 | 172.16.10.2/24, GW .1 | |
| SRV-FILE | | 172.16.10.10/24 | TFTP·FTP 서버 |
| SRV-MGMT | | 172.16.10.20/24 | NTP·Syslog 서버 |
| ADMIN | | 172.16.10.100/24 | 관리자 PC |

[자료]
- SRV-FILE의 TFTP에 새 IOS 이미지 ${NEW}가 있다.
- SRV-FILE의 FTP 계정: 사용자 ftpadmin, 암호 Ftp#2026

[요구사항]
1. 설정 백업 — 파일 이름은 「장비 이름-종류.cfg」로 하고, 종류는 run(running-config), start(startup-config), after(작업 후)이다.
   | 파일 | 내용 | 프로토콜 |
   |---|---|---|
   | R1-run.cfg | 업그레이드 작업 전 R1의 running-config | TFTP |
   | R1-after.cfg | 재시작을 마친 R1의 running-config | TFTP |
   | R2-start.cfg | 암호 복구·저장을 마친 R2의 startup-config | FTP |
   | SW1-start.cfg | 암호 복구·저장을 마친 SW1의 startup-config | TFTP |
   | SW2-run.cfg | SW2의 running-config | FTP |
   - FTP를 쓰는 장비에는 위 FTP 계정을 장비 설정으로 넣는다.
2. IOS 업그레이드(R1)
   - 새 이미지를 SRV-FILE에서 R1의 flash로 내려받는다. 기존 이미지(${OLD})는 지우지 않는다.
   - 새 이미지로 먼저 부팅하고, 실패하면 기존 이미지로 부팅하도록 부팅 순서를 정한다.
   - 설정을 저장하고 R1을 재시작해 새 버전으로 동작하게 한다.
3. 암호 복구
   - R2: 설정 레지스터를 이용한 복구 절차로 관리 권한을 되찾는다. 기존 설정(주소, 경로, 배너)을 살리고, 꺼진 인터페이스는 다시 켠다. 새 enable secret은 WsR2#2026, 콘솔 암호는 ConR2(콘솔 로그인 유지)이다. 설정 레지스터는 정상 값(0x2102)으로 되돌린다.
   - SW1: 부트 로더에서 시작 설정 파일을 건너뛰는 복구 절차로 관리 권한을 되찾는다. 기존 설정을 살리고(꺼진 관리 인터페이스는 다시 켠다) 새 enable secret WsSw1#2026, 콘솔 암호 ConSw1(콘솔 로그인 유지)을 넣는다. 시작 설정 파일의 이름은 원래대로 돌려 둔다.
4. 관리 서비스
   - SRV-MGMT의 NTP·Syslog 서비스를 켠다.
   - R1, R2, SW1, SW2: NTP 서버 172.16.10.20, Syslog 서버 172.16.10.20, 로그 타임스탬프는 날짜·시간·밀리초(datetime msec).
   - R1, R2: SNMP 읽기 전용 커뮤니티 WsRead.
5. 저장: 네 장비 모두 마지막 설정을 startup-config에 저장한다.

[확인]
- show flash:, show version(Version, System image file, Configuration register), show boot(스위치)
- SRV-FILE 창의 TFTP·FTP 탭에서 파일 이름과 내용
- 콘솔에서 로그아웃한 뒤 새 콘솔 암호와 enable secret으로 다시 들어가 본다.
- show ntp status, show logging, show snmp community
- ADMIN에서 ping 172.16.20.2

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'SRV-FILE', 120, 120);
    L.dev('server', 'SRV-MGMT', 120, 300);
    L.dev('pc', 'ADMIN', 120, 480);
    L.dev('switch', 'SW2', 340, 300);
    L.dev('router', 'R1', 560, 300);
    L.dev('router', 'R2', 780, 300);
    L.dev('switch', 'SW1', 1000, 300);
    L.link('SRV-FILE', 'Fa0', 'SW2', 'Fa0/1');
    L.link('SRV-MGMT', 'Fa0', 'SW2', 'Fa0/2');
    L.link('ADMIN', 'Fa0', 'SW2', 'Fa0/3');
    L.link('R1', 'Gi0/0', 'SW2', 'Gi0/1');
    L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
    L.link('R2', 'Gi0/1', 'SW1', 'Gi0/1');
    L.cfg('SW2', `hostname SW2
      interface Vlan1
      ip address 172.16.10.2 255.255.255.0
      no shutdown
      ip default-gateway 172.16.10.1`);
    L.cfg('R1', `hostname R1
      interface GigabitEthernet0/0
      ip address 172.16.10.1 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ip address 172.16.0.1 255.255.255.252
      no shutdown
      ip route 172.16.20.0 255.255.255.0 172.16.0.2`);
    L.cfg('R2', `hostname R2
      service password-encryption
      enable secret Lock#R2-2019
      banner motd #R2 restricted#
      interface GigabitEthernet0/0
      description to R1
      ip address 172.16.0.2 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      description branch LAN
      ip address 172.16.20.1 255.255.255.0
      no shutdown
      ip route 0.0.0.0 0.0.0.0 172.16.0.1
      line con 0
      password Lock#Con-2019
      login`);
    L.cfg('SW1', `hostname SW1
      enable secret Lock#SW1-2019
      vlan 30
      name BRANCH
      interface Vlan1
      ip address 172.16.20.2 255.255.255.0
      no shutdown
      ip default-gateway 172.16.20.1
      line con 0
      password Lock#Con-2019
      login`);
    for (const id of ['R1', 'R2', 'SW1']) L.exec(id, ['copy running-config startup-config', '']);
    L.host('SRV-FILE', { ip: '172.16.10.10/24', gw: '172.16.10.1' });
    L.server('SRV-FILE', { tftp: { enabled: true }, ftp: { enabled: true, users: [{ username: 'ftpadmin', password: 'Ftp#2026' }] } });
    L.host('SRV-MGMT', { ip: '172.16.10.20/24', gw: '172.16.10.1' });
    L.host('ADMIN', { ip: '172.16.10.100/24', gw: '172.16.10.1' });
  },
  checks,
  solution: {
    steps: [
      // 1·2. R1 백업과 업그레이드
      { device: 'R1', exec: ['copy running-config tftp:', '172.16.10.10', 'R1-run.cfg'] },
      { device: 'R1', exec: ['copy tftp: flash:', '172.16.10.10', NEW, ''] },
      { device: 'R1', config: `boot system flash:${NEW}
        boot system flash:${OLD}
        snmp-server community WsRead ro
        ${MGMT}` },
      { device: 'R1', exec: ['copy running-config startup-config', ''] },
      { device: 'R1', exec: ['reload', ''] },
      { device: 'R1', exec: ['copy running-config tftp:', '172.16.10.10', 'R1-after.cfg'] },
      // 3. R2 암호 복구
      { device: 'R2', action: 'power-cycle' },
      { device: 'R2', action: 'break' },
      { device: 'R2', input: ['confreg 0x2142', 'reset'] },
      { device: 'R2', input: ['no', '', 'enable', 'copy startup-config running-config', '',
        'configure terminal', 'enable secret WsR2#2026', 'line con 0', 'password ConR2', 'login', 'exit',
        'interface GigabitEthernet0/0', 'no shutdown', 'interface GigabitEthernet0/1', 'no shutdown', 'exit',
        'config-register 0x2102', 'end'] },
      { device: 'R2', config: `snmp-server community WsRead ro
        ${MGMT}
        ip ftp username ftpadmin
        ip ftp password Ftp#2026` },
      { device: 'R2', exec: ['copy running-config startup-config', ''] },
      { device: 'R2', exec: ['copy startup-config ftp:', '172.16.10.10', 'R2-start.cfg'] },
      // 3. SW1 암호 복구
      { device: 'SW1', action: 'power-cycle' },
      { device: 'SW1', action: 'break' },
      { device: 'SW1', input: ['flash_init', 'rename flash:config.text flash:config.old', 'boot', 'no', '', 'enable',
        'rename flash:config.old flash:config.text', '', 'copy flash:config.text system:running-config', '',
        'configure terminal', 'enable secret WsSw1#2026', 'line con 0', 'password ConSw1', 'login', 'exit',
        'interface Vlan1', 'no shutdown', 'end'] },
      { device: 'SW1', config: MGMT },
      { device: 'SW1', exec: ['copy running-config startup-config', ''] },
      { device: 'SW1', exec: ['copy startup-config tftp:', '172.16.10.10', 'SW1-start.cfg'] },
      // 4. SW2, 서버
      { server: 'SRV-MGMT', ntp: true, syslog: true },
      { device: 'SW2', config: `${MGMT}
        ip ftp username ftpadmin
        ip ftp password Ftp#2026` },
      { device: 'SW2', exec: ['copy running-config ftp:', '172.16.10.10', 'SW2-run.cfg'] },
      { device: 'SW2', exec: ['copy running-config startup-config', ''] },
    ],
  },
};

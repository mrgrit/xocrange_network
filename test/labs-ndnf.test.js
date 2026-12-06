// [labs-ndnf] Verification of the ND campus labs (nd-01a, nd-03b, nd-04b, nd-05b) and the NF operations labs (nf-*):
//   (a) a second solution written from the task text (different commands, forms and order, and for the
//       design labs a different address plan) scores 100% and survives save/load;
//   (b) wrong answers that leave out or change one key setting fail exactly the checks tied to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const IDS = [
  'nd-01a-addressing', 'nd-03b-failover', 'nd-04b-wireless', 'nd-05b-final',
  'nf-01a-backup-restore', 'nf-01b-unsaved-reload', 'nf-02b-flash-space-upgrade',
  'nf-03b-switch-password-recovery', 'nf-03c-rommon-image-restore',
  'nf-04b-ntp-hierarchy', 'nf-04c-syslog-collection',
  'nf-05b-neighbor-discovery-docs', 'nf-05c-snmp-standard',
  'nf-06a-ssh-mgmt-access', 'nf-07a-change-window', 'nf-07b-config-rollback', 'nf-08a-ops-review',
];
const LABS = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, (await import(`../labs/src/${id}.mjs`)).default])));

const NOC = '10.20.100.20';
const fresh = (lab) => createNetwork(JSON.parse(JSON.stringify(buildLab(lab).json)));
const failed = (net, lab) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
const ref = (id) => JSON.parse(JSON.stringify(LABS[id].solution));
function solve(id, sol) {
  const net = fresh(LABS[id]);
  applySolution(net, sol);
  return net;
}

// replace text in every config/exec/input of one device (solution.config and solution.steps)
function sub(sol, dev, from, to) {
  let hit = 0;
  const rep = (s) => {
    if (typeof s !== 'string' || !s.includes(from)) return s;
    hit++;
    return s.split(from).join(to);
  };
  if (sol.config?.[dev] != null) sol.config[dev] = rep(sol.config[dev]);
  for (const st of sol.steps || []) {
    if (st.device !== dev) continue;
    if (typeof st.config === 'string') st.config = rep(st.config);
    for (const k of ['exec', 'input']) if (Array.isArray(st[k])) st[k] = st[k].map(rep);
  }
  assert.ok(hit, `sub: "${from}" not found for ${dev}`);
  return sol;
}
// remove config lines of one device whose trimmed text is one of `lines`
function dropLine(sol, dev, ...lines) {
  const set = new Set(lines);
  let hit = 0;
  const cut = (text) => {
    const all = text.split('\n');
    const out = all.filter((l) => !set.has(l.trim()));
    hit += all.length - out.length;
    return out.join('\n');
  };
  if (sol.config?.[dev] != null) sol.config[dev] = cut(sol.config[dev]);
  for (const st of sol.steps || []) if (st.device === dev && typeof st.config === 'string') st.config = cut(st.config);
  assert.ok(hit, `dropLine: nothing removed for ${dev}: ${lines.join(' | ')}`);
  return sol;
}
function dropSteps(sol, pred) {
  const n = sol.steps.length;
  sol.steps = sol.steps.filter((st) => !pred(st));
  assert.ok(sol.steps.length < n, 'dropSteps: nothing removed');
  return sol;
}
const execHas = (dev, text) => (st) => st.device === dev && st.exec?.some((c) => c.includes(text));

// ================================================================ (a) second solutions
const ALT = {};

// ---- nd-01a: plan from the other end of the block (OFFICE first, WAREHOUSE in the upper /24, links at the top)
ALT['nd-01a-addressing'] = {
  config: {
    CORE1: `ip routing
      int vlan 10
      ip add 10.80.200.1 255.255.255.128
      no shut
      int vlan 100
      ip add 10.80.200.129 255.255.255.224
      no shut
      int vlan 99
      ip add 10.80.200.161 255.255.255.240
      no shut
      int vlan 20
      ip add 10.80.201.1 255.255.255.0
      no shut
      int gi0/1
      no switchport
      ip add 10.80.200.249 255.255.255.252
      no shut
      ip route 0.0.0.0 0.0.0.0 10.80.200.250`,
    CORE2: `ip routing
      int gi0/1
      no switchport
      ip add 10.80.200.253 255.255.255.252
      no shut
      ip route 0.0.0.0 0.0.0.0 10.80.200.254`,
    EDGE: `int gi0/0
      ip add 10.80.200.250 255.255.255.252
      no shut
      int gi0/1
      ip add 10.80.200.254 255.255.255.252
      no shut
      ip route 10.80.200.0 255.255.254.0 10.80.200.249`,
    ACC1: 'ip default-gateway 10.80.200.161\nint vlan 99\nip add 10.80.200.162 255.255.255.240\nno shut',
    ACC2: 'ip default-gateway 10.80.200.161\nint vlan 99\nip add 10.80.200.163 255.255.255.240\nno shut',
    ACC3: 'ip default-gateway 10.80.200.161\nint vlan 99\nip add 10.80.200.164 255.255.255.240\nno shut',
  },
  hosts: {
    'PC-ST1': { ip: '10.80.200.10/25', gw: '10.80.200.1' },
    'PC-ST2': { ip: '10.80.200.126/25', gw: '10.80.200.1' },
    'PC-SU1': { ip: '10.80.201.200/24', gw: '10.80.201.1' },
    'PC-SU2': { ip: '10.80.201.254/24', gw: '10.80.201.1' },
    SRV1: { ip: '10.80.200.130/27', gw: '10.80.200.129' },
    WEB: { ip: '10.80.200.158/27', gw: '10.80.200.129' },
    ADMIN: { ip: '10.80.200.174/28', gw: '10.80.200.161' },
  },
};

// ---- nd-03b: short interface names, other order
ALT['nd-03b-failover'] = {
  config: {
    CORE1: 'int vlan 99\nstandby 99 track Gi0/1 20\nint vlan 10\nstandby 10 track Gi0/1 20',
    CORE2: 'int vlan 100\nstandby 100 track Gi0/1 20\nint vlan 20\nstandby 20 track Gi0/1 20',
  },
};

// ---- nd-04b: STP priorities instead of root macros, other pool / interface names, undotted option 43
ALT['nd-04b-wireless'] = {
  config: {
    CORE1: `vlan 40
      name SCANNER
      interface Port-channel1
      switchport trunk allowed vlan add 40
      interface range FastEthernet0/1 - 3
      switchport trunk allowed vlan add 40
      spanning-tree vlan 40 priority 28672
      ip dhcp excluded-address 10.80.99.1 10.80.99.150
      ip dhcp pool LAP-MGMT
      network 10.80.99.0 255.255.255.0
      option 43 hex f1040a506405
      default-router 10.80.99.1
      interface Vlan40
      ip address 10.80.40.2 255.255.255.0
      ip helper-address 10.80.100.10
      standby 40 ip 10.80.40.1
      standby 40 preempt
      no shutdown
      router ospf 1
      passive-interface Vlan40`,
    CORE2: `vlan 40
      name SCANNER
      spanning-tree vlan 40 priority 24576
      interface Port-channel1
      switchport trunk allowed vlan add 40
      interface range FastEthernet0/1 - 3
      switchport trunk allowed vlan add 40
      interface Vlan40
      ip address 10.80.40.3 255.255.255.0
      ip helper-address 10.80.100.10
      standby 40 ip 10.80.40.1
      standby 40 priority 110
      standby 40 preempt
      no shutdown
      router ospf 1
      passive-interface Vlan40`,
    ACC1: 'vlan 40\nname SCANNER\ninterface Gi0/1\nswitchport trunk allowed vlan add 40\ninterface Gi0/2\nswitchport trunk allowed vlan add 40\ninterface Fa0/21\nswitchport access vlan 99\nswitchport mode access',
    ACC2: 'vlan 40\nname SCANNER\ninterface Gi0/1\nswitchport trunk allowed vlan add 40\ninterface Gi0/2\nswitchport trunk allowed vlan add 40\ninterface Fa0/21\nswitchport access vlan 99\nswitchport mode access',
    ACC3: 'vlan 40\nname SCANNER\ninterface range Gi0/1 - 2\nswitchport trunk allowed vlan add 40\ninterface Fa0/20\nswitchport trunk native vlan 999\nswitchport trunk allowed vlan 40,100,999\nswitchport mode trunk',
  },
  wireless: {
    WLC1: {
      mgmt: { ip: '10.80.100.5/24', gateway: '10.80.100.1', vlan: 100 },
      ifaces: [{ name: 'scan40', vlan: 40, ip: '10.80.40.5/24', gateway: '10.80.40.1' }],
      wlans: [{ id: 2, profile: 'SCANNERS', ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26', iface: 'scan40' }],
    },
    'SC-1': { ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26' },
    'SC-2': { ssid: 'NURI-SCAN', security: 'wpa2-psk', psk: 'Scan#Nuri26' },
  },
  hosts: { 'SC-1': { dhcp: true }, 'SC-2': { dhcp: true } },
  servers: {
    SRV1: {
      dhcp: [
        { name: 'SCAN', gateway: '10.80.40.1', dns: '10.80.100.10', start: '10.80.40.50', mask: '255.255.255.0', max: 150 },
        { name: 'OFFICE', gateway: '10.80.10.1', dns: '10.80.100.10', start: '10.80.10.101', mask: '255.255.255.0', max: 100 },
        { name: 'WAREHOUSE', gateway: '10.80.20.1', dns: '10.80.100.10', start: '10.80.20.101', mask: '255.255.255.0', max: 100 },
      ],
    },
  },
};

// ---- nd-05b: another address plan in the same /22 (WAREHOUSE·MGMT·SERVER low, OFFICE in the upper /23,
// links at the end of 10.80.129.0/24), other HSRP group numbers, passive-interface default
{
  let s = JSON.stringify(LABS['nd-05b-final'].solution);
  s = s.replace(/10\.80\.128\.0 0\.0\.3\.255/g, '@BLOCK@');
  s = s.replace(/10\.80\.(12[89]|13[01])\.(\d+)/g, (m, o, h) => {
    const [oc, hh] = [Number(o), Number(h)];
    if (oc === 128 || oc === 129) return `10.80.${oc + 2}.${hh}`;
    if (oc === 130) return `10.80.128.${hh}`;
    return `10.80.129.${248 + hh}`;
  });
  s = s.replace(/@BLOCK@/g, '10.80.128.0 0.0.3.255');
  s = s.replace(/standby (10|20|99|100) /g, (m, g) => `standby ${{ 10: 1, 20: 2, 99: 9, 100: 50 }[g]} `);
  s = s.replace(/passive-interface vlan 10\\n\s*passive-interface vlan 20\\n\s*passive-interface vlan 99\\n\s*passive-interface vlan 100/g, 'passive-interface default\\n  no passive-interface gi0/1');
  ALT['nd-05b-final'] = JSON.parse(s);
}

// ---- nf-01a: other order, restore by merge + write memory
{
  const bk = (d) => `${d}-20261206-base.cfg`;
  ALT['nf-01a-backup-restore'] = {
    steps: [
      { device: 'BS-R1', config: 'ip ftp password Bk#Nuri26\nip ftp username nocbackup' },
      { device: 'BS-R1', exec: ['copy running-config ftp:', NOC, bk('BS-R1')] },
      { device: 'HQ-A1', exec: ['copy running-config tftp:', NOC, bk('HQ-A1')] },
      { device: 'HQ-D1', exec: ['copy running-config tftp:', NOC, bk('HQ-D1')] },
      { device: 'HQ-R1', exec: ['copy running-config tftp:', NOC, bk('HQ-R1')] },
      { device: 'HQ-A1', exec: ['erase startup-config', ''] },
      { device: 'HQ-A1', exec: ['copy tftp: running-config', NOC, bk('HQ-A1'), ''] },
      { device: 'HQ-A1', exec: ['write memory'] },
    ],
  };
}

// ---- nf-01b: replace startup-config from the backup and reload without saving
ALT['nf-01b-unsaved-reload'] = {
  steps: [
    { device: 'BS-R1', exec: ['copy tftp: startup-config', NOC, 'BS-R1-20261205.cfg', ''] },
    { device: 'BS-R1', exec: ['reload', 'no', ''] },
  ],
};

// ---- nf-02b: other order of backups and deletes, write memory
{
  const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
  const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';
  const IMG153 = 'c2900-universalk9-mz.SPA.153-3.M8.bin';
  const NPE = 'c2900-universalk9_npe-mz.SPA.154-3.M2.bin';
  ALT['nf-02b-flash-space-upgrade'] = {
    steps: [
      { device: 'HQ-R1', exec: ['copy flash: tftp:', NPE, NOC, NPE] },
      { device: 'HQ-R1', exec: [`delete flash:${NPE}`, '', ''] },
      { device: 'HQ-R1', exec: ['copy flash: tftp:', IMG153, NOC, IMG153] },
      { device: 'HQ-R1', exec: [`delete flash:${IMG153}`, '', ''] },
      { device: 'HQ-R1', exec: ['copy tftp: flash:', NOC, NEW, ''] },
      { device: 'HQ-R1', config: `no boot system\nboot system flash:${NEW}\nboot system flash:${OLD}` },
      { device: 'HQ-R1', exec: ['write memory'] },
      { device: 'HQ-R1', exec: ['reload', ''] },
    ],
  };
}

// ---- nf-03b: keep the old file under another name and load it with copy ... running-config
ALT['nf-03b-switch-password-recovery'] = {
  steps: [
    { device: 'HQ-A2', action: 'power-cycle' },
    { device: 'HQ-A2', action: 'break' },
    { device: 'HQ-A2', input: ['flash_init', 'rename flash:config.text flash:config.bak', 'boot'] },
    { device: 'HQ-A2', input: ['no', '', 'enable', 'copy flash:config.bak running-config', '',
      'configure terminal', 'line con 0', 'password A2-Con26', 'login', 'exit', 'enable secret A2-Recover26', 'end',
      'copy running-config startup-config', ''] },
  ],
};

// ---- nf-03c: variables in another order, write memory
{
  const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
  ALT['nf-03c-rommon-image-restore'] = {
    steps: [
      { device: 'BS-R1', input: [`TFTP_SERVER=${NOC}`, `TFTP_FILE=${NEW}`, 'IP_SUBNET_MASK=255.255.255.252', 'DEFAULT_GATEWAY=10.255.0.5', 'IP_ADDRESS=10.255.0.6', 'tftpdnld', 'y', 'reset'] },
      { device: 'BS-R1', config: `boot system flash:${NEW}` },
      { device: 'BS-R1', exec: ['write memory'] },
    ],
  };
}

// ---- nf-04b: authenticate first, prefer, timezone with minutes
{
  const std = (server, extra = '') => `${extra}ntp authenticate
    ntp authentication-key 1 md5 NuriTime26
    ntp trusted-key 1
    ntp server ${server} key 1 prefer
    clock timezone KST 9 0`;
  ALT['nf-04b-ntp-hierarchy'] = {
    config: {
      'HQ-R1': std(NOC),
      'BS-R1': std(NOC),
      'HQ-D1': std('10.0.20.1', 'no ntp server 10.20.100.99\n'),
      'HQ-A1': std('10.0.20.1'),
    },
  };
}

// ---- nf-04c: short forms (logging <ip>, trap 6, lo0), no link test, write memory
{
  const SRC = { 'HQ-R1': 'lo0', 'HQ-D1': 'Loopback 0', 'HQ-A1': 'vlan 99', 'BS-R1': 'lo0' };
  ALT['nf-04c-syslog-collection'] = {
    steps: [
      ...Object.keys(SRC).map((d) => ({ device: d, config: `logging ${NOC}
        logging source-interface ${SRC[d]}
        logging trap 6
        service timestamps log datetime msec${d === 'BS-R1' ? '\nno logging 10.20.100.99' : ''}` })),
      ...Object.keys(SRC).map((d) => ({ device: d, exec: ['write memory'] })),
    ],
  };
}

// ---- nf-05b: other description wording, both LLDP directions off on the ISP port
{
  const LINKS = [
    ['HQ-R1', 'Gi0/0', 'HQ-D1', 'GigabitEthernet0/1'], ['HQ-R1', 'Gi0/1', 'BS-R1', 'GigabitEthernet0/0'], ['HQ-R1', 'Gi0/2', 'ISP1', 'GigabitEthernet0/0'],
    ['HQ-D1', 'Gi0/1', 'HQ-R1', 'GigabitEthernet0/0'], ['HQ-D1', 'Fa0/1', 'HQ-A1', 'GigabitEthernet0/1'],
    ['HQ-A1', 'Gi0/1', 'HQ-D1', 'FastEthernet0/1'],
    ['BS-R1', 'Gi0/0', 'HQ-R1', 'GigabitEthernet0/1'], ['BS-R1', 'Gi0/1', 'BS-SW1', 'GigabitEthernet0/1'],
    ['BS-SW1', 'Gi0/1', 'BS-R1', 'GigabitEthernet0/1'],
  ];
  const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1', 'BS-SW1'];
  ALT['nf-05b-neighbor-discovery-docs'] = {
    steps: [
      ...DEVS.map((d) => ({ device: d, config: ['lldp run', ...LINKS.filter((x) => x[0] === d).map(([, p, n, np]) => `int ${p}\ndescription Link to ${n} ${np}`)].join('\n') })),
      { device: 'HQ-R1', config: 'int gi0/2\nno lldp receive\nno lldp transmit\nno cdp enable' },
      ...DEVS.map((d) => ({ device: d, exec: ['write memory'] })),
    ],
  };
}

// ---- nf-05c: ACL without "host", lower-case ro, "traps" keyword on the host line
{
  const LOC = { 'HQ-R1': 'Nurimarket-HQ', 'HQ-D1': 'Nurimarket-HQ', 'HQ-A1': 'Nurimarket-HQ', 'BS-R1': 'Nurimarket-Busan' };
  const OLD = { 'HQ-R1': ['NocRead'], 'HQ-D1': [], 'HQ-A1': ['private'], 'BS-R1': ['public', 'NocRead'] };
  ALT['nf-05c-snmp-standard'] = {
    steps: [
      ...Object.keys(LOC).map((d) => ({ device: d, config: `snmp-server contact noc-team
        snmp-server location ${LOC[d]}
        access-list 20 permit ${NOC}
        snmp-server community NuriMon26 ro 20
        ${OLD[d].map((c) => `no snmp-server community ${c}`).join('\n')}
        snmp-server enable traps
        snmp-server host ${NOC} traps version 2c NuriMon26` })),
      ...Object.keys(LOC).map((d) => ({ device: d, exec: ['write memory'] })),
    ],
  };
}

// ---- nf-06a: one vty 0 15 block, 1024-bit key, ACL before the users
{
  const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'HQ-A2'];
  ALT['nf-06a-ssh-mgmt-access'] = {
    steps: [
      { device: 'HQ-A2', config: 'ip default-gateway 10.20.99.1\nint vlan 99\nip add 10.20.99.12 255.255.255.0\nno shut' },
      ...DEVS.map((d) => ({ device: d, config: `ip access-list standard MGMT-ONLY
        permit 10.20.99.0 0.0.0.255
        exit
        username audit privilege 1 secret Audit#26
        username netops privilege 15 secret NetOps#26
        ip domain-name nurimarket.example
        crypto key generate rsa general-keys modulus 1024
        ip ssh version 2
        line vty 0 15
        access-class MGMT-ONLY in
        transport input ssh
        no password
        login local
        exec-timeout 10 0
        line con 0
        exec-timeout 10 0
        login local` })),
      ...DEVS.map((d) => ({ device: d, exec: ['write memory'] })),
    ],
  };
}

// ---- nf-07a: explicit trunk list, ticket number first in the description, write memory
{
  const f = (d, w) => `${d}-OPS0701-${w}.cfg`;
  ALT['nf-07a-change-window'] = {
    steps: [
      { device: 'BS-SW1', exec: ['copy running-config tftp:', NOC, f('BS-SW1', 'pre')] },
      { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, f('BS-R1', 'pre')] },
      { device: 'BS-R1', config: `ip dhcp excluded-address 10.30.201.1 10.30.201.10
        ip dhcp pool PACK-LINE
        default-router 10.30.201.1
        dns-server ${NOC}
        network 10.30.201.0 255.255.255.0
        int gi0/1.201
        encapsulation dot1Q 201
        ip add 10.30.201.1 255.255.255.0
        description OPS-0701 PACK-LINE gateway
        router ospf 1
        network 10.30.201.0 0.0.0.255 area 0` },
      { device: 'BS-SW1', config: `vlan 201
        name PACK-LINE
        int gi0/1
        switchport trunk allowed vlan 10,99,201
        int range fa0/10 - 12
        switchport access vlan 201
        switchport mode access` },
      { host: 'PK-PC1', dhcp: true },
      { device: 'BS-SW1', exec: ['write memory'] },
      { device: 'BS-R1', exec: ['write memory'] },
      { device: 'BS-SW1', exec: ['copy running-config tftp:', NOC, f('BS-SW1', 'post')] },
      { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, f('BS-R1', 'post')] },
    ],
  };
}

// ---- nf-07b: undo the two changed lines by hand instead of replacing the file, then save
ALT['nf-07b-config-rollback'] = {
  steps: [
    { device: 'BS-R1', exec: ['copy running-config tftp:', NOC, 'BS-R1-OPS0702-fail.cfg'] },
    { device: 'BS-R1', config: 'no ip route 10.20.10.0 255.255.255.0 10.30.10.254\nrouter ospf 1\nnetwork 10.30.10.0 0.0.0.255 area 0' },
    { device: 'BS-R1', exec: ['write memory'] },
  ],
};

// ---- nf-08a: short forms, vty 0 4 + 5 15, standard applied device by device
{
  const DEVS = ['HQ-R1', 'HQ-D1', 'HQ-A1', 'BS-R1'];
  const VIA = { 'HQ-R1': 'tftp', 'HQ-D1': 'tftp', 'HQ-A1': 'ftp', 'BS-R1': 'ftp' };
  const NTP = { 'HQ-R1': NOC, 'HQ-D1': '10.0.20.1', 'HQ-A1': '10.0.20.1', 'BS-R1': NOC };
  const LOC = { 'HQ-R1': 'Nurimarket-HQ', 'HQ-D1': 'Nurimarket-HQ', 'HQ-A1': 'Nurimarket-HQ', 'BS-R1': 'Nurimarket-Busan' };
  const f = (d, w) => `${d}-OPS0801-${w}.cfg`;
  const vty = (r) => `line vty ${r}\nlogin local\ntransport input ssh\naccess-class MGMT-ONLY in\nno password`;
  ALT['nf-08a-ops-review'] = {
    steps: [
      { device: 'HQ-A1', config: 'ip default-gateway 10.20.99.1\nint vlan 99\nip add 10.20.99.11 255.255.255.0\nno shut\nip ftp username nocbackup\nip ftp password Bk#Nuri26' },
      { device: 'BS-R1', config: 'ip ftp username nocbackup\nip ftp password Bk#Nuri26' },
      ...DEVS.map((d) => ({ device: d, exec: [`copy running-config ${VIA[d]}:`, NOC, f(d, 'pre')] })),
      ...DEVS.map((d) => ({ device: d, config: `${d === 'BS-R1' ? 'no snmp-server community public\n' : ''}clock timezone KST 9 0
        ntp authenticate
        ntp authentication-key 1 md5 NuriTime26
        ntp trusted-key 1
        ntp server ${NTP[d]} key 1
        logging ${NOC}
        logging trap 6
        service timestamps log datetime msec
        lldp run
        access-list 20 permit ${NOC}
        snmp-server community NuriMon26 ro 20
        snmp-server contact noc-team
        snmp-server location ${LOC[d]}
        snmp-server enable traps
        snmp-server host ${NOC} version 2c NuriMon26
        ip domain-name nurimarket.example
        crypto key generate rsa general-keys modulus 1024
        ip ssh version 2
        username netops privilege 15 secret NetOps#26
        ip access-list standard MGMT-ONLY
        permit 10.20.99.0 0.0.0.255
        exit
        ${vty('0 4')}
        ${vty('5 15')}${d === 'HQ-R1' ? '\nint gi0/2\nno cdp enable\nno lldp transmit' : ''}` })),
      ...DEVS.map((d) => ({ device: d, exec: ['write memory'] })),
      ...DEVS.map((d) => ({ device: d, exec: [`copy running-config ${VIA[d]}:`, NOC, f(d, 'post')] })),
    ],
  };
}

for (const id of IDS) {
  test(`labs-ndnf ${id}: second solution scores 100% and survives reload`, () => {
    const lab = LABS[id];
    const net = solve(id, ALT[id]);
    assert.deepEqual(failed(net, lab), []);
    assert.deepEqual(failed(createNetwork(JSON.parse(JSON.stringify(net.toJSON()))), lab), [], 'after reload');
  });
}

// ================================================================ (b) wrong answers
// [lab id, description, (reference solution clone) => mutated solution, expected failing check ids]
const MUTATIONS = [
  // nd-01a
  ['nd-01a-addressing', 'OFFICE gateway on the last address', (s) => {
    sub(s, 'CORE1', 'ip address 10.80.201.1 255.255.255.128', 'ip address 10.80.201.126 255.255.255.128');
    s.hosts['PC-ST1'].gw = '10.80.201.126';
    s.hosts['PC-ST2'].gw = '10.80.201.126';
    return s;
  }, ['s10']],
  ['nd-01a-addressing', 'EDGE without the block route', (s) => dropLine(s, 'EDGE', 'ip route 10.80.200.0 255.255.254.0 10.80.201.178'), ['r-edge', 'r-core2']],
  ['nd-01a-addressing', 'ACC3 without default gateway', (s) => dropLine(s, 'ACC3', 'ip default-gateway 10.80.201.161'), ['m-acc3']],
  // the router proxy-ARPs for the off-subnet gateway address (IOS default), so traffic flows; the host check still fails
  ['nd-01a-addressing', 'ADMIN with the OFFICE gateway', (s) => { s.hosts.ADMIN.gw = '10.80.201.1'; return s; }, ['h-admin']],
  // nd-03b
  ['nd-03b-failover', 'CORE1 Vlan10 decrement 10', (s) => sub(s, 'CORE1', 'standby 10 track GigabitEthernet0/1 20', 'standby 10 track GigabitEthernet0/1 10'), ['tr-c1-10', 'fo1-hsrp', 'fo1-path']],
  ['nd-03b-failover', 'CORE1 Vlan99 not tracked', (s) => dropLine(s, 'CORE1', 'standby 99 track GigabitEthernet0/1 20'), ['tr-c1-99', 'fo1-hsrp']],
  ['nd-03b-failover', 'CORE2 tracks the Po1 member', (s) => sub(s, 'CORE2', 'track GigabitEthernet0/1', 'track FastEthernet0/23'), ['tr-c2-20', 'tr-c2-100', 'fo2-hsrp', 'fo2-path']],
  // nd-04b
  ['nd-04b-wireless', 'CORE2 Vlan40 not passive', (s) => dropLine(s, 'CORE2', 'passive-interface vlan 40'), ['passive-c2']],
  ['nd-04b-wireless', 'AP pool without option 43', (s) => dropLine(s, 'CORE1', 'option 43 hex f104.0a50.6405'), ['ap-pool', 'lap1', 'lap2', 'sc1', 'sc2', 'sc1-ip', 'sc2-ip', 'sc1-srv', 'sc2-dns']],
  ['nd-04b-wireless', 'ACC3 uplinks without VLAN 40', (s) => sub(s, 'ACC3','interface range gi0/1 - 2\n        switchport trunk allowed vlan add 40', ''), ['tr-acc3', 'sc1-ip', 'sc2-ip', 'sc1-srv', 'sc2-dns']],
  ['nd-04b-wireless', 'SC-2 with the wrong PSK', (s) => { s.wireless['SC-2'].psk = 'Scan#Nuri25'; return s; }, ['sc2', 'sc2-ip', 'sc2-dns']],
  // nd-05b
  ['nd-05b-final', 'CORE-B wins VLAN 10 (priority 120)', (s) => sub(s, 'CORE-B', 'standby 10 preempt', 'standby 10 priority 120\n  standby 10 preempt'), ['h-a10', 'h-b10']],
  ['nd-05b-final', 'CORE-B without the warehouse policy', (s) => dropLine(s, 'CORE-B', 'ip access-group WH-POLICY in'), ['pol-wh-mgmt', 'pol-wh-of']],
  ['nd-05b-final', 'EDGE without the web port forward', (s) => dropLine(s, 'EDGE', 'ip nat inside source static tcp 10.80.130.171 80 interface gi0/2 80'), ['pf']],
  ['nd-05b-final', 'ADMIN uses the CORE-A address as gateway', (s) => { s.hosts.ADMIN.gw = '10.80.130.130'; return s; }, ['fo-core']],
  // nf-01a
  ['nf-01a-backup-restore', 'BS-R1 without FTP account', (s) => dropSteps(s, (st) => st.device === 'BS-R1' && st.config), ['ftp-user', 'bk-bsr1']],
  ['nf-01a-backup-restore', 'HQ-A1 startup-config not restored', (s) => dropSteps(s, (st) => st.device === 'HQ-A1' && /write erase|startup-config|reload/.test(st.exec?.[0] || '')), ['rs-startup', 'rs-saved']],
  ['nf-01a-backup-restore', 'HQ-D1 backup under another name', (s) => sub(s, 'HQ-D1', 'HQ-D1-20261206-base.cfg', 'HQ-D1-base.cfg'), ['bk-hqd1']],
  // nf-01b
  ['nf-01b-unsaved-reload', 'typed by hand without the OSPF network', (s) => {
    s.steps = [
      { device: 'BS-R1', config: 'interface GigabitEthernet0/2\n description WAREHOUSE-LAN\n ip address 10.30.20.1 255.255.255.0\n no shutdown' },
      { device: 'BS-R1', exec: ['copy running-config startup-config', ''] },
    ];
    return s;
  }, ['wh-ping', 'hq-route', 'startup']],
  ['nf-01b-unsaved-reload', 'not saved', (s) => dropSteps(s, execHas('BS-R1', 'copy running-config startup-config')), ['startup', 'saved']],
  // a merge (copy tftp: running-config) does not run "no shutdown" for lines that are not in the file
  ['nf-01b-unsaved-reload', 'merged but Gi0/2 left shut down', (s) => dropSteps(s, (st) => st.device === 'BS-R1' && st.config?.includes('no shutdown')), ['wh-ping', 'gi2', 'hq-route']],
  ['nf-01b-unsaved-reload', 'typed by hand without the description', (s) => {
    s.steps = [
      { device: 'BS-R1', config: 'interface GigabitEthernet0/2\n ip address 10.30.20.1 255.255.255.0\n no shutdown\nrouter ospf 1\n network 10.30.20.0 0.0.0.255 area 0' },
      { device: 'BS-R1', exec: ['copy running-config startup-config', ''] },
    ];
    return s;
  }, ['desc', 'startup']],
  // nf-02b
  ['nf-02b-flash-space-upgrade', 'npe image deleted without backup', (s) => dropSteps(s, (st) => st.exec?.[0] === 'copy flash: tftp:' && st.exec[1].includes('npe')), ['bk-npe']],
  ['nf-02b-flash-space-upgrade', 'no fallback boot line', (s) => sub(s, 'HQ-R1', '\nboot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin', ''), ['boot']],
  ['nf-02b-flash-space-upgrade', 'no reload', (s) => dropSteps(s, execHas('HQ-R1', 'reload')), ['version']],
  // nf-03b
  ['nf-03b-switch-password-recovery', 'old configuration not loaded back', (s) => {
    s.steps[3].input = ['no', '', 'enable', 'configure terminal', 'enable secret A2-Recover26', 'line con 0', 'password A2-Con26', 'login', 'end', 'write memory'];
    return s;
  }, ['mgmt', 'user', 'vlan']],
  ['nf-03b-switch-password-recovery', 'not saved', (s) => { s.steps[3].input = s.steps[3].input.filter((l) => l !== 'write memory'); return s; }, ['saved-secret', 'saved']],
  ['nf-03b-switch-password-recovery', 'console password not set', (s) => { s.steps[3].input = s.steps[3].input.filter((l) => l !== 'password A2-Con26'); return s; }, ['login']],
  // nf-03c
  ['nf-03c-rommon-image-restore', 'no boot system line', (s) => dropSteps(s, (st) => st.config), ['boot', 'saved-boot']],
  ['nf-03c-rommon-image-restore', 'not saved', (s) => dropSteps(s, execHas('BS-R1', 'copy running-config startup-config')), ['saved-boot', 'saved']],
  ['nf-03c-rommon-image-restore', 'wrong ROM monitor gateway', (s) => sub(s, 'BS-R1', 'DEFAULT_GATEWAY=10.255.0.5', 'DEFAULT_GATEWAY=10.255.0.1'), ['flash', 'version', 'ping', 'ospf', 'boot', 'saved-boot', 'saved']],
  // nf-04b
  ['nf-04b-ntp-hierarchy', 'HQ-A1 syncs to NOC-SRV directly', (s) => sub(s, 'HQ-A1', 'ntp server 10.0.20.1 key 1', `ntp server ${NOC} key 1`), ['ntp-hqa1']],
  ['nf-04b-ntp-hierarchy', 'BS-R1 wrong key', (s) => sub(s, 'BS-R1', 'md5 NuriTime26', 'md5 NuriTime25'), ['ntp-bsr1']],
  ['nf-04b-ntp-hierarchy', 'HQ-D1 keeps the retired server', (s) => dropLine(s, 'HQ-D1', 'no ntp server 10.20.100.99'), ['old']],
  ['nf-04b-ntp-hierarchy', 'HQ-R1 key not trusted', (s) => dropLine(s, 'HQ-R1', 'ntp trusted-key 1'), ['auth-hq-r1', 'ntp-hqr1', 'ntp-hqd1', 'ntp-hqa1']],
  // nf-04c
  ['nf-04c-syslog-collection', 'BS-R1 keeps the retired server', (s) => sub(s, 'BS-R1', 'no logging host 10.20.100.99\n', ''), ['old']],
  ['nf-04c-syslog-collection', 'HQ-A1 without source interface', (s) => dropLine(s, 'HQ-A1', 'logging source-interface Vlan99'), ['src-hq-a1']],
  ['nf-04c-syslog-collection', 'HQ-D1 trap level warnings', (s) => sub(s, 'HQ-D1', 'logging trap informational', 'logging trap warnings'), ['log-hq-d1']],
  ['nf-04c-syslog-collection', 'BS-R1 Gi0/1 left down after the test', (s) => dropSteps(s, (st) => st.device === 'BS-R1' && st.config?.includes('no shutdown')), ['link']],
  // nf-05b
  ['nf-05b-neighbor-discovery-docs', 'CDP left on the ISP port', (s) => dropLine(s, 'HQ-R1', 'no cdp enable'), ['isp-cdp']],
  ['nf-05b-neighbor-discovery-docs', 'LLDP still sent to the ISP', (s) => dropLine(s, 'HQ-R1', 'no lldp transmit'), ['isp-lldp']],
  ['nf-05b-neighbor-discovery-docs', 'BS-SW1 without LLDP', (s) => dropLine(s, 'BS-SW1', 'lldp run'), ['lldp-bssw1']],
  ['nf-05b-neighbor-discovery-docs', 'CDP turned off globally on HQ-R1', (s) => sub(s, 'HQ-R1', 'interface GigabitEthernet0/2\n no cdp enable', 'no cdp run\ninterface GigabitEthernet0/2'), ['isp-cdp', 'cdp-inside']],
  // nf-05c
  ['nf-05c-snmp-standard', 'BS-R1 keeps public', (s) => sub(s, 'BS-R1', 'no snmp-server community public\n', ''), ['only-bs-r1']],
  ['nf-05c-snmp-standard', 'HQ-D1 community without ACL', (s) => sub(s, 'HQ-D1', 'snmp-server community NuriMon26 RO 20', 'snmp-server community NuriMon26 RO'), ['comm-hq-d1']],
  ['nf-05c-snmp-standard', 'HQ-A1 short location', (s) => sub(s, 'HQ-A1', 'snmp-server location Nurimarket-HQ', 'snmp-server location HQ'), ['loc-hq-a1']],
  ['nf-05c-snmp-standard', 'HQ-R1 traps not enabled', (s) => dropLine(s, 'HQ-R1', 'snmp-server enable traps'), ['trap-hq-r1']],
  // nf-06a
  ['nf-06a-ssh-mgmt-access', 'HQ-D1 vty 0 4 still takes telnet', (s) => sub(s, 'HQ-D1', 'login local\n        transport input ssh\n        access-class MGMT-ONLY in\n        exec-timeout 10 0\n        line vty 5 15', 'login local\n        access-class MGMT-ONLY in\n        exec-timeout 10 0\n        line vty 5 15'), ['telnet-hq-d1']],
  ['nf-06a-ssh-mgmt-access', 'HQ-A1 vty without access-class', (s) => dropLine(s, 'HQ-A1', 'access-class MGMT-ONLY in'), ['user-hq-a1']],
  ['nf-06a-ssh-mgmt-access', 'audit gets privilege 15', (s) => sub(s, 'HQ-R1', 'username audit privilege 1 ', 'username audit privilege 15 '), ['audit']],
  ['nf-06a-ssh-mgmt-access', 'HQ-A2 without default gateway', (s) => dropLine(s, 'HQ-A2', 'ip default-gateway 10.20.99.1'), ['a2-mgmt']],
  // nf-07a
  ['nf-07a-change-window', 'trunk list replaced instead of added', (s) => sub(s, 'BS-SW1', 'switchport trunk allowed vlan add 201', 'switchport trunk allowed vlan 201'), ['trunk', 'keep', 'post-sw']],
  ['nf-07a-change-window', 'VLAN 201 not in OSPF', (s) => dropLine(s, 'BS-R1', 'network 10.30.201.0 0.0.0.255 area 0'), ['hq-route', 'pk-dns']],
  ['nf-07a-change-window', 'no DHCP exclusion', (s) => dropLine(s, 'BS-R1', 'ip dhcp excluded-address 10.30.201.1 10.30.201.10'), ['excl']],
  ['nf-07a-change-window', 'pre backups taken after the change', (s) => {
    const pre = s.steps.splice(0, 2);
    s.steps.splice(3, 0, ...pre);
    return s;
  }, ['pre-r1', 'pre-sw']],
  // nf-07b
  ['nf-07b-config-rollback', 'merge only, then save', (s) => {
    s.steps = s.steps.filter((st) => !/startup-config|reload/.test(st.exec?.[0] || ''));
    s.steps.push({ device: 'BS-R1', exec: ['copy running-config startup-config', ''] });
    return s;
  }, ['no-bad-route', 'reach-user', 'startup']],
  ['nf-07b-config-rollback', 'failed config not kept', (s) => dropSteps(s, execHas('BS-R1', 'copy running-config tftp:')), ['fail-bk']],
  ['nf-07b-config-rollback', 'startup replaced but no reload', (s) => dropSteps(s, (st) => /running-config$|reload/.test(st.exec?.[0] || '') && !st.exec[0].includes('tftp:') || st.exec?.[0] === 'copy tftp: running-config'), ['no-bad-route', 'lan-ospf', 'hq-route', 'reach-noc', 'reach-user', 'saved']],
  // nf-08a
  ['nf-08a-ops-review', 'BS-R1 keeps public', (s) => dropSteps(s, (st) => st.device === 'BS-R1' && st.config === 'no snmp-server community public'), ['snmp-bs']],
  ['nf-08a-ops-review', 'HQ-D1 syncs to NOC-SRV directly', (s) => sub(s, 'HQ-D1', 'ntp server 10.0.20.1 key 1', `ntp server ${NOC} key 1`), ['ntp-hq-d1']],
  ['nf-08a-ops-review', 'HQ-R1 vty takes telnet too', (s) => sub(s, 'HQ-R1', 'transport input ssh', 'transport input ssh telnet'), ['telnet', 'post-hq-r1']],
  ['nf-08a-ops-review', 'pre backups taken after the standard', (s) => {
    const pre = s.steps.filter((st) => st.exec?.[2]?.endsWith('-pre.cfg'));
    s.steps = s.steps.filter((st) => !pre.includes(st));
    const at = s.steps.findIndex((st) => st.exec?.[0] === 'copy running-config startup-config');
    s.steps.splice(at, 0, ...pre);
    return s;
  }, ['pre-hq-r1', 'pre-hq-d1', 'pre-hq-a1', 'pre-bs-r1']],
];

for (const [id, name, mutate, fails] of MUTATIONS) {
  test(`labs-ndnf ${id}: wrong answer "${name}" fails ${fails.join(', ')}`, () => {
    const lab = LABS[id];
    assert.deepEqual(failed(solve(id, mutate(ref(id))), lab), [...fails].sort());
  });
}

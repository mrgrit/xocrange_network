// [ops] IOS file systems, TFTP/FTP copy, boot system, reload, ROM monitor and password recovery.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, openTerminal, powerCycle, sendBreak } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution, kit, runStep } from '../tools/lab-kit.mjs';
import { tftpStore, ftpStore, findFlash } from '../src/engine/storage.js';
import { runningConfig } from '../src/ios/runconfig.js';
import backupLab from '../labs/src/nf-02a-backup-upgrade.mjs';
import recoveryLab from '../labs/src/nf-03a-password-recovery.mjs';

const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';

// R1 -- SW1 -- SRV, and R1 -- R2 (R2 reaches SRV through R1)
function basic() {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R1'); L.dev('router', 'R2'); L.dev('switch', 'SW1'); L.dev('server', 'SRV');
  L.link('R1', 'Gi0/0', 'SW1', 'Fa0/1'); L.link('SRV', 'Fa0', 'SW1', 'Fa0/2'); L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
  L.cfg('R1', 'hostname R1\ninterface g0/0\n ip address 10.0.0.1 255.255.255.0\n no shutdown\ninterface g0/1\n ip address 10.1.0.1 255.255.255.252\n no shutdown');
  L.cfg('R2', 'hostname R2\ninterface g0/0\n ip address 10.1.0.2 255.255.255.252\n no shutdown\nip route 0.0.0.0 0.0.0.0 10.1.0.1');
  L.cfg('SW1', 'hostname SW1\ninterface vlan1\n ip address 10.0.0.2 255.255.255.0\n no shutdown\nip default-gateway 10.0.0.1');
  L.host('SRV', { ip: '10.0.0.10/24', gw: '10.0.0.1' });
  return net;
}
const run = (net, id, cmds) => runCommands(net, id, cmds);
const srvFile = (net, name) => tftpStore(net.devices.get('SRV')).files.find((f) => f.name === name);

function session(net, id, lines) {
  const t = openTerminal(net, id);
  const out = [t.start() || ''];
  for (const l of lines) { out.push(t.prompt() + l); out.push(t.input(l)); }
  out.push(t.prompt());
  return { t, text: out.join('\n') };
}

test('flash, nvram and show version reflect the platform and its state', () => {
  const net = basic();
  const v = run(net, 'R1', ['show version']);
  assert.match(v, /Cisco IOS Software, C2900 Software \(C2900-UNIVERSALK9-M\), Version 15\.1\(4\)M4/);
  assert.match(v, /R1 uptime is 0 minutes/);
  assert.match(v, new RegExp(`System image file is "flash:${OLD.replace(/\./g, '\\.')}"`));
  assert.match(v, /Configuration register is 0x2102$/);
  assert.match(run(net, 'R1', ['show flash:']), /1\s+33591768 .* c2900-universalk9-mz\.SPA\.151-4\.M4\.bin\n\n222895656 bytes available \(33591768 bytes used\)/);
  assert.match(run(net, 'SW1', ['show flash:']), /c2960-lanbasek9-mz\.150-2\.SE4\.bin\n.*vlan\.dat\n\n64016384 bytes total/);
  assert.match(run(net, 'SW1', ['show version']), /Configuration register is 0xF$/);
  assert.doesNotMatch(run(net, 'R1', ['dir nvram:']), /startup-config/);
  run(net, 'R1', ['copy running-config startup-config', '']);
  assert.match(run(net, 'R1', ['dir nvram:']), /\d+\s+<no date>\s+startup-config/);
  // a saved switch keeps its startup-config in flash:config.text
  run(net, 'SW1', ['write memory']);
  assert.match(run(net, 'SW1', ['dir flash:']), /config\.text/);
  assert.match(run(net, 'SW1', ['show boot']), /BOOT path-list\s+:/);
  assert.match(run(net, 'R1', ['show boot']), /% Invalid input/);
  // config-register
  const r = run(net, 'R1', ['configure terminal', 'config-register 0x2142', 'end', 'show version']);
  assert.match(r, /Configuration register is 0x2102 \(will be 0x2142 at next reload\)/);
  assert.match(runningConfig(net, net.devices.get('R1')), /^config-register 0x2142$/m);
  assert.match(run(net, 'SW1', ['configure terminal', 'config-register 0x2142']), /% Invalid input/);
});

test('copy running-config/startup-config/flash to and from TFTP with IOS dialogs', () => {
  const net = basic();
  const up = run(net, 'R1', ['copy running-config tftp:', '10.0.0.10', '']);
  assert.match(up, /Address or name of remote host \[\]\? 10\.0\.0\.10\nDestination filename \[R1-confg\]\? \n!+\n\d+ bytes copied in [\d.]+ secs/);
  assert.match(srvFile(net, 'R1-confg').content, /^hostname R1$/m);
  // URL form, explicit names
  run(net, 'R2', ['copy running-config tftp://10.0.0.10/r2.cfg', '', '']);
  assert.match(srvFile(net, 'r2.cfg').content, /^hostname R2$/m);
  assert.match(run(net, 'R2', ['copy startup-config tftp:', '10.0.0.10', '']), /%Error opening nvram:\/startup-config \(No such file or directory\)/);
  // restore into running-config (merge) and startup-config
  tftpStore(net.devices.get('SRV')).files.push({ name: 'add.cfg', size: 30, kind: 'text', content: 'ip domain-name lab.test\n' });
  const dn = run(net, 'R2', ['copy tftp: running-config', '10.0.0.10', 'add.cfg', '']);
  assert.match(dn, /Accessing tftp:\/\/10\.0\.0\.10\/add\.cfg\.\.\.\nLoading add\.cfg from 10\.0\.0\.10 \(via GigabitEthernet0\/0\): !\n\[OK - 30 bytes\]/);
  assert.match(runningConfig(net, net.devices.get('R2')), /^ip domain-name lab\.test$/m);
  run(net, 'R2', ['copy tftp://10.0.0.10/r2.cfg startup-config', '', '', '']);
  assert.match(run(net, 'R2', ['show startup-config']), /hostname R2/);
  // images: flash to tftp, tftp to flash
  run(net, 'R1', ['copy flash: tftp:', OLD, '10.0.0.10', 'r1-backup.bin']);
  assert.equal(srvFile(net, 'r1-backup.bin').size, 33591768);
  const img = run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', NEW, '']);
  assert.match(img, /\[OK - 108140024 bytes\]\n\n108140024 bytes copied/);
  assert.ok(findFlash(net.devices.get('R1'), NEW));
  // same name again: overwrite prompt
  assert.match(run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', NEW, '', '']), /%Warning:There is a file already existing with this name\nDo you want to over write\? \[confirm\]/);
  // errors: unknown file, no server, no space
  assert.match(run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', 'nope.bin', '']), /%Error opening tftp:\/\/10\.0\.0\.10\/nope\.bin \(No such file or directory\)/);
  assert.match(run(net, 'R1', ['copy running-config tftp:', '10.0.0.99', '']), /%Error opening tftp:\/\/10\.0\.0\.99\/R1-confg \(Timed out\)/);
  assert.match(run(net, 'SW1', ['copy tftp: flash:', '10.0.0.10', NEW, '']), /%Error copying tftp:\/\/10\.0\.0\.10\/.* \(Not enough space on device\)/);
  // TFTP service off: no answer
  tftpStore(net.devices.get('SRV')).enabled = false;
  assert.match(run(net, 'R1', ['copy running-config tftp:', '10.0.0.10', '']), /\(Timed out\)/);
});

test('TFTP crosses the simulated network: ACLs on the path decide, port 69 alone is not enough', () => {
  const net = basic();
  // R1 filters traffic towards the server LAN (R2 -> SRV is transit traffic)
  run(net, 'R1', ['configure terminal', 'ip access-list extended TO-SRV', 'permit udp any host 10.0.0.10 eq tftp', 'permit icmp any any', 'deny ip any any', 'interface g0/0', 'ip access-group TO-SRV out', 'end']);
  assert.match(run(net, 'R2', ['ping 10.0.0.10']), /Success rate is [1-9]\d* percent/);
  assert.match(run(net, 'R2', ['copy running-config tftp:', '10.0.0.10', '']), /\(Timed out\)/, 'data phase uses ephemeral ports');
  assert.equal(srvFile(net, 'R2-confg'), undefined);
  run(net, 'R1', ['configure terminal', 'ip access-list extended TO-SRV', '5 permit udp host 10.1.0.2 host 10.0.0.10', 'end']);
  assert.match(run(net, 'R2', ['copy running-config tftp:', '10.0.0.10', '']), /bytes copied/);
  assert.ok(srvFile(net, 'R2-confg'));
  // the source interface setting changes the address the server sees
  run(net, 'R2', ['configure terminal', 'interface loopback0', 'ip address 2.2.2.2 255.255.255.255', 'exit', 'ip tftp source-interface loopback0', 'end']);
  assert.match(run(net, 'R2', ['copy running-config tftp:', '10.0.0.10', 'lo.cfg']), /Timed out/, 'R1 has no route back to 2.2.2.2 and the ACL denies it');
  assert.match(runningConfig(net, net.devices.get('R2')), /^ip tftp source-interface Loopback0$/m);
});

test('FTP copy uses the router credentials and the server accounts', () => {
  const net = basic();
  assert.match(run(net, 'R1', ['copy running-config ftp:', '10.0.0.10', '']), /\(Incorrect Login\/Password\)/);
  run(net, 'R1', ['configure terminal', 'ip ftp username cisco', 'ip ftp password cisco', 'end']);
  assert.match(run(net, 'R1', ['copy running-config ftp:', '10.0.0.10', '']), /Writing R1-confg !+\n\d+ bytes copied/);
  assert.ok(ftpStore(net.devices.get('SRV')).files.find((f) => f.name === 'R1-confg'));
  assert.match(run(net, 'R2', ['copy ftp://cisco:cisco@10.0.0.10/R1-confg flash:', '', '', '']), /\[OK - \d+ bytes\]/);
  assert.ok(findFlash(net.devices.get('R2'), 'R1-confg'));
  assert.match(runningConfig(net, net.devices.get('R1')), /^ip ftp username cisco\nip ftp password cisco$/m);
  net.devices.get('SRV').host.services.ftp.enabled = false;
  assert.match(run(net, 'R1', ['copy running-config ftp:', '10.0.0.10', '']), /\(Connection refused by remote host\)/);
});

test('delete, rename, erase and local copies on flash', () => {
  const net = basic();
  run(net, 'R1', ['copy running-config flash:r1.cfg', '']);
  assert.ok(findFlash(net.devices.get('R1'), 'r1.cfg'));
  run(net, 'R1', ['rename flash:r1.cfg flash:r1-old.cfg', '']);
  assert.ok(findFlash(net.devices.get('R1'), 'r1-old.cfg'));
  const d = run(net, 'R1', ['delete flash:r1-old.cfg', '', '']);
  assert.match(d, /Delete filename \[r1-old\.cfg\]\? \nDelete flash:\/r1-old\.cfg\? \[confirm\]/);
  assert.equal(findFlash(net.devices.get('R1'), 'r1-old.cfg'), null);
  assert.match(run(net, 'R1', ['delete flash:none.bin', '']), /%Error deleting flash:\/none\.bin \(No such file or directory\)/);
  // vlan.dat on a switch clears the VLAN database
  run(net, 'SW1', ['configure terminal', 'vlan 10', 'end']);
  run(net, 'SW1', ['delete flash:vlan.dat', '', '']);
  assert.equal(net.devices.get('SW1').cfg.vlans.has(10), false);
  // erase flash: then reload -> ROM monitor
  run(net, 'R1', ['erase flash:', '']);
  assert.match(run(net, 'R1', ['dir']), /No files in directory/);
  const r = run(net, 'R1', ['reload', '', 'dir flash:']);
  assert.match(r, /boot: cannot determine first file name on device "flash:"/);
  assert.match(r, /rommon 1 > dir flash:/);
});

test('reload boots the boot system image, falls back to the first image, keeps startup-config', () => {
  const net = basic();
  run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', NEW, '']);
  run(net, 'R1', ['configure terminal', 'boot system flash:missing.bin', `boot system flash:${NEW}`, 'end', 'write memory']);
  const r = run(net, 'R1', ['reload', '']);
  assert.match(r, /boot of "flash:missing\.bin" failed/);
  assert.match(r, /Version 15\.5\(3\)M4a/);
  assert.match(r, /Press RETURN to get started!/);
  assert.match(run(net, 'R1', ['show version']), /System returned to ROM by reload\nSystem image file is "flash:c2900-universalk9-mz\.SPA\.155-3\.M4a\.bin"/);
  assert.match(runningConfig(net, net.devices.get('R1')), /^boot-start-marker\nboot system flash:missing\.bin\nboot system flash:c2900-universalk9-mz\.SPA\.155-3\.M4a\.bin\nboot-end-marker$/m);
  // boot system that is not saved has no effect
  run(net, 'R1', ['configure terminal', 'no boot system', 'end']);
  assert.match(run(net, 'R1', ['reload', 'no', '']), /Version 15\.5\(3\)M4a/);
  // a switch image is refused by the router
  run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', 'c2960-lanbasek9-mz.152-2.E6.bin', '', 'configure terminal', 'no boot system', 'boot system flash:c2960-lanbasek9-mz.152-2.E6.bin', 'end', 'write memory']);
  const r2 = run(net, 'R1', ['reload', '']);
  assert.match(r2, /error returned: Invalid image for platform/);
  assert.match(r2, /Version 15\.1\(4\)M4/, 'first bootable image in flash');
  // no startup-config: initial configuration dialog
  run(net, 'R2', ['write erase', '']);
  const r3 = run(net, 'R2', ['reload', '', 'no', '', '']); // the console waits for RETURN after the boot
  assert.match(r3, /--- System Configuration Dialog ---\n\nWould you like to enter the initial configuration dialog\? \[yes\/no\]: no\n\n\nPress RETURN to get started!/);
  assert.match(r3, /Router>$/);
});

test('Break is only accepted while booting; rommon confreg 0x2142 skips the startup-config', () => {
  const net = basic();
  run(net, 'R1', ['configure terminal', 'enable secret Lost1', 'end', 'write memory']);
  assert.equal(sendBreak(net, 'R1'), null, 'IOS is up: 0x2102 ignores Break');
  powerCycle(net, 'R1');
  assert.match(sendBreak(net, 'R1'), /monitor: command "boot" aborted due to user interrupt/);
  assert.equal(net.devices.get('R1').ops.state, 'rommon');
  assert.match(run(net, 'R1', ['dir flash:']), /rommon 1 > dir flash:\n\s+File size\s+Checksum\s+File name\n\s+33591768 bytes/);
  assert.match(run(net, 'R1', ['show version']), /monitor: command "show" not found/);
  const s = session(net, 'R1', ['confreg', 'confreg 0x2142', 'reset']);
  assert.match(s.text, /^rommon \d+ > confreg\n\n {4}Configuration Summary\n\(Virtual Configuration Register: 0x2102\)/m);
  assert.match(s.text, /You must reset or power cycle for new config to take effect/);
  assert.match(s.text, /Would you like to enter the initial configuration dialog\? \[yes\/no\]: $/);
  const r = s.t.input('no');
  assert.match(r, /Press RETURN to get started!/);
  assert.equal(s.t.prompt(), '', 'the console waits for RETURN');
  s.t.input('');
  assert.equal(s.t.prompt(), 'Router>');
  assert.equal(s.t.input('enable'), '');
  assert.equal(s.t.prompt(), 'Router#', 'no enable secret while the startup-config is skipped');
  assert.match(run(net, 'R1', ['show version']), /Configuration register is 0x2142$/m);
  // after the power cycle the device can be broken into again; once input arrived it cannot
  powerCycle(net, 'R1');
  run(net, 'R1', ['show clock']);
  assert.equal(sendBreak(net, 'R1'), null);
  // Break enabled in the register (bit 8 clear): accepted at any time
  run(net, 'R1', ['configure terminal', 'config-register 0x2002', 'end']);
  powerCycle(net, 'R1');
  run(net, 'R1', ['show clock']);
  assert.match(sendBreak(net, 'R1'), /aborted due to user interrupt/);
});

test('rommon tftpdnld restores an image into an empty flash over the network', () => {
  const net = basic();
  run(net, 'R1', ['erase flash:', '']);
  run(net, 'R1', ['reload', '']);
  const lines = ['tftpdnld', 'IP_ADDRESS=10.0.0.1', 'IP_SUBNET_MASK=255.255.255.0', 'DEFAULT_GATEWAY=10.0.0.10', 'TFTP_SERVER=10.0.0.10', `TFTP_FILE=${OLD}`, 'set', 'tftpdnld', 'y', 'reset'];
  const s = session(net, 'R1', lines);
  assert.match(s.text, /Missing or illegal ip address for variable IP_ADDRESS/);
  assert.match(s.text, /TFTP_FILE=c2900/);
  assert.match(s.text, /Do you wish to continue\? y\/n:  \[n\]:  y\nReceiving c2900-universalk9-mz\.SPA\.151-4\.M4\.bin from 10\.0\.0\.10 !+/);
  assert.match(s.text, /File reception completed\./);
  assert.match(s.text, /Version 15\.1\(4\)M4/);
  assert.equal(net.devices.get('R1').ops.state, 'run');
  // a server that cannot be reached
  run(net, 'R1', ['erase flash:', '']);
  run(net, 'R1', ['reload', '']);
  const f = session(net, 'R1', ['IP_ADDRESS=10.0.0.1', 'IP_SUBNET_MASK=255.255.255.0', 'DEFAULT_GATEWAY=10.0.0.10', 'TFTP_SERVER=10.0.0.99', `TFTP_FILE=${OLD}`, 'tftpdnld', 'y']);
  assert.match(f.text, /Timeout waiting for the TFTP server/);
  assert.equal(net.devices.get('R1').ops.state, 'rommon');
});

test('switch password recovery: Mode button, flash_init, rename config.text', () => {
  const net = basic();
  run(net, 'SW1', ['configure terminal', 'enable secret SwLost', 'vlan 30', 'end', 'write memory']);
  powerCycle(net, 'SW1');
  assert.match(sendBreak(net, 'SW1'), /flash_init/);
  const s = session(net, 'SW1', ['dir flash:', 'flash_init', 'dir flash:', 'rename flash:config.text flash:config.old', 'boot', 'no', '', 'enable', 'rename flash:config.old flash:config.text', '', 'copy flash:config.text system:running-config', '', 'configure terminal', 'enable secret SwNew', 'end', 'write memory']);
  assert.match(s.text, /switch: dir flash:\nflash: not initialized/);
  assert.match(s.text, /config\.text/);
  assert.match(s.text, /Switch>/);
  assert.match(s.text, /SW1#/);
  const sw = net.devices.get('SW1');
  assert.ok(sw.cfg.vlans.has(30), 'VLANs live in vlan.dat and survive');
  const login = session(net, 'SW1', ['enable', 'SwNew']);
  assert.match(login.text, /SW1#$/);
});

test('state survives save/load: flash files, register values, server files, ROM monitor', () => {
  const net = basic();
  run(net, 'R1', ['copy tftp: flash:', '10.0.0.10', NEW, '', 'configure terminal', 'config-register 0x2142', `boot system flash:${NEW}`, 'end', 'copy running-config tftp:', '10.0.0.10', '']);
  powerCycle(net, 'SW1');
  sendBreak(net, 'SW1');
  const json = JSON.parse(JSON.stringify(net.toJSON()));
  const n2 = createNetwork(json);
  const r1 = n2.devices.get('R1');
  assert.ok(findFlash(r1, NEW));
  assert.match(run(n2, 'R1', ['show version']), /Configuration register is 0x2102 \(will be 0x2142 at next reload\)/);
  assert.match(runningConfig(n2, r1), /^boot system flash:c2900/m);
  assert.match(tftpStore(n2.devices.get('SRV')).files.find((f) => f.name === 'R1-confg').content, /hostname R1/);
  assert.equal(n2.devices.get('SW1').ops.state, 'bootldr');
  assert.equal(openTerminal(n2, 'SW1').prompt(), 'switch: ');
  // devices that never used these features keep their JSON unchanged
  assert.equal(json.devices.find((d) => d.id === 'R2').ops, undefined);
});

// ---------------------------------------------------------------- labs ----
function solved(lab, steps) {
  const { json } = buildLab(lab);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  for (const st of steps) runStep(net, st);
  return net;
}
const failedIds = (net, lab) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id);

test('lab nf-02a: another correct answer scores 100% (URLs, write memory, power cycle)', () => {
  const steps = [
    { device: 'HQ', config: 'ip access-list extended DC-OUT\n 5 permit udp any host 10.20.100.10' },
    { device: 'SW-BR', exec: ['copy startup-config tftp://10.20.100.10/SW-BR-confg', '', ''] },
    { device: 'BR1', exec: ['copy running-config tftp://10.20.100.10/BR1-confg', '', ''] },
    { device: 'BR1', exec: [`copy tftp://10.20.100.10/${NEW} flash:`, '', '', ''] },
    { device: 'BR1', config: `boot system flash:${NEW}\nboot system flash:${OLD}` },
    { device: 'BR1', exec: ['copy tftp://10.20.100.10/BR1-update.cfg running-config', '', '', ''] },
    { device: 'BR1', exec: ['write memory'] },
    { device: 'BR1', action: 'power-cycle' },
    { device: 'BR1', exec: ['copy running-config tftp:', '10.20.100.10', 'BR1-after.cfg'] },
  ];
  const net = solved(backupLab, steps);
  assert.deepEqual(failedIds(net, backupLab), []);
  assert.deepEqual(failedIds(createNetwork(net.toJSON()), backupLab), []);
});

test('lab nf-02a: leaving out each key step fails its check', () => {
  const ref = backupLab.solution.steps;
  const without = (pred) => ref.filter((s) => !pred(s));
  const cases = [
    // no ACL change: every transfer times out
    [(s) => s.device === 'HQ', ['bk-br1', 'bk-sw', 'img-new', 'acl', 'version', 'bk-after']],
    [(s) => s.exec?.[0] === 'copy tftp: flash:', ['img-new', 'version']],
    [(s) => s.exec?.[1] === 'BR1-update.cfg' || s.exec?.[2] === 'BR1-update.cfg', ['merge-domain', 'merge-ntp', 'saved']],
    [(s) => s.config?.startsWith('boot system'), ['boot-order', 'version']],
    [(s) => s.exec?.[0] === 'reload', ['version']],
    [(s) => s.exec?.[2] === 'BR1-after.cfg', ['bk-after']],
    [(s) => s.device === 'SW-BR', ['bk-sw']],
  ];
  for (const [pred, expect] of cases) {
    const failed = failedIds(solved(backupLab, without(pred)), backupLab);
    for (const id of expect) assert.ok(failed.includes(id), `${id} should fail; failed: ${failed.join(',')}`);
  }
  // not saved before the reload (answering no to the save question)
  const noSave = ref.filter((s) => s.exec?.[0] !== 'copy running-config startup-config').map((s) => (s.exec?.[0] === 'reload' ? { ...s, exec: ['reload', 'no', ''] } : s));
  const failed = failedIds(solved(backupLab, noSave), backupLab);
  for (const id of ['boot-order', 'merge-domain', 'merge-ntp', 'saved', 'version']) assert.ok(failed.includes(id), `${id} should fail without saving; failed: ${failed.join(',')}`);
});

test('lab nf-03a: another correct answer scores 100% (boot, configure memory, reload check)', () => {
  const steps = [
    { device: 'EDGE', action: 'power-cycle' },
    { device: 'EDGE', action: 'break' },
    { device: 'EDGE', input: ['confreg 0x2142', 'boot'] },
    // configure memory merges like copy startup-config running-config: the interfaces stay shut until "no shutdown"
    { device: 'EDGE', input: ['no', '', 'enable', 'configure memory', 'configure terminal', 'line con 0', 'password Con21', 'exit', 'enable secret Recover21', 'interface range GigabitEthernet0/0 - 1', 'no shutdown', 'exit', 'config-register 0x2102', 'end', 'write memory'] },
    { device: 'EDGE', exec: ['reload', ''] },
  ];
  const net = solved(recoveryLab, steps);
  assert.deepEqual(failedIds(net, recoveryLab), []);
  assert.match(run(net, 'EDGE', ['show version']), /Configuration register is 0x2102$/m);
  assert.deepEqual(failedIds(createNetwork(net.toJSON()), recoveryLab), []);
});

test('lab nf-03a: leaving out each key step fails its check', () => {
  const ref = recoveryLab.solution.steps;
  const last = ref[ref.length - 1].input;
  const drop = (...cmds) => [...ref.slice(0, -1), { device: 'EDGE', input: last.filter((c, k) => !cmds.some((x) => (typeof x === 'number' ? x === k : x === c))) }];
  const i = (c) => last.indexOf(c);
  const cases = [
    [drop(i('copy startup-config running-config'), i('copy startup-config running-config') + 1), ['hostname', 'route', 'banner', 'ping', 'saved-config']],
    [drop('enable secret Recover21'), ['login', 'saved-secret']],
    [drop('password Con21'), ['login']],
    [drop('config-register 0x2102'), ['confreg', 'saved-confreg']],
    [drop('copy running-config startup-config'), ['saved-secret']],
    // the merged startup-config does not open the interfaces (IOS password recovery: "no shutdown" on each one)
    [drop(i('interface GigabitEthernet0/0') + 1, i('interface GigabitEthernet0/1') + 1), ['ping']],
    // no Break: confreg/reset lines go to IOS, the old passwords stay
    [ref.filter((s) => s.action !== 'break'), ['login', 'saved-secret']],
  ];
  for (const [steps, expect] of cases) {
    const failed = failedIds(solved(recoveryLab, steps), recoveryLab);
    for (const id of expect) assert.ok(failed.includes(id), `${id} should fail; failed: ${failed.join(',')}`);
  }
});

test('lab nf-03a starts with unknown passwords', () => {
  const { json } = buildLab(recoveryLab);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  const s = session(net, 'EDGE', ['Con21', 'Con21', 'Con21']);
  assert.match(s.text, /User Access Verification/);
  assert.match(s.text, /% Bad passwords/);
  applySolution(net, recoveryLab.solution);
  assert.equal(grade(net, recoveryLab.checks).percent, 100);
});

test('after a reload the same console asks for RETURN, then the console password', () => {
  const net = basic();
  run(net, 'R1', ['configure terminal', 'line con 0', 'password Con1', 'login', 'end', 'write memory']);
  const s = session(net, 'R1', ['Con1', 'enable', 'reload', '']);
  assert.match(s.text, /Press RETURN to get started!/);
  assert.match(s.t.input(''), /User Access Verification/);
  s.t.input('Con1');
  assert.equal(s.t.prompt(), 'R1>');
});

// [ops] Grader checks for files and console sessions.
import { openTerminal } from '../index.js';
import { tftpStore, ftpStore, findFlash } from '../engine/storage.js';

function re(s, flags = 'im') {
  return s instanceof RegExp ? s : new RegExp(s, flags);
}

export const OPS_CHECKS = {
  // file on a server: {device, file, match?, absent?, service:'tftp'|'ftp'}
  tftpFile(net, c) {
    const S = net.devices.get(c.device);
    if (S?.type !== 'server') return { ok: false, detail: 'not a server' };
    const store = c.service === 'ftp' ? ftpStore(S) : tftpStore(S);
    const f = store.files.find((x) => x.name === c.file);
    let ok = !!f;
    if (f && c.match) ok = f.content != null && re(c.match).test(f.content);
    if (c.absent) ok = !f;
    return { ok, detail: f ? `${f.name} ${f.size} bytes` : `${c.file} missing` };
  },
  // file in a router/switch flash: {device, file, absent?}
  flashFile(net, c) {
    const d = net.devices.get(c.device);
    if (!d || d.isHost) return { ok: false, detail: 'no such network device' };
    const f = findFlash(d, c.file);
    return { ok: c.absent ? !f : !!f, detail: f ? `${f.name} ${f.size} bytes` : `${c.file} missing` };
  },
  // console session from the login prompt on: {device, commands:[...], match, absent?}
  cli(net, c) {
    const t = openTerminal(net, c.device);
    const out = [t.start?.() || ''];
    for (const cmd of c.commands || []) {
      const p = t.prompt();
      const secret = t.isSecret?.();
      const r = t.input(cmd);
      out.push(`${p}${secret ? '' : cmd}`);
      if (r) out.push(r);
    }
    out.push(t.prompt());
    const text = out.join('\n');
    const hit = re(c.match).test(text);
    return { ok: c.absent ? !hit : hit, detail: text.split('\n').filter(Boolean).slice(-4).join(' | ') };
  },
};

// Grader check "wireless".
//   client (PC/laptop):          {device, ssid?, ap?, security?, expect=true}  associated as described
//   lightweight AP:              {device, wlc?, expect=true}                   joined to a controller
//   AP / wireless router / WLC:  {device, ssid, security?, channel?, hidden?, vlan?, clients?, aps?}
//                                the SSID is on the air with these settings (vlan: VLAN the SSID/WLAN uses;
//                                clients: at least n associated clients on it; aps: WLC with at least n joined APs)
import { assocOf, joinOf, failOf, ssidsOf, clientsOf, joinedAps } from '../engine/wireless.js';

const REASON = { noprofile: 'no wireless profile', wired: 'wired port in use', nossid: 'SSID not in range', security: 'security type differs', psk: 'wrong PSK', macfilter: 'MAC filtered', reject: 'RADIUS reject', radius: 'RADIUS server unreachable or unknown client', noip: 'no IP address', nocontroller: 'no controller found', unreachable: 'controller unreachable (CAPWAP)' };

export function wirelessCheck(net, c) {
  const d = net.devices.get(c.device);
  if (!d) return { ok: false, detail: 'no such device' };
  const want = c.expect !== false;
  if (d.isHost) {
    const a = assocOf(net, d.id);
    const ok = !!a && (!c.ssid || a.ssid === c.ssid) && (!c.ap || a.ap === c.ap) && (!c.security || a.security === c.security);
    const f = failOf(net, d.id);
    return { ok: ok === want, detail: a ? `${a.ssid} via ${a.ap} (${a.security})` : `not associated${f ? `: ${REASON[f.reason] || f.reason}` : ''}` };
  }
  if (d.type === 'lap') {
    const j = joinOf(net, d.id);
    const ok = !!j && (!c.wlc || j.wlc === c.wlc);
    const f = failOf(net, d.id);
    return { ok: ok === want, detail: j ? `joined ${j.wlc} (${j.via})` : `not joined${f ? `: ${REASON[f.fail] || f.fail}` : ''}` };
  }
  if (!d.wl) return { ok: false, detail: 'not a wireless device' };
  if (c.aps != null && d.type === 'wlc' && joinedAps(net, d).length < c.aps) return { ok: !want, detail: `${joinedAps(net, d).length} APs joined` };
  if (!c.ssid) return { ok: want, detail: 'ok' };
  const s = ssidsOf(d).find((x) => x.ssid === c.ssid);
  if (!s) return { ok: !want, detail: `SSID ${c.ssid} not configured` };
  const bad = [];
  if (c.security && s.security !== c.security) bad.push(`security ${s.security}`);
  if (c.channel != null && s.channel !== Number(c.channel)) bad.push(`channel ${s.channel}`);
  if (c.hidden != null && s.hidden !== !!c.hidden) bad.push(s.hidden ? 'hidden' : 'broadcast');
  if (c.vlan != null && s.vlan !== Number(c.vlan)) bad.push(`VLAN ${s.vlan}`);
  if (c.clients != null) {
    const n = clientsOf(net, d).filter((x) => x.ssid === c.ssid).length;
    if (n < c.clients) bad.push(`${n} clients`);
  }
  return { ok: !bad.length === want, detail: bad.length ? bad.join(', ') : `${s.ssid} ${s.security}` };
}

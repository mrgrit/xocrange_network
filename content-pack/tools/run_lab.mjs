// 원고 실측용: 랩을 불러와 장비 콘솔·PC 명령 프롬프트에 줄을 넣고 화면에 보이는 대로 출력한다. 저자용 도구.
//   node content-pack/tools/run_lab.mjs <랩 id> <스크립트 파일>
// 스크립트 파일: 줄마다 하나. "@장비" 줄은 그 장비의 콘솔(새 세션)을 연다. "#"으로 시작하는 줄은 주석.
//   "@host 장비 주소/접두사 게이트웨이" 줄은 PC 데스크톱 탭의 고정 주소 입력과 같다.
//   빈 줄 = 엔터. "@grade" 줄은 채점 결과를 출력한다. "@solution" 줄은 랩 정답을 적용한다.
//   "@apply {json}" 줄은 정답 형식의 일부(wireless·hosts·servers·config)를 적용한다(GUI 설정 창 입력과 같은 효과). "@wlstate [장비...]" 줄은 무선 조인·연결·실패 이유를 보인다.
//   "@host6 장비 주소/접두사 게이트웨이 | auto | off" 줄은 데스크톱 탭의 IPv6 고정·자동(SLAAC)·끔 선택과 「적용」과 같다.
//   "@unlink 장비 포트" 줄은 캔버스에서 그 포트의 케이블을 「연결 해제」한 것과 같다.
//   "@sim on|off|clear" 시뮬레이션 모드 켜기·끄기·기록 지우기, "@sim list [ARP,ICMP]" 이벤트 목록, "@sim show N" 이벤트 N의 상세(들어온·나간 계층, 장비 안 결정).
//   "@phone 장비" 줄은 전화기 창의 상태 칸(상태·내선·IP·TFTP·CUCME·음성 VLAN·전원)을 보인다. "@call 장비 번호"는 전화기 창에 번호를 넣고 「통화」, "@hangup 장비"는 「끊기」와 같다.
//   "@power [장비]"·"@break [장비]" 줄은 장비 창 CLI 위쪽의 「전원 껐다 켜기」·「Break」(스위치 「Mode 단추」) 단추와 같다(장비를 빼면 지금 연 콘솔의 장비).
//   "@syslog 서버" 줄은 서버 창 「Syslog」 탭의 받은 로그 표(최근 것이 위)를 보인다. "@syslog 서버 clear"는 「비우기」와 같다.
//   "@reopen" 줄은 상단 「저장」으로 받은 JSON을 「열기」로 다시 연 것과 같다(지금 망을 내보낸 뒤 다시 불러옴. 장비가 함께 켜진 상태로 다시 계산되고 ARP 표 같은 실행 상태는 비워진다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const { createNetwork, openTerminal } = await import(pathToFileURL(path.join(repo, 'src/index.js')));
const { parseIPv4 } = await import(pathToFileURL(path.join(repo, 'src/util/ip.js')));
const { grade } = await import(pathToFileURL(path.join(repo, 'src/grader/index.js')));

const [labId, scriptFile] = process.argv.slice(2);
const lab = JSON.parse(fs.readFileSync(path.join(repo, 'labs', `${labId}.json`), 'utf8'));
const net = createNetwork(lab);
const lines = fs.readFileSync(scriptFile, 'utf8').replace(/\r/g, '').split('\n');
let s = null;
const out = (t) => process.stdout.write(t);
for (const raw of lines) {
  if (raw.startsWith('#')) continue;
  if (raw.startsWith('@@SEG ')) { out(`
=== SEG ${raw.slice(6).trim()}
`); continue; }   // check_outputs.py 구간 표시
  if (raw.startsWith('@host ')) {   // "@host ADMIN 10.20.10.100/24 10.20.10.1" = 데스크톱 탭에서 고정 주소를 넣은 것과 같다
    const [, id, cidr, gw] = raw.trim().split(/\s+/);
    const [ip, pfx] = cidr.split('/');
    const h = net.devices.get(id).host;
    h.ipMode = 'static'; h.ip = parseIPv4(ip); h.prefix = Number(pfx); h.gateway = gw ? parseIPv4(gw) : null;
    net.changed?.();
    out(`
=== ${id} 데스크톱: ${cidr} 게이트웨이 ${gw || '-'}
`);
    continue;
  }
  if (raw.startsWith('@host6 ')) {   // "@host6 FS1 2001:db8:20:30::10/64 fe80::1" | "@host6 PC1 auto" | "@host6 PC1 off" = 데스크톱 탭의 IPv6 고정·자동(SLAAC)·끔 + 「적용」
    const [, id, v, gw] = raw.trim().split(/\s+/);
    const { parseIPv6 } = await import(pathToFileURL(path.join(repo, 'src/util/ip.js')));
    const h = net.devices.get(id).host;
    if (v === 'auto' || v === 'off') h.ipv6Mode = v;
    else { const [a, len] = v.split('/'); Object.assign(h, { ipv6Mode: 'static', ipv6: parseIPv6(a), ipv6Len: Number(len || 64), ipv6Gateway: gw ? parseIPv6(gw) : null }); }
    net.changed?.();
    out(`\n=== ${id} 데스크톱 IPv6: ${v}${gw ? ` 게이트웨이 ${gw}` : ''}\n`);
    continue;
  }
  if (raw.startsWith('@unlink ')) {   // "@unlink HQ-A1 Fa0/6" = 캔버스에서 그 포트의 케이블을 오른쪽 클릭 → 「연결 해제」
    const [, id, ifn] = raw.trim().split(/\s+/);
    const { normalizeIfName } = await import(pathToFileURL(path.join(repo, 'src/model.js')));
    const l = net.linkOf(id, normalizeIfName(ifn));
    if (l) net.disconnect(l.id);
    out(`\n=== ${id} ${ifn} 케이블 ${l ? '연결 해제' : '없음'}\n`);
    continue;
  }
  if (raw.startsWith('@grade')) {
    const r = grade(net, lab.checks);
    out(`\n=== 채점 ${r.score}/${r.total} (${r.percent}%)\n${r.results.map((x) => `${x.ok ? 'O' : 'X'} ${x.title} ${x.points}/${x.max}`).join('\n')}\n`);
    continue;
  }
  if (raw.startsWith('@apply ')) {   // "@apply {json}" = 정답 형식(labs/solutions)의 일부만 적용. 장비 창 설정 화면(무선·AAA·데스크톱 DHCP)에서 「적용」한 것과 같다
    const { applySolution } = await import(pathToFileURL(path.join(repo, 'tools/lab-kit.mjs')));
    const part = JSON.parse(raw.slice(7));
    applySolution(net, part);
    out(`\n=== 설정 창 적용: ${Object.entries(part).map(([k, v]) => `${k} ${Object.keys(v).join(',')}`).join(' / ')}\n`);
    continue;
  }
  if (raw.startsWith('@wlstate')) {   // "@wlstate [장비 ...]" = 무선 상태(LAP 조인, 클라이언트 연결, 실패 이유). 설정 창 상태 줄·「AP·클라이언트」 탭의 근거
    const ids = raw.trim().split(/\s+/).slice(1);
    const st = net.wl;
    out('\n=== 무선 상태\n');
    for (const d of net.devices.values()) {
      if (ids.length && !ids.includes(d.id)) continue;
      const j = st?.joins?.get(d.id), a = st?.assoc?.get(d.id), f = st?.fail?.get(d.id);
      if (!j && !a && !f) continue;
      out(`${d.id}: ${j ? `조인 ${j.wlc} (${j.via})` : a ? `연결 ${a.ssid} via ${a.ap}${a.ap !== a.bridge ? `/${a.bridge}` : ''} ${a.security} 채널 ${a.channel}${a.vlan != null ? ` VLAN ${a.vlan}` : ''}${a.user ? ` 사용자 ${a.user}` : ''}` : ''}${f ? `실패 ${f.fail || f.reason}` : ''}\n`);
    }
    continue;
  }
  if (raw.startsWith('@phone ') || raw.startsWith('@call ') || raw.startsWith('@hangup ')) {
    // 전화기 창(web/ui/phone.js): "@phone 장비" 창의 상태 칸, "@call 장비 번호" 번호를 넣고 「통화」, "@hangup 장비" 「끊기」
    const V = await import(pathToFileURL(path.join(repo, 'src/index.js')));
    const [cmd, id, num] = raw.trim().split(/\s+/);
    const ipStr = (v) => (v == null ? '—' : V.fmtIPv4(v));
    if (cmd === '@call') {
      const r = V.placeCall(net, id, num);
      out(`\n=== ${id} 전화기: ${num} 통화\n${r.result === 'connected' ? `연결됨 · ${num} (${r.peer})` : `${V.CALL_RESULTS[r.result]}${r.detail ? ` — ${r.detail}` : ''}`}\n`);
    } else if (cmd === '@hangup') {
      V.hangUp(net, id);
      out(`\n=== ${id} 전화기: 끊기\n`);
    } else {
      const st = V.phoneStatus(net, id) || {};
      const d = net.devices.get(id);
      const rows = [
        ['상태', st.registered ? '등록됨' : `등록 안 됨${st.reasonText ? ` (${st.reasonText})` : ''}`],
        ['내선 번호', st.lines?.length ? st.lines.map((l) => `${l.btn}: ${l.number ?? '—'}${l.name ? ` ${l.name}` : ''}`).join(', ') : '—'],
        ['IP 주소', ipStr(d.host.ip)],
        ['TFTP 서버', ipStr(st.tftp)],
        ['CUCME', st.cme || '—'],
      ];
      if (d.type === 'phone') {
        rows.push(['음성 VLAN', st.voiceVlan ?? '없음 (태그 없이 동작)']);
        rows.push(['전원', d.rt.power === 'poe' ? 'PoE (스위치 포트)' : d.rt.power === 'adapter' ? '전원 어댑터' : '없음']);
      }
      out(`\n=== ${id} 전화기 창\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n`);
    }
    continue;
  }
  if (/^@(power|break)(\s|$)/.test(raw)) {
    // 장비 창 CLI 위쪽 단추(web/ui/ops.js): "@power [장비]" 「전원 껐다 켜기」, "@break [장비]" 「Break」(스위치는 「Mode 단추」).
    // 장비를 빼면 지금 연 콘솔의 장비. 다른 장비면 그 장비의 콘솔을 새로 연다. 단추 옆 안내 문구를 === 줄에 함께 찍는다.
    const { powerCycle, sendBreak, syncSession } = await import(pathToFileURL(path.join(repo, 'src/index.js')));
    const [cmd, idArg] = raw.trim().split(/\s+/);
    const id = idArg || s?.dev?.id;
    if (!s || s.dev?.id !== id) { s = openTerminal(net, id); s.start?.(); }
    const d = net.devices.get(id);
    if (cmd === '@power') {
      const t = powerCycle(net, id);
      syncSession(s);
      out(`\n=== ${id} 전원 껐다 켜기 | 부팅 중이다. 지금 Break를 보내면 부팅을 멈춘다. 콘솔에 입력하면 부팅이 끝난 것으로 본다.\n${t ?? ''}\n`);
    } else {
      const t = sendBreak(net, id);
      if (t == null) out(`\n=== ${id} ${d.type === 'router' ? 'Break' : 'Mode 단추'} | Break를 무시했다. IOS가 이미 동작 중이다. 전원을 껐다 켠 직후(부팅 중)에 보낸다.\n`);
      else {
        syncSession(s);
        out(`\n=== ${id} ${d.type === 'router' ? 'Break' : 'Mode 단추'} | ${d.type === 'router' ? 'ROM 모니터(rommon)로 들어갔다.' : '부트 로더(switch:)로 들어갔다.'}\n${t}\n`);
      }
    }
    continue;
  }
  if (raw.startsWith('@syslog ')) {
    // 서버 창 「Syslog」 탭(web/ui/windows.js syslogPane)의 받은 로그 표: 시각(이 PC의 지역 시각)·보낸 곳·장비·메시지, 최근 것이 위.
    // "@syslog 서버 clear"는 탭의 「비우기」와 같다.
    const [, id, arg] = raw.trim().split(/\s+/);
    const S = net.devices.get(id);
    if (arg === 'clear') { S.rt.syslog = []; out(`\n=== ${id} Syslog 탭: 비우기\n`); continue; }
    const box = S?.rt?.syslog || [];
    const p2 = (n) => String(n).padStart(2, '0');
    const at = (t) => { const x = new Date(t); return `${p2(x.getHours())}:${p2(x.getMinutes())}:${p2(x.getSeconds())}`; };
    out(`\n=== ${id} Syslog 탭 (${box.length}줄)\n`);
    out(box.length ? `시각      보낸 곳        장비     메시지\n${box.slice().reverse().map((e) => `${at(e.t)}  ${e.from.padEnd(13)}  ${e.host.padEnd(7)}  ${e.msg}`).join('\n')}\n` : '받은 로그가 없습니다\n');
    continue;
  }
  if (raw.startsWith('@reopen')) {   // 「저장」 → 「열기」(web/ui/app.js load: net.load(JSON))
    net.load(net.toJSON());
    s = null;
    out('\n=== 저장한 파일 다시 열기\n');
    continue;
  }
  if (raw.startsWith('@solution')) {
    const { applySolution } = await import(pathToFileURL(path.join(repo, 'tools/lab-kit.mjs')));
    const sol = JSON.parse(fs.readFileSync(path.join(repo, 'labs', 'solutions', `${labId}.json`), 'utf8'));
    applySolution(net, sol);
    out('\n=== 정답 적용\n');
    continue;
  }
  if (raw.startsWith('@sim ')) {   // 시뮬레이션 모드: "@sim on|off|clear", "@sim list [ARP,ICMP]", "@sim show N"
    const [, cmd, arg] = raw.trim().split(/\s+/);
    const { startSim, stopSim } = await import(pathToFileURL(path.join(repo, 'src/sim.js')));
    const { shortIf } = await import(pathToFileURL(path.join(repo, 'src/model.js')));
    const RES = { create: '생성', forward: '전달', flood: '플러딩', deliver: '수신', drop: '버림' };
    const ft = (t) => (t / 1000).toFixed(3);
    const evs = () => net.tracer?.events || [];
    if (cmd === 'on') { startSim(net); out('\n=== 시뮬레이션 켬\n'); }
    else if (cmd === 'off') { stopSim(net); out('\n=== 시뮬레이션 끔\n'); }
    else if (cmd === 'clear') { net.tracer?.clear(); out('\n=== 기록 지움\n'); }
    else if (cmd === 'list') {
      const only = arg ? new Set(arg.split(',')) : null;
      const vis = evs().filter((e) => !only || only.has(e.proto));
      out(`\n=== 시뮬레이션 이벤트 ${evs().length}개${only ? ` (표시 ${vis.length}개)` : ''} · 단계 ${new Set(vis.map((e) => e.time)).size}\n`);
      out('순번  시간(초)  이전 장비  현재 장비  종류\n');
      for (const e of vis) out(`${String(e.seq).padEnd(4)}  ${ft(e.time)}     ${(e.last ? e.last.dev : '-').padEnd(9)}  ${e.at.dev.padEnd(9)}  ${e.proto} ${RES[e.result] || ''}  | ${e.info || ''}\n`);
    } else if (cmd === 'show') {
      const e = evs()[Number(arg) - 1];
      if (!e) { out(`\n=== 이벤트 ${arg} 없음\n`); continue; }
      const where = e.last ? `${e.last.dev} ${shortIf(e.last.if || '')} → ${e.at.dev} ${shortIf(e.at.if || '')}` : `${e.at.dev}${e.at.if ? ` ${shortIf(e.at.if)}` : ''} (장비 안)`;
      const lay = (t, L) => `${t}\n${L?.length ? L.map((l) => `${l.layer} ${l.name} ${l.text}`).join('\n') : '없음'}\n`;
      out(`\n=== 이벤트 ${e.seq}\n${e.proto} ${e.seq}번 · ${ft(e.time)}초\n${where}\n${e.info ? `${e.info}\n` : ''}${lay('들어온 계층', e.in)}${lay('나간 계층', e.out)}장비 안 결정\n${e.decisions.length ? e.decisions.map((d, k) => `${k + 1}. ${d}`).join('\n') : '없음'}\n`);
    }
    continue;
  }
  if (raw.startsWith('@')) {
    s = openTerminal(net, raw.slice(1).trim());
    out(`\n=== ${raw.slice(1).trim()}\n`);
    const st = s.start?.();
    if (st) out(st.endsWith('\n') ? st : `${st}\n`);
    continue;
  }
  if (raw.endsWith('?') && !s.isSecret?.()) {      // 화면에서 ?를 치면 줄을 지우지 않고 도움말을 보인다
    out(`${s.prompt()}${raw}
${s.help?.(raw.slice(0, -1)) || ''}
`);
    continue;
  }
  if (!s) continue;                                  // 장비를 열기 전의 빈 줄
  const secret = s.isSecret?.();
  const p = s.prompt();
  const o = s.input(raw);
  out(`${p}${secret ? '' : raw}\n`);
  if (o) out(o.endsWith('\n') ? o : `${o}\n`);
}

// Shared helpers for labs/src/*.mjs. This folder is not read as labs by tools/build-labs.mjs
// (it only loads the .mjs files directly inside labs/src).
import { makeSecret, encodeType7 } from '../../src/ios/secrets.js';

export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// running-config fragment for "... secret <plain>" (the hash form the simulator stores)
export const secretRe = (plain) => `5 ${esc(makeSecret(plain))}`;
// running-config fragment for "... password <plain>", encrypted (7) or not
export const passwordRe = (plain) => `(?:7 ${encodeType7(plain)}|${esc(plain)})`;
// encrypted form only (service password-encryption on)
export const password7Re = (plain) => `7 ${encodeType7(plain)}`;

// config regex: "interface X" block that contains a line (line is a regex fragment)
export const ifLine = (ifname, line) => `^interface ${esc(ifname)}\\n(?: .*\\n)*? ${line}$`;
// config regex: "line X" block that contains a line
export const lineBlock = (head, line) => `^line ${head}\\n(?: .*\\n)*? ${line}$`;

// Score table for the task text, from checks tagged with `part`.
// parts: [[key, '1. 이름'], ...]
export function scoreTable(parts, checks) {
  const rows = parts.map(([k, name]) => {
    const pts = checks.filter((c) => c.part === k).reduce((a, c) => a + (c.points ?? 1), 0);
    return `| ${name} | ${pts} |`;
  });
  const total = checks.reduce((a, c) => a + (c.points ?? 1), 0);
  return ['| 영역 | 배점 |', '|---|---|', ...rows, `| 합계 | ${total} |`].join('\n');
}

// A host page may forbid inline styles and scripts (Content-Security-Policy style-src 'self'; script-src 'self',
// as xOC Range Core does). Markup written by the screen must then carry neither: a style attribute would be dropped
// (device icons lose their colours) and an inline handler would not run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../web/ui/', import.meta.url);

test('the screen writes no inline style or handler into its markup', () => {
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const text = readFileSync(new URL(name, dir), 'utf8');
    assert.ok(!/style\s*=\s*["'\\]/.test(text), `${name}: a style attribute in markup; use a class in netsim.css`);
    assert.ok(!/<style[\s>]/.test(text), `${name}: a style element in markup`);
    assert.ok(!/\son[a-z]+\s*=\s*["'\\]/.test(text), `${name}: an inline event handler in markup`);
  }
});

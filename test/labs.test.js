// Every lab in labs/src must: build, start below full marks, and reach 100% with its reference solution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';
import { loadLabs } from '../tools/build-labs.mjs';

const labs = await loadLabs();

test('lab ids are unique and well formed', () => {
  const ids = labs.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const l of labs) {
    assert.match(l.id, /^[a-z0-9-]+$/);
    assert.ok(l.title && l.task && l.checks.length >= 3, l.id);
  }
});

for (const lab of labs) {
  test(`lab ${lab.id}: starts incomplete, solution scores 100%`, () => {
    const { json, solution } = buildLab(lab);
    const net = createNetwork(JSON.parse(JSON.stringify(json)));
    const before = grade(net, lab.checks);
    assert.ok(before.percent < 100, `${lab.id} already complete before solving`);
    applySolution(net, solution);
    const after = grade(net, lab.checks);
    const failed = after.results.filter((r) => !r.ok);
    assert.deepEqual(failed, [], `${lab.id}: ${JSON.stringify(failed, null, 1)}`);
    // the solved lab must survive save/load
    const net2 = createNetwork(net.toJSON());
    const again = grade(net2, lab.checks);
    assert.deepEqual(again.results.filter((r) => !r.ok), [], `${lab.id} after reload`);
  });
}

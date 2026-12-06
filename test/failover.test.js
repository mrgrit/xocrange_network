// [failover] grader check that applies faults to a copy of the network; [drill] lab-kit drill() helper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution, drill } from '../tools/lab-kit.mjs';
import hsrp from '../labs/src/nb-07a-hsrp.mjs';

function solved(lab) {
  const { json, solution } = buildLab(lab);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  applySolution(net, solution);
  return net;
}

const failoverCheck = {
  id: 'fo', type: 'failover',
  fault: [{ device: 'GW-A', config: 'interface GigabitEthernet0/1\n shutdown' }],
  checks: [
    { id: 'b-active', type: 'show', device: 'GW-B', command: 'show standby brief', match: 'Gi0/0\\s+10\\s+120 P Active' },
    { id: 'reach', type: 'ping', from: 'PC1', to: '10.20.100.10' },
  ],
};

test('failover: uplink fault on a copy moves HSRP to GW-B, learner network untouched', () => {
  const net = solved(hsrp);
  const r = grade(net, [failoverCheck]);
  assert.equal(r.results[0].ok, true, r.results[0].detail);
  // the learner's GW-A is still Active and its uplink is still up
  const after = grade(net, hsrp.checks);
  assert.equal(after.percent, 100);
});

test('failover: without interface tracking the check fails', () => {
  const net = solved(hsrp);
  applySolution(net, { config: { 'GW-A': 'interface GigabitEthernet0/0\n no standby 10 track GigabitEthernet0/1 60' } });
  const r = grade(net, [failoverCheck]);
  assert.equal(r.results[0].ok, false);
  assert.match(r.results[0].detail, /b-active/);
});

test('drill: injected fault fails checks, the fix restores 100% and survives save/load', () => {
  const d = drill(hsrp, {
    id: 'test-drill', title: 'test', task: 'x',
    inject: [{ device: 'GW-A', config: 'interface GigabitEthernet0/0\n no standby 10 preempt' }, { device: 'GW-A', config: 'interface GigabitEthernet0/1\n shutdown' }, { device: 'GW-A', config: 'interface GigabitEthernet0/1\n no shutdown' }],
    fix: { config: { 'GW-A': 'interface GigabitEthernet0/0\n standby 10 preempt' } },
  });
  const { json, solution } = buildLab(d);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  const before = grade(net, d.checks);
  assert.ok(before.percent < 100);
  assert.ok(before.results.find((x) => x.id === 'a-active' && !x.ok));
  applySolution(net, solution);
  assert.equal(grade(net, d.checks).percent, 100);
  const again = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(grade(again, d.checks).percent, 100);
});

// Challenge 15, part 4 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/test.mjs
// It fails until you have changed rollout.yml, run run.mjs once and recorded your time. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PART = 'challenges/challenge-15-interview-timed-tasks/part-4-rolling-update';
const PREFIX = 'c15.p4';
const LIMIT_MIN = 25;
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against reference/rollout.yml.
const code = () => readFileSync(partFile(here, 'rollout.yml', PREFIX), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('rollout.yml has serial: 1, max_fail_percentage: 0, the disk pre-check, a notify and a handler', () => {
  const text = code();
  assert.match(text, /^\s*serial:\s*1\s*$/m, 'TODO 1: rollout.yml needs "serial: 1" at the play level.');
  assert.match(text, /^\s*max_fail_percentage:\s*0\s*$/m, 'TODO 1: rollout.yml needs "max_fail_percentage: 0" at the play level.');
  assert.match(text, /^\s*pre_tasks:/m, 'TODO 2: the disk check belongs in pre_tasks:, before any change.');
  assert.match(text, /\/var\/lib\/tickets\/disk-full/, 'TODO 2: the check should look for /var/lib/tickets/disk-full.');
  assert.match(text, /assert:/, 'TODO 2: an assert task should fail a server whose disk is full.');
  assert.doesNotMatch(text, /\bignore_errors\b/, 'Remove ignore_errors: the failure of the check is what stops the rollout.');
  assert.match(text, /^\s*notify:/m, 'TODO 3: the config task should notify the restart handler.');
  assert.match(text, /^\s*handlers:/m, 'TODO 3: the restart belongs under handlers:.');
  const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, getFact(`${PREFIX}.playbook_file`) ?? `${PART}/rollout.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `rollout.yml is not a valid playbook (or the fleet is not running: node toolkit/fleet.mjs up --rollout):\n${r.stdout}`);
});

test('the first run stopped at web2: web1 on release 2 with one restart, web2 refused, web3 never reached', () => {
  assert.equal(getFact(`${PREFIX}.run1_release_web1`), 'release=2', `After the first run web1 should have release=2. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_restarts_web1`), 1, `After the first run web1 should have restarted once. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_web2_failed`), true, `web2 should fail its disk check in the first run. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_web2_changed`), 0, `web2 must be refused before any change (changed=0). Is the check in pre_tasks:? ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_release_web2`), 'release=1', `web2 should still have release=1 after the first run. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_restarts_web2`), 0, `web2 must not restart in the first run. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_web3_in_recap`), false, `web3 should never be reached in the first run. Add serial: 1 and max_fail_percentage: 0. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run1_release_web3`), 'release=1', `web3 should still have release=1 after the first run. ${hint}`);
});

test('after the cleanup every server has release 2 and one restart, and a further run changes nothing', () => {
  assert.equal(getFact(`${PREFIX}.web2_clean`), true, `web2 should have no old exports and no disk-full marker. ${hint}`);
  for (const h of ['web1', 'web2', 'web3']) {
    assert.equal(getFact(`${PREFIX}.final_release_${h}`), 'release=2', `${h} should end with release=2. ${hint}`);
    assert.equal(getFact(`${PREFIX}.final_restarts_${h}`), 1, `${h} should have restarted exactly once. If it restarted more often, the restart is a task, not a handler. ${hint}`);
  }
  assert.equal(getFact(`${PREFIX}.run2_changed_web1`), 0, `In the second run web1 has nothing to change. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run2_failed`), 0, `The second run should not fail. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run3_hosts`), 3, `The third run should reach all three servers. ${hint}`);
  assert.equal(getFact(`${PREFIX}.run3_changed`), 0, `The third run should report changed=0 on all three servers. ${hint}`);
});

test('you recorded your time', (t) => {
  const line = readFileSync(join(here, 'README.md'), 'utf8').match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m);
  const minutes = line ? Number(line[1]) : getFact(`${PREFIX}.minutes_taken`);
  assert.ok(Number.isInteger(minutes), `Record the minutes you took: node ${PART}/run.mjs --minutes <N> (it writes the "My time:" line of README.md), or write that line by hand.`);
  t.diagnostic(minutes <= LIMIT_MIN ? `${minutes} minutes, within the limit of ${LIMIT_MIN}.` : `${minutes} minutes, over the limit of ${LIMIT_MIN}. That is fine for practice: do it again later and compare.`);
});

test('web1, web2 and web3 run now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'web3']) {
    assert.ok(running.includes(s), `${s} is not running. Start the rollout fleet: node toolkit/fleet.mjs up --rollout`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(15), { containers: 0, networks: 0, volumes: 0 });
});

test('the README links the safety rules', () => {
  assert.match(readFileSync(join(here, 'README.md'), 'utf8'), /\(\.\.\/\.\.\/\.\.\/SAFETY\.md\)/);
});

test('results.md and chart.svg exist after a recorded run', () => {
  assert.ok(existsSync(join(here, 'results.md')), 'Run run.mjs with --record to write results.md');
  const svg = readFileSync(join(here, 'chart.svg'), 'utf8');
  assert.match(svg, /role="img"/);
  assert.match(svg, /<title id="t">/);
  assert.match(svg, /<desc id="d">/);
});

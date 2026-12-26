// Challenge 15, part 2 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-2-precedence/test.mjs
// It fails until you have removed both wrong values, run run.mjs once and recorded your time. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const PART = 'challenges/challenge-15-interview-timed-tasks/part-2-precedence';
const PREFIX = 'c15.p2';
const LIMIT_MIN = 15;
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, PREFIX);
const repoPath = (abs) => relative(root, abs).split(sep).join('/');
const code = (rel) => readFileSync(file(rel), 'utf8').split(/\r?\n/).filter((l) => !/^\s*[#;]/.test(l)).join('\n');

test('no play in site.yml sets max_clients', () => {
  assert.doesNotMatch(code('site.yml'), /^\s+max_clients:/m, 'A play in site.yml still sets max_clients. The second play, which targets web2, sets 60 in vars:. Remove that vars: block or the whole play.');
  const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, getFact(`${PREFIX}.playbook_file`) ?? `${PART}/site.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `site.yml is not a valid playbook (or the fleet is not running: node toolkit/fleet.mjs up):\n${r.stdout}`);
});

test('no inventory place sets max_clients for web1', () => {
  assert.doesNotMatch(code('inventory.ini'), /max_clients/, 'inventory.ini still sets max_clients. The [lane_a:vars] section is a leftover from a load test: delete it.');
  const r = ansible(['ansible-inventory', '-i', repoPath(file('inventory.ini')), '--host', 'web1'], { merge: false });
  assert.equal(r.code, 0, `ansible-inventory could not read inventory.ini. Is the fleet running? node toolkit/fleet.mjs up\n${r.stderr}`);
  assert.equal(JSON.parse(r.stdout).max_clients, undefined, 'ansible-inventory --host web1 still shows max_clients. No inventory place may set it for web1.');
  for (const f of ['host_vars/web1.yml', 'host_vars/web1.yaml', 'group_vars']) assert.ok(!existsSync(join(here, f)), `${f} is new. It covers the leftover instead of removing it. Delete it.`);
});

test('the role default (40) and host_vars/web2.yml (80) are unchanged', () => {
  assert.match(readFileSync(join(here, 'roles/booking/defaults/main.yml'), 'utf8'), /^max_clients: 40\s*$/m, 'roles/booking/defaults/main.yml should still hold max_clients: 40.');
  assert.match(readFileSync(join(here, 'host_vars/web2.yml'), 'utf8'), /^max_clients: 80\s*$/m, 'host_vars/web2.yml should still hold max_clients: 80.');
});

test('web1 has max_clients=40 and web2 has max_clients=80', () => {
  assert.equal(getFact(`${PREFIX}.limits_web1`), 'max_clients=40', `/etc/booking/limits.conf on web1 should hold max_clients=40. If both servers hold the same number, a run used -e. ${hint}`);
  assert.equal(getFact(`${PREFIX}.limits_web2`), 'max_clients=80', `/etc/booking/limits.conf on web2 should hold max_clients=80. ${hint}`);
  assert.equal(getFact(`${PREFIX}.inventory_web1`), 'none', `The run saw max_clients in the inventory for web1. ${hint}`);
});

test('a run without -e has nothing left to change', () => {
  assert.equal(getFact(`${PREFIX}.second_changed`), 0, `The second run should report changed=0. ${hint}`);
  assert.equal(getFact(`${PREFIX}.check_changed`), 0, `A check-mode run without -e should have nothing left to change. ${hint}`);
});

test('you recorded your time', (t) => {
  const line = readFileSync(join(here, 'README.md'), 'utf8').match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m);
  const minutes = line ? Number(line[1]) : getFact(`${PREFIX}.minutes_taken`);
  assert.ok(Number.isInteger(minutes), `Record the minutes you took: node ${PART}/run.mjs --minutes <N> (it writes the "My time:" line of README.md), or write that line by hand.`);
  t.diagnostic(minutes <= LIMIT_MIN ? `${minutes} minutes, within the limit of ${LIMIT_MIN}.` : `${minutes} minutes, over the limit of ${LIMIT_MIN}. That is fine for practice: do it again later and compare.`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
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

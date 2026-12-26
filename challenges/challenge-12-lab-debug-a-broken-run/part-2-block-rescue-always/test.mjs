// Challenge 12, part 2 test.
// Run: node --test challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/test.mjs
// It fails until you have finished deploy.yml and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against reference/deploy.yml.
const code = () => readFileSync(partFile(here, 'deploy.yml', 'c12.p2'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('deploy.yml has block, rescue and always', () => {
  const text = code();
  assert.match(text, /^\s+block:\s*$/m, 'TODO 1: put the copy, the switch and the self-test in one block.');
  assert.match(text, /^\s+rescue:\s*$/m, 'TODO 1: add a rescue: at the same indent as block:.');
  assert.match(text, /^\s+always:\s*$/m, 'TODO 1: add an always: with the task that writes the deploy line.');
  assert.match(text, /src:\s*\/srv\/shop\/releases\/v1/, 'TODO 1: the rescue must point /srv/shop/current back at /srv/shop/releases/v1 (a file task with state: link).');
});

test('the self-test has failed_when and changed_when, and the rollback line names the failed task', () => {
  const text = code();
  assert.match(text, /^\s+failed_when:/m, 'TODO 2: the self-test needs failed_when.');
  assert.match(text, /rc\s*!=\s*0/, 'TODO 2: keep the exit-code test in failed_when (selftest.rc != 0), or web2 stops failing.');
  assert.match(text, /'ERROR'\s+in\s+\S+\.stdout|"ERROR"\s+in\s+\S+\.stdout/, 'TODO 2: failed_when must also fail on ERROR in the output (\'ERROR\' in selftest.stdout).');
  assert.match(text, /^\s+changed_when:\s*false\s*$/m, 'TODO 2: the self-test needs changed_when: false.');
  assert.match(text, /ansible_failed_task\.name/, 'TODO 3: the rollback line needs {{ ansible_failed_task.name }}.');
});

test('Ansible can read deploy.yml', () => {
  const r = ansible(['ansible-playbook', getFact('c12.p2.playbook_file') ?? `${PART}/deploy.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `deploy.yml is not valid, or the fleet is not running (node toolkit/fleet.mjs up):\n${r.stdout}`);
});

test('web1 stays on v2, web2 and db1 are back on v1', () => {
  assert.equal(getFact('c12.p2.link_web1'), 'v2', `web1 passes its self-test and should point at /srv/shop/releases/v2. ${hint}`);
  assert.equal(getFact('c12.p2.link_web2'), 'v1', `web2 fails its self-test and should point at /srv/shop/releases/v1. Does the rescue switch back? ${hint}`);
  assert.equal(getFact('c12.p2.link_db1'), 'v1', `db1 prints ERROR and exits 0. It should be back on v1. Does failed_when test the words? ${hint}`);
});

test('the rollback lines name the failed task, and web1 never rolled back', () => {
  assert.equal(getFact('c12.p2.last_rollback_web2'), 'web2 rolled back: Run the self-test', `The last rollback line on web2 should be "web2 rolled back: Run the self-test". ${hint}`);
  assert.equal(getFact('c12.p2.last_rollback_db1'), 'db1 rolled back: Run the self-test', `The last rollback line on db1 should be "db1 rolled back: Run the self-test". ${hint}`);
  assert.equal(getFact('c12.p2.rollback_log_web1'), false, `web1 should have no rollback log. Is the failed_when condition the wrong way round? ${hint}`);
  assert.match(String(getFact('c12.p2.deploy_line_web1')), /web1/, `The deploy log on web1 should end with a line holding its name. ${hint}`);
});

test('one run adds one deploy line on every host, one rollback line on web2 and db1, and ends with exit code 0', () => {
  for (const h of ['web1', 'web2', 'db1']) assert.equal(getFact(`c12.p2.deploy_added_${h}`), 1, `One run should add one deploy line on ${h}. Is the log task under always:? ${hint}`);
  assert.equal(getFact('c12.p2.rollback_added_web1'), 0, `One run should add no rollback line on web1. ${hint}`);
  assert.equal(getFact('c12.p2.rollback_added_web2'), 1, `One run should add one rollback line on web2. ${hint}`);
  assert.equal(getFact('c12.p2.rollback_added_db1'), 1, `One run should add one rollback line on db1. ${hint}`);
  assert.equal(getFact('c12.p2.second_exit'), 0, `A run of deploy.yml should end with exit code 0: a rescued host is not a failed host. ${hint}`);
  assert.equal(getFact('c12.p2.second_failed'), 0, `The recap should show failed=0 everywhere. ${hint}`);
  assert.equal(getFact('c12.p2.limit_web1_changed'), 1, `A run limited to web1 should report changed=1 (the deploy line). If it says 2, the self-test still counts as a change. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(12), { containers: 0, networks: 0, volumes: 0 });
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

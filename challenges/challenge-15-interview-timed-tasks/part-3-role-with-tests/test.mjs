// Challenge 15, part 3 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/test.mjs
// It fails until you have written roles/motd, run run.mjs once and recorded your time. That is on purpose.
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
const PART = 'challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests';
const PREFIX = 'c15.p3';
const LIMIT_MIN = 30;
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, PREFIX);
const code = (rel) => readFileSync(file(rel), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('the role has defaults, a template with the contact and facts, a task that notifies, and handlers', () => {
  for (const rel of ['roles/motd/defaults/main.yml', 'roles/motd/templates/motd.j2', 'roles/motd/tasks/main.yml', 'roles/motd/handlers/main.yml', 'roles/motd/tests/test.yml']) {
    assert.ok(existsSync(file(rel)), `${rel} is missing. Write it in ${PART}/ (the TODO lines in site.yml list the five files).`);
  }
  const defaults = code('roles/motd/defaults/main.yml');
  assert.match(defaults, /^motd_clinic:\s*["']?Riverside Clinic["']?\s*$/m, 'defaults/main.yml should set motd_clinic: Riverside Clinic.');
  assert.match(defaults, /^motd_contact:\s*["']?desk 104["']?\s*$/m, 'defaults/main.yml should set motd_contact: desk 104.');
  const template = code('roles/motd/templates/motd.j2');
  assert.match(template, /motd_contact/, 'The template should write the contact from motd_contact, not as fixed text.');
  assert.match(template, /ansible_(facts|distribution|hostname)/, 'The template should read the host name and the system from facts.');
  assert.doesNotMatch(template, /Debian|Ubuntu|desk 104|web1|web2/, 'The template types a value that should come from facts or defaults.');
  assert.match(code('roles/motd/tasks/main.yml'), /^\s*notify:/m, 'tasks/main.yml should notify the handler.');
  assert.match(code('roles/motd/handlers/main.yml'), /banner-changed/, 'handlers/main.yml should run /usr/local/bin/banner-changed.');
});

test('site.yml and tests/test.yml are valid and find the role', () => {
  assert.match(code('roles/motd/tests/test.yml'), /assert:/, 'tests/test.yml should use ansible.builtin.assert.');
  // After a maintainer run with --reference the role is in reference/ only, and the run itself proved it.
  if (getFact(`${PREFIX}.used_reference`) === true) return;
  const env = { ANSIBLE_ROLES_PATH: `/work/${PART}/roles` };
  for (const f of [`${PART}/site.yml`, `${PART}/roles/motd/tests/test.yml`]) {
    const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, f, '--syntax-check'], { env });
    assert.equal(r.code, 0, `${f} is not valid, or the role is not found (or the fleet is not running: node toolkit/fleet.mjs up):\n${r.stdout}`);
  }
});

test('web1 and web2 show their name, their system and their contact', () => {
  assert.match(String(getFact(`${PREFIX}.motd_web1`)), /^Riverside Clinic server web1\|System: Debian 12(\.\d+)*\|On call: desk 104$/, `/etc/motd on web1 should read: Riverside Clinic server web1, System: Debian 12..., On call: desk 104. ${hint}`);
  assert.match(String(getFact(`${PREFIX}.motd_web2`)), /^Riverside Clinic server web2\|System: Debian 12(\.\d+)*\|On call: night desk 210$/, `/etc/motd on web2 should end with On call: night desk 210, from host_vars/web2.yml. ${hint}`);
});

test('a banner change writes one log line, and a quiet run writes none', () => {
  assert.equal(getFact(`${PREFIX}.handler_first_hosts`), 2, `The handler should run on both hosts in the first run. Does notify: match the handler name? ${hint}`);
  assert.equal(getFact(`${PREFIX}.handler_second_hosts`), 0, `The handler should not run in the second run. Is the log line a normal task? ${hint}`);
  assert.equal(getFact(`${PREFIX}.log_lines_web1`), 1, `/var/log/banner-changes.log on web1 should have 1 line after two runs. ${hint}`);
  assert.equal(getFact(`${PREFIX}.log_lines_web2`), 1, `/var/log/banner-changes.log on web2 should have 1 line after two runs. ${hint}`);
  assert.equal(getFact(`${PREFIX}.second_changed`), 0, `The second run of site.yml should report changed=0. ${hint}`);
});

test('your test passes on the real role and fails on the broken copy', () => {
  assert.equal(getFact(`${PREFIX}.test_real_hosts`), 2, `Your test should run on both web hosts. ${hint}`);
  assert.equal(getFact(`${PREFIX}.test_real_failed_hosts`), 0, `Your test failed on the real role. Read its output in the run. ${hint}`);
  assert.equal(getFact(`${PREFIX}.test_broken_failed_hosts`), 2, `Your test passed on a copy whose template writes only "Welcome". It checks that the file exists, not what it says: read it with slurp and assert the name, version and contact. ${hint}`);
  assert.equal(getFact(`${PREFIX}.final_changed`), 0, `A further run of site.yml should report changed=0. ${hint}`);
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

test('nothing with the challenge label is left in Docker, and the broken copy is gone', () => {
  assert.deepEqual(leftovers(15), { containers: 0, networks: 0, volumes: 0 });
  assert.ok(!existsSync(join(here, 'broken-copy')), 'broken-copy/ is left from a stopped run. Delete it.');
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

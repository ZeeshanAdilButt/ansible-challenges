// Challenge 13, part 1 test.
// Run: node --test challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/test.mjs
// It fails until you have built the role, its test and the two inventory files, and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c13.p1');
const code = (rel) => readFileSync(file(rel), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const repoPath = (abs) => relative(root, abs).split(sep).join('/');

test('the role bakery has its four pieces', () => {
  const role = 'roles/bakery';
  assert.ok(existsSync(file(`${role}/defaults/main.yml`)), `${PART}/${role} is missing. Make it: node toolkit/ansible.mjs ansible-galaxy role init --init-path ${PART}/roles bakery`);
  assert.match(code(`${role}/defaults/main.yml`), /^bakery_port:\s*8080\s*$/m, 'defaults/main.yml should set bakery_port: 8080.');
  assert.match(code(`${role}/defaults/main.yml`), /^bakery_greeting:\s*Fresh bread every morning\s*$/m, 'defaults/main.yml should set bakery_greeting: Fresh bread every morning (the role stays unchanged; the new greeting goes in group_vars).');
  const tasks = code(`${role}/tasks/main.yml`);
  assert.doesNotMatch(tasks, /^\s*-?\s*hosts:/m, 'tasks/main.yml still holds a play. A role task file is a plain list that starts with "- name:".');
  assert.match(tasks, /template:/, 'tasks/main.yml needs the template task.');
  assert.match(tasks, /notify:\s*Reload bakery/, 'The template task should notify Reload bakery.');
  assert.doesNotMatch(tasks, /bakery-reload\.log/, 'The reload sits in tasks/main.yml as a plain task. Move it to handlers/main.yml.');
  assert.match(code(`${role}/handlers/main.yml`), /name:\s*Reload bakery/, 'handlers/main.yml should hold the handler Reload bakery.');
  const tpl = readFileSync(file(`${role}/templates/bakery.conf.j2`), 'utf8');
  assert.match(tpl, /\{\{\s*bakery_port\s*\}\}/, 'templates/bakery.conf.j2 should use bakery_port.');
  assert.match(tpl, /\{\{\s*bakery_greeting\s*\}\}/, 'templates/bakery.conf.j2 should use bakery_greeting.');
});

test('site.yml uses the role and names no port; web2 gets 8081 from host_vars, the greeting comes from group_vars', () => {
  const site = code('site.yml');
  assert.match(site, /^\s+roles:/m, 'TODO 2: site.yml should use the role bakery in a roles: list.');
  assert.match(site, /^\s+- (role: )?bakery\s*$/m, 'TODO 2: site.yml should use the role bakery.');
  assert.doesNotMatch(site, /808\d|bakery_port/, 'site.yml names a port. Set it in host_vars/web2.yml only.');
  assert.ok(existsSync(file('host_vars/web2.yml')), 'TODO 2: write host_vars/web2.yml, next to inventory.ini.');
  assert.match(code('host_vars/web2.yml'), /^bakery_port:\s*8081\s*$/m, 'host_vars/web2.yml should set bakery_port: 8081.');
  assert.ok(existsSync(file('group_vars/web.yml')), 'TODO 4: write group_vars/web.yml with the new greeting.');
  assert.match(code('group_vars/web.yml'), /^bakery_greeting:\s*["']?Warm rolls from seven["']?\s*$/m, 'group_vars/web.yml should set bakery_greeting: Warm rolls from seven.');
});

test('tests/test.yml applies the role and uses stat, slurp and assert', () => {
  const rel = 'roles/bakery/tests/test.yml';
  assert.ok(existsSync(file(rel)), `TODO 3: write ${rel}.`);
  const t = code(rel);
  for (const m of ['stat', 'slurp', 'assert']) assert.match(t, new RegExp(`(ansible\\.builtin\\.)?${m}:`), `TODO 3: test.yml should use ansible.builtin.${m}.`);
  assert.match(t, /^\s+roles:/m, 'TODO 3: test.yml should apply the role under roles:, before its tasks.');
  assert.match(t, /b64decode/, 'slurp returns base64 text. Decode it with the b64decode filter before you compare.');
});

test('Ansible reads site.yml and test.yml (live)', () => {
  const s = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, repoPath(file('site.yml')), '--syntax-check']);
  assert.equal(s.code, 0, `site.yml is not valid, or the fleet is not running (node toolkit/fleet.mjs up):\n${s.stdout}`);
  const t = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, repoPath(file('roles/bakery/tests/test.yml')), '--syntax-check'], { env: { ANSIBLE_ROLES_PATH: repoPath(join(dirname(file('roles/bakery/tests/test.yml')), '..', '..')) } });
  assert.equal(t.code, 0, `test.yml is not valid, or it cannot find the role:\n${t.stdout}`);
});

test('web1 uses 8080, web2 uses 8081, both have the new greeting and one reload line for it', () => {
  assert.equal(getFact('c13.p1.flat_changed_web1'), 3, `The flat playbook should report changed=3 on a new web1. ${hint}`);
  assert.equal(getFact('c13.p1.port_web1'), '8080', `web1 should use port 8080. ${hint}`);
  assert.equal(getFact('c13.p1.port_web2'), '8081', `web2 should use port 8081. If it is 8080, host_vars/web2.yml is not next to inventory.ini. ${hint}`);
  assert.equal(getFact('c13.p1.greeting_web1'), 'Warm rolls from seven', `web1 should have the greeting from group_vars/web.yml. ${hint}`);
  assert.equal(getFact('c13.p1.greeting_web2'), 'Warm rolls from seven', `web2 should have the greeting from group_vars/web.yml. ${hint}`);
  assert.equal(getFact('c13.p1.reload_new_web1'), 1, `web1 should have exactly one reload line for the new greeting. ${hint}`);
  assert.equal(getFact('c13.p1.reload_new_web2'), 1, `web2 should have exactly one reload line for the new greeting. ${hint}`);
  assert.equal(getFact('c13.p1.second_changed'), 0, `A further run of site.yml should report changed=0. ${hint}`);
});

test('your test passes on the working role and fails when the template writes a fixed port', () => {
  assert.equal(getFact('c13.p1.test_failed'), 0, `Your test should pass on the working role (failed=0). ${hint}`);
  assert.equal(getFact('c13.p1.test_changed'), 0, `Your test should change nothing on a working, applied role. ${hint}`);
  assert.ok(getFact('c13.p1.test_assert_passed') >= 4, `Your test should print "All assertions passed" for two asserts on two hosts. ${hint}`);
  assert.equal(getFact('c13.p1.broken_failed_hosts'), 'web2', `With port=8080 typed into the template, your test should fail on web2 only. If it passed, it does not read the file content. ${hint}`);
  assert.equal(getFact('c13.p1.broken_assert_web2'), 'failed', `The content assert should be the task that fails on web2. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(13), { containers: 0, networks: 0, volumes: 0 });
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

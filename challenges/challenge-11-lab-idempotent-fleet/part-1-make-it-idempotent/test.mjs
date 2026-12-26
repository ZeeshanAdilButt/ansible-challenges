// Challenge 11, part 1 test.
// Run: node --test challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/test.mjs
// It fails until you have fixed site.yml and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against reference/site.yml.
const site = partFile(here, 'site.yml', 'c11.p1');
const code = () => readFileSync(site, 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('site.yml uses modules for the account, the folder and the config file', () => {
  const text = code();
  assert.ok(!text.includes('>>'), 'site.yml still appends with ">>". TODO 1: write /srv/shop/shop.conf with ansible.builtin.copy (or lineinfile).');
  assert.doesNotMatch(text, /\bmkdir\b/, 'site.yml still runs "mkdir". TODO 1: make /srv/shop with ansible.builtin.file.');
  assert.doesNotMatch(text, /\buseradd\b/, 'site.yml still runs "useradd". TODO 1: make the account bookseller with ansible.builtin.user.');
  assert.match(text, /ansible\.builtin\.user:|^\s+user:/m, 'TODO 1: the account task should use ansible.builtin.user.');
  assert.match(text, /ansible\.builtin\.file:|^\s+file:/m, 'TODO 1: the folder task should use ansible.builtin.file.');
  assert.match(text, /ansible\.builtin\.(copy|lineinfile):|^\s+(copy|lineinfile):/m, 'TODO 1: the config task should use ansible.builtin.copy or ansible.builtin.lineinfile.');
  for (const word of ['bookseller', 'shop-migrate', 'shop-check']) assert.ok(text.includes(word), `site.yml must keep the task that uses ${word}.`);
});

test('the migration has creates and the check has changed_when: false', () => {
  const text = code();
  assert.match(text, /^\s+creates:\s*\S+/m, 'TODO 2: the migration task needs creates: with the marker file the script makes.');
  assert.match(text, /creates:\s*["']?\/var\/lib\/shop\/schema-v2/, 'TODO 2: creates: must name the marker that shop-migrate makes, /var/lib/shop/schema-v2.');
  assert.match(text, /^\s+changed_when:\s*false\s*$/m, 'TODO 3: the check task needs changed_when: false, at the same indent as ansible.builtin.command:.');
});

test('Ansible can read site.yml (it has the five tasks)', () => {
  const r = ansible(['ansible-playbook', getFact('c11.p1.playbook_file') ?? `${PART}/site.yml`, '--list-tasks']);
  assert.equal(r.code, 0, `Ansible could not read site.yml. Is the fleet running? node toolkit/fleet.mjs up\n${r.stdout}`);
  const tasks = r.stdout.split('\n').filter((l) => /^ {6}\S/.test(l));
  assert.equal(tasks.length, 5, `site.yml should have 5 tasks, it has ${tasks.length}. Keep the account, folder, config, migration and check tasks.`);
});

test('the second run reported changed=0 and failed=0 on both web hosts', () => {
  assert.equal(getFact('c11.p1.second_changed_web1'), 0, `c11.p1.second_changed_web1 should be 0. A task still acts on every run. ${hint}`);
  assert.equal(getFact('c11.p1.second_changed_web2'), 0, `c11.p1.second_changed_web2 should be 0. ${hint}`);
  assert.equal(getFact('c11.p1.second_failed'), 0, `No host may fail or be unreachable in the second run. ${hint}`);
  assert.equal(getFact('c11.p1.migrate_second_web1'), 'ok', `In the second run the migration should say ok (creates found the marker). ${hint}`);
  assert.equal(getFact('c11.p1.check_second_web1'), 'ok', `In the second run the check should say ok (changed_when: false). ${hint}`);
});

test('the config file holds exactly open=9 on web1 and web2', () => {
  assert.equal(getFact('c11.p1.conf_web1'), 'open=9', `/srv/shop/shop.conf on web1 should hold exactly one line, open=9. ${hint}`);
  assert.equal(getFact('c11.p1.conf_web2'), 'open=9', `/srv/shop/shop.conf on web2 should hold exactly one line, open=9. ${hint}`);
});

test('the migration ran once on each host: the second run added no log line', () => {
  assert.equal(getFact('c11.p1.migrate_log_lines_web1'), 1, `/var/log/shop-migrate.log on web1 should have 1 line after two runs on new servers. ${hint}`);
  assert.equal(getFact('c11.p1.migrate_log_lines_web2'), 1, `/var/log/shop-migrate.log on web2 should have 1 line after two runs on new servers. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(11), { containers: 0, networks: 0, volumes: 0 });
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

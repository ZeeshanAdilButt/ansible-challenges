// Challenge 15, part 1 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-1-idempotent/test.mjs
// It fails until you have fixed menu.yml, run run.mjs once and recorded your time. That is on purpose.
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
const PART = 'challenges/challenge-15-interview-timed-tasks/part-1-idempotent';
const PREFIX = 'c15.p1';
const LIMIT_MIN = 20;
const hint = `Run: node ${PART}/run.mjs`;
const MENU = 'Monday: rice and lentils|Tuesday: vegetable pasta|Wednesday: chicken soup';
// A maintainer run with --reference is checked against reference/menu.yml.
const code = () => readFileSync(partFile(here, 'menu.yml', PREFIX), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('menu.yml keeps all five jobs and hides nothing', () => {
  const text = code();
  assert.doesNotMatch(text, /\bignore_errors\b/, 'menu.yml still has ignore_errors. Write the account with ansible.builtin.user and remove ignore_errors.');
  assert.doesNotMatch(text, /\bchanged_when\b/, 'menu.yml has changed_when. Remove it: on a task that writes, changed_when: false is a lie.');
  assert.doesNotMatch(text, /\buseradd\b/, 'menu.yml still runs useradd. Use ansible.builtin.user with system: true.');
  assert.match(text, /^\s+system:\s*true\s*$/m, 'The account task needs system: true (a system account).');
  assert.doesNotMatch(text, /\binstall -d\b|\bprintf\b|\bsed -i\b/, 'menu.yml still makes the folder, the menu or the till hour with a command. Use file, copy and lineinfile.');
  assert.match(text, /regexp:\s*["']?\^open_hour=/, 'The till task needs regexp: \'^open_hour=\', or lineinfile adds a second open_hour line.');
  assert.match(text, /creates:\s*["']?\/srv\/canteen\/cards["']?\s*$/m, 'The tarball task needs creates: /srv/canteen/cards, under the module next to cmd:.');
  for (const word of ['canteen', 'menu.txt', 'till.conf', 'cards.tar']) assert.ok(text.includes(word), `menu.yml must keep the job that uses ${word}.`);
  const r = ansible(['ansible-playbook', getFact(`${PREFIX}.playbook_file`) ?? `${PART}/menu.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `menu.yml is not a valid playbook (or the fleet is not running: node toolkit/fleet.mjs up):\n${r.stdout}`);
});

test('a second run reported changed=0 and ignored=0 on web1 and web2', () => {
  assert.equal(getFact(`${PREFIX}.second_changed_web1`), 0, `The second run should report changed=0 on web1. ${hint}`);
  assert.equal(getFact(`${PREFIX}.second_changed_web2`), 0, `The second run should report changed=0 on web2. ${hint}`);
  assert.equal(getFact(`${PREFIX}.second_ignored`), 0, `The second run should report ignored=0. ${hint}`);
  assert.equal(getFact(`${PREFIX}.second_failed`), 0, `No host may fail in the second run. ${hint}`);
});

test('a spill on web1 was repaired and reported as changed=2', () => {
  assert.equal(getFact(`${PREFIX}.drift_changed_web1`), 2, `After the spill (menu and till on web1) the run should report changed=2 on web1. If it says 0, a task is guarded by the wrong thing. ${hint}`);
  assert.equal(getFact(`${PREFIX}.drift_changed_web2`), 0, `web2 was not touched, so it should report changed=0. ${hint}`);
});

for (const h of ['web1', 'web2']) {
  test(`${h} has the account, folder, menu, till hour and dish cards`, () => {
    const uid = getFact(`${PREFIX}.uid_${h}`);
    assert.ok(typeof uid === 'number' && uid >= 0 && uid < 1000, `canteen on ${h} should be a system account (UID below 1000), it is ${uid}. Add system: true; if the account exists, remove it once with state: absent. ${hint}`);
    assert.equal(getFact(`${PREFIX}.folder_${h}`), 'canteen 755', `/srv/canteen on ${h} should belong to canteen with mode 755. ${hint}`);
    assert.equal(getFact(`${PREFIX}.menu_${h}`), MENU, `/srv/canteen/menu.txt on ${h} should hold exactly the three menu lines. ${hint}`);
    assert.equal(getFact(`${PREFIX}.till_open_lines_${h}`), 1, `/etc/canteen/till.conf on ${h} should hold one open_hour line. ${hint}`);
    assert.equal(getFact(`${PREFIX}.till_${h}`), 'till_name=canteen-till|open_hour=7|close_hour=15', `/etc/canteen/till.conf on ${h} should keep its other lines and say open_hour=7. ${hint}`);
    assert.equal(getFact(`${PREFIX}.cards_${h}`), true, `The dish cards should be in /srv/canteen/cards on ${h}. ${hint}`);
  });
}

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

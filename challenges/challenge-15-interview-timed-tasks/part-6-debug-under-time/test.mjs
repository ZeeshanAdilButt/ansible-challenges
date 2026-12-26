// Challenge 15, part 6 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/test.mjs
// One test per fault: each one fails until that fault is gone, and says which fault it is.
// The facts tests fail until you have run run.mjs once. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PART = 'challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time';
const hint = `Run: node ${PART}/run.mjs`;
const LIMIT_MIN = 25;
const INVENTORY = `# Green Leaf Laundry: one server for the washers, one for the dryers.
# This file is owned by the platform team. Do not change it.
[washers]
web1

[dryers]
web2

[laundry:children]
washers
dryers

[laundry:vars]
ansible_user=ansible
ansible_ssh_private_key_file=/home/learner/.ssh/id_ed25519
`;
// A maintainer run with --reference is checked against the files in reference/.
const usedReference = () => getFact('c15.p6.used_reference') === true;
const site = () => readFileSync(partFile(here, 'site.yml', 'c15.p6'), 'utf8');
const code = () => site().split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const readme = () => readFileSync(join(here, 'README.md'), 'utf8');
const readmeMinutes = () => Number((readme().match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m) || [])[1] ?? NaN);

test('fault 1: site.yml loads as YAML, has no tabs, and keeps both plays and the folder mode', () => {
  const text = site();
  assert.ok(!text.includes('\t'), 'site.yml has a tab. Replace it with spaces (cat -A shows a tab as ^I).');
  assert.doesNotMatch(text, /^ {7}mode:/m, 'Fault 1 is still there: mode: is one space left of state: in the folder task. Put it at 8 spaces, the column of state:.');
  assert.match(text, /^ {8}mode: "0755"\s*$/m, 'The folder task must keep mode: "0755", at the column of state:.');
  for (const play of ['Prepare all laundry servers', 'Set up the dryers']) assert.ok(text.includes(`- name: ${play}`), `Keep the play "${play}".`);
  for (const task of ['The settings folder exists', 'The opening hours are written', 'The shop name is set', 'The dryer settings are written']) assert.ok(text.includes(`- name: ${task}`), `Keep the task "${task}".`);
});

test('fault 2: the shop name task uses ansible.builtin.lineinfile', () => {
  const text = code();
  assert.doesNotMatch(text, /lineinfle/, "Fault 2 is still there: couldn't resolve module/action 'ansible.builtin.lineinfle'. ansible-doc -l ansible.builtin lists the right name.");
  assert.match(text, /- name: The shop name is set\s*\n\s+ansible\.builtin\.lineinfile:/, 'The task "The shop name is set" should use ansible.builtin.lineinfile, the module that manages one line in a file.');
});

test('the syntax check passes (live)', () => {
  // After a maintainer run the learner's file is the broken starter again; that run saved syntax_ok instead.
  if (usedReference()) return assert.equal(getFact('c15.p6.syntax_ok'), true);
  const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, '--syntax-check', `${PART}/site.yml`]);
  assert.equal(r.code, 0, `The syntax check fails. Is the fleet running (node toolkit/fleet.mjs up)? Ansible says:\n${r.stdout.split('\n').slice(0, 6).join('\n')}`);
});

test('fault 3: opening_hours is set once, for the parent group laundry', () => {
  const laundry = partFile(here, 'group_vars/laundry.yml', 'c15.p6');
  assert.ok(existsSync(laundry), 'Fault 3 is still there: group_vars/washers.yml reaches the washers only, so web2 has no opening_hours. Rename it to group_vars/laundry.yml.');
  assert.match(readFileSync(laundry, 'utf8'), /^opening_hours:\s*["']?07:00-22:00["']?\s*$/m, 'group_vars/laundry.yml should hold opening_hours: "07:00-22:00".');
  if (!usedReference()) {
    for (const dir of ['group_vars', 'host_vars']) {
      if (!existsSync(join(here, dir))) continue;
      for (const f of readdirSync(join(here, dir)).filter((n) => n !== 'laundry.yml')) {
        assert.doesNotMatch(readFileSync(join(here, dir, f), 'utf8'), /opening_hours/, `${dir}/${f} also sets opening_hours. Set it once, in group_vars/laundry.yml.`);
      }
    }
  }
  assert.doesNotMatch(code(), /opening_hours\s*\|\s*default/, 'Remove default() from the hours task: it hides the gap. The value comes from group_vars/laundry.yml.');
  assert.equal(getFact('c15.p6.web2_opening_hours'), '07:00-22:00', `ansible-inventory --host web2 should show opening_hours 07:00-22:00. ${hint}`);
  assert.equal(getFact('c15.p6.hours_web1'), 'hours=07:00-22:00', `web1 should have /etc/laundry/hours.conf with hours=07:00-22:00. ${hint}`);
  assert.equal(getFact('c15.p6.hours_web2'), 'hours=07:00-22:00', `web2 should have /etc/laundry/hours.conf with hours=07:00-22:00. ${hint}`);
});

test('fault 4: the dryer play runs on the dryers group, web2 only, and the inventory is unchanged', () => {
  assert.equal(readFileSync(join(here, 'inventory.ini'), 'utf8').replace(/\r\n/g, '\n'), INVENTORY, 'inventory.ini was changed. It belongs to another team: put it back with git and fix the playbook.');
  assert.match(code(), /- name: Set up the dryers\s*\n\s+hosts:\s*dryers\s*$/m, 'Fault 4 is still there: the play "Set up the dryers" asks for a group the inventory does not have. --list-hosts shows hosts (0). The group is dryers.');
  assert.equal(getFact('c15.p6.dryers_play_hosts'), 'web2', `--list-hosts should show web2, and only web2, under "Set up the dryers". ${hint}`);
  assert.equal(getFact('c15.p6.web1_has_dryers_conf'), false, `web1 must have no /etc/laundry/dryers.conf. ${hint}`);
});

test('fault 5: every notify names a handler, and the app on web2 was really reloaded', () => {
  const text = code();
  const handlers = [...(text.split(/^\s*handlers:\s*$/m)[1] ?? '').matchAll(/^\s*- name:\s*(.+?)\s*$/gm)].map((m) => m[1]);
  const notifies = [...text.matchAll(/^\s*notify:\s*(.+?)\s*$/gm)].map((m) => m[1].replace(/^["']|["']$/g, ''));
  assert.ok(notifies.length > 0, 'The dryer task must still notify the handler. Put the notify line back.');
  for (const n of notifies) assert.ok(handlers.includes(n), `Fault 5 is still there: notify: ${n} names no handler. The handlers are: ${handlers.join(', ')}. Make them match letter for letter.`);
  assert.ok((getFact('c15.p6.reload_log_lines_web2') ?? 0) > 0, `/var/log/laundry-reload.log on web2 should not be empty. ${hint}`);
});

test('a run ends with exit code 0 and changed=0 on web1 and web2', () => {
  assert.equal(getFact('c15.p6.second_rc'), 0, `The second run should end with exit code 0. ${hint}`);
  assert.equal(getFact('c15.p6.second_changed_web1'), 0, `The second run should report changed=0 on web1. ${hint}`);
  assert.equal(getFact('c15.p6.second_changed_web2'), 0, `The second run should report changed=0 on web2. ${hint}`);
});

test('you recorded your time', () => {
  const m = getFact('c15.p6.minutes_taken') ?? readmeMinutes();
  assert.ok(Number.isInteger(m) && m > 0, 'Write the minutes you took on the "**My time:**" line of README.md (for example **My time:** 22 minutes), or run run.mjs again with --minutes 22.');
});

test('your time against the limit (a note, it never fails)', (t) => {
  const m = getFact('c15.p6.minutes_taken') ?? readmeMinutes();
  if (Number.isInteger(m)) t.diagnostic(`${m} minutes: ${m <= LIMIT_MIN ? 'within' : 'over'} the limit of ${LIMIT_MIN}.`);
  else t.diagnostic('No time recorded yet.');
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
  assert.match(readme(), /\(\.\.\/\.\.\/\.\.\/SAFETY\.md\)/);
});

test('results.md and chart.svg exist after a recorded run', () => {
  assert.ok(existsSync(join(here, 'results.md')), 'Run run.mjs with --record to write results.md');
  const svg = readFileSync(join(here, 'chart.svg'), 'utf8');
  assert.match(svg, /role="img"/);
  assert.match(svg, /<title id="t">/);
  assert.match(svg, /<desc id="d">/);
});

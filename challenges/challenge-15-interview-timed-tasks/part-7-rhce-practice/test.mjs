// Challenge 15, part 7 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/test.mjs
// One test per exam task, in the order of the exam. Each one fails until that task is done and run.mjs has run.
// That is on purpose: the first failing test names the first task still missing.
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
const PART = 'challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice';
const hint = `Run: node ${PART}/run.mjs`;
const LIMIT_MIN = 120;
const HOSTS = ['web1', 'web2', 'db1'];
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c15.p7');
const read = (rel, task) => {
  assert.ok(existsSync(file(rel)), `${rel} is missing: task ${task} is not done yet. README.md has the task.`);
  return readFileSync(file(rel), 'utf8');
};
const repoPath = (abs) => relative(root, abs).split(sep).join('/');
const readme = () => readFileSync(join(here, 'README.md'), 'utf8');
const readmeMinutes = () => Number((readme().match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m) || [])[1] ?? NaN);

test('task 1: ansible.cfg and the inventory', () => {
  read('inventory', 1);
  const cfg = read('ansible.cfg', 1);
  const section = (name) => (cfg.split(new RegExp(`^\\[${name}\\]\\s*$`, 'm'))[1] ?? '').split(/^\[/m)[0];
  assert.match(section('defaults'), /^\s*inventory\s*=\s*\S*inventory\s*$/m, 'ansible.cfg: [defaults] needs inventory = inventory (the file of this folder).');
  assert.match(section('defaults'), /^\s*remote_user\s*=\s*ansible\s*$/m, 'ansible.cfg: [defaults] needs remote_user = ansible (the fleet logs in as ansible).');
  assert.match(section('defaults'), /^\s*roles_path\s*=\s*\S*roles\s*$/m, 'ansible.cfg: [defaults] needs roles_path = roles.');
  assert.match(section('privilege_escalation'), /^\s*become\s*=\s*(True|true|yes|1)\s*$/m, 'ansible.cfg: become = True belongs under [privilege_escalation]; under [defaults] Ansible ignores it.');
  const r = ansible(['ansible-inventory', '-i', repoPath(file('inventory')), '--list'], { merge: false });
  assert.equal(r.code, 0, `ansible-inventory could not read inventory. Is the fleet running? node toolkit/fleet.mjs up\n${r.stderr}`);
  const groups = JSON.parse(r.stdout);
  assert.deepEqual(groups.dev?.hosts ?? [], ['web1'], 'dev should be web1.');
  assert.deepEqual(groups.prod?.hosts ?? [], ['web2'], 'prod should be web2.');
  assert.deepEqual(groups.databases?.hosts ?? [], ['db1'], 'databases should be db1.');
  assert.deepEqual([...(groups.webservers?.children ?? [])].sort(), ['dev', 'prod'], 'webservers should hold the child groups dev and prod: [webservers:children].');
  assert.equal(getFact('c15.p7.cfg_remote_user'), 'ansible', `ansible-config dump on your ansible.cfg should show remote_user ansible. ${hint}`);
  assert.equal(getFact('c15.p7.cfg_become'), 'True', `ansible-config dump on your ansible.cfg should show become True. ${hint}`);
  assert.match(String(getFact('c15.p7.cfg_inventory')), /part-7-rhce-practice\/(reference\/)?inventory'\]$/, `ansible-config dump should show the inventory of this folder. ${hint}`);
  assert.match(String(getFact('c15.p7.cfg_roles_path')), /part-7-rhce-practice\/(reference\/)?roles'/, `ansible-config dump should show the roles path of this folder. ${hint}`);
  assert.equal(getFact('c15.p7.whoami_root'), 3, `ansible all -m command -a whoami should print root for all three hosts. ${hint}`);
});

test('task 2: users from Vault', () => {
  const locker = read('locker.yml', 2);
  read('users.yml', 2);
  assert.match(locker.split(/\r?\n/)[0], /^\$ANSIBLE_VAULT;1\.1;AES256/, 'locker.yml is not encrypted yet. Encrypt it with ansible-vault encrypt --vault-password-file /home/learner/.vault/exam-pass.');
  assert.equal(getFact('c15.p7.locker_has_pw_staff'), true, `locker.yml should decrypt with vault-pass and hold pw_staff. ${hint}`);
  for (const h of HOSTS) {
    assert.equal(getFact(`c15.p7.users_ok_${h}`), true, `${h} should have the group pharmacists (GID 4100) and amira (4101) and tomas (4102) in it. ${hint}`);
    assert.equal(getFact(`c15.p7.password_ok_${h}`), true, `On ${h}, amira and tomas should have a SHA-512 hash of the staff password. Use password_hash('sha512', 'SALT'). ${hint}`);
  }
});

test('task 3: the sudo rule, checked with visudo', () => {
  assert.match(read('sudo.yml', 3), /validate:\s*["']?(\/usr\/sbin\/)?visudo -cf %s/, 'sudo.yml should check the file with validate: /usr/sbin/visudo -cf %s.');
  for (const h of HOSTS) assert.equal(getFact(`c15.p7.sudo_ok_${h}`), true, `${h} should have /etc/sudoers.d/pharmacists with %pharmacists ALL=(ALL) NOPASSWD: ALL, mode 440, owner root. ${hint}`);
});

test('task 4: /etc/motd from facts on each host', () => {
  read('templates/motd.j2', 4);
  read('motd.yml', 4);
  for (const h of HOSTS) {
    const lines = String(getFact(`c15.p7.motd_${h}`) ?? '').split('|');
    assert.equal(lines.length, 3, `/etc/motd on ${h} should hold exactly three lines. ${hint}`);
    assert.equal(lines[0], `Host: ${h}`, `The first motd line on ${h} should be Host: ${h} (ansible_facts['hostname']).`);
    assert.match(lines[1] ?? '', /^IP: \d+\.\d+\.\d+\.\d+$/, `The second motd line on ${h} should be IP: and the first address in all_ipv4_addresses.`);
    assert.match(lines[2] ?? '', /^OS: Debian 12(\.\d+)?$/, `The third motd line on ${h} should be OS: Debian and its version, from facts.`);
  }
  assert.equal(getFact('c15.p7.motd_distinct_ips'), 3, `Each host should show its own IP address. Use a template, not typed text. ${hint}`);
});

test('task 5: file edits on prod only', () => {
  read('prod.yml', 5);
  assert.equal(getFact('c15.p7.log_level_lines_web2'), 'log_level=warning', `web2 should have one log_level line, log_level=warning. Use lineinfile with regexp: '^log_level='. ${hint}`);
  assert.equal(getFact('c15.p7.issue_blocks_web2'), 1, `web2 should have one marked banner block in /etc/issue (blockinfile). ${hint}`);
  assert.equal(getFact('c15.p7.issue_banner_web2'), true, `The block in /etc/issue on web2 should say Authorised staff only. ${hint}`);
  for (const h of ['web1', 'db1']) {
    assert.equal(getFact(`c15.p7.log_level_lines_${h}`), 'log_level=debug', `${h} is not prod: its settings.conf must still say log_level=debug. ${hint}`);
    assert.equal(getFact(`c15.p7.issue_blocks_${h}`), 0, `${h} is not prod: its /etc/issue must have no banner block. ${hint}`);
  }
});

test('task 6: the stock check job of amira on dev', () => {
  read('cron.yml', 6);
  assert.equal(getFact('c15.p7.cron_named_web1'), true, `amira's crontab on web1 should hold the job named stock check (#Ansible: stock check). ${hint}`);
  assert.equal(getFact('c15.p7.cron_line_web1'), true, `The job should run /usr/local/bin/stock-check at */15 on weekdays 1-5. ${hint}`);
  assert.equal(getFact('c15.p7.stock_jobs_amira_web1'), 1, `amira on web1 should have exactly one stock check job. ${hint}`);
  assert.equal(getFact('c15.p7.stock_jobs_amira_web2'), 0, `web2 is not dev: it must have no stock check job. ${hint}`);
  assert.equal(getFact('c15.p7.cron_elsewhere_web1'), false, `root on web1 and the system cron files must have no stock check job. Set user: amira. ${hint}`);
});

test('task 7: the role from the tarball', () => {
  const req = read('roles/requirements.yml', 7);
  read('hours.yml', 7);
  assert.match(req, /src:\s*\S*files\/hours-role\.tar\.gz/, 'roles/requirements.yml should name files/hours-role.tar.gz as src.');
  assert.match(req, /name:\s*hours\s*$/m, 'roles/requirements.yml should name the role hours.');
  assert.equal(getFact('c15.p7.role_from_galaxy'), true, `roles/hours should be installed by ansible-galaxy (it leaves roles/hours/meta/.galaxy_install_info). ${hint}`);
  assert.equal(getFact('c15.p7.role_default_kept'), true, `The role default should still say hours_open: "09:00". Set 07:30 in hours.yml, not in the role. ${hint}`);
  assert.equal(getFact('c15.p7.hours_db1'), 'open=07:30', `db1 should have /etc/pharmacy/hours.conf with open=07:30. ${hint}`);
  assert.equal(getFact('c15.p7.web1_hours_file'), false, `web1 is not in databases: it must have no hours file. ${hint}`);
});

test('task 8: site.yml imports the six playbooks and a second run changes nothing', () => {
  const site = read('site.yml', 8);
  for (const f of ['users', 'sudo', 'motd', 'prod', 'cron', 'hours']) {
    assert.match(site, new RegExp(`^\\s*-\\s*import_playbook:\\s*["']?(\\./)?${f}\\.yml["']?\\s*$`, 'm'), `site.yml should import ${f}.yml.`);
  }
  assert.equal(getFact('c15.p7.second_rc'), 0, `The second run of site.yml should end with exit code 0. ${hint}`);
  for (const h of HOSTS) assert.equal(getFact(`c15.p7.second_changed_${h}`), 0, `The second run should report changed=0 on ${h}. A user task without a fixed salt changes on every run. ${hint}`);
});

test('you recorded your time', () => {
  const m = getFact('c15.p7.minutes_taken') ?? readmeMinutes();
  assert.ok(Number.isInteger(m) && m > 0, 'Write the minutes you took on the "**My time:**" line of README.md (for example **My time:** 110 minutes), or run run.mjs again with --minutes 110.');
});

test('your time against the limit (a note, it never fails)', (t) => {
  const m = getFact('c15.p7.minutes_taken') ?? readmeMinutes();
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

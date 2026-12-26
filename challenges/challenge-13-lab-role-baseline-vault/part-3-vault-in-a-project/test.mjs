// Challenge 13, part 3 test.
// Run: node --test challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/test.mjs
// It fails until you have split and encrypted the variables, named the vault identity, fixed site.yml and run run.mjs once.
// That is on purpose. The database password below is a made-up practice value; the test searches your files for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project';
const hint = `Run: node ${PART}/run.mjs`;
const DB_PASS = 'crumb-practice-db-pass-0042';
// A maintainer run with --reference is checked against the files in reference/ (that project has no group_vars/web.yml).
const refRun = getFact('c13.p3.used_reference') === true;
const base = refRun ? join(here, 'reference') : here;
const read = (rel) => readFileSync(join(base, rel), 'utf8');

function iniDefault(text, key) {
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const s = line.match(/^\[(.+)\]$/);
    if (s) {
      section = s[1].trim();
      continue;
    }
    const m = line.match(/^([A-Za-z_]+)\s*[=:]\s*(.*)$/);
    if (m && section === 'defaults' && m[1] === key) return m[2].trim();
  }
  return null;
}

function plainFiles(dir) {
  const found = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) {
        if (name !== 'reference') walk(p);
      } else if (!/\.(md|mjs|svg)$/.test(name) && readFileSync(p, 'utf8').includes(DB_PASS)) found.push(relative(dir, p).split(sep).join('/'));
    }
  };
  walk(dir);
  return found;
}

test('group_vars/web.yml is gone, vars.yml is plain and points at the vault', () => {
  assert.ok(!existsSync(join(base, 'group_vars/web.yml')), 'group_vars/web.yml is still there. TODO 1: split it into group_vars/web/vars.yml and group_vars/web/vault.yml, then delete it.');
  assert.ok(existsSync(join(base, 'group_vars/web/vars.yml')), 'group_vars/web/vars.yml is missing (TODO 1).');
  const vars = read('group_vars/web/vars.yml');
  assert.ok(!vars.startsWith('$ANSIBLE_VAULT'), 'vars.yml is encrypted. Decrypt it: only vault.yml is encrypted, so every name stays searchable.');
  for (const name of ['bakery_db_host', 'bakery_db_user', 'bakery_db_password']) assert.match(vars, new RegExp(`^${name}:`, 'm'), `vars.yml should name ${name}.`);
  assert.match(vars, /^bakery_db_password:\s*["']\{\{\s*vault_bakery_db_password\s*\}\}["']\s*$/m, 'vars.yml should set bakery_db_password: "{{ vault_bakery_db_password }}".');
});

test('vault.yml is encrypted with the vault ID prod, and no project file holds the password in plain text', () => {
  assert.ok(existsSync(join(base, 'group_vars/web/vault.yml')), 'group_vars/web/vault.yml is missing (TODO 1).');
  const first = read('group_vars/web/vault.yml').split(/\r?\n/)[0].trim();
  assert.match(first, /^\$ANSIBLE_VAULT;1\.2;AES256;prod$/, `The first line of vault.yml is "${first}". Encrypt it with --vault-id prod@/home/learner/.vault/prod-pass (a 1.1 header has no vault ID).`);
  const plain = plainFiles(base);
  assert.deepEqual(plain, [], `These files hold the database password in plain text: ${plain.join(', ')}. Delete the old file, encrypt the vault file.`);
});

test('ansible.cfg names the vault identity prod and its password file under [defaults]', () => {
  const id = iniDefault(read('ansible.cfg'), 'vault_identity_list');
  assert.ok(id, 'ansible.cfg has no vault_identity_list line under [defaults]. TODO 3 in ansible.cfg says what to add.');
  assert.match(id, /^prod@\/\S+$/, `vault_identity_list is "${id}". It should be prod@ and the full path of the password file.`);
  assert.doesNotMatch(read('ansible.cfg'), /prod-practice-pass-not-real/, 'ansible.cfg holds the vault password itself. Name only the path of the password file.');
});

test('site.yml: the debug line names no secret, the copy task has no_log at the task level and mode 0600', () => {
  const site = read('site.yml').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const debug = site.split(/\n\s*- name:/).find((t) => /debug:/.test(t)) ?? '';
  assert.doesNotMatch(debug, /bakery_db_password/, 'TODO 2: the debug task still prints bakery_db_password. Name only the user and the host.');
  assert.match(site, /mode:\s*["']0600["']/, 'TODO 4: the copy task needs mode: "0600", in quotes.');
  assert.equal(getFact('c13.p3.no_log_on_task'), true, `TODO 4: the copy task needs no_log: true at the same indent as ansible.builtin.copy: (not under its options). ${hint}`);
});

test('a plain run worked with no vault option, and no run printed the password', () => {
  assert.equal(getFact('c13.p3.vault_header'), '$ANSIBLE_VAULT;1.2;AES256;prod', `${hint}`);
  assert.equal(getFact('c13.p3.pass_file_mode'), '600', `The prod password file should have mode 600 (chmod 600 /home/learner/.vault/prod-pass). ${hint}`);
  assert.equal(getFact('c13.p3.vault_holds_password'), true, `ansible-vault view with the prod password file should show vault_bakery_db_password. ${hint}`);
  assert.equal(getFact('c13.p3.config_lists_identity'), true, `ansible-config dump should list DEFAULT_VAULT_IDENTITY_LIST. ${hint}`);
  assert.equal(getFact('c13.p3.first_failed'), 0, `A plain run of site.yml should work. ${hint}`);
  assert.equal(getFact('c13.p3.first_leak_lines'), 0, `The plain run printed the password. The debug task still shows it (TODO 2). ${hint}`);
  assert.equal(getFact('c13.p3.copy_rewrote_web1'), true, `In the -v --diff run the copy task should rewrite db.conf on web1. ${hint}`);
  assert.equal(getFact('c13.p3.diff_leak_lines'), 0, `The -v --diff run printed the password (a +password= line or a msg). Add no_log: true to the copy task. ${hint}`);
  assert.equal(getFact('c13.p3.no_log_notice'), true, `The -v run should show the no_log notice for the copy task. ${hint}`);
});

test('db.conf is root-only and holds the password on web1 and web2', () => {
  for (const h of ['web1', 'web2']) {
    assert.equal(getFact(`c13.p3.db_conf_mode_${h}`), 'root:root:600', `${h}: /etc/bakery/db.conf should be root:root with mode 600. ${hint}`);
    assert.equal(getFact(`c13.p3.db_conf_has_password_${h}`), true, `${h}: /etc/bakery/db.conf should hold the password line. ${hint}`);
  }
});

test('live: the inventory opens the vault with the identity, and not without it', { skip: refRun && 'a --reference run: the part folder holds the learner files again, not the reference project' }, () => {
  const id = getFact('c13.p3.identity_list') ?? iniDefault(read('ansible.cfg'), 'vault_identity_list') ?? '';
  const inv = `${PART}/inventory.ini`;
  const without = ansible(['ansible-inventory', '-i', inv, '--host', 'web1'], { env: { ANSIBLE_VAULT_IDENTITY_LIST: '' } });
  assert.notEqual(without.code, 0, 'ansible-inventory read the vars with no vault secret. Is vault.yml encrypted? Is the fleet running (node toolkit/fleet.mjs up)?');
  const withId = ansible(['ansible-inventory', '-i', inv, '--host', 'web1'], { env: { ANSIBLE_VAULT_IDENTITY_LIST: id }, merge: false });
  assert.equal(withId.code, 0, `ansible-inventory could not open the vault with ${id}. Does the password file exist in the control container? See the README, step 5.`);
  assert.match(withId.stdout, /"bakery_db_password"/, 'ansible-inventory --host web1 should show bakery_db_password.');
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

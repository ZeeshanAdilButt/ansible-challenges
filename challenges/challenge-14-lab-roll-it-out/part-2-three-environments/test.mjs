// Challenge 14, part 2 test.
// Run: node --test challenges/challenge-14-lab-roll-it-out/part-2-three-environments/test.mjs
// It fails until you have built the three environments and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-14-lab-roll-it-out/part-2-three-environments';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c14.p2');
const repoPath = (abs) => relative(root, abs).split(sep).join('/');
const ENVS = { dev: ['web1', 'dev', 8080], staging: ['web2', 'staging', 8081], prod: ['db1', 'prod', 80] };

test('the three inventories, the role, the playbook and ansible.cfg are there', () => {
  for (const e of Object.keys(ENVS)) {
    assert.ok(existsSync(file(`inventories/${e}/hosts.ini`)), `inventories/${e}/hosts.ini is missing. TODO 1 in the old site.yml.`);
    assert.ok(existsSync(file(`inventories/${e}/group_vars/all.yml`)), `inventories/${e}/group_vars/all.yml is missing. Put one group_vars/all.yml inside each environment folder.`);
  }
  for (const rel of ['roles/shop_web/defaults/main.yml', 'roles/shop_web/templates/env.conf.j2', 'roles/shop_web/tasks/main.yml']) {
    assert.ok(existsSync(file(rel)), `${rel} is missing. TODO 2: the role has defaults, a template and tasks.`);
  }
  assert.ok(existsSync(file('playbooks/site.yml')), 'playbooks/site.yml is missing. TODO 3.');
  assert.ok(existsSync(file('ansible.cfg')), 'ansible.cfg is missing. TODO 4.');
});

test('the old flat site.yml and inventory.ini are gone', () => {
  if (getFact('c14.p2.used_reference') === true) return; // the maintainer run moved them away for its duration
  for (const f of ['site.yml', 'inventory.ini']) assert.ok(!existsSync(join(here, f)), `${f} is still in the part folder. TODO 6: delete it once the three inventories work.`);
});

test('the template reads shop_env and shop_port, and ansible.cfg makes dev the default', () => {
  const t = readFileSync(file('roles/shop_web/templates/env.conf.j2'), 'utf8');
  assert.match(t, /\{\{\s*shop_env\s*\}\}/, 'The template should write env={{ shop_env }}.');
  assert.match(t, /\{\{\s*shop_port\s*\}\}/, 'The template should write port={{ shop_port }}.');
  const cfg = readFileSync(file('ansible.cfg'), 'utf8');
  assert.match(cfg, /^\s*inventory\s*=\s*inventories\/dev\/hosts\.ini\s*$/m, 'ansible.cfg should say inventory = inventories/dev/hosts.ini.');
  assert.match(cfg, /^\s*roles_path\s*=\s*roles\s*$/m, 'ansible.cfg should say roles_path = roles.');
});

test('each inventory gives its own host its own values (live, with ansible-inventory)', () => {
  for (const [e, [host, env, port]] of Object.entries(ENVS)) {
    const path = repoPath(file(`inventories/${e}/hosts.ini`));
    const list = ansible(['ansible-inventory', '-i', path, '--list'], { merge: false });
    assert.equal(list.code, 0, `ansible-inventory could not read ${path}. Is the fleet running? node toolkit/fleet.mjs up\n${list.stderr}`);
    assert.deepEqual(JSON.parse(list.stdout).web?.hosts ?? [], [host], `The group web in the ${e} inventory should hold only ${host}.`);
    const one = JSON.parse(ansible(['ansible-inventory', '-i', path, '--host', host], { merge: false }).stdout || '{}');
    assert.equal(one.shop_env, env, `${host} should get shop_env ${env} from inventories/${e}/group_vars/all.yml.`);
    assert.equal(one.shop_port, port, `${host} should get shop_port ${port} from inventories/${e}/group_vars/all.yml.`);
    assert.equal(one.ansible_user, 'ansible', `inventories/${e}/hosts.ini needs the fleet's login lines under [all:vars].`);
  }
});

test('a ping through each inventory answered, and a run with no -i went to dev only', () => {
  assert.equal(getFact('c14.p2.ping_success'), 3, `One ping through each inventory should answer (3 in all). ${hint}`);
  assert.equal(getFact('c14.p2.noi_hosts'), 'web1', `A run with no -i (the project's ansible.cfg) should reach web1 only. ${hint}`);
  assert.equal(getFact('c14.p2.dev_second_changed'), 0, `The second dev run should report changed=0. ${hint}`);
});

test('the guard refuses prod without the word, and with the word no', () => {
  assert.equal(getFact('c14.p2.prod_refused_exit'), 2, `A run against prod without -e confirm_prod=yes should fail (exit code 2). ${hint}`);
  assert.equal(getFact('c14.p2.prod_refused_role_lines'), 0, `The refused run must stop before the role. Put the guard under pre_tasks:. ${hint}`);
  assert.equal(getFact('c14.p2.prod_refused_message'), true, `The refusal should say "This is prod. Run again with -e confirm_prod=yes". ${hint}`);
  assert.equal(getFact('c14.p2.prod_no_refused'), true, `-e confirm_prod=no must be refused too. Compare with the word yes. ${hint}`);
  assert.equal(getFact('c14.p2.db1_after_refusal'), '# written by the old flat site.yml', `The refused runs must leave db1 alone. ${hint}`);
});

test('each host holds the values of its own environment, and check runs predict nothing', () => {
  assert.equal(getFact('c14.p2.env_web1'), '# Managed by Ansible, role shop_web|env=dev|port=8080', `web1 should have the dev values from the role. ${hint}`);
  assert.equal(getFact('c14.p2.env_web2'), '# Managed by Ansible, role shop_web|env=staging|port=8081', `web2 should have the staging values. ${hint}`);
  assert.equal(getFact('c14.p2.env_db1'), '# Managed by Ansible, role shop_web|env=prod|port=80', `db1 should have the prod values. ${hint}`);
  assert.equal(getFact('c14.p2.staging_second_changed'), 0, `The second staging run should report changed=0. ${hint}`);
  assert.equal(getFact('c14.p2.prod_second_changed'), 0, `The second prod run should report changed=0. ${hint}`);
  assert.equal(getFact('c14.p2.check_staging_changed'), 0, `A check run of staging should predict changed=0. ${hint}`);
  assert.equal(getFact('c14.p2.check_prod_changed'), 0, `A check run of prod should predict changed=0. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(14), { containers: 0, networks: 0, volumes: 0 });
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

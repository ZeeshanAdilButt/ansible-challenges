// Challenge 12, part 1 test.
// Run: node --test challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/test.mjs
// It fails until you have fixed the inventory, written host_vars/web2.yml and become.yml, and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c12.p1');
const repoPath = (abs) => relative(root, abs).split(sep).join('/');
const code = (abs) => readFileSync(abs, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !/^\s*[#;]/.test(l));
const hostLine = (lines, host) => lines.find((l) => l.trim().split(/\s+/)[0] === host) ?? '';

test('inventory.ini: web1 uses the group user, web2 has port 2222', () => {
  const inv = code(file('inventory.ini'));
  assert.doesNotMatch(hostLine(inv, 'web1'), /ansible_user\s*=/, 'TODO 1: the web1 line still sets ansible_user (a user that does not exist on web1). Remove it.');
  assert.match(hostLine(inv, 'web2'), /ansible_port\s*=\s*2222\b/, 'TODO 2: add ansible_port=2222 to the web2 line (key=value, no colon).');
});

test('host_vars/web2.yml gives web2 its sudo password, and web1 gets none', () => {
  assert.ok(existsSync(file('host_vars/web2.yml')), 'TODO 3: create host_vars/web2.yml in the part folder with ansible_become_password: lab.');
  assert.match(readFileSync(file('host_vars/web2.yml'), 'utf8'), /^ansible_become_password:\s*\S+/m, 'TODO 3: host_vars/web2.yml must set ansible_become_password.');
  assert.ok(!existsSync(join(dirname(file('host_vars/web2.yml')), 'web1.yml')), 'web1 must not get a sudo password: remove host_vars/web1.yml.');
});

test('ansible-inventory shows the user for web1 and the port for web2', () => {
  const inv = repoPath(file('inventory.ini'));
  const one = ansible(['ansible-inventory', '-i', inv, '--host', 'web1'], { merge: false });
  assert.equal(one.code, 0, `ansible-inventory could not read inventory.ini. Is the fleet running? node toolkit/fleet.mjs up\n${one.stderr}`);
  const v1 = JSON.parse(one.stdout);
  assert.equal(v1.ansible_user, 'ansible', `ansible-inventory --host web1 shows the user ${v1.ansible_user}. It should be ansible.`);
  assert.equal(v1.ansible_become_password, undefined, 'web1 gets a sudo password. Set it for web2 only, in host_vars/web2.yml.');
  const v2 = JSON.parse(ansible(['ansible-inventory', '-i', inv, '--host', 'web2'], { merge: false }).stdout);
  assert.equal(v2.ansible_port, 2222, `ansible-inventory --host web2 shows the port ${v2.ansible_port}. It should be 2222.`);
});

test('become.yml is valid and sets become: true', () => {
  const lines = code(file('become.yml')).join('\n');
  assert.match(lines, /^\s+become:\s*(true|yes)\s*$/m, 'TODO 4: become.yml needs become: true (become_user alone does not turn become on).');
  assert.match(lines, /\/root\/become-ok/, 'TODO 4: become.yml should write /root/become-ok.');
  const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, getFact('c12.p1.used_reference') ? repoPath(file('become.yml')) : `${PART}/become.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `become.yml is not a valid playbook:\n${r.stdout}`);
});

test('both servers answer and become gives root on both', () => {
  assert.equal(getFact('c12.p1.ping_success'), 2, `Both servers should answer a ping through your inventory. ${hint}`);
  assert.equal(getFact('c12.p1.whoami_web2'), 'root', `ansible web2 -b -m command -a whoami should print root. ${hint}`);
  assert.equal(getFact('c12.p1.whoami_root_hosts'), 2, `ansible all -b -m command -a whoami should print root for both servers. ${hint}`);
  assert.equal(getFact('c12.p1.web2_sudo_asks'), true, `The sudo rule on web2 must still ask for a password. Do not change it: give Ansible the password instead. ${hint}`);
});

test('/root/become-ok is on both servers, owned by root, and a second run changed nothing', () => {
  assert.equal(getFact('c12.p1.become_ok_web1'), 'root ok', `web1 should have /root/become-ok, owned by root, holding ok. ${hint}`);
  assert.equal(getFact('c12.p1.become_ok_web2'), 'root ok', `web2 should have /root/become-ok, owned by root, holding ok. ${hint}`);
  assert.equal(getFact('c12.p1.second_changed'), 0, `The second run of become.yml should report changed=0. ${hint}`);
  assert.equal(getFact('c12.p1.second_failed'), 0, `No server may fail or be unreachable in the second run. ${hint}`);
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

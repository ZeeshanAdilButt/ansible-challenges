// Challenge 11, part 3 test.
// Run: node --test challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/test.mjs
// It fails until you have fixed the right place and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won';
const hint = `Run: node ${PART}/run.mjs`;
const PLACES = {
  'roles/bikeshop/defaults/main.yml': 8000,
  'group_vars/all.yml': 8010,
  'group_vars/web.yml': 8020,
  'host_vars/web2.yml': 8030,
};
// A maintainer run with --reference is checked against reference/site.yml.
const site = () => readFileSync(partFile(here, 'site.yml', 'c11.p3'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('the play in site.yml no longer sets shop_port, and has a debug task', () => {
  const text = site();
  assert.doesNotMatch(text, /^\s+shop_port:/m, 'The play still sets shop_port. A play value covers every host and beats host_vars. Find it in site.yml and remove it (TODO 2).');
  assert.match(text, /debug:/, 'TODO 1: add a tasks: key with one ansible.builtin.debug task.');
  assert.match(text, /^\s+var:\s*shop_port\s*$/m, 'TODO 1: the debug task needs var: shop_port (no braces).');
});

test('the role default and the three inventory files still hold their values', () => {
  for (const [rel, port] of Object.entries(PLACES)) {
    assert.match(readFileSync(join(here, rel), 'utf8'), new RegExp(`^shop_port: ${port}\\s*$`, 'm'), `${rel} should still hold shop_port: ${port}. Put it back: the fix belongs in site.yml.`);
  }
});

test('Ansible reads site.yml and the inventory still says 8030 for web2', () => {
  const r = ansible(['ansible-inventory', '-i', `${PART}/inventory.ini`, '--host', 'web2'], { merge: false });
  assert.equal(r.code, 0, `ansible-inventory could not read inventory.ini. Is the fleet running? node toolkit/fleet.mjs up\n${r.stderr}`);
  assert.equal(JSON.parse(r.stdout).shop_port, 8030, 'ansible-inventory --host web2 should show shop_port 8030.');
  const s = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, getFact('c11.p3.playbook_file') ?? `${PART}/site.yml`, '--syntax-check']);
  assert.equal(s.code, 0, `site.yml is not a valid playbook:\n${s.stdout}`);
});

test('the debug task printed 8020 for web1 and 8030 for web2 in check mode', () => {
  assert.equal(getFact('c11.p3.debug_web1'), 8020, `debug should print 8020 for web1 (group_vars/web.yml). ${hint}`);
  assert.equal(getFact('c11.p3.debug_web2'), 8030, `debug should print 8030 for web2 (host_vars/web2.yml). If it prints 8020, the play still sets shop_port. ${hint}`);
});

test('the port files hold the right values and a check-mode run has nothing left to change', () => {
  assert.equal(getFact('c11.p3.port_web1'), 'port=8020', `/etc/shop/port.conf on web1 should hold port=8020. If it holds 8030, a run used -e. ${hint}`);
  assert.equal(getFact('c11.p3.port_web2'), 'port=8030', `/etc/shop/port.conf on web2 should hold port=8030. ${hint}`);
  assert.equal(getFact('c11.p3.second_changed'), 0, `The second run should report changed=0. ${hint}`);
  assert.equal(getFact('c11.p3.check_changed'), 0, `The check-mode run without -e should have nothing left to change. ${hint}`);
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

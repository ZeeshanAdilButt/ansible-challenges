// Challenge 14, part 1 test.
// Run: node --test challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/test.mjs
// It fails until you have finished rollout.yml and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-14-lab-roll-it-out/part-1-rolling-update';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against reference/rollout.yml.
const code = () => readFileSync(partFile(here, 'rollout.yml', 'c14.p1'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('rollout.yml has serial 1, two tasks on db1, a handler and a flush', () => {
  const text = code();
  assert.match(text, /^\s*serial:\s*1\s*$/m, 'TODO 1: rollout.yml needs serial: 1 at play level.');
  assert.ok((text.match(/^\s*delegate_to:\s*db1\s*$/gm) ?? []).length >= 2, 'TODO 2 and 4: the drain and the return need delegate_to: db1 (db1 holds the pool in the challenge).');
  assert.match(text, /^\s*notify:/m, 'TODO 3: the config task needs notify: with the name of the handler.');
  assert.match(text, /^\s*handlers:/m, 'TODO 3: the restart must move under handlers:, at the same indent as tasks:.');
  assert.match(text, /flush_handlers/, 'TODO 3: add ansible.builtin.meta: flush_handlers before the health check.');
});

test('rollout.yml stops at the first failure and drains only on a real change', () => {
  const text = code();
  assert.match(text, /^\s*max_fail_percentage:\s*0\s*$/m, 'TODO 5: rollout.yml needs max_fail_percentage: 0 at play level.');
  assert.match(text, /^\s*check_mode:\s*true\s*$/m, 'TODO 6: add a first task that copies the config with check_mode: true and register: config_check.');
  assert.match(text, /when:\s*config_check is changed/, 'TODO 6: the drain needs when: config_check is changed.');
});

test('Ansible can read rollout.yml with the rollout inventory', () => {
  const r = ansible(['ansible-playbook', '-i', 'inventory/rollout.ini', getFact('c14.p1.playbook_file') ?? `${PART}/rollout.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `Ansible could not read rollout.yml. Is the rollout fleet running? node toolkit/fleet.mjs up --rollout\n${r.stdout}`);
});

test('the first rollout stopped at web2 and kept web3 to web6 safe', () => {
  assert.equal(getFact('c14.p1.stop_exit_code'), 2, `The first rollout should stop with exit code 2. ${hint}`);
  assert.equal(getFact('c14.p1.stop_recap_hosts'), 'web1,web2', `The recap of the stopped run should list web1 and web2 only. Keep serial: 1. ${hint}`);
  assert.equal(getFact('c14.p1.stop_web1_v2_in_pool'), true, `web1 should run version 2 and be back in the pool. Is the flush before the check, and the return task there? ${hint}`);
  assert.equal(getFact('c14.p1.stop_web2_config'), 'version=2', `web2 should have got version 2 in its batch. ${hint}`);
  assert.equal(getFact('c14.p1.stop_web2_out_of_pool'), true, `web2 failed its check and must stay out of the pool. Remove any ignore_errors. ${hint}`);
  assert.equal(getFact('c14.p1.stop_untouched'), 4, `web3 to web6 should keep version 1, never restart and stay in the pool. ${hint}`);
  assert.equal(getFact('c14.p1.stop_health_message'), true, `The fatal line of web2 should hold "FAIL: seat map /srv/shop/seats.db is empty". ${hint}`);
});

test('after the repair the same playbook finished the job', () => {
  assert.equal(getFact('c14.p1.web2_repaired'), true, `The seat map on web2 should be its backup again. ${hint}`);
  assert.equal(getFact('c14.p1.finish_exit_code'), 0, `The rollout after the repair should finish (exit code 0). ${hint}`);
  assert.equal(getFact('c14.p1.finish_on_v2'), 6, `All six web hosts should run version 2. ${hint}`);
  assert.equal(getFact('c14.p1.pool_hosts'), 'web1,web2,web3,web4,web5,web6', `The pool on db1 should list web1 to web6. ${hint}`);
  assert.equal(getFact('c14.p1.pool_lines'), 6, `The pool should list each host once. ${hint}`);
  assert.equal(getFact('c14.p1.restarts_each'), '1,1,1,1,1,1', `Each host should have restarted exactly once. A restart must be a handler. ${hint}`);
  assert.equal(getFact('c14.p1.pool_files_on_web'), 0, `No web host may have its own /etc/lb/pool. Give both pool tasks delegate_to: db1. ${hint}`);
});

test('a run with nothing to do changes nothing, and a host left out goes back', () => {
  assert.equal(getFact('c14.p1.quiet_changed'), 0, `A run with nothing to do should report changed=0. Drain only when config_check is changed. ${hint}`);
  assert.equal(getFact('c14.p1.quiet_failed'), 0, `No host may fail in the quiet run. ${hint}`);
  assert.equal(getFact('c14.p1.quiet_pool_same'), true, `The quiet run must leave the pool file alone. ${hint}`);
  assert.equal(getFact('c14.p1.back_in_pool'), true, `A host taken out of the pool should go back on the next run. The return task must have no when. ${hint}`);
});

test('the rollout fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'web3', 'web4', 'web5', 'web6', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the rollout fleet: node toolkit/fleet.mjs up --rollout`);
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

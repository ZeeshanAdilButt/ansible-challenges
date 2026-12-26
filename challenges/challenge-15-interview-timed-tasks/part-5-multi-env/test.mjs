// Challenge 15, part 5 test.
// Run: node --test challenges/challenge-15-interview-timed-tasks/part-5-multi-env/test.mjs
// It fails until you have built the layout, run run.mjs once and written your time and your answers in README.md. That is on purpose.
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
const PART = 'challenges/challenge-15-interview-timed-tasks/part-5-multi-env';
const hint = `Run: node ${PART}/run.mjs`;
const LIMIT_MIN = 20;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c15.p5');
const repoPath = (abs) => relative(root, abs).split(sep).join('/');
const usedReference = () => getFact('c15.p5.used_reference') === true;
const readme = () => readFileSync(join(here, 'README.md'), 'utf8');
const readmeMinutes = () => Number((readme().match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m) || [])[1] ?? NaN);

function inventory(rel) {
  const r = ansible(['ansible-inventory', '-i', repoPath(file(rel)), '--list'], { merge: false });
  assert.equal(r.code, 0, `ansible-inventory could not read ${rel}. Is the fleet running? node toolkit/fleet.mjs up\n${r.stderr}`);
  return JSON.parse(r.stdout)._meta?.hostvars ?? {};
}

test('the two inventories and their group_vars are there', () => {
  for (const rel of ['inventories/dev/hosts.ini', 'inventories/dev/group_vars/all.yml', 'inventories/prod/hosts.ini', 'inventories/prod/group_vars/all.yml']) {
    assert.ok(existsSync(file(rel)), `${rel} is missing. TODO 1 in site.yml: one folder per environment under inventories/.`);
  }
});

test('dev lists only web1 and prod only web2, each with its own values', () => {
  const dev = inventory('inventories/dev/hosts.ini');
  const prod = inventory('inventories/prod/hosts.ini');
  assert.deepEqual(Object.keys(dev).sort(), ['web1'], 'inventories/dev/hosts.ini should list web1 only.');
  assert.deepEqual(Object.keys(prod).sort(), ['web2'], 'inventories/prod/hosts.ini should list web2 only.');
  assert.equal(dev.web1.gym_env, 'dev', 'web1 should get gym_env: dev from inventories/dev/group_vars/all.yml.');
  assert.equal(dev.web1.gym_db, 'db-dev.gym.internal', 'web1 should get gym_db: db-dev.gym.internal.');
  assert.equal(prod.web2.gym_env, 'prod', 'web2 should get gym_env: prod from inventories/prod/group_vars/all.yml.');
  assert.equal(prod.web2.gym_db, 'db-prod.gym.internal', 'web2 should get gym_db: db-prod.gym.internal.');
});

test('the flat hosts.ini is gone and site.yml sets no gym values', () => {
  // A maintainer run hides the flat file for the run only, so it is checked by the saved fact.
  const gone = usedReference() ? getFact('c15.p5.flat_inventory_gone') : !existsSync(join(here, 'hosts.ini'));
  assert.equal(gone, true, 'The flat hosts.ini is still there. Delete it (TODO 1), so nothing can bypass the split.');
  const code = readFileSync(file('site.yml'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(code, /^\s+gym_(env|db):/m, 'site.yml still sets gym_env or gym_db. Remove the vars: block (TODO 2): play values beat group_vars.');
  assert.match(code, /confirm_prod/, 'TODO 3: the first task should refuse prod unless -e confirm_prod=yes is given.');
});

test('a prod run without the confirm fails and changes nothing on web2', () => {
  assert.notEqual(getFact('c15.p5.guard_rc') ?? 0, 0, `A prod run without -e confirm_prod=yes should fail. ${hint}`);
  assert.equal(getFact('c15.p5.guard_failed_web2'), 1, `The recap should show failed=1 for web2. ${hint}`);
  assert.equal(getFact('c15.p5.guard_changed_web2'), 0, `The guard must come before any change: changed=0 on web2. ${hint}`);
  assert.equal(getFact('c15.p5.guard_web2_untouched'), true, `web2 must have no /etc/gym after the refused run. Move the guard to the top of tasks:. ${hint}`);
  assert.equal(getFact('c15.p5.dev_first_rc'), 0, `A dev run needs no confirm and must pass. Test gym_env != 'prod' in the guard. ${hint}`);
});

test('web1 has the dev values and web2 the prod values', () => {
  assert.equal(getFact('c15.p5.env_web1'), 'env=dev|db=db-dev.gym.internal', `/etc/gym/env.conf on web1 should hold env=dev and db=db-dev.gym.internal. ${hint}`);
  assert.equal(getFact('c15.p5.env_web2'), 'env=prod|db=db-prod.gym.internal', `/etc/gym/env.conf on web2 should hold env=prod and db=db-prod.gym.internal. ${hint}`);
});

test('further runs of dev and of prod with the confirm report changed=0', () => {
  assert.equal(getFact('c15.p5.dev_again_changed'), 0, `The second dev run should report changed=0 on web1. ${hint}`);
  assert.equal(getFact('c15.p5.prod_again_changed'), 0, `The second prod run should report changed=0 on web2. ${hint}`);
});

test('you recorded your time', () => {
  const m = getFact('c15.p5.minutes_taken') ?? readmeMinutes();
  assert.ok(Number.isInteger(m) && m > 0, 'Write the minutes you took on the "**My time:**" line of README.md (for example **My time:** 18 minutes), or run run.mjs again with --minutes 18.');
});

test('your time against the limit (a note, it never fails)', (t) => {
  const m = getFact('c15.p5.minutes_taken') ?? readmeMinutes();
  if (Number.isInteger(m)) t.diagnostic(`${m} minutes: ${m <= LIMIT_MIN ? 'within' : 'over'} the limit of ${LIMIT_MIN}. ${m <= LIMIT_MIN ? '' : 'Try again another day, with the two-minute read first.'}`);
  else t.diagnostic('No time recorded yet.');
});

test('you wrote your three sentences and the change a reviewer would reject in README.md', { skip: usedReference() && 'a maintainer run with --reference' }, () => {
  const answers = readme().split('## Your answers')[1] ?? '';
  assert.ok(answers.trim(), 'README.md has no "## Your answers" section. Put it back from git.');
  assert.doesNotMatch(answers.split(/\n## /)[0], /\bTODO\b/, 'Replace the TODO lines under "## Your answers" in README.md with your three sentences and the change a reviewer would reject.');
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

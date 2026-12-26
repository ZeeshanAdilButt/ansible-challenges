// Challenge 15, part 3: write a role with tests (timed, 30 minutes).
// Run: node challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/run.mjs
// Add --minutes <N> to record the minutes you took (saved in facts.json and in the "My time:" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/roles/motd in place of your roles/motd (for maintainers; your files are put back afterwards).

import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, firstMissing, linesOn, parseRecap, stepper, taskStatus, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 3: write a role with tests (30 minutes)');
const step = stepper(rec);
const CHALLENGE = 15;
const PREFIX = 'c15.p3';
const LIMIT_MIN = 30;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;
const TEST = `${PART}/roles/motd/tests/test.yml`;
// The toolkit always reads the repository's ansible.cfg, not the one in this folder, so the roles path is passed as a variable.
const ROLES = { ANSIBLE_ROLES_PATH: `/work/${PART}/roles` };
// The broken copy of your role: the same files, with a template that writes only "Welcome".
const BROKEN_DIR = join(here, 'broken-copy');
const BROKEN_ROLES = { ANSIBLE_ROLES_PATH: `/work/${PART}/broken-copy/roles` };
const BROKEN_TEST = `${PART}/broken-copy/roles/motd/tests/test.yml`;
const ROLE_FILES = ['roles/motd/defaults/main.yml', 'roles/motd/templates/motd.j2', 'roles/motd/tasks/main.yml', 'roles/motd/handlers/main.yml', 'roles/motd/tests/test.yml'];
const HANDLER_LOG = '/var/log/banner-changes.log';

// ---- your time: --minutes N, or the "My time:" line in README.md ----
function minutesFromArgs() {
  const i = process.argv.indexOf('--minutes');
  if (i < 0) return undefined;
  const n = Number(process.argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) {
    console.error('--minutes needs the whole number of minutes you took, for example: --minutes 27');
    process.exit(2);
  }
  return n;
}
function recordTime() {
  const readme = join(here, 'README.md');
  const text = readFileSync(readme, 'utf8');
  let minutes = minutesFromArgs();
  if (minutes !== undefined) {
    writeFileSync(readme, text.replace(/^\*\*My time:\*\*.*$/m, `**My time:** ${minutes} minutes (time limit ${LIMIT_MIN} minutes)`));
  } else {
    const m = text.match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m);
    if (m) minutes = Number(m[1]);
  }
  setFact(`${PREFIX}.time_limit_min`, LIMIT_MIN);
  if (minutes === undefined) {
    console.log(`Your time is not recorded yet. When you stop the timer, run this again with --minutes <N>, for example: node ${PART}/run.mjs --minutes 27`);
    return;
  }
  setFact(`${PREFIX}.minutes_taken`, minutes);
  console.log(minutes <= LIMIT_MIN ? `Your time: ${minutes} minutes, within the limit of ${LIMIT_MIN}.` : `Your time: ${minutes} minutes, over the limit of ${LIMIT_MIN}. Do it again in a week and compare.`);
}

// Your time is saved first, so it is kept even when the run below stops.
recordTime();

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const text = (rel) => readFileSync(join(here, rel), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const failedHosts = (rows) => Object.values(rows).filter((r) => r.failed + r.unreachable > 0).length;

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  // Your role must have its five files, each with its job, before anything else makes sense.
  const missing = firstMissing(here, ROLE_FILES);
  if (missing) throw new Error(`${missing} is missing. Write it (the TODO lines in site.yml list the five files) and run this again.`);
  if (!/motd_contact/.test(text('roles/motd/templates/motd.j2')) || !/ansible_(facts|distribution|hostname)/.test(text('roles/motd/templates/motd.j2'))) {
    throw new Error('templates/motd.j2 should write the contact from motd_contact and the host and system from facts (ansible_facts[...]).');
  }
  if (!/^\s*notify:/m.test(text('roles/motd/tasks/main.yml'))) throw new Error('tasks/main.yml has no notify:. The template task must notify the handler.');
  if (!/assert:/.test(text('roles/motd/tests/test.yml'))) throw new Error('tests/test.yml does not use ansible.builtin.assert yet.');

  // Step 0: a known start. Two new web servers with Debian's own /etc/motd.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml puts /usr/local/bin/banner-changed on web1 and web2.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  for (const f of [SITE, TEST]) {
    const s = ansible(['ansible-playbook', '-i', INV, f, '--syntax-check'], { env: ROLES });
    if (s.code !== 0) throw new Error(`${f} is not valid yet. Ansible says:\n${s.stdout.trim()}`);
  }

  // Step 1: the role through site.yml, twice. The first run changes the banner and runs the handler once per host.
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2. The handler ran on ${Object.keys(taskStatus(r.stdout, 'Record the banner change')).length} host(s).`;
  });
  if (first.code !== 0) throw new Error('The first run of site.yml failed. Read the output above, fix the role and run this again.');
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => `Second run: changed=${total(parseRecap(r.stdout), 'changed')}. The handler ran on ${Object.keys(taskStatus(r.stdout, 'Record the banner change')).length} host(s).`);
  const motd = { web1: linesOn('web1', '/etc/motd'), web2: linesOn('web2', '/etc/motd') };
  const log = { web1: linesOn('web1', HANDLER_LOG), web2: linesOn('web2', HANDLER_LOG) };
  step(['ansible', '-i', INV, 'web', '-m', 'command', '-a', 'cat /etc/motd'], 'The banner on each host: its name, its system from facts, and its contact.');

  // Step 2: your test on the real role.
  const real = step(['ansible-playbook', '-i', INV, TEST], (r) => `Your test on the real role: failed on ${failedHosts(parseRecap(r.stdout))} host(s). It must pass.`, {
    env: ROLES,
    text: `ANSIBLE_ROLES_PATH=/work/${PART}/roles node toolkit/ansible.mjs ansible-playbook -i ${INV} ${TEST}`,
  });

  // Step 3: your test on a broken copy of the role, whose template writes only "Welcome". It must fail.
  rmSync(BROKEN_DIR, { recursive: true, force: true });
  cpSync(join(here, 'roles'), join(BROKEN_DIR, 'roles'), { recursive: true });
  writeFileSync(join(BROKEN_DIR, 'roles/motd/templates/motd.j2'), 'Welcome\n');
  const broken = step(['ansible-playbook', '-i', INV, BROKEN_TEST], (r) => `Your test on the broken copy: failed on ${failedHosts(parseRecap(r.stdout))} of 2 host(s). A test is worth having only if it can fail.`, {
    env: BROKEN_ROLES,
    text: `ANSIBLE_ROLES_PATH=/work/${PART}/broken-copy/roles node toolkit/ansible.mjs ansible-playbook -i ${INV} ${BROKEN_TEST}`,
  });

  // Step 4: the real banner back on both hosts (the broken copy wrote "Welcome"), then a quiet run.
  step(['ansible-playbook', '-i', INV, SITE], 'site.yml puts the real banner back after the broken copy.');
  const quiet = step(['ansible-playbook', '-i', INV, SITE], (r) => `A further run of site.yml: changed=${total(parseRecap(r.stdout), 'changed')}.`);

  const firstRows = parseRecap(first.stdout);
  const facts = {
    [`${PREFIX}.used_reference`]: reference,
    [`${PREFIX}.playbook_file`]: SITE,
    [`${PREFIX}.reset_s`]: round(resetS, 1),
    [`${PREFIX}.first_changed_web1`]: count(firstRows, 'web1', 'changed'),
    [`${PREFIX}.first_changed_web2`]: count(firstRows, 'web2', 'changed'),
    [`${PREFIX}.handler_first_hosts`]: Object.keys(taskStatus(first.stdout, 'Record the banner change')).length,
    [`${PREFIX}.second_changed`]: total(parseRecap(second.stdout), 'changed'),
    [`${PREFIX}.handler_second_hosts`]: Object.keys(taskStatus(second.stdout, 'Record the banner change')).length,
    [`${PREFIX}.log_lines_web1`]: log.web1?.length ?? 0,
    [`${PREFIX}.log_lines_web2`]: log.web2?.length ?? 0,
    [`${PREFIX}.motd_web1`]: (motd.web1 ?? ['(missing)']).join('|'),
    [`${PREFIX}.motd_web2`]: (motd.web2 ?? ['(missing)']).join('|'),
    [`${PREFIX}.test_real_failed_hosts`]: failedHosts(parseRecap(real.stdout)),
    [`${PREFIX}.test_real_hosts`]: Object.keys(parseRecap(real.stdout)).length,
    [`${PREFIX}.test_broken_failed_hosts`]: failedHosts(parseRecap(broken.stdout)),
    [`${PREFIX}.final_changed`]: total(parseRecap(quiet.stdout), 'changed'),
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/roles/motd as roles/motd' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Handler runs and test failures: the test passes on the role and fails on a broken copy',
        unit: 'hosts',
        bars: [
          { label: 'handler ran, first run', value: facts[`${PREFIX}.handler_first_hosts`] },
          { label: 'handler ran, second run', value: facts[`${PREFIX}.handler_second_hosts`] },
          { label: 'test failed, real role', value: facts[`${PREFIX}.test_real_failed_hosts`] },
          { label: 'test failed, broken copy', value: facts[`${PREFIX}.test_broken_failed_hosts`] },
        ],
      }),
    );
    console.log('\nWrote results.md and chart.svg');
  }
} catch (e) {
  console.error(`\nStopped: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(BROKEN_DIR, { recursive: true, force: true });
  if (restore) restore();
  cleanup(CHALLENGE);
}

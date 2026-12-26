// Challenge 15, part 4: roll out safely (timed, 25 minutes).
// Run: node challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/run.mjs
// Needs the rollout fleet (web3): node toolkit/fleet.mjs up --rollout. The run starts it if web3 is missing.
// Add --minutes <N> to record the minutes you took (saved in facts.json and in the "My time:" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/rollout.yml in place of your rollout.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset, fleetRunning, fleetUp, ROLLOUT_HOSTS } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, existsOn, linesOn, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 4: roll out safely (25 minutes)');
const step = stepper(rec);
const CHALLENGE = 15;
const PREFIX = 'c15.p4';
const LIMIT_MIN = 25;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-4-rolling-update';
const INV = `${PART}/inventory.ini`;
const ROLLOUT = `${PART}/rollout.yml`;
const WEB = ['web1', 'web2', 'web3'];
const RESTART_LOG = '/var/log/tickets-restart.log';

// ---- your time: --minutes N, or the "My time:" line in README.md ----
function minutesFromArgs() {
  const i = process.argv.indexOf('--minutes');
  if (i < 0) return undefined;
  const n = Number(process.argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) {
    console.error('--minutes needs the whole number of minutes you took, for example: --minutes 22');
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
    console.log(`Your time is not recorded yet. When you stop the timer, run this again with --minutes <N>, for example: node ${PART}/run.mjs --minutes 22`);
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

// What rollout.yml still lacks, from its text (comments left out).
function missingPieces(text) {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const missing = [];
  if (!/^\s*serial:\s*1\s*$/m.test(code)) missing.push('TODO 1: a "serial: 1" line');
  if (!/^\s*max_fail_percentage:\s*0\s*$/m.test(code)) missing.push('TODO 1: a "max_fail_percentage: 0" line');
  if (!/^\s*pre_tasks:/m.test(code) || !/disk-full/.test(code)) missing.push('TODO 2: a pre_tasks: check of /var/lib/tickets/disk-full');
  if (!/assert:/.test(code)) missing.push('TODO 2: an assert task that fails the server');
  if (!/^\s*notify:/m.test(code) || !/^\s*handlers:/m.test(code)) missing.push('TODO 3: a notify: on the config task and a handlers: section');
  if (/\bignore_errors\b/.test(code)) missing.push('no ignore_errors: the failure of the check is what stops the rollout');
  return missing;
}
// Release and restart count of each server, read with docker exec.
const state = () => Object.fromEntries(WEB.map((h) => [h, { release: (readOn(h, '/etc/tickets/app.conf') ?? '(missing)').trim(), restarts: linesOn(h, RESTART_LOG)?.length ?? 0 }]));
const describe = (s) => WEB.map((h) => `${h} ${s[h].release}, ${s[h].restarts} restart(s)`).join('; ');

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const missing = missingPieces(readFileSync(join(here, 'rollout.yml'), 'utf8'));
  if (missing.length) throw new Error(`rollout.yml is not finished yet. Missing: ${missing.join('; ')}. Open it, read the TODO lines, and run this again.`);

  // Step 0: a known start. The rollout fleet, made new again: web1, web2 and web3 are the ticket servers.
  if (!ROLLOUT_HOSTS.every((h) => fleetRunning().includes(h))) await fleetUp({ rollout: true });
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  const syntax = ansible(['ansible-playbook', '-i', INV, ROLLOUT, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`rollout.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const prep = step(['ansible-playbook', '-i', INV, `${PART}/prepare.yml`], 'prepare.yml puts release 1 and the restart script on web1, web2 and web3, and fills the disk on web2.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 1: the first run. It must stop at web2, before any change there, and never reach web3.
  const run1 = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run, exit code ${r.code}: web1 changed=${count(rows, 'web1', 'changed')}, web2 failed=${count(rows, 'web2', 'failed')}, web3 ${rows.web3 ? 'is in the recap' : 'is not in the recap: it was never reached'}. The run ends with an error on purpose.`;
  });
  const s1 = state();
  step(['ansible', '-i', INV, 'web', '-m', 'command', '-a', 'cat /etc/tickets/app.conf'], `After the first run: ${describe(s1)}.`);
  const rows1 = parseRecap(run1.stdout);

  // Step 2: fix the cause on web2: delete the old exports, then the marker.
  step(['ansible', '-i', INV, 'web2', '-b', '-m', 'file', '-a', 'path=/var/lib/tickets/old-exports state=absent'], 'The old exports on web2 are gone.');
  step(['ansible', '-i', INV, 'web2', '-b', '-m', 'file', '-a', 'path=/var/lib/tickets/disk-full state=absent'], 'The disk-full marker on web2 is gone.');
  const web2Clean = !existsOn('web2', '/var/lib/tickets/old-exports') && !existsOn('web2', '/var/lib/tickets/disk-full');

  // Step 3: the same playbook finishes the rollout, then a further run changes nothing.
  const run2 = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run: web1 changed=${count(rows, 'web1', 'changed')}, web2 changed=${count(rows, 'web2', 'changed')}, web3 changed=${count(rows, 'web3', 'changed')}. web2 and web3 change and restart once each.`;
  });
  const run3 = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => `Third run: changed=${total(parseRecap(r.stdout), 'changed')} over the three servers, failed=${total(parseRecap(r.stdout), 'failed')}.`);
  const s3 = state();
  step(['ansible', '-i', INV, 'web', '-m', 'command', '-a', `cat /etc/tickets/app.conf ${RESTART_LOG}`], `At the end: ${describe(s3)}.`);
  const rows2 = parseRecap(run2.stdout);
  const rows3 = parseRecap(run3.stdout);

  const facts = {
    [`${PREFIX}.used_reference`]: reference,
    [`${PREFIX}.playbook_file`]: ROLLOUT,
    [`${PREFIX}.reset_s`]: round(resetS, 1),
    [`${PREFIX}.run1_exit_code`]: run1.code,
    [`${PREFIX}.run1_stopped`]: /NO MORE HOSTS LEFT/.test(run1.stdout),
    [`${PREFIX}.run1_web2_failed`]: (rows1.web2?.failed ?? 0) > 0,
    [`${PREFIX}.run1_web2_changed`]: rows1.web2 ? rows1.web2.changed : 0,
    [`${PREFIX}.run1_web3_in_recap`]: Boolean(rows1.web3),
    [`${PREFIX}.web2_clean`]: web2Clean,
    [`${PREFIX}.run2_changed_web1`]: count(rows2, 'web1', 'changed'),
    [`${PREFIX}.run2_failed`]: total(rows2, 'failed') + total(rows2, 'unreachable'),
    [`${PREFIX}.run3_changed`]: total(rows3, 'changed'),
    [`${PREFIX}.run3_failed`]: total(rows3, 'failed') + total(rows3, 'unreachable'),
    [`${PREFIX}.run3_hosts`]: Object.keys(rows3).length,
  };
  for (const h of WEB) {
    facts[`${PREFIX}.run1_release_${h}`] = s1[h].release;
    facts[`${PREFIX}.run1_restarts_${h}`] = s1[h].restarts;
    facts[`${PREFIX}.final_release_${h}`] = s3[h].release;
    facts[`${PREFIX}.final_restarts_${h}`] = s3[h].restarts;
  }
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/rollout.yml as rollout.yml' : ''}`);
    const two = (s, h) => (s[h].release === 'release=2' ? 1 : 0);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Servers on release 2 and restarts, after the first run and at the end',
        unit: 'count',
        bars: [
          ...WEB.map((h) => ({ label: `${h} on release 2, first run`, value: two(s1, h) })),
          ...WEB.map((h) => ({ label: `${h} on release 2, end`, value: two(s3, h) })),
          ...WEB.map((h) => ({ label: `${h} restarts, end`, value: s3[h].restarts })),
        ],
      }),
    );
    console.log('\nWrote results.md and chart.svg');
  }
} catch (e) {
  console.error(`\nStopped: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (restore) restore();
  cleanup(CHALLENGE);
}

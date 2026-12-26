// Challenge 15, part 2: debug variable precedence (timed, 15 minutes).
// Run: node challenges/challenge-15-interview-timed-tasks/part-2-precedence/run.mjs
// Add --minutes <N> to record the minutes you took (saved in facts.json and in the "My time:" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/inventory.ini and reference/site.yml in place of yours (for maintainers; your files are put back afterwards).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, debugValues, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 2: debug variable precedence (15 minutes)');
const step = stepper(rec);
const CHALLENGE = 15;
const PREFIX = 'c15.p2';
const LIMIT_MIN = 15;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-2-precedence';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;
// The two places you must not change, and the value each one holds.
const KEPT = { 'roles/booking/defaults/main.yml': 40, 'host_vars/web2.yml': 80 };

// ---- your time: --minutes N, or the "My time:" line in README.md ----
function minutesFromArgs() {
  const i = process.argv.indexOf('--minutes');
  if (i < 0) return undefined;
  const n = Number(process.argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) {
    console.error('--minutes needs the whole number of minutes you took, for example: --minutes 12');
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
    console.log(`Your time is not recorded yet. When you stop the timer, run this again with --minutes <N>, for example: node ${PART}/run.mjs --minutes 12`);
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

const code = (text) => text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
// max_clients from the inventory's view of one host, or 'none' when no inventory place sets it.
const inventoryValue = (host) => {
  const r = ansible(['ansible-inventory', '-i', INV, '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout).max_clients ?? 'none';
  } catch {
    return undefined;
  }
};

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  // The places you must leave alone, and no new file that covers a wrong value.
  for (const [rel, value] of Object.entries(KEPT)) {
    if (!new RegExp(`^max_clients: ${value}\\s*$`, 'm').test(readFileSync(join(here, rel), 'utf8'))) {
      throw new Error(`${rel} should still hold max_clients: ${value}. Put the value back: the fix belongs in inventory.ini and site.yml.`);
    }
  }
  const covering = ['host_vars/web1.yml', 'host_vars/web1.yaml', 'host_vars/web1', 'group_vars'].filter((f) => existsSync(join(here, f)));
  if (covering.length) throw new Error(`${covering.join(' and ')} is new. It covers a wrong value instead of removing it. Delete it, and remove the leftover where it lives.`);
  const playSets = /^\s+max_clients:/m.test(code(readFileSync(join(here, 'site.yml'), 'utf8')));
  if (playSets) throw new Error('A play in site.yml still sets max_clients. A play vars: block gives every host of that play the same value and beats host_vars. Remove it (TODO 2).');

  // Step 0: a known start. Two new web servers, no /etc/booking.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: the inventory's view of each server.
  const inv = { web1: inventoryValue('web1'), web2: inventoryValue('web2') };
  step(['ansible-inventory', '-i', INV, '--host', 'web1'], `The inventory says max_clients ${inv.web1} for web1. It must not set it at all, so that web1 falls back to the role default.`);
  step(['ansible-inventory', '-i', INV, '--host', 'web2'], `The inventory says max_clients ${inv.web2} for web2, from host_vars/web2.yml.`);

  const syntax = ansible(['ansible-playbook', '-i', INV, SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 2: your playbook, twice, with no -e, then check mode with nothing left to change.
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run on new servers: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2 (the folder and the limit file).`;
  });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix your files and run this again.');
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => `Second run: changed=${total(parseRecap(r.stdout), 'changed')} over both hosts.`);
  const check = step(['ansible-playbook', '-i', INV, SITE, '--check'], (r) => `Check mode, no -e: ${total(parseRecap(r.stdout), 'changed')} change(s) left.`);
  const seen = debugValues(check.stdout, 'max_clients');

  // Step 3: the files on the servers.
  const limits = { web1: (readOn('web1', '/etc/booking/limits.conf') ?? '(missing)').trim(), web2: (readOn('web2', '/etc/booking/limits.conf') ?? '(missing)').trim() };
  step(['ansible', '-i', INV, 'pool', '-m', 'command', '-a', 'cat /etc/booking/limits.conf'], `web1 holds ${limits.web1}, web2 holds ${limits.web2}.`);

  const firstRows = parseRecap(first.stdout);
  const facts = {
    [`${PREFIX}.used_reference`]: reference,
    [`${PREFIX}.playbook_file`]: SITE,
    [`${PREFIX}.inventory_file`]: INV,
    [`${PREFIX}.reset_s`]: round(resetS, 1),
    [`${PREFIX}.inventory_web1`]: inv.web1,
    [`${PREFIX}.inventory_web2`]: inv.web2,
    [`${PREFIX}.play_sets_value`]: playSets,
    [`${PREFIX}.covering_file`]: false,
    [`${PREFIX}.places_kept`]: true,
    [`${PREFIX}.first_changed_web1`]: count(firstRows, 'web1', 'changed'),
    [`${PREFIX}.first_changed_web2`]: count(firstRows, 'web2', 'changed'),
    [`${PREFIX}.second_changed`]: total(parseRecap(second.stdout), 'changed'),
    [`${PREFIX}.check_changed`]: total(parseRecap(check.stdout), 'changed'),
    [`${PREFIX}.debug_web1`]: seen.web1 ?? 'none',
    [`${PREFIX}.debug_web2`]: seen.web2 ?? 'none',
    [`${PREFIX}.limits_web1`]: limits.web1,
    [`${PREFIX}.limits_web2`]: limits.web2,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files' : ''}`);
    const num = (text) => Number((String(text).match(/max_clients=(\d+)/) || [])[1] ?? 0);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'max_clients meant for each server, and what each server holds after your fix',
        unit: 'clients',
        bars: [
          { label: 'web1, role default', value: 40 },
          { label: 'web1, on the server', value: num(limits.web1) },
          { label: 'web2, host_vars/web2.yml', value: 80 },
          { label: 'web2, on the server', value: num(limits.web2) },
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

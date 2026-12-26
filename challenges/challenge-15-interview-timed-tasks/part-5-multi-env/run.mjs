// Challenge 15, part 5: design a multi-environment layout (timed, 20 minutes).
// Run: node challenges/challenge-15-interview-timed-tasks/part-5-multi-env/run.mjs
// Add --minutes <N> to record the minutes you took (or write them on the "My time" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, existsOn, firstMissing, linesOn, parseRecap, stepper, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 5: design a multi-environment layout');
const step = stepper(rec);
const CHALLENGE = 15;
const LIMIT_MIN = 20;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-5-multi-env';
const DEV = `${PART}/inventories/dev/hosts.ini`;
const PROD = `${PART}/inventories/prod/hosts.ini`;
const SITE = `${PART}/site.yml`;
const FILES = ['inventories/dev/hosts.ini', 'inventories/dev/group_vars/all.yml', 'inventories/prod/hosts.ini', 'inventories/prod/group_vars/all.yml', 'site.yml'];

// The minutes you took: --minutes N wins, else the "**My time:** N minutes" line of README.md. null when neither is there.
function minutesTaken() {
  const i = process.argv.indexOf('--minutes');
  if (i !== -1) {
    const n = Number(process.argv[i + 1]);
    if (!Number.isInteger(n) || n <= 0) throw new Error('--minutes needs a whole number of minutes, for example --minutes 18.');
    // Write the minutes on the "**My time:**" line of README.md too, as parts 1 to 4 do.
    const readme = join(here, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace(/^\*\*My time:\*\*.*$/m, `**My time:** ${n} minutes`));
    return n;
  }
  const m = readFileSync(join(here, 'README.md'), 'utf8').match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m);
  return m ? Number(m[1]) : null;
}

let engine;
let minutes;
try {
  // Your time is saved first, so it is kept even when the run below stops (as in parts 1 to 4).
  minutes = minutesTaken();
  setFact('c15.p5.time_limit_min', LIMIT_MIN);
  if (minutes !== null) setFact('c15.p5.minutes_taken', minutes);
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const code = (text) => text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
// The hosts of one inventory and the merged values of one host, from ansible-inventory (JSON on stdout).
function hostsOf(inv) {
  const r = ansible(['ansible-inventory', '-i', inv, '--list'], { merge: false });
  try {
    return Object.keys(JSON.parse(r.stdout)._meta?.hostvars ?? {}).sort().join(',');
  } catch {
    return '';
  }
}
function hostVars(inv, host) {
  const r = ansible(['ansible-inventory', '-i', inv, '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return {};
  }
}

let restore = null;
let flatSaved = null;
try {
  cleanup(CHALLENGE);
  if (reference) {
    restore = useReference(here);
    // The model answer deletes the flat hosts.ini. Put it aside for this run.
    if (existsSync(join(here, 'hosts.ini'))) {
      flatSaved = readFileSync(join(here, 'hosts.ini'));
      rmSync(join(here, 'hosts.ini'));
    }
  }

  // Your layout must be there before anything else makes sense.
  const missing = firstMissing(here, FILES);
  if (missing) throw new Error(`${missing} is missing. TODO 1 in site.yml: one folder per environment under inventories/, each with hosts.ini and group_vars/all.yml. Then run this again.`);
  const flatGone = !existsSync(join(here, 'hosts.ini'));
  const site = code(readFileSync(join(here, 'site.yml'), 'utf8'));
  const siteSetsValues = /^\s+gym_(env|db):/m.test(site);
  if (!flatGone) console.log('Note: the flat hosts.ini is still there. Delete it (TODO 1); the test checks it.');
  if (siteSetsValues) console.log('Note: site.yml still sets gym_env or gym_db. Remove the vars: block (TODO 2); the test checks it.');

  // Step 0: a known start. New servers: no /etc/gym anywhere.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: prove each inventory before running a playbook.
  const devHosts = hostsOf(DEV);
  const prodHosts = hostsOf(PROD);
  const dev = hostVars(DEV, 'web1');
  const prod = hostVars(PROD, 'web2');
  step(['ansible-inventory', '-i', DEV, '--host', 'web1'], `dev lists ${devHosts || 'no host'}. web1 gets gym_env ${dev.gym_env} and gym_db ${dev.gym_db}.`);
  step(['ansible-inventory', '-i', PROD, '--host', 'web2'], `prod lists ${prodHosts || 'no host'}. web2 gets gym_env ${prod.gym_env} and gym_db ${prod.gym_db}.`);

  const syntax = ansible(['ansible-playbook', '-i', DEV, SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 2: dev, then prod without the confirm (it must fail and change nothing), then prod with the confirm.
  const devRun = step(['ansible-playbook', '-i', DEV, SITE], (r) => `dev: changed=${count(parseRecap(r.stdout), 'web1', 'changed')} on web1, exit code ${r.code}. No confirm is needed for dev.`);
  const guard = step(['ansible-playbook', '-i', PROD, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `prod without the confirm: exit code ${r.code}, changed=${count(rows, 'web2', 'changed')} and failed=${count(rows, 'web2', 'failed')} on web2. The guard must stop the run before any change.`;
  });
  const web2Untouched = !existsOn('web2', '/etc/gym');
  step(['ansible', '-i', PROD, 'web', '-m', 'ansible.builtin.stat', '-a', 'path=/etc/gym'], web2Untouched ? '"exists": false on web2: the guard ran first and nothing changed.' : 'web2 already has /etc/gym: the run changed it before it stopped. The guard is not the first task.');
  const prodRun = step(['ansible-playbook', '-i', PROD, SITE, '-e', 'confirm_prod=yes'], (r) => `prod with the confirm: changed=${count(parseRecap(r.stdout), 'web2', 'changed')} on web2, exit code ${r.code}.`);

  // Step 3: both again. Nothing left to change.
  const devAgain = step(['ansible-playbook', '-i', DEV, SITE], (r) => `dev again: changed=${count(parseRecap(r.stdout), 'web1', 'changed')} on web1.`);
  const prodAgain = step(['ansible-playbook', '-i', PROD, SITE, '-e', 'confirm_prod=yes'], (r) => `prod again: changed=${count(parseRecap(r.stdout), 'web2', 'changed')} on web2.`);

  const env = { web1: linesOn('web1', '/etc/gym/env.conf'), web2: linesOn('web2', '/etc/gym/env.conf') };
  const guardRows = parseRecap(guard.stdout);
  const facts = {
    'c15.p5.used_reference': reference,
    'c15.p5.time_limit_min': LIMIT_MIN,
    'c15.p5.reset_s': round(resetS, 1),
    'c15.p5.flat_inventory_gone': flatGone,
    'c15.p5.site_sets_values': siteSetsValues,
    'c15.p5.dev_hosts': devHosts,
    'c15.p5.prod_hosts': prodHosts,
    'c15.p5.dev_values': `${dev.gym_env}|${dev.gym_db}`,
    'c15.p5.prod_values': `${prod.gym_env}|${prod.gym_db}`,
    'c15.p5.dev_first_rc': devRun.code,
    'c15.p5.guard_rc': guard.code,
    'c15.p5.guard_failed_web2': count(guardRows, 'web2', 'failed'),
    'c15.p5.guard_changed_web2': count(guardRows, 'web2', 'changed'),
    'c15.p5.guard_web2_untouched': web2Untouched,
    'c15.p5.prod_confirm_rc': prodRun.code,
    'c15.p5.dev_again_changed': count(parseRecap(devAgain.stdout), 'web1', 'changed'),
    'c15.p5.prod_again_changed': count(parseRecap(prodAgain.stdout), 'web2', 'changed'),
    'c15.p5.env_web1': (env.web1 ?? ['(missing)']).join('|'),
    'c15.p5.env_web2': (env.web2 ?? ['(missing)']).join('|'),
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  if (minutes !== null) {
    setFact('c15.p5.minutes_taken', minutes);
    console.log(`\nYour time: ${minutes} minutes, ${minutes <= LIMIT_MIN ? 'within' : 'over'} the limit of ${LIMIT_MIN} minutes.`);
  } else {
    console.log(`\nYour time is not recorded yet. Write it on the "**My time:**" line of README.md, or run this again with --minutes <N>.`);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files, without the flat hosts.ini' : ''}`);
    const n = (v) => Math.max(0, v);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that reported changed per run, dev on web1 and prod on web2',
        unit: 'tasks',
        bars: [
          { label: 'dev, first run', value: n(count(parseRecap(devRun.stdout), 'web1', 'changed')) },
          { label: 'prod, no confirm', value: n(facts['c15.p5.guard_changed_web2']) },
          { label: 'prod, with confirm', value: n(count(parseRecap(prodRun.stdout), 'web2', 'changed')) },
          { label: 'dev, again', value: n(facts['c15.p5.dev_again_changed']) },
          { label: 'prod, again', value: n(facts['c15.p5.prod_again_changed']) },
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
  if (flatSaved) writeFileSync(join(here, 'hosts.ini'), flatSaved);
  cleanup(CHALLENGE);
}

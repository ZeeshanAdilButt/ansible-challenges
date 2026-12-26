// Challenge 15, part 6: five faults in 25 minutes (timed).
// Run: node challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/run.mjs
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
import { count, existsOn, linesOn, parseRecap, stepper, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 6: five faults in 25 minutes');
const step = stepper(rec);
const CHALLENGE = 15;
const LIMIT_MIN = 25;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;

// The inventory as the platform team owns it. Your fix must not change it.
const INVENTORY = `# Green Leaf Laundry: one server for the washers, one for the dryers.
# This file is owned by the platform team. Do not change it.
[washers]
web1

[dryers]
web2

[laundry:children]
washers
dryers

[laundry:vars]
ansible_user=ansible
ansible_ssh_private_key_file=/home/learner/.ssh/id_ed25519
`;

// The minutes you took: --minutes N wins, else the "**My time:** N minutes" line of README.md. null when neither is there.
function minutesTaken() {
  const i = process.argv.indexOf('--minutes');
  if (i !== -1) {
    const n = Number(process.argv[i + 1]);
    if (!Number.isInteger(n) || n <= 0) throw new Error('--minutes needs a whole number of minutes, for example --minutes 22.');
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
  setFact('c15.p6.time_limit_min', LIMIT_MIN);
  if (minutes !== null) setFact('c15.p6.minutes_taken', minutes);
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// The hosts --list-hosts shows under one play: "play #2 (dryers): Set up the dryers ... hosts (1): web2".
function playHosts(text, play) {
  const block = String(text).split(/\n\s*play #\d+ /).find((b) => b.includes(`: ${play}`)) ?? '';
  return block.split('\n').map((l) => l.trim()).filter((l) => /^[a-z0-9]+$/i.test(l) && !/^hosts$/.test(l)).sort().join(',');
}

let restore = null;
let washersSaved = null;
try {
  cleanup(CHALLENGE);
  if (reference) {
    restore = useReference(here);
    // The model answer renames group_vars/washers.yml to group_vars/laundry.yml. Put the old name aside for this run.
    const washers = join(here, 'group_vars', 'washers.yml');
    if (existsSync(washers)) {
      washersSaved = readFileSync(washers);
      rmSync(washers);
    }
  }

  const inventoryUnchanged = readFileSync(join(here, 'inventory.ini'), 'utf8').replace(/\r\n/g, '\n') === INVENTORY;
  if (!inventoryUnchanged) throw new Error('inventory.ini was changed. It belongs to another team: put it back with git checkout -- inventory.ini (in the part folder), and fix the playbook instead.');

  // Step 0: a known start, then the reload script on both servers.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml copies /usr/local/bin/laundry-reload to web1 and web2.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 1: the read-only commands first. A syntax fault stops everything else.
  const syntax = step(['ansible-playbook', '-i', INV, '--syntax-check', SITE], (r) => (r.code === 0 ? 'The syntax check passes: the YAML loads and every module name resolves.' : 'The syntax check fails. Read the first error: it is the first fault.'));
  if (syntax.code !== 0) {
    const which = /YAML|yaml/.test(syntax.stdout) ? 'fault 1 (the YAML does not load)' : /couldn't resolve module/.test(syntax.stdout) ? 'fault 2 (a module name does not resolve)' : 'a syntax fault';
    throw new Error(`site.yml still has ${which}. Fix it, run the syntax check again, and then run this again.`);
  }
  const vars = (() => {
    const r = ansible(['ansible-inventory', '-i', INV, '--host', 'web2'], { merge: false });
    try {
      return JSON.parse(r.stdout);
    } catch {
      return {};
    }
  })();
  step(['ansible-inventory', '-i', INV, '--host', 'web2'], vars.opening_hours ? `web2 gets opening_hours ${vars.opening_hours} from the inventory.` : 'web2 gets no opening_hours from the inventory: fault 3 is still there.');
  const list = step(['ansible-playbook', '-i', INV, '--list-hosts', SITE], (r) => `The play "Set up the dryers" reaches: ${playHosts(r.stdout, 'Set up the dryers') || 'no host (fault 4 is still there)'}.`);

  // Step 2: your playbook on new servers, twice. On new servers the dryer task changes, so the handler runs in the first run.
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run: exit code ${r.code}, changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2.`;
  });
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run: exit code ${r.code}, changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2.`;
  });
  const secondRows = parseRecap(second.stdout);

  // Step 3: what is on the servers now.
  const hours = { web1: (linesOn('web1', '/etc/laundry/hours.conf') ?? ['(missing)']).join('|'), web2: (linesOn('web2', '/etc/laundry/hours.conf') ?? ['(missing)']).join('|') };
  const reloads = linesOn('web2', '/var/log/laundry-reload.log')?.length ?? 0;
  const web1Dryers = existsOn('web1', '/etc/laundry/dryers.conf');
  step(['ansible', '-i', INV, 'laundry', '-m', 'command', '-a', 'cat /etc/laundry/hours.conf'], `hours.conf: ${hours.web1} on web1, ${hours.web2} on web2. The reload log on web2 has ${reloads} line(s). web1 ${web1Dryers ? 'has' : 'has no'} dryers.conf.`);

  const facts = {
    'c15.p6.used_reference': reference,
    'c15.p6.time_limit_min': LIMIT_MIN,
    'c15.p6.reset_s': round(resetS, 1),
    'c15.p6.inventory_unchanged': inventoryUnchanged,
    'c15.p6.syntax_ok': true,
    'c15.p6.web2_opening_hours': String(vars.opening_hours ?? ''),
    'c15.p6.dryers_play_hosts': playHosts(list.stdout, 'Set up the dryers'),
    'c15.p6.first_rc': first.code,
    'c15.p6.second_rc': second.code,
    'c15.p6.second_changed_web1': count(secondRows, 'web1', 'changed'),
    'c15.p6.second_changed_web2': count(secondRows, 'web2', 'changed'),
    'c15.p6.hours_web1': hours.web1,
    'c15.p6.hours_web2': hours.web2,
    'c15.p6.web1_has_dryers_conf': web1Dryers,
    'c15.p6.reload_log_lines_web2': reloads,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  if (minutes !== null) {
    setFact('c15.p6.minutes_taken', minutes);
    console.log(`\nYour time: ${minutes} minutes, ${minutes <= LIMIT_MIN ? 'within' : 'over'} the limit of ${LIMIT_MIN} minutes.`);
  } else {
    console.log(`\nYour time is not recorded yet. Write it on the "**My time:**" line of README.md, or run this again with --minutes <N>.`);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files, without group_vars/washers.yml' : ''}`);
    const firstRows = parseRecap(first.stdout);
    const n = (v) => Math.max(0, v);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that reported changed, and reloads on web2, after the five fixes',
        unit: 'count',
        bars: [
          { label: 'web1, first run', value: n(count(firstRows, 'web1', 'changed')) },
          { label: 'web2, first run', value: n(count(firstRows, 'web2', 'changed')) },
          { label: 'web1, second run', value: n(facts['c15.p6.second_changed_web1']) },
          { label: 'web2, second run', value: n(facts['c15.p6.second_changed_web2']) },
          { label: 'reloads on web2', value: reloads },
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
  if (washersSaved) writeFileSync(join(here, 'group_vars', 'washers.yml'), washersSaved);
  cleanup(CHALLENGE);
}

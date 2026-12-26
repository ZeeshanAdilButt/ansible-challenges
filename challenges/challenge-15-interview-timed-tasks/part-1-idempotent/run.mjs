// Challenge 15, part 1: make it idempotent (timed, 20 minutes).
// Run: node challenges/challenge-15-interview-timed-tasks/part-1-idempotent/run.mjs
// Add --minutes <N> to record the minutes you took (saved in facts.json and in the "My time:" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/menu.yml in place of your menu.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { containerName, execIn, fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, linesOn, parseRecap, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 1: make it idempotent (20 minutes)');
const step = stepper(rec);
const CHALLENGE = 15;
const PREFIX = 'c15.p1';
const LIMIT_MIN = 20;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-1-idempotent';
const MENU = `${PART}/menu.yml`;
const WEB = ['web1', 'web2'];
const MENU_LINES = ['Monday: rice and lentils', 'Tuesday: vegetable pasta', 'Wednesday: chicken soup'];
const DRIFT = "echo spilled > /srv/canteen/menu.txt && sed -i 's/^open_hour=.*/open_hour=6/' /etc/canteen/till.conf";

// ---- your time: --minutes N, or the "My time:" line in README.md ----
function minutesFromArgs() {
  const i = process.argv.indexOf('--minutes');
  if (i < 0) return undefined;
  const n = Number(process.argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) {
    console.error('--minutes needs the whole number of minutes you took, for example: --minutes 18');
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
    console.log(`Your time is not recorded yet. When you stop the timer, run this again with --minutes <N>, for example: node ${PART}/run.mjs --minutes 18`);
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

// What is still wrong in the playbook text, or null. Comment lines are left out.
function stillWrong(text) {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  if (/\bignore_errors\b/.test(code)) return 'menu.yml still has ignore_errors. It hides a failure; it does not make the task succeed.';
  if (/\bchanged_when\b/.test(code)) return 'menu.yml has changed_when. On a task that writes, changed_when: false is a lie. Use a module or creates instead.';
  if (/\buseradd\b/.test(code)) return 'menu.yml still runs useradd. Write the account with ansible.builtin.user.';
  if (/\binstall -d\b/.test(code)) return 'menu.yml still runs install -d. Write the folder with ansible.builtin.file.';
  if (/\bprintf\b/.test(code)) return 'menu.yml still writes the menu with printf. The menu is a whole file: use ansible.builtin.copy.';
  if (/\bsed -i\b/.test(code)) return 'menu.yml still edits the till with sed. One line in a file is a job for ansible.builtin.lineinfile.';
  for (const [word, job] of [['canteen', 'the account'], ['menu.txt', 'the menu'], ['till.conf', 'the till hour'], ['cards.tar', 'the dish cards']]) {
    if (!code.includes(word)) return `menu.yml has lost ${job} (no "${word}"). Keep all five jobs.`;
  }
  return null;
}

// What one web host holds after the runs.
function stateOf(host) {
  const uid = execIn(host, ['id', '-u', 'canteen']);
  const folder = execIn(host, ['stat', '-c', '%U %a', '/srv/canteen']);
  const till = linesOn(host, '/etc/canteen/till.conf') ?? [];
  return {
    uid: uid.code === 0 ? Number(uid.stdout.trim()) : -2,
    folder: folder.code === 0 ? folder.stdout.trim() : '(missing)',
    menu: (linesOn(host, '/srv/canteen/menu.txt') ?? ['(missing)']).join('|'),
    tillOpenLines: till.filter((l) => l.startsWith('open_hour=')).length,
    till: till.join('|'),
    cards: execIn(host, ['test', '-f', '/srv/canteen/cards/monday.txt']).code === 0 && execIn(host, ['test', '-f', '/srv/canteen/cards/tuesday.txt']).code === 0,
  };
}

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const wrong = stillWrong(readFileSync(join(here, 'menu.yml'), 'utf8'));
  if (wrong) throw new Error(`${wrong} Open menu.yml, read the TODO lines, and run this again.`);

  // Step 0: a known start. Three new targets: no canteen account, no /srv/canteen.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  const syntax = ansible(['ansible-playbook', MENU, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`menu.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 1: the till config and the tarball the desktop lab's servers have.
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml writes till.conf (open_hour=6) and packs cards.tar on web1 and web2.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 2: your playbook on new servers, then again with nothing changed in between.
  const first = step(['ansible-playbook', MENU], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2. Five jobs, all with work to do on new servers.`;
  });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix menu.yml and run this again.');
  const second = step(['ansible-playbook', MENU], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run: changed=${count(rows, 'web1', 'changed')} on web1, ${count(rows, 'web2', 'changed')} on web2, ignored=${total(rows, 'ignored')} in all. This is the quiet run.`;
  });

  // Step 3: someone spills on web1. An honest playbook puts both files right and says so.
  step(['ansible', 'web1', '-b', '-m', 'shell', '-a', DRIFT], 'A spill on web1: the menu is overwritten and the till is set back to 6.', {
    text: `node toolkit/ansible.mjs ansible web1 -b -m shell -a "${DRIFT}"`,
  });
  const drift = step(['ansible-playbook', MENU], (r) => {
    const rows = parseRecap(r.stdout);
    return `Run after the spill: changed=${count(rows, 'web1', 'changed')} on web1 (the menu and the till) and ${count(rows, 'web2', 'changed')} on web2. The recap tells the truth.`;
  });

  const state = Object.fromEntries(WEB.map((h) => [h, stateOf(h)]));
  rec.step(WEB.map((h) => `docker exec ${containerName(h)} sh -c 'id -u canteen; stat -c "%U %a" /srv/canteen; cat /srv/canteen/menu.txt /etc/canteen/till.conf; ls /srv/canteen/cards'`).join('\n'), JSON.stringify(state, null, 2), 'What each web host holds after the three runs, read with docker exec.');

  const firstRows = parseRecap(first.stdout);
  const secondRows = parseRecap(second.stdout);
  const driftRows = parseRecap(drift.stdout);
  const facts = {
    [`${PREFIX}.used_reference`]: reference,
    [`${PREFIX}.playbook_file`]: MENU,
    [`${PREFIX}.reset_s`]: round(resetS, 1),
    [`${PREFIX}.first_changed_web1`]: count(firstRows, 'web1', 'changed'),
    [`${PREFIX}.first_changed_web2`]: count(firstRows, 'web2', 'changed'),
    [`${PREFIX}.second_changed_web1`]: count(secondRows, 'web1', 'changed'),
    [`${PREFIX}.second_changed_web2`]: count(secondRows, 'web2', 'changed'),
    [`${PREFIX}.second_ignored`]: total(secondRows, 'ignored'),
    [`${PREFIX}.second_failed`]: total(secondRows, 'failed') + total(secondRows, 'unreachable'),
    [`${PREFIX}.drift_changed_web1`]: count(driftRows, 'web1', 'changed'),
    [`${PREFIX}.drift_changed_web2`]: count(driftRows, 'web2', 'changed'),
  };
  for (const h of WEB) {
    facts[`${PREFIX}.uid_${h}`] = state[h].uid;
    facts[`${PREFIX}.folder_${h}`] = state[h].folder;
    facts[`${PREFIX}.menu_${h}`] = state[h].menu;
    facts[`${PREFIX}.till_open_lines_${h}`] = state[h].tillOpenLines;
    facts[`${PREFIX}.till_${h}`] = state[h].till;
    facts[`${PREFIX}.cards_${h}`] = state[h].cards;
  }
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  if (facts[`${PREFIX}.menu_web1`] !== MENU_LINES.join('|')) console.log('Note: the menu on web1 is not the three lines the task names.');

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/menu.yml as menu.yml' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that reported changed: first run, quiet run, run after a spill on web1',
        unit: 'tasks',
        bars: [
          { label: 'web1, first run', value: facts[`${PREFIX}.first_changed_web1`] },
          { label: 'web2, first run', value: facts[`${PREFIX}.first_changed_web2`] },
          { label: 'web1, second run', value: facts[`${PREFIX}.second_changed_web1`] },
          { label: 'web2, second run', value: facts[`${PREFIX}.second_changed_web2`] },
          { label: 'web1, after the spill', value: facts[`${PREFIX}.drift_changed_web1`] },
          { label: 'web2, after the spill', value: facts[`${PREFIX}.drift_changed_web2`] },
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

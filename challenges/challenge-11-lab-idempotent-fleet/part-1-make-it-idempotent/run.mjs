// Challenge 11, part 1: make a playbook idempotent.
// Run: node challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/site.yml in place of your site.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, linesOn, parseRecap, stepper, taskStatus, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 11, part 1: make a playbook idempotent');
const step = stepper(rec);
const CHALLENGE = 11;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent';
const SITE = `${PART}/site.yml`;
const WEB = ['web1', 'web2'];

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
  if (code.includes('>>')) return 'site.yml still appends with ">>". TODO 1: write /srv/shop/shop.conf with ansible.builtin.copy (or lineinfile).';
  if (/\bmkdir\b/.test(code)) return 'site.yml still runs "mkdir". TODO 1: make /srv/shop with ansible.builtin.file.';
  if (/\buseradd\b/.test(code)) return 'site.yml still runs "useradd". TODO 1: make the account bookseller with ansible.builtin.user.';
  for (const [word, what] of [['bookseller', 'the account task'], ['shop-migrate', 'the migration task'], ['shop-check', 'the check task']]) {
    if (!code.includes(word)) return `site.yml has lost ${what} (no "${word}"). Keep all five tasks.`;
  }
  return null;
}

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const wrong = stillWrong(readFileSync(join(here, 'site.yml'), 'utf8'));
  if (wrong) throw new Error(`${wrong} Open site.yml, read the TODO lines, and run this again.`);

  // Step 0: a known start. Three new targets: no scripts, no account, no shop folder.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  const syntax = ansible(['ansible-playbook', SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 1: the two scripts the desktop lab has on its servers.
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml copies shop-migrate and shop-check to web1 and web2. db1 is not in the play.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 2: your playbook on new servers, then again with nothing changed in between.
  const first = step(['ansible-playbook', SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run on new servers: changed=${count(rows, 'web1', 'changed')} on web1 and changed=${count(rows, 'web2', 'changed')} on web2. A first run has work to do: the account, the folder, the file and the migration.`;
  });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix site.yml and run this again.');
  const second = step(['ansible-playbook', SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run, nothing changed in between: changed=${count(rows, 'web1', 'changed')} on web1 and changed=${count(rows, 'web2', 'changed')} on web2. This is the test of idempotence.`;
  });
  const firstRows = parseRecap(first.stdout);
  const secondRows = parseRecap(second.stdout);

  // Step 3: what is on the servers now.
  const conf = Object.fromEntries(WEB.map((h) => [h, linesOn(h, '/srv/shop/shop.conf')]));
  const log = Object.fromEntries(WEB.map((h) => [h, linesOn(h, '/var/log/shop-migrate.log')]));
  step(['ansible', 'web', '-m', 'command', '-a', 'cat /srv/shop/shop.conf'], `The config file on each web host: web1 has ${conf.web1?.length ?? 0} line(s), web2 has ${conf.web2?.length ?? 0}. It must be exactly one line, open=9. (command says CHANGED because it always does.)`);
  step(['ansible', 'web', '-m', 'command', '-a', 'wc -l /var/log/shop-migrate.log'], `The migration log: ${log.web1?.length ?? 0} line(s) on web1, ${log.web2?.length ?? 0} on web2. The first run migrated once; the second run must not add a line.`);

  const migrate = taskStatus(second.stdout, 'The database is migrated');
  const check = taskStatus(second.stdout, 'The shop config passes its check');

  const facts = {
    'c11.p1.used_reference': reference,
    'c11.p1.playbook_file': SITE,
    'c11.p1.reset_s': round(resetS, 1),
    'c11.p1.first_changed_web1': count(firstRows, 'web1', 'changed'),
    'c11.p1.first_changed_web2': count(firstRows, 'web2', 'changed'),
    'c11.p1.second_changed_web1': count(secondRows, 'web1', 'changed'),
    'c11.p1.second_changed_web2': count(secondRows, 'web2', 'changed'),
    'c11.p1.second_failed': total(secondRows, 'failed') + total(secondRows, 'unreachable'),
    'c11.p1.conf_web1': (conf.web1 ?? ['(missing)']).join('|'),
    'c11.p1.conf_web2': (conf.web2 ?? ['(missing)']).join('|'),
    'c11.p1.migrate_log_lines_web1': log.web1?.length ?? 0,
    'c11.p1.migrate_log_lines_web2': log.web2?.length ?? 0,
    'c11.p1.migrate_second_web1': migrate.web1 ?? 'not run',
    'c11.p1.check_second_web1': check.web1 ?? 'not run',
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/site.yml as site.yml' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that reported changed, first and second run',
        unit: 'tasks',
        bars: [
          { label: 'web1, first run', value: facts['c11.p1.first_changed_web1'] },
          { label: 'web2, first run', value: facts['c11.p1.first_changed_web2'] },
          { label: 'web1, second run', value: facts['c11.p1.second_changed_web1'] },
          { label: 'web2, second run', value: facts['c11.p1.second_changed_web2'] },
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

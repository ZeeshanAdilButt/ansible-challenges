// Challenge 12, part 2: catch a failure and clean up.
// Run: node challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/deploy.yml in place of your deploy.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { execIn, fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, existsOn, linesOn, parseRecap, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 12, part 2: catch a failure and clean up');
const step = stepper(rec);
const CHALLENGE = 12;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always';
const DEPLOY = `${PART}/deploy.yml`;
const HOSTS = ['web1', 'web2', 'db1'];
const DEPLOY_LOG = '/var/log/shop-deploy.log';
const ROLLBACK_LOG = '/var/log/shop-rollback.log';

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// What is still missing in deploy.yml, or null. Comment lines are left out.
function stillMissing(text) {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  if (!/^\s+block:\s*$/m.test(code)) return 'TODO 1: put the copy, the switch and the self-test in one block.';
  if (!/^\s+rescue:\s*$/m.test(code)) return 'TODO 1: add a rescue: at the same indent as block:, that switches current back to v1.';
  if (!/^\s+always:\s*$/m.test(code)) return 'TODO 1: add an always: with the task that writes the deploy line.';
  if (!/^\s+failed_when:/m.test(code)) return 'TODO 2: the self-test needs failed_when (an exit code other than 0, or ERROR in its output).';
  if (!/^\s+changed_when:\s*false\s*$/m.test(code)) return 'TODO 2: the self-test needs changed_when: false.';
  if (!/ansible_failed_task\.name/.test(code)) return 'TODO 3: the rollback line needs {{ ansible_failed_task.name }}.';
  return null;
}

const lineCount = (host, path) => linesOn(host, path)?.length ?? 0;
const counts = () => Object.fromEntries(HOSTS.map((h) => [h, { deploy: lineCount(h, DEPLOY_LOG), rollback: lineCount(h, ROLLBACK_LOG) }]));
const release = (host) => execIn(host, ['readlink', '/srv/shop/current']).stdout.trim().split('/').pop() || '(none)';

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const missing = stillMissing(readFileSync(join(here, 'deploy.yml'), 'utf8'));
  if (missing) throw new Error(`${missing} Open deploy.yml, read the TODO lines, and run this again.`);

  // Step 0: a known start, then release v1 and the self-test on every host.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'Release v1 is live on web1, web2 and db1. web1 has the card reader, web2 has none, db1 has one but its payments service is down.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  const syntax = ansible(['ansible-playbook', DEPLOY, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`deploy.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 1: the first deploy on new servers.
  const first = step(['ansible-playbook', DEPLOY], (r) => {
    const rows = parseRecap(r.stdout);
    return `First deploy: exit code ${r.code}. rescued=${count(rows, 'web2', 'rescued')} on web2 and ${count(rows, 'db1', 'rescued')} on db1, failed=${total(rows, 'failed')} over all hosts.`;
  });
  const after1 = counts();

  // Step 2: a second deploy. One run must add one deploy line everywhere and one rollback line on web2 and db1 only.
  const second = step(['ansible-playbook', DEPLOY], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second deploy: exit code ${r.code}. changed=${count(rows, 'web1', 'changed')} on web1 (the deploy line only), rescued=${count(rows, 'web2', 'rescued')} on web2 and ${count(rows, 'db1', 'rescued')} on db1.`;
  });
  const after2 = counts();
  const secondRows = parseRecap(second.stdout);

  // Step 3: where each host points, and the last rollback line.
  const links = Object.fromEntries(HOSTS.map((h) => [h, release(h)]));
  step(['ansible', 'all', '-m', 'ansible.builtin.command', '-a', 'readlink /srv/shop/current'], `web1 points at ${links.web1}, web2 at ${links.web2}, db1 at ${links.db1}.`);
  const last = Object.fromEntries(HOSTS.map((h) => [h, (linesOn(h, ROLLBACK_LOG) ?? []).pop() ?? '(no rollback log)']));
  step(['ansible', 'all', '-m', 'ansible.builtin.command', '-a', `tail -n 1 ${ROLLBACK_LOG}`], `web2: "${last.web2}". db1: "${last.db1}". web1 fails with no such file, because it never rolled back.`);

  // Step 4: a run limited to web1 changes one thing there: the deploy line.
  const limited = step(['ansible-playbook', DEPLOY, '--limit', 'web1'], (r) => `A run limited to web1: changed=${count(parseRecap(r.stdout), 'web1', 'changed')}.`);

  const facts = {
    'c12.p2.used_reference': reference,
    'c12.p2.playbook_file': DEPLOY,
    'c12.p2.reset_s': round(resetS, 1),
    'c12.p2.first_exit': first.code,
    'c12.p2.second_exit': second.code,
    'c12.p2.second_failed': total(secondRows, 'failed') + total(secondRows, 'unreachable'),
    'c12.p2.second_changed_web1': count(secondRows, 'web1', 'changed'),
    'c12.p2.second_rescued_web2': count(secondRows, 'web2', 'rescued'),
    'c12.p2.second_rescued_db1': count(secondRows, 'db1', 'rescued'),
    'c12.p2.link_web1': links.web1,
    'c12.p2.link_web2': links.web2,
    'c12.p2.link_db1': links.db1,
    'c12.p2.deploy_added_web1': after2.web1.deploy - after1.web1.deploy,
    'c12.p2.deploy_added_web2': after2.web2.deploy - after1.web2.deploy,
    'c12.p2.deploy_added_db1': after2.db1.deploy - after1.db1.deploy,
    'c12.p2.rollback_added_web1': after2.web1.rollback - after1.web1.rollback,
    'c12.p2.rollback_added_web2': after2.web2.rollback - after1.web2.rollback,
    'c12.p2.rollback_added_db1': after2.db1.rollback - after1.db1.rollback,
    'c12.p2.rollback_log_web1': existsOn('web1', ROLLBACK_LOG),
    'c12.p2.last_rollback_web2': last.web2,
    'c12.p2.last_rollback_db1': last.db1,
    'c12.p2.deploy_line_web1': (linesOn('web1', DEPLOY_LOG) ?? []).pop() ?? '(no deploy log)',
    'c12.p2.limit_web1_changed': count(parseRecap(limited.stdout), 'web1', 'changed'),
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/deploy.yml as deploy.yml' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Log lines one deploy added on each host',
        unit: 'lines',
        bars: HOSTS.flatMap((h) => [
          { label: `${h}, deploy log`, value: Math.max(0, facts[`c12.p2.deploy_added_${h}`]) },
          { label: `${h}, rollback log`, value: Math.max(0, facts[`c12.p2.rollback_added_${h}`]) },
        ]),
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

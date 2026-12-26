// Challenge 12, part 3: run only what you need.
// Run: node challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/site.yml in place of your site.yml (for maintainers; your file is put back afterwards).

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
import { existsOn, linesOn, parseRecap, readOn, stepper, taskStatus, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 12, part 3: run only what you need');
const step = stepper(rec);
const CHALLENGE = 12;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation';
const SITE = `${PART}/site.yml`;
const LOG = '/var/log/shop-deploys.log';
const RECORD = join(here, 'last-deploy.txt');
const CONFIG = 'Write the shop config';
const PAGES = ['Write the opening hours page', 'Write the special of the day page'];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// What is still missing in site.yml, or null. Comment lines are left out.
function stillMissing(text) {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  if (!/^\s+tags:/m.test(code)) return 'TODO 1: tag the config task with config and both page tasks with pages.';
  if (!/^\s+run_once:\s*(true|yes)\s*$/m.test(code)) return 'TODO 2: the deploy line task needs run_once: true.';
  if (!/^\s+delegate_to:\s*["']?web1["']?\s*$/m.test(code)) return 'TODO 2: the deploy line task needs delegate_to: web1.';
  if (!/^\s+delegate_to:\s*["']?localhost["']?\s*$/m.test(code)) return 'TODO 3: the record task needs delegate_to: localhost (and become: false).';
  return null;
}

// Which of the three file tasks reported changed in one run, per task, on web1.
const changedOnWeb1 = (text, task) => taskStatus(text, task).web1 === 'changed';

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const missing = stillMissing(readFileSync(join(here, 'site.yml'), 'utf8'));
  if (missing) throw new Error(`${missing} Open site.yml, read the TODO lines, and run this again.`);
  // The record must be written by this run, not left from an earlier one.
  rmSync(RECORD, { force: true });

  // Step 0: a known start, then one full run so that the config and the pages exist.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const syntax = ansible(['ansible-playbook', SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', SITE], (r) => `First full run on new servers: failed=${total(parseRecap(r.stdout), 'failed')}. The folders, the config and the pages exist now.`);
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix site.yml and run this again.');

  // Step 1: the plan, which changes nothing.
  const tags = step(['ansible-playbook', SITE, '--list-tags'], 'The tags the playbook uses.');
  const tagList = ((tags.stdout.match(/TASK TAGS: \[([^\]]*)\]/) || [])[1] ?? '').split(',').map((t) => t.trim()).filter(Boolean).sort().join(',');
  const plan = step(['ansible-playbook', SITE, '--list-tasks', '--tags', 'config'], 'The tasks a run with --tags config includes.');
  const planned = plan.stdout.split('\n').filter((l) => /^ {6}\S/.test(l)).map((l) => l.trim().replace(/\s+TAGS:.*$/, ''));

  // Step 2: the config alone, with new hours. The pages must stay as they are.
  const cfg = step(['ansible-playbook', SITE, '--tags', 'config', '-e', 'shop_hours="10 to 16"'], 'Only the config, with new hours.');
  const confAfterCfg = (readOn('web1', '/etc/shop/shop.conf') ?? '').trim();
  const hoursAfterCfg = (readOn('web1', '/srv/shop/hours.html') ?? '').trim();
  step(['ansible', 'web1', '-m', 'ansible.builtin.command', '-a', 'cat /etc/shop/shop.conf /srv/shop/hours.html'], `web1: the config says "${confAfterCfg}", the page still says "${hoursAfterCfg}".`);

  // Step 3: the pages alone, with new values. The config must stay as it is.
  const pages = step(['ansible-playbook', SITE, '--tags', 'pages', '-e', 'shop_hours=CHECK shop_special=CHECK'], 'Only the pages, with new values.');
  const confAfterPages = (readOn('web1', '/etc/shop/shop.conf') ?? '').trim();

  // Step 4: two full runs put the old values back. Count the deploy lines one run adds.
  const before = linesOn('web1', LOG)?.length ?? 0;
  const full = step(['ansible-playbook', SITE], 'A full run with no -e puts the old values back. The deploy line and the record run too.');
  const afterOne = linesOn('web1', LOG)?.length ?? 0;
  const last = step(['ansible-playbook', SITE], (r) => `One more full run: failed=${total(parseRecap(r.stdout), 'failed')}.`);
  step(['ansible', 'web', '-m', 'ansible.builtin.command', '-a', `wc -l ${LOG}`], 'web1 has the deploy log, one line per full run. web2 fails with no such file: it has no log.');

  const logLines = linesOn('web1', LOG) ?? [];
  const recordText = existsSync(RECORD) ? readFileSync(RECORD, 'utf8').trim() : '(missing)';
  const facts = {
    'c12.p3.used_reference': reference,
    'c12.p3.playbook_file': SITE,
    'c12.p3.reset_s': round(resetS, 1),
    'c12.p3.tags_listed': tagList,
    'c12.p3.config_plan': planned.join('|'),
    'c12.p3.config_run_conf_changed': changedOnWeb1(cfg.stdout, CONFIG),
    'c12.p3.config_run_pages_run': PAGES.filter((t) => taskStatus(cfg.stdout, t).web1).length,
    'c12.p3.conf_after_config_run': confAfterCfg,
    'c12.p3.hours_after_config_run': hoursAfterCfg,
    'c12.p3.pages_run_pages_changed': PAGES.filter((t) => changedOnWeb1(pages.stdout, t)).length,
    'c12.p3.pages_run_conf_run': Boolean(taskStatus(pages.stdout, CONFIG).web1),
    'c12.p3.conf_after_pages_run': confAfterPages,
    'c12.p3.log_lines_one_run': afterOne - before,
    'c12.p3.log_last_line': logLines.at(-1) ?? '(no log)',
    'c12.p3.log_web2': existsOn('web2', LOG),
    'c12.p3.record_text': recordText,
    'c12.p3.record_web1': existsOn('web1', `/work/${PART}/last-deploy.txt`),
    'c12.p3.record_web2': existsOn('web2', `/work/${PART}/last-deploy.txt`),
    'c12.p3.full_failed': total(parseRecap(full.stdout), 'failed') + total(parseRecap(last.stdout), 'failed') + total(parseRecap(last.stdout), 'unreachable'),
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
        title: 'File tasks that changed on web1 in each tagged run, and deploy lines per full run',
        unit: 'count',
        bars: [
          { label: '--tags config: config changed', value: facts['c12.p3.config_run_conf_changed'] ? 1 : 0 },
          { label: '--tags config: pages run', value: facts['c12.p3.config_run_pages_run'] },
          { label: '--tags pages: pages changed', value: facts['c12.p3.pages_run_pages_changed'] },
          { label: '--tags pages: config run', value: facts['c12.p3.pages_run_conf_run'] ? 1 : 0 },
          { label: 'deploy lines, one full run', value: Math.max(0, facts['c12.p3.log_lines_one_run']) },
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

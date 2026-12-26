// Challenge 12, part 3 test.
// Run: node --test challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/test.mjs
// It fails until you have tagged site.yml, added the two delegated tasks and run run.mjs once. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against reference/site.yml.
const code = () => readFileSync(partFile(here, 'site.yml', 'c12.p3'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('site.yml has the tags config and pages, run_once and both delegate_to lines', () => {
  const text = code();
  assert.match(text, /^\s+tags:\s*\[?\s*config\b/m, 'TODO 1: tag the task "Write the shop config" with config.');
  assert.equal((text.match(/^\s+tags:\s*\[?\s*pages\b/gm) ?? []).length, 2, 'TODO 1: tag both page tasks with pages (and only pages).');
  assert.match(text, /^\s+run_once:\s*(true|yes)\s*$/m, 'TODO 2: the deploy line task needs run_once: true.');
  assert.match(text, /^\s+delegate_to:\s*["']?web1["']?\s*$/m, 'TODO 2: the deploy line task needs delegate_to: web1.');
  assert.match(text, /ansible_play_hosts_all\s*\|\s*join/, 'TODO 2: build the list of servers from ansible_play_hosts_all | join(\',\').');
  assert.match(text, /^\s+delegate_to:\s*["']?localhost["']?\s*$/m, 'TODO 3: the record task needs delegate_to: localhost.');
  assert.match(text, /^\s+become:\s*(false|no)\s*$/m, 'TODO 3: the record task needs become: false.');
});

test('--list-tags shows config and pages (live)', () => {
  const r = ansible(['ansible-playbook', getFact('c12.p3.playbook_file') ?? `${PART}/site.yml`, '--list-tags']);
  assert.equal(r.code, 0, `Ansible could not read site.yml. Is the fleet running? node toolkit/fleet.mjs up\n${r.stdout}`);
  if (!getFact('c12.p3.used_reference')) assert.match(r.stdout, /TASK TAGS: \[config, pages\]/, '--list-tags should show exactly [config, pages].');
  assert.equal(getFact('c12.p3.tags_listed'), 'config,pages', `run.mjs should have seen the tags config and pages. ${hint}`);
  assert.equal(getFact('c12.p3.config_plan'), 'Write the shop config', `--list-tasks --tags config should list only "Write the shop config". Are the tags on the play? ${hint}`);
});

test('--tags config changes the config and no page, --tags pages the opposite', () => {
  assert.equal(getFact('c12.p3.config_run_conf_changed'), true, `A run with --tags config and new hours should change shop.conf. ${hint}`);
  assert.equal(getFact('c12.p3.config_run_pages_run'), 0, `A run with --tags config must not run a page task. ${hint}`);
  assert.equal(getFact('c12.p3.conf_after_config_run'), 'hours=10 to 16', `After --tags config the config should say hours=10 to 16. ${hint}`);
  assert.equal(getFact('c12.p3.hours_after_config_run'), '<p>Open 9 to 17</p>', `After --tags config the hours page should still say Open 9 to 17. ${hint}`);
  assert.equal(getFact('c12.p3.pages_run_pages_changed'), 2, `A run with --tags pages and new values should change both pages. ${hint}`);
  assert.equal(getFact('c12.p3.pages_run_conf_run'), false, `A run with --tags pages must not run the config task. ${hint}`);
});

test('one run adds exactly one line, deployed web1,web2, on web1, and web2 has no log', () => {
  assert.equal(getFact('c12.p3.log_lines_one_run'), 1, `One full run should add exactly one line to /var/log/shop-deploys.log on web1. Two lines: add run_once: true. ${hint}`);
  assert.equal(getFact('c12.p3.log_last_line'), 'deployed web1,web2', `The log line should be "deployed web1,web2". "deployed web1" means the line uses inventory_hostname. ${hint}`);
  assert.equal(getFact('c12.p3.log_web2'), false, `web2 has its own deploy log. The task needs run_once and delegate_to: web1. Then run run.mjs again (it resets the fleet). ${hint}`);
});

test('the record is on the control node only, and full runs end with failed=0', () => {
  const rec = join(here, 'last-deploy.txt');
  assert.ok(existsSync(rec), `last-deploy.txt is missing in the part folder. The record task writes "{{ playbook_dir }}/last-deploy.txt" with delegate_to: localhost. ${hint}`);
  assert.equal(readFileSync(rec, 'utf8').trim(), 'deployed web1,web2', 'last-deploy.txt should hold "deployed web1,web2".');
  assert.equal(getFact('c12.p3.record_text'), 'deployed web1,web2', `The record should hold "deployed web1,web2". ${hint}`);
  assert.equal(getFact('c12.p3.record_web1'), false, `web1 has a record file. The record belongs on the control node only. ${hint}`);
  assert.equal(getFact('c12.p3.record_web2'), false, `web2 has a record file. The record belongs on the control node only. ${hint}`);
  assert.equal(getFact('c12.p3.full_failed'), 0, `The full runs should end with failed=0 on both servers. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(12), { containers: 0, networks: 0, volumes: 0 });
});

test('the README links the safety rules', () => {
  assert.match(readFileSync(join(here, 'README.md'), 'utf8'), /\(\.\.\/\.\.\/\.\.\/SAFETY\.md\)/);
});

test('results.md and chart.svg exist after a recorded run', () => {
  assert.ok(existsSync(join(here, 'results.md')), 'Run run.mjs with --record to write results.md');
  const svg = readFileSync(join(here, 'chart.svg'), 'utf8');
  assert.match(svg, /role="img"/);
  assert.match(svg, /<title id="t">/);
  assert.match(svg, /<desc id="d">/);
});

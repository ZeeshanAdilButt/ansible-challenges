// Challenge 14, part 3 test.
// Run: node --test challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/test.mjs
// It fails until you have finished ansible.cfg, report.yml and strategy.txt and run run.mjs once. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PART = 'challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const text = (rel) => readFileSync(partFile(here, rel, 'c14.p3'), 'utf8').split(/\r?\n/).filter((l) => !/^\s*[#;]/.test(l)).join('\n');

test('ansible.cfg sets forks, pipelining, smart gathering and a jsonfile cache', () => {
  const cfg = text('ansible.cfg');
  assert.match(cfg, /^\s*forks\s*=\s*20\s*$/m, 'TODO 1: ansible.cfg needs forks = 20 under [defaults].');
  assert.match(cfg, /^\s*gathering\s*=\s*smart\s*$/m, 'TODO 2: ansible.cfg needs gathering = smart under [defaults].');
  assert.match(cfg, /^\s*fact_caching\s*=\s*jsonfile\s*$/m, 'TODO 2: ansible.cfg needs fact_caching = jsonfile under [defaults].');
  assert.match(cfg, /^\s*fact_caching_connection\s*=\s*fact-cache\s*$/m, 'TODO 2: ansible.cfg needs fact_caching_connection = fact-cache (the folder next to the file).');
  assert.match(cfg, /^\[ssh_connection\]\s*$/m, 'TODO 3: ansible.cfg needs a section [ssh_connection].');
  assert.match(cfg, /^\s*pipelining\s*=\s*True\s*$/m, 'TODO 3: write pipelining = True under [ssh_connection]. Ansible ignores keys it does not know, such as pipeline.');
});

test('report.yml gathers only the min subset and still loads', () => {
  assert.match(text('report.yml'), /^\s*gather_subset:\s*\n\s*-\s*min\s*$/m, 'TODO 4: report.yml needs gather_subset: with one item, - min, at play level.');
  const r = ansible(['ansible-playbook', `${PART}/report.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `Ansible could not read report.yml. Is the fleet running? node toolkit/fleet.mjs up\n${r.stdout}`);
});

test('Ansible used your settings: forks 20, pipelining on, smart gathering, jsonfile', () => {
  assert.equal(getFact('c14.p3.forks'), 20, `ansible-config dump should show DEFAULT_FORKS = 20. ${hint}`);
  assert.equal(getFact('c14.p3.pipelining'), true, `ansible-config dump -t all should show pipelining = True. ${hint}`);
  assert.equal(getFact('c14.p3.gathering'), 'smart', `ansible-config dump should show DEFAULT_GATHERING = smart. ${hint}`);
  assert.equal(getFact('c14.p3.cache_plugin'), 'jsonfile', `ansible-config dump should show CACHE_PLUGIN = jsonfile. ${hint}`);
});

test('a -vvv ping copies no module file with pipelining, and become still works', () => {
  assert.ok(getFact('c14.p3.put_lines_default') >= 1, `Without pipelining a -vvv ping prints a PUT line. ${hint}`);
  assert.equal(getFact('c14.p3.put_lines_pipelined'), 0, `With your config a -vvv ping on web1 should print no PUT line. Check the pipelining line. ${hint}`);
  assert.equal(getFact('c14.p3.become_ping_ok'), 3, `A ping with become should work on web1, web2 and db1. ${hint}`);
});

test('the cache holds one file per host, with the small set and the system version', () => {
  assert.equal(getFact('c14.p3.first_gathered'), true, `The first report run should gather facts. ${hint}`);
  assert.equal(getFact('c14.p3.second_gathered'), false, `The second report run should read the cache and gather nothing (gathering = smart). ${hint}`);
  assert.equal(getFact('c14.p3.cache_hosts'), 'db1,web1,web2', `fact-cache should hold one file per host. ${hint}`);
  assert.equal(getFact('c14.p3.cache_min_hosts'), 3, `Each cache file should hold gather_subset ["min"]. If it holds the full set, the cache was filled before you added gather_subset: run with --flush-cache. ${hint}`);
  assert.equal(getFact('c14.p3.cache_memtotal_hosts'), 0, `No cache file should hold ansible_memtotal_mb (it is not in min). ${hint}`);
  assert.equal(getFact('c14.p3.cache_version_hosts'), 3, `Each cache file should hold ansible_distribution_version. ${hint}`);
  const cache = join(here, 'fact-cache');
  assert.ok(existsSync(cache) && readdirSync(cache).length >= 3, `The folder fact-cache next to ansible.cfg should hold the cache files now. ${hint}`);
});

test('each host has its report line', () => {
  for (const h of ['web1', 'web2', 'db1']) {
    assert.match(String(getFact(`c14.p3.report_${h}`)), new RegExp(`^${h} runs Debian 12`), `/etc/shop/report.txt on ${h} should say "${h} runs Debian 12...". ${hint}`);
  }
  assert.equal(getFact('c14.p3.second_changed'), 0, `The second report run should report changed=0. ${hint}`);
});

test('you picked the strategy behind the recorded run', () => {
  const answer = (text('strategy.txt').match(/^answer:\s*(\S+)/m) || [])[1];
  assert.notEqual(answer, 'TODO', 'TODO 5: read recorded-run.txt and write linear or free in strategy.txt.');
  assert.equal(answer, 'free', 'Not quite. Look at which hosts ran the second task before web1 finished the first.');
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(14), { containers: 0, networks: 0, volumes: 0 });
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

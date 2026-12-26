// Challenge 14, part 3: make the run faster.
// Run: node challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).
//
// The toolkit always points Ansible at the repository's ansible.cfg. This script reads the part's ansible.cfg
// by passing ANSIBLE_CONFIG to the control container, which a learner can do in: node toolkit/fleet.mjs shell control

import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { parseRecap, quote, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 14, part 3: make the run faster');
const step = stepper(rec);
const CHALLENGE = 14;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster';
const CFG = { ANSIBLE_CONFIG: `/work/${PART}/ansible.cfg` };
const HOSTS = ['web1', 'web2', 'db1'];
const CACHE = join(here, 'fact-cache');

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// One command with the part's ansible.cfg, shown as you would type it in the control container.
function withCfg(argv, note) {
  return step(argv, note, { env: CFG, text: `node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/${PART}/ansible.cfg ${argv.map(quote).join(' ')}` });
}

// What is still missing in ansible.cfg and report.yml (comment lines left out).
function missingPieces() {
  const cfg = readFileSync(join(here, 'ansible.cfg'), 'utf8').split(/\r?\n/).filter((l) => !/^\s*[#;]/.test(l)).join('\n');
  const report = readFileSync(join(here, 'report.yml'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const missing = [];
  if (!/^\s*forks\s*=\s*20\s*$/m.test(cfg)) missing.push('TODO 1: forks = 20');
  if (!/^\s*gathering\s*=\s*smart\s*$/m.test(cfg)) missing.push('TODO 2: gathering = smart');
  if (!/^\s*fact_caching\s*=\s*jsonfile\s*$/m.test(cfg)) missing.push('TODO 2: fact_caching = jsonfile');
  if (!/^\s*fact_caching_connection\s*=\s*\S+/m.test(cfg)) missing.push('TODO 2: fact_caching_connection = fact-cache');
  if (!/^\s*pipelining\s*=\s*True\s*$/im.test(cfg)) missing.push('TODO 3: pipelining = True under [ssh_connection]');
  if (!/^\s*gather_subset:/m.test(report)) missing.push('TODO 4: gather_subset with - min in report.yml');
  return missing;
}

// The facts in one cache file. ansible-core 2.21 wraps them: {"__payload__": "<the facts as JSON text>"}.
function cachedFacts(file) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    return typeof data.__payload__ === 'string' ? JSON.parse(data.__payload__) : data;
  } catch {
    return {};
  }
}
// The cache file of one host: "web1" in ansible-core 2.16, "s1_web1" in 2.21.
const cacheFileOf = (names, host) => names.find((n) => n === host || n.endsWith(`_${host}`));
const putLines = (text, host) => countLines(text, new RegExp(`^<${host}> PUT `));

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const missing = missingPieces();
  if (missing.length) throw new Error(`Not finished yet. Missing: ${missing.join('; ')}. Open ansible.cfg and report.yml, read the TODO lines, and run this again.`);

  // Step 0: a known start, the report folder, and an empty fact cache.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'The folder /etc/shop on web1, web2 and db1.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');
  rmSync(CACHE, { recursive: true, force: true });

  // Step 1: which settings Ansible really uses with the part's config. -t all also lists the settings of the ssh plugin.
  const dump = withCfg(['ansible-config', 'dump', '--only-changed', '-t', 'all'], 'The settings that differ from the defaults, each with the file it came from. pipelining under [ssh_connection] is a setting of the ssh plugin, so it shows only with -t all.');
  const setting = (re) => (dump.stdout.match(re) || [])[1];
  const forks = Number(setting(/^DEFAULT_FORKS\([^)]*\) = (\d+)/m) ?? 0);
  const pipelining = /^(ANSIBLE_PIPELINING|pipelining)\([^)]*\) = True/m.test(dump.stdout);
  const gathering = setting(/^DEFAULT_GATHERING\([^)]*\) = (\S+)/m) ?? '(default)';
  const cachePlugin = setting(/^CACHE_PLUGIN\([^)]*\) = (\S+)/m) ?? '(default)';

  // Step 2: the PUT line of one ping, with the repository's config and with yours.
  const plain = step(['ansible', 'web1', '-m', 'ansible.builtin.ping', '-vvv'], (r) => `Without pipelining: ${putLines(r.stdout, 'web1')} PUT line(s). Ansible copies the module file to web1 with sftp, then runs it.`);
  const piped = withCfg(['ansible', 'web1', '-m', 'ansible.builtin.ping', '-vvv'], (r) => `With your config: ${putLines(r.stdout, 'web1')} PUT line(s). The module goes through the open SSH session.`);
  const become = withCfg(['ansible', 'all', '-b', '-m', 'ansible.builtin.ping'], (r) => `${countLines(r.stdout, /\| SUCCESS/)} of 3 hosts answer with become and pipelining on. sudo on Debian does not ask for a terminal.`);

  // Step 3: the report twice with your settings. The second run reads the cache and gathers nothing.
  const first = withCfg(['ansible-playbook', `${PART}/report.yml`], (r) => `First run: ${/^TASK \[Gathering Facts\]/m.test(r.stdout) ? 'a Gathering Facts task' : 'no Gathering Facts task'}, changed=${total(parseRecap(r.stdout), 'changed')}.`);
  const second = withCfg(['ansible-playbook', `${PART}/report.yml`], (r) => `Second run: ${/^TASK \[Gathering Facts\]/m.test(r.stdout) ? 'a Gathering Facts task again' : 'no Gathering Facts task, the facts came from the cache'}, changed=${total(parseRecap(r.stdout), 'changed')}.`);

  // Step 4: the cache files and the report lines.
  const names = existsSync(CACHE) ? readdirSync(CACHE).sort() : [];
  const facts1 = Object.fromEntries(HOSTS.map((h) => [h, cacheFileOf(names, h) ? cachedFacts(join(CACHE, cacheFileOf(names, h))) : {}]));
  rec.step(`ls ${PART}/fact-cache`, names.join('\n'), `One cache file per host (${names.length}). ansible-core 2.21 names them s1_ and the host name, and keeps the facts as JSON text in "__payload__".`);
  const report = Object.fromEntries(HOSTS.map((h) => [h, (readOn(h, '/etc/shop/report.txt') ?? '(missing)').trim()]));
  step(['ansible', 'all', '-m', 'ansible.builtin.command', '-a', 'cat /etc/shop/report.txt'], 'Each host has its report line.');
  const strategy = ((readFileSync(join(here, 'strategy.txt'), 'utf8').match(/^answer:\s*(\S+)/m) || [])[1] ?? 'TODO').toLowerCase();

  const facts = {
    'c14.p3.used_reference': reference,
    'c14.p3.config_file': `${PART}/ansible.cfg`,
    'c14.p3.reset_s': round(resetS, 1),
    'c14.p3.forks': forks,
    'c14.p3.pipelining': pipelining,
    'c14.p3.gathering': gathering,
    'c14.p3.cache_plugin': cachePlugin,
    'c14.p3.put_lines_default': putLines(plain.stdout, 'web1'),
    'c14.p3.put_lines_pipelined': putLines(piped.stdout, 'web1'),
    'c14.p3.become_ping_ok': countLines(become.stdout, /\| SUCCESS/),
    'c14.p3.first_gathered': /^TASK \[Gathering Facts\]/m.test(first.stdout),
    'c14.p3.second_gathered': /^TASK \[Gathering Facts\]/m.test(second.stdout),
    'c14.p3.second_changed': total(parseRecap(second.stdout), 'changed'),
    'c14.p3.cache_hosts': HOSTS.filter((h) => cacheFileOf(names, h)).sort().join(','),
    'c14.p3.cache_files': names.length,
    'c14.p3.cache_min_hosts': HOSTS.filter((h) => (facts1[h].gather_subset ?? facts1[h].ansible_gather_subset ?? []).includes('min')).length,
    'c14.p3.cache_memtotal_hosts': HOSTS.filter((h) => 'ansible_memtotal_mb' in facts1[h]).length,
    'c14.p3.cache_version_hosts': HOSTS.filter((h) => 'ansible_distribution_version' in facts1[h]).length,
    'c14.p3.cache_fact_count_web1': Object.keys(facts1.web1).length,
    'c14.p3.report_web1': report.web1,
    'c14.p3.report_web2': report.web2,
    'c14.p3.report_db1': report.db1,
    'c14.p3.strategy_answer': strategy,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1 || Number.isNaN(v)) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'PUT lines of one ping, and facts in the cache file of web1',
        unit: 'count',
        bars: [
          { label: 'PUT lines, repository config', value: facts['c14.p3.put_lines_default'] },
          { label: 'PUT lines, your config', value: facts['c14.p3.put_lines_pipelined'] },
          { label: 'facts cached for web1 (min)', value: facts['c14.p3.cache_fact_count_web1'] },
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

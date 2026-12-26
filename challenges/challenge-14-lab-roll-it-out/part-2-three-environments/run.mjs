// Challenge 14, part 2: one repository, three environments.
// Run: node challenges/challenge-14-lab-roll-it-out/part-2-three-environments/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers). The run also moves the old
// flat site.yml and inventory.ini away for its duration. Your files are put back afterwards.

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { firstMissing, linesOn, parseRecap, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 14, part 2: one repository, three environments');
const step = stepper(rec);
const CHALLENGE = 14;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-14-lab-roll-it-out/part-2-three-environments';
const SITE = `${PART}/playbooks/site.yml`;
const ROLES = { ANSIBLE_ROLES_PATH: `${PART}/roles` };
const ENVS = { dev: { host: 'web1', port: 8080 }, staging: { host: 'web2', port: 8081 }, prod: { host: 'db1', port: 80 } };
const inv = (env) => `${PART}/inventories/${env}/hosts.ini`;
const FILES = [
  ...Object.keys(ENVS).flatMap((e) => [`inventories/${e}/hosts.ini`, `inventories/${e}/group_vars/all.yml`]),
  'roles/shop_web/defaults/main.yml', 'roles/shop_web/templates/env.conf.j2', 'roles/shop_web/tasks/main.yml',
  'playbooks/site.yml', 'ansible.cfg',
];
const FLAT = ['site.yml', 'inventory.ini'];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// One playbook run with the roles folder passed as a variable, shown as you would type it.
function play(env, extra, note) {
  const argv = ['ansible-playbook', '-i', inv(env), SITE, ...extra];
  return step(argv, note, { env: ROLES, text: `ANSIBLE_ROLES_PATH=${ROLES.ANSIBLE_ROLES_PATH} node toolkit/ansible.mjs ${argv.join(' ')}` });
}
const changed = (r) => total(parseRecap(r.stdout), 'changed');
const recapHosts = (r) => Object.keys(parseRecap(r.stdout)).sort().join(',');
function hostVars(env, host) {
  const r = ansible(['ansible-inventory', '-i', inv(env), '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return {};
  }
}
function webHosts(env) {
  const r = ansible(['ansible-inventory', '-i', inv(env), '--list'], { merge: false });
  try {
    return [...(JSON.parse(r.stdout).web?.hosts ?? [])].sort().join(',');
  } catch {
    return '';
  }
}

let restore = null;
const flatSaved = [];
try {
  cleanup(CHALLENGE);
  if (reference) {
    restore = useReference(here);
    for (const f of FLAT) {
      if (existsSync(join(here, f))) {
        flatSaved.push({ f, data: readFileSync(join(here, f)) });
        rmSync(join(here, f));
      }
    }
  }

  // Your layout must be there before anything else makes sense.
  const missing = firstMissing(here, FILES);
  if (missing) throw new Error(`${missing} is missing. Write it in the part folder (the TODO lines in the old site.yml list every file) and run this again.`);
  const flatLeft = FLAT.filter((f) => existsSync(join(here, f)));
  if (flatLeft.length) throw new Error(`The old flat ${flatLeft.join(' and ')} must go (TODO 6). Delete it once the three inventories work, and run this again.`);
  const template = readFileSync(join(here, 'roles/shop_web/templates/env.conf.j2'), 'utf8');

  // Step 0: a known start, then the old prod file on every host.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'The old flat playbook left the prod values on web1, web2 and db1.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 1: each inventory and its values, and a ping through each one.
  const vars = Object.fromEntries(Object.entries(ENVS).map(([e, { host }]) => [e, hostVars(e, host)]));
  const web = Object.fromEntries(Object.keys(ENVS).map((e) => [e, webHosts(e)]));
  step(['ansible-inventory', '-i', inv('staging'), '--host', 'web2'], `web2 gets shop_env ${vars.staging.shop_env} and shop_port ${vars.staging.shop_port} from inventories/staging/group_vars/all.yml.`);
  let pings = 0;
  for (const e of Object.keys(ENVS)) {
    const r = step(['ansible', '-i', inv(e), 'all', '-m', 'ping'], (x) => `The ${e} inventory reaches ${countLines(x.stdout, /\| SUCCESS/)} host: ${web[e] || 'none'} in the group web.`);
    pings += countLines(r.stdout, /\| SUCCESS/);
  }

  const syntax = ansible(['ansible-playbook', '-i', inv('dev'), SITE, '--syntax-check'], { env: ROLES });
  if (syntax.code !== 0) throw new Error(`playbooks/site.yml does not load. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 2: a run with no -i, with the project's ansible.cfg. The toolkit never reads that file, so this run names it.
  const noI = step(['ansible-playbook', 'playbooks/site.yml'], (r) => `With no -i the project's ansible.cfg picks the inventory: the run reached ${recapHosts(r) || 'no host'}.`, {
    env: { ANSIBLE_CONFIG: `/work/${PART}/ansible.cfg` },
    cwd: PART,
    text: `node toolkit/fleet.mjs shell control, then: cd /work/${PART} && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-playbook playbooks/site.yml`,
  });
  const devAgain = play('dev', [], (r) => `dev again: changed=${changed(r)}.`);

  // Step 3: the guard. Prod without the word, and with the word no, must stop before the role.
  const refused = play('prod', [], (r) => `Exit code ${r.code}. The guard stopped prod at its first task; ${countLines(r.stdout, /^TASK \[shop_web : /)} role task header(s) appear.`);
  const refusedNo = play('prod', ['-e', 'confirm_prod=no'], (r) => `confirm_prod=no: exit code ${r.code}. Only the exact word yes passes.`);
  const db1AfterRefusal = (linesOn('db1', '/etc/shop/env.conf') ?? ['(missing)'])[0];

  // Step 4: staging, and prod with the word, each twice; then check runs of both.
  const staging1 = play('staging', [], (r) => `staging, first run: changed=${changed(r)}.`);
  const staging2 = play('staging', [], (r) => `staging, second run: changed=${changed(r)}.`);
  const prod1 = play('prod', ['-e', 'confirm_prod=yes'], (r) => `prod with the word, first run: changed=${changed(r)}.`);
  const prod2 = play('prod', ['-e', 'confirm_prod=yes'], (r) => `prod with the word, second run: changed=${changed(r)}.`);
  const checkStaging = play('staging', ['--check'], (r) => `Check run of staging: it would change ${changed(r)}.`);
  const checkProd = play('prod', ['-e', 'confirm_prod=yes', '--check'], (r) => `Check run of prod: it would change ${changed(r)}.`);

  // Step 5: the file on each host, through the fleet's own inventory.
  const env = Object.fromEntries(Object.values(ENVS).map(({ host }) => [host, (linesOn(host, '/etc/shop/env.conf') ?? ['(missing)']).join('|')]));
  step(['ansible', 'all', '-m', 'ansible.builtin.command', '-a', 'cat /etc/shop/env.conf'], 'Each host holds the values of its own environment, after the line "# Managed by Ansible, role shop_web".');

  const facts = {
    'c14.p2.used_reference': reference,
    'c14.p2.playbook_file': SITE,
    'c14.p2.reset_s': round(resetS, 1),
    'c14.p2.flat_files_gone': true,
    'c14.p2.template_reads_vars': /\{\{\s*shop_env\s*\}\}/.test(template) && /\{\{\s*shop_port\s*\}\}/.test(template),
    'c14.p2.ping_success': pings,
    'c14.p2.noi_hosts': recapHosts(noI),
    'c14.p2.dev_second_changed': changed(devAgain),
    'c14.p2.prod_refused_exit': refused.code,
    'c14.p2.prod_refused_role_lines': countLines(refused.stdout, /^TASK \[shop_web : /),
    'c14.p2.prod_refused_message': /This is prod\. Run again with -e confirm_prod=yes/.test(refused.stdout),
    'c14.p2.prod_no_refused': refusedNo.code !== 0 && countLines(refusedNo.stdout, /^TASK \[shop_web : /) === 0,
    'c14.p2.db1_after_refusal': db1AfterRefusal,
    'c14.p2.staging_first_changed': changed(staging1),
    'c14.p2.staging_second_changed': changed(staging2),
    'c14.p2.prod_first_changed': changed(prod1),
    'c14.p2.prod_second_changed': changed(prod2),
    'c14.p2.check_staging_changed': changed(checkStaging),
    'c14.p2.check_prod_changed': changed(checkProd),
    'c14.p2.env_web1': env.web1,
    'c14.p2.env_web2': env.web2,
    'c14.p2.env_db1': env.db1,
  };
  for (const e of Object.keys(ENVS)) {
    facts[`c14.p2.inv_${e}_env`] = vars[e].shop_env ?? '(none)';
    facts[`c14.p2.inv_${e}_port`] = vars[e].shop_port ?? 0;
    facts[`c14.p2.inv_${e}_web_hosts`] = web[e] || '(none)';
  }
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that changed per run, by environment',
        unit: 'tasks',
        bars: [
          { label: 'dev, no -i', value: changed(noI) },
          { label: 'dev, again', value: facts['c14.p2.dev_second_changed'] },
          { label: 'prod, refused', value: changed(refused) },
          { label: 'staging, first', value: facts['c14.p2.staging_first_changed'] },
          { label: 'staging, second', value: facts['c14.p2.staging_second_changed'] },
          { label: 'prod, first', value: facts['c14.p2.prod_first_changed'] },
          { label: 'prod, second', value: facts['c14.p2.prod_second_changed'] },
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
  for (const s of flatSaved) writeFileSync(join(here, s.f), s.data);
  cleanup(CHALLENGE);
}

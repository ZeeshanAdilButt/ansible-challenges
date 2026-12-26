// Challenge 13, part 1: a role with defaults, a handler and a test.
// Run: node challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { count, firstMissing, linesOn, parseRecap, stepper, taskStatus, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 13, part 1: a role with defaults, a handler and a test');
const step = stepper(rec);
const CHALLENGE = 13;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;
const TEST = `${PART}/roles/bakery/tests/test.yml`;
// The toolkit reads only the repository's ansible.cfg, so the test playbook gets the roles folder in a variable.
const ROLES_ENV = { ANSIBLE_ROLES_PATH: `${PART}/roles` };
const ROLES_SHOWN = `ANSIBLE_ROLES_PATH=${PART}/roles `;
const WEB = ['web1', 'web2'];
const NEW_GREETING = 'Warm rolls from seven';
const FILES = [
  'roles/bakery/defaults/main.yml',
  'roles/bakery/tasks/main.yml',
  'roles/bakery/handlers/main.yml',
  'roles/bakery/templates/bakery.conf.j2',
  'site.yml',
  'host_vars/web2.yml',
  'roles/bakery/tests/test.yml',
  'group_vars/web.yml',
];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const code = (rel) => readFileSync(join(here, rel), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const valueOf = (lines, key) => (lines ?? []).find((l) => l.startsWith(`${key}=`))?.slice(key.length + 1) ?? '(missing)';

let restore = null;
const TEMPLATE = join(here, 'roles/bakery/templates/bakery.conf.j2');
let savedTemplate = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  // Your role and your files must be there before anything else makes sense.
  const missing = firstMissing(here, FILES);
  if (missing) throw new Error(`${missing} is missing. Read the TODO lines in site.yml (the role skeleton comes from ansible-galaxy role init, see the README) and run this again.`);
  if (/^\s*-?\s*hosts:/m.test(code('roles/bakery/tasks/main.yml'))) throw new Error('roles/bakery/tasks/main.yml still holds a play (a hosts: line). A task file in a role is a plain list that starts with "- name:".');
  if (!/^bakery_port:\s*8080\s*$/m.test(code('roles/bakery/defaults/main.yml'))) throw new Error('roles/bakery/defaults/main.yml should set bakery_port: 8080.');
  if (/808\d|bakery_port/.test(code('site.yml'))) throw new Error('site.yml names a port. Remove it: web2 gets 8081 from host_vars/web2.yml.');

  // Step 0: a known start. Two new web servers, no /etc/bakery.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: the starting point of the desktop lab: the flat playbook, run once.
  const flat = step(['ansible-playbook', '-i', INV, `${PART}/playbook.yml`], (r) => {
    const rows = parseRecap(r.stdout);
    return `The flat playbook, once: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2 (the folder, the config file and the handler).`;
  });
  if (flat.code !== 0) throw new Error('playbook.yml failed. Read the output above.');

  // Step 2: your site.yml with the role, twice.
  const syntax = ansible(['ansible-playbook', '-i', INV, SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `site.yml, first run: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2. Both get the new greeting from group_vars/web.yml, web2 also its own port, and the handler runs once per host.`;
  });
  if (first.code !== 0) throw new Error('site.yml failed. Read the output above, fix the role and run this again.');
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => `site.yml, second run: changed=${total(parseRecap(r.stdout), 'changed')} over both hosts. The handler did not run.`);

  // Step 3: your test on the working role.
  const test = step(['ansible-playbook', '-i', INV, TEST], (r) => `Your test: ${countLines(r.stdout, /All assertions passed/)} "All assertions passed" lines, failed=${total(parseRecap(r.stdout), 'failed')}.`, { env: ROLES_ENV, text: `${ROLES_SHOWN}node toolkit/ansible.mjs ansible-playbook -i ${INV} ${TEST}` });

  // Step 4: what is on the servers now.
  const conf = Object.fromEntries(WEB.map((h) => [h, linesOn(h, '/etc/bakery/bakery.conf')]));
  const reload = Object.fromEntries(WEB.map((h) => [h, linesOn(h, '/var/log/bakery-reload.log') ?? []]));
  step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.command', '-a', 'grep port= /etc/bakery/bakery.conf'], `web1 has ${valueOf(conf.web1, 'port')}, web2 has ${valueOf(conf.web2, 'port')}.`);
  step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.command', '-a', 'tail -n 1 /var/log/bakery-reload.log'], `The last reload line on each host names the new greeting. Lines for "${NEW_GREETING}": ${reload.web1.filter((l) => l.includes(NEW_GREETING)).length} on web1, ${reload.web2.filter((l) => l.includes(NEW_GREETING)).length} on web2.`);

  // Step 5: prove the test can fail. A template that writes a fixed port passes on web1 and must fail on web2.
  savedTemplate = readFileSync(TEMPLATE, 'utf8');
  writeFileSync(TEMPLATE, savedTemplate.replaceAll('{{ bakery_port }}', '8080'));
  const broken = step(['ansible-playbook', '-i', INV, TEST], (r) => {
    const rows = parseRecap(r.stdout);
    return `With port=8080 typed into the template, your test fails on ${WEB.filter((h) => count(rows, h, 'failed') > 0).join(', ') || 'no host'}. A test that cannot fail proves nothing. (The test applied the broken role first, so web2 now holds 8080.)`;
  }, { env: ROLES_ENV, text: `${ROLES_SHOWN}node toolkit/ansible.mjs ansible-playbook -i ${INV} ${TEST}    # with {{ bakery_port }} replaced by 8080 in the template` });
  writeFileSync(TEMPLATE, savedTemplate);
  savedTemplate = null;
  const repair = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `The template is back, and site.yml repairs web2: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2.`;
  });

  const firstRows = parseRecap(first.stdout);
  const flatRows = parseRecap(flat.stdout);
  const testRows = parseRecap(test.stdout);
  const brokenRows = parseRecap(broken.stdout);
  const repairRows = parseRecap(repair.stdout);
  const assertTask = taskStatus(broken.stdout, "The config holds this host's port and greeting");
  const facts = {
    'c13.p1.used_reference': reference,
    'c13.p1.reset_s': round(resetS, 1),
    'c13.p1.flat_changed_web1': count(flatRows, 'web1', 'changed'),
    'c13.p1.flat_changed_web2': count(flatRows, 'web2', 'changed'),
    'c13.p1.first_changed_web1': count(firstRows, 'web1', 'changed'),
    'c13.p1.first_changed_web2': count(firstRows, 'web2', 'changed'),
    'c13.p1.second_changed': total(parseRecap(second.stdout), 'changed'),
    'c13.p1.port_web1': valueOf(conf.web1, 'port'),
    'c13.p1.port_web2': valueOf(conf.web2, 'port'),
    'c13.p1.greeting_web1': valueOf(conf.web1, 'greeting'),
    'c13.p1.greeting_web2': valueOf(conf.web2, 'greeting'),
    'c13.p1.reload_new_web1': reload.web1.filter((l) => l.includes(NEW_GREETING)).length,
    'c13.p1.reload_new_web2': reload.web2.filter((l) => l.includes(NEW_GREETING)).length,
    'c13.p1.test_failed': total(testRows, 'failed') + total(testRows, 'unreachable'),
    'c13.p1.test_changed': total(testRows, 'changed'),
    'c13.p1.test_assert_passed': countLines(test.stdout, /All assertions passed/),
    'c13.p1.broken_failed_hosts': WEB.filter((h) => count(brokenRows, h, 'failed') > 0).join(','),
    'c13.p1.broken_assert_web2': assertTask.web2 ?? 'not run',
    'c13.p1.broken_msg_names_8081': /expected port 8081/.test(broken.stdout),
    'c13.p1.repair_changed_web1': count(repairRows, 'web1', 'changed'),
  };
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
        title: 'Tasks that reported changed, from the flat playbook to the second run of the role',
        unit: 'tasks',
        bars: [
          { label: 'flat playbook, web1', value: facts['c13.p1.flat_changed_web1'] },
          { label: 'flat playbook, web2', value: facts['c13.p1.flat_changed_web2'] },
          { label: 'site.yml first run, web1', value: facts['c13.p1.first_changed_web1'] },
          { label: 'site.yml first run, web2', value: facts['c13.p1.first_changed_web2'] },
          { label: 'site.yml second run, both', value: facts['c13.p1.second_changed'] },
        ],
      }),
    );
    console.log('\nWrote results.md and chart.svg');
  }
} catch (e) {
  console.error(`\nStopped: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (savedTemplate !== null) writeFileSync(TEMPLATE, savedTemplate);
  if (restore) restore();
  cleanup(CHALLENGE);
}

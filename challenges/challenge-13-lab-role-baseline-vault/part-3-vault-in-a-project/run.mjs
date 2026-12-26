// Challenge 13, part 3: Vault in a real project.
// Run: node challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).
// With --reference the practice password file is made in the control container if it is missing.
//
// Both secrets in this part are made-up practice values:
//   the prod vault password      prod-practice-pass-not-real   (in /home/learner/.vault/prod-pass in the control container)
//   the database password        crumb-practice-db-pass-0042   (encrypted in group_vars/web/vault.yml)

import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { containerName, controlExec, execIn, fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { parseRecap, stepper, taskStatus, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 13, part 3: Vault in a real project');
const step = stepper(rec);
const CHALLENGE = 13;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;
const VAULT = `${PART}/group_vars/web/vault.yml`;
const WEB = ['web1', 'web2'];
const DB_PASS = 'crumb-practice-db-pass-0042';
const VAULT_PASS = 'prod-practice-pass-not-real';
const COPY_TASK = 'The database settings are written';

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

/** The value of one setting under [defaults] in an ini file, or null. */
function iniDefault(text, key) {
  let section = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const s = line.match(/^\[(.+)\]$/);
    if (s) {
      section = s[1].trim();
      continue;
    }
    const m = line.match(/^([A-Za-z_]+)\s*[=:]\s*(.*)$/);
    if (m && section === 'defaults' && m[1] === key) return m[2].trim();
  }
  return null;
}

/** Does no_log: true sit at the task level, at the same indent as the copy module (not under its options)? */
function noLogAtTaskLevel(text) {
  const lines = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#'));
  const nl = lines.find((l) => /^\s*no_log:\s*true\s*$/.test(l));
  const mod = lines.find((l) => /^\s*(ansible\.builtin\.)?copy:\s*$/.test(l));
  return Boolean(nl && mod) && nl.match(/^\s*/)[0].length === mod.match(/^\s*/)[0].length;
}

/** Files of the project that hold the database password in plain text (README, scripts, charts and results left out). */
function plainFiles(dir) {
  const found = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) {
        if (name !== 'reference') walk(p);
      } else if (!/\.(md|mjs|svg)$/.test(name) && readFileSync(p, 'utf8').includes(DB_PASS)) found.push(relative(dir, p).split(sep).join('/'));
    }
  };
  walk(dir);
  return found;
}

let restore = null;
let stashedWebYml = null;
try {
  cleanup(CHALLENGE);
  if (reference) {
    restore = useReference(here);
    // The reference project has no group_vars/web.yml: put the learner's copy aside for this run.
    const old = join(here, 'group_vars', 'web.yml');
    if (existsSync(old)) {
      stashedWebYml = readFileSync(old);
      rmSync(old);
    }
  }

  // Your project must be split, encrypted and configured before anything else makes sense.
  if (existsSync(join(here, 'group_vars', 'web.yml'))) throw new Error('group_vars/web.yml is still there. TODO 1: split it into group_vars/web/vars.yml and group_vars/web/vault.yml, then delete it.');
  for (const f of ['group_vars/web/vars.yml', 'group_vars/web/vault.yml']) {
    if (!existsSync(join(here, f))) throw new Error(`${f} is missing. TODO 1 in group_vars/web.yml says what goes in it.`);
  }
  const header = readFileSync(join(here, 'group_vars/web/vault.yml'), 'utf8').split(/\r?\n/)[0].trim();
  if (!header.startsWith('$ANSIBLE_VAULT;')) throw new Error('group_vars/web/vault.yml is not encrypted yet. Encrypt it with --vault-id prod@/home/learner/.vault/prod-pass (see the README).');
  if (!header.endsWith(';prod')) throw new Error(`The first line of vault.yml is "${header}": it has no vault ID prod. Decrypt it and encrypt it again with --vault-id prod@FILE.`);
  const identity = iniDefault(readFileSync(join(here, 'ansible.cfg'), 'utf8'), 'vault_identity_list');
  if (!identity) throw new Error('ansible.cfg has no vault_identity_list line under [defaults]. TODO 3 in ansible.cfg says what to add.');
  if (!identity.startsWith('prod@')) throw new Error(`vault_identity_list is "${identity}". It should name the vault ID prod: prod@/home/learner/.vault/prod-pass`);
  const passFile = identity.slice('prod@'.length);

  // The password file lives in the control container, outside the repository.
  if (reference && controlExec(['test', '-f', passFile]).code !== 0) {
    controlExec(['sh', '-c', `mkdir -p -m 700 "$(dirname '${passFile}')" && printf '%s\\n' '${VAULT_PASS}' > '${passFile}' && chmod 600 '${passFile}'`]);
  }
  const mode = controlExec(['stat', '-c', '%a', passFile]);
  if (mode.code !== 0) {
    throw new Error(`The password file ${passFile} is not in the control container. Make it (the control container is new after "fleet down"):\ndocker exec ${containerName('control')} sh -c 'mkdir -p -m 700 /home/learner/.vault && printf "%s\\n" ${VAULT_PASS} > /home/learner/.vault/prod-pass && chmod 600 /home/learner/.vault/prod-pass'`);
  }
  const passMode = mode.stdout.trim();
  const plain = plainFiles(here);
  const VENV = { ANSIBLE_VAULT_IDENTITY_LIST: identity };
  const shownEnv = `ANSIBLE_VAULT_IDENTITY_LIST=${identity} `;
  const leaks = (text) => countLines(text, new RegExp(DB_PASS));

  // Step 0: a known start. Two new web servers, no /etc/bakery.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: the identity from ansible.cfg, given to the toolkit as a variable.
  const dump = step(['ansible-config', 'dump', '--only-changed'], 'The setting your ansible.cfg names, given to the toolkit as ANSIBLE_VAULT_IDENTITY_LIST. Ansible lists it as DEFAULT_VAULT_IDENTITY_LIST.', { env: VENV, text: `${shownEnv}node toolkit/ansible.mjs ansible-config dump --only-changed` });
  const view = ansible(['ansible-vault', 'view', VAULT], { env: VENV });
  rec.step(`${shownEnv}node toolkit/ansible.mjs ansible-vault view ${VAULT}`, '(not recorded: it shows the practice secret)', `ansible-vault view opened vault.yml with the prod password file: exit code ${view.code}.`);

  // Step 2: your playbook, then again with -v --diff after removing db.conf on web1.
  const syntax = ansible(['ansible-playbook', '-i', INV, SITE, '--syntax-check'], { env: VENV });
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => `First run, no vault option: failed=${total(parseRecap(r.stdout), 'failed')}. Output lines that hold the database password: ${leaks(r.stdout)}.`, { env: VENV, text: `${shownEnv}node toolkit/ansible.mjs ansible-playbook -i ${INV} ${SITE}` });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above.');
  const removeArgs = ['ansible', '-i', INV, 'web1', '-b', '-m', 'ansible.builtin.file', '-a', 'path=/etc/bakery/db.conf state=absent'];
  // Ansible reads group_vars for an ad hoc command too, so this one needs the vault identity as well.
  const removed = step(removeArgs, 'db.conf is gone on web1, so the copy task must write it again in the next run.', { env: VENV, text: `${shownEnv}node toolkit/ansible.mjs ansible -i ${INV} web1 -b -m ansible.builtin.file -a 'path=/etc/bakery/db.conf state=absent'` });
  if (removed.code !== 0) throw new Error('db.conf could not be removed on web1. Read the output above.');
  const second = step(['ansible-playbook', '-i', INV, SITE, '-v', '--diff'], (r) => `Run with -v --diff: the copy task said ${taskStatus(r.stdout, COPY_TASK).web1 ?? 'nothing'} on web1. Output lines that hold the database password: ${leaks(r.stdout)}.`, { env: VENV, text: `${shownEnv}node toolkit/ansible.mjs ansible-playbook -i ${INV} ${SITE} -v --diff` });

  // Step 3: the file on each server: root only, and it holds the password.
  const conf = {};
  for (const h of WEB) {
    conf[h] = {
      mode: execIn(h, ['stat', '-c', '%U:%G:%a', '/etc/bakery/db.conf']).stdout.trim() || '(missing)',
      has: execIn(h, ['grep', '-qx', `password=${DB_PASS}`, '/etc/bakery/db.conf']).code === 0,
    };
  }
  rec.step(WEB.map((h) => `docker exec ${containerName(h)} stat -c '%U:%G:%a' /etc/bakery/db.conf`).join('\n'), WEB.map((h) => `${h}: ${conf[h].mode}, holds the password: ${conf[h].has}`).join('\n'), 'The file on each server is root-only and holds the password. no_log hides the output, not the file.');

  const site = readFileSync(join(here, 'site.yml'), 'utf8');
  const facts = {
    'c13.p3.used_reference': reference,
    'c13.p3.reset_s': round(resetS, 1),
    'c13.p3.identity_list': identity,
    'c13.p3.pass_file_mode': passMode,
    'c13.p3.vault_header': header,
    'c13.p3.vars_points_at_vault': /^bakery_db_password:\s*["']\{\{\s*vault_bakery_db_password\s*\}\}["']\s*$/m.test(readFileSync(join(here, 'group_vars/web/vars.yml'), 'utf8')),
    'c13.p3.vault_holds_password': view.code === 0 && view.stdout.includes(`vault_bakery_db_password: ${DB_PASS}`),
    'c13.p3.plain_files_with_password': plain.length,
    'c13.p3.config_lists_identity': /DEFAULT_VAULT_IDENTITY_LIST/.test(dump.stdout),
    'c13.p3.first_failed': total(parseRecap(first.stdout), 'failed'),
    'c13.p3.first_leak_lines': leaks(first.stdout),
    'c13.p3.diff_leak_lines': leaks(second.stdout),
    'c13.p3.no_log_notice': /the output has been hidden due to the fact that 'no_log: true' was specified/.test(second.stdout),
    'c13.p3.copy_rewrote_web1': taskStatus(second.stdout, COPY_TASK).web1 === 'changed',
    'c13.p3.no_log_on_task': noLogAtTaskLevel(site),
    'c13.p3.db_conf_mode_web1': conf.web1.mode,
    'c13.p3.db_conf_mode_web2': conf.web2.mode,
    'c13.p3.db_conf_has_password_web1': conf.web1.has,
    'c13.p3.db_conf_has_password_web2': conf.web2.has,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  if (plain.length) console.log(`\nThese files still hold the database password in plain text: ${plain.join(', ')}`);

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Output lines that hold the database password, and project files that hold it in plain text',
        unit: 'count',
        bars: [
          { label: 'first run, output lines', value: facts['c13.p3.first_leak_lines'] },
          { label: 'run with -v --diff, output lines', value: facts['c13.p3.diff_leak_lines'] },
          { label: 'project files in plain text', value: facts['c13.p3.plain_files_with_password'] },
        ],
      }),
    );
    console.log('\nWrote results.md and chart.svg');
  }
} catch (e) {
  console.error(`\nStopped: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (stashedWebYml) writeFileSync(join(here, 'group_vars', 'web.yml'), stashedWebYml);
  if (restore) restore();
  cleanup(CHALLENGE);
}

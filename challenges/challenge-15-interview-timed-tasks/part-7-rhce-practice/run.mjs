// Challenge 15, part 7: an RHCE-style practice exam (timed, 2 hours).
// Run: node challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/run.mjs
// Add --minutes <N> to record the minutes you took (or write them on the "My time" line of README.md).
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset, execIn } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { count, existsOn, linesOn, parseRecap, readOn, stepper, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 15, part 7: an RHCE-style practice exam');
const step = stepper(rec);
const CHALLENGE = 15;
const LIMIT_MIN = 120;
const STAFF_PASS = 'Staff-Practice-26'; // a made-up practice value, given in the task

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice';
const INV = `${PART}/inventory`;
// prepare.yml copies vault-pass there: a file from a Windows folder looks executable in the container.
const VAULT = ['--vault-password-file', '/home/learner/.vault/exam-pass'];
const HOSTS = ['web1', 'web2', 'db1'];
const IMPORTS = ['users', 'sudo', 'motd', 'prod', 'cron', 'hours'];
// The files of each task, in the order of the exam. The run stops at the first one that is missing.
const TASK_FILES = [
  [1, 'inventory'], [1, 'ansible.cfg'],
  [2, 'locker.yml'], [2, 'users.yml'],
  [3, 'sudo.yml'],
  [4, 'templates/motd.j2'], [4, 'motd.yml'],
  [5, 'prod.yml'],
  [6, 'cron.yml'],
  [7, 'roles/requirements.yml'], [7, 'hours.yml'],
  [8, 'site.yml'],
];

// The minutes you took: --minutes N wins, else the "**My time:** N minutes" line of README.md. null when neither is there.
function minutesTaken() {
  const i = process.argv.indexOf('--minutes');
  if (i !== -1) {
    const n = Number(process.argv[i + 1]);
    if (!Number.isInteger(n) || n <= 0) throw new Error('--minutes needs a whole number of minutes, for example --minutes 105.');
    // Write the minutes on the "**My time:**" line of README.md too, as parts 1 to 4 do.
    const readme = join(here, 'README.md');
    writeFileSync(readme, readFileSync(readme, 'utf8').replace(/^\*\*My time:\*\*.*$/m, `**My time:** ${n} minutes`));
    return n;
  }
  const m = readFileSync(join(here, 'README.md'), 'utf8').match(/^\*\*My time:\*\*\s*(\d+)\s*minutes?/m);
  return m ? Number(m[1]) : null;
}

let engine;
let minutes;
try {
  // Your time is saved first, so it is kept even when the run below stops (as in parts 1 to 4).
  minutes = minutesTaken();
  setFact('c15.p7.time_limit_min', LIMIT_MIN);
  if (minutes !== null) setFact('c15.p7.minutes_taken', minutes);
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const sh = (host, script) => execIn(host, ['sh', '-c', script]);
// One setting from ansible-config dump: "DEFAULT_REMOTE_USER(/work/.../ansible.cfg) = ansible".
const dumpValue = (text, key) => (String(text).match(new RegExp(`^${key}\\([^)]*\\) = (.*)$`, 'm')) || [])[1] ?? '';
// Does the shadow entry of a user hold a SHA-512 hash of the staff password? Checked with the target's own Python.
const PW_CHECK = `python3 -W ignore -c "import crypt,spwd,sys; h=spwd.getspnam(sys.argv[1]).sp_pwdp; sys.exit(0 if h.startswith('\\$6\\$') and crypt.crypt(sys.argv[2], h) == h else 1)"`;

let restore = null;
let madeRole = false;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  for (const [task, rel] of TASK_FILES) {
    if (!existsSync(join(here, rel))) throw new Error(`${rel} is missing: task ${task} is not done yet. README.md has the task; site.yml lists every file. Then run this again.`);
  }
  const siteText = readFileSync(join(here, 'site.yml'), 'utf8');
  const missingImports = IMPORTS.filter((f) => !new RegExp(`^\\s*-\\s*import_playbook:\\s*["']?(\\./)?${f}\\.yml["']?\\s*$`, 'm').test(siteText));
  if (missingImports.length) throw new Error(`site.yml does not import ${missingImports.map((f) => `${f}.yml`).join(', ')} yet (task 8).`);

  // Step 0: fresh servers, as the grader uses, then the exam's own preparation.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml installs cron and iproute2 and writes /etc/pharmacy/settings.conf and /usr/local/bin/stock-check on all three hosts.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above (it needs the internet for two small packages).');

  // Task 1: your ansible.cfg, read by Ansible itself, and your inventory.
  const dump = ansible(['ansible-config', 'dump', '--only-changed'], { env: { ANSIBLE_CONFIG: `/work/${PART}/ansible.cfg` } });
  rec.step(`node toolkit/fleet.mjs shell control   (then: cd /work/${PART} && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-config dump --only-changed)`, dump.stdout, 'Your ansible.cfg as Ansible reads it. The toolkit never loads it for the other commands, so run.mjs points ANSIBLE_CONFIG at it for this one read.');
  step(['ansible-inventory', '-i', INV, '--graph', 'webservers'], 'webservers holds dev (web1) and prod (web2).');
  const list = ansible(['ansible-inventory', '-i', INV, '--list'], { merge: false });
  let inv = {};
  try {
    inv = JSON.parse(list.stdout);
  } catch {
    throw new Error(`ansible-inventory could not read inventory:\n${list.stderr.trim()}`);
  }
  const hostsIn = (g) => [...(inv[g]?.hosts ?? [])].sort().join(',');
  const whoami = step(['ansible', 'all', '-i', INV, '-m', 'command', '-a', 'whoami'], (r) => `${countLines(r.stdout, /^root$/)} of 3 hosts answer root, with no -b.`);

  // Task 2: the vault file.
  const lockerHead = readFileSync(join(here, 'locker.yml'), 'utf8').split(/\r?\n/)[0];
  const view = ansible(['ansible-vault', 'view', ...VAULT, `${PART}/locker.yml`]);

  // Task 7: the role, installed by ansible-galaxy into the part's roles folder (it skips a role that is already there).
  madeRole = reference && !existsSync(join(here, 'roles', 'hours'));
  step(['ansible-galaxy', 'role', 'install', '-r', `${PART}/roles/requirements.yml`, '-p', `${PART}/roles`], (r) => (/installed successfully|already installed/.test(r.stdout) ? 'The role hours is in roles/hours.' : 'ansible-galaxy did not install the role. Read the output above.'));
  const galaxyInfo = existsSync(join(here, 'roles', 'hours', 'meta', '.galaxy_install_info'));
  const roleDefault = existsSync(join(here, 'roles', 'hours', 'defaults', 'main.yml')) ? readFileSync(join(here, 'roles', 'hours', 'defaults', 'main.yml'), 'utf8') : '';

  // Task 8: everything, twice, as the grader would.
  const first = step(['ansible-playbook', '-i', INV, ...VAULT, `${PART}/site.yml`], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run of site.yml: exit code ${r.code}, changed=${HOSTS.map((h) => `${count(rows, h, 'changed')} on ${h}`).join(', ')}.`;
  });
  const second = step(['ansible-playbook', '-i', INV, ...VAULT, `${PART}/site.yml`], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run: exit code ${r.code}, changed=${HOSTS.map((h) => `${count(rows, h, 'changed')} on ${h}`).join(', ')}. The grader wants 0 everywhere.`;
  });
  const firstRows = parseRecap(first.stdout);
  const secondRows = parseRecap(second.stdout);

  // What the grader reads on each host.
  const facts = {
    'c15.p7.used_reference': reference,
    'c15.p7.time_limit_min': LIMIT_MIN,
    'c15.p7.reset_s': round(resetS, 1),
    'c15.p7.cfg_remote_user': dumpValue(dump.stdout, 'DEFAULT_REMOTE_USER'),
    'c15.p7.cfg_inventory': dumpValue(dump.stdout, 'DEFAULT_HOST_LIST'),
    'c15.p7.cfg_become': dumpValue(dump.stdout, 'DEFAULT_BECOME'),
    'c15.p7.cfg_roles_path': dumpValue(dump.stdout, 'DEFAULT_ROLES_PATH'),
    'c15.p7.group_dev': hostsIn('dev'),
    'c15.p7.group_prod': hostsIn('prod'),
    'c15.p7.group_databases': hostsIn('databases'),
    'c15.p7.webservers_children': [...(inv.webservers?.children ?? [])].sort().join(','),
    'c15.p7.whoami_root': countLines(whoami.stdout, /^root$/),
    'c15.p7.locker_encrypted': lockerHead.startsWith('$ANSIBLE_VAULT;1.1;AES256'),
    'c15.p7.locker_has_pw_staff': view.code === 0 && /^pw_staff:/m.test(view.stdout),
    'c15.p7.role_from_galaxy': galaxyInfo,
    'c15.p7.role_default_kept': /^hours_open:\s*["']?09:00["']?\s*$/m.test(roleDefault),
    'c15.p7.second_rc': second.code,
  };
  for (const h of HOSTS) {
    facts[`c15.p7.first_changed_${h}`] = count(firstRows, h, 'changed');
    facts[`c15.p7.second_changed_${h}`] = count(secondRows, h, 'changed');
    facts[`c15.p7.users_ok_${h}`] = sh(h, 'test "$(getent group pharmacists | cut -d: -f3)" = 4100 && test "$(id -u amira)" = 4101 && test "$(id -u tomas)" = 4102 && id -nG amira | grep -qw pharmacists && id -nG tomas | grep -qw pharmacists').code === 0;
    facts[`c15.p7.password_ok_${h}`] = ['amira', 'tomas'].every((u) => execIn(h, ['sh', '-c', `${PW_CHECK} "$0" "$1"`, u, STAFF_PASS]).code === 0);
    facts[`c15.p7.sudo_ok_${h}`] = sh(h, `grep -qE '^%pharmacists +ALL *= *\\(ALL(:ALL)?\\) +NOPASSWD: *ALL *$' /etc/sudoers.d/pharmacists && test "$(stat -c '%a %U' /etc/sudoers.d/pharmacists)" = '440 root'`).code === 0;
    facts[`c15.p7.motd_${h}`] = (linesOn(h, '/etc/motd') ?? ['(missing)']).join('|');
    facts[`c15.p7.log_level_lines_${h}`] = (linesOn(h, '/etc/pharmacy/settings.conf') ?? []).filter((l) => l.startsWith('log_level=')).join('|');
    facts[`c15.p7.issue_blocks_${h}`] = ((readOn(h, '/etc/issue') ?? '').match(/BEGIN ANSIBLE MANAGED BLOCK/g) ?? []).length;
    facts[`c15.p7.issue_banner_${h}`] = /^Authorised staff only$/m.test(readOn(h, '/etc/issue') ?? '');
    facts[`c15.p7.stock_jobs_amira_${h}`] = (sh(h, 'crontab -l -u amira 2>/dev/null').stdout.match(/^[^#].*\/usr\/local\/bin\/stock-check\s*$/gm) ?? []).length;
    facts[`c15.p7.hours_${h}`] = (readOn(h, '/etc/pharmacy/hours.conf') ?? '(missing)').trim();
  }
  const amiraWeb1 = sh('web1', 'crontab -l -u amira 2>/dev/null').stdout;
  facts['c15.p7.cron_named_web1'] = /^#Ansible: stock check$/m.test(amiraWeb1);
  facts['c15.p7.cron_line_web1'] = /^(\*\/15|0,15,30,45) \* \* \* (1-5|mon-fri|MON-FRI) \/usr\/local\/bin\/stock-check$/m.test(amiraWeb1);
  facts['c15.p7.cron_elsewhere_web1'] = sh('web1', '{ crontab -l -u root 2>/dev/null; cat /etc/crontab /etc/cron.d/* 2>/dev/null; } | grep -c stock-check').stdout.trim() !== '0';
  facts['c15.p7.motd_distinct_ips'] = new Set(HOSTS.map((h) => (facts[`c15.p7.motd_${h}`].match(/IP: ([0-9.]+)/) || [])[1])).size;
  facts['c15.p7.sudo_validate'] = /validate:\s*["']?(\/usr\/sbin\/)?visudo -cf %s/.test(readFileSync(join(here, 'sudo.yml'), 'utf8'));
  facts['c15.p7.web1_hours_file'] = existsOn('web1', '/etc/pharmacy/hours.conf');

  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  rec.step('node toolkit/show-facts.mjs c15.p7', Object.entries(facts).filter(([k]) => /_(ok|web1|web2|db1)$/.test(k) && !/changed/.test(k)).map(([k, v]) => `${k} = ${v}`).join('\n'), 'What a grader reads on each host after the two runs (with docker exec).');
  if (minutes !== null) {
    setFact('c15.p7.minutes_taken', minutes);
    console.log(`\nYour time: ${minutes} minutes, ${minutes <= LIMIT_MIN ? 'within' : 'over'} the limit of ${LIMIT_MIN} minutes.`);
  } else {
    console.log(`\nYour time is not recorded yet. Write it on the "**My time:**" line of README.md, or run this again with --minutes <N>.`);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used the files in reference/ in place of the learner files' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Tasks that reported changed per host, first and second run of site.yml',
        unit: 'tasks',
        bars: [
          ...HOSTS.map((h) => ({ label: `${h}, first run`, value: Math.max(0, facts[`c15.p7.first_changed_${h}`]) })),
          ...HOSTS.map((h) => ({ label: `${h}, second run`, value: Math.max(0, facts[`c15.p7.second_changed_${h}`]) })),
        ],
      }),
    );
    console.log('\nWrote results.md and chart.svg');
  }
} catch (e) {
  console.error(`\nStopped: ${e.message}`);
  process.exitCode = 1;
} finally {
  // A maintainer run installs the role from the reference requirements file. Remove it again if it was not there before.
  if (madeRole) rmSync(join(here, 'roles', 'hours'), { recursive: true, force: true });
  if (restore) restore();
  cleanup(CHALLENGE);
}

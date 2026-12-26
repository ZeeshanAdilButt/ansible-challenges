// Challenge 13, part 2: a new server baseline.
// Run: node challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/baseline.yml in place of your baseline.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { controlExec, execIn, fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { count, linesOn, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 13, part 2: a new server baseline');
const step = stepper(rec);
const CHALLENGE = 13;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline';
const INV = `${PART}/inventory.ini`;
const BASELINE = `${PART}/baseline.yml`;
const WEB = ['web1', 'web2'];
const BAKERS = ['rosa', 'kofi'];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// The pieces each pass of the task adds, in order, and the TODO that asks for it.
const PIECES = [
  [/(ansible\.builtin\.)?group:/, 'TODO 1: a group task for bakers'],
  [/(ansible\.builtin\.)?user:/, 'TODO 1: a user task for rosa and kofi'],
  [/authorized_keys/, 'TODO 1: the authorized_keys task'],
  [/validate:.*visudo.*%s/, 'TODO 2: the sudo rule task with validate: /usr/sbin/visudo -cf %s'],
  [/validate:.*sshd -t.*%s/, 'TODO 3: the PermitRootLogin task with validate: /usr/sbin/sshd -t -f %s'],
  [/(ansible\.builtin\.)?cron:/, 'TODO 4: the cron task named bakery cleanup'],
  [/(ansible\.builtin\.)?unarchive:/, 'TODO 4: the unarchive task for files/site.tar.gz'],
];

const sh = (host, command) => execIn(host, ['sh', '-c', command]);
// A real key login as the baker, from the control container. The private key is copied to /tmp first with mode 600,
// because ssh refuses a key file that others can read (a folder shared from Windows looks open to everyone).
function keyLogin(user, host) {
  const tmp = `/tmp/anp-c13-${user}`;
  const r = controlExec(['sh', '-c', `install -m 600 ${PART}/keys/${user} ${tmp} && ssh -n -i ${tmp} -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ControlPath=none -o ConnectTimeout=10 ${user}@${host} id -nG; rc=$?; rm -f ${tmp}; exit $rc`]);
  return r.code === 0 && r.stdout.split(/\s+/).includes('bakers');
}

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const text = readFileSync(join(here, 'baseline.yml'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const missing = PIECES.find(([re]) => !re.test(text));
  if (missing) throw new Error(`baseline.yml has no ${missing[1].replace(/^TODO \d: /, '')} yet. ${missing[1].split(':')[0]} in baseline.yml says how. Add it and run this again.`);

  // Step 0: a known start. Two new web servers.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: what the checklist starts from: keys and archive on the control node, cron and the script on the servers.
  const prep = step(['ansible-playbook', '-i', INV, `${PART}/prepare.yml`], 'prepare.yml made the two practice key pairs and files/site.tar.gz in the part folder (if they were missing), and put the cron package and /usr/local/bin/bakery-clean on web1 and web2.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 2: your baseline, twice.
  const syntax = ansible(['ansible-playbook', '-i', INV, BASELINE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`baseline.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', '-i', INV, BASELINE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run on new servers: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2.`;
  });
  if (first.code !== 0) throw new Error('baseline.yml failed. Read the output above, fix it and run this again.');
  const second = step(['ansible-playbook', '-i', INV, BASELINE], (r) => `Second run: changed=${total(parseRecap(r.stdout), 'changed')} over both hosts, failed=${total(parseRecap(r.stdout), 'failed')}.`);

  // Step 3: read each line of the checklist back from the servers.
  step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.command', '-a', "stat -c '%U %a' /home/rosa/.ssh /home/rosa/.ssh/authorized_keys"], 'rosa owns her .ssh folder (700) and her key file (600). If it says root, sshd would not read the file as rosa.');
  step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.command', '-a', "su - rosa -c 'sudo -n /usr/local/bin/bakery-clean'"], 'rosa runs the cleanup as root through the rule: rc=0 on both hosts.');
  const sshdT = step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.shell', '-a', '/usr/sbin/sshd -T | grep permitrootlogin'], 'sshd -T reads the files as the next sshd start would. (The fleet image also sets PermitRootLogin no in /etc/ssh/sshd_config.d/10-anp.conf, so this line said no before your task too; the facts read sshd_config itself.)');
  step(['ansible', '-i', INV, 'web', '-b', '-m', 'ansible.builtin.command', '-a', 'crontab -l'], 'root\'s crontab holds the job under the comment "#Ansible: bakery cleanup".');
  step(['ansible', '-i', INV, 'web', '-m', 'ansible.builtin.command', '-a', 'ls /srv/site'], 'The site is unpacked: index.html and menu.html, and no archive.');
  const ping = step(['ansible', '-i', INV, 'web', '-m', 'ansible.builtin.ping'], (r) => `Ansible still logs in to ${countLines(r.stdout, /\| SUCCESS/)} of 2 hosts as its own user.`);

  const host = {};
  for (const h of WEB) {
    const members = (readOn(h, '/etc/group') ?? '').split('\n').find((l) => l.startsWith('bakers:'))?.split(':')[3] ?? '';
    const modes = BAKERS.map((u) => sh(h, `stat -c '%U:%G:%a' /home/${u}/.ssh /home/${u}/.ssh/authorized_keys | tr '\\n' ' '`).stdout.trim()).join('|');
    const keys = BAKERS.map((u) => linesOn(h, `/home/${u}/.ssh/authorized_keys`) ?? []);
    const shells = BAKERS.map((u) => (readOn(h, '/etc/passwd') ?? '').split('\n').find((l) => l.startsWith(`${u}:`))?.split(':')[6] ?? '(missing)');
    const cron = (sh(h, 'crontab -l -u root').stdout ?? '').split('\n');
    const mark = cron.indexOf('#Ansible: bakery cleanup');
    host[h] = {
      members: members.split(',').filter(Boolean).sort().join(','),
      shells: [...new Set(shells)].join(','),
      modes,
      keyLines: keys.map((k) => k.length).join(','),
      privateKey: keys.some((k) => k.some((l) => /PRIVATE KEY/.test(l))),
      logins: BAKERS.filter((u) => keyLogin(u, h)).length,
      sudoClean: execIn(h, ['su', '-', 'rosa', '-c', 'sudo -n /usr/local/bin/bakery-clean']).code === 0,
      sudoTrue: execIn(h, ['su', '-', 'rosa', '-c', 'sudo -n /bin/true']).code === 0,
      sudoers: (readOn(h, '/etc/sudoers.d/bakers') ?? '(missing)').trim(),
      sudoersMode: sh(h, "stat -c '%U:%G:%a' /etc/sudoers.d/bakers").stdout.trim(),
      permitLines: (linesOn(h, '/etc/ssh/sshd_config') ?? []).filter((l) => /^\s*PermitRootLogin\b/.test(l)),
      cronLine: mark >= 0 ? cron[mark + 1] : '(missing)',
      cronCount: cron.filter((l) => l.includes('bakery-clean') && !l.startsWith('#')).length,
      site: (sh(h, 'ls /srv/site').stdout ?? '').split(/\s+/).filter(Boolean).sort().join(','),
    };
  }

  const facts = {
    'c13.p2.used_reference': reference,
    'c13.p2.playbook_file': BASELINE,
    'c13.p2.reset_s': round(resetS, 1),
    'c13.p2.first_changed_web1': count(parseRecap(first.stdout), 'web1', 'changed'),
    'c13.p2.second_changed': total(parseRecap(second.stdout), 'changed'),
    'c13.p2.second_failed': total(parseRecap(second.stdout), 'failed') + total(parseRecap(second.stdout), 'unreachable'),
    'c13.p2.ansible_logs_in': countLines(ping.stdout, /\| SUCCESS/),
    'c13.p2.sshd_t_no': countLines(sshdT.stdout, /^permitrootlogin no$/),
  };
  for (const h of WEB) {
    const x = host[h];
    Object.assign(facts, {
      [`c13.p2.bakers_${h}`]: x.members,
      [`c13.p2.shells_${h}`]: x.shells,
      [`c13.p2.ssh_modes_${h}`]: x.modes,
      [`c13.p2.key_lines_${h}`]: x.keyLines,
      [`c13.p2.private_key_copied_${h}`]: x.privateKey,
      [`c13.p2.key_logins_${h}`]: x.logins,
      [`c13.p2.sudo_clean_ok_${h}`]: x.sudoClean,
      [`c13.p2.sudo_true_ok_${h}`]: x.sudoTrue,
      [`c13.p2.sudoers_${h}`]: x.sudoers,
      [`c13.p2.sudoers_mode_${h}`]: x.sudoersMode,
      [`c13.p2.permit_lines_${h}`]: x.permitLines.length,
      [`c13.p2.permit_value_${h}`]: x.permitLines.join('|') || '(none)',
      [`c13.p2.cron_line_${h}`]: x.cronLine ?? '(missing)',
      [`c13.p2.cron_count_${h}`]: x.cronCount,
      [`c13.p2.site_${h}`]: x.site,
    });
  }
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }
  rec.step('(docker exec on web1 and web2, and ssh as rosa and kofi from the control container)', WEB.map((h) => `${h}: bakers=${host[h].members} logins=${host[h].logins}/2 sudo cleanup=${host[h].sudoClean} sudo /bin/true=${host[h].sudoTrue} PermitRootLogin lines=${host[h].permitLines.length} cron="${host[h].cronLine}" site=${host[h].site}`).join('\n'), 'What run.mjs read on each server and saved as facts.');

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/baseline.yml as baseline.yml' : ''}`);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Baseline checks that passed per web host, and changes in the second run',
        unit: 'count',
        bars: [
          ...WEB.map((h) => ({ label: `${h}: key logins`, value: host[h].logins })),
          ...WEB.map((h) => ({ label: `${h}: PermitRootLogin lines`, value: host[h].permitLines.length })),
          ...WEB.map((h) => ({ label: `${h}: cleanup jobs`, value: host[h].cronCount })),
          { label: 'second run: changed', value: facts['c13.p2.second_changed'] },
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

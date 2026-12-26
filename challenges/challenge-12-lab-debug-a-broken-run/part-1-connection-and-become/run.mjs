// Challenge 12, part 1: fix the connection and become.
// Run: node challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with the files in reference/ in place of yours (for maintainers; your files are put back afterwards).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { execIn, fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible, countLines } from '../../../toolkit/ansible.mjs';
import { count, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 12, part 1: fix the connection and become');
const step = stepper(rec);
const CHALLENGE = 12;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become';
const INV = `${PART}/inventory.ini`;
const BECOME = `${PART}/become.yml`;
const WEB = ['web1', 'web2'];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const code = (text) => text.split(/\r?\n/).filter((l) => l.trim() && !/^\s*[#;]/.test(l));
const hostLine = (lines, host) => lines.find((l) => l.trim().split(/\s+/)[0] === host) ?? '';

// What is still wrong in your files, or null.
function stillWrong() {
  const inv = code(readFileSync(join(here, 'inventory.ini'), 'utf8'));
  if (/ansible_user\s*=/.test(hostLine(inv, 'web1'))) return 'TODO 1: the web1 line in inventory.ini still sets ansible_user. Remove it: the [web:vars] section names the user with your key.';
  if (!/ansible_port\s*=\s*2222\b/.test(hostLine(inv, 'web2'))) return 'TODO 2: the web2 line in inventory.ini needs ansible_port=2222 (key=value, no colon).';
  const hv = join(here, 'host_vars', 'web2.yml');
  if (!existsSync(hv) || !/^ansible_become_password:\s*\S+/m.test(readFileSync(hv, 'utf8'))) return 'TODO 3: create host_vars/web2.yml with ansible_become_password: lab.';
  if (!/^\s+become:\s*(true|yes)\s*$/m.test(code(readFileSync(join(here, 'become.yml'), 'utf8')).join('\n'))) return 'TODO 4: become.yml needs become: true and a task that writes /root/become-ok.';
  return null;
}

// The hosts that printed root for an ad hoc whoami: { web1: 'root', ... }.
function whoami(text) {
  const out = {};
  for (const m of String(text).matchAll(/^(\S+) \| CHANGED \| rc=0 >>\n(\S+)/gm)) out[m[1]] = m[2];
  return out;
}
const hostVars = (host) => {
  const r = ansible(['ansible-inventory', '-i', INV, '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return {};
  }
};

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const wrong = stillWrong();
  if (wrong) throw new Error(`${wrong} Then run this again.`);

  // Step 0: a known start, then the faults on web2: port 2222 and a sudo rule that wants a password.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);
  const prep = step(['ansible-playbook', `${PART}/prepare.yml`], 'prepare.yml gives the user ansible on web2 the password lab, makes sudo ask for it, and moves SSH on web2 to port 2222.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above, then run: node toolkit/fleet.mjs reset');

  // Step 1: both servers answer through your inventory.
  const ping = step(['ansible', 'all', '-i', INV, '-m', 'ping'], (r) => `${countLines(r.stdout, /\| SUCCESS/)} of 2 servers answer: web1 as the user with your key, web2 on port 2222.`);

  // Step 2: what Ansible will use for each server.
  const vars = Object.fromEntries(WEB.map((h) => [h, hostVars(h)]));
  rec.step(`node toolkit/ansible.mjs ansible-inventory -i ${INV} --host web2`, JSON.stringify({ ...vars.web2, ansible_become_password: vars.web2.ansible_become_password === undefined ? undefined : '(hidden here)' }, null, 4), `web2: port ${vars.web2.ansible_port}, user ${vars.web2.ansible_user}, a sudo password from host_vars/web2.yml. web1: user ${vars.web1.ansible_user}, ${vars.web1.ansible_become_password === undefined ? 'no sudo password' : 'a sudo password (it should have none)'}.`);

  // Step 3: root on web2, then the proof playbook twice.
  const root2 = step(['ansible', 'web2', '-i', INV, '-b', '-m', 'ansible.builtin.command', '-a', 'whoami'], (r) => `become on web2 makes you ${whoami(r.stdout).web2 ?? 'nobody (it failed)'}.`);
  const syntax = ansible(['ansible-playbook', '-i', INV, BECOME, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`become.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', '-i', INV, BECOME], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2.`;
  });
  if (first.code !== 0) throw new Error('become.yml failed. Read the output above, fix it and run this again.');
  const second = step(['ansible-playbook', '-i', INV, BECOME], (r) => `Second run: changed=${total(parseRecap(r.stdout), 'changed')} over both servers.`);
  const rootAll = step(['ansible', 'all', '-i', INV, '-b', '-m', 'ansible.builtin.command', '-a', 'whoami'], (r) => `${Object.values(whoami(r.stdout)).filter((u) => u === 'root').length} of 2 servers print root.`);

  // Step 4: the proof on the servers, and the sudo rule on web2, read with docker exec.
  const proof = Object.fromEntries(WEB.map((h) => {
    const owner = execIn(h, ['stat', '-c', '%U', '/root/become-ok']);
    return [h, owner.code === 0 ? `${owner.stdout.trim()} ${(readOn(h, '/root/become-ok') ?? '').trim()}` : '(missing)'];
  }));
  const sudoRule = readOn('web2', '/etc/sudoers.d/ansible') ?? '';

  const firstRows = parseRecap(first.stdout);
  const secondRows = parseRecap(second.stdout);
  const facts = {
    'c12.p1.used_reference': reference,
    'c12.p1.inventory_file': INV,
    'c12.p1.reset_s': round(resetS, 1),
    'c12.p1.ping_success': countLines(ping.stdout, /\| SUCCESS/),
    'c12.p1.web1_user': vars.web1.ansible_user ?? '(none)',
    'c12.p1.web2_port': vars.web2.ansible_port ?? 22,
    'c12.p1.web1_become_password': vars.web1.ansible_become_password !== undefined,
    'c12.p1.web2_become_password': vars.web2.ansible_become_password !== undefined,
    'c12.p1.whoami_web2': whoami(root2.stdout).web2 ?? '(failed)',
    'c12.p1.first_changed_web1': count(firstRows, 'web1', 'changed'),
    'c12.p1.first_changed_web2': count(firstRows, 'web2', 'changed'),
    'c12.p1.second_changed': total(secondRows, 'changed'),
    'c12.p1.second_failed': total(secondRows, 'failed') + total(secondRows, 'unreachable'),
    'c12.p1.whoami_root_hosts': Object.values(whoami(rootAll.stdout)).filter((u) => u === 'root').length,
    'c12.p1.become_ok_web1': proof.web1,
    'c12.p1.become_ok_web2': proof.web2,
    'c12.p1.web2_sudo_asks': sudoRule.trim() !== '' && !/NOPASSWD/.test(sudoRule),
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
        title: 'Servers that answer, become root, and tasks changed per run',
        unit: 'count',
        bars: [
          { label: 'servers that answer a ping', value: facts['c12.p1.ping_success'] },
          { label: 'servers where become gives root', value: facts['c12.p1.whoami_root_hosts'] },
          { label: 'changed, first run (both)', value: Math.max(0, total(firstRows, 'changed')) },
          { label: 'changed, second run (both)', value: facts['c12.p1.second_changed'] },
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

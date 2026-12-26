// Challenge 13, part 2 test.
// Run: node --test challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/test.mjs
// It fails until you have written baseline.yml and run run.mjs once. That is on purpose.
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
const PART = 'challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline';
const hint = `Run: node ${PART}/run.mjs`;
const WEB = ['web1', 'web2'];
// A maintainer run with --reference is checked against reference/baseline.yml.
const code = () => readFileSync(partFile(here, 'baseline.yml', 'c13.p2'), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

test('baseline.yml has the group, the users and the keys (TODO 1)', () => {
  const t = code();
  assert.match(t, /(ansible\.builtin\.)?group:/, 'TODO 1: baseline.yml needs a group task for bakers.');
  assert.match(t, /(ansible\.builtin\.)?user:/, 'TODO 1: baseline.yml needs a user task for rosa and kofi.');
  assert.match(t, /append:\s*true/, 'TODO 1: the user task needs append: true, so a user keeps the groups it has.');
  assert.match(t, /authorized_keys/, 'TODO 1: baseline.yml needs a task that writes authorized_keys.');
  assert.match(t, /\.pub/, 'TODO 1: read the PUBLIC key (keys/<name>.pub), never the private half.');
});

test('the sudo rule and the sshd line are written through a checker (TODO 2 and 3)', () => {
  const t = code();
  assert.match(t, /sudoers\.d\/bakers/, 'TODO 2: write /etc/sudoers.d/bakers.');
  assert.match(t, /validate:\s*\S*visudo\s+-cf\s+%s/, 'TODO 2: the sudo task needs validate: /usr/sbin/visudo -cf %s');
  assert.match(t, /validate:\s*\S*sshd\s+-t\s+-f\s+%s/, 'TODO 3: the PermitRootLogin task needs validate: /usr/sbin/sshd -t -f %s');
  assert.match(t, /regexp:.*PermitRootLogin/, "TODO 3: the lineinfile task needs a regexp, for example '^#?PermitRootLogin', so the commented default is replaced and not kept next to your line.");
});

test('the cron job and the site (TODO 4)', () => {
  const t = code();
  assert.match(t, /(ansible\.builtin\.)?cron:/, 'TODO 4: add an ansible.builtin.cron task named bakery cleanup.');
  assert.match(t, /name:\s*["']?bakery cleanup/, 'TODO 4: the cron task must be named "bakery cleanup".');
  assert.match(t, /(ansible\.builtin\.)?unarchive:/, 'TODO 4: unpack files/site.tar.gz with ansible.builtin.unarchive.');
});

test('Ansible reads baseline.yml (live)', () => {
  const r = ansible(['ansible-playbook', '-i', `${PART}/inventory.ini`, getFact('c13.p2.playbook_file') ?? `${PART}/baseline.yml`, '--syntax-check']);
  assert.equal(r.code, 0, `baseline.yml is not valid, or the fleet is not running (node toolkit/fleet.mjs up):\n${r.stdout}`);
});

for (const h of WEB) {
  test(`${h}: bakers, keys and logins`, () => {
    assert.equal(getFact(`c13.p2.bakers_${h}`), 'kofi,rosa', `${h}: the group bakers should hold kofi and rosa. ${hint}`);
    assert.equal(getFact(`c13.p2.shells_${h}`), '/bin/bash', `${h}: rosa and kofi should have the shell /bin/bash. ${hint}`);
    assert.equal(getFact(`c13.p2.ssh_modes_${h}`), 'rosa:rosa:700 rosa:rosa:600|kofi:kofi:700 kofi:kofi:600', `${h}: each baker must own .ssh (700) and authorized_keys (600). If root owns them, add owner and group. ${hint}`);
    assert.equal(getFact(`c13.p2.key_lines_${h}`), '1,1', `${h}: each authorized_keys should hold exactly one line. ${hint}`);
    assert.equal(getFact(`c13.p2.private_key_copied_${h}`), false, `${h}: an authorized_keys holds a PRIVATE key. Use the .pub file, and treat that key pair as spent (delete keys/ and run prepare.yml again). ${hint}`);
    assert.equal(getFact(`c13.p2.key_logins_${h}`), 2, `${h}: rosa and kofi should both log in with their keys. ${hint}`);
  });

  test(`${h}: the sudo rule lets bakers run the cleanup and nothing else`, () => {
    assert.equal(getFact(`c13.p2.sudoers_${h}`), '%bakers ALL=(root) NOPASSWD: /usr/local/bin/bakery-clean', `${h}: /etc/sudoers.d/bakers should hold the one rule. ${hint}`);
    assert.equal(getFact(`c13.p2.sudoers_mode_${h}`), 'root:root:440', `${h}: /etc/sudoers.d/bakers should be root:root with mode 0440. ${hint}`);
    assert.equal(getFact(`c13.p2.sudo_clean_ok_${h}`), true, `${h}: rosa should run sudo -n /usr/local/bin/bakery-clean. ${hint}`);
    assert.equal(getFact(`c13.p2.sudo_true_ok_${h}`), false, `${h}: rosa can run sudo -n /bin/true, so the rule is too wide. Name only /usr/local/bin/bakery-clean. ${hint}`);
  });

  test(`${h}: one PermitRootLogin line, the cron job once, the site unpacked`, () => {
    assert.equal(getFact(`c13.p2.permit_lines_${h}`), 1, `${h}: /etc/ssh/sshd_config should hold one PermitRootLogin line. ${hint}`);
    assert.equal(getFact(`c13.p2.permit_value_${h}`), 'PermitRootLogin no', `${h}: the line should be PermitRootLogin no. ${hint}`);
    assert.equal(getFact(`c13.p2.cron_line_${h}`), '0 3 * * * /usr/local/bin/bakery-clean', `${h}: the line after "#Ansible: bakery cleanup" should be 0 3 * * * /usr/local/bin/bakery-clean. If it runs every hour, add hour: "3". ${hint}`);
    assert.equal(getFact(`c13.p2.cron_count_${h}`), 1, `${h}: the cleanup should be in root's crontab once. ${hint}`);
    assert.equal(getFact(`c13.p2.site_${h}`), 'index.html,menu.html', `${h}: /srv/site should hold index.html and menu.html, and not the archive. ${hint}`);
  });
}

test('Ansible still logs in, and a further run reports changed=0', () => {
  assert.equal(getFact('c13.p2.ansible_logs_in'), 2, `Ansible should still log in to both servers as its own user. ${hint}`);
  assert.equal(getFact('c13.p2.second_changed'), 0, `The second run of baseline.yml should report changed=0. ${hint}`);
  assert.equal(getFact('c13.p2.second_failed'), 0, `The second run should have no failed or unreachable host. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(13), { containers: 0, networks: 0, volumes: 0 });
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

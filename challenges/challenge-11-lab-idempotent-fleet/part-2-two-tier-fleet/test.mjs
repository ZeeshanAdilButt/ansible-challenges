// Challenge 11, part 2 test.
// Run: node --test challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/test.mjs
// It fails until you have written your files and run run.mjs once. That is on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { leftovers } from '../../../toolkit/docker.js';
import { getFact } from '../../../toolkit/facts.js';
import { fleetRunning } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { parseRecap, partFile } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet';
const hint = `Run: node ${PART}/run.mjs`;
// A maintainer run with --reference is checked against the files in reference/.
const file = (rel) => partFile(here, rel, 'c11.p2');
const repoPath = (abs) => relative(root, abs).split(sep).join('/');

test('your files are all there', () => {
  for (const rel of ['inventory.ini', 'group_vars/web.yml', 'group_vars/db.yml', 'host_vars/web2.yml', 'templates/app.conf.j2', 'templates/db.conf.j2']) {
    assert.ok(existsSync(file(rel)), `${rel} is missing. Write it in ${PART}/ (the TODO lines in site.yml list every file).`);
  }
});

test('inventory.ini: shop holds web (web1, web2) and db (db1), and no values', () => {
  const r = ansible(['ansible-inventory', '-i', repoPath(file('inventory.ini')), '--list'], { merge: false });
  assert.equal(r.code, 0, `ansible-inventory could not read inventory.ini. Is the fleet running? node toolkit/fleet.mjs up\n${r.stderr}`);
  const inv = JSON.parse(r.stdout);
  assert.deepEqual([...(inv.shop?.children ?? [])].sort(), ['db', 'web'], 'The group shop should have the children web and db. Write the header [shop:children].');
  assert.deepEqual([...(inv.web?.hosts ?? [])].sort(), ['web1', 'web2'], 'The group web should hold web1 and web2.');
  assert.deepEqual([...(inv.db?.hosts ?? [])].sort(), ['db1'], 'The group db should hold db1.');
  const values = readFileSync(file('inventory.ini'), 'utf8').split(/\r?\n/).filter((l) => l.trim() && !/^\s*[#;]/.test(l) && l.includes('='));
  assert.equal(values.length, 0, 'inventory.ini should hold no values. Put them in group_vars and host_vars.');
});

test('the three values come from group_vars and host_vars', () => {
  assert.equal(getFact('c11.p2.web1_shop_port'), 8080, `ansible-inventory --host web1 should show shop_port 8080 (group_vars/web.yml). ${hint}`);
  assert.equal(getFact('c11.p2.web2_shop_port'), 8081, `ansible-inventory --host web2 should show shop_port 8081 (host_vars/web2.yml). ${hint}`);
  assert.equal(getFact('c11.p2.db1_db_port'), 5432, `ansible-inventory --host db1 should show db_port 5432 (group_vars/db.yml). ${hint}`);
  assert.equal(getFact('c11.p2.ping_success'), 3, `ansible shop -m ping should print SUCCESS for all three servers. ${hint}`);
});

test('the templates type no server name', () => {
  const text = ['templates/app.conf.j2', 'templates/db.conf.j2'].map((f) => readFileSync(file(f), 'utf8')).join('\n');
  assert.doesNotMatch(text, /\b(web1|web2|db1)\b/, 'A template types a server name. Use inventory_hostname, groups[\'db\'][0] and a loop over groups[\'web\'].');
});

test('each web host has its app.conf, db1 has db.conf, and no file is on the wrong tier', () => {
  assert.equal(getFact('c11.p2.app_conf_web1'), 'host = web1|port = 8080|db_host = db1', `/etc/shop/app.conf on web1 should hold host = web1, port = 8080, db_host = db1. ${hint}`);
  assert.equal(getFact('c11.p2.app_conf_web2'), 'host = web2|port = 8081|db_host = db1', `/etc/shop/app.conf on web2 should hold host = web2, port = 8081, db_host = db1. ${hint}`);
  assert.equal(getFact('c11.p2.db_conf_db1'), 'port = 5432|allow = web1|allow = web2', `/etc/shop/db.conf on db1 should hold port = 5432 and the two allow lines. ${hint}`);
  assert.equal(getFact('c11.p2.db_allow_lines'), 2, `db.conf should have exactly two allow lines. ${hint}`);
  assert.equal(getFact('c11.p2.wrong_tier_files'), 0, `No web host may have db.conf and db1 may not have app.conf. Check the hosts: line of each play. ${hint}`);
});

test('second-run.txt holds a recap with changed=0 for web1, web2 and db1', () => {
  const saved = join(here, 'second-run.txt');
  assert.ok(existsSync(saved), `second-run.txt is missing. ${hint}`);
  const rows = parseRecap(readFileSync(saved, 'utf8'));
  for (const h of ['web1', 'web2', 'db1']) {
    assert.ok(rows[h], `second-run.txt has no recap line for ${h}. ${hint}`);
    assert.equal(rows[h].changed, 0, `second-run.txt shows changed=${rows[h].changed} for ${h}. A task still changes something on every run.`);
    assert.equal(rows[h].failed, 0, `second-run.txt shows failed=${rows[h].failed} for ${h}.`);
  }
  assert.equal(getFact('c11.p2.second_quiet_hosts'), 3, `The second run should report changed=0 and failed=0 for all three hosts. ${hint}`);
});

test('the fleet is running now', () => {
  const running = fleetRunning();
  for (const s of ['control', 'web1', 'web2', 'db1']) {
    assert.ok(running.includes(s), `${s} is not running. Start the fleet: node toolkit/fleet.mjs up`);
  }
});

test('nothing with the challenge label is left in Docker', () => {
  assert.deepEqual(leftovers(11), { containers: 0, networks: 0, volumes: 0 });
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

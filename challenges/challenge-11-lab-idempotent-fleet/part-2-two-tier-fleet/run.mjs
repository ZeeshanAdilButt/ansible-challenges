// Challenge 11, part 2: a two-tier fleet from one inventory.
// Run: node challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/run.mjs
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
import { count, existsOn, firstMissing, linesOn, parseRecap, stepper, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 11, part 2: a two-tier fleet from one inventory');
const step = stepper(rec);
const CHALLENGE = 11;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;
const HOSTS = ['web1', 'web2', 'db1'];
const FILES = ['inventory.ini', 'group_vars/web.yml', 'group_vars/db.yml', 'host_vars/web2.yml', 'templates/app.conf.j2', 'templates/db.conf.j2', 'site.yml'];

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const code = (text) => text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#') && !l.trim().startsWith(';'));
// The merged inventory values of one host, from ansible-inventory --host (JSON on stdout).
function hostVars(host) {
  const r = ansible(['ansible-inventory', '-i', INV, '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return {};
  }
}

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  // Your files must be there before anything else makes sense.
  const missing = firstMissing(here, FILES);
  if (missing) throw new Error(`${missing} is missing. Write it in the part folder (the TODO lines in site.yml list every file) and run this again.`);
  const invValues = code(readFileSync(join(here, 'inventory.ini'), 'utf8')).filter((l) => l.includes('=')).length;
  if (invValues > 0) throw new Error(`inventory.ini holds ${invValues} line(s) with "=". Keep the inventory a list of names: the values go in group_vars and host_vars.`);
  const templates = ['templates/app.conf.j2', 'templates/db.conf.j2'].map((f) => readFileSync(join(here, f), 'utf8')).join('\n');
  const typesNames = /\b(web1|web2|db1)\b/.test(templates);
  if (typesNames) throw new Error('A template types a server name (web1, web2 or db1). Read the names from inventory_hostname and groups instead.');

  // Step 0: a known start. Three new targets, no /etc/shop anywhere.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: the inventory as a tree, and the parent group in JSON.
  step(['ansible-inventory', '-i', INV, '--graph'], 'The tree: @shop holds @web and @db, and each host sits under its own group.');
  const list = ansible(['ansible-inventory', '-i', INV, '--list'], { merge: false });
  let inv = {};
  try {
    inv = JSON.parse(list.stdout);
  } catch {
    throw new Error(`ansible-inventory could not read inventory.ini:\n${list.stderr.trim()}`);
  }
  const children = [...(inv.shop?.children ?? [])].sort().join(',');

  // Step 2: one command reaches the whole shop through the parent group.
  const ping = step(['ansible', '-i', INV, 'shop', '-m', 'ping'], (r) => `${countLines(r.stdout, /\| SUCCESS/)} of 3 hosts answered through the group shop.`);

  // Step 3: what each host ends up with, from the inventory files only.
  const vars = Object.fromEntries(HOSTS.map((h) => [h, hostVars(h)]));
  rec.step(`node toolkit/ansible.mjs ansible-inventory -i ${INV} --host web2`, JSON.stringify(vars.web2, null, 4), `web2 gets shop_port ${vars.web2.shop_port} from host_vars/web2.yml, which beats group_vars/web.yml. web1 gets ${vars.web1.shop_port}, db1 gets db_port ${vars.db1.db_port}.`);

  // Step 4: your playbook on new servers, twice. The second run is saved in second-run.txt.
  const syntax = ansible(['ansible-playbook', '-i', INV, SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `First run: changed=${count(rows, 'web1', 'changed')} on web1, ${count(rows, 'web2', 'changed')} on web2, ${count(rows, 'db1', 'changed')} on db1. On new servers each host makes the folder and its file.`;
  });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix your files and run this again.');
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    return `Second run: ${HOSTS.filter((h) => count(rows, h, 'changed') === 0 && count(rows, h, 'failed') === 0).length} of 3 hosts report changed=0 and failed=0. This run is saved in second-run.txt.`;
  });
  writeFileSync(join(here, 'second-run.txt'), second.stdout);
  const firstRows = parseRecap(first.stdout);
  const secondRows = parseRecap(second.stdout);

  // Step 5: the files on the servers, with one ad hoc command (it fails where a file should not be), then with docker exec.
  step(['ansible', '-i', INV, 'shop', '-b', '-m', 'command', '-a', 'cat /etc/shop/app.conf /etc/shop/db.conf'], 'Each host prints the file it has, and an error for the one it should not have. Ansible marks those hosts as failed for this read, which is what you want to see.');
  const app = { web1: linesOn('web1', '/etc/shop/app.conf'), web2: linesOn('web2', '/etc/shop/app.conf') };
  const db = linesOn('db1', '/etc/shop/db.conf');
  const wrongTier = ['web1', 'web2'].filter((h) => existsOn(h, '/etc/shop/db.conf')).length + (existsOn('db1', '/etc/shop/app.conf') ? 1 : 0);
  const join_ = (lines) => (lines ?? ['(missing)']).join('|');

  const facts = {
    'c11.p2.used_reference': reference,
    'c11.p2.inventory_file': INV,
    'c11.p2.reset_s': round(resetS, 1),
    'c11.p2.shop_children': children,
    'c11.p2.ping_success': countLines(ping.stdout, /\| SUCCESS/),
    'c11.p2.inventory_values': invValues,
    'c11.p2.templates_type_names': typesNames,
    'c11.p2.web1_shop_port': vars.web1.shop_port ?? 0,
    'c11.p2.web2_shop_port': vars.web2.shop_port ?? 0,
    'c11.p2.db1_db_port': vars.db1.db_port ?? 0,
    'c11.p2.first_changed_web1': count(firstRows, 'web1', 'changed'),
    'c11.p2.first_changed_web2': count(firstRows, 'web2', 'changed'),
    'c11.p2.first_changed_db1': count(firstRows, 'db1', 'changed'),
    'c11.p2.second_quiet_hosts': HOSTS.filter((h) => count(secondRows, h, 'changed') === 0 && count(secondRows, h, 'failed') === 0).length,
    'c11.p2.app_conf_web1': join_(app.web1),
    'c11.p2.app_conf_web2': join_(app.web2),
    'c11.p2.db_conf_db1': join_(db),
    'c11.p2.db_allow_lines': (db ?? []).filter((l) => /^allow = /.test(l)).length,
    'c11.p2.wrong_tier_files': wrongTier,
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
        title: 'Tasks that reported changed per host, first and second run',
        unit: 'tasks',
        bars: [
          ...HOSTS.map((h) => ({ label: `${h}, first run`, value: Math.max(0, count(firstRows, h, 'changed')) })),
          ...HOSTS.map((h) => ({ label: `${h}, second run`, value: Math.max(0, count(secondRows, h, 'changed')) })),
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

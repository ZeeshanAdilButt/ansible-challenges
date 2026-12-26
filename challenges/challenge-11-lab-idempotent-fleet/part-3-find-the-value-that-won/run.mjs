// Challenge 11, part 3: find the value that won.
// Run: node challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/site.yml in place of your site.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { fleetReset } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { count, debugValues, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 11, part 3: find the value that won');
const step = stepper(rec);
const CHALLENGE = 11;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won';
const INV = `${PART}/inventory.ini`;
const SITE = `${PART}/site.yml`;

// The four places you must not change, and the value each one holds.
const PLACES = {
  'roles/bikeshop/defaults/main.yml': 8000,
  'group_vars/all.yml': 8010,
  'group_vars/web.yml': 8020,
  'host_vars/web2.yml': 8030,
};

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const code = (text) => text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const inventoryPort = (host) => {
  const r = ansible(['ansible-inventory', '-i', INV, '--host', host], { merge: false });
  try {
    return JSON.parse(r.stdout).shop_port;
  } catch {
    return undefined;
  }
};

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  // The places you must leave alone still hold their values.
  for (const [rel, port] of Object.entries(PLACES)) {
    if (!new RegExp(`^shop_port: ${port}\\s*$`, 'm').test(readFileSync(join(here, rel), 'utf8'))) {
      throw new Error(`${rel} should still hold shop_port: ${port}. Put the value back: the fix belongs in another place.`);
    }
  }
  const site = code(readFileSync(join(here, 'site.yml'), 'utf8'));
  const playSetsPort = /^\s+shop_port:/m.test(site);
  if (!/debug:/.test(site) || !/var:\s*shop_port\s*$/m.test(site)) {
    throw new Error('site.yml has no debug task with var: shop_port yet. TODO 1: add a tasks: key to the play with one ansible.builtin.debug task, then run this again.');
  }

  // Step 0: a known start. Two new web servers, no /etc/shop.
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  // Step 1: the inventory's view. It knows the role default, group_vars and host_vars, not the play.
  const invWeb1 = inventoryPort('web1');
  const invWeb2 = inventoryPort('web2');
  step(['ansible-inventory', '-i', INV, '--host', 'web2'], `The inventory says shop_port ${invWeb2} for web2: host_vars/web2.yml beats group_vars/web.yml (${invWeb1} for web1). The inventory cannot see the play's vars.`);

  const syntax = ansible(['ansible-playbook', '-i', INV, SITE, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`site.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 2: your playbook, twice, with no -e.
  const first = step(['ansible-playbook', '-i', INV, SITE], (r) => {
    const rows = parseRecap(r.stdout);
    const d = debugValues(r.stdout, 'shop_port');
    return `First run on new servers: changed=${count(rows, 'web1', 'changed')} on web1 and ${count(rows, 'web2', 'changed')} on web2 (the folder and the port file). The debug task printed ${d.web1} for web1 and ${d.web2} for web2.`;
  });
  if (first.code !== 0) throw new Error('The first run failed. Read the output above, fix site.yml and run this again.');
  const second = step(['ansible-playbook', '-i', INV, SITE], (r) => `Second run: changed=${total(parseRecap(r.stdout), 'changed')} over both hosts.`);

  // Step 3: check mode, the play's own view, with nothing left to change.
  const check = step(['ansible-playbook', '-i', INV, SITE, '--check'], (r) => {
    const d = debugValues(r.stdout, 'shop_port');
    return `Check mode changes nothing and still runs debug: ${d.web1} for web1, ${d.web2} for web2. Changes it would make: ${total(parseRecap(r.stdout), 'changed')}.`;
  });
  const seen = debugValues(check.stdout, 'shop_port');

  // Step 4: the files on the servers.
  const port = { web1: (readOn('web1', '/etc/shop/port.conf') ?? '(missing)').trim(), web2: (readOn('web2', '/etc/shop/port.conf') ?? '(missing)').trim() };
  step(['ansible', '-i', INV, 'web', '-m', 'command', '-a', 'cat /etc/shop/port.conf'], `web1 holds ${port.web1}, web2 holds ${port.web2}.`);

  const firstRows = parseRecap(first.stdout);
  const facts = {
    'c11.p3.used_reference': reference,
    'c11.p3.playbook_file': SITE,
    'c11.p3.reset_s': round(resetS, 1),
    'c11.p3.inventory_web1_port': invWeb1 ?? 0,
    'c11.p3.inventory_web2_port': invWeb2 ?? 0,
    'c11.p3.play_sets_port': playSetsPort,
    'c11.p3.places_kept': true,
    'c11.p3.debug_web1': seen.web1 ?? 0,
    'c11.p3.debug_web2': seen.web2 ?? 0,
    'c11.p3.first_changed_web1': count(firstRows, 'web1', 'changed'),
    'c11.p3.first_changed_web2': count(firstRows, 'web2', 'changed'),
    'c11.p3.second_changed': total(parseRecap(second.stdout), 'changed'),
    'c11.p3.check_changed': total(parseRecap(check.stdout), 'changed'),
    'c11.p3.port_web1': port.web1,
    'c11.p3.port_web2': port.web2,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/site.yml as site.yml' : ''}`);
    const num = (v) => (typeof v === 'number' ? v : 0);
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'shop_port on web2 in each place, and the value the play used',
        unit: 'port',
        bars: [
          ...Object.entries(PLACES).map(([rel, value]) => ({ label: rel, value })),
          { label: 'debug on web2 (the winner)', value: num(seen.web2) },
          { label: 'debug on web1', value: num(seen.web1) },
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

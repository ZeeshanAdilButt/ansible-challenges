// Challenge 14, part 1: a rolling update with serial and handlers.
// Run: node challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/run.mjs
// Add --record to also write results.md and chart.svg next to this file.
// Add --reference to run with reference/rollout.yml in place of your rollout.yml (for maintainers; your file is put back afterwards).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertDocker, cleanup, leftovers } from '../../../toolkit/docker.js';
import { setFact } from '../../../toolkit/facts.js';
import { Recorder } from '../../../toolkit/record.js';
import { barsSvg } from '../../../toolkit/bars.js';
import { round } from '../../../toolkit/stats.js';
import { containerName, execIn, fleetReset, fleetRunning, fleetUp, ROLLOUT_HOSTS } from '../../../toolkit/fleet.mjs';
import { ansible } from '../../../toolkit/ansible.mjs';
import { existsOn, linesOn, parseRecap, readOn, stepper, total, useReference } from '../lab.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes('--record');
const reference = process.argv.includes('--reference');
const rec = new Recorder('Challenge 14, part 1: a rolling update with serial and handlers');
const step = stepper(rec);
const CHALLENGE = 14;

// The folder of this part, as the control container sees it (the repository is mounted at /work).
const PART = 'challenges/challenge-14-lab-roll-it-out/part-1-rolling-update';
const INV = 'inventory/rollout.ini';
const ROLLOUT = `${PART}/rollout.yml`;
const WEB = ['web1', 'web2', 'web3', 'web4', 'web5', 'web6'];
const POOL = '/etc/lb/pool';

let engine;
try {
  engine = assertDocker();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// What is still missing in the playbook text (comment lines left out).
function missingPieces(text) {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const missing = [];
  if (!/^\s*serial:\s*1\s*$/m.test(code)) missing.push('TODO 1: serial: 1');
  if ((code.match(/^\s*delegate_to:\s*db1\s*$/gm) ?? []).length < 2) missing.push('TODO 2 and 4: two pool tasks with delegate_to: db1');
  if (!/^\s*notify:/m.test(code) || !/^\s*handlers:/m.test(code)) missing.push('TODO 3: a handlers: section and a notify:');
  if (!/flush_handlers/.test(code)) missing.push('TODO 3: meta: flush_handlers');
  if (!/shop-health/.test(code)) missing.push('TODO 4: the health check');
  if (!/^\s*max_fail_percentage:\s*0\s*$/m.test(code)) missing.push('TODO 5: max_fail_percentage: 0');
  if (!/^\s*check_mode:\s*true\s*$/m.test(code) || !/when:\s*config_check is changed/.test(code)) missing.push('TODO 6: the check_mode task and when: config_check is changed on the drain');
  return missing;
}

// The state of every web host and the pool, read with docker exec.
function state() {
  const hosts = {};
  for (const h of WEB) {
    hosts[h] = {
      config: (readOn(h, '/etc/shop/app.conf') ?? '').trim(),
      running: (readOn(h, '/var/lib/shop/running') ?? '').trim(),
      restarts: (linesOn(h, '/var/log/shop/restart.log') ?? []).length,
      ownPool: existsOn(h, POOL),
    };
  }
  return { hosts, pool: linesOn('db1', POOL) ?? [] };
}
const isOn = (s, h, v) => s.hosts[h].config === `version=${v}` && s.hosts[h].running === String(v);
const recapHosts = (text) => Object.keys(parseRecap(text)).sort().join(',');

let restore = null;
try {
  cleanup(CHALLENGE);
  if (reference) restore = useReference(here);

  const missing = missingPieces(readFileSync(join(here, 'rollout.yml'), 'utf8'));
  if (missing.length) throw new Error(`rollout.yml is not finished yet. Missing: ${missing.join('; ')}. Open it, read the TODO lines, and run this again.`);

  // Step 0: the rollout fleet (web1 to web6 and db1), made new.
  if (!ROLLOUT_HOSTS.every((h) => fleetRunning().includes(h))) await fleetUp({ rollout: true });
  const resetS = await fleetReset();
  console.log(`Fleet ready in ${round(resetS, 1)} s`);

  const syntax = ansible(['ansible-playbook', '-i', INV, ROLLOUT, '--syntax-check']);
  if (syntax.code !== 0) throw new Error(`rollout.yml is not a valid playbook yet. Ansible says:\n${syntax.stdout.trim()}`);

  // Step 1: the shop on version 1, an empty seat map on web2, the pool on db1.
  const prep = step(['ansible-playbook', '-i', INV, `${PART}/prepare.yml`], 'Six web hosts on version 1, web2 with an empty seat map, and the pool on db1 listing web1 to web6.');
  if (prep.code !== 0) throw new Error('prepare.yml failed. Read the output above.');

  // Step 2: the rollout. It must stop at web2.
  const stop = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => `Exit code ${r.code}. The recap lists ${recapHosts(r.stdout) || 'no host'}: the hosts after web2 were never reached.`);
  const afterStop = state();
  rec.step(`node toolkit/ansible.mjs ansible db1 -i ${INV} -m ansible.builtin.command -a 'cat ${POOL}'`, afterStop.pool.join('\n'), `The pool after the stop: web2 is out, the other five are in. web3 is on ${afterStop.hosts.web3.config}.`);

  // Step 3: repair web2 from its backup, then the same rollout again.
  step(['ansible', 'web2', '-i', INV, '-b', '-m', 'ansible.builtin.copy', '-a', 'src=/srv/shop/seats.db.bak dest=/srv/shop/seats.db remote_src=true'], 'The cause is fixed on web2: its seat map is the backup again.');
  const web2Repaired = execIn('web2', ['sh', '-c', '[ -s /srv/shop/seats.db ] && cmp -s /srv/shop/seats.db /srv/shop/seats.db.bak']).code === 0;
  const finish = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => `Exit code ${r.code}. web1 and web2 already had version 2 and are not restarted again; web2 passes its check and goes back. web3 to web6 get the whole update.`);
  const afterFinish = state();

  // Step 4: a run with nothing to do.
  const quiet = step(['ansible-playbook', '-i', INV, ROLLOUT], (r) => `A run with nothing to do: changed=${total(parseRecap(r.stdout), 'changed')} over the six hosts.`);
  const afterQuiet = state();

  // Step 5: a host left out of the pool goes back on the next run.
  execIn('db1', ['sed', '-i', '/^web4$/d', POOL]);
  rec.step(`docker exec ${containerName('db1')} sed -i '/^web4$/d' ${POOL}`, (linesOn('db1', POOL) ?? []).join('\n'), 'web4 is taken out of the pool by hand, as if a rollout had stopped between the drain and the return.');
  const back = step(['ansible-playbook', '-i', INV, ROLLOUT], 'The return task has no when, so web4 goes back although its config did not change.');
  const afterBack = state();

  const pool = afterBack.pool;
  const facts = {
    'c14.p1.used_reference': reference,
    'c14.p1.playbook_file': ROLLOUT,
    'c14.p1.reset_s': round(resetS, 1),
    'c14.p1.stop_exit_code': stop.code,
    'c14.p1.stop_recap_hosts': recapHosts(stop.stdout),
    'c14.p1.stop_web1_v2_in_pool': isOn(afterStop, 'web1', 2) && afterStop.pool.includes('web1'),
    'c14.p1.stop_web2_config': afterStop.hosts.web2.config,
    'c14.p1.stop_web2_out_of_pool': !afterStop.pool.includes('web2'),
    'c14.p1.stop_untouched': ['web3', 'web4', 'web5', 'web6'].filter((h) => isOn(afterStop, h, 1) && afterStop.hosts[h].restarts === 0 && afterStop.pool.includes(h)).length,
    'c14.p1.stop_health_message': /FAIL: seat map \/srv\/shop\/seats\.db is empty/.test(stop.stdout),
    'c14.p1.web2_repaired': web2Repaired,
    'c14.p1.finish_exit_code': finish.code,
    'c14.p1.finish_on_v2': WEB.filter((h) => isOn(afterFinish, h, 2)).length,
    'c14.p1.quiet_changed': total(parseRecap(quiet.stdout), 'changed'),
    'c14.p1.quiet_failed': total(parseRecap(quiet.stdout), 'failed'),
    'c14.p1.quiet_pool_same': afterQuiet.pool.join(',') === afterFinish.pool.join(','),
    'c14.p1.back_in_pool': pool.includes('web4') && back.code === 0,
    'c14.p1.pool_hosts': [...pool].sort().join(','),
    'c14.p1.pool_lines': pool.length,
    'c14.p1.restarts_each': WEB.map((h) => afterBack.hosts[h].restarts).join(','),
    'c14.p1.pool_files_on_web': WEB.filter((h) => afterBack.hosts[h].ownPool).length,
  };
  for (const [k, v] of Object.entries(facts)) {
    if (v === undefined || v === -1) throw new Error(`Could not read the value for ${k}. Look at the output above.`);
    setFact(k, v);
  }

  const left = leftovers(CHALLENGE);
  if (left.containers + left.networks + left.volumes !== 0) throw new Error('objects with our label are left over');

  if (record) {
    rec.write(join(here, 'results.md'), `${process.platform}, Docker Engine ${engine}, Node ${process.versions.node}${reference ? '. The maintainer run used reference/rollout.yml as rollout.yml' : ''}`);
    const onV2 = (s) => WEB.filter((h) => isOn(s, h, 2)).length;
    writeFileSync(
      join(here, 'chart.svg'),
      barsSvg({
        title: 'Web hosts on version 2 and in the pool, after each run',
        unit: 'hosts',
        bars: [
          { label: 'stopped at web2: on version 2', value: onV2(afterStop) },
          { label: 'stopped at web2: in the pool', value: afterStop.pool.length },
          { label: 'after the repair: on version 2', value: onV2(afterFinish) },
          { label: 'after the repair: in the pool', value: afterFinish.pool.length },
          { label: 'quiet run: changed tasks', value: facts['c14.p1.quiet_changed'] },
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

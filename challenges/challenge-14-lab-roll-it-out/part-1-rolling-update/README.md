# Challenge 14, part 1: a rolling update with serial and handlers

**Time:** about 60 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. It uses the rollout fleet: seven targets need about 1.8 GB of Docker memory plus 1 GB for the control container. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 19: a rolling update with serial and handlers* (`ansible-lab-rolling-update`) and of chapter 15.2 of the course.

## The problem

The Lantern Cinema sells tickets from six web servers behind a load balancer. Version 2 of the ticket shop must go out during opening hours. If you push it to all six at once and it is broken, nobody can buy a ticket. If one server is broken in a way you did not know, you want the rollout to stop there, with that server out of the load balancer and the servers after it still on the old version, still selling. (The cinema is a made-up example.)

The load balancer here is a file: `/etc/lb/pool` lists the web hosts that get visitors. The rollout fleet has no load balancer host, so **db1 holds `/etc/lb/pool` and plays the part of lb1**. web2's disk filled up last night and left its seat map empty. Nobody knows yet.

## The idea

- `serial: 1` runs the whole play on one host before the next host starts. Each host is its own **batch**. A batch of one that fails stops the play.
- `max_fail_percentage: 0` stops the play when any host of a batch fails, whatever the batch size. It keeps the stop rule true on the day someone raises `serial`.
- `delegate_to: db1` runs a task on db1 while `inventory_hostname` still names the web host the play is about. The two pool tasks (take the host out, put it back) run on db1.
- A **handler** runs only when a task that `notify`s it changed something, once, at the end of its section. `meta: flush_handlers` runs the waiting handlers now, so the restart happens before the health check, while the host is still out of the pool.
- A drain always reports `changed`. `check_mode: true` on one task makes it only predict, and `register` keeps the prediction, so `when: config_check is changed` drains a host only when its config will really change.

## Your task

Open `rollout.yml` in this folder. It writes the config on every host at once and restarts the shop on every run. Make it, as the `TODO` lines say:

1. One web host at a time, and stop at the first host that fails (`serial: 1`, `max_fail_percentage: 0`).
2. Per host: take it out of the pool on db1, write `version=2` to `/etc/shop/app.conf`, restart through a handler, flush, run `/usr/local/bin/shop-health`, put it back.
3. Drain only when the config will change, so a run with nothing to do reports `changed=0`. The return task has no `when`.

`prepare.yml` is given. Do not edit it. It writes the config, the restart and health scripts and the seat map on each web host, empties the seat map on web2, and writes the pool on db1.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up --rollout` | Starts web1 to web6 and db1. |
| 2 | `node --test challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/test.mjs` | The test **fails** on purpose and names the first thing that is still wrong. |
| 3 | `node toolkit/fleet.mjs reset` | Seven new targets. |
| 4 | `node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/prepare.yml` | The shop on version 1, the pool on db1. |
| 5 | Edit `rollout.yml`: TODO 1 to 4 | `serial: 1`, the drain with `delegate_to: db1`, the config task with `notify`, the flush, the health check, the return. |
| 6 | `node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml --limit web1` | The two pool tasks show `web1 -> db1`, one `RUNNING HANDLER` line comes before the health check. |
| 7 | `node toolkit/ansible.mjs ansible db1 -i inventory/rollout.ini -m ansible.builtin.command -a 'cat /etc/lb/pool'` | web1 is in the pool again, now at the end of the file. |
| 8 | TODO 5, then the command of step 6 without `--limit web1` | The run stops at web2 with exit code 2. The recap lists web1 and web2 only. |
| 9 | `node toolkit/ansible.mjs ansible web2 -i inventory/rollout.ini -b -m ansible.builtin.copy -a 'src=/srv/shop/seats.db.bak dest=/srv/shop/seats.db remote_src=true'` | web2's seat map is its backup again. |
| 10 | The command of step 8, twice | The first finishes the job. The second still says `changed=2` on every host: the drain and the return. |
| 11 | TODO 6, then the command of step 8 again | `changed=0` on every host. |
| 12 | `node challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/run.mjs` | Starts the rollout fleet if needed and resets it. Runs `prepare.yml`, your rollout (it stops at web2), the repair, your rollout again, a quiet run, and one more run after it takes web4 out of the pool by hand. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c14.p1` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/test.mjs` | The test passes. |

The course chapter adds `-o` to the command of step 7. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The rollout fleet keeps running after this part, with version 2 on web1 to web6 and all six in the pool on db1. `node toolkit/fleet.mjs reset` makes the seven targets new again, and `node toolkit/fleet.mjs rollout-down` removes web3 to web6.

## What you should see

The end of the stopped run (step 8, and step 2 of `run.mjs`):

```text
TASK [Check the health of the host] ********************************************
fatal: [web2]: FAILED! => {"changed": false, ..., "stdout": "FAIL: seat map /srv/shop/seats.db is empty", ...}

NO MORE HOSTS LEFT *************************************************************

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0 ...
web2                       : ok=4    changed=4    unreachable=0    failed=1    skipped=0 ...
```

(With the finished playbook of TODO 6. The `check_mode` task counts as changed when it predicts a change.) web2 is on the new config, out of the pool and unhealthy. That is the safe place for it. web3 to web6 kept version 1, were never restarted, and are still in the pool. db1 does not appear in the recap: delegated tasks count for the host the play is about.

After the repair, web1 and web2 already have version 2, so their config tasks say `ok` and nobody restarts them again. web2 passes its check and goes back. web3 to web6 get the whole update. Every host has exactly one line in `/var/log/shop/restart.log`. The quiet run reports `changed=0` and leaves the pool file as it was. After web4 is taken out by hand, the next run puts it back (`changed=1` on web4, the return task).

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c14.p1.stop_exit_code`, `c14.p1.stop_recap_hosts` | The exit code of the first rollout, and the hosts in its `PLAY RECAP`, sorted. |
| `c14.p1.stop_web1_v2_in_pool`, `c14.p1.stop_web2_config`, `c14.p1.stop_web2_out_of_pool`, `c14.p1.stop_untouched` | After the stop, read with `docker exec`: `/etc/shop/app.conf` and `/var/lib/shop/running` on each web host, `/var/log/shop/restart.log`, and `/etc/lb/pool` on db1. Untouched means version 1, no restart, still in the pool (web3 to web6). |
| `c14.p1.stop_health_message` | Whether the stopped run printed `FAIL: seat map /srv/shop/seats.db is empty`. |
| `c14.p1.web2_repaired` | `cmp` of `/srv/shop/seats.db` with its backup on web2, after the repair. |
| `c14.p1.finish_exit_code`, `c14.p1.finish_on_v2` | The exit code of the rollout after the repair, and the web hosts that then run version 2. |
| `c14.p1.quiet_changed`, `c14.p1.quiet_failed`, `c14.p1.quiet_pool_same` | `changed=` and `failed=` added up in the recap of the quiet run, and whether the pool file is the same before and after it. |
| `c14.p1.back_in_pool` | Whether web4 is in the pool after the run that follows its removal by hand. |
| `c14.p1.pool_hosts`, `c14.p1.pool_lines`, `c14.p1.restarts_each`, `c14.p1.pool_files_on_web` | At the end: the pool sorted, its line count, the restart log lines of web1 to web6, and the web hosts that have their own `/etc/lb/pool` (must be 0). |
| `c14.p1.reset_s`, `c14.p1.playbook_file`, `c14.p1.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Docker Desktop runs the containers in a small virtual machine. Seven targets and the control container need about 2.8 GB of its memory: check Settings, then Resources (or `.wslconfig` on the WSL 2 setup). The servers have no systemd, so the "restart" is a script that writes a file and a log line; on a real server the handler would call `ansible.builtin.service`.

## Stuck?

- `rollout.yml is not finished yet. Missing: ...`: the run lists the TODO lines that are still open. It checks the text before it starts the fleet.
- web1 fails its health check with `running version 1, config says 2` and stays out of the pool: the handler waits for the end of the batch, after the check. Add `meta: flush_handlers` before the check, then run `node toolkit/ansible.mjs ansible web1 -i inventory/rollout.ini -b -m command -a /usr/local/bin/shop-restart` once, because the config no longer changes.
- web1 is out of the pool after a clean run: no task puts it back. Add the return task: `lineinfile`, the same `line:`, no `state: absent`, `delegate_to: db1`.
- web1 has its own `/etc/lb/pool`, or the add task fails with `does not exist`: the pool tasks have no `delegate_to`, so they ran on web1. Add `delegate_to: db1` to both.
- The desktop lab's answer says `delegate_to: lb1`. There is no lb1 in the rollout fleet: with `lb1` the task fails because Ansible cannot reach a host of that name. Use `db1`.
- The restart log grows on every run: the restart is a plain task. Move it under `handlers:` and notify it from the config task.
- web2 failed but is back in the pool, and web3 got version 2: `ignore_errors: true` on the health check. Remove it, reset the fleet, and start again from step 3.
- web3 got version 2 although web2 failed first: `serial` is larger than 1, so web3 shared web2's batch. Keep `serial: 1` and start again from step 3.
- A quiet run still shows `changed=2`: the drain runs every time. Predict with `check_mode: true`, `register`, and `when: config_check is changed` on the drain.
- A host left out of the pool never comes back: the return task has the same `when` as the drain. Remove the `when` from the return task.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 14`.

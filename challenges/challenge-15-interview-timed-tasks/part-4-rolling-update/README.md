# Challenge 15, part 4: roll out safely (timed)

**Time limit:** 25 minutes. **Download:** nothing. The fleet images are already built from challenge 1. This part needs the rollout fleet: seven targets use up to 1.8 GB of Docker memory, plus 1 GB for the control container. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 4: roll out safely (25 minutes)* (`ansible-interview-rolling-update`) and of chapter 18.5 of the course.

Interviewers give this 25 minutes. Note the time on your clock (or start a 25 minute timer) at step 4 below, after `prepare.yml` and before you open `rollout.yml`. When you are done, record the minutes you took with `run.mjs --minutes <N>` (step 11); it fills in this line:

**My time:** not recorded yet (time limit 25 minutes)

## The problem

"This playbook puts release 2 on all three ticket servers at the same moment," says the interviewer, "and it restarts the service on every run, change or not. Make it a rolling update: one server at a time, and stop if a server is not healthy. One of them has a full disk. You have 25 minutes, and please do not run it before you have changed it." Lantern Cinema, its ticket servers and the interviewer are made up.

## The idea

- `serial: 1` splits the hosts into batches of one. Each batch runs the whole play, handlers included, before the next batch starts.
- `max_fail_percentage` applies to each batch, and the percentage must be exceeded, not equaled; 0 means any failure stops the play. With batches of one the play would stop anyway, because the whole batch failed, but the keyword keeps the rule when someone raises `serial`.
- `pre_tasks` run before the tasks of a play. A check there runs before any change, so a refused server is left as it was. `ansible.builtin.assert` fails a host on purpose.
- A **handler** runs once per notified host, and only after a change, so a restart follows only a real change.

## Your task

Make these true in `rollout.yml`:

1. The play runs one server per batch, with `serial: 1`, and states its stop rule with `max_fail_percentage: 0`.
2. Before any change, a pre-check fails a server where `/var/lib/tickets/disk-full` exists.
3. The config change notifies a handler that runs `/usr/local/bin/tickets-restart`, so a restart follows only a real change.
4. The first run stops at web2: web1 on release 2, web2 and web3 untouched.
5. After you clean web2's disk, the same playbook finishes the rollout, and a further run changes nothing.

`inventory.ini` (web1, web2 and web3 of the rollout fleet) and `prepare.yml` are given. Do not edit them.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up --rollout` | Starts the rollout fleet (web1 to web6 and db1). |
| 2 | `node --test challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/prepare.yml` | Release 1 and the restart script on the three servers, and a full disk on web2. |
| 4 | Read `rollout.yml` without running it, and make your three changes | **Start your timer now.** Say what the given play would do first. |
| 5 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/rollout.yml` | The play starts twice, once per batch: web1 passes its check, changes and restarts; web2 fails its check with your message, and the output ends with `NO MORE HOSTS LEFT`. web3 is not in the recap. |
| 6 | `node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web -m command -a 'cat /etc/tickets/app.conf'` | web1 says `release=2`, web2 and web3 say `release=1`. |
| 7 | `node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web2 -b -m file -a 'path=/var/lib/tickets/old-exports state=absent'` | The old exports on web2 are gone. |
| 8 | `node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web2 -b -m file -a 'path=/var/lib/tickets/disk-full state=absent'` | The marker is gone. |
| 9 | The command of step 5 again | web1 reports `changed=0`; web2 and web3 change and restart once each. |
| 10 | The command of step 5 a third time | `changed=0` on all three. **Stop your timer.** |
| 11 | `node challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/run.mjs --minutes <N>` | `<N>` is the minutes you took. Writes them in the "My time:" line above, starts with `fleet reset` (it starts the rollout fleet if web3 is missing), runs `prepare.yml`, runs your playbook once and saves where it stopped, cleans web2, runs it twice more and saves each server's release and restart count. Add `--record` to write `results.md` and `chart.svg`. |
| 12 | `node toolkit/show-facts.mjs c15.p4` | Shows the saved numbers. |
| 13 | `node --test challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/test.mjs` | The test passes. Commit the part folder and `facts.json`. |

The rollout fleet keeps running after this part, with release 2 and one restart line on web1, web2 and web3. `node toolkit/fleet.mjs reset` makes the targets new again, and `node toolkit/fleet.mjs rollout-down` removes web3 to web6.

The course chapter adds `-o` to the command of step 6 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

## What you should see

The first run ends like this (exit code 2, on purpose):

```text
fatal: [web2]: FAILED! => {
NO MORE HOSTS LEFT *************************************************************
web1                       : ok=5    changed=2    unreachable=0    failed=0    skipped=0 ...
web2                       : ok=2    changed=0    unreachable=0    failed=1    skipped=0 ...
```

web1's `changed=2` is the config and the handler. web2 failed at the check with `changed=0`, and web3 is not in the recap at all. After the cleanup, the second run reports `changed=0` on web1 and `changed=2` on web2 and web3, and the third run `changed=0` on all three. Each server ends with `release=2` and exactly one line in `/var/log/tickets-restart.log`.

The follow-up an interviewer often asks: with `serial: 2`, web1 and web2 share a batch, web2 fails the check, one of two is 50 percent, more than 0, and the play stops for the whole batch before the copy. web1 gets nothing either.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p4.run1_exit_code`, `c15.p4.run1_stopped` | The exit code of the first run, and whether it printed `NO MORE HOSTS LEFT`. |
| `c15.p4.run1_web2_failed`, `c15.p4.run1_web2_changed`, `c15.p4.run1_web3_in_recap` | web2's `failed=` and `changed=` in the first recap, and whether web3 has a recap line. |
| `c15.p4.run1_release_<host>`, `c15.p4.run1_restarts_<host>` | `/etc/tickets/app.conf` and the lines of `/var/log/tickets-restart.log` after the first run, read with `docker exec`. |
| `c15.p4.web2_clean` | true when `/var/lib/tickets/old-exports` and `/var/lib/tickets/disk-full` are gone on web2 after the cleanup. |
| `c15.p4.run2_changed_web1`, `c15.p4.run2_failed`, `c15.p4.run3_changed`, `c15.p4.run3_failed`, `c15.p4.run3_hosts` | The recaps of the second and third run. |
| `c15.p4.final_release_<host>`, `c15.p4.final_restarts_<host>` | The same files at the end. |
| `c15.p4.minutes_taken`, `c15.p4.time_limit_min` | The minutes you gave with `--minutes` (or wrote in the "My time:" line), and the limit, 25. |
| `c15.p4.reset_s`, `c15.p4.playbook_file`, `c15.p4.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

`<host>` is `web1`, `web2` or `web3`.

## What is different on Docker Desktop

The rollout fleet needs more memory. If Docker Desktop has less than 4 GB, raise it under Settings, then Resources (or in `.wslconfig` on the WSL 2 setup). The targets have no systemd, so the "restart" is a script that writes one log line.

## Stuck?

- `rollout.yml is not finished yet. Missing: ...`: `run.mjs` names each missing piece. Read the TODO lines.
- web3 has release 2 after the first run: no `serial`, so all three servers ran in one batch. Add `serial: 1` and `max_fail_percentage: 0` at the play level.
- web2 has release 2 although its disk is full: the check sits after the copy task. Move the `stat` and `assert` into `pre_tasks:`.
- web2 goes on after its check failed: `ignore_errors: true` on the check. Remove it; the failure is what stops the rollout.
- web1 restarts on every run: the restart is a normal task. Move it under `handlers:` and notify it from the copy task.
- web2 is refused again after the cleanup: the marker is still there, or the exports are. Delete `/var/lib/tickets/old-exports`, then the marker.
- `conflicting action statements: ansible.builtin.assert, that`: `that:` sits at the task level. Indent it under `ansible.builtin.assert:`.
- `Unsupported parameters for (ansible.builtin.stat) module: register`: `register:` sits under the module. Move it out one level, to line up with `ansible.builtin.stat:`.
- web3 is not running: `node toolkit/fleet.mjs up --rollout`.
- The test says "Record the minutes you took": run `run.mjs --minutes <N>`, or write `**My time:** 22 minutes` (your number) in the line near the top of this README.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

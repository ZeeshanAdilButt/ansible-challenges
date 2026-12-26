# Challenge 15, part 2: debug variable precedence (timed)

**Time limit:** 15 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 2: debug variable precedence (15 minutes)* (`ansible-interview-precedence`) and of chapter 18.3 of the course.

Interviewers give this 15 minutes. Note the time on your clock (or start a 15 minute timer) at step 3 below, after the first run and before you open a file. When you are done, record the minutes you took with `run.mjs --minutes <N>` (step 9); it fills in this line:

**My time:** not recorded yet (time limit 15 minutes)

## The problem

"Both booking servers have the wrong limit," says the interviewer. "web1 should take the role default, 40. web2 has more memory, so its host file says 80. web1 has 10 and web2 has 60. You have 15 minutes, and please do not use `-e`." Harbour Pool, its lane bookings and the interviewer are made up. Two servers, two wrong values: expect two causes until you have proof of one.

## The idea

- The places, from weak to strong: role defaults, inventory file group values (a `[group:vars]` section in `inventory.ini`), `group_vars`, host values (`host_vars`), the play's `vars:`, and `-e` above everything.
- `ansible-inventory --host NAME` merges the inventory places only. It never reads a playbook or a role.
- So one cheap command splits the places in two: where the inventory agrees with the wrong value, the cause is in the inventory; where it disagrees, the cause is above it (the play, or `-e`).
- A `debug` task with `var: max_clients` prints the value the play really uses, and `--check` changes nothing.

## Your task

| Server | `max_clients` | Where it should come from |
|---|---|---|
| web1 | 40 | `roles/booking/defaults/main.yml` (do not edit) |
| web2 | 80 | `host_vars/web2.yml` (do not edit) |

1. Name the place that wins on each server, before you change anything.
2. Remove each wrong value where it lives (`inventory.ini` and `site.yml`), without `-e`, without editing the role, and without a new file that covers it.
3. A run writes `max_clients=40` on web1 and `max_clients=80` on web2, and a check-mode run has nothing left to change.

## Steps

The fleet must be running (`node toolkit/fleet.mjs up`). Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-15-interview-timed-tasks/part-2-precedence/test.mjs` | The test **fails** on purpose. Read the message. |
| 2 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 3 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini challenges/challenge-15-interview-timed-tasks/part-2-precedence/site.yml` | The project as it is. web2 changes twice, once in each play. **Start your timer now.** |
| 4 | `node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini pool -m command -a 'cat /etc/booking/limits.conf'` | web1 says `max_clients=10`, web2 says `max_clients=60`. |
| 5 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini --host web1`, then the same with `--host web2` | web1: `"max_clients": 10`, so the cause is in the inventory. web2: `"max_clients": 80`, but the server has 60, so the cause is above it. |
| 6 | The command of step 3 with `--check` at the end (after an optional `debug` task in the first play) | The play's own view, with nothing changed. |
| 7 | Edit `inventory.ini` and `site.yml` | Delete the `[lane_a:vars]` leftover, and the second play (or at least its `vars:`). |
| 8 | The command of step 3, twice | The fix lands, then `changed=0`. **Stop your timer.** |
| 9 | `node challenges/challenge-15-interview-timed-tasks/part-2-precedence/run.mjs --minutes <N>` | `<N>` is the minutes you took. Writes them in the "My time:" line above, checks that the role default and the host file still hold 40 and 80, starts with `fleet reset`, reads the inventory's view of both servers, runs your `site.yml` twice without `-e` and once with `--check`, reads both limit files. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 10 | `node toolkit/show-facts.mjs c15.p2` | Shows the saved numbers. |
| 11 | `node --test challenges/challenge-15-interview-timed-tasks/part-2-precedence/test.mjs` | The test passes. Commit the part folder and `facts.json`. |

The fleet keeps running after this part, with `/etc/booking/limits.conf` on web1 (`max_clients=40`) and web2 (`max_clients=80`). `node toolkit/fleet.mjs reset` removes it again.

The course chapter adds `-o` to the command of step 4 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

## What you should see

After your fix, `ansible-inventory --host web1` shows no `max_clients` at all, and `--host web2` shows 80. In `run.mjs`, on new servers, the first run reports `changed=2` on each web host (the folder and the limit file), the second run and the check-mode run report `changed=0`. If you kept a `debug` task, it prints 40 for web1 and 80 for web2.

The follow-up an interviewer often asks: a teammate adds `group_vars/all.yml` with `max_clients: 50`. web1 then gets 50, because every inventory place beats a role default, and web2 keeps 80, because a host file beats a group file.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p2.inventory_web1`, `c15.p2.inventory_web2` | `max_clients` in `ansible-inventory --host web1` and `--host web2` (JSON), or `none` when no inventory place sets it. |
| `c15.p2.play_sets_value`, `c15.p2.covering_file`, `c15.p2.places_kept` | Checks on your files before the run: no play sets `max_clients`, no new `host_vars/web1.yml` or `group_vars`, and 40 and 80 are still in place (the run stops otherwise). |
| `c15.p2.first_changed_web1`, `_web2`, `c15.p2.second_changed`, `c15.p2.check_changed` | `changed=` in the recaps of the first run (per host), the second run and the check-mode run (added up). |
| `c15.p2.debug_web1`, `c15.p2.debug_web2` | What a `debug` task with `var: max_clients` printed in the check-mode run, or `none` without one. |
| `c15.p2.limits_web1`, `c15.p2.limits_web2` | `/etc/booking/limits.conf` on each host, read with `docker exec`. |
| `c15.p2.minutes_taken`, `c15.p2.time_limit_min` | The minutes you gave with `--minutes` (or wrote in the "My time:" line), and the limit, 15. |
| `c15.p2.reset_s`, `c15.p2.playbook_file`, `c15.p2.inventory_file`, `c15.p2.used_reference` | The reset time, the files the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part.

## Stuck?

- Both servers now hold the same number: the run used `-e max_clients=...`, which beats every place for every host. Run again without `-e`, after the two fixes.
- web1 still gets 10: `[lane_a:vars]` in `inventory.ini` still sets it. Delete that line; an inventory file group value beats the role default.
- web1 is right, but `run.mjs` says `host_vars/web1.yml is new`: the leftover was covered, not removed. Delete the new file and remove the leftover itself.
- web2 still gets 60: the second play still sets `max_clients` in `vars:`. Remove that `vars:` block, or the whole second play.
- Nothing changed after editing the role default: the role default is the weakest place. Put 40 back; the fix belongs in `inventory.ini` and `site.yml`.
- web2 still shows 60 after the fix: the playbook has not run since. A server changes only when a play runs.
- The test says "Record the minutes you took": run `run.mjs --minutes <N>`, or write `**My time:** 12 minutes` (your number) in the line near the top of this README.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

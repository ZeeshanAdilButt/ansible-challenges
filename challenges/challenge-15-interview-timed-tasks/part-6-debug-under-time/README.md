# Challenge 15, part 6: five faults in 25 minutes

**Time limit:** 25 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 6: five faults in 25 minutes* (`ansible-interview-debug-under-time`) and of chapter 18.7 of the course. It is a timed task: note the time on your clock before you read "Your task", and start a 25 minute timer before you open a file.

## The problem

Green Leaf Laundry runs its washers on web1 and its dryers on web2. Its playbook does not run. An interviewer hands you the project, says "it has five faults", and listens while you find them. (The laundry is a made-up example.)

The faults sit one behind the other: you can only see the next one once the last one is gone. What the interviewer writes down is how you get there: read each error to its end, look at the state with a read-only command, fix one thing, run again, and say the cause in one sentence.

## The idea

Ansible works in passes, and each pass has its own kind of fault:

1. It parses the YAML. An indentation error stops it here.
2. It resolves each module name. A misspelled module stops it here, still in `--syntax-check`.
3. It evaluates `{{ }}` only when a task runs. An undefined variable fails that task on the hosts that lack the value. `group_vars/GROUP.yml` reaches only that group; a value every host needs belongs to a parent group.
4. A play whose `hosts:` matches no host is only a warning: the play is skipped and the run looks green. `--list-hosts` shows what each play reaches.
5. A handler runs only when a task that notifies it reports changed, and the names must match letter for letter.

Three read-only commands, before you open a file: `--syntax-check`, `ansible-inventory --graph` (or `--host`) and `--list-hosts`.

## Your task

Make these true, in this folder:

1. `site.yml` loads as YAML. The folder task keeps `mode: "0755"`, both plays and every task stay, and there are no tabs.
2. The syntax check passes, and the task `The shop name is set` uses the module that manages one line in a file.
3. `opening_hours` (`07:00-22:00`) reaches both servers from the inventory, set once for the parent group `laundry`. Both servers have `/etc/laundry/hours.conf`.
4. The play `Set up the dryers` runs on the dryers group, web2 only. `inventory.ini` is owned by another team and stays unchanged.
5. Every `notify` names a handler, the dryer task still notifies, the laundry app on web2 has really been reloaded, and a run ends with exit code 0 and `changed=0` on both servers.

`prepare.yml` is given. Do not edit it. It puts the reload script that the handler calls on both servers.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/test.mjs` | The test **fails** on purpose and names the first fault still there. |
| 3 | `node toolkit/fleet.mjs reset` | New servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/prepare.yml` | The reload script on web1 and web2. **Start your timer.** |
| 5 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --syntax-check challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml` | A YAML error at line 9, column 8. Fix it, run again: `couldn't resolve module/action 'ansible.builtin.lineinfle'`. Fix it: the check prints the playbook path. |
| 6 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml` | The hours task fails on web2 only, `'opening_hours' is undefined`, and a warning says the pattern `dryer` matched nothing. |
| 7 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --host web2` | web2 has `dryer_minutes` and no `opening_hours`. Rename `group_vars/washers.yml` to `group_vars/laundry.yml`, run step 6 again. |
| 8 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --list-hosts challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml` | `Set up the dryers` shows `pattern: ['dryer']` and `hosts (0):`. Set its `hosts:` to `dryers`, run step 6 again: the requested handler `Reload laundry app` was not found. Make the notify match the handler, run step 6 once more. |
| 9 | `node toolkit/ansible.mjs ansible dryers -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini -b -m ansible.builtin.command -a /usr/local/bin/laundry-reload` | `CHANGED` for web2: the reload that the stopped run lost. Run step 6 twice more: `changed=0` on both. **Stop the timer.** |
| 10 | `node challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/run.mjs --minutes <N>` | Checks that `inventory.ini` is unchanged, starts with `fleet reset`, runs `prepare.yml`, the syntax check, `--host web2` and `--list-hosts`, runs your `site.yml` twice, reads the hours files and the reload log of web2. Saves the facts and your time. Add `--record` to write `results.md` and `chart.svg`. |
| 11 | `node toolkit/show-facts.mjs c15.p6` | Shows the saved numbers. |
| 12 | `node --test challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/test.mjs` | The test passes. |

`<N>` is the minutes you took, a whole number. `--minutes` also writes it on the "My time" line, and instead of `--minutes` you can write it there yourself, on the line at the end of this file; `run.mjs` and the test read it there. On the new servers of `run.mjs` the dryer task changes on the first run, so the handler runs then. The fleet keeps running after this part, with the laundry files on both servers and one reload line on web2.

## What you should see

ansible-core 2.21 prints each error as `[ERROR]:` with an `Origin:` line (file, line and column) and the lines around it. The desktop lab runs 2.16, where the same errors start with `ERROR!`. The five, as 2.21.6 printed them on a local copy of this project:

```text
[ERROR]: YAML parsing failed: While parsing a block mapping did not find expected key.
Origin: .../part-6-debug-under-time/site.yml:9:8
[ERROR]: couldn't resolve module/action 'ansible.builtin.lineinfle'. This often indicates a misspelling, missing collection, or incorrect module path.
fatal: [web2]: FAILED! => {"changed": false, "msg": "Task failed: Finalization of task args for 'ansible.builtin.copy' failed: Error while resolving value for 'content': 'opening_hours' is undefined"}
[WARNING]: Could not match supplied host pattern, ignoring: dryer
[ERROR]: The requested handler 'Reload laundry app' was not found in either the main handlers list nor in the listening handlers list
```

The last one stops the run right after `The dryer settings are written` wrote the file on web2. The next run is clean, `changed=0`, and runs no handler: the notice was lost with the stopped run. That is why step 9 reloads web2 once by hand.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p6.inventory_unchanged`, `c15.p6.syntax_ok` | `inventory.ini` compared with the file as given, and the exit code of `--syntax-check` (the run stops when either is wrong). |
| `c15.p6.web2_opening_hours` | `opening_hours` in `ansible-inventory --host web2` (JSON). |
| `c15.p6.dryers_play_hosts` | The hosts `--list-hosts` shows under `Set up the dryers`. |
| `c15.p6.first_rc`, `c15.p6.second_rc` | The exit codes of the two runs of your `site.yml`. |
| `c15.p6.second_changed_web1`, `c15.p6.second_changed_web2` | `changed=` per host in the recap of the second run. |
| `c15.p6.hours_web1`, `c15.p6.hours_web2`, `c15.p6.web1_has_dryers_conf` | `/etc/laundry/hours.conf` on each host, and whether web1 has `/etc/laundry/dryers.conf`, read with `docker exec`. |
| `c15.p6.reload_log_lines_web2` | Lines in `/var/log/laundry-reload.log` on web2. |
| `c15.p6.minutes_taken`, `c15.p6.time_limit_min` | The minutes you gave with `--minutes` (or on the "My time" line below), and the limit, 25. |
| `c15.p6.reset_s`, `c15.p6.used_reference` | The reset time, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The servers have no systemd; the "laundry app" is the script `/usr/local/bin/laundry-reload`, which writes one line per reload.

## Stuck?

- `did not find expected key`, line 9 column 8: `mode` is one space left of `path` and `state`. Put it at 8 spaces, the column of `state`.
- `found a tab character that violates indentation`: a tab in the file. Replace it with spaces.
- `mapping values are not allowed in this context` after your fix: `mode` is now too far right. Use the column of `state`, not more.
- `couldn't resolve module/action 'ansible.builtin.lineinfle'`: a misspelled module. `ansible.builtin.lineinfile`, found with `node toolkit/ansible.mjs ansible-doc -l ansible.builtin`.
- The shop line appears twice after a few runs: the task was replaced with `shell: echo >>`. Keep `lineinfile`, which adds the line only when it is missing.
- `'opening_hours' is undefined` on web2 only: the value is in `group_vars/washers.yml`, which reaches web1 only. Move it to `group_vars/laundry.yml`.
- The test says to remove `default()`, or the run passes only with `-e`: set the value in `group_vars/laundry.yml` instead.
- `Could not match supplied host pattern, ignoring: dryer`, then `skipping: no hosts matched`: the play asks for a group the inventory does not have. `hosts: dryers` in the play; leave the inventory alone.
- web1 gets `dryers.conf`: the play targets `laundry` or `all`. `hosts: dryers`, then `node toolkit/fleet.mjs reset` (or remove the file from web1).
- `The requested handler 'Reload laundry app' was not found`: the notify name and the handler name differ. Make them match letter for letter.
- `changed=0`, but `/var/log/laundry-reload.log` on web2 is empty: the run that stopped had already written the dryer file, so its notice was lost. Step 9 reloads web2 once.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

## Your time

**My time:** ___ minutes

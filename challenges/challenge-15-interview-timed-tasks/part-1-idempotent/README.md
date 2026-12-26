# Challenge 15, part 1: make it idempotent (timed)

**Time limit:** 20 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 1: make it idempotent (20 minutes)* (`ansible-interview-idempotent`) and of chapter 18.2 of the course.

Interviewers give this 20 minutes. Note the time on your clock (or start a 20 minute timer) at step 4 below, after `prepare.yml` and before you open `menu.yml`. When you are done, record the minutes you took with `run.mjs --minutes <N>` (step 8); it fills in this line:

**My time:** not recorded yet (time limit 20 minutes)

## The problem

"The canteen menu playbook reports changes on every run, and one error is hidden," says the interviewer. "Make a second run report nothing. You have 20 minutes." Maple Lane school canteen and the interviewer are made up. The playbook publishes the menu on web1 and web2, sets the till's opening hour and unpacks the dish cards. A second run still reports five changes and one ignored error on each web host.

## The idea

- A **module** (`user`, `file`, `copy`, `lineinfile`) compares what you asked for with the server and writes only on a difference. `command` and `shell` run every time.
- `lineinfile` with `regexp` replaces the matching line. Without `regexp` it adds the line, so the file ends with two `open_hour` lines.
- `creates: PATH` skips a command when the path exists. It is the guard for the one job with no module in this task, the tarball.
- `ignore_errors` only lets the play go on after a failure. `changed_when: false` only changes the report. Neither makes a task idempotent, and on a task that writes, `changed_when: false` is a lie.
- A second run with `changed=0` proves the playbook is quiet. Only a real drift proves it is quiet for the right reason.

## Your task

Make these true on web1 and web2, in `menu.yml`:

1. A system account `canteen` exists, written with a module, not `useradd`.
2. The folder `/srv/canteen` belongs to `canteen` with mode 755.
3. `/srv/canteen/menu.txt` holds exactly the three menu lines.
4. `/etc/canteen/till.conf` holds `open_hour=7` once and keeps its other lines.
5. The dish cards from `/opt/canteen/cards.tar` are unpacked into `/srv/canteen/cards`.
6. No task uses `changed_when` or `ignore_errors`, and a second run reports `changed=0`.

`prepare.yml` is given. Do not edit it.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-15-interview-timed-tasks/part-1-idempotent/test.mjs` | The test **fails** on purpose, because `menu.yml` is still the given version. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/prepare.yml` | Writes `till.conf` and packs `cards.tar` on web1 and web2. **Start your timer now.** |
| 5 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/menu.yml` (twice) | The second recap shows five changes and one ignored error on each web host. Read it aloud. |
| 6 | Edit `menu.yml`, one task at a time, and run step 5 after each fix | Say which number went down. |
| 7 | `node toolkit/ansible.mjs ansible web1 -b -m shell -a "echo spilled > /srv/canteen/menu.txt"`, then step 5 once | web1 reports `changed=1` for the menu task, web2 `changed=0`. **Stop your timer.** |
| 8 | `node challenges/challenge-15-interview-timed-tasks/part-1-idempotent/run.mjs --minutes <N>` | `<N>` is the minutes you took. Writes them in the "My time:" line above, then starts with `fleet reset`, runs `prepare.yml`, runs your playbook twice, spills on web1 (menu and till), runs it once more and saves the three recaps and the state of both hosts. Add `--record` to write `results.md` and `chart.svg`. |
| 9 | `node toolkit/show-facts.mjs c15.p1` | Shows the saved numbers. |
| 10 | `node --test challenges/challenge-15-interview-timed-tasks/part-1-idempotent/test.mjs` | The test passes. Commit the part folder and `facts.json`. |

The fleet keeps running after this part, with the canteen account, folder, menu, till hour and dish cards on web1 and web2. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

In `run.mjs`, on new servers, the first run of the model answer reports `changed=5` on each web host (account, folder, menu, till, cards) and the second run `changed=0` and `ignored=0`. The spill in `run.mjs` overwrites the menu and sets the till back to `open_hour=6` on web1, so the run after it reports `changed=2` on web1 and `changed=0` on web2. If web1 says `changed=0` there and the menu still says `spilled`, a task is guarded by the wrong thing.

Each host then holds `canteen` with a UID below 1000, `/srv/canteen` owned by `canteen` with mode 755, the three menu lines, `till_name=canteen-till`, `open_hour=7` and `close_hour=15`, and `monday.txt` and `tuesday.txt` in `/srv/canteen/cards`.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p1.first_changed_web1`, `_web2`, `c15.p1.second_changed_web1`, `_web2` | `changed=` per host in the `PLAY RECAP` of the first and the second run. |
| `c15.p1.second_ignored`, `c15.p1.second_failed` | `ignored=`, and `failed=` plus `unreachable=`, added up in the second run. |
| `c15.p1.drift_changed_web1`, `c15.p1.drift_changed_web2` | `changed=` per host in the run after the spill on web1. |
| `c15.p1.uid_<host>`, `c15.p1.folder_<host>` | `id -u canteen` and `stat -c '%U %a' /srv/canteen`, read with `docker exec`. |
| `c15.p1.menu_<host>`, `c15.p1.till_<host>`, `c15.p1.till_open_lines_<host>` | The lines of `menu.txt` and `till.conf` joined with `\|`, and the `open_hour=` lines counted. |
| `c15.p1.cards_<host>` | Whether `monday.txt` and `tuesday.txt` are in `/srv/canteen/cards`. |
| `c15.p1.minutes_taken`, `c15.p1.time_limit_min` | The minutes you gave with `--minutes` (or wrote in the "My time:" line), and the limit, 20. |
| `c15.p1.reset_s`, `c15.p1.playbook_file`, `c15.p1.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part.

## Stuck?

- `mapping values are not allowed in this context`, pointing at `Monday: rice`: a plain YAML value holds `: `. Use a `|` block for `content:`, or quote the whole value.
- `till.conf` holds `open_hour=6` and `open_hour=7`: `lineinfile` has no `regexp`, so it adds the line. Add `regexp: '^open_hour='`.
- The tarball task still reports changed: it has no `creates:`, or `creates:` names a path the tarball never makes. Use `creates: /srv/canteen/cards`, under the module next to `cmd:`.
- `canteen` has a UID of 1000 or more: the `user` task has no `system: true`. Add it, remove the account once with `state: absent`, and run again.
- `changed=0`, but a spill on web1 is still there after a run: a task has `changed_when: false` or a `creates:` on the wrong file. Remove `changed_when`; guard only the tarball.
- The second run shows `ignored=1`: the account task still runs `useradd` with `ignore_errors`. Use `ansible.builtin.user` and remove `ignore_errors`.
- The test says "Record the minutes you took": run `run.mjs --minutes <N>`, or write `**My time:** 18 minutes` (your number) in the line near the top of this README.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

# Challenge 15, part 3: write a role with tests (timed)

**Time limit:** 30 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 3: write a role with tests (30 minutes)* (`ansible-interview-role-with-tests`) and of chapter 18.4 of the course.

Interviewers give this 30 minutes. Note the time on your clock (or start a 30 minute timer) at step 4 below, after `prepare.yml` and before you make the first folder. When you are done, record the minutes you took with `run.mjs --minutes <N>` (step 10); it fills in this line:

**My time:** not recorded yet (time limit 30 minutes)

## The problem

"Every server should greet you with the same banner," says the interviewer. "The clinic's name and the host, the operating system, and who is on call. Write it as a role another team can use, with a test. You have 30 minutes." Riverside Clinic and the interviewer are made up. A role with a test is one of the most common live tasks for an automation job, because it shows structure, not only syntax. The test is where the marks are.

## The idea

- A **role** is a folder with fixed subfolders that Ansible reads by name: `defaults`, `templates`, `tasks`, `handlers`. Role defaults are the weakest place, so `host_vars/web2.yml` can override them without editing the role.
- **Facts** are gathered at the start of a play and read as `ansible_facts['hostname']`, `ansible_facts['distribution']` and `ansible_facts['distribution_version']`.
- A **handler** runs once per notified host, at the end of the play, and only after a change; `notify:` must match its name.
- A **test** applies the role, reads the result back on the host (`stat`, and `slurp`, which returns the file in base64) and checks it with `ansible.builtin.assert`. A test is worth having only if it can fail.

## Your task

`site.yml`, `inventory.ini`, `host_vars/web2.yml`, `ansible.cfg` and `prepare.yml` are given. You write `roles/motd/`:

1. A role `motd` with `defaults`, `templates`, `tasks` and `handlers`. Its defaults are `motd_clinic: Riverside Clinic` and `motd_contact: desk 104`.
2. Its template writes `/etc/motd` with three lines: `Riverside Clinic server HOST`, `System: OS VERSION` read from facts, and `On call: CONTACT`.
3. web2 gets `night desk 210` from `host_vars/web2.yml`, which is given; the role is not edited for it.
4. A change to the banner notifies a handler that runs `/usr/local/bin/banner-changed`, which writes one line to `/var/log/banner-changes.log`.
5. `roles/motd/tests/test.yml` applies the role, reads `/etc/motd` back and asserts its mode and its content.

**About `ansible.cfg` here.** It sets `roles_path` to this folder's `roles`, as in the desktop lab. The toolkit does not read it: the control container always uses the repository's `ansible.cfg`. `site.yml` finds `roles/` next to itself anyway, but `roles/motd/tests/test.yml` does not, and fails with `the role 'motd' was not found`. So the test command below sets `ANSIBLE_ROLES_PATH` first; the toolkit passes every `ANSIBLE_*` variable into the control container. In PowerShell, run `$env:ANSIBLE_ROLES_PATH = "/work/challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/roles"` once, then the command without the prefix, and `Remove-Item Env:ANSIBLE_ROLES_PATH` when you are done.

## Steps

The fleet must be running (`node toolkit/fleet.mjs up`). Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/test.mjs` | The test **fails** on purpose and names the first missing role file. |
| 2 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 3 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/prepare.yml` | Puts `/usr/local/bin/banner-changed` on web1 and web2. |
| 4 | `node toolkit/ansible.mjs ansible web1 -m setup -a 'filter=ansible_distribution*'` | **Start your timer now.** `ansible_distribution` and `ansible_distribution_version` among the facts. |
| 5 | Write `defaults/main.yml`, `templates/motd.j2`, `tasks/main.yml` and `handlers/main.yml` in `roles/motd/` | The role. |
| 6 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/site.yml` (twice) | The first run changes the banner on both hosts and runs the handler on each. The second shows `changed=0`, and the handler does not run. |
| 7 | Write `roles/motd/tests/test.yml`, then `ANSIBLE_ROLES_PATH=/work/challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/roles/motd/tests/test.yml` | It ends with `failed=0` on both hosts. |
| 8 | Change the first line of your template to `Welcome`, and run the command of step 7 again | Your assert fails, with `failed=1` on both hosts. |
| 9 | Put the template back and run the command of step 6 once more | The real banner is back. **Stop your timer.** |
| 10 | `node challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/run.mjs --minutes <N>` | `<N>` is the minutes you took. Writes them in the "My time:" line above, starts with `fleet reset`, runs `prepare.yml`, runs `site.yml` twice, runs your test, runs it again against a copy of the role whose template writes only `Welcome` (in `broken-copy/`, removed afterwards), puts the real banner back and runs `site.yml` once more. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 11 | `node toolkit/show-facts.mjs c15.p3` | Shows the saved numbers. |
| 12 | `node --test challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/test.mjs` | The test passes when your test passed on the real role and failed on the copy. Commit the part folder and `facts.json`. |

The fleet keeps running after this part, with the clinic banner in `/etc/motd` and the handler log on web1 and web2. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

The banner on the practice fleet, which runs Debian 12 (the desktop lab says `Ubuntu 24.04`):

```text
Riverside Clinic server web1
System: Debian 12.N
On call: desk 104
```

and on web2 the same with `web2` and `On call: night desk 210`. `12.N` is the point release of the target image. After two runs of `site.yml` each host has one line in `/var/log/banner-changes.log`. Your test reports `failed=0` on the real role. On the broken copy the assert fails on both hosts; with a `fail_msg`, the message is your text, otherwise it is `Assertion failed`.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p3.first_changed_web1`, `_web2`, `c15.p3.second_changed`, `c15.p3.final_changed` | `changed=` in the recaps of the first and second run of `site.yml`, and of the run after the banner was put back. |
| `c15.p3.handler_first_hosts`, `c15.p3.handler_second_hosts` | Hosts that printed a status under `RUNNING HANDLER [motd : Record the banner change]` in the first and the second run. |
| `c15.p3.log_lines_web1`, `c15.p3.log_lines_web2` | Lines in `/var/log/banner-changes.log` after the two runs, read with `docker exec`. |
| `c15.p3.motd_web1`, `c15.p3.motd_web2` | The lines of `/etc/motd`, joined with `\|`. |
| `c15.p3.test_real_hosts`, `c15.p3.test_real_failed_hosts` | Hosts in the recap of your test on the real role, and those with `failed=` or `unreachable=` above 0. |
| `c15.p3.test_broken_failed_hosts` | The same on the broken copy. Must be 2. |
| `c15.p3.minutes_taken`, `c15.p3.time_limit_min` | The minutes you gave with `--minutes` (or wrote in the "My time:" line), and the limit, 30. |
| `c15.p3.reset_s`, `c15.p3.playbook_file`, `c15.p3.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The banner says `Debian 12` because the targets are Debian containers. The `hostname` fact is the container's host name, `web1` or `web2`.

## Stuck?

- `the role 'motd' was not found`: the folder is not `roles/motd`, or the test runs without `ANSIBLE_ROLES_PATH`. Keep the role in `roles/motd` and use the command of step 7.
- `Syntax Error while loading YAML` and `did not find expected key`, at an assert line: an assert line starts with `(` and holds `: `. Put the whole line in double quotes.
- The handler log grows on every run: the log line is a normal task, not a handler. Move it to `handlers/main.yml` and notify it from the template task.
- A notified handler never runs: the `notify:` text does not match the handler `name:`. Make them the same text, capitals included.
- web2 shows `desk 104`: the template writes the contact as fixed text. Use `{{ motd_contact }}` and keep `desk 104` in the defaults.
- The test passes on the broken copy: it checks that the file exists, not what it says. Read it with `slurp`, decode with `b64decode`, assert the name, version and contact.
- The test says "Record the minutes you took": run `run.mjs --minutes <N>`, or write `**My time:** 27 minutes` (your number) in the line near the top of this README.
- `broken-copy/` is left in the folder: a run was stopped halfway. Delete the folder.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

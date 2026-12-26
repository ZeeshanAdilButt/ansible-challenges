# Challenge 13, part 1: a role with defaults, a handler and a test

**Time:** about 60 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 16: a role with defaults, a handler and a test* (`ansible-lab-role-with-tests`) and of chapter 12.2 of the course.

## The problem

Sunrise Bakery sets up its order page with one flat playbook, `playbook.yml`: the values, the tasks and the handler all in one play. The branch team wants the same setup with its own port and its own greeting. If they copy the playbook and edit it, you now have two playbooks that drift apart. You want one **role** they can use as it is, with values they can change from their own inventory, and a test that proves the role still does its job. (The bakery is a made-up example.)

## The idea

- A **role** is a folder with fixed names: `defaults/main.yml` (values a caller may change), `tasks/main.yml` (a plain list of tasks, with no `hosts:` line), `handlers/main.yml`, `templates/`. `ansible-galaxy role init` makes the folders.
- `defaults/main.yml` is the weakest place for a variable, so `group_vars/GROUP.yml` and `host_vars/HOST.yml` next to the inventory beat it, and a host's own value beats its group's. The caller changes the role without an edit to it.
- A **handler** runs once at the end of the play, and only when a task that notifies it changed something.
- A **test playbook** applies the role, then reads what landed on the server and proves it: `ansible.builtin.stat` reads the facts of a path (`exists`, `mode`) and changes nothing, `ansible.builtin.slurp` returns a file as base64 text (`b64decode` turns it back), and `ansible.builtin.assert` fails the task when a line of `that:` is false. A test that cannot fail proves nothing, so you also break the role on purpose and watch the test fail.

## Your task

The `TODO` lines in `site.yml` say the same, in order:

1. `roles/bakery` holds the work of `playbook.yml`: `defaults/main.yml` with `bakery_port: 8080` and `bakery_greeting: Fresh bread every morning`, the two tasks in `tasks/main.yml`, the handler `Reload bakery` in `handlers/main.yml`, and `bakery.conf.j2` in `templates/`.
2. `site.yml` is one play for the group `web` that uses the role. web2 gets port 8081 from `host_vars/web2.yml`. Neither the role nor `site.yml` names that port.
3. `roles/bakery/tests/test.yml` applies the role, then proves with `stat`, `slurp` and `assert` that each host's file exists with mode `0644` and holds that host's own port and greeting.
4. `group_vars/web.yml` gives every web host the greeting `Warm rolls from seven`. The handler runs once per server for that change, and a further run reports `changed=0`.

`inventory.ini`, `playbook.yml` and `bakery.conf.j2` are given. Do not edit them.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/test.mjs` | The test **fails** on purpose: the part folder has no role yet. |
| 3 | `node toolkit/fleet.mjs reset` | Two new web servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/playbook.yml` | The starting point: `changed=3` on web1 and web2 (the folder, the config file and the handler). |
| 5 | `node toolkit/ansible.mjs ansible-galaxy role init --init-path challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles bakery` | `- Role bakery was created successfully`. |
| 6 | Move the pieces of `playbook.yml` into the role, write `site.yml` and `host_vars/web2.yml` | TODO 1 and TODO 2. |
| 7 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/site.yml` | Changed on web2 only (the template task and the handler): web1 already had port 8080. |
| 8 | `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini web -b -m ansible.builtin.command -a 'grep port= /etc/bakery/bakery.conf'` | `port=8080` for web1 and `port=8081` for web2. |
| 9 | Write `roles/bakery/tests/test.yml`, then `ANSIBLE_ROLES_PATH=challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles/bakery/tests/test.yml` | `All assertions passed` for both hosts on each assert, `changed=0 ... failed=0`. In PowerShell set the variable first: `$env:ANSIBLE_ROLES_PATH = "challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles"`. |
| 10 | Replace `{{ bakery_port }}` with `8080` in `roles/bakery/templates/bakery.conf.j2`, run the command of step 9 again | It fails on web2, with your `fail_msg` naming port 8081, and passes on web1. Put the template back, then run the command of step 7 once. |
| 11 | Write `group_vars/web.yml`, run the command of step 7 twice, then `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini web -b -m ansible.builtin.command -a 'tail -n 1 /var/log/bakery-reload.log'` | Both hosts print `reloaded with Warm rolls from seven`. The second run reported `changed=0`. |
| 12 | `node challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/run.mjs` | Starts with `fleet reset`. Runs `playbook.yml` once (the starting point), `site.yml` twice and your test once, reads the ports, the greetings and the reload lines, then breaks the template for one more test run (it must fail on web2), puts the template back and repairs web2 with `site.yml`. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c13.p1` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/test.mjs` | The test passes. |

The toolkit always reads the repository's own `ansible.cfg` (the control container sets `ANSIBLE_CONFIG=/work/ansible.cfg`). It has no `roles_path` for this part, so a test playbook inside the role cannot find the role by itself. That is why step 9 gives the roles folder in `ANSIBLE_ROLES_PATH`: the toolkit passes every variable that starts with `ANSIBLE_`. `site.yml` needs no variable, because Ansible also looks in `roles/` next to the playbook.

The course chapter adds `-o` to the commands of steps 8 and 11 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The fleet keeps running after this part, with `/etc/bakery/bakery.conf` and a reload log on web1 and web2. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

In `run.mjs`, on new servers: the flat playbook reports `changed=3` on each host. With every file in place, the first run of `site.yml` reports `changed=2` on each host (the template task and the handler: both hosts get the new greeting, web2 also its own port), and the second run `changed=0`. Your test prints `All assertions passed` four times (two asserts on two hosts) and reports `changed=0 ... failed=0`.

With the broken template your test fails on web2 only:

```text
fatal: [web2]: FAILED! => {
    "msg": "expected port 8081 and greeting Warm rolls from seven"
```

The test applies the role before it reads the file, so the broken run also wrote `port=8080` on web2 (one changed task) and did not run the handler on the failed host. That is the cost of a test playbook that runs against real servers. `run.mjs` reads the ports, greetings and reload lines before that run, and repairs web2 after it.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c13.p1.flat_changed_web1`, `c13.p1.flat_changed_web2` | `changed=` in the recap of `playbook.yml` on new servers. |
| `c13.p1.first_changed_web1`, `c13.p1.first_changed_web2`, `c13.p1.second_changed` | `changed=` in the recaps of the two `site.yml` runs (the second added up over both hosts). |
| `c13.p1.port_web1`, `c13.p1.port_web2`, `c13.p1.greeting_web1`, `c13.p1.greeting_web2` | The `port=` and `greeting=` lines of `/etc/bakery/bakery.conf`, read with `docker exec` after your test. |
| `c13.p1.reload_new_web1`, `c13.p1.reload_new_web2` | Lines of `/var/log/bakery-reload.log` that name `Warm rolls from seven`. |
| `c13.p1.test_failed`, `c13.p1.test_changed`, `c13.p1.test_assert_passed` | The recap of your test on the working role, and the `All assertions passed` lines. |
| `c13.p1.broken_failed_hosts`, `c13.p1.broken_assert_web2`, `c13.p1.broken_msg_names_8081` | The hosts with `failed=1` in the test run with the broken template, what the content assert printed for web2, and whether the output holds `expected port 8081`. |
| `c13.p1.repair_changed_web1` | `changed=` for web1 in the repair run (0: only web2 was broken). |
| `c13.p1.reset_s`, `c13.p1.used_reference` | The reset time, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The servers have no service manager, so the handler writes a log line instead of reloading a web server. It still runs only after a change.

## Stuck?

- `conflicting action statements: hosts, tasks`: `tasks/main.yml` still holds the whole play. Remove the play lines, so the file starts with `- name:` in the first column.
- The branch team cannot change the port from its inventory: the values sit in `vars/main.yml`, which beats the inventory. Move them to `defaults/main.yml`.
- The reload log gains a line on every run: `Reload bakery` sits in `tasks/main.yml` as a plain task. Move it to `handlers/main.yml` and keep `notify:` on the template task.
- `run.mjs` says `roles/bakery/templates/bakery.conf.j2 is missing`, though `site.yml` runs: Ansible also finds a template next to the playbook, so the given `bakery.conf.j2` hides the gap. Put a copy in `roles/bakery/templates/`, so the role works in another project too.
- web1 gets port 8081 too: the port was changed in the defaults or set in the play's `vars:`. Put 8080 back in the defaults and set 8081 in `host_vars/web2.yml` only.
- web2 stays on 8080: `host_vars/web2.yml` is not next to `inventory.ini`, or the port was given with `-e` once.
- `the role 'bakery' was not found` when you run the test: set `ANSIBLE_ROLES_PATH` as in step 9.
- The test fails on a working role, on both hosts: the assert tests `content` without `b64decode`. Decode it first.
- The test fails on web2 only, on a working role: the assert compares with a port you typed. Build the line from `bakery_port`.
- The test passes when the template is broken: it checks only that the file exists, or it never applies the role. Read the content with `slurp`, and put the role under `roles:` before `tasks:`.
- Only web2 gets the new greeting: the greeting sits in `host_vars/web2.yml`. Put it in `group_vars/web.yml`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 13`.

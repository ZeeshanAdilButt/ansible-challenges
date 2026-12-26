# Challenge 15, part 5: design a multi-environment layout (20 minutes)

**Time limit:** 20 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 5: design a multi-environment layout (20 minutes)* (`ansible-interview-multi-env`) and of chapter 18.6 of the course. It is a timed task: note the time on your clock before you read "Your task", and start a 20 minute timer before you make the first folder.

## The problem

The Brightside Gym booking site runs on two servers: web1 is the dev server and web2 is production. One flat `hosts.ini` lists both, and the play sets the values. So both servers get production values, and every run that means dev also reaches production. (The gym is a made-up example.)

An interviewer gives you 20 minutes to split the project into environments, and then asks you to defend the result in three sentences.

## The idea

- One **inventory per environment**: `inventories/dev/hosts.ini` and `inventories/prod/hosts.ini`, each with its own `group_vars/all.yml` beside it. You choose the environment with `-i`, so a dev run cannot reach a production server.
- A play's `vars:` beats every `group_vars` file, and `-e` beats everything. Values that differ per environment must not live in the play.
- `ansible-inventory -i FILE --host NAME` shows what one inventory gives one host, before any playbook runs.
- A **guard** is a first task that fails on purpose. `ansible.builtin.assert` with `default('no')` for a value that may be missing refuses prod unless `-e confirm_prod=yes` is given. Because it is the first task, a refused run changes nothing.

## Your task

1. `inventories/dev/hosts.ini` lists web1 and `inventories/prod/hosts.ini` lists web2, each with `group_vars/all.yml`: dev has `gym_env: dev` and `gym_db: db-dev.gym.internal`, prod has `gym_env: prod` and `gym_db: db-prod.gym.internal`. Each `hosts.ini` keeps the two `[all:vars]` login lines of the fleet from the flat file.
2. `site.yml` is the one playbook for both, and sets no environment value.
3. The flat `hosts.ini` is gone.
4. The first task refuses a prod run unless `-e confirm_prod=yes` is given, and a dev run needs no confirm.
5. Each server holds its own values in `/etc/gym/env.conf`, and further runs change nothing.

Then write your time and your answers at the end of this file, under "Your answers".

## Steps

The fleet must be running (`node toolkit/fleet.mjs up`). Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-15-interview-timed-tasks/part-5-multi-env/test.mjs` | The test **fails** on purpose and names the first missing file. |
| 2 | `node toolkit/fleet.mjs reset` | New servers. |
| 3 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml` | The flat project once: both web hosts now have `env=prod` in `/etc/gym/env.conf`. **Start your timer.** |
| 4 | Make the two inventories and their `group_vars` | TODO 1. |
| 5 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/dev/hosts.ini --host web1` | `"gym_env": "dev"` and `"gym_db": "db-dev.gym.internal"`. Run it with `prod` and `web2` too. |
| 6 | Delete the play's `vars:` and the flat `hosts.ini`, add the guard as the first task | TODO 2 and TODO 3. |
| 7 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/dev/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml` | web1 changes its file to the dev values, and the guard reports ok. |
| 8 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml` | Fails at the first task with your message: `changed=0` and `failed=1` for web2. |
| 9 | The command of step 8 with `-e confirm_prod=yes` at the end | web2 reports `changed=0`: it already had the prod values. **Stop the timer.** |
| 10 | `node challenges/challenge-15-interview-timed-tasks/part-5-multi-env/run.mjs --minutes <N>` | Starts with `fleet reset`. Runs dev, runs prod without the confirm and checks that web2 was not changed, runs prod with the confirm, runs both again, reads each server's file. Saves the facts and your time. Add `--record` to write `results.md` and `chart.svg`. |
| 11 | `node toolkit/show-facts.mjs c15.p5` | Shows the saved numbers. |
| 12 | `node --test challenges/challenge-15-interview-timed-tasks/part-5-multi-env/test.mjs` | The test passes once you have also written your answers below. |

`<N>` is the minutes you took, a whole number. `--minutes` also writes it on the "My time" line, and instead of `--minutes` you can write it there yourself, on the line under "Your answers"; `run.mjs` and the test read it there. The fleet keeps running after this part, with `/etc/gym/env.conf` holding the dev values on web1 and the prod values on web2.

## What you should see

The refused prod run, on new servers in `run.mjs`:

```text
TASK [Refuse production without confirm_prod=yes] ******************************
[ERROR]: Task failed: Action failed: This is production. Run again with -e confirm_prod=yes.
Origin: /work/challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml, with the line and column of the guard
fatal: [web2]: FAILED! => {
    "assertion": "gym_env != 'prod' or (confirm_prod | default('no')) == 'yes'",
    "changed": false,
    "evaluated_to": false,
    "msg": "This is production. Run again with -e confirm_prod=yes."
}
...
web2                       : ok=1    changed=0    unreachable=0    failed=1    skipped=0 ...
```

`ok=1` is the fact gathering. The stat after it says `"exists": false` for `/etc/gym` on web2. Then the confirmed run writes the folder and the file (`changed=2`), and the runs after it report `changed=0` for dev and for prod.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p5.dev_hosts`, `c15.p5.prod_hosts` | The hosts in `ansible-inventory --list` of each inventory (JSON). |
| `c15.p5.dev_values`, `c15.p5.prod_values` | `gym_env` and `gym_db` in `ansible-inventory --host web1` (dev) and `--host web2` (prod). |
| `c15.p5.flat_inventory_gone`, `c15.p5.site_sets_values` | Whether `hosts.ini` is gone, and whether a line of `site.yml` (comments left out) sets `gym_env` or `gym_db`. |
| `c15.p5.dev_first_rc` | The exit code of the first dev run (0: dev needs no confirm). |
| `c15.p5.guard_rc`, `c15.p5.guard_failed_web2`, `c15.p5.guard_changed_web2` | The exit code of the prod run without the confirm, and `failed=` and `changed=` for web2 in its recap. |
| `c15.p5.guard_web2_untouched` | true when `/etc/gym` does not exist on web2 after that run (read with `docker exec`). |
| `c15.p5.prod_confirm_rc`, `c15.p5.dev_again_changed`, `c15.p5.prod_again_changed` | The exit code of the confirmed prod run, and `changed=` in the second dev and prod runs. |
| `c15.p5.env_web1`, `c15.p5.env_web2` | The lines of `/etc/gym/env.conf` on each host, joined with `\|`. |
| `c15.p5.minutes_taken`, `c15.p5.time_limit_min` | The minutes you gave with `--minutes` (or on the "My time" line below), and the limit, 20. |
| `c15.p5.reset_s`, `c15.p5.used_reference` | The reset time, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The `-i` paths are paths inside the repository, as the control container sees them. The desktop lab runs ansible-core 2.16, where `-i inventories/dev` (a folder) skips `hosts.ini`; on the fleet's 2.21 it does not, but pass the file anyway, as the steps do.

## Stuck?

- web1 still gets `env=prod`: the play's `vars:` still sets `gym_env`. Delete the `vars:` block; play values beat `group_vars`.
- Both environments get the same values: the values sit in `group_vars/` next to `site.yml`. Move them into each `inventories/ENV/group_vars/all.yml`.
- `ansible-inventory` shows no host, or the run is `UNREACHABLE`: a new `hosts.ini` lost the `[all:vars]` login lines of the fleet. Copy them from the flat file.
- A prod run without the confirm changed web2, then failed: the guard is not the first task. Move it to the top of `tasks:`.
- The dev run fails at the guard: the guard tests only `confirm_prod`. Test `gym_env != 'prod'` too, so only prod asks.
- `'confirm_prod' is undefined`: use `confirm_prod | default('no')`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

## Your answers

**My time:** ___ minutes

My three sentences (separation, values, guard, each with its cost):

1. TODO
2. TODO
3. TODO

A teammate proposes to put `gym_db` in the play's `vars:` so it is easy to find. Why does a reviewer reject it?

TODO

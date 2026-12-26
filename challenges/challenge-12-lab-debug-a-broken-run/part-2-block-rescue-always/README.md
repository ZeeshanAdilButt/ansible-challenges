# Challenge 12, part 2: catch a failure and clean up

**Time:** about 50 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 14: catch a failure and clean up* (`ansible-lab-block-rescue-always`) and of chapter 7.3 of the course.

## The problem

Wheel Works, a bike repair shop, deploys release v2 of its booking page with a playbook that copies the release, switches a `current` link to it and runs a self-test. When the self-test fails, the play stops on that host, and the host is left on v2, a release that does not work. Worse, one host prints `ERROR` and still exits 0, so Ansible calls it a success. You want a deploy that puts a failed host back on v1, writes down why, and logs every run, whatever happened. (Wheel Works is a made-up example.)

## The idea

- A `block` groups tasks. When a task in the block fails on a host, the rest of the block is skipped there and the `rescue` tasks run. `always` tasks run in every case.
- A rescued host counts as `rescued=1`, not failed, and the run ends with exit code 0.
- Inside `rescue`, `ansible_failed_task.name` holds the name of the task that failed.
- `failed_when` replaces Ansible's own idea of failed with your condition on a registered result. It replaces it, so keep the exit-code test (`rc != 0`) and add the words with `or`.
- `changed_when: false` belongs on a task that only reads, such as a self-test.

The practice fleet has no web3, so db1 plays its part: the host whose self-test prints `ERROR` and exits 0. The deploy runs on all three hosts.

## Your task

Open `deploy.yml` in this folder. Fix it in three passes, as the `TODO` lines say, and run it after each pass:

1. The copy, the switch to v2 and the self-test sit in one `block`. A `rescue` points `/srv/shop/current` back at `/srv/shop/releases/v1` and appends `HOST rolled back` to `/var/log/shop-rollback.log`. An `always` task appends `deploy run on HOST` to `/var/log/shop-deploy.log`.
2. The self-test fails when it exits with a code other than 0, and also when its output holds `ERROR`. It never counts as a change.
3. The rollback line becomes `HOST rolled back: TASK`, with the name of the task that failed.

`prepare.yml` is given. Do not edit it. It puts release v1 and the self-test on every host. `releases/v2/` in this folder is the new release.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/prepare.yml` | Release v1 and the self-test on web1, web2 and db1. |
| 5 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml` | The deploy as it is given fails on web2 with exit code 2. |
| 6 | `node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'readlink /srv/shop/current'` | All three hosts point at v2: web2 stopped after the switch. |
| 7 | Edit `deploy.yml` (TODO 1), then steps 5 and 6 again | web2 is back on v1 with `rescued=1`, the run exits with 0. db1 is still on v2. |
| 8 | `node toolkit/ansible.mjs ansible db1 -m ansible.builtin.command -a /usr/local/bin/shop-selftest` | `rc=0` and `ERROR: payments service down`. |
| 9 | Edit `deploy.yml` (TODO 2 and 3), then step 5 again | db1 rolls back too. |
| 10 | `node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'tail -n 1 /var/log/shop-rollback.log'` | web2 and db1 print their name and `rolled back: Run the self-test`. web1 fails with no such file: it never rolled back. |
| 11 | `node challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/run.mjs` | Checks your file, starts with `fleet reset`, runs `prepare.yml`, runs your deploy twice, counts the log lines each run added, reads where each host points, then runs once with `--limit web1`. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 12 | `node toolkit/show-facts.mjs c12.p2` | Shows the saved numbers. |
| 13 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/test.mjs` | The test passes. |

The course chapter adds `-o` to the ad hoc commands for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The fleet keeps running after this part: web1 on v2, web2 and db1 on v1, with the logs. `node toolkit/fleet.mjs reset` removes it again.

## What you should see

When the deploy is done, a second run ends with this recap (from a local run of the model answer with ansible-core 2.21.6 and three local hosts; the order of the lines may differ):

```text
db1                        : ok=5    changed=4    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0
web1                       : ok=4    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
web2                       : ok=5    changed=4    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0
```

web1 changes one thing per run, its deploy line. web2 and db1 switch to v2, fail the test, switch back and write two lines: four changes, and `rescued=1`. The run exits with 0. Each run adds one line to the deploy log on every host, one rollback line on web2 and db1, and none on web1.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c12.p2.first_exit`, `c12.p2.second_exit` | The exit codes of the two deploys. |
| `c12.p2.second_failed`, `c12.p2.second_changed_web1`, `c12.p2.second_rescued_web2`, `c12.p2.second_rescued_db1` | The recap of the second deploy: `failed=` plus `unreachable=` added up, `changed=` for web1, `rescued=` for web2 and db1. |
| `c12.p2.link_web1`, `c12.p2.link_web2`, `c12.p2.link_db1` | The last part of `readlink /srv/shop/current` on each host, read with `docker exec` (`v1` or `v2`). |
| `c12.p2.deploy_added_<host>`, `c12.p2.rollback_added_<host>` | Lines in `/var/log/shop-deploy.log` and `/var/log/shop-rollback.log` after the second deploy, less the lines after the first. |
| `c12.p2.rollback_log_web1` | Whether web1 has a rollback log at all (it must not). |
| `c12.p2.last_rollback_web2`, `c12.p2.last_rollback_db1`, `c12.p2.deploy_line_web1` | The last line of the rollback log on web2 and db1, and of the deploy log on web1. |
| `c12.p2.limit_web1_changed` | `changed=` for web1 in a run with `--limit web1`. |
| `c12.p2.reset_s`, `c12.p2.playbook_file`, `c12.p2.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part.

## Stuck?

- web2 stays on v2 and the run exits with 2: there is no `rescue:`, or it is indented inside the block. Put `rescue:` at the same indent as `block:`.
- web2 has a rollback line but still points at v2: the rescue only writes the log. Add a `file` task with `src: /srv/shop/releases/v1`, `dest: /srv/shop/current`, `state: link`.
- `run.mjs` says `always:` is missing, though every host logged: the log task sits after the block. Move it under `always:`.
- web2 moves to v2 again after you add `failed_when`: the condition tests only `'ERROR' in selftest.stdout`, and web2 prints to stderr with exit code 2. Test both: `selftest.rc != 0 or 'ERROR' in selftest.stdout`.
- web1 rolls back too: the condition is the wrong way round, such as `not in`.
- web1 reports `changed=2` on a quiet run: the self-test still counts as a change. Add `changed_when: false`.
- `Colons in unquoted values must be followed by a non-space character`: the rollback line holds `rolled back: ` in an unquoted value. Put single quotes around the whole shell command.
- The rollback line holds a long dictionary: it uses `{{ ansible_failed_task }}`. Use one field: `{{ ansible_failed_task.name }}`.
- `Could not find or access 'releases/v2/'`: the copy task's `src:` is not `releases/v2/`, the folder next to `deploy.yml`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 12`.

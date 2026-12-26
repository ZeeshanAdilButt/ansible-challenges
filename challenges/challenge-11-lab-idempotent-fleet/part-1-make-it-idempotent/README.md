# Challenge 11, part 1: make a playbook idempotent

**Time:** about 60 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 10: make a playbook idempotent* (`ansible-lab-make-it-idempotent`) and of chapter 4.2 of the course.

## The problem

Corner Books, a small bookshop, sets up its two web servers with a playbook that a busy colleague wrote in shell. It creates an account, makes a folder, appends the opening hours to a config file, runs a database migration and runs a check script. It has already run twice. The config file holds `open=9` twice, and the migration has run twice on each server. (The bookshop is a made-up example.)

Every run changes something, so you can never tell a real change from noise. You want a playbook whose second run says "nothing to do".

## The idea

A task is **idempotent** when you can run it again and again with the same result. The test is the recap of a second run with nothing changed in between: it must say `changed=0`.

- A **module** such as `ansible.builtin.user`, `ansible.builtin.file` or `ansible.builtin.copy` looks at the server first and acts only on a difference. On a second run it reports `ok`.
- `ansible.builtin.command` and `ansible.builtin.shell` run their text every time and always report `changed`. Ansible cannot know what the text did.
- `creates: PATH` (an option of the command module) skips the command when the path exists. It looks at the path, never inside it. It is the honest guard for a one-time script that has no module.
- `changed_when: false` (a task keyword, not a module option) changes only the report. It is true for a task that only reads, and a lie for a task that writes.

## Your task

Open `site.yml` in this folder. Fix it in three passes, as the `TODO` lines say, and run it twice after each pass:

1. The account `bookseller`, the folder `/srv/shop` and the file `/srv/shop/shop.conf` with exactly one line, `open=9`, with `user`, `file` and `copy` (or `lineinfile`, if you also remove the extra line).
2. The migration `/usr/local/bin/shop-migrate` stays a `command` task, but runs only when its marker file is missing (`creates:`).
3. The check `/usr/local/bin/shop-check` stays a `command` task and reports `ok` (`changed_when: false`).

`prepare.yml` is given. Do not edit it. It puts the two scripts on the web hosts.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/test.mjs` | The test **fails** on purpose. The message names the first thing that is still wrong. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/prepare.yml` | Copies the two scripts to web1 and web2. Nothing on db1. |
| 5 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/site.yml` (twice) | The shell version: both recaps show `changed=5` for web1 and for web2. |
| 6 | `node toolkit/ansible.mjs ansible web -m command -a 'cat /srv/shop/shop.conf'` | Each host prints `open=9` twice. That is the drift the desktop lab starts with. |
| 7 | Edit `challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/site.yml` | Pass 1 (TODO 1), then pass 2 (TODO 2), then pass 3 (TODO 3). |
| 8 | The command of step 5, twice, and `node toolkit/ansible.mjs ansible web -m command -a 'wc -l /var/log/shop-migrate.log'` | After each pass. The second run shows `changed=2` per host after pass 1, `changed=1` after pass 2, `changed=0` after pass 3. The log stops growing once `creates:` is in. |
| 9 | `node challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/run.mjs` | Starts with `fleet reset`. Runs `prepare.yml`, then your `site.yml` twice on new servers, reads the config file and the migration log. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 10 | `node toolkit/show-facts.mjs c11.p1` | Shows the saved numbers. |
| 11 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/test.mjs` | The test passes. |

The fleet keeps running after this part, with the scripts, the account, `/srv/shop/shop.conf` and one migration on web1 and web2. `node toolkit/fleet.mjs reset` removes it again.

## What you should see

While you fix the file (step 8), on the drifted servers: after pass 1 the account, folder and config tasks say `ok` on the second run, and the migration and the check still say `changed`. The log line count stays at 2 once `creates:` is in, because the guard prevents a new run; it does not undo the two old ones.

In `run.mjs`, on new servers:

```text
web1                       : ok=6    changed=4    unreachable=0    failed=0    skipped=0 ...
web2                       : ok=6    changed=4    unreachable=0    failed=0    skipped=0 ...
```

for the first run (the account, the folder, the file and the migration; the check reads, so it says `ok`), and `changed=0` on both hosts for the second run. The config file holds one line, `open=9`. The migration log holds one line: the first run migrated, and the second run found `/var/lib/shop/schema-v2` and skipped the script. A skipped `creates:` task says `ok`, not `skipping`.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c11.p1.first_changed_web1`, `c11.p1.first_changed_web2` | `changed=` in the `PLAY RECAP` of the first run on new servers. |
| `c11.p1.second_changed_web1`, `c11.p1.second_changed_web2`, `c11.p1.second_failed` | `changed=` per host, and `failed=` plus `unreachable=` added up, in the recap of the second run. |
| `c11.p1.migrate_second_web1`, `c11.p1.check_second_web1` | What the migration task and the check task printed for web1 in the second run (`ok` or `changed`). |
| `c11.p1.conf_web1`, `c11.p1.conf_web2` | The lines of `/srv/shop/shop.conf`, read with `docker exec` after the second run, joined with `\|`. |
| `c11.p1.migrate_log_lines_web1`, `c11.p1.migrate_log_lines_web2` | Lines in `/var/log/shop-migrate.log` after the two runs. |
| `c11.p1.reset_s` | Seconds that `fleet reset` took before this part started. |
| `c11.p1.playbook_file`, `c11.p1.used_reference` | The playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The servers are containers with no systemd; this part starts no service.

## Stuck?

- The file still holds `open=9` twice after pass 1: `lineinfile` adds a missing line but leaves copies that are already there. Use `copy` with `content: "open=9\n"`, which owns the whole file.
- `conflicting action statements: ansible.builtin.command, creates`: `creates:` sits at the task level. Put it under the module, next to `cmd:`.
- `Unsupported parameters for (ansible.legacy.command) module: changed_when`: `changed_when` sits under the module. Move it out one level, to the same indent as `ansible.builtin.command:`.
- The migration log still grows with `creates:` in place: `creates:` names a path the script never makes. Read the script in `prepare.yml` and use its marker, `/var/lib/shop/schema-v2`.
- `changed=0`, but the migration log still grows: `changed_when: false` on the migration hides the run. Use `creates:` on the migration, and keep `changed_when: false` for the check only.
- A syntax error: run `node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/site.yml --syntax-check` and read the line it names.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 11`.

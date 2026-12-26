# Challenge 11, part 3: find the value that won

**Time:** about 45 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 12: find the value that won* (`ansible-lab-variable-precedence`) and of chapter 4.4 of the course.

## The problem

Quick Spoke, a bike shop, runs on web1 and web2. web2 also runs the repair booking page, so it must listen on its own port, 8030. Someone wrote 8030 into `host_vars/web2.yml`, ran the playbook, and web2 still listens on 8020. Five places in this folder set `shop_port`. One of them wins on web2, and it is not the one you expect.

The quick fix is `-e shop_port=8030`. It works once, and it is wrong: it beats every place for every host, so web1 gets 8030 too, and the next person who runs the playbook without it breaks web2 again.

## The idea

**Variable precedence** is the order in which Ansible picks a value when several places set it. From weak to strong, for the places in this part:

1. the role's `defaults/main.yml` (weakest on purpose, so anything can override it),
2. `group_vars/all.yml`,
3. `group_vars/GROUP.yml`,
4. `host_vars/HOST.yml`,
5. the play's `vars:`,

and extra vars from `-e` above everything. Two tools tell you who won:

- `ansible-inventory --host NAME` shows only the inventory places (2 to 4, and not the role or the play).
- A `debug` task with `var: NAME` prints the value as the play sees it. In check mode (`--check`) it prints without changing anything.

When the inventory and the server disagree, the winner is outside the inventory.

## Your task

The values meant for each place:

| Place | `shop_port` |
|---|---|
| `roles/bikeshop/defaults/main.yml` (do not edit) | 8000 |
| `group_vars/all.yml` | 8010 |
| `group_vars/web.yml` | 8020 |
| `host_vars/web2.yml` | 8030 |
| the play's `vars:` in `site.yml` | 8020, which is the problem |

1. Find which place wins on web2, with `ansible-inventory --host web2` and a `debug` task in `site.yml` (TODO 1).
2. Fix that place, so web1 gets 8020 and web2 gets 8030, without `-e` and without editing the role or the inventory files (TODO 2).

## Steps

The fleet must be running (`node toolkit/fleet.mjs up`). Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/test.mjs` | The test **fails** on purpose. Read the message. |
| 2 | `node toolkit/fleet.mjs reset` | Two new web servers. |
| 3 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/site.yml` | The project as it is: `changed=2` on each web host (the folder and the port file). |
| 4 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini --host web2` | `"shop_port": 8030`, the host file's value. |
| 5 | `node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini web -m command -a 'cat /etc/shop/port.conf'` | Both hosts say `port=8020`. The inventory and the server disagree. |
| 6 | Add the `debug` task (TODO 1), then the command of step 3 with `--check` at the end | `"shop_port": 8020` for both hosts: the value of the play's `vars:`. |
| 7 | Delete `shop_port` from the play (and the empty `vars:` key), then the `--check` command again | 8020 for web1 and 8030 for web2. |
| 8 | The command of step 3, twice, without `-e` | The first run changes web2 only. The second reports `changed=0` on both. |
| 9 | `node challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/run.mjs` | Checks that the role and the inventory files still hold their values, starts with `fleet reset`, reads `--host web2`, runs your `site.yml` twice without `-e` and once with `--check`, reads both port files. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 10 | `node toolkit/show-facts.mjs c11.p3` | Shows the saved numbers. |
| 11 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/test.mjs` | The test passes. |

The fleet keeps running after this part, with `/etc/shop/port.conf` on web1 (`port=8020`) and web2 (`port=8030`). `node toolkit/fleet.mjs reset` removes it again.

The course chapter adds `-o` to the command of step 5 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

## What you should see

The debug task in check mode, after your fix:

```text
TASK [Show the port this play uses] ********************************************
ok: [web1] => {
    "shop_port": 8020
}
ok: [web2] => {
    "shop_port": 8030
}
```

Before the fix it prints 8020 twice. In `run.mjs`, on new servers, the first run reports `changed=2` on each web host, the second `changed=0`, and the check-mode run has nothing left to change. A web1 change in step 8 would mean you moved more than you meant.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c11.p3.inventory_web1_port`, `c11.p3.inventory_web2_port` | `shop_port` in `ansible-inventory --host web1` and `--host web2` (JSON). |
| `c11.p3.play_sets_port` | Whether a line of `site.yml` (comments left out) still sets `shop_port:`. Must be false. |
| `c11.p3.places_kept` | true when the role default and the three files in `group_vars` and `host_vars` hold 8000, 8010, 8020 and 8030 (the run stops otherwise). |
| `c11.p3.debug_web1`, `c11.p3.debug_web2` | What your debug task printed in the `--check` run. |
| `c11.p3.first_changed_web1`, `c11.p3.first_changed_web2`, `c11.p3.second_changed`, `c11.p3.check_changed` | `changed=` in the recaps of the first run (per host), the second run and the check-mode run (added up). |
| `c11.p3.port_web1`, `c11.p3.port_web2` | `/etc/shop/port.conf` on each host, read with `docker exec`. |
| `c11.p3.reset_s`, `c11.p3.playbook_file`, `c11.p3.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part.

## Stuck?

- web1 also has `port=8030`: the run used `-e shop_port=8030`, which beats every place for every host. Run again without `-e`.
- web2 still has `port=8020` after the fix: the playbook has not run since. Files on a server change only when a play runs.
- Both hosts still get the same port: the play's `vars:` still sets `shop_port`, maybe to a new number. Remove the line from the play.
- web1 gets a port other than 8020, or `run.mjs` says a file should still hold a value: a file in `group_vars`, `host_vars` or the role was edited. Put its value back.
- `debug` says the variable is undefined (2.21 prints `<< error 1 - 'shop_prot' is undefined >>` for a typo): `var:` names a different variable. Write `var: shop_port`, with no braces.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 11`.

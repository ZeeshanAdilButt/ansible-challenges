# Challenge 11, part 2: a two-tier fleet from one inventory

**Time:** about 60 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 11: a two-tier fleet from one inventory* (`ansible-lab-two-tier-fleet`) and of chapter 4.3 of the course.

## The problem

Your shop has two tiers: two web servers and one database server. They need different values, and web2 needs a value of its own. If you type the values into the playbook, or into one long inventory line per host, the next new server gets the wrong one. You want one inventory, a small file per group and per host, and one playbook that writes the right file on each tier.

## The idea

- An INI **inventory** lists hosts under `[group]` headers. A header `[shop:children]` makes `shop` a **parent group**: its members are the groups listed under it, so a host belongs to its own group and to every group above it.
- `group_vars/GROUP.yml` and `host_vars/HOST.yml` next to the inventory hold the values. A host file beats a group file.
- `ansible-inventory --host NAME` prints the merged inventory values of one host.
- A **template** is a file with `{{ ... }}` holes that the `template` module fills on each host. `inventory_hostname` is the name of the host, and `groups['db']` is the list of hosts in the group `db`.
- A play names its hosts, so two plays in one file can serve two tiers.

## Your task

Write these files in this folder (the `TODO` lines in `site.yml` list them in order):

1. `inventory.ini`: web1 and web2 in `web`, db1 in `db`, both groups in a parent group `shop`. No values in it: `group_vars/all.yml` is given and already holds the login settings of the fleet.
2. `group_vars/web.yml` with `shop_port: 8080`, `group_vars/db.yml` with `db_port: 5432`, and `host_vars/web2.yml` with `shop_port: 8081`.
3. `templates/app.conf.j2` with `host = `, `port = ` and `db_host = ` lines, from `inventory_hostname`, `shop_port` and `groups['db'][0]`. `templates/db.conf.j2` with `port = ` and one `allow = NAME` line per web host, from a loop over `groups['web']`. Neither template types a server name.
4. `site.yml`: a play for `web` that makes `/etc/shop` and writes `/etc/shop/app.conf`, and a play for `db` that makes `/etc/shop` and writes `/etc/shop/db.conf`.

## Steps

The fleet must be running (`node toolkit/fleet.mjs up`). Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/test.mjs` | The test **fails** on purpose and names the first missing file, `inventory.ini`. |
| 2 | Write `inventory.ini` in the part folder | The three hosts in two groups, both in `shop`. |
| 3 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini --graph` | `@shop:` with `@web:` and `@db:` inside it. |
| 4 | `node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini shop -m ping` | Three SUCCESS answers. |
| 5 | Write `group_vars/web.yml`, `group_vars/db.yml`, `host_vars/web2.yml` | The values. |
| 6 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini --host web2` | `"shop_port": 8081` next to the login settings. Ask for web1 and db1 too. |
| 7 | Write `templates/app.conf.j2`, `templates/db.conf.j2` and the two plays in `site.yml` | The files and the playbook. |
| 8 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/site.yml` | On new servers each host reports `changed=2`: the folder and its file. |
| 9 | `node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini shop -b -m command -a 'cat /etc/shop/app.conf /etc/shop/db.conf'` | Each host prints the file it has, and an error for the one it should not have. |
| 10 | `node challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/run.mjs` | Starts with `fleet reset`. Draws the inventory, pings `shop`, reads the values of each host, runs your playbook twice, saves the second run in `second-run.txt`, reads the three files. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 11 | `node toolkit/show-facts.mjs c11.p2` | Shows the saved numbers. |
| 12 | `node --test challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/test.mjs` | The test passes. |

The fleet keeps running after this part, with `/etc/shop/app.conf` on web1 and web2 and `/etc/shop/db.conf` on db1. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

The files, read by `run.mjs` with `docker exec`:

```text
web1: host = web1 | port = 8080 | db_host = db1
web2: host = web2 | port = 8081 | db_host = db1
db1:  port = 5432 | allow = web1 | allow = web2
```

In the ad hoc read of step 9, web1 and web2 fail on `/etc/shop/db.conf` and db1 fails on `/etc/shop/app.conf` (`No such file or directory`). Ansible marks those hosts as failed for this read. That is what you want to see: each file is only on its own tier.

The first run reports `changed=2` on each host, the second run `changed=0` on all three. `second-run.txt` holds that second run. Add web3 to `[web]` in your head and follow the files: it would get its own `app.conf`, and db1 one more `allow` line.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c11.p2.shop_children` | The children of `shop` in `ansible-inventory --list` (JSON), sorted. |
| `c11.p2.ping_success` | Lines with `\| SUCCESS` from `ansible shop -m ping`. |
| `c11.p2.inventory_values` | Lines in `inventory.ini` with `=` (comments left out). Must be 0. |
| `c11.p2.web1_shop_port`, `c11.p2.web2_shop_port`, `c11.p2.db1_db_port` | `ansible-inventory --host web1`, `--host web2` and `--host db1`. |
| `c11.p2.templates_type_names` | Whether a template holds `web1`, `web2` or `db1`. Must be false. |
| `c11.p2.first_changed_web1`, `_web2`, `_db1` | `changed=` per host in the recap of the first run. |
| `c11.p2.second_quiet_hosts` | Hosts with `changed=0` and `failed=0` in the recap of the second run (also saved in `second-run.txt`). |
| `c11.p2.app_conf_web1`, `c11.p2.app_conf_web2`, `c11.p2.db_conf_db1`, `c11.p2.db_allow_lines` | The lines of each file, read with `docker exec`, joined with `\|`, and the number of `allow =` lines. |
| `c11.p2.wrong_tier_files` | `db.conf` files on web hosts plus an `app.conf` on db1. Must be 0. |
| `c11.p2.reset_s`, `c11.p2.inventory_file`, `c11.p2.used_reference` | The reset time, the inventory the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The `-i` path is a path inside the repository, as the control container sees it.

## Stuck?

- `@shop:` lists `web` and `db` as hosts: the header is `[shop]`, which lists hosts. Write `[shop:children]`.
- `ansible-inventory --host web1` shows 8081: the web2 value went into `group_vars/web.yml`. Put 8080 in the group file and 8081 in `host_vars/web2.yml`.
- `--host web2` shows no `shop_port` from its file: the file is not named after the host, or the folders sit elsewhere. Name it `host_vars/web2.yml`, in this folder next to `inventory.ini`.
- `inventory.ini holds 2 line(s) with "="`: you copied the login settings into the inventory. Remove them; `group_vars/all.yml` has them.
- `'shop_port' is undefined` on db1: the web play runs on `shop` or `all`. Set `hosts: web` on the play that writes `app.conf`.
- `Destination directory /etc/shop does not exist`: the template runs before the folder exists. Add a `file` task with `state: directory` first, in both plays.
- web2 has `port = 8080`: a `vars:` block in the play sets `shop_port`, and play vars beat `host_vars`. Remove `shop_port` from the play.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 11`.

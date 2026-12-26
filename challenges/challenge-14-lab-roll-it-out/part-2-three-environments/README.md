# Challenge 14, part 2: one repository, three environments

**Time:** about 60 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 20: one repository, three environments* (`ansible-lab-multi-environment-layout`) and of chapter 15.3 of the course.

## The problem

The pool booking shop has a dev server, a staging server and a production server. Its project is flat: one inventory with every host in one group, and one `site.yml` with the prod values typed in. So every server, dev included, got the prod file, and the next person who runs the playbook "just to test" changes production. (The shop is a made-up example.)

You want one repository where the folder after `-i` decides which environment you change and which values it gets, where a run with no `-i` lands on dev, and where prod refuses to run unless you say so.

## The idea

- An **environment** is a set of hosts with its own values: dev, staging, prod. Here each one has its own inventory folder, `inventories/ENV/hosts.ini`, with a `group_vars/all.yml` next to it. Ansible reads `group_vars` next to the inventory and next to the playbook, and nowhere else.
- One shared playbook, `playbooks/site.yml`, uses a **role**, `roles/shop_web`: its steps in `tasks/`, its template in `templates/`, its weakest values in `defaults/`.
- A **guard** is a cheap first check that refuses the wrong target before any change. Under `pre_tasks:` it runs before the roles. `-e` beats every other place a value can live, so `-e confirm_prod=yes` is a word the person has to type.
- The project's `ansible.cfg` makes dev the inventory of a run with no `-i`. **In this repository the toolkit always points Ansible at the repository's own `ansible.cfg`** (the control container sets `ANSIBLE_CONFIG=/work/ansible.cfg`), so your commands pass `-i` every time and the roles folder as the variable `ANSIBLE_ROLES_PATH`. `run.mjs` reads your `ansible.cfg` for one run with no `-i`, as the desktop lab does.

The three environments are three hosts of the practice fleet: web1 for dev, web2 for staging, db1 standing in for prod.

## Your task

The old `site.yml` and `inventory.ini` are in this folder. The `TODO` lines in `site.yml` list every file to write:

1. `inventories/dev/hosts.ini` (web1), `inventories/staging/hosts.ini` (web2), `inventories/prod/hosts.ini` (db1), each in group `web`, each with the fleet's login lines under `[all:vars]` (`ansible_user=ansible` and `ansible_ssh_private_key_file=/home/learner/.ssh/id_ed25519`), each with a `group_vars/all.yml` that sets `shop_env` and `shop_port` (dev 8080, staging 8081, prod 80).
2. A role `roles/shop_web` that writes `/etc/shop/env.conf` from a template with the line `# Managed by Ansible, role shop_web`, then `env=` and `port=`.
3. `playbooks/site.yml`, one play on `web` that uses the role.
4. `ansible.cfg`: `inventory = inventories/dev/hosts.ini`, `roles_path = roles`, and `host_key_checking = False` and `interpreter_python = auto_silent` as in the fleet's own file.
5. The first task, under `pre_tasks:`, refuses prod unless the run passes `-e confirm_prod=yes`.
6. Delete the old `site.yml` and `inventory.ini`.

`prepare.yml` is given. Do not edit it. It writes the old prod file to web1, web2 and db1.

## Steps

Run these in the root folder of your repository. In PowerShell, set the variable first with `$env:ANSIBLE_ROLES_PATH = "challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles"` and leave the `ANSIBLE_ROLES_PATH=...` prefix off the commands.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-14-lab-roll-it-out/part-2-three-environments/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-14-lab-roll-it-out/part-2-three-environments/prepare.yml` | The old prod file on all three hosts. |
| 5 | Write the three inventory folders (TODO 1) | |
| 6 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini --host web2` | `shop_env` staging and `shop_port` 8081 next to the login values. |
| 7 | Write the role, `playbooks/site.yml` and `ansible.cfg` (TODO 2 to 4) | |
| 8 | `ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/dev/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml` | dev: web1 gets its file. Without the variable: `The role 'shop_web' was not found`. |
| 9 | Add the guard (TODO 5), then the command of step 8 with `inventories/prod/hosts.ini` | `fatal: [db1]: FAILED!` with your message, exit code 2, no line of the role. |
| 10 | The command of step 8 with `inventories/staging/hosts.ini`, then with `inventories/prod/hosts.ini` and `-e confirm_prod=yes` at the end | web2 and db1 get their files. |
| 11 | `node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'cat /etc/shop/env.conf'` | The fleet's own inventory reaches all three: each host has its own values. |
| 12 | Delete `site.yml` and `inventory.ini` (TODO 6) | |
| 13 | `node challenges/challenge-14-lab-roll-it-out/part-2-three-environments/run.mjs` | Starts with `fleet reset`, runs `prepare.yml`, reads each inventory, pings through each, runs your playbook with no `-i` (with your `ansible.cfg`) and against each environment twice, tries prod without the word and with `confirm_prod=no`, runs check mode on staging and prod, reads the three files. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 14 | `node toolkit/show-facts.mjs c14.p2` | Shows the saved numbers. |
| 15 | `node --test challenges/challenge-14-lab-roll-it-out/part-2-three-environments/test.mjs` | The test passes. |

To make a run with no `-i` yourself, open a shell in the control container with `node toolkit/fleet.mjs shell control`, then type `cd /work/challenges/challenge-14-lab-roll-it-out/part-2-three-environments && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-playbook playbooks/site.yml`. The recap lists web1 only. `exit` leaves the shell.

The course chapter adds `-o` to the command of step 11. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The fleet keeps running after this part, with `/etc/shop/env.conf` from the role on each host. `node toolkit/fleet.mjs reset` removes it again.

## What you should see

The refused prod run:

```text
TASK [Refuse prod unless asked] ************************************************
[ERROR]: Task failed: Action failed: This is prod. Run again with -e confirm_prod=yes
Origin: /work/challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml:8:7
...
fatal: [db1]: FAILED! => {
    "assertion": "shop_env != 'prod' or (confirm_prod | default('no')) == 'yes'",
    "changed": false,
    "evaluated_to": false,
    "msg": "This is prod. Run again with -e confirm_prod=yes"
}

PLAY RECAP *********************************************************************
db1                        : ok=0    changed=0    unreachable=0    failed=1    skipped=0 ...
```

The files at the end:

```text
web1: # Managed by Ansible, role shop_web | env=dev | port=8080
web2: # Managed by Ansible, role shop_web | env=staging | port=8081
db1:  # Managed by Ansible, role shop_web | env=prod | port=80
```

The run with no `-i` reaches web1 only. Every first run per environment reports `changed=1` (the file), every second run and both check runs `changed=0`. The refused runs leave db1 with the old file (`# written by the old flat site.yml`) until the run with the word.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c14.p2.inv_dev_env`, `c14.p2.inv_dev_port`, `c14.p2.inv_dev_web_hosts` (and the same for `staging` and `prod`) | `ansible-inventory -i inventories/ENV/hosts.ini --host HOST` and `--list` (the hosts of the group web). |
| `c14.p2.ping_success` | `\| SUCCESS` lines of one ping through each inventory, added up. |
| `c14.p2.noi_hosts` | The hosts in the recap of the run with no `-i` and `ANSIBLE_CONFIG` pointing at your `ansible.cfg`. |
| `c14.p2.prod_refused_exit`, `c14.p2.prod_refused_role_lines`, `c14.p2.prod_refused_message` | The exit code of the prod run without the word, its `TASK [shop_web : ...]` headers (must be 0), and whether it printed your message. |
| `c14.p2.prod_no_refused`, `c14.p2.db1_after_refusal` | Whether `-e confirm_prod=no` was refused before the role, and the first line of db1's file after the refusals. |
| `c14.p2.dev_second_changed`, `c14.p2.staging_first_changed`, `c14.p2.staging_second_changed`, `c14.p2.prod_first_changed`, `c14.p2.prod_second_changed`, `c14.p2.check_staging_changed`, `c14.p2.check_prod_changed` | `changed=` added up in the recap of each run. |
| `c14.p2.env_web1`, `c14.p2.env_web2`, `c14.p2.env_db1` | `/etc/shop/env.conf` on each host, read with `docker exec`, lines joined with `\|`. |
| `c14.p2.template_reads_vars`, `c14.p2.flat_files_gone` | Whether the template holds `{{ shop_env }}` and `{{ shop_port }}`, and that the old flat files were gone (the run stops otherwise). |
| `c14.p2.reset_s`, `c14.p2.playbook_file`, `c14.p2.used_reference` | The reset time, the playbook, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. In PowerShell set `ANSIBLE_ROLES_PATH` with `$env:` before the command, as the steps say.

## Stuck?

- `ansible-inventory --host` shows no `shop_env`: `group_vars` sits at the part root or in `inventories/`, next to no inventory file. Put one `group_vars/all.yml` inside each environment folder.
- `ansible -i .../inventories/prod/hosts.ini web --list-hosts` finds nothing: db1 sits in a group with another name. Use group `web` in every environment.
- The ping through one inventory fails, but the host is listed: that `hosts.ini` has no login lines. Copy the `[all:vars]` lines into each `hosts.ini`.
- `The role 'shop_web' was not found in: .../playbooks/roles:...`: a playbook in `playbooks/` looks for roles next to itself. Set `ANSIBLE_ROLES_PATH` as the steps show (and `roles_path = roles` in `ansible.cfg` for the run with no `-i`).
- The run with no `-i` reaches all three hosts: it read the repository's `ansible.cfg`, not yours. Set `ANSIBLE_CONFIG` as shown above, inside the control container.
- Every host gets the same file again: the template holds fixed values. Write `env={{ shop_env }}` and `port={{ shop_port }}`.
- A run against prod goes through: there is no guard, or it is not first. Use an `assert` under `pre_tasks:`.
- A refused prod run shows `TASK [shop_web : ...]` before the failure: the guard sits under `tasks:`, after the role. Move it under `pre_tasks:`.
- `-e confirm_prod=no` passes: the guard tests `confirm_prod is defined`. Compare with the word: `(confirm_prod | default('no')) == 'yes'`.
- dev is refused too: the condition does not test `shop_env`. Start it with `shop_env != 'prod' or`.
- web2 says staging with the wrong port: the value was passed with `-e`. Run again without `-e`; change values only in `group_vars`.
- `The old flat site.yml and inventory.ini must go`: delete them (TODO 6).
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 14`.

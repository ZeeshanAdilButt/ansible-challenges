# Challenge 13, part 2: a new server baseline

**Time:** about 60 minutes. **Download:** the Debian package `cron` (about 0.1 MB) on each web host, once, when `prepare.yml` runs. No image pull. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 17: a new server baseline* (`ansible-lab-server-baseline`) and of chapter 12.3 of the course.

## The problem

Sunrise Bakery sets up every new server by hand from a seven-line checklist (`checklist.txt`), and no two servers come out the same. One has a baker without a key, one has a sudo rule that says `ALL`, one still lets root log in. You want one playbook, `baseline.yml`, that gives web1 and web2 the same baseline every time, and that cannot lock anyone out with a typo in a sudo rule or an SSH setting.

## The idea

- Make the group before the users, and use `append: true` so a user keeps the groups it already has. A `loop` runs one task per baker.
- `lookup('file', PATH)` reads a file on the control node, such as a public key. sshd reads `authorized_keys` only when the baker owns it and the `.ssh` folder.
- **validate** runs a checker on a temporary copy of the new file, with its path in place of `%s`. The real file changes only if the checker exits with 0. `visudo -cf %s` checks a sudo rule, `sshd -t -f %s` checks an SSH server config. A typo then costs you a red task, not a server that refuses sudo or SSH.
- `lineinfile` with `regexp` replaces the line it finds, so the file ends with one line.
- `ansible.builtin.cron` writes a job under a comment `#Ansible: NAME` and finds it again by that name. `ansible.builtin.unarchive` unpacks an archive from the control node into a folder that must already exist.

## Your task

Write `baseline.yml` in four passes, as its `TODO` lines say. On web1 and web2:

1. The group `bakers` exists, and the users `rosa` and `kofi` are in it, with the shell `/bin/bash`.
2. Each baker's public key from `keys/` in this folder is the one line of their `authorized_keys`, in a `.ssh` folder they own (`0700`, the file `0600`).
3. `/etc/sudoers.d/bakers`, owned by root with mode `0440`, lets the group run `/usr/local/bin/bakery-clean` as root and nothing else, written by a task with `validate: /usr/sbin/visudo -cf %s`.
4. `/etc/ssh/sshd_config` holds one `PermitRootLogin` line, `PermitRootLogin no`, written by a `lineinfile` task with `validate: /usr/sbin/sshd -t -f %s`.
5. root's crontab runs `/usr/local/bin/bakery-clean` at 03:00 every night, from a `cron` task named `bakery cleanup`.
6. `files/site.tar.gz` is unpacked into `/srv/site`, and a second run reports `changed=0`.

`prepare.yml`, `inventory.ini`, `checklist.txt` and `files/site/` are given. Do not edit them. `prepare.yml` makes, in this folder on the control node, the two practice key pairs `keys/rosa` and `keys/kofi` (made for this part, used nowhere else, no passphrase) and the archive `files/site.tar.gz`, if they are missing. `keys/` is ignored by Git: never commit it. On web1 and web2 it installs the cron package and the cleanup script, as the desktop lab's setup does.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Two new web servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/prepare.yml` | Makes `keys/` and `files/site.tar.gz` in the part folder, installs cron and the script on web1 and web2. |
| 5 | Write the first four tasks of `baseline.yml` (TODO 1), then `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/baseline.yml` | The group, the users, the `.ssh` folders and the keys. |
| 6 | `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a "stat -c '%U %a' /home/rosa/.ssh /home/rosa/.ssh/authorized_keys"` | `rosa 700` and `rosa 600` on each host. `root` means a task has no `owner`. |
| 7 | Add the sudo task (TODO 2), run step 5 again, then `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a "su - rosa -c 'sudo -n /usr/local/bin/bakery-clean'"` | `rc=0` on both hosts. With `/bin/true` in place of the script, both fail: the rule names one command. |
| 8 | Remove the colon after `NOPASSWD` in your rule on purpose, run step 5 | The task fails with `failed to validate` and visudo's `syntax error` line, and the rule file on the servers is still the good one. Put the colon back. |
| 9 | Add the `lineinfile` task (TODO 3), run step 5, then `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.shell -a "/usr/sbin/sshd -T \| grep permitrootlogin"` | `permitrootlogin no` on each host. |
| 10 | Add the cron task, the folder and the `unarchive` task (TODO 4), run step 5 twice | The second run ends with `changed=0` on web1 and web2. |
| 11 | `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a 'crontab -l'` and `node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -m ansible.builtin.command -a 'ls /srv/site'` | `#Ansible: bakery cleanup` and `0 3 * * * /usr/local/bin/bakery-clean`; `index.html` and `menu.html`. |
| 12 | `node challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/run.mjs` | Starts with `fleet reset`. Runs `prepare.yml`, your baseline twice, tries each baker's key login from the control container and the sudo rule, reads the groups, the modes, the rule, the `PermitRootLogin` lines, the crontab and the site files. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c13.p2` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/test.mjs` | The test passes. |

(In step 9 the `\|` is a plain `|` in your terminal; the table needs the backslash.) The course chapter adds `-o` to the commands of steps 7 and 9. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

In the task with the keys, the path is `keys/` in this folder, for example `lookup('file', playbook_dir ~ '/keys/' ~ item ~ '.pub')`, not `/root/keys/` as in the desktop lab. The control container of the fleet has only `ansible.builtin`, as the desktop lab does, so the keys go in with `file` and `copy`.

The fleet keeps running after this part, with the bakers, the rule, the cron job and `/srv/site` on web1 and web2. `node toolkit/fleet.mjs reset` removes them again. `keys/` and `files/site.tar.gz` stay in the part folder.

## What you should see

On new servers the first run changes almost every task, and the second run reports `changed=0` on both hosts. The real key logins print the groups of each baker, and `bakers` is one of them. rosa may run `sudo -n /usr/local/bin/bakery-clean` and may not run `sudo -n /bin/true`.

A broken rule (step 8) is refused before it lands:

```text
fatal: [web1]: FAILED! => {"changed": false, ... "msg": "failed to validate", "stderr": "...: syntax error\n%bakers ALL=(root) NOPASSWD /usr/local/bin/bakery-clean\n ..."
```

The fleet has no service manager, so sshd keeps its old setting until it starts again; `sshd -T` reads the files as the next start would. The fleet image already sets `PermitRootLogin no` in `/etc/ssh/sshd_config.d/10-anp.conf`, which sshd reads first, so `sshd -T` says `no` even before your task. The facts therefore read `/etc/ssh/sshd_config` itself: one `PermitRootLogin no` line, and no commented default left next to it. Your task never touches the login of the user `ansible`, and the run checks that Ansible still logs in.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c13.p2.first_changed_web1`, `c13.p2.second_changed`, `c13.p2.second_failed` | The recaps of the two runs of `baseline.yml`. |
| `c13.p2.bakers_<host>`, `c13.p2.shells_<host>` | The `bakers` line of `/etc/group` and the shells of rosa and kofi in `/etc/passwd`, read with `docker exec`. |
| `c13.p2.ssh_modes_<host>`, `c13.p2.key_lines_<host>`, `c13.p2.private_key_copied_<host>` | `stat -c '%U:%G:%a'` of each `.ssh` folder and `authorized_keys`, their line counts, and whether one holds a private key. |
| `c13.p2.key_logins_<host>` | Bakers whose `ssh -i keys/<name> <name>@<host> id -nG` from the control container printed `bakers` (0 to 2). |
| `c13.p2.sudo_clean_ok_<host>`, `c13.p2.sudo_true_ok_<host>` | Exit code 0 of `su - rosa -c 'sudo -n /usr/local/bin/bakery-clean'` and of the same with `/bin/true`. |
| `c13.p2.sudoers_<host>`, `c13.p2.sudoers_mode_<host>` | The text and the owner, group and mode of `/etc/sudoers.d/bakers`. |
| `c13.p2.permit_lines_<host>`, `c13.p2.permit_value_<host>` | Lines of `/etc/ssh/sshd_config` that start with `PermitRootLogin`. |
| `c13.p2.sshd_t_no` | Lines `permitrootlogin no` from `sshd -T` (2). |
| `c13.p2.cron_line_<host>`, `c13.p2.cron_count_<host>` | The line after `#Ansible: bakery cleanup` in `crontab -l -u root`, and the job lines that name the script. |
| `c13.p2.site_<host>` | `ls /srv/site`, sorted. |
| `c13.p2.ansible_logs_in` | `SUCCESS` lines of an ad hoc ping after the baseline. |
| `c13.p2.reset_s`, `c13.p2.playbook_file`, `c13.p2.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

`<host>` is `web1` or `web2`.

## What is different on Docker Desktop

A folder shared from Windows looks readable by everyone inside the container, and `ssh` refuses a private key file like that. `run.mjs` copies each practice key to `/tmp` in the control container with mode 600 before it logs in, and removes the copy afterwards. The cron daemon does not run in the containers (no service manager); the crontab is written and read all the same.

## Stuck?

- `Group bakers does not exist`: the user task comes before the group task. Make the group in the task before.
- The key login fails or says `Permission denied`: root owns `.ssh` or `authorized_keys`, so sshd will not read it as the baker. Add `owner` and `group` set to the baker on the folder and the file.
- `authorized_keys` holds `BEGIN OPENSSH PRIVATE KEY`: the task copied `keys/rosa`, the private half. Use the `.pub` file, delete `keys/` and run `prepare.yml` again: treat that key pair as spent.
- `found character that cannot start any token`: the sudo rule starts with `%` and is not in quotes. Put the whole rule in double quotes.
- `failed to validate` and a `syntax error` line: visudo refused the rule, for example with no colon after `NOPASSWD`. Fix the rule; the old file is still in place.
- `visudo -c` says `bad permissions`: the rule file does not have mode `0440`. Set `mode: "0440"`, in quotes.
- rosa can run `sudo -n /bin/true`: the rule ends in `ALL`. Name only `/usr/local/bin/bakery-clean`.
- `sshd_config` holds the old comment and a new line: the `lineinfile` task has no `regexp`. Add `regexp: '^#?PermitRootLogin'`.
- The line landed in `/etc/ssh/ssh_config`: that is the client's file; the server reads `sshd_config`. Remove the line there and fix `path`.
- `must be an existing dir`: `/srv/site` does not exist before `unarchive`. Add a `file` task with `state: directory` before it.
- `/srv/site` holds `site.tar.gz`: the task used `copy`, which does not unpack. Use `unarchive`, and remove the copied archive.
- The job runs every hour: `hour` is missing, and a missing field means every. Add `hour: "3"`.
- A run adds a new crontab line each time: the job was appended to `/etc/crontab` with `shell`. Remove those lines and use `ansible.builtin.cron`.
- `The lookup plugin 'file' failed: Unable to access the file '.../keys/rosa.pub': File not found`: `prepare.yml` has not run, or the path is not relative to the playbook. Run step 4 and use `playbook_dir`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 13`.

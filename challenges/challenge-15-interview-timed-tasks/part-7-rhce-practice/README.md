# Challenge 15, part 7: an RHCE-style practice exam (2 hours)

**Time limit:** 120 minutes. **Download:** about 1.5 MB of Debian packages per host (cron and iproute2 with a few libraries), once, in `prepare.yml`. No image pull. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible interview 7: an RHCE-style practice exam (2 hours)* (`ansible-interview-rhce-practice`) and of chapter 18.8 of the course. It is a timed task: note the time on your clock before you read "Your task", set a timer for two hours, and do not open the model answer before the end.

## The problem

Northgate Pharmacy has three fresh servers: web1 for dev, web2 for prod and db1 for the database. There is no inventory, no `ansible.cfg` and no playbook. You get a vault password file, a role in a tarball and a list of eight tasks. Two hours later a script reads the servers. It does not open your playbooks and it does not hear your reasons. (The pharmacy is a made-up example.)

That is how the Red Hat exam EX294 is graded: your playbooks are applied to freshly installed systems, and the systems are checked. `run.mjs` is that grader: it makes the servers new, runs your `site.yml` twice and reads each host.

## The idea

Each task is a skill from an earlier chapter: `ansible.cfg` (1.5), groups of groups (4.3, 6.5), Vault and a password hash (9.2, 10.3), sudo with `validate`, one line and one block (10.3), a template with facts (3.4), cron (10.2), a role from a tarball (8.3), and `import_playbook` with a quiet second run (5.6, 2.2). The new part is the clock and the grader: a perfect file earns nothing if the host is wrong.

Two things are different from the desktop lab, because of how the toolkit works:

- The toolkit always points Ansible at the repository's own `ansible.cfg` (the control container sets `ANSIBLE_CONFIG=/work/ansible.cfg`). So the `ansible.cfg` you write here is a file the test reads, not one your commands load. Pass the inventory with `-i` and the vault password with `--vault-password-file` on every command. `run.mjs` reads your file with Ansible itself (`ansible-config dump --only-changed` with `ANSIBLE_CONFIG` pointed at it), so a key in the wrong section still shows.
- The fleet logs in as `ansible`, not `deploy`. `group_vars/all.yml` is given: it holds the fleet login and `ansible_become: true`, the two settings of task 1 that a run needs. Do not edit it.

The vault password `pharmacy-practice-26` in `vault-pass` and the staff password `Staff-Practice-26` are made-up practice values. They protect nothing. In a real project a vault password file is never committed.

## Your task

Work in this folder (`challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/`). `site.yml` lists every file as a TODO.

1. **Configuration.** Create `inventory`: web1 in `dev`, web2 in `prod`, db1 in `databases`, and `webservers` as the parent of `dev` and `prod`. Create `ansible.cfg`: it uses that inventory, logs in as `ansible`, keeps roles in `roles` (this folder), and turns privilege escalation on. Relative paths in `ansible.cfg` are read from the folder of the file, so `inventory = inventory` and `roles_path = roles` work.
2. **Users from Vault.** Create `locker.yml` with `pw_staff: Staff-Practice-26`, encrypted with `vault-pass`. Write `users.yml` for all hosts: group `pharmacists` (GID 4100), users `amira` (UID 4101) and `tomas` (UID 4102) in that group, with passwords from `pw_staff` hashed with SHA-512.
3. **Sudo.** Write `sudo.yml` for all hosts: `/etc/sudoers.d/pharmacists` holds `%pharmacists ALL=(ALL) NOPASSWD: ALL`, owner root, mode `0440`, checked with `visudo` before it is put in place.
4. **A template.** Write `templates/motd.j2` and `motd.yml` for all hosts: `/etc/motd` holds exactly three lines, `Host:` with the short host name, `IP:` with the first address in `all_ipv4_addresses`, `OS:` with the distribution and its version, all from facts.
5. **File edits on one group.** Write `prod.yml` for `prod`: in `/etc/pharmacy/settings.conf` replace `log_level=debug` with `log_level=warning`, and add a block with `Northgate Pharmacy` and `Authorised staff only` to `/etc/issue`, between Ansible markers.
6. **Cron.** Write `cron.yml` for `dev`: a job named `stock check` in the crontab of `amira` that runs `/usr/local/bin/stock-check` every 15 minutes, Monday to Friday.
7. **A role from a tarball.** Write `roles/requirements.yml` so `ansible-galaxy` installs `files/hours-role.tar.gz` as the role `hours` into `roles`. Install it. Write `hours.yml` that applies it to `databases` with `hours_open` set to `07:30`, without editing the role. In the control container this folder is `/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice`, so a `file://` address to the tarball starts with that path.
8. **Everything, twice.** Write `site.yml` that imports `users.yml`, `sudo.yml`, `motd.yml`, `prod.yml`, `cron.yml` and `hours.yml`, in that order. A run with the vault password file must end with `changed=0` on every host.

The real exam also has tasks on packages, services, firewall rules, SELinux and storage that a container cannot do. Chapter 18.8 gives those as written tasks with model answers, for a virtual machine of your own.

## Steps

Run these in the root folder of your repository. `<P>` stands for `challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice`; type the full path.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/test.mjs` | The test **fails** on purpose and names the first task still missing. |
| 3 | `node toolkit/fleet.mjs reset` | New servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/prepare.yml` | Installs cron and iproute2, writes `/etc/pharmacy/settings.conf` and the stock check script on every host, and copies `vault-pass` to `/home/learner/.vault/exam-pass` in the control container. **Start your timer.** |
| 5 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory --graph webservers` | After task 1: `@webservers:` with `@dev:` holding web1 and `@prod:` holding web2. |
| 6 | `node toolkit/ansible.mjs ansible-vault encrypt --vault-password-file /home/learner/.vault/exam-pass challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/locker.yml` | The first line of `locker.yml` now starts with `$ANSIBLE_VAULT;1.1;AES256`. |
| 7 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory --vault-password-file /home/learner/.vault/exam-pass challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/users.yml` | The first run shows `changed` for the group and both users on all three hosts. Run the playbooks of tasks 3 to 6 the same way, with their own file name at the end. |
| 8 | `node toolkit/ansible.mjs ansible-galaxy role install -r challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles/requirements.yml -p challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles` | `- hours was installed successfully`. Then run `hours.yml`, and last `site.yml` twice: the second recap shows `changed=0` on web1, web2 and db1. **Stop the timer.** |
| 9 | `node challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/run.mjs --minutes <N>` | Starts with `fleet reset`, runs `prepare.yml`, reads your `ansible.cfg` with `ansible-config dump`, your inventory, `whoami` and the vault file, installs the role with your `requirements.yml` (it skips a role that is there), runs your `site.yml` twice and reads each host. Saves the facts and your time. Add `--record` to write `results.md` and `chart.svg`. |
| 10 | `node toolkit/show-facts.mjs c15.p7` | Shows what the grader read. |
| 11 | `node --test challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/test.mjs` | The test passes. |

`<N>` is the minutes you took, a whole number. `--minutes` also writes it on the "My time" line, and instead of `--minutes` you can write it there yourself, on the line at the end of this file; `run.mjs` and the test read it there. To see the config dump yourself: `node toolkit/fleet.mjs shell control`, then `cd /work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-config dump --only-changed`. Commit the part folder with the installed `roles/hours`, and `facts.json`.

The fleet keeps running after this part, with the exam's users, files and jobs on the three hosts. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

The second run of `site.yml` in `run.mjs`:

```text
db1                        : ok=...  changed=0    unreachable=0    failed=0 ...
web1                       : ok=...  changed=0    unreachable=0    failed=0 ...
web2                       : ok=...  changed=0    unreachable=0    failed=0 ...
```

Then what the grader reads: `/etc/motd` on web1 is `Host: web1`, `IP:` and its address on the fleet network, and `OS: Debian 12` (with the point release, if the facts report one; the test accepts both). web2 has one `log_level=warning` line and one `# BEGIN ANSIBLE MANAGED BLOCK` in `/etc/issue`; web1 and db1 still say `log_level=debug`. amira's crontab on web1 holds `#Ansible: stock check` and `*/15 * * * 1-5 /usr/local/bin/stock-check`. db1 has `open=07:30`.

The most common surprise is in task 8: a user task with `password_hash('sha512')` and no salt reports `changed` on every run, because a new random salt makes a new hash.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c15.p7.cfg_remote_user`, `c15.p7.cfg_inventory`, `c15.p7.cfg_become`, `c15.p7.cfg_roles_path` | `ansible-config dump --only-changed` with `ANSIBLE_CONFIG` pointed at your `ansible.cfg`. |
| `c15.p7.group_dev`, `c15.p7.group_prod`, `c15.p7.group_databases`, `c15.p7.webservers_children` | `ansible-inventory -i inventory --list` (JSON). |
| `c15.p7.whoami_root` | Hosts that printed `root` for `ansible all -i inventory -m command -a whoami`, with no `-b`. |
| `c15.p7.locker_encrypted`, `c15.p7.locker_has_pw_staff` | The first line of `locker.yml`, and `ansible-vault view` with `vault-pass`. |
| `c15.p7.users_ok_<host>`, `c15.p7.password_ok_<host>` | `getent group`, `id` and the shadow entry of amira and tomas, checked against the staff password with the host's own Python (`docker exec`). |
| `c15.p7.sudo_ok_<host>`, `c15.p7.sudo_validate` | The rule, mode and owner of `/etc/sudoers.d/pharmacists`, and `validate: ... visudo -cf %s` in `sudo.yml`. |
| `c15.p7.motd_<host>`, `c15.p7.motd_distinct_ips` | The lines of `/etc/motd` on each host, joined with `\|`, and how many different IP addresses they show. |
| `c15.p7.log_level_lines_<host>`, `c15.p7.issue_blocks_<host>`, `c15.p7.issue_banner_<host>` | The `log_level=` lines of `settings.conf`, and the marked blocks and the banner line in `/etc/issue`. |
| `c15.p7.cron_named_web1`, `c15.p7.cron_line_web1`, `c15.p7.stock_jobs_amira_<host>`, `c15.p7.cron_elsewhere_web1` | `crontab -l -u amira` on each host, and the crontab of root plus `/etc/crontab` and `/etc/cron.d` on web1. |
| `c15.p7.role_from_galaxy`, `c15.p7.role_default_kept`, `c15.p7.hours_<host>`, `c15.p7.web1_hours_file` | `roles/hours/meta/.galaxy_install_info`, the role's `defaults/main.yml`, and `/etc/pharmacy/hours.conf` on each host. |
| `c15.p7.first_changed_<host>`, `c15.p7.second_changed_<host>`, `c15.p7.second_rc` | `changed=` per host in the two runs of `site.yml`, and the exit code of the second. |
| `c15.p7.minutes_taken`, `c15.p7.time_limit_min` | The minutes you gave with `--minutes` (or on the "My time" line below), and the limit, 120. |
| `c15.p7.reset_s`, `c15.p7.used_reference` | The reset time, and whether it was a maintainer run with `--reference`. |

`<host>` is `web1`, `web2` or `db1`.

## What is different on Docker Desktop

The servers are Debian 12 containers with no systemd, so cron runs no job here (nothing starts the cron daemon); the grader reads the crontab, as the exam does. `prepare.yml` downloads two small packages, so it needs your internet connection once. The real exam is on RHEL; the Ansible files of tasks 1 to 8 are the same there, except that the OS line of the motd says `RedHat`.

## Stuck?

- `whoami` prints `ansible`, not `root`: check that `group_vars/all.yml` is unchanged. For your `ansible.cfg`: `become = True` belongs under `[privilege_escalation]`; under `[defaults]` Ansible ignores it, and the test says so.
- `Attempting to decrypt but no vault secrets found`: the command has no vault password. Add `--vault-password-file /home/learner/.vault/exam-pass`.
- `Exec format error` or `Problem running vault password script`: the command names the `vault-pass` in this folder, which looks executable on Docker Desktop for Windows. Use the copy that `prepare.yml` made, `/home/learner/.vault/exam-pass`.
- The shadow entry holds `Staff-Practice-26` itself: `password` got the plain value. Pass it through `password_hash('sha512', 'SALT')`.
- The users task reports changed on every run: no fixed salt, so a new hash each time. A fixed salt as the second argument, or `update_password: on_create`.
- `failed to validate` on the sudo task: the rule has a syntax error, and `visudo` refused it. The old file stays in place.
- web2 says `Host: web1`: the motd was typed, not templated. Use `ansible_facts['hostname']` in a template.
- `IP:` is empty or the motd task fails on `first`: `prepare.yml` did not run, so iproute2 is missing and the facts have no address. Run it.
- `settings.conf` has two `log_level` lines: `lineinfile` without `regexp` only adds. Add `regexp: '^log_level='` and run `node toolkit/fleet.mjs reset` and `prepare.yml` again.
- amira has two stock check jobs: the job `name` was changed between runs. Remove the old one with `state: absent` and its old name.
- `the role 'hours' was not found`: install it with step 8 into the `roles` folder of this part.
- db1 says `open=09:00`: `hours_open` was not set in the play. Set it under `vars` in `hours.yml`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`, then `prepare.yml` again.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 15`.

## Your time

**My time:** ___ minutes

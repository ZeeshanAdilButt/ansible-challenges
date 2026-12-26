# Challenge 12, part 1: fix the connection and become

**Time:** about 50 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 13: fix the connection and become* (`ansible-lab-connection-and-become`) and of chapter 7.2 of the course.

## The problem

A colleague handed over two web servers and an inventory, and nothing works. web1 refuses the login, web2 does not answer at all, and once you get into web2, `sudo` wants a password that Ansible does not have. Three screens of red, three different causes. You want to read each error line, find the one place that fixes it, and prove at the end that Ansible really becomes root on both servers.

## The idea

Ansible gets to root through two doors, and the error tells you which one is shut:

- `UNREACHABLE!` means Ansible never got in: SSH failed. The cause is in how you reach the host: the user (`ansible_user`) or the port (`ansible_port`, 22 if you do not set it). Both belong in the inventory, next to the host they describe. A variable on a host line beats the group section, and an inventory variable beats `-u` on the command line.
- `FAILED!` means Ansible got in and then something failed. With become (`-b` or `become: true`) Ansible runs the module through `sudo`. If the sudo rule wants a password and Ansible has none, the message is `Missing sudo password`. `ansible_become_password` gives it the password, for one host when it sits in `host_vars/HOST.yml`.

A sudo password in a plain file is fine for a practice server. The password here, `lab`, is made up. A real project encrypts that file with Vault (chapter 9.2).

## Your task

Open `inventory.ini` in this folder and follow the `TODO` lines:

1. web1 logs in with the user that has your key (the `[web:vars]` section already names it, `ansible`).
2. web2 is reached on port 2222.
3. Create `host_vars/web2.yml` with `ansible_become_password: lab`, for web2 only. The sudo rule on web2 stays as it is.
4. Write `become.yml` (the starter has a `TODO`): a play on `web` with `become: true` that writes `/root/become-ok` with the line `ok`. A second run changes nothing.

`prepare.yml` is given. Do not edit it. It moves SSH on web2 to port 2222 and gives `ansible` on web2 a sudo rule that wants the password `lab`.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/test.mjs` | The test **fails** on purpose and names the first thing that is still wrong. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/prepare.yml` | Plants the two faults on web2. |
| 5 | `node toolkit/ansible.mjs ansible all -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -m ping` | Two `UNREACHABLE!` answers: `Permission denied` for web1, `Connection refused` on port 22 for web2. |
| 6 | Edit `inventory.ini` (TODO 1 and 2), then the ping of step 5 again | Both servers print `SUCCESS` and `pong`. |
| 7 | `node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini --host web2` | `"ansible_port": 2222`. |
| 8 | `node toolkit/ansible.mjs ansible web2 -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -b -m ansible.builtin.command -a whoami` | `FAILED!` with `Missing sudo password`: the login worked, sudo did not. |
| 9 | Create `host_vars/web2.yml` (TODO 3), then the command of step 8 again | `CHANGED` and `root`. |
| 10 | Write `become.yml` (TODO 4), then `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/become.yml` twice | `changed=1` for each server, then `changed=0`. |
| 11 | `node toolkit/ansible.mjs ansible all -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -b -m ansible.builtin.command -a whoami` | Both servers print `root`. |
| 12 | `node challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/run.mjs` | Checks your files, starts with `fleet reset`, runs `prepare.yml`, pings, reads `--host` for both servers, runs `whoami` with become, runs your `become.yml` twice, reads `/root/become-ok` and the sudo rule with `docker exec`. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c12.p1` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/test.mjs` | The test passes. |

The course chapter adds `-o` to the commands of steps 5 and 11 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The fleet keeps running after this part, with web2 on port 2222 and a sudo rule that asks for a password. Other parts and the fleet inventory cannot reach web2 until you run `node toolkit/fleet.mjs reset`.

## What you should see

The two faults of step 5, as the fleet prints them (the targets allow only key logins, so the list in brackets says `publickey` only):

```text
web1 | UNREACHABLE! => {
    "msg": "Task failed: Failed to connect to the host via ssh: catalog@web1: Permission denied (publickey).",
    ...
web2 | UNREACHABLE! => {
    "msg": "Task failed: Failed to connect to the host via ssh: ssh: connect to host web2 port 22: Connection refused",
```

The sudo fault of step 8 is `FAILED!`, not `UNREACHABLE!`, and its message ends with `Missing sudo password`. In `run.mjs`, the ping finds both servers, `whoami` with become prints `root` on both, the first run of `become.yml` reports `changed=1` per server and the second `changed=0`. `/root/become-ok` is owned by root and holds `ok`.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c12.p1.ping_success` | Lines with `\| SUCCESS` from `ansible all -m ping` with your inventory. |
| `c12.p1.web1_user`, `c12.p1.web2_port` | `ansible_user` from `ansible-inventory --host web1`, `ansible_port` from `--host web2`. |
| `c12.p1.web1_become_password`, `c12.p1.web2_become_password` | Whether `--host web1` and `--host web2` show `ansible_become_password` (false and true). |
| `c12.p1.whoami_web2`, `c12.p1.whoami_root_hosts` | What `whoami` printed with `-b` on web2, and how many servers printed `root` for the run on `all`. |
| `c12.p1.first_changed_web1`, `c12.p1.first_changed_web2`, `c12.p1.second_changed`, `c12.p1.second_failed` | `changed=` in the recap of the first run of `become.yml` (per server), and `changed=` and `failed=` plus `unreachable=` added up in the second. |
| `c12.p1.become_ok_web1`, `c12.p1.become_ok_web2` | The owner and the text of `/root/become-ok`, read with `docker exec` (`root ok`). |
| `c12.p1.web2_sudo_asks` | Whether `/etc/sudoers.d/ansible` on web2 still lacks `NOPASSWD`. |
| `c12.p1.reset_s`, `c12.p1.inventory_file`, `c12.p1.used_reference` | The reset time, the inventory the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

Nothing for this part. The servers have no systemd; `prepare.yml` restarts sshd with `service ssh restart`, which works in the targets.

## Stuck?

- `UNREACHABLE!` with `catalog@web1: Permission denied (publickey).`: web1 logs in as a user that does not exist there. Remove `ansible_user=catalog` from the web1 line.
- `UNREACHABLE!` with `connect to host web2 port 22: Connection refused`: nothing listens on port 22 on web2. Add `ansible_port=2222` to the web2 line.
- `-u ansible` on the command line changes nothing: an inventory variable beats a command-line option. Fix the inventory.
- `Expected key=value host variable assignment, got: ansible_port:`, then `provided hosts list is empty`: you wrote `ansible_port: 2222` with a colon in an INI file. Write `ansible_port=2222`.
- `FAILED!` with `Missing sudo password`: sudo on web2 wants a password and Ansible has none. Set `ansible_become_password` in `host_vars/web2.yml`, in this folder next to `inventory.ini`.
- `FAILED!` with `Incorrect sudo password`: the password in the file is wrong. It is `lab`, in lower case.
- web1 also gets a sudo password: the password sits in `group_vars` or `[web:vars]`. Set it for web2 only.
- `become.yml` fails with a permission error on `/root`: the play has `become_user` but no `become: true`.
- Every command to web2 fails after this part, also in other challenges: `prepare.yml` changed web2 on purpose. Run `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 12`.

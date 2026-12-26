# Challenge 13, part 3: Vault in a real project

**Time:** about 45 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 18: Vault in a real project* (`ansible-lab-vault-in-a-project`) and of chapter 12.4 of the course.

## The problem

Sunrise Bakery's project keeps its database password in plain text in `group_vars/web.yml`, and the playbook prints it twice: in a debug line, and in the `--diff` of the file it writes. Anyone who can read the repository or a CI log has the password. You want the secret stored once, encrypted, with the only key to it outside the project, and a run whose output never shows it.

Both secrets in this part are made-up practice values. The practice **prod vault password** is `prod-practice-pass-not-real`. The database password is in `group_vars/web.yml`; it is not a real secret either.

## The idea

- `ansible-vault encrypt --vault-id LABEL@FILE` encrypts a file and writes the label into its first line: `$ANSIBLE_VAULT;1.2;AES256;prod`. `ansible-vault view` shows it without changing it.
- Every file in `group_vars/web/` is read for the group `web`. So the plain names go in `vars.yml`, with `bakery_db_password: "{{ vault_bakery_db_password }}"`, and only the `vault_` value goes in `vault.yml`, which is encrypted. A search for a name still finds it.
- A **password file** holds the vault password and nothing else. It belongs outside the repository, readable only by its owner (mode 600). `vault_identity_list` in `ansible.cfg` names the label and the file once for every run; `ANSIBLE_VAULT_IDENTITY_LIST` is the same setting as a variable.
- `no_log: true` sits at the task level. It hides the task's result under `-v` and its before and after text under `--diff`. It does not hide a debug line in another task, or the file on the server.

## Your task

The `TODO` lines in `group_vars/web.yml`, `site.yml` and `ansible.cfg` say the same:

1. `group_vars/web.yml` is gone. `group_vars/web/vars.yml` is plain text and names every variable, with `bakery_db_password: "{{ vault_bakery_db_password }}"`. `group_vars/web/vault.yml` holds only `vault_bakery_db_password`, encrypted with the vault ID `prod`.
2. The prod password file lives outside the project, in the control container at `/home/learner/.vault/prod-pass`, with mode 600. No file in the project holds the database password in plain text.
3. The part's `ansible.cfg` names the vault identity `prod` and its password file under `[defaults]`.
4. The debug task names no secret. The task that writes `/etc/bakery/db.conf` has `no_log: true` and mode `0600`, and no line of a run with `-v --diff` holds the password.

`inventory.ini` is given. Do not edit it.

## Where the password file lives, and why the toolkit needs a variable

The toolkit runs Ansible in the control container, and the container always reads the repository's own `ansible.cfg` (it sets `ANSIBLE_CONFIG=/work/ansible.cfg`, and the toolkit never passes `ANSIBLE_CONFIG` from your machine). So a `vault_identity_list` line in this part's `ansible.cfg` is not read by `node toolkit/ansible.mjs`. You still write it there: `test.mjs` looks for it, `run.mjs` reads it and passes it to Ansible as `ANSIBLE_VAULT_IDENTITY_LIST`, and a run that uses this folder's config finds it (in a shell of the control container, `node toolkit/fleet.mjs shell control`, then `cd` to the part folder and `ANSIBLE_CONFIG=ansible.cfg ansible-playbook site.yml`; without `ANSIBLE_CONFIG=ansible.cfg` even that shell reads the repository's file, because the variable is set for the whole container). For your own commands you set that variable yourself. The toolkit passes every variable that starts with `ANSIBLE_`.

The password file is not in the repository at all. It lives in the control container, in `/home/learner/.vault/`, outside `/work`. It survives `fleet reset` (only the servers are made new). It is gone after `node toolkit/fleet.mjs down`, because the control container is made new; run step 5 again then. A file in a folder shared from Windows looks executable inside the container, and Ansible would run it as a script; a file inside the container does not have that problem.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Two new web servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/site.yml --diff` | The project as it is. The password shows twice: in the `msg` of the debug task, and as a `+password=` line in the diff of `db.conf`. |
| 5 | `docker exec anp-control sh -c 'mkdir -p -m 700 /home/learner/.vault && printf "%s\n" prod-practice-pass-not-real > /home/learner/.vault/prod-pass && chmod 600 /home/learner/.vault/prod-pass'` | The practice prod password file, in the control container, outside the repository. (With `ANP_PROJECT` set, the container is `<ANP_PROJECT>-control`.) |
| 6 | Split `group_vars/web.yml` into `group_vars/web/vars.yml` and `group_vars/web/vault.yml`, delete the old file | TODO 1. |
| 7 | `node toolkit/ansible.mjs ansible-vault encrypt --vault-id prod@/home/learner/.vault/prod-pass challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/group_vars/web/vault.yml` | `Encryption successful`. The first line of `vault.yml` is now `$ANSIBLE_VAULT;1.2;AES256;prod`. |
| 8 | The command of step 4, with no vault option | It stops at the start of the play with `Attempting to decrypt but no vault secrets found`. |
| 9 | Add the `vault_identity_list` line to the part's `ansible.cfg` (TODO 3), then `ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/site.yml` | The run passes, and still prints the password in the debug line. In PowerShell set the variable first: `$env:ANSIBLE_VAULT_IDENTITY_LIST = "prod@/home/learner/.vault/prod-pass"`. |
| 10 | Fix `site.yml` (TODO 2 and TODO 4), then `ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini web1 -b -m ansible.builtin.file -a 'path=/etc/bakery/db.conf state=absent'` | `db.conf` is gone on web1, so the copy task must write it again. This command needs the variable too: Ansible reads `group_vars` for a single command as well, so it has to open the vault. |
| 11 | `ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/site.yml -v --diff` | The copy task prints `changed: [web1]` with the `no_log` notice. Search the whole output for the password: it is not there. |
| 12 | `node challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/run.mjs` | Checks the split, the vault header and the password file, reads the vault identity from the part's `ansible.cfg`, starts with `fleet reset`, runs your playbook twice (the second time with `-v --diff`, after removing `db.conf` on web1), and reads the mode of each `db.conf`. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c13.p3` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/test.mjs` | The test passes. |

Commit the part folder and `facts.json`. Never commit the password file: it lives in the control container, outside the repository.

The fleet keeps running after this part, with `/etc/bakery/db.conf` (root only) on web1 and web2. `node toolkit/fleet.mjs reset` removes it again.

## What you should see

Step 4, the leak:

```text
ok: [web1] => {
    "msg": "Connecting as bakery_app with ..."
}
...
+password=...
```

Step 11, after the fix:

```text
TASK [The database settings are written] ***************************************
changed: [web1] => {"censored": "the output has been hidden due to the fact that 'no_log: true' was specified for this result", "changed": true}
ok: [web2] => {"censored": "the output has been hidden due to the fact that 'no_log: true' was specified for this result", "changed": false}
```

and the recap `changed=1` on web1, `changed=0` on web2. `run.mjs` counts the output lines that hold the password in both runs: 0 and 0. `ansible-config dump --only-changed` with the variable set lists `DEFAULT_VAULT_IDENTITY_LIST(env: ANSIBLE_VAULT_IDENTITY_LIST)`. The file on each server holds the password and has mode 600: `no_log` hides the output, not the file.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c13.p3.vault_header` | The first line of `group_vars/web/vault.yml`. |
| `c13.p3.identity_list` | `vault_identity_list` under `[defaults]` in the part's `ansible.cfg`. |
| `c13.p3.pass_file_mode` | `stat -c %a` of the password file in the control container. |
| `c13.p3.vars_points_at_vault`, `c13.p3.vault_holds_password` | Whether `vars.yml` has the pointer line, and whether `ansible-vault view` with the identity shows `vault_bakery_db_password` (the output is not recorded). |
| `c13.p3.plain_files_with_password` | Files of the part folder (not `reference/`, README, scripts or charts) that hold the database password in plain text. |
| `c13.p3.config_lists_identity` | Whether `ansible-config dump --only-changed` lists `DEFAULT_VAULT_IDENTITY_LIST`. |
| `c13.p3.first_failed`, `c13.p3.first_leak_lines`, `c13.p3.diff_leak_lines` | The failed count of the plain run, and the output lines that hold the password in the plain run and in the run with `-v --diff`. |
| `c13.p3.no_log_notice`, `c13.p3.copy_rewrote_web1`, `c13.p3.no_log_on_task` | Whether the `-v` run shows the `no_log` notice, whether the copy task said `changed` for web1, and whether `no_log: true` sits at the same indent as `ansible.builtin.copy:`. |
| `c13.p3.db_conf_mode_web1`, `_web2`, `c13.p3.db_conf_has_password_web1`, `_web2` | `stat -c '%U:%G:%a'` of `/etc/bakery/db.conf` and whether it holds the password line, read with `docker exec`. |
| `c13.p3.reset_s`, `c13.p3.used_reference` | The reset time, and whether it was a maintainer run with `--reference` (it makes the practice password file if it is missing). |

## What is different on Docker Desktop

The password file is made inside the control container (step 5), not in your repository folder: a file in a folder shared from Windows looks executable there, and Ansible would try to run it as a vault password script.

## Stuck?

- The first line of `vault.yml` says `1.1` and no `prod`: it was encrypted with a password file but no vault ID. Decrypt it and encrypt it again with `--vault-id prod@FILE`.
- A search for a variable name finds nothing: `vars.yml` was encrypted too. Decrypt `vars.yml`; only `vault.yml` is encrypted.
- The password still shows in a search of the project: the old `group_vars/web.yml` is still there, or `vault.yml` was never encrypted.
- `Attempting to decrypt but no vault secrets found`: the run has no vault password. Set `ANSIBLE_VAULT_IDENTITY_LIST` as in step 9 (the toolkit does not read the part's `ansible.cfg`).
- `run.mjs` says `ansible.cfg has no vault_identity_list line under [defaults]`: the line is missing, or it sits under another section. Move it under `[defaults]`.
- `The password file ... is not in the control container`: the control container was made new (`fleet down`). Run step 5 again.
- `The vault-ids prod,prod are available to encrypt. Specify the vault-id to encrypt with --encrypt-vault-id`: the variable already names prod, and the command passed `--vault-id prod` again. Unset the variable for that command, or add `--encrypt-vault-id prod`.
- `Unsupported parameters` and `no_log` in the message: `no_log` sits under `ansible.builtin.copy:`. Move it out one level, to the same indent as `name:`.
- The password shows in a `msg` line: the debug task still prints it. Change the message so it names only the user and the host.
- The password shows as a `+password=` line: the copy task has no `no_log`, and `--diff` prints the new file.
- `db.conf` has mode 644: the mode in the copy task is still `0644`. Set `mode: "0600"`, in quotes.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 13`.

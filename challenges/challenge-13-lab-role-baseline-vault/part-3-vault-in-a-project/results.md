# Results: Challenge 13, part 3: Vault in a real project

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-config dump --only-changed
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
COLLECTIONS_PATHS(/work/ansible.cfg) = ['/work/collections']
CONFIG_FILE() = /work/ansible.cfg
DEFAULT_HOST_LIST(/work/ansible.cfg) = ['/work/inventory/fleet.ini']
DEFAULT_VAULT_IDENTITY_LIST(env: ANSIBLE_VAULT_IDENTITY_LIST) = ['prod@/home/learner/.vault/prod-pass']
HOST_KEY_CHECKING(/work/ansible.cfg) = False
INTERPRETER_PYTHON(/work/ansible.cfg) = auto_silent
RETRY_FILES_ENABLED(/work/ansible.cfg) = False

GALAXY_SERVERS:
```

**Note:** The setting your ansible.cfg names, given to the toolkit as ANSIBLE_VAULT_IDENTITY_LIST. Ansible lists it as DEFAULT_VAULT_IDENTITY_LIST.

## Step 2

**Command**

```sh
ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-vault view challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/group_vars/web/vault.yml
```

**Output**

```text
(not recorded: it shows the practice secret)
```

**Note:** ansible-vault view opened vault.yml with the prod password file: exit code 0.

## Step 3

**Command**

```sh
ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Connect the Sunrise Bakery order page to its database] *******************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The bakery folder exists] ************************************************
changed: [web1]
changed: [web2]

TASK [Show the database login] *************************************************
ok: [web1] => {
    "msg": "Connecting as bakery_app to db.sunrise.internal"
}
ok: [web2] => {
    "msg": "Connecting as bakery_app to db.sunrise.internal"
}

TASK [The database settings are written] ***************************************
changed: [web2]
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run, no vault option: failed=0. Output lines that hold the database password: 0.

## Step 4

**Command**

```sh
ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini web1 -b -m ansible.builtin.file -a 'path=/etc/bakery/db.conf state=absent'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": true,
    "path": "/etc/bakery/db.conf",
    "state": "absent"
}
```

**Note:** db.conf is gone on web1, so the copy task must write it again in the next run.

## Step 5

**Command**

```sh
ANSIBLE_VAULT_IDENTITY_LIST=prod@/home/learner/.vault/prod-pass node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-3-vault-in-a-project/site.yml -v --diff
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
Using /work/ansible.cfg as config file

PLAY [Connect the Sunrise Bakery order page to its database] *******************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [The bakery folder exists] ************************************************
ok: [web1] => {"changed": false, "gid": 0, "group": "root", "mode": "0755", "owner": "root", "path": "/etc/bakery", "size": 4096, "state": "directory", "uid": 0}
ok: [web2] => {"changed": false, "gid": 0, "group": "root", "mode": "0755", "owner": "root", "path": "/etc/bakery", "size": 4096, "state": "directory", "uid": 0}

TASK [Show the database login] *************************************************
ok: [web1] => {
    "msg": "Connecting as bakery_app to db.sunrise.internal"
}
ok: [web2] => {
    "msg": "Connecting as bakery_app to db.sunrise.internal"
}

TASK [The database settings are written] ***************************************
ok: [web2] => {"censored": "the output has been hidden due to the fact that 'no_log: true' was specified for this result", "changed": false}
changed: [web1] => {"censored": "the output has been hidden due to the fact that 'no_log: true' was specified for this result", "changed": true}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Run with -v --diff: the copy task said changed on web1. Output lines that hold the database password: 0.

## Step 6

**Command**

```sh
docker exec anp-web1 stat -c '%U:%G:%a' /etc/bakery/db.conf
docker exec anp-web2 stat -c '%U:%G:%a' /etc/bakery/db.conf
```

**Output**

```text
web1: root:root:600, holds the password: true
web2: root:root:600, holds the password: true
```

**Note:** The file on each server is root-only and holds the password. no_log hides the output, not the file.

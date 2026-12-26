# Results: Challenge 14, part 2: one repository, three environments

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-14-lab-roll-it-out/part-2-three-environments/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Put the old flat file on web1, web2 and db1] *****************************

TASK [The shop folder exists] **************************************************
changed: [web1]
changed: [db1]
changed: [web2]

TASK [The old file holds the prod values] **************************************
changed: [web2]
changed: [db1]
changed: [web1]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** The old flat playbook left the prod values on web1, web2 and db1.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini --host web2
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "shop_env": "staging",
    "shop_port": 8081
}
```

**Note:** web2 gets shop_env staging and shop_port 8081 from inventories/staging/group_vars/all.yml.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/dev/hosts.ini all -m ping
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** The dev inventory reaches 1 host: web1 in the group web.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini all -m ping
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** The staging inventory reaches 1 host: web2 in the group web.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini all -m ping
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
db1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** The prod inventory reaches 1 host: db1 in the group web.

## Step 6

**Command**

```sh
node toolkit/fleet.mjs shell control, then: cd /work/challenges/challenge-14-lab-roll-it-out/part-2-three-environments && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-playbook playbooks/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** With no -i the project's ansible.cfg picks the inventory: the run reached web1.

## Step 7

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/dev/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
ok: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** dev again: changed=0.

## Step 8

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
[ERROR]: Task failed: Action failed: This is prod. Run again with -e confirm_prod=yes
Origin: /work/challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml:8:7

6   gather_facts: false
7   pre_tasks:
8     - name: Refuse prod unless asked
        ^ column 7

fatal: [db1]: FAILED! => {
    "assertion": "shop_env != 'prod' or (confirm_prod | default('no')) == 'yes'",
    "changed": false,
    "evaluated_to": false,
    "msg": "This is prod. Run again with -e confirm_prod=yes"
}

PLAY RECAP *********************************************************************
db1                        : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** Exit code 2. The guard stopped prod at its first task; 0 role task header(s) appear.

## Step 9

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml -e confirm_prod=no
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
[ERROR]: Task failed: Action failed: This is prod. Run again with -e confirm_prod=yes
Origin: /work/challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml:8:7

6   gather_facts: false
7   pre_tasks:
8     - name: Refuse prod unless asked
        ^ column 7

fatal: [db1]: FAILED! => {
    "assertion": "shop_env != 'prod' or (confirm_prod | default('no')) == 'yes'",
    "changed": false,
    "evaluated_to": false,
    "msg": "This is prod. Run again with -e confirm_prod=yes"
}

PLAY RECAP *********************************************************************
db1                        : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** confirm_prod=no: exit code 2. Only the exact word yes passes.

## Step 10

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
changed: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** staging, first run: changed=1.

## Step 11

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
ok: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** staging, second run: changed=0.

## Step 12

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml -e confirm_prod=yes
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [db1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prod with the word, first run: changed=1.

## Step 13

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml -e confirm_prod=yes
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [db1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
ok: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prod with the word, second run: changed=0.

## Step 14

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/staging/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml --check
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
ok: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Check run of staging: it would change 0.

## Step 15

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-14-lab-roll-it-out/part-2-three-environments/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-14-lab-roll-it-out/part-2-three-environments/inventories/prod/hosts.ini challenges/challenge-14-lab-roll-it-out/part-2-three-environments/playbooks/site.yml -e confirm_prod=yes --check
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the pool booking web hosts] ***************************************

TASK [Refuse prod unless asked] ************************************************
ok: [db1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [shop_web : Write the environment file] ***********************************
ok: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Check run of prod: it would change 0.

## Step 16

**Command**

```sh
node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'cat /etc/shop/env.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
# Managed by Ansible, role shop_web
env=dev
port=8080
db1 | CHANGED | rc=0 >>
# Managed by Ansible, role shop_web
env=prod
port=80
web2 | CHANGED | rc=0 >>
# Managed by Ansible, role shop_web
env=staging
port=8081
```

**Note:** Each host holds the values of its own environment, after the line "# Managed by Ansible, role shop_web".

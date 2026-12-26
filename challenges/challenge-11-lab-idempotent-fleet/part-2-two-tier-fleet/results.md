# Results: Challenge 11, part 2: a two-tier fleet from one inventory

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini --graph
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
@all:
  |--@ungrouped:
  |--@shop:
  |  |--@web:
  |  |  |--web1
  |  |  |--web2
  |  |--@db:
  |  |  |--db1
```

**Note:** The tree: @shop holds @web and @db, and each host sits under its own group.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini shop -m ping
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
web2 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
db1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** 3 of 3 hosts answered through the group shop.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini --host web2
```

**Output**

```text
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "shop_port": 8081
}
```

**Note:** web2 gets shop_port 8081 from host_vars/web2.yml, which beats group_vars/web.yml. web1 gets 8080, db1 gets db_port 5432.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Configure the web servers] ***********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The shop folder exists] **************************************************
changed: [web1]
changed: [web2]

TASK [The app config is in place] **********************************************
changed: [web1]
changed: [web2]

PLAY [Configure the database server] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]

TASK [The shop folder exists] **************************************************
changed: [db1]

TASK [The database config is in place] *****************************************
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: changed=2 on web1, 2 on web2, 2 on db1. On new servers each host makes the folder and its file.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Configure the web servers] ***********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The shop folder exists] **************************************************
ok: [web1]
ok: [web2]

TASK [The app config is in place] **********************************************
ok: [web1]
ok: [web2]

PLAY [Configure the database server] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]

TASK [The shop folder exists] **************************************************
ok: [db1]

TASK [The database config is in place] *****************************************
ok: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: 3 of 3 hosts report changed=0 and failed=0. This run is saved in second-run.txt.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-2-two-tier-fleet/inventory.ini shop -b -m command -a 'cat /etc/shop/app.conf /etc/shop/db.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[ERROR]: Task failed: Module failed: The command exited with a non-zero return code.
Origin: <adhoc 'command' task>

{'action': 'command', 'args': {'_raw_params': 'cat /etc/shop/app.conf /etc/shop/db.conf'}, 'timeout': 0, [...]

web1 | FAILED | rc=1 >>
host = web1
port = 8080
db_host = db1cat: /etc/shop/db.conf: No such file or directoryThe command exited with a non-zero return code.
web2 | FAILED | rc=1 >>
host = web2
port = 8081
db_host = db1cat: /etc/shop/db.conf: No such file or directoryThe command exited with a non-zero return code.
db1 | FAILED | rc=1 >>
port = 5432
allow = web1
allow = web2cat: /etc/shop/app.conf: No such file or directoryThe command exited with a non-zero return code.
```

**Note:** Each host prints the file it has, and an error for the one it should not have. Ansible marks those hosts as failed for this read, which is what you want to see.

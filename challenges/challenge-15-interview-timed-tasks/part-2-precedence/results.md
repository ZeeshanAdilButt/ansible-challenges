# Results: Challenge 15, part 2: debug variable precedence (15 minutes)

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini --host web1
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible"
}
```

**Note:** The inventory says max_clients none for web1. It must not set it at all, so that web1 falls back to the role default.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini --host web2
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "max_clients": 80
}
```

**Note:** The inventory says max_clients 80 for web2, from host_vars/web2.yml.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini challenges/challenge-15-interview-timed-tasks/part-2-precedence/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Harbour Pool booking servers] *********************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [booking : The booking folder exists] *************************************
changed: [web1]
changed: [web2]

TASK [booking : The booking limit is set] **************************************
changed: [web2]
changed: [web1]

TASK [Show the value this play uses] *******************************************
ok: [web1] => {
    "max_clients": 40
}
ok: [web2] => {
    "max_clients": 80
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run on new servers: changed=2 on web1 and 2 on web2 (the folder and the limit file).

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini challenges/challenge-15-interview-timed-tasks/part-2-precedence/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Harbour Pool booking servers] *********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [booking : The booking folder exists] *************************************
ok: [web1]
ok: [web2]

TASK [booking : The booking limit is set] **************************************
ok: [web2]
ok: [web1]

TASK [Show the value this play uses] *******************************************
ok: [web1] => {
    "max_clients": 40
}
ok: [web2] => {
    "max_clients": 80
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0 over both hosts.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini challenges/challenge-15-interview-timed-tasks/part-2-precedence/site.yml --check
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Harbour Pool booking servers] *********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [booking : The booking folder exists] *************************************
ok: [web2]
ok: [web1]

TASK [booking : The booking limit is set] **************************************
ok: [web1]
ok: [web2]

TASK [Show the value this play uses] *******************************************
ok: [web1] => {
    "max_clients": 40
}
ok: [web2] => {
    "max_clients": 80
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Check mode, no -e: 0 change(s) left.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-2-precedence/inventory.ini pool -m command -a 'cat /etc/booking/limits.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
max_clients=40
web2 | CHANGED | rc=0 >>
max_clients=80
```

**Note:** web1 holds max_clients=40, web2 holds max_clients=80.

# Results: Challenge 12, part 1: fix the connection and become

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Plant the faults on web2] ************************************************

TASK [The user ansible has the practice password lab] **************************
changed: [web2]

TASK [sudo asks the user ansible for a password] *******************************
changed: [web2]

TASK [SSH listens on port 2222] ************************************************
changed: [web2]

TASK [sshd reads the new port] *************************************************
changed: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml gives the user ansible on web2 the password lab, makes sudo ask for it, and moves SSH on web2 to port 2222.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible all -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -m ping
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
```

**Note:** 2 of 2 servers answer: web1 as the user with your key, web2 on port 2222.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini --host web2
```

**Output**

```text
{
    "ansible_become_password": "(hidden here)",
    "ansible_port": 2222,
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible"
}
```

**Note:** web2: port 2222, user ansible, a sudo password from host_vars/web2.yml. web1: user ansible, no sudo password.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible web2 -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -b -m ansible.builtin.command -a whoami
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED | rc=0 >>
root
```

**Note:** become on web2 makes you root.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/become.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Prove that become runs as root] ******************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [Write a file that only root may write] ***********************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: changed=1 on web1 and 1 on web2.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/become.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Prove that become runs as root] ******************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [Write a file that only root may write] ***********************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0 over both servers.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible all -i challenges/challenge-12-lab-debug-a-broken-run/part-1-connection-and-become/inventory.ini -b -m ansible.builtin.command -a whoami
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
root
web2 | CHANGED | rc=0 >>
root
```

**Note:** 2 of 2 servers print root.

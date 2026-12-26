# Results: Challenge 15, part 4: roll out safely (25 minutes)

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/rollout.yml as rollout.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the ticket servers release 1 and the restart script] ****************

TASK [The ticket folders exist] ************************************************
changed: [web2] => (item=/etc/tickets)
changed: [web3] => (item=/etc/tickets)
changed: [web1] => (item=/etc/tickets)
changed: [web1] => (item=/var/lib/tickets)
changed: [web2] => (item=/var/lib/tickets)
changed: [web3] => (item=/var/lib/tickets)

TASK [The config names release 1] **********************************************
changed: [web2]
changed: [web1]
changed: [web3]

TASK [The restart script is in place] ******************************************
changed: [web1]
changed: [web2]
changed: [web3]

PLAY [Fill the disk on web2] ***************************************************

TASK [The old exports folder exists] *******************************************
changed: [web2]

TASK [The old exports are there] ***********************************************
changed: [web2] => (item=1)
changed: [web2] => (item=2)
changed: [web2] => (item=3)

TASK [The disk monitor has left its marker] ************************************
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=6    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=3    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml puts release 1 and the restart script on web1, web2 and web3, and fills the disk on web2.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [Look for the disk-full marker] *******************************************
ok: [web1]

TASK [Stop on a server whose disk is full] *************************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
changed: [web1]

RUNNING HANDLER [Restart the ticket service] ***********************************
changed: [web1]

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Look for the disk-full marker] *******************************************
ok: [web2]

TASK [Stop on a server whose disk is full] *************************************
[ERROR]: Task failed: Action failed: The disk on web2 is full. Clean it before the rollout.
Origin: /work/challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/rollout.yml:14:7

12       register: disk_full
13
14     - name: Stop on a server whose disk is full
         ^ column 7

fatal: [web2]: FAILED! => {
    "assertion": "not disk_full.stat.exists",
    "changed": false,
    "evaluated_to": false,
    "msg": "The disk on web2 is full. Clean it before the rollout."
}

NO MORE HOSTS LEFT *************************************************************

NO MORE HOSTS LEFT *************************************************************

PLAY RECAP *********************************************************************
web1                       : ok=5    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** First run, exit code 2: web1 changed=2, web2 failed=1, web3 is not in the recap: it was never reached. The run ends with an error on purpose.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web -m command -a 'cat /etc/tickets/app.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED | rc=0 >>
release=1
web3 | CHANGED | rc=0 >>
release=1
web1 | CHANGED | rc=0 >>
release=2
```

**Note:** After the first run: web1 release=2, 1 restart(s); web2 release=1, 0 restart(s); web3 release=1, 0 restart(s).

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web2 -b -m file -a 'path=/var/lib/tickets/old-exports state=absent'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": true,
    "path": "/var/lib/tickets/old-exports",
    "state": "absent"
}
```

**Note:** The old exports on web2 are gone.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web2 -b -m file -a 'path=/var/lib/tickets/disk-full state=absent'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": true,
    "path": "/var/lib/tickets/disk-full",
    "state": "absent"
}
```

**Note:** The disk-full marker on web2 is gone.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [Look for the disk-full marker] *******************************************
ok: [web1]

TASK [Stop on a server whose disk is full] *************************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
ok: [web1]

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Look for the disk-full marker] *******************************************
ok: [web2]

TASK [Stop on a server whose disk is full] *************************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
changed: [web2]

RUNNING HANDLER [Restart the ticket service] ***********************************
changed: [web2]

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web3]

TASK [Look for the disk-full marker] *******************************************
ok: [web3]

TASK [Stop on a server whose disk is full] *************************************
ok: [web3] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
changed: [web3]

RUNNING HANDLER [Restart the ticket service] ***********************************
changed: [web3]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=5    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=5    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: web1 changed=0, web2 changed=2, web3 changed=2. web2 and web3 change and restart once each.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [Look for the disk-full marker] *******************************************
ok: [web1]

TASK [Stop on a server whose disk is full] *************************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
ok: [web1]

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Look for the disk-full marker] *******************************************
ok: [web2]

TASK [Stop on a server whose disk is full] *************************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
ok: [web2]

PLAY [Roll out ticket release 2, one server at a time] *************************

TASK [Gathering Facts] *********************************************************
ok: [web3]

TASK [Look for the disk-full marker] *******************************************
ok: [web3]

TASK [Stop on a server whose disk is full] *************************************
ok: [web3] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The config names release 2] **********************************************
ok: [web3]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Third run: changed=0 over the three servers, failed=0.

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-4-rolling-update/inventory.ini web -m command -a 'cat /etc/tickets/app.conf /var/log/tickets-restart.log'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED | rc=0 >>
release=2
restarted release=2
web3 | CHANGED | rc=0 >>
release=2
restarted release=2
web1 | CHANGED | rc=0 >>
release=2
restarted release=2
```

**Note:** At the end: web1 release=2, 1 restart(s); web2 release=2, 1 restart(s); web3 release=2, 1 restart(s).

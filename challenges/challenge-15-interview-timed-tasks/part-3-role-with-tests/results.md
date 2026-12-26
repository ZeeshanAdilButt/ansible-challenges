# Results: Challenge 15, part 3: write a role with tests (30 minutes)

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/roles/motd as roles/motd. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the web hosts the banner script] ************************************

TASK [The banner script is in place] *******************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml puts /usr/local/bin/banner-changed on web1 and web2.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Show the clinic banner on every server] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [motd : The login banner is in place] *************************************
changed: [web1]
changed: [web2]

RUNNING HANDLER [motd : Record the banner change] ******************************
changed: [web2]
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: changed=2 on web1 and 2 on web2. The handler ran on 2 host(s).

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Show the clinic banner on every server] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [motd : The login banner is in place] *************************************
ok: [web2]
ok: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0. The handler ran on 0 host(s).

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini web -m command -a 'cat /etc/motd'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
Riverside Clinic server web1
System: Debian 12.15
On call: desk 104
web2 | CHANGED | rc=0 >>
Riverside Clinic server web2
System: Debian 12.15
On call: night desk 210
```

**Note:** The banner on each host: its name, its system from facts, and its contact.

## Step 5

**Command**

```sh
ANSIBLE_ROLES_PATH=/work/challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/roles/motd/tests/test.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Test the motd role] ******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [motd : The login banner is in place] *************************************
ok: [web1]
ok: [web2]

TASK [Read the banner] *********************************************************
ok: [web2]
ok: [web1]

TASK [Read the file details] ***************************************************
ok: [web1]
ok: [web2]

TASK [The banner names this host, its system and the contact] ******************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

PLAY RECAP *********************************************************************
web1                       : ok=5    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=5    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Your test on the real role: failed on 0 host(s). It must pass.

## Step 6

**Command**

```sh
ANSIBLE_ROLES_PATH=/work/challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/broken-copy/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/broken-copy/roles/motd/tests/test.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Test the motd role] ******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [motd : The login banner is in place] *************************************
changed: [web1]
changed: [web2]

RUNNING HANDLER [motd : Record the banner change] ******************************
changed: [web1]
changed: [web2]

TASK [Read the banner] *********************************************************
ok: [web1]
ok: [web2]

TASK [Read the file details] ***************************************************
ok: [web1]
ok: [web2]

TASK [The banner names this host, its system and the contact] ******************
[ERROR]: Task failed: Action failed: /etc/motd does not hold the clinic banner for this host
Origin: /work/challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/broken-copy/roles/motd/tests/test.yml:19:7

17       register: banner_file
18
19     - name: The banner names this host, its system and the contact
         ^ column 7

fatal: [web1]: FAILED! => {
    "assertion": "ansible_facts['hostname'] in (banner.content | b64decode)",
    "changed": false,
    "evaluated_to": false,
    "msg": "/etc/motd does not hold the clinic banner for this host"
}
fatal: [web2]: FAILED! => {
    "assertion": "ansible_facts['hostname'] in (banner.content | b64decode)",
    "changed": false,
    "evaluated_to": false,
    "msg": "/etc/motd does not hold the clinic banner for this host"
}

PLAY RECAP *********************************************************************
web1                       : ok=5    changed=2    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0   
web2                       : ok=5    changed=2    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** Your test on the broken copy: failed on 2 of 2 host(s). A test is worth having only if it can fail.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Show the clinic banner on every server] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [motd : The login banner is in place] *************************************
changed: [web1]
changed: [web2]

RUNNING HANDLER [motd : Record the banner change] ******************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=3    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** site.yml puts the real banner back after the broken copy.

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/inventory.ini challenges/challenge-15-interview-timed-tasks/part-3-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Show the clinic banner on every server] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [motd : The login banner is in place] *************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** A further run of site.yml: changed=0.

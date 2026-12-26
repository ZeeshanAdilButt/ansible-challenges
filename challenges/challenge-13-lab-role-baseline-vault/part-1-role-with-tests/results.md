# Results: Challenge 13, part 1: a role with defaults, a handler and a test

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/playbook.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Sunrise Bakery order page] ************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The bakery folder exists] ************************************************
changed: [web1]
changed: [web2]

TASK [The bakery config is written] ********************************************
changed: [web1]
changed: [web2]

RUNNING HANDLER [Reload bakery] ************************************************
changed: [web2]
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** The flat playbook, once: changed=3 on web1 and 3 on web2 (the folder, the config file and the handler).

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Sunrise Bakery order page] ************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery config is written] ***********************************
changed: [web1]
changed: [web2]

RUNNING HANDLER [bakery : Reload bakery] ***************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** site.yml, first run: changed=2 on web1 and 2 on web2. Both get the new greeting from group_vars/web.yml, web2 also its own port, and the handler runs once per host.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Sunrise Bakery order page] ************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery config is written] ***********************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** site.yml, second run: changed=0 over both hosts. The handler did not run.

## Step 4

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles/bakery/tests/test.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Test the bakery role] ****************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery config is written] ***********************************
ok: [web2]
ok: [web1]

TASK [Read the facts of the config file] ***************************************
ok: [web1]
ok: [web2]

TASK [The config file exists with mode 0644] ***********************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [Read the config file] ****************************************************
ok: [web1]
ok: [web2]

TASK [The config holds this host's port and greeting] **************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

PLAY RECAP *********************************************************************
web1                       : ok=7    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=7    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Your test: 4 "All assertions passed" lines, failed=0.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini web -b -m ansible.builtin.command -a 'grep port= /etc/bakery/bakery.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
port=8080
web2 | CHANGED | rc=0 >>
port=8081
```

**Note:** web1 has 8080, web2 has 8081.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini web -b -m ansible.builtin.command -a 'tail -n 1 /var/log/bakery-reload.log'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
reloaded with Warm rolls from seven
web2 | CHANGED | rc=0 >>
reloaded with Warm rolls from seven
```

**Note:** The last reload line on each host names the new greeting. Lines for "Warm rolls from seven": 1 on web1, 1 on web2.

## Step 7

**Command**

```sh
ANSIBLE_ROLES_PATH=challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles/bakery/tests/test.yml    # with {{ bakery_port }} replaced by 8080 in the template
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Test the bakery role] ****************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery config is written] ***********************************
ok: [web1]
changed: [web2]

TASK [Read the facts of the config file] ***************************************
ok: [web1]
ok: [web2]

TASK [The config file exists with mode 0644] ***********************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [Read the config file] ****************************************************
ok: [web1]
ok: [web2]

TASK [The config holds this host's port and greeting] **************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}
[ERROR]: Task failed: Action failed: expected port 8081 and greeting Warm rolls from seven
Origin: /work/challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/roles/bakery/tests/test.yml:26:7

24       register: conf
25
26     - name: The config holds this host's port and greeting
         ^ column 7

fatal: [web2]: FAILED! => {
    "assertion": "('port=' ~ bakery_port) in (conf.content | b64decode).splitlines()",
    "changed": false,
    "evaluated_to": false,
    "msg": "expected port 8081 and greeting Warm rolls from seven"
}

PLAY RECAP *********************************************************************
web1                       : ok=7    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=1    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** With port=8080 typed into the template, your test fails on web2. A test that cannot fail proves nothing. (The test applied the broken role first, so web2 now holds 8080.)

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-1-role-with-tests/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Sunrise Bakery order page] ************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bakery : The bakery config is written] ***********************************
ok: [web1]
changed: [web2]

RUNNING HANDLER [bakery : Reload bakery] ***************************************
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** The template is back, and site.yml repairs web2: changed=0 on web1 and 2 on web2.

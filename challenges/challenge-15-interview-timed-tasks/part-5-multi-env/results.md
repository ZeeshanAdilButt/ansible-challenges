# Results: Challenge 15, part 5: design a multi-environment layout

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files, without the flat hosts.ini. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/dev/hosts.ini --host web1
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "gym_db": "db-dev.gym.internal",
    "gym_env": "dev"
}
```

**Note:** dev lists web1. web1 gets gym_env dev and gym_db db-dev.gym.internal.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini --host web2
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "gym_db": "db-prod.gym.internal",
    "gym_env": "prod"
}
```

**Note:** prod lists web2. web2 gets gym_env prod and gym_db db-prod.gym.internal.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/dev/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Brightside Gym booking site] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [Refuse production without confirm_prod=yes] ******************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The gym folder exists] ***************************************************
changed: [web1]

TASK [The environment file is in place] ****************************************
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** dev: changed=2 on web1, exit code 0. No confirm is needed for dev.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Brightside Gym booking site] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Refuse production without confirm_prod=yes] ******************************
[ERROR]: Task failed: Action failed: This is production. Run again with -e confirm_prod=yes.
Origin: /work/challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml:8:7

6   become: true
7   tasks:
8     - name: Refuse production without confirm_prod=yes
        ^ column 7

fatal: [web2]: FAILED! => {
    "assertion": "gym_env != 'prod' or (confirm_prod | default('no')) == 'yes'",
    "changed": false,
    "evaluated_to": false,
    "msg": "This is production. Run again with -e confirm_prod=yes."
}

PLAY RECAP *********************************************************************
web2                       : ok=1    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** prod without the confirm: exit code 2, changed=0 and failed=1 on web2. The guard must stop the run before any change.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini web -m ansible.builtin.stat -a path=/etc/gym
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
    "stat": {
        "exists": false
    }
}
```

**Note:** "exists": false on web2: the guard ran first and nothing changed.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml -e confirm_prod=yes
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Brightside Gym booking site] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Refuse production without confirm_prod=yes] ******************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The gym folder exists] ***************************************************
changed: [web2]

TASK [The environment file is in place] ****************************************
changed: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prod with the confirm: changed=2 on web2, exit code 0.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/dev/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Brightside Gym booking site] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [Refuse production without confirm_prod=yes] ******************************
ok: [web1] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The gym folder exists] ***************************************************
ok: [web1]

TASK [The environment file is in place] ****************************************
ok: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** dev again: changed=0 on web1.

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-5-multi-env/inventories/prod/hosts.ini challenges/challenge-15-interview-timed-tasks/part-5-multi-env/site.yml -e confirm_prod=yes
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Brightside Gym booking site] **********************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Refuse production without confirm_prod=yes] ******************************
ok: [web2] => {
    "changed": false,
    "msg": "All assertions passed"
}

TASK [The gym folder exists] ***************************************************
ok: [web2]

TASK [The environment file is in place] ****************************************
ok: [web2]

PLAY RECAP *********************************************************************
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prod again: changed=0 on web2.

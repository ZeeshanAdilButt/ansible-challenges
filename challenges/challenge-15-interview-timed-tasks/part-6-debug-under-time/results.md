# Results: Challenge 15, part 6: five faults in 25 minutes

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files, without group_vars/washers.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the laundry servers the reload script] ******************************

TASK [The reload script is in place] *******************************************
changed: [web2]
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml copies /usr/local/bin/laundry-reload to web1 and web2.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --syntax-check challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

playbook: challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml
```

**Note:** The syntax check passes: the YAML loads and every module name resolves.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --host web2
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "dryer_minutes": 45,
    "opening_hours": "07:00-22:00"
}
```

**Note:** web2 gets opening_hours 07:00-22:00 from the inventory.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini --list-hosts challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

playbook: challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml

  play #1 (laundry): Prepare all laundry servers	TAGS: []
    pattern: ['laundry']
    hosts (2):
      web2
      web1

  play #2 (dryers): Set up the dryers	TAGS: []
    pattern: ['dryers']
    hosts (1):
      web2
```

**Note:** The play "Set up the dryers" reaches: web2.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Prepare all laundry servers] *********************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [The settings folder exists] **********************************************
changed: [web1]
changed: [web2]

TASK [The opening hours are written] *******************************************
changed: [web1]
changed: [web2]

TASK [The shop name is set] ****************************************************
changed: [web1]
changed: [web2]

PLAY [Set up the dryers] *******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [The dryer settings are written] ******************************************
changed: [web2]

RUNNING HANDLER [Reload the laundry app] ***************************************
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=7    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: exit code 0, changed=3 on web1 and 5 on web2.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Prepare all laundry servers] *********************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [The settings folder exists] **********************************************
ok: [web1]
ok: [web2]

TASK [The opening hours are written] *******************************************
ok: [web1]
ok: [web2]

TASK [The shop name is set] ****************************************************
ok: [web1]
ok: [web2]

PLAY [Set up the dryers] *******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [The dryer settings are written] ******************************************
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: exit code 0, changed=0 on web1 and 0 on web2.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-15-interview-timed-tasks/part-6-debug-under-time/inventory.ini laundry -m command -a 'cat /etc/laundry/hours.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
hours=07:00-22:00
web2 | CHANGED | rc=0 >>
hours=07:00-22:00
```

**Note:** hours.conf: hours=07:00-22:00 on web1, hours=07:00-22:00 on web2. The reload log on web2 has 1 line(s). web1 has no dryers.conf.

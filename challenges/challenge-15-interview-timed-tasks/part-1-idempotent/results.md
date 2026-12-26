# Results: Challenge 15, part 1: make it idempotent (20 minutes)

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/menu.yml as menu.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the web hosts the till config and the dish cards] *******************

TASK [The canteen folders exist] ***********************************************
changed: [web1] => (item=/etc/canteen)
changed: [web2] => (item=/etc/canteen)
changed: [web2] => (item=/opt/canteen/src/cards)
changed: [web1] => (item=/opt/canteen/src/cards)

TASK [The till config has the old opening hour] ********************************
changed: [web1]
changed: [web2]

TASK [The dish cards are written] **********************************************
changed: [web1] => (item={'day': 'monday', 'dish': 'rice and lentils'})
changed: [web2] => (item={'day': 'monday', 'dish': 'rice and lentils'})
changed: [web1] => (item={'day': 'tuesday', 'dish': 'vegetable pasta'})
changed: [web2] => (item={'day': 'tuesday', 'dish': 'vegetable pasta'})

TASK [The dish cards are packed in cards.tar] **********************************
changed: [web2]
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml writes till.conf (open_hour=6) and packs cards.tar on web1 and web2.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/menu.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Publish the Maple Lane canteen menu] *************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The canteen account exists] **********************************************
changed: [web2]
changed: [web1]

TASK [The menu folder exists] **************************************************
changed: [web1]
changed: [web2]

TASK [The menu is written] *****************************************************
changed: [web1]
changed: [web2]

TASK [The till opens at 7] *****************************************************
changed: [web1]
changed: [web2]

TASK [The dish cards are unpacked] *********************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: changed=5 on web1 and 5 on web2. Five jobs, all with work to do on new servers.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/menu.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Publish the Maple Lane canteen menu] *************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [The canteen account exists] **********************************************
ok: [web2]
ok: [web1]

TASK [The menu folder exists] **************************************************
ok: [web1]
ok: [web2]

TASK [The menu is written] *****************************************************
ok: [web1]
ok: [web2]

TASK [The till opens at 7] *****************************************************
ok: [web1]
ok: [web2]

TASK [The dish cards are unpacked] *********************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0 on web1, 0 on web2, ignored=0 in all. This is the quiet run.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible web1 -b -m shell -a "echo spilled > /srv/canteen/menu.txt && sed -i 's/^open_hour=.*/open_hour=6/' /etc/canteen/till.conf"
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
```

**Note:** A spill on web1: the menu is overwritten and the till is set back to 6.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-1-idempotent/menu.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Publish the Maple Lane canteen menu] *************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The canteen account exists] **********************************************
ok: [web1]
ok: [web2]

TASK [The menu folder exists] **************************************************
ok: [web1]
ok: [web2]

TASK [The menu is written] *****************************************************
ok: [web2]
changed: [web1]

TASK [The till opens at 7] *****************************************************
changed: [web1]
ok: [web2]

TASK [The dish cards are unpacked] *********************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Run after the spill: changed=2 on web1 (the menu and the till) and 0 on web2. The recap tells the truth.

## Step 6

**Command**

```sh
docker exec anp-web1 sh -c 'id -u canteen; stat -c "%U %a" /srv/canteen; cat /srv/canteen/menu.txt /etc/canteen/till.conf; ls /srv/canteen/cards'
docker exec anp-web2 sh -c 'id -u canteen; stat -c "%U %a" /srv/canteen; cat /srv/canteen/menu.txt /etc/canteen/till.conf; ls /srv/canteen/cards'
```

**Output**

```text
{
  "web1": {
    "uid": 999,
    "folder": "canteen 755",
    "menu": "Monday: rice and lentils|Tuesday: vegetable pasta|Wednesday: chicken soup",
    "tillOpenLines": 1,
    "till": "till_name=canteen-till|open_hour=7|close_hour=15",
    "cards": true
  },
  "web2": {
    "uid": 999,
    "folder": "canteen 755",
    "menu": "Monday: rice and lentils|Tuesday: vegetable pasta|Wednesday: chicken soup",
    "tillOpenLines": 1,
    "till": "till_name=canteen-till|open_hour=7|close_hour=15",
    "cards": true
  }
}
```

**Note:** What each web host holds after the three runs, read with docker exec.

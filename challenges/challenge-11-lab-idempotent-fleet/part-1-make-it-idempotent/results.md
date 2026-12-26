# Results: Challenge 11, part 1: make a playbook idempotent

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/site.yml as site.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the web hosts the two shop scripts] *********************************

TASK [The migration script is in place] ****************************************
changed: [web1]
changed: [web2]

TASK [The check script is in place] ********************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml copies shop-migrate and shop-check to web1 and web2. db1 is not in the play.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Corner Books shop] ********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The shop user exists] ****************************************************
changed: [web2]
changed: [web1]

TASK [The shop folder exists] **************************************************
changed: [web1]
changed: [web2]

TASK [The opening hours are set] ***********************************************
changed: [web2]
changed: [web1]

TASK [The database is migrated] ************************************************
changed: [web1]
changed: [web2]

TASK [The shop config passes its check] ****************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run on new servers: changed=4 on web1 and changed=4 on web2. A first run has work to do: the account, the folder, the file and the migration.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-11-lab-idempotent-fleet/part-1-make-it-idempotent/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Corner Books shop] ********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The shop user exists] ****************************************************
ok: [web1]
ok: [web2]

TASK [The shop folder exists] **************************************************
ok: [web1]
ok: [web2]

TASK [The opening hours are set] ***********************************************
ok: [web1]
ok: [web2]

TASK [The database is migrated] ************************************************
ok: [web2]
ok: [web1]

TASK [The shop config passes its check] ****************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run, nothing changed in between: changed=0 on web1 and changed=0 on web2. This is the test of idempotence.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible web -m command -a 'cat /srv/shop/shop.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
open=9
web2 | CHANGED | rc=0 >>
open=9
```

**Note:** The config file on each web host: web1 has 1 line(s), web2 has 1. It must be exactly one line, open=9. (command says CHANGED because it always does.)

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible web -m command -a 'wc -l /var/log/shop-migrate.log'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED | rc=0 >>
1 /var/log/shop-migrate.log
web1 | CHANGED | rc=0 >>
1 /var/log/shop-migrate.log
```

**Note:** The migration log: 1 line(s) on web1, 1 on web2. The first run migrated once; the second run must not add a line.

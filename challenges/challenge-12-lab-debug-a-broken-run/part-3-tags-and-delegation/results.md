# Results: Challenge 12, part 3: run only what you need

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/site.yml as site.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the flower shop] **************************************************

TASK [Make the shop folders] ***************************************************
changed: [web1] => (item=/etc/shop)
changed: [web2] => (item=/etc/shop)
changed: [web1] => (item=/srv/shop)
changed: [web2] => (item=/srv/shop)

TASK [Write the shop config] ***************************************************
changed: [web1]
changed: [web2]

TASK [Write the opening hours page] ********************************************
changed: [web1]
changed: [web2]

TASK [Write the special of the day page] ***************************************
changed: [web1]
changed: [web2]

TASK [Write one deploy line on web1] *******************************************
changed: [web1]

TASK [Write the last deploy on the control node] *******************************
changed: [web1 -> localhost]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=6    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First full run on new servers: failed=0. The folders, the config and the pages exist now.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --list-tags
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

playbook: challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml

  play #1 (web): Set up the flower shop	TAGS: []
      TASK TAGS: [config, pages]
```

**Note:** The tags the playbook uses.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --list-tasks --tags config
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

playbook: challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml

  play #1 (web): Set up the flower shop	TAGS: []
    tasks:
      Write the shop config	TAGS: [config]
```

**Note:** The tasks a run with --tags config includes.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --tags config -e 'shop_hours="10 to 16"'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the flower shop] **************************************************

TASK [Write the shop config] ***************************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Only the config, with new hours.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible web1 -m ansible.builtin.command -a 'cat /etc/shop/shop.conf /srv/shop/hours.html'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
hours=10 to 16
<p>Open 9 to 17</p>
```

**Note:** web1: the config says "hours=10 to 16", the page still says "<p>Open 9 to 17</p>".

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --tags pages -e 'shop_hours=CHECK shop_special=CHECK'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the flower shop] **************************************************

TASK [Write the opening hours page] ********************************************
changed: [web1]
changed: [web2]

TASK [Write the special of the day page] ***************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Only the pages, with new values.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the flower shop] **************************************************

TASK [Make the shop folders] ***************************************************
ok: [web1] => (item=/etc/shop)
ok: [web2] => (item=/etc/shop)
ok: [web1] => (item=/srv/shop)
ok: [web2] => (item=/srv/shop)

TASK [Write the shop config] ***************************************************
changed: [web1]
changed: [web2]

TASK [Write the opening hours page] ********************************************
changed: [web1]
changed: [web2]

TASK [Write the special of the day page] ***************************************
changed: [web1]
changed: [web2]

TASK [Write one deploy line on web1] *******************************************
changed: [web1]

TASK [Write the last deploy on the control node] *******************************
ok: [web1 -> localhost]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** A full run with no -e puts the old values back. The deploy line and the record run too.

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the flower shop] **************************************************

TASK [Make the shop folders] ***************************************************
ok: [web1] => (item=/etc/shop)
ok: [web2] => (item=/etc/shop)
ok: [web1] => (item=/srv/shop)
ok: [web2] => (item=/srv/shop)

TASK [Write the shop config] ***************************************************
ok: [web1]
ok: [web2]

TASK [Write the opening hours page] ********************************************
ok: [web1]
ok: [web2]

TASK [Write the special of the day page] ***************************************
ok: [web1]
ok: [web2]

TASK [Write one deploy line on web1] *******************************************
changed: [web1]

TASK [Write the last deploy on the control node] *******************************
ok: [web1 -> localhost]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** One more full run: failed=0.

## Step 9

**Command**

```sh
node toolkit/ansible.mjs ansible web -m ansible.builtin.command -a 'wc -l /var/log/shop-deploys.log'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
3 /var/log/shop-deploys.log
[ERROR]: Task failed: Module failed: The command exited with a non-zero return code.
Origin: <adhoc 'ansible.builtin.command' task>

{'action': 'ansible.builtin.command', 'args': {'_raw_params': 'wc -l /var/log/shop-deploys.log'}, 'timeout': 0, [...]

web2 | FAILED | rc=1 >>
wc: /var/log/shop-deploys.log: No such file or directoryThe command exited with a non-zero return code.
```

**Note:** web1 has the deploy log, one line per full run. web2 fails with no such file: it has no log.

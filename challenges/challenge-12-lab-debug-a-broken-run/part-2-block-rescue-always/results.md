# Results: Challenge 12, part 2: catch a failure and clean up

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/deploy.yml as deploy.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Release v1 and the self-test on every host] ******************************

TASK [The release and config folders exist] ************************************
changed: [web2] => (item=/srv/shop/releases/v1)
changed: [web1] => (item=/srv/shop/releases/v1)
changed: [db1] => (item=/srv/shop/releases/v1)
changed: [web2] => (item=/etc/shop)
changed: [web1] => (item=/etc/shop)
changed: [db1] => (item=/etc/shop)

TASK [Release v1 has its page] *************************************************
changed: [web1]
changed: [web2]
changed: [db1]

TASK [Release v1 is live] ******************************************************
changed: [web1]
changed: [web2]
changed: [db1]

TASK [The self-test is in place] ***********************************************
changed: [web2]
changed: [web1]
changed: [db1]

TASK [web1 and db1 have the card reader] ***************************************
skipping: [web2]
changed: [web1]
changed: [db1]

TASK [The payments service is down on db1] *************************************
skipping: [web1]
skipping: [web2]
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=6    changed=6    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=5    changed=5    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web2                       : ok=4    changed=4    unreachable=0    failed=0    skipped=2    rescued=0    ignored=0
```

**Note:** Release v1 is live on web1, web2 and db1. web1 has the card reader, web2 has none, db1 has one but its payments service is down.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Deploy release v2 of the booking page] ***********************************

TASK [Copy release v2] *********************************************************
changed: [db1]
changed: [web1]
changed: [web2]

TASK [Switch current to v2] ****************************************************
changed: [web2]
changed: [web1]
changed: [db1]

TASK [Run the self-test] *******************************************************
ok: [web1]
[ERROR]: Task failed: Module failed: A 'failed_when' expression evaluated to 'True'.
Origin: /work/challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml:22:11

20             state: link
21
22         - name: Run the self-test
             ^ column 11

fatal: [web2]: FAILED! => {"changed": false, "changed_when_result": false, "cmd": ["/usr/local/bin/shop-selftest"], "delta": "0:00:00.002708", "end": "2026-12-26 13:05:37.951125", "failed_when_result": true, "failed_when_suppressed_exception": "(traceback unavailable)", "msg": "The command exited with a non-zero return code.", "rc": 2, "start": "2026-12-26 13:05:37.948417", "stderr": "ERROR: card  ... [102 more characters left out]
[ERROR]: Task failed: Action failed: A 'failed_when' expression evaluated to 'True'.
Origin: /work/challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml:22:11

20             state: link
21
22         - name: Run the self-test
             ^ column 11

fatal: [db1]: FAILED! => {"changed": false, "changed_when_result": false, "cmd": ["/usr/local/bin/shop-selftest"], "delta": "0:00:00.002684", "end": "2026-12-26 13:05:37.951106", "failed_when_result": true, "msg": "Task failed: Action failed: A 'failed_when' expression evaluated to 'True'.", "rc": 0, "start": "2026-12-26 13:05:37.948422", "stderr": "", "stderr_lines": [], "stdout": "ERROR: payment ... [66 more characters left out]

TASK [Switch current back to v1] ***********************************************
changed: [web2]
changed: [db1]

TASK [Write the rollback line] *************************************************
changed: [web2]
changed: [db1]

TASK [Write the deploy line] ***************************************************
changed: [web1]
changed: [db1]
changed: [web2]

PLAY RECAP *********************************************************************
db1                        : ok=5    changed=5    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0   
web1                       : ok=4    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=5    changed=5    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0
```

**Note:** First deploy: exit code 0. rescued=1 on web2 and 1 on db1, failed=0 over all hosts.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Deploy release v2 of the booking page] ***********************************

TASK [Copy release v2] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [Switch current to v2] ****************************************************
ok: [web1]
changed: [web2]
changed: [db1]

TASK [Run the self-test] *******************************************************
ok: [web1]
[ERROR]: Task failed: Action failed: A 'failed_when' expression evaluated to 'True'.
Origin: /work/challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml:22:11

20             state: link
21
22         - name: Run the self-test
             ^ column 11

fatal: [db1]: FAILED! => {"changed": false, "changed_when_result": false, "cmd": ["/usr/local/bin/shop-selftest"], "delta": "0:00:00.002665", "end": "2026-12-26 13:05:42.091070", "failed_when_result": true, "msg": "Task failed: Action failed: A 'failed_when' expression evaluated to 'True'.", "rc": 0, "start": "2026-12-26 13:05:42.088405", "stderr": "", "stderr_lines": [], "stdout": "ERROR: payment ... [66 more characters left out]
[ERROR]: Task failed: Module failed: A 'failed_when' expression evaluated to 'True'.
Origin: /work/challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml:22:11

20             state: link
21
22         - name: Run the self-test
             ^ column 11

fatal: [web2]: FAILED! => {"changed": false, "changed_when_result": false, "cmd": ["/usr/local/bin/shop-selftest"], "delta": "0:00:00.002960", "end": "2026-12-26 13:05:42.090289", "failed_when_result": true, "failed_when_suppressed_exception": "(traceback unavailable)", "msg": "The command exited with a non-zero return code.", "rc": 2, "start": "2026-12-26 13:05:42.087329", "stderr": "ERROR: card  ... [102 more characters left out]

TASK [Switch current back to v1] ***********************************************
changed: [web2]
changed: [db1]

TASK [Write the rollback line] *************************************************
changed: [web2]
changed: [db1]

TASK [Write the deploy line] ***************************************************
changed: [web1]
changed: [web2]
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=5    changed=4    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0   
web1                       : ok=4    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=5    changed=4    unreachable=0    failed=0    skipped=0    rescued=1    ignored=0
```

**Note:** Second deploy: exit code 0. changed=1 on web1 (the deploy line only), rescued=1 on web2 and 1 on db1.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'readlink /srv/shop/current'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
/srv/shop/releases/v2
web2 | CHANGED | rc=0 >>
/srv/shop/releases/v1
db1 | CHANGED | rc=0 >>
/srv/shop/releases/v1
```

**Note:** web1 points at v2, web2 at v1, db1 at v1.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'tail -n 1 /var/log/shop-rollback.log'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[ERROR]: Task failed: Module failed: The command exited with a non-zero return code.
Origin: <adhoc 'ansible.builtin.command' task>

{'action': 'ansible.builtin.command', 'args': {'_raw_params': 'tail -n 1 /var/log/shop-rollback.log'}, 'timeout': [...]

web1 | FAILED | rc=1 >>
tail: cannot open '/var/log/shop-rollback.log' for reading: No such file or directoryThe command exited with a non-zero return code.
web2 | CHANGED | rc=0 >>
web2 rolled back: Run the self-test
db1 | CHANGED | rc=0 >>
db1 rolled back: Run the self-test
```

**Note:** web2: "web2 rolled back: Run the self-test". db1: "db1 rolled back: Run the self-test". web1 fails with no such file, because it never rolled back.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-2-block-rescue-always/deploy.yml --limit web1
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Deploy release v2 of the booking page] ***********************************

TASK [Copy release v2] *********************************************************
ok: [web1]

TASK [Switch current to v2] ****************************************************
ok: [web1]

TASK [Run the self-test] *******************************************************
ok: [web1]

TASK [Write the deploy line] ***************************************************
changed: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** A run limited to web1: changed=1.

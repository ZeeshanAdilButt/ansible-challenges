# Results: Challenge 14, part 1: a rolling update with serial and handlers

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/rollout.yml as rollout.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give the web hosts the ticket shop on version 1] *************************

TASK [The shop folders exist] **************************************************
changed: [web3] => (item=/etc/shop)
changed: [web1] => (item=/etc/shop)
changed: [web4] => (item=/etc/shop)
changed: [web2] => (item=/etc/shop)
changed: [web5] => (item=/etc/shop)
changed: [web3] => (item=/var/lib/shop)
changed: [web1] => (item=/var/lib/shop)
changed: [web4] => (item=/var/lib/shop)
changed: [web2] => (item=/var/lib/shop)
changed: [web5] => (item=/var/lib/shop)
changed: [web3] => (item=/var/log/shop)
changed: [web1] => (item=/var/log/shop)
changed: [web5] => (item=/var/log/shop)
changed: [web4] => (item=/var/log/shop)
changed: [web2] => (item=/var/log/shop)
changed: [web1] => (item=/srv/shop)
changed: [web3] => (item=/srv/shop)
changed: [web5] => (item=/srv/shop)
changed: [web4] => (item=/srv/shop)
changed: [web2] => (item=/srv/shop)
changed: [web6] => (item=/etc/shop)
changed: [web6] => (item=/var/lib/shop)
changed: [web6] => (item=/var/log/shop)
changed: [web6] => (item=/srv/shop)

TASK [The config says version 1] ***********************************************
changed: [web3]
changed: [web2]
changed: [web1]
changed: [web4]
changed: [web5]
changed: [web6]

TASK [The shop runs version 1] *************************************************
changed: [web1]
changed: [web2]
changed: [web3]
changed: [web4]
changed: [web5]
changed: [web6]

TASK [The seat map and its backup are in place] ********************************
changed: [web1] => (item=/srv/shop/seats.db)
changed: [web2] => (item=/srv/shop/seats.db)
changed: [web3] => (item=/srv/shop/seats.db)
changed: [web4] => (item=/srv/shop/seats.db)
changed: [web5] => (item=/srv/shop/seats.db)
changed: [web2] => (item=/srv/shop/seats.db.bak)
changed: [web1] => (item=/srv/shop/seats.db.bak)
changed: [web3] => (item=/srv/shop/seats.db.bak)
changed: [web4] => (item=/srv/shop/seats.db.bak)
changed: [web5] => (item=/srv/shop/seats.db.bak)
changed: [web6] => (item=/srv/shop/seats.db)
changed: [web6] => (item=/srv/shop/seats.db.bak)

TASK [The restart script is in place] ******************************************
changed: [web1]
changed: [web2]
changed: [web3]
changed: [web4]
changed: [web5]
changed: [web6]

TASK [The health check is in place] ********************************************
changed: [web1]
changed: [web2]
changed: [web3]
changed: [web4]
changed: [web5]
changed: [web6]

TASK [The seat map on web2 is empty (the disk filled up last night)] ***********
skipping: [web1]
skipping: [web3]
skipping: [web4]
skipping: [web5]
skipping: [web6]
changed: [web2]

PLAY [Give db1 the load balancer pool] *****************************************

TASK [The pool folder exists] **************************************************
changed: [db1]

TASK [The pool lists every web host] *******************************************
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=6    changed=6    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web2                       : ok=7    changed=7    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=6    changed=6    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web4                       : ok=6    changed=6    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web5                       : ok=6    changed=6    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web6                       : ok=6    changed=6    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0
```

**Note:** Six web hosts on version 1, web2 with an empty seat map, and the pool on db1 listing web1 to web6.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web1]

TASK [Take the host out of the pool] *******************************************
changed: [web1 -> db1]

TASK [Write config version 2] **************************************************
changed: [web1]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web1]

TASK [Check the health of the host] ********************************************
ok: [web1]

TASK [Put the host back in the pool] *******************************************
changed: [web1 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web2]

TASK [Take the host out of the pool] *******************************************
changed: [web2 -> db1]

TASK [Write config version 2] **************************************************
changed: [web2]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web2]

TASK [Check the health of the host] ********************************************
[ERROR]: Task failed: Module failed: The command exited with a non-zero return code.
Origin: /work/challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml:34:7

32       ansible.builtin.meta: flush_handlers
33
34     - name: Check the health of the host
         ^ column 7

fatal: [web2]: FAILED! => {"changed": false, "changed_when_result": false, "cmd": ["/usr/local/bin/shop-health"], "delta": "0:00:00.003497", "end": "2026-12-26 13:08:29.558539", "msg": "The command exited with a non-zero return code.", "rc": 1, "start": "2026-12-26 13:08:29.555042", "stderr": "", "stderr_lines": [], "stdout": "FAIL: seat map /srv/shop/seats.db is empty", "stdout_lines": ["FAIL: se ... [37 more characters left out]

NO MORE HOSTS LEFT *************************************************************

NO MORE HOSTS LEFT *************************************************************

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=4    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0
```

**Note:** Exit code 2. The recap lists web1,web2: the hosts after web2 were never reached.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible db1 -i inventory/rollout.ini -m ansible.builtin.command -a 'cat /etc/lb/pool'
```

**Output**

```text
web3
web4
web5
web6
web1
```

**Note:** The pool after the stop: web2 is out, the other five are in. web3 is on version=1.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible web2 -i inventory/rollout.ini -b -m ansible.builtin.copy -a 'src=/srv/shop/seats.db.bak dest=/srv/shop/seats.db remote_src=true'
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
    "checksum": "a626943528d60aa9437c9c1e44d9a616c5701c61",
    "dest": "/srv/shop/seats.db",
    "gid": 0,
    "group": "root",
    "md5sum": "4b05aac1a664ea6531161cf39521ca3b",
    "mode": "0644",
    "owner": "root",
    "size": 44,
    "src": "/srv/shop/seats.db.bak",
    "state": "file",
    "uid": 0
}
```

**Note:** The cause is fixed on web2: its seat map is the backup again.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web1]

TASK [Take the host out of the pool] *******************************************
skipping: [web1]

TASK [Write config version 2] **************************************************
ok: [web1]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web1]

TASK [Put the host back in the pool] *******************************************
ok: [web1 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web2]

TASK [Take the host out of the pool] *******************************************
skipping: [web2]

TASK [Write config version 2] **************************************************
ok: [web2]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web2]

TASK [Put the host back in the pool] *******************************************
changed: [web2 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web3]

TASK [Take the host out of the pool] *******************************************
changed: [web3 -> db1]

TASK [Write config version 2] **************************************************
changed: [web3]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web3]

TASK [Check the health of the host] ********************************************
ok: [web3]

TASK [Put the host back in the pool] *******************************************
changed: [web3 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web4]

TASK [Take the host out of the pool] *******************************************
changed: [web4 -> db1]

TASK [Write config version 2] **************************************************
changed: [web4]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web4]

TASK [Check the health of the host] ********************************************
ok: [web4]

TASK [Put the host back in the pool] *******************************************
changed: [web4 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web5]

TASK [Take the host out of the pool] *******************************************
changed: [web5 -> db1]

TASK [Write config version 2] **************************************************
changed: [web5]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web5]

TASK [Check the health of the host] ********************************************
ok: [web5]

TASK [Put the host back in the pool] *******************************************
changed: [web5 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
changed: [web6]

TASK [Take the host out of the pool] *******************************************
changed: [web6 -> db1]

TASK [Write config version 2] **************************************************
changed: [web6]

TASK [Restart now, while the host is out of the pool] **************************

RUNNING HANDLER [Restart the shop] *********************************************
changed: [web6]

TASK [Check the health of the host] ********************************************
ok: [web6]

TASK [Put the host back in the pool] *******************************************
changed: [web6 -> db1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web2                       : ok=4    changed=1    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web3                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web4                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web5                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web6                       : ok=6    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Exit code 0. web1 and web2 already had version 2 and are not restarted again; web2 passes its check and goes back. web3 to web6 get the whole update.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web1]

TASK [Take the host out of the pool] *******************************************
skipping: [web1]

TASK [Write config version 2] **************************************************
ok: [web1]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web1]

TASK [Put the host back in the pool] *******************************************
ok: [web1 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web2]

TASK [Take the host out of the pool] *******************************************
skipping: [web2]

TASK [Write config version 2] **************************************************
ok: [web2]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web2]

TASK [Put the host back in the pool] *******************************************
ok: [web2 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web3]

TASK [Take the host out of the pool] *******************************************
skipping: [web3]

TASK [Write config version 2] **************************************************
ok: [web3]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web3]

TASK [Put the host back in the pool] *******************************************
ok: [web3 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web4]

TASK [Take the host out of the pool] *******************************************
skipping: [web4]

TASK [Write config version 2] **************************************************
ok: [web4]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web4]

TASK [Put the host back in the pool] *******************************************
ok: [web4 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web5]

TASK [Take the host out of the pool] *******************************************
skipping: [web5]

TASK [Write config version 2] **************************************************
ok: [web5]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web5]

TASK [Put the host back in the pool] *******************************************
ok: [web5 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web6]

TASK [Take the host out of the pool] *******************************************
skipping: [web6]

TASK [Write config version 2] **************************************************
ok: [web6]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web6]

TASK [Put the host back in the pool] *******************************************
ok: [web6 -> db1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web3                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web4                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web5                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web6                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0
```

**Note:** A run with nothing to do: changed=0 over the six hosts.

## Step 7

**Command**

```sh
docker exec anp-db1 sed -i '/^web4$/d' /etc/lb/pool
```

**Output**

```text
web1
web2
web3
web5
web6
```

**Note:** web4 is taken out of the pool by hand, as if a rollout had stopped between the drain and the return.

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i inventory/rollout.ini challenges/challenge-14-lab-roll-it-out/part-1-rolling-update/rollout.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web1]

TASK [Take the host out of the pool] *******************************************
skipping: [web1]

TASK [Write config version 2] **************************************************
ok: [web1]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web1]

TASK [Put the host back in the pool] *******************************************
ok: [web1 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web2]

TASK [Take the host out of the pool] *******************************************
skipping: [web2]

TASK [Write config version 2] **************************************************
ok: [web2]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web2]

TASK [Put the host back in the pool] *******************************************
ok: [web2 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web3]

TASK [Take the host out of the pool] *******************************************
skipping: [web3]

TASK [Write config version 2] **************************************************
ok: [web3]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web3]

TASK [Put the host back in the pool] *******************************************
ok: [web3 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web4]

TASK [Take the host out of the pool] *******************************************
skipping: [web4]

TASK [Write config version 2] **************************************************
ok: [web4]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web4]

TASK [Put the host back in the pool] *******************************************
changed: [web4 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web5]

TASK [Take the host out of the pool] *******************************************
skipping: [web5]

TASK [Write config version 2] **************************************************
ok: [web5]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web5]

TASK [Put the host back in the pool] *******************************************
ok: [web5 -> db1]

PLAY [Roll out version 2 of the ticket shop] ***********************************

TASK [Would the config change?] ************************************************
ok: [web6]

TASK [Take the host out of the pool] *******************************************
skipping: [web6]

TASK [Write config version 2] **************************************************
ok: [web6]

TASK [Restart now, while the host is out of the pool] **************************

TASK [Check the health of the host] ********************************************
ok: [web6]

TASK [Put the host back in the pool] *******************************************
ok: [web6 -> db1]

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web3                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web4                       : ok=4    changed=1    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web5                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0   
web6                       : ok=4    changed=0    unreachable=0    failed=0    skipped=1    rescued=0    ignored=0
```

**Note:** The return task has no when, so web4 goes back although its config did not change.

# Results: Challenge 13, part 2: a new server baseline

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/baseline.yml as baseline.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Make the practice keys and the site archive on the control node] *********

TASK [The keys folder exists] **************************************************
changed: [localhost]

TASK [Each baker has a practice key pair (no passphrase, practice only)] *******
changed: [localhost] => (item=rosa)
changed: [localhost] => (item=kofi)

TASK [The site archive exists] *************************************************
changed: [localhost]

PLAY [Give the web hosts the cron package and the cleanup script] **************

TASK [The cron package is installed (about 0.1 MB from deb.debian.org)] ********
changed: [web1]
changed: [web2]

TASK [The cleanup script is in place] ******************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
localhost                  : ok=3    changed=3    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml made the two practice key pairs and files/site.tar.gz in the part folder (if they were missing), and put the cron package and /usr/local/bin/bakery-clean on web1 and web2.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/baseline.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give a new Sunrise Bakery server its baseline] ***************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The bakers group exists] *************************************************
changed: [web1]
changed: [web2]

TASK [Each baker has an account in the bakers group] ***************************
changed: [web1] => (item=rosa)
changed: [web2] => (item=rosa)
changed: [web1] => (item=kofi)
changed: [web2] => (item=kofi)

TASK [Each baker has a private .ssh folder] ************************************
changed: [web1] => (item=rosa)
changed: [web2] => (item=rosa)
changed: [web2] => (item=kofi)
changed: [web1] => (item=kofi)

TASK [Each baker can log in with their key] ************************************
changed: [web1] => (item=rosa)
changed: [web2] => (item=rosa)
changed: [web2] => (item=kofi)
changed: [web1] => (item=kofi)

TASK [Bakers may run the cleanup as root, and nothing else] ********************
changed: [web1]
changed: [web2]

TASK [Root cannot log in over SSH] *********************************************
changed: [web2]
changed: [web1]

TASK [The cleanup runs every night at 03:00] ***********************************
changed: [web1]
changed: [web2]

TASK [The site folder exists] **************************************************
changed: [web1]
changed: [web2]

TASK [The site is unpacked] ****************************************************
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=10   changed=9    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=10   changed=9    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run on new servers: changed=9 on web1 and 9 on web2.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/baseline.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Give a new Sunrise Bakery server its baseline] ***************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [The bakers group exists] *************************************************
ok: [web1]
ok: [web2]

TASK [Each baker has an account in the bakers group] ***************************
ok: [web1] => (item=rosa)
ok: [web2] => (item=rosa)
ok: [web1] => (item=kofi)
ok: [web2] => (item=kofi)

TASK [Each baker has a private .ssh folder] ************************************
ok: [web1] => (item=rosa)
ok: [web2] => (item=rosa)
ok: [web1] => (item=kofi)
ok: [web2] => (item=kofi)

TASK [Each baker can log in with their key] ************************************
ok: [web1] => (item=rosa)
ok: [web2] => (item=rosa)
ok: [web2] => (item=kofi)
ok: [web1] => (item=kofi)

TASK [Bakers may run the cleanup as root, and nothing else] ********************
ok: [web1]
ok: [web2]

TASK [Root cannot log in over SSH] *********************************************
ok: [web2]
ok: [web1]

TASK [The cleanup runs every night at 03:00] ***********************************
ok: [web1]
ok: [web2]

TASK [The site folder exists] **************************************************
ok: [web1]
ok: [web2]

TASK [The site is unpacked] ****************************************************
ok: [web1]
ok: [web2]

PLAY RECAP *********************************************************************
web1                       : ok=10   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=10   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0 over both hosts, failed=0.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a 'stat -c '\''%U %a'\'' /home/rosa/.ssh /home/rosa/.ssh/authorized_keys'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
rosa 700
rosa 600
web2 | CHANGED | rc=0 >>
rosa 700
rosa 600
```

**Note:** rosa owns her .ssh folder (700) and her key file (600). If it says root, sshd would not read the file as rosa.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a 'su - rosa -c '\''sudo -n /usr/local/bin/bakery-clean'\'''
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>

web2 | CHANGED | rc=0 >>
```

**Note:** rosa runs the cleanup as root through the rule: rc=0 on both hosts.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.shell -a '/usr/sbin/sshd -T | grep permitrootlogin'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web2 | CHANGED | rc=0 >>
permitrootlogin no
web1 | CHANGED | rc=0 >>
permitrootlogin no
```

**Note:** sshd -T reads the files as the next sshd start would. (The fleet image also sets PermitRootLogin no in /etc/ssh/sshd_config.d/10-anp.conf, so this line said no before your task too; the facts read sshd_config itself.)

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -b -m ansible.builtin.command -a 'crontab -l'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
#Ansible: bakery cleanup
0 3 * * * /usr/local/bin/bakery-clean
web2 | CHANGED | rc=0 >>
#Ansible: bakery cleanup
0 3 * * * /usr/local/bin/bakery-clean
```

**Note:** root's crontab holds the job under the comment "#Ansible: bakery cleanup".

## Step 8

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -m ansible.builtin.command -a 'ls /srv/site'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
index.html
menu.html
web2 | CHANGED | rc=0 >>
index.html
menu.html
```

**Note:** The site is unpacked: index.html and menu.html, and no archive.

## Step 9

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-13-lab-role-baseline-vault/part-2-server-baseline/inventory.ini web -m ansible.builtin.ping
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
web2 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** Ansible still logs in to 2 of 2 hosts as its own user.

## Step 10

**Command**

```sh
(docker exec on web1 and web2, and ssh as rosa and kofi from the control container)
```

**Output**

```text
web1: bakers=kofi,rosa logins=2/2 sudo cleanup=true sudo /bin/true=false PermitRootLogin lines=1 cron="0 3 * * * /usr/local/bin/bakery-clean" site=index.html,menu.html
web2: bakers=kofi,rosa logins=2/2 sudo cleanup=true sudo /bin/true=false PermitRootLogin lines=1 cron="0 3 * * * /usr/local/bin/bakery-clean" site=index.html,menu.html
```

**Note:** What run.mjs read on each server and saved as facts.

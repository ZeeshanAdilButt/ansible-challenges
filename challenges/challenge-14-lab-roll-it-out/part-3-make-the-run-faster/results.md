# Results: Challenge 14, part 3: make the run faster

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Make the report folder] **************************************************

TASK [The shop folder exists] **************************************************
changed: [db1]
changed: [web1]
changed: [web2]

PLAY RECAP *********************************************************************
db1                        : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** The folder /etc/shop on web1, web2 and db1.

## Step 2

**Command**

```sh
node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible-config dump --only-changed -t all
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[WARNING]: Deprecation warnings can be disabled by setting `deprecation_warnings=False` in ansible.cfg.
[DEPRECATION WARNING]: oneline has been deprecated. Use another callback plugin, or vendor and/or move the oneline callback to a collection. This feature will be removed from ansible-core version 2.23.
Origin: <unknown>

oneline

[DEPRECATION WARNING]: tree has been deprecated. Use another callback plugin, or vendor and/or move the tree callback to a collection. This feature will be removed from ansible-core version 2.23.
Origin: <unknown>

tree

CACHE_PLUGIN(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = jsonfile
CACHE_PLUGIN_CONNECTION(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = fact-cache
CONFIG_FILE() = /work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg
DEFAULT_FORKS(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = 20
DEFAULT_GATHERING(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = smart
DEFAULT_HOST_LIST(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = ['/work/inventory/fleet.ini']
HOST_KEY_CHECKING(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = False
INTERPRETER_PYTHON(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = auto_silent
RETRY_FILES_ENABLED(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = False

GALAXY_SERVERS:


CACHE:
=====

jsonfile:
________
_uri(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = /work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/fact-cache

CONNECTION:
==========

ssh:
___
host_key_checking(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = False
pipelining(/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg) = True
```

**Note:** The settings that differ from the defaults, each with the file it came from. pipelining under [ssh_connection] is a setting of the ssh plugin, so it shows only with -t all.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible web1 -m ansible.builtin.ping -vvv
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
ansible [core 2.21.6]
  config file = /work/ansible.cfg
  configured module search path = ['/home/learner/.ansible/plugins/modules', '/usr/share/ansible/plugins/modules']
  ansible python module location = /usr/local/lib/python3.12/site-packages/ansible
  ansible collection location = /work/collections
  executable location = /usr/local/bin/ansible
  python version = 3.12.16 (main, Dec 19 2026, 03:03:38) [GCC 12.2.0] (/usr/local/bin/python3.12)
  jinja version = 3.1.6
  pyyaml version = 6.0.5 (with libyaml v0.2.6)
Using /work/ansible.cfg as config file
host_list declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
auto declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
yaml declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
Parsed /work/inventory/fleet.ini inventory source with ini plugin
Skipping callback 'default', as we already have a stdout callback.
Skipping callback 'oneline', as we already have a stdout callback.
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [54 more characters left out]
<web1> (0, b'/home/ansible\n', b'')
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [348 more characters left out]
<web1> (0, b'ansible-tmp-1798290614.0730453-6835-58785124541609=/home/ansible/.ansible/tmp/ansible-tmp-1798290614.0730453-6835-58785124541609\n', b'')
<web1> Attempting python interpreter discovery.
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [524 more characters left out]
<web1> (0, b'FOUND\n/usr/bin/python3.11\n/usr/bin/python3\n/usr/bin/python3\nENDFOUND\n', b'')
Using module file /usr/local/lib/python3.12/site-packages/ansible/modules/ping.py
<web1> PUT /home/learner/.ansible/tmp/ansible-local-6824wjncd_f0/tmpcgfu94mq TO /home/ansible/.ansible/tmp/ansible-tmp-1798290614.0730453-6835-58785124541609/AnsiballZ_ping.py
<web1> SSH: EXEC sftp -b - -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberO ... [27 more characters left out]
<web1> (0, b'sftp> put /home/learner/.ansible/tmp/ansible-local-6824wjncd_f0/tmpcgfu94mq /home/ansible/.ansible/tmp/ansible-tmp-1798290614.0730453-6835-58785124541609/AnsiballZ_ping.py\n', b'')
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [227 more characters left out]
<web1> (0, b'', b'')
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [160 more characters left out]
<web1> (0, b'\r\n{"ping": "pong"}\r\n', b'Shared connection to web1 closed.\r\n')
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [145 more characters left out]
<web1> (0, b'', b'')
web1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** Without pipelining: 1 PUT line(s). Ansible copies the module file to web1 with sftp, then runs it.

## Step 4

**Command**

```sh
node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible web1 -m ansible.builtin.ping -vvv
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
ansible [core 2.21.6]
  config file = /work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg
  configured module search path = ['/home/learner/.ansible/plugins/modules', '/usr/share/ansible/plugins/modules']
  ansible python module location = /usr/local/lib/python3.12/site-packages/ansible
  ansible collection location = /home/learner/.ansible/collections:/usr/share/ansible/collections
  executable location = /usr/local/bin/ansible
  python version = 3.12.16 (main, Dec 19 2026, 03:03:38) [GCC 12.2.0] (/usr/local/bin/python3.12)
  jinja version = 3.1.6
  pyyaml version = 6.0.5 (with libyaml v0.2.6)
Using /work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg as config file
host_list declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
auto declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
yaml declined parsing /work/inventory/fleet.ini as it did not pass its verify_file() method
Parsed /work/inventory/fleet.ini inventory source with ini plugin
Skipping callback 'default', as we already have a stdout callback.
Skipping callback 'oneline', as we already have a stdout callback.
<web1> Attempting python interpreter discovery.
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [524 more characters left out]
<web1> (0, b'FOUND\n/usr/bin/python3.11\n/usr/bin/python3\n/usr/bin/python3\nENDFOUND\n', b'')
Using module file /usr/local/lib/python3.12/site-packages/ansible/modules/ping.py
<web1> ESTABLISH SSH CONNECTION FOR USER: ansible
<web1> SSH: EXEC ssh -C -o ControlMaster=auto -o ControlPersist=60s -o StrictHostKeyChecking=no -o 'IdentityFile="/home/learner/.ssh/id_ed25519"' -o KbdInteractiveAuthentication=no -o PreferredAuthentications=gssapi-with-mic,gssapi-keyex,hostbased,publickey -o PasswordAuthentication=no -o 'User="ansible"' -o ConnectTimeout=10 -o 'ControlPath="/home/learner/.ansible/cp/b188628b2d"' -o NumberOfPassw ... [50 more characters left out]
<web1> (0, b'\n{"ping": "pong"}\n', b'')
web1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** With your config: 0 PUT line(s). The module goes through the open SSH session.

## Step 5

**Command**

```sh
node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible all -b -m ansible.builtin.ping
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | SUCCESS => {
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
db1 | SUCCESS => {
    "ansible_facts": {
        "discovered_interpreter_python": "/usr/bin/python3.11"
    },
    "changed": false,
    "ping": "pong"
}
```

**Note:** 3 of 3 hosts answer with become and pipelining on. sudo on Debian does not ask for a terminal.

## Step 6

**Command**

```sh
node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible-playbook challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/report.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Write the host report] ***************************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [Write which system each host runs] ***************************************
changed: [web1]
changed: [db1]
changed: [web2]

PLAY RECAP *********************************************************************
db1                        : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run: a Gathering Facts task, changed=3.

## Step 7

**Command**

```sh
node toolkit/fleet.mjs shell control, then: ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible-playbook challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/report.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Write the host report] ***************************************************

TASK [Write which system each host runs] ***************************************
ok: [web2]
ok: [db1]
ok: [web1]

PLAY RECAP *********************************************************************
db1                        : ok=1    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=1    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=1    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: no Gathering Facts task, the facts came from the cache, changed=0.

## Step 8

**Command**

```sh
ls challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/fact-cache
```

**Output**

```text
s1_db1
s1_web1
s1_web2
```

**Note:** One cache file per host (3). ansible-core 2.21 names them s1_ and the host name, and keeps the facts as JSON text in "__payload__".

## Step 9

**Command**

```sh
node toolkit/ansible.mjs ansible all -m ansible.builtin.command -a 'cat /etc/shop/report.txt'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
web1 runs Debian 12.15
web2 | CHANGED | rc=0 >>
web2 runs Debian 12.15
db1 | CHANGED | rc=0 >>
db1 runs Debian 12.15
```

**Note:** Each host has its report line.

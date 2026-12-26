# Results: Challenge 11, part 3: find the value that won

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used reference/site.yml as site.yml. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini --host web2
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
{
    "ansible_ssh_private_key_file": "/home/learner/.ssh/id_ed25519",
    "ansible_user": "ansible",
    "shop_port": 8030
}
```

**Note:** The inventory says shop_port 8030 for web2: host_vars/web2.yml beats group_vars/web.yml (8020 for web1). The inventory cannot see the play's vars.

## Step 2

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Quick Spoke shop] *********************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]
ok: [web1]

TASK [bikeshop : The shop folder exists] ***************************************
changed: [web1]
changed: [web2]

TASK [bikeshop : The port file is in place] ************************************
changed: [web1]
changed: [web2]

TASK [Show the port this play uses] ********************************************
ok: [web1] => {
    "shop_port": 8020
}
ok: [web2] => {
    "shop_port": 8030
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run on new servers: changed=2 on web1 and 2 on web2 (the folder and the port file). The debug task printed 8020 for web1 and 8030 for web2.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Quick Spoke shop] *********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bikeshop : The shop folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bikeshop : The port file is in place] ************************************
ok: [web1]
ok: [web2]

TASK [Show the port this play uses] ********************************************
ok: [web1] => {
    "shop_port": 8020
}
ok: [web2] => {
    "shop_port": 8030
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: changed=0 over both hosts.

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/site.yml --check
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Set up the Quick Spoke shop] *********************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]

TASK [bikeshop : The shop folder exists] ***************************************
ok: [web1]
ok: [web2]

TASK [bikeshop : The port file is in place] ************************************
ok: [web1]
ok: [web2]

TASK [Show the port this play uses] ********************************************
ok: [web1] => {
    "shop_port": 8020
}
ok: [web2] => {
    "shop_port": 8030
}

PLAY RECAP *********************************************************************
web1                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Check mode changes nothing and still runs debug: 8020 for web1, 8030 for web2. Changes it would make: 0.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible -i challenges/challenge-11-lab-idempotent-fleet/part-3-find-the-value-that-won/inventory.ini web -m command -a 'cat /etc/shop/port.conf'
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
web1 | CHANGED | rc=0 >>
port=8020
web2 | CHANGED | rc=0 >>
port=8030
```

**Note:** web1 holds port=8020, web2 holds port=8030.

# Results: Challenge 15, part 7: an RHCE-style practice exam

Recorded run. Machine: win32, Docker Engine 29.9.2, Node 22.22.2. The maintainer run used the files in reference/ in place of the learner files. Date: 2026-12-26.

## Step 1

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/prepare.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Prepare the Northgate Pharmacy servers] **********************************

TASK [cron and iproute2 are installed] *****************************************
changed: [db1]
changed: [web2]
changed: [web1]

TASK [The pharmacy folder exists] **********************************************
changed: [db1]
changed: [web2]
changed: [web1]

TASK [The app settings are in place] *******************************************
changed: [web1]
changed: [web2]
changed: [db1]

TASK [The stock check script is in place] **************************************
changed: [web1]
changed: [web2]
changed: [db1]

PLAY [Put the vault password where Ansible can read it] ************************

TASK [The folder for the password file exists] *********************************
ok: [localhost]

TASK [The password file is a copy that is not executable] **********************
changed: [localhost]

PLAY RECAP *********************************************************************
db1                        : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
localhost                  : ok=2    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=4    changed=4    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** prepare.yml installs cron and iproute2 and writes /etc/pharmacy/settings.conf and /usr/local/bin/stock-check on all three hosts.

## Step 2

**Command**

```sh
node toolkit/fleet.mjs shell control   (then: cd /work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice && ANSIBLE_CONFIG=$PWD/ansible.cfg ansible-config dump --only-changed)
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
CONFIG_FILE() = /work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/ansible.cfg
DEFAULT_BECOME(/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/ansible.cfg) = True
DEFAULT_HOST_LIST(/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/ansible.cfg) = ['/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory']
DEFAULT_REMOTE_USER(/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/ansible.cfg) = ansible
DEFAULT_ROLES_PATH(/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/ansible.cfg) = ['/work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles']

GALAXY_SERVERS:
```

**Note:** Your ansible.cfg as Ansible reads it. The toolkit never loads it for the other commands, so run.mjs points ANSIBLE_CONFIG at it for this one read.

## Step 3

**Command**

```sh
node toolkit/ansible.mjs ansible-inventory -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory --graph webservers
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
@webservers:
  |--@dev:
  |  |--web1
  |--@prod:
  |  |--web2
```

**Note:** webservers holds dev (web1) and prod (web2).

## Step 4

**Command**

```sh
node toolkit/ansible.mjs ansible all -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory -m command -a whoami
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
db1 | CHANGED | rc=0 >>
root
web2 | CHANGED | rc=0 >>
root
web1 | CHANGED | rc=0 >>
root
```

**Note:** 3 of 3 hosts answer root, with no -b.

## Step 5

**Command**

```sh
node toolkit/ansible.mjs ansible-galaxy role install -r challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles/requirements.yml -p challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
Starting galaxy role install process
- downloading role from file:///work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/files/hours-role.tar.gz
- extracting hours to /work/challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/roles/hours
- hours was installed successfully
```

**Note:** The role hours is in roles/hours.

## Step 6

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory --vault-password-file /home/learner/.vault/exam-pass challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Pharmacy staff accounts] *************************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [The pharmacists group exists] ********************************************
changed: [web1]
changed: [db1]
changed: [web2]

TASK [The staff users exist with the vault password] ***************************
changed: [db1] => (item=amira)
changed: [web1] => (item=amira)
changed: [web2] => (item=amira)
changed: [db1] => (item=tomas)
changed: [web2] => (item=tomas)
changed: [web1] => (item=tomas)

PLAY [Sudo rule for the pharmacists] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [Pharmacists may run any command as root] *********************************
changed: [web2]
changed: [web1]
changed: [db1]

PLAY [Message of the day from facts] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [/etc/motd shows the host, its IP and its OS] *****************************
changed: [web1]
changed: [db1]
changed: [web2]

PLAY [Production settings] *****************************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Production logs only warnings] *******************************************
changed: [web2]

TASK [The login banner names the pharmacy] *************************************
changed: [web2]

PLAY [Stock check on dev] ******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [The stock check runs every 15 minutes on weekdays] ***********************
changed: [web1]

PLAY [Opening hours on the database server] ************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]

TASK [hours : The opening hours file is in place] ******************************
changed: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=9    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=9    changed=5    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=10   changed=6    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** First run of site.yml: exit code 0, changed=5 on web1, 6 on web2, 5 on db1.

## Step 7

**Command**

```sh
node toolkit/ansible.mjs ansible-playbook -i challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/inventory --vault-password-file /home/learner/.vault/exam-pass challenges/challenge-15-interview-timed-tasks/part-7-rhce-practice/site.yml
```

**Output**

```text
/usr/local/lib/python3.12/site-packages/ansible/_internal/_ssh/_ssh_agent.py:18: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Pharmacy staff accounts] *************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]
ok: [web2]
ok: [db1]

TASK [The pharmacists group exists] ********************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [The staff users exist with the vault password] ***************************
ok: [web2] => (item=amira)
ok: [db1] => (item=amira)
ok: [web1] => (item=amira)
ok: [db1] => (item=tomas)
ok: [web2] => (item=tomas)
ok: [web1] => (item=tomas)

PLAY [Sudo rule for the pharmacists] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [Pharmacists may run any command as root] *********************************
ok: [db1]
ok: [web2]
ok: [web1]

PLAY [Message of the day from facts] *******************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]
ok: [web1]
ok: [web2]

TASK [/etc/motd shows the host, its IP and its OS] *****************************
ok: [db1]
ok: [web1]
ok: [web2]

PLAY [Production settings] *****************************************************

TASK [Gathering Facts] *********************************************************
ok: [web2]

TASK [Production logs only warnings] *******************************************
ok: [web2]

TASK [The login banner names the pharmacy] *************************************
ok: [web2]

PLAY [Stock check on dev] ******************************************************

TASK [Gathering Facts] *********************************************************
ok: [web1]

TASK [The stock check runs every 15 minutes on weekdays] ***********************
ok: [web1]

PLAY [Opening hours on the database server] ************************************

TASK [Gathering Facts] *********************************************************
ok: [db1]

TASK [hours : The opening hours file is in place] ******************************
ok: [db1]

PLAY RECAP *********************************************************************
db1                        : ok=9    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web1                       : ok=9    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=10   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

**Note:** Second run: exit code 0, changed=0 on web1, 0 on web2, 0 on db1. The grader wants 0 everywhere.

## Step 8

**Command**

```sh
node toolkit/show-facts.mjs c15.p7
```

**Output**

```text
c15.p7.users_ok_web1 = true
c15.p7.password_ok_web1 = true
c15.p7.sudo_ok_web1 = true
c15.p7.motd_web1 = Host: web1|IP: 172.31.0.9|OS: Debian 12.15
c15.p7.log_level_lines_web1 = log_level=debug
c15.p7.issue_blocks_web1 = 0
c15.p7.issue_banner_web1 = false
c15.p7.stock_jobs_amira_web1 = 1
c15.p7.hours_web1 = (missing)
c15.p7.users_ok_web2 = true
c15.p7.password_ok_web2 = true
c15.p7.sudo_ok_web2 = true
c15.p7.motd_web2 = Host: web2|IP: 172.31.0.3|OS: Debian 12.15
c15.p7.log_level_lines_web2 = log_level=warning
c15.p7.issue_blocks_web2 = 1
c15.p7.issue_banner_web2 = true
c15.p7.stock_jobs_amira_web2 = 0
c15.p7.hours_web2 = (missing)
c15.p7.users_ok_db1 = true
c15.p7.password_ok_db1 = true
c15.p7.sudo_ok_db1 = true
c15.p7.motd_db1 = Host: db1|IP: 172.31.0.2|OS: Debian 12.15
c15.p7.log_level_lines_db1 = log_level=debug
c15.p7.issue_blocks_db1 = 0
c15.p7.issue_banner_db1 = false
c15.p7.stock_jobs_amira_db1 = 0
c15.p7.hours_db1 = open=07:30
c15.p7.cron_named_web1 = true
c15.p7.cron_line_web1 = true
c15.p7.cron_elsewhere_web1 = false
```

**Note:** What a grader reads on each host after the two runs (with docker exec).

# Challenge 12, part 3: run only what you need

**Time:** about 45 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 15: run only what you need* (`ansible-lab-tags-and-delegation`) and of chapter 7.4 of the course.

## The problem

A flower shop's playbook writes one config file and two pages on web1 and web2. To change the opening hours in the config, you have to run everything, and every run rewrites the pages too. The shop also wants one line per deploy in a log on web1, listing both servers, and a record of the last deploy on the machine you deploy from. A plain task would write the log line twice, once per server, and on the wrong machines. (The flower shop is a made-up example.)

## The idea

- A **tag** on a task selects that task: `--tags config` runs only the tasks tagged `config`. A tag on a play is passed down to every task in it, so put the tags on the tasks. `--list-tags` and `--list-tasks` show the plan and change nothing.
- `run_once: true` runs a task once for the play (for the first host of the batch) instead of once per host.
- `delegate_to: HOST` runs a task on another host. The values in the task still come from the host it is for. `delegate_to: localhost` runs it on the control node. With the play's `become: true`, a delegated task also uses sudo, so give the record task `become: false`.
- `ansible_play_hosts_all` is the list of all the hosts of the play, and `join(',')` turns it into one line.
- `playbook_dir` is the folder of the playbook. The control container sees your repository at `/work`, so a record written to `{{ playbook_dir }}/last-deploy.txt` lands in this part folder of your own copy.

## Your task

Open `site.yml` in this folder and follow the `TODO` lines:

1. Tag `Write the shop config` with `config`, and both page tasks with `pages`.
2. Add a task that appends `deployed web1,web2` to `/var/log/shop-deploys.log` on web1 only, once per run, with `run_once: true` and `delegate_to: web1`, and the list from `ansible_play_hosts_all`.
3. Add a task that writes the record `deployed web1,web2` to `{{ playbook_dir }}/last-deploy.txt` with `copy`, once per run, with `delegate_to: localhost`, `run_once: true` and `become: false`.

## Steps

Run these in the root folder of your repository.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml` | The given playbook once: the config and the pages exist. |
| 5 | Add the three tags (TODO 1), then `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --list-tasks --tags config` | Only `Write the shop config` is listed under `tasks:`. |
| 6 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/site.yml --tags config -e 'shop_hours="10 to 16"'` | Only the config changes. |
| 7 | `node toolkit/ansible.mjs ansible web1 -m ansible.builtin.command -a 'cat /etc/shop/shop.conf /srv/shop/hours.html'` | The config says `hours=10 to 16`, the page still says `Open 9 to 17`. |
| 8 | The command of step 6 without `-e` | The old hours are back. |
| 9 | Add the two tasks (TODO 2 and 3), then the command of step 4 twice | One deploy line per run on web1, and `last-deploy.txt` in this folder. |
| 10 | `node toolkit/ansible.mjs ansible web -m ansible.builtin.command -a 'wc -l /var/log/shop-deploys.log'` | web1 counts 2 lines. web2 fails with no such file. |
| 11 | `node challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/run.mjs` | Checks your file, removes an old `last-deploy.txt`, starts with `fleet reset`, runs the playbook once, reads `--list-tags` and `--list-tasks --tags config`, runs `--tags config` and `--tags pages` with new values, then two full runs, and counts the deploy lines one run adds. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 12 | `node toolkit/show-facts.mjs c12.p3` | Shows the saved numbers. |
| 13 | `node --test challenges/challenge-12-lab-debug-a-broken-run/part-3-tags-and-delegation/test.mjs` | The test passes. Commit the part folder, `last-deploy.txt` and `facts.json`. |

The course chapter adds `-o` to the command of step 10 for one line per host. In ansible-core 2.21 `-o` still works but prints two `[DEPRECATION WARNING]` lines (it is removed in 2.23), so the steps here leave it out.

The fleet keeps running after this part, with the config, the pages and the deploy log on web1. `node toolkit/fleet.mjs reset` removes them again.

## What you should see

`--list-tags`:

```text
  play #1 (web): Set up the flower shop	TAGS: []
      TASK TAGS: [config, pages]
```

In a full run, the record task prints its host with an arrow, `changed: [web1 -> localhost]` on the first run and `ok: [web1 -> localhost]` after that (the record holds the last deploy, so `copy` has nothing to change). The deploy line task runs once, for web1, and says `changed` on every run: a log must grow by one line per run. A run with `--tags config` lists only the config task; a run with `--tags pages` only the two page tasks. The untagged tasks (the folders, the deploy line and the record) do not run in a tagged run.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c12.p3.tags_listed`, `c12.p3.config_plan` | The `TASK TAGS:` line of `--list-tags`, and the task names `--list-tasks --tags config` lists. |
| `c12.p3.config_run_conf_changed`, `c12.p3.config_run_pages_run` | In the run with `--tags config` and new hours: whether the config task said `changed` on web1, and how many page tasks ran at all. |
| `c12.p3.conf_after_config_run`, `c12.p3.hours_after_config_run` | `/etc/shop/shop.conf` and `/srv/shop/hours.html` on web1 after that run, read with `docker exec`. |
| `c12.p3.pages_run_pages_changed`, `c12.p3.pages_run_conf_run`, `c12.p3.conf_after_pages_run` | In the run with `--tags pages` and new values: page tasks that said `changed` on web1, whether the config task ran, and the config after it. |
| `c12.p3.log_lines_one_run`, `c12.p3.log_last_line`, `c12.p3.log_web2` | Lines of `/var/log/shop-deploys.log` on web1 after one full run less the lines before it, its last line, and whether web2 has a log. |
| `c12.p3.record_text`, `c12.p3.record_web1`, `c12.p3.record_web2` | `last-deploy.txt` in this folder, and whether web1 or web2 has a file at that path. |
| `c12.p3.full_failed` | `failed=` (and `unreachable=` for the last run) added up over the two full runs. |
| `c12.p3.reset_s`, `c12.p3.playbook_file`, `c12.p3.used_reference` | The reset time, the playbook the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

The record task runs in the control container and writes into your repository folder, which Docker Desktop shares into it. On Linux the control container runs as your own user, so the file belongs to you.

## Stuck?

- `--tags config` rewrites the pages too: the tags sit on the play, so every task inherits them. Move the tags into the tasks.
- `--list-tasks --tags config` lists a page task: that page task also carries `config`. Give it the tag `pages` only.
- `--tags pages` runs nothing: a typo in the tag, such as `page`. Check with `--list-tags`.
- web1 gets two log lines per run: `delegate_to: web1` without `run_once`, so both servers send the task to web1. Add `run_once: true`.
- The log line says only `deployed web1`: the line uses `inventory_hostname`. Use `ansible_play_hosts_all | join(',')`.
- web2 has its own deploy log: the task has neither `run_once` nor `delegate_to`. Add both; `run.mjs` resets the fleet, so the old file goes away.
- The record task is `UNREACHABLE!` with `delegate_to: control`: `control` is not in the inventory, so Ansible tries SSH. Use `delegate_to: localhost`.
- The record task fails on web1 with `Destination directory ... does not exist`: it has no `delegate_to`, so it runs on the servers. Add `delegate_to: localhost`.
- The record task stops on localhost with a message about sudo: the play's `become: true` also applies to the delegated task. Add `become: false`.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 12`.

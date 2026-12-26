# Challenge 14, part 3: make the run faster

**Time:** about 40 minutes. **Download:** nothing. The fleet images are already built from challenge 1, and this part installs no package. **Safety rules:** [SAFETY.md](../../../SAFETY.md)

This part is the challenge twin of the desktop lab *Ansible 21: make the run faster* (`ansible-lab-run-at-scale`) and of chapter 15.4 of the course.

## The problem

A report that writes one line per server takes minutes on a large fleet. Most of that time is not the task: it is Ansible working on five hosts at a time, copying a module file to each host for every task, and gathering hundreds of facts it never reads, again on every run. Four settings fix most of it, and each one has a proof you can read.

## The idea

- `forks` is how many hosts one task runs on at the same time (5 by default).
- **Pipelining** sends each module through the open SSH session instead of copying a file first. `-vvv` shows the copy as a line that starts with `<web1> PUT`. With pipelining there is no such line.
- `gathering = smart` gathers facts for a host only when it has none. A **fact cache** (`fact_caching = jsonfile`) keeps them between runs, one JSON file per host in a folder (`fact_caching_connection`). A cached fact gets old.
- `gather_subset` decides what the setup module collects. `min` holds the system name and version, and leaves out memory, disks and network.
- `strategy: linear` (the default) waits for every host after each task. `strategy: free` lets each host run ahead.

**The project config.** The desktop lab keeps these settings in the project's `ansible.cfg`. In this repository the toolkit always points Ansible at the repository's own `ansible.cfg` (the control container sets `ANSIBLE_CONFIG=/work/ansible.cfg`), so the `ansible.cfg` of this folder is not read by `node toolkit/ansible.mjs`. Two ways around it, and this part uses both:

- Your typed commands pass each setting as an environment variable with the same meaning (`ANSIBLE_FORKS`, `ANSIBLE_PIPELINING`, `ANSIBLE_GATHERING`, `ANSIBLE_CACHE_PLUGIN`, `ANSIBLE_CACHE_PLUGIN_CONNECTION`). The toolkit passes every `ANSIBLE_*` variable into the control container.
- `run.mjs` reads this folder's `ansible.cfg` by setting `ANSIBLE_CONFIG` to it inside the control container. You can do the same in `node toolkit/fleet.mjs shell control`.

## Your task

1. In `ansible.cfg` of this folder (TODO 1 to 3): `forks = 20`, `gathering = smart`, `fact_caching = jsonfile`, `fact_caching_connection = fact-cache` under `[defaults]`, and `pipelining = True` under `[ssh_connection]`. Leave the four lines at the top as they are: they keep the file working on the fleet.
2. In `report.yml` (TODO 4): `gather_subset:` with one item, `- min`.
3. In `strategy.txt` (TODO 5): read `recorded-run.txt` and write `linear` or `free`.

`prepare.yml` is given. Do not edit it. It makes `/etc/shop` on each host. `report.yml` is given too, and it gathers every fact until you change it. `.gitignore` in this folder already keeps `fact-cache/` out of Git: facts describe a machine, and they do not belong there.

## Steps

Run these in the root folder of your repository. In PowerShell, set each variable first, such as `$env:ANSIBLE_PIPELINING = "True"`, and leave the prefix off the command.

| # | Command | What happens |
|---|---|---|
| 1 | `node toolkit/fleet.mjs up` | Starts the fleet if it is not running. |
| 2 | `node --test challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/test.mjs` | The test **fails** on purpose. Read the message. |
| 3 | `node toolkit/fleet.mjs reset` | Three new servers. |
| 4 | `node toolkit/ansible.mjs ansible-playbook challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/prepare.yml` | `/etc/shop` on each host. |
| 5 | `node toolkit/ansible.mjs ansible web1 -m ansible.builtin.ping -vvv` | One line that starts with `<web1> PUT`, followed by an `sftp` line. |
| 6 | `ANSIBLE_PIPELINING=True node toolkit/ansible.mjs ansible web1 -m ansible.builtin.ping -vvv` | No `PUT` line, and fewer `SSH: EXEC` lines. |
| 7 | `ANSIBLE_FORKS=20 ANSIBLE_PIPELINING=True node toolkit/ansible.mjs ansible-config dump --only-changed` | `ANSIBLE_PIPELINING(env: ANSIBLE_PIPELINING) = True` and `DEFAULT_FORKS(env: ANSIBLE_FORKS) = 20`, next to the settings of the repository's `ansible.cfg`. |
| 8 | `ANSIBLE_GATHERING=smart ANSIBLE_CACHE_PLUGIN=jsonfile ANSIBLE_CACHE_PLUGIN_CONNECTION=challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/fact-cache node toolkit/ansible.mjs ansible-playbook challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/report.yml` (twice) | The first run shows `TASK [Gathering Facts]`, the second does not. `fact-cache` now holds one file per host. |
| 9 | Add `gather_subset` (TODO 4), run the command of step 8 again, and open `fact-cache/s1_web1` | `ansible_memtotal_mb` is still there: smart gathering found cached facts and gathered nothing. |
| 10 | The command of step 8 with `--flush-cache` at the end | Now `fact-cache/s1_web1` holds `gather_subset` with `min` and no memory or network facts. |
| 11 | Finish `ansible.cfg` (TODO 1 to 3) and `strategy.txt` (TODO 5) | The project config, for `run.mjs`. |
| 12 | `node challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/run.mjs` | Starts with `fleet reset`, runs `prepare.yml`, empties `fact-cache`, and with your `ansible.cfg`: dumps the settings, counts the `PUT` lines of a `-vvv` ping (also once with the repository's config), pings with become, runs your report twice, reads the cache files and the report lines. Saves the facts. Add `--record` to write `results.md` and `chart.svg`. |
| 13 | `node toolkit/show-facts.mjs c14.p3` | Shows the saved numbers. |
| 14 | `node --test challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/test.mjs` | The test passes. |

To run with your `ansible.cfg` yourself: `node toolkit/fleet.mjs shell control`, then for example `ANSIBLE_CONFIG=/work/challenges/challenge-14-lab-roll-it-out/part-3-make-the-run-faster/ansible.cfg ansible-config dump --only-changed -t all`. The paths in the file are relative to the file, so `fact-cache` is the folder of this part. `exit` leaves the shell.

The fleet keeps running after this part, with `/etc/shop/report.txt` on each host. `fact-cache/` stays in the part folder. `node toolkit/fleet.mjs reset` clears the hosts.

## What you should see

The dump with your `ansible.cfg` (paths shortened):

```text
CACHE_PLUGIN(/work/.../ansible.cfg) = jsonfile
CACHE_PLUGIN_CONNECTION(/work/.../ansible.cfg) = fact-cache
DEFAULT_FORKS(/work/.../ansible.cfg) = 20
DEFAULT_GATHERING(/work/.../ansible.cfg) = smart
...
ssh:
___
host_key_checking(/work/.../ansible.cfg) = False
pipelining(/work/.../ansible.cfg) = True
```

`-t all` also prints two `[DEPRECATION WARNING]` lines about the `oneline` and `tree` callbacks; they are not about your file.

The cache files in ansible-core 2.21.6 are named `s1_db1`, `s1_web1` and `s1_web2` (2.16, the desktop lab, names them after the host only). Each one is `{"__payload__": "..."}` with the facts as JSON text inside, so the key names appear with a backslash before each quote when you open it. With `min` the cache of one host held 43 facts in a local run on macOS; a Debian host gives other numbers. Each host's report says `web1 runs Debian 12.x` (the minor version of the image).

The `PUT` count is 1 with the repository's config and 0 with yours. In `recorded-run.txt` the header `Build the page cache` appears twice: web2 and db1 ran both tasks while web1 was still on the first.

The full recorded run is in [results.md](results.md). `run.mjs --record` writes your own, with a chart, and the last test needs them.

## Where each number comes from

| Fact | Where it comes from |
|---|---|
| `c14.p3.forks`, `c14.p3.pipelining`, `c14.p3.gathering`, `c14.p3.cache_plugin` | `ansible-config dump --only-changed -t all` with `ANSIBLE_CONFIG` pointing at your `ansible.cfg`: the `DEFAULT_FORKS`, `pipelining` (or `ANSIBLE_PIPELINING`), `DEFAULT_GATHERING` and `CACHE_PLUGIN` lines. |
| `c14.p3.put_lines_default`, `c14.p3.put_lines_pipelined` | Lines that start with `<web1> PUT ` in a `-vvv` ping, with the repository's config and with yours. |
| `c14.p3.become_ping_ok` | `\| SUCCESS` lines of `ansible all -b -m ansible.builtin.ping` with your config. |
| `c14.p3.first_gathered`, `c14.p3.second_gathered`, `c14.p3.second_changed` | Whether each report run printed `TASK [Gathering Facts]`, and `changed=` added up in the second run. |
| `c14.p3.cache_hosts`, `c14.p3.cache_files` | The files in `fact-cache/` after the two runs, by host, and how many. |
| `c14.p3.cache_min_hosts`, `c14.p3.cache_memtotal_hosts`, `c14.p3.cache_version_hosts`, `c14.p3.cache_fact_count_web1` | Inside each cache file: hosts whose `gather_subset` holds `min`, hosts with `ansible_memtotal_mb` (must be 0), hosts with `ansible_distribution_version`, and the number of facts for web1. |
| `c14.p3.report_web1`, `c14.p3.report_web2`, `c14.p3.report_db1` | `/etc/shop/report.txt` on each host, read with `docker exec`. |
| `c14.p3.strategy_answer` | The `answer:` line of `strategy.txt`. |
| `c14.p3.reset_s`, `c14.p3.config_file`, `c14.p3.used_reference` | The reset time, the config the run used, and whether it was a maintainer run with `--reference`. |

## What is different on Docker Desktop

The cache folder is written by the control container into your repository folder. On Linux it belongs to you (the container runs as your user id); on Docker Desktop for Windows and macOS the shared folder shows it as yours as well. `run.mjs` deletes it at the start of each run.

## Stuck?

- `Not finished yet. Missing: ...`: the run lists the TODO lines that are still open.
- The dump does not list your settings: you ran it through `node toolkit/ansible.mjs`, which reads the repository's `ansible.cfg`. Set `ANSIBLE_CONFIG` inside the control container, or use the environment variables.
- `pipelining` is not in the dump, and `PUT` stays: the key is misspelled, such as `pipeline`. Write `pipelining = True`; Ansible ignores keys it does not know.
- `pipelining` does not show in `ansible-config dump --only-changed`: under `[ssh_connection]` it is a setting of the ssh plugin. Add `-t all` to the dump.
- forks stays at 5: `forks` sits under `[ssh_connection]`. Move it under `[defaults]`.
- `[WARNING]: Required config '_uri' for 'jsonfile' cache plugin not provided.` (ansible-core 2.21; the run goes on with no cache): the cache has no folder. Write `fact_caching_connection = fact-cache`.
- `fact-cache` is empty: nothing has run since you set the cache. Run `report.yml` once.
- The cache still holds `ansible_memtotal_mb` after you added `gather_subset`: smart gathering found cached facts and gathered nothing. Run once with `--flush-cache`, or delete the cache files.
- `ansible_distribution_version` is missing and the report task fails: the subset is too small, such as only `!all` and `!min`. Use `min`.
- The report works with `gather_facts: false`: it reads old facts from the cache. Gather with `gather_subset` instead; a new host with no cache file would fail.
- A host is in a bad state: `node toolkit/fleet.mjs reset`.
- Something is left over from a crashed run: `node toolkit/cleanup.mjs 14`.

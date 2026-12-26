// Small helpers for the run.mjs and test.mjs files of this challenge.
// They read what Ansible printed and what is on the servers. They never change a result.
// The same file is in every lab challenge (11 to 15), so each challenge folder works on its own.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { compactOutput } from '../../toolkit/record.js';
import { ansible } from '../../toolkit/ansible.mjs';
import { execIn } from '../../toolkit/fleet.mjs';
import { getFact } from '../../toolkit/facts.js';

const COUNTS = ['ok', 'changed', 'unreachable', 'failed', 'skipped', 'rescued', 'ignored'];

/** The PLAY RECAP lines of a run as { web1: { ok, changed, unreachable, failed, skipped, rescued, ignored }, ... }. */
export function parseRecap(text) {
  const hosts = {};
  const after = String(text).split('PLAY RECAP').slice(1).join('\n');
  for (const line of after.split(/\r?\n/)) {
    const m = line.match(/^(\S+)\s+: (ok=\d+.*)$/);
    if (!m) continue;
    const row = {};
    for (const c of COUNTS) row[c] = Number((m[2].match(new RegExp(`${c}=(\\d+)`)) || [])[1] ?? 0);
    hosts[m[1]] = row;
  }
  return hosts;
}

/** One recap count added up over all hosts, for example total(rows, 'changed'). */
export function total(rows, key) {
  return Object.values(rows).reduce((sum, row) => sum + row[key], 0);
}

/** One recap count of one host, or -1 when the host is not in the recap. */
export function count(rows, host, key) {
  return rows[host] ? rows[host][key] : -1;
}

/** The output lines printed inside one TASK or RUNNING HANDLER section, by its name. */
export function taskLines(text, task) {
  const lines = [];
  let inside = false;
  for (const line of String(text).split(/\r?\n/)) {
    if (/^(TASK|RUNNING HANDLER) \[/.test(line)) {
      inside = line.startsWith(`TASK [${task}]`) || line.startsWith(`RUNNING HANDLER [${task}]`) || line.includes(` : ${task}]`);
      continue;
    }
    if (/^PLAY( RECAP| \[)/.test(line)) {
      inside = false;
      continue;
    }
    if (inside) lines.push(line);
  }
  return lines;
}

/** The hosts that printed a status (ok, changed, failed, skipping, fatal) in one task: { web1: 'changed', ... }. */
export function taskStatus(text, task) {
  const out = {};
  for (const line of taskLines(text, task)) {
    const m = line.match(/^(ok|changed|skipping|failed|fatal): \[([^\]\s]+)/);
    if (m) out[m[2]] = m[1] === 'fatal' ? 'failed' : m[1];
  }
  return out;
}

/**
 * The values a debug task with "var: NAME" printed, per host: { web1: 8020, web2: 8030 }.
 * Numbers come back as numbers, other values as text.
 */
export function debugValues(text, name) {
  const out = {};
  const re = new RegExp(`^ok: \\[([^\\]]+)\\] => \\{\\s*\\n\\s*"${name}": (.+?),?\\s*\\n\\}`, 'gm');
  for (const m of String(text).matchAll(re)) {
    const raw = m[2].trim();
    let value = raw;
    try {
      value = JSON.parse(raw);
    } catch {
      /* keep the text */
    }
    out[m[1]] = value;
  }
  return out;
}

/** Read a file on a fleet host with docker exec (the second way in). Returns the text, or null when the file is missing. */
export function readOn(host, path) {
  const r = execIn(host, ['cat', path]);
  return r.code === 0 ? r.stdout : null;
}

/** Lines of a file on a fleet host, without empty lines, or null when the file is missing. */
export function linesOn(host, path) {
  const text = readOn(host, path);
  return text === null ? null : text.split(/\r?\n/).filter((l) => l.trim() !== '');
}

/** Does a path exist on a fleet host? */
export function existsOn(host, path) {
  return execIn(host, ['test', '-e', path]).code === 0;
}

/** The first file of a list that is missing in a folder, or null when all are there. */
export function firstMissing(dir, files) {
  return files.find((f) => !existsSync(join(dir, f))) ?? null;
}

/** Quote one command word so that the printed command can be pasted into a shell. */
export const quote = (a) => (/[\s:&!*"'{}|<>$;]/.test(a) ? `'${String(a).replaceAll("'", "'\\''")}'` : a);

/**
 * A step function for one Recorder: it runs one ansible command in the control container,
 * records the command as you would type it, and returns { code, stdout, stderr }.
 * opts: env and cwd for ansible(), text (the command to show instead of the real one).
 */
export function stepper(rec) {
  return (argv, note, opts = {}) => {
    const r = ansible(argv, { env: opts.env, cwd: opts.cwd, timeoutMs: opts.timeoutMs });
    const text = opts.text ?? `node toolkit/ansible.mjs ${argv.map(quote).join(' ')}`;
    rec.step(text, compactOutput(r.stdout), typeof note === 'function' ? note(r) : note);
    return r;
  };
}

function listFiles(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) listFiles(p, base, out);
    else out.push(relative(base, p));
  }
  return out;
}

/**
 * For maintainers (--reference): put every file of the part's reference/ folder in place of the learner's file,
 * at the same path, for this run. Returns a function that puts the learner's files back and removes what it added.
 * Call that function in the finally block.
 */
export function useReference(here) {
  const refDir = join(here, 'reference');
  const saved = [];
  const madeDirs = [];
  for (const rel of listFiles(refDir)) {
    const dest = join(here, rel);
    let dir = dirname(dest);
    const missing = [];
    while (!existsSync(dir)) {
      missing.unshift(dir);
      dir = dirname(dir);
    }
    madeDirs.push(...missing);
    saved.push({ dest, data: existsSync(dest) ? readFileSync(dest) : null });
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(refDir, rel), dest);
  }
  return () => {
    for (const s of saved.reverse()) {
      if (s.data === null) rmSync(s.dest, { force: true });
      else writeFileSync(s.dest, s.data);
    }
    for (const d of madeDirs.reverse()) {
      if (existsSync(d) && readdirSync(d).length === 0) rmdirSync(d);
    }
  };
}

/**
 * The file a test should read: the learner's file, or the reference copy when the last run was a
 * maintainer run with --reference (the run saves c<N>.p<M>.used_reference).
 */
export function partFile(here, rel, prefix) {
  const ref = join(here, 'reference', rel);
  if (getFact(`${prefix}.used_reference`) === true && existsSync(ref)) return ref;
  return join(here, rel);
}

/** The path of a part folder as the control container sees it: challenges/challenge-11-.../part-1-... */
export function partPath(here) {
  const parts = here.split(sep);
  const i = parts.lastIndexOf('challenges');
  return parts.slice(i).join('/');
}

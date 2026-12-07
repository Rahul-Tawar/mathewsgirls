#!/usr/bin/env bun
/**
 * mg-branch — strict branch names + worktrees cut from a FRESH base (Natasha N0, Marya L0/S4).
 * Repos, bases and setup come from the profile's config.json (mg-config).
 *
 *   mg-branch check <branch> [ticket]       exit 0 if the name is legal (and matches the ticket, if given)
 *   mg-branch cut <branch> <repo> [<repo>…] fetch each repo's base, create worktree(s), run setup, link files
 *   mg-branch where <branch> <repo>         print the worktree path
 *   mg-branch base <branch> <repo>          print the base `cut` would use (no fetch)
 *
 * Name rule: <type>/<ticket-slug>[-<kebab-suffix>], types from config.branch.types
 *   (default feature | bugfix | hotfix). Slug: ENG-12 → eng-12, GitHub #4821 → issue-4821.
 *   The suffix names a slice of a multi-slice ticket, or a follow-up after the first branch merged.
 * Base: hotfix/* → repos.<key>.hotfix_base (default base); everything else → repos.<key>.base.
 * Worktrees: <workspace>/<worktrees_dir|.worktrees>/<branch-leaf>/<repo-dir>
 */
import { existsSync, mkdirSync, readFileSync, appendFileSync, symlinkSync } from 'fs';
import { dirname, join } from 'path';
import { baseFor, branchRegex, branchTypes, loadProfile, ticketSlug } from './lib/config.ts';

const p = loadProfile()!;
const c = p.config;
function die(msg: string): never { process.stderr.write(`mg-branch: ${msg}\n`); process.exit(1); }
function git(cwd: string, ...args: string[]): { ok: boolean; out: string; err: string } {
  const r = Bun.spawnSync(['git', '-C', cwd, ...args], { stdout: 'pipe', stderr: 'pipe' });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
}
const repo = (k: string) => c.repos[k] ?? die(`unknown repo "${k}" (${Object.keys(c.repos).join(' | ')})`);
const leaf = (b: string) => b.slice(b.indexOf('/') + 1);
/** git args to talk to the repo's remote: its fetch_url (github.com HTTPS → gh credentials) or the remote name */
function remoteArgs(k: string): { pre: string[]; target: string } {
  const r = repo(k);
  if (!r.fetch_url) return { pre: [], target: r.remote ?? 'origin' };
  const gh = /^https:\/\/github\.com\//.test(r.fetch_url) ? ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'] : [];
  return { pre: gh, target: r.fetch_url };
}
const where = (b: string, k: string) => join(p.workspace, c.worktrees_dir ?? '.worktrees', leaf(b), repo(k).dir);

function check(b: string, ticket?: string): boolean {
  const re = branchRegex(c);
  const okName = re.test(b);
  const okTicket = !ticket || leaf(b) === ticketSlug(ticket) || leaf(b).startsWith(ticketSlug(ticket) + '-');
  if (okName && okTicket) { console.log(`ok: ${b}`); return true; }
  const e = (s: string) => process.stderr.write(s + '\n');
  e(`mg-branch: illegal branch name '${b}'`);
  if (!okName) e(`  required: <${branchTypes(c).join('|')}>/<ticket-slug>[-<lowercase-kebab-suffix>]   (regex ${re.source})`);
  if (!okTicket) e(`  the ticket slug must be '${ticketSlug(ticket!)}'`);
  e('  suffix: names a slice of a multi-slice ticket, or a follow-up after the first branch merged');
  return false;
}

function sh(cmd: string, cwd: string, env: Record<string, string>): boolean {
  const r = Bun.spawnSync(['bash', '-lc', cmd], { cwd, env: { ...process.env, ...env }, stdout: 'pipe', stderr: 'pipe' });
  const tail = (r.stdout.toString() + r.stderr.toString()).trim().split('\n').slice(-3).join('\n');
  if (tail) console.log(`  [${cmd}] ${tail}`);
  return r.exitCode === 0;
}

function cut(b: string, keys: string[]): void {
  if (!check(b)) process.exit(1);
  if (!keys.length) die(`name at least one repo: ${Object.keys(c.repos).join(' | ')}`);
  for (const k of keys) {
    const r = repo(k), main = join(p.workspace, r.dir), wt = where(b, k), base = baseFor(c, k, b), remote = r.remote ?? 'origin';
    if (!existsSync(join(main, '.git'))) die(`${main} is not a git checkout`);
    const ra = remoteArgs(k);
    const f = git(main, ...ra.pre, 'fetch', '-q', ra.target, `+${base}:refs/remotes/${remote}/${base}`);
    if (!f.ok) die(`fetch ${remote}/${base} failed in ${r.dir}: ${f.err}`);
    if (existsSync(wt)) { console.log(`exists: ${wt} (${git(wt, 'branch', '--show-current').out})`); continue; }
    if (git(main, 'show-ref', '-q', '--verify', `refs/heads/${b}`).ok)
      die(`${r.dir} already has a local branch '${b}' — reuse it explicitly or pick a -<suffix> follow-up name`);
    if (git(main, ...ra.pre, 'ls-remote', '-q', '--exit-code', ra.target, `refs/heads/${b}`).ok)
      die(`${r.dir} already has '${b}' on ${remote} (merged or open) — use a -<suffix> follow-up name`);
    mkdirSync(dirname(wt), { recursive: true });
    const add = git(main, 'worktree', 'add', '-q', '-b', b, wt, `${remote}/${base}`);
    if (!add.ok) die(`worktree add failed: ${add.err}`);
    // Linked by path, never read or copied (secrets stay where they are).
    for (const l of r.link ?? []) {
      if (l.includes('..') || l.startsWith('/')) die(`repos.${k}.link entries must be paths inside the repo: ${l}`);
      if (existsSync(join(main, l)) && !existsSync(join(wt, l))) {
        mkdirSync(dirname(join(wt, l)), { recursive: true });
        symlinkSync(join(main, l), join(wt, l));
        // a gitignore rule like "node_modules/" doesn't match a symlink — keep it out of `git status`
        const common = git(main, 'rev-parse', '--git-common-dir').out;
        const excl = join(common.startsWith('/') ? common : join(main, common), 'info', 'exclude');
        const line = '/' + l.replace(/\/$/, '');
        const cur = existsSync(excl) ? readFileSync(excl, 'utf8') : '';
        if (!cur.split('\n').includes(line)) appendFileSync(excl, (cur.endsWith('\n') || !cur ? '' : '\n') + line + '\n');
      }
    }
    for (const cmd of r.setup ?? []) if (!sh(cmd, wt, { MAIN: main, WT: wt })) die(`setup step failed in ${wt}: ${cmd}`);
    // husky's core.hooksPath is relative (.husky/_) and that folder only exists where `npm install` ran.
    // Without this, git silently runs NO hooks in a worktree. Repos without husky are left alone.
    if (existsSync(join(wt, 'node_modules', '.bin', 'husky')) && !existsSync(join(wt, '.husky', '_'))) {
      if (!sh('command -v node >/dev/null || export PATH="$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" 2>/dev/null | tail -1)/bin:$PATH"; node_modules/.bin/husky', wt, {}) || !existsSync(join(wt, '.husky', '_')))
        process.stderr.write(`mg-branch: WARNING — husky install failed in ${wt}; git hooks will NOT run there\n`);
      else console.log(`hooks: husky installed in ${wt}`);
    }
    console.log(`cut: ${wt}  (${b} from ${remote}/${base} @ ${git(wt, 'rev-parse', '--short', 'HEAD').out})`);
  }
}

const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case 'check': if (!rest[0]) die('usage: mg-branch check <branch> [ticket]'); process.exit(check(rest[0], rest[1]) ? 0 : 1);
  case 'cut': if (!rest[0]) die('usage: mg-branch cut <branch> <repo>...'); cut(rest[0], rest.slice(1)); break;
  case 'where': if (rest.length !== 2) die('usage: mg-branch where <branch> <repo>'); console.log(where(rest[0], rest[1])); break;
  case 'base': if (rest.length !== 2) die('usage: mg-branch base <branch> <repo>'); repo(rest[1]); console.log(baseFor(c, rest[1], rest[0])); break;
  default: die('usage: mg-branch check <branch> [ticket] | cut <branch> <repo>... | where <branch> <repo> | base <branch> <repo>');
}

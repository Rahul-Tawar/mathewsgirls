/**
 * Profile loader — everything project-specific lives in a *profile*, never in the plugin.
 *
 * A profile is a folder named `.mathewsgirls/` holding `config.json` (machine-readable) plus
 * Markdown notes the agents read (repos.md, domain.md, environments.md, lessons.md, tracker.md).
 *
 * Lookup order:
 *   1. $MG_PROFILE (a profile folder)
 *   2. the nearest `.mathewsgirls/config.json` walking up from the current directory
 *   3. ~/.mathewsgirls/profile/config.json
 *
 * The workspace (the folder that holds the repo checkouts) defaults to the profile folder's parent.
 */
import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { dirname, isAbsolute, join, resolve } from 'path';

export type QaMode = 'full' | 'skip';
export interface RepoConfig {
  /** folder name of the main checkout under the workspace; also the name used in the ledger */
  dir: string;
  /** branch that feature/bugfix branches are cut from and PR'd into, e.g. "develop", "stage", "main" */
  base: string;
  /** base for hotfix branches (default: base) */
  hotfix_base?: string;
  /** PR target (default: base) */
  pr_target?: string;
  /** git remote name (default: origin) — fetched bases land in refs/remotes/<remote>/<base> */
  remote?: string;
  /** optional URL to fetch from / check branches against instead of the remote's own URL
   *  (e.g. https://github.com/org/repo.git when SSH isn't usable). github.com HTTPS URLs authenticate through `gh`. */
  fetch_url?: string;
  /** shell commands run inside a fresh worktree; $MAIN = main checkout, $WT = worktree */
  setup?: string[];
  /** paths symlinked from the main checkout into the worktree — never read or copied (e.g. ".env", "node_modules") */
  link?: string[];
  /** "full": Marya QAs before the PR. "skip": Natasha opens the PR and Marya is recorded as skipped. */
  qa_mode?: QaMode;
  /** does this repo deploy to a shared pre-production environment that Marya stage can probe? */
  stage?: boolean;
}
export interface Config {
  name?: string;
  /** how agents address you in prose ("you" if omitted) */
  user?: string;
  workspace?: string;
  tracker: { kind: string; ticket_pattern?: string; notes?: string };
  branch?: { types?: string[]; hotfix_type?: string; pattern?: string };
  worktrees_dir?: string;
  size_budget?: { prod_loc?: number; prod_files?: number; modules?: number };
  repos: Record<string, RepoConfig>;
  qa?: { local_up?: string; local_down?: string; local_status?: string; browser?: string };
}

export interface Profile { dir: string; workspace: string; config: Config }

function die(msg: string): never { process.stderr.write(`mathewsgirls: ${msg}\n`); process.exit(2); }

export function findProfileDir(start = process.cwd()): string | undefined {
  if (process.env.MG_PROFILE) return resolve(process.env.MG_PROFILE);
  let d = resolve(start);
  for (;;) {
    if (existsSync(join(d, '.mathewsgirls', 'config.json'))) return join(d, '.mathewsgirls');
    const up = dirname(d);
    if (up === d) break;
    d = up;
  }
  const home = join(homedir(), '.mathewsgirls', 'profile');
  return existsSync(join(home, 'config.json')) ? home : undefined;
}

export function loadProfile(required = true): Profile | undefined {
  const dir = findProfileDir();
  if (!dir) {
    if (!required) return undefined;
    die('no profile found. Run /mathewsgirls:mg-setup, or set MG_PROFILE to a folder with config.json.');
  }
  let config: Config;
  try { config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')); }
  catch (e) { die(`can't parse ${join(dir, 'config.json')}: ${(e as Error).message}`); }
  if (!config.tracker?.kind) die('config.json: tracker.kind is required (linear | jira | github | gitlab | markdown | other)');
  if (!config.repos || !Object.keys(config.repos).length) die('config.json: at least one entry under "repos" is required');
  for (const [k, r] of Object.entries(config.repos)) {
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(k)) die(`config.json: repo key "${k}" must be lowercase letters, digits, - or _`);
    if (!r.dir || !r.base) die(`config.json: repos.${k} needs "dir" and "base"`);
    if (r.dir.includes('..') || isAbsolute(r.dir)) die(`config.json: repos.${k}.dir must be a folder name under the workspace`);
  }
  const ws = config.workspace ? resolve(dir, config.workspace) : dirname(dir);
  return { dir, workspace: ws, config };
}

export const branchTypes = (c: Config) => c.branch?.types ?? ['feature', 'bugfix', 'hotfix'];
export const hotfixType = (c: Config) => c.branch?.hotfix_type ?? 'hotfix';

/** ENG-12 → eng-12 · 4821 → issue-4821 · PROJ_7 → proj-7 */
export function ticketSlug(ticket: string): string {
  const t = ticket.trim().replace(/^#/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return /^[0-9]/.test(t) ? `issue-${t}` : t;
}

/** The branch-name rule: <type>/<ticket-slug>[-<kebab-suffix>] */
export function branchRegex(c: Config): RegExp {
  if (c.branch?.pattern) return new RegExp(c.branch.pattern);
  const types = branchTypes(c).map(t => t.replace(/[^a-z0-9-]/g, '')).join('|');
  return new RegExp(`^(${types})/([a-z][a-z0-9]*-[0-9]+|issue-[0-9]+)(-[a-z0-9]+)*$`);
}

export function baseFor(c: Config, repoKey: string, branch: string): string {
  const r = c.repos[repoKey];
  return branch.startsWith(hotfixType(c) + '/') ? (r.hotfix_base ?? r.base) : r.base;
}

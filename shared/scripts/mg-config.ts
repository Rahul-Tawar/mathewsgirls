#!/usr/bin/env bun
/**
 * mg-config — read the active mathewsgirls profile (see lib/config.ts for the lookup order).
 *
 *   mg-config                    → profile folder, workspace, tracker, repos (human summary)
 *   mg-config path               → the profile folder
 *   mg-config workspace          → the workspace folder (holds the repo checkouts)
 *   mg-config json               → the whole config.json
 *   mg-config get <dotted.key>   → one value (objects as JSON), e.g. `tracker.kind`, `repos.api.base`
 *   mg-config repos              → one line per repo: key dir base pr_target qa_mode stage
 *   mg-config repo <key>         → that repo as JSON, with defaults filled in and `main` = checkout path
 *   mg-config slug <ticket>      → the ticket's branch slug (ENG-12 → eng-12, 4821 → issue-4821)
 *   mg-config branch-re          → the branch-name regex
 *   mg-config env                → `export` lines for MG_TICKET_PATTERN and the size budget
 *   mg-config check              → validate the profile; exit 1 with reasons if something is off
 */
import { existsSync } from 'fs';
import { join } from 'path';
import { branchRegex, branchTypes, loadProfile, ticketSlug } from './lib/config.ts';

const [cmd, arg] = process.argv.slice(2);
const p = loadProfile()!;
const c = p.config;
const out = (s: unknown) => process.stdout.write((typeof s === 'string' ? s : JSON.stringify(s, null, 2)) + '\n');

const filled = (k: string) => {
  const r = c.repos[k];
  if (!r) { process.stderr.write(`mg-config: unknown repo "${k}" (${Object.keys(c.repos).join(' | ')})\n`); process.exit(2); }
  return {
    key: k, ...r, remote: r.remote ?? 'origin', hotfix_base: r.hotfix_base ?? r.base,
    pr_target: r.pr_target ?? r.base, qa_mode: r.qa_mode ?? 'full', stage: r.stage ?? true,
    main: join(p.workspace, r.dir),
  };
};

switch (cmd) {
  case undefined:
    out(`profile:   ${p.dir}\nworkspace: ${p.workspace}\ntracker:   ${c.tracker.kind}${c.tracker.ticket_pattern ? `  (ticket_pattern ${c.tracker.ticket_pattern})` : ''}`);
    out(`branches:  ${branchTypes(c).join(' | ')}  → ${branchRegex(c).source}`);
    for (const k of Object.keys(c.repos)) { const r = filled(k); out(`repo ${k.padEnd(10)} ${r.dir}  base ${r.base} → PR ${r.pr_target}  qa ${r.qa_mode}${r.stage ? '' : '  (no stage)'}`); }
    break;
  case 'path': out(p.dir); break;
  case 'workspace': out(p.workspace); break;
  case 'json': out(c); break;
  case 'get': {
    if (!arg) { process.stderr.write('usage: mg-config get <dotted.key>\n'); process.exit(2); }
    let v: any = c;
    for (const part of arg.split('.')) v = v?.[part];
    if (v === undefined) process.exit(1);
    out(typeof v === 'object' ? v : String(v)); break;
  }
  case 'repos':
    for (const k of Object.keys(c.repos)) { const r = filled(k); out([k, r.dir, r.base, r.pr_target, r.qa_mode, r.stage ? 'stage' : 'no-stage'].join('\t')); }
    break;
  case 'repo': out(filled(arg)); break;
  case 'slug': out(ticketSlug(arg ?? '')); break;
  case 'branch-re': out(branchRegex(c).source); break;
  case 'env': {
    const b = c.size_budget ?? {};
    if (c.tracker.ticket_pattern) out(`export MG_TICKET_PATTERN='${c.tracker.ticket_pattern.replace(/'/g, `'\\''`)}'`);
    out(`export MG_MAX_PROD_LOC=${b.prod_loc ?? 400} MG_MAX_PROD_FILES=${b.prod_files ?? 10} MG_MAX_MODULES=${b.modules ?? 2}`);
    break;
  }
  case 'check': {
    const problems: string[] = [];
    for (const k of Object.keys(c.repos)) {
      const r = filled(k);
      if (!existsSync(join(r.main, '.git'))) problems.push(`repos.${k}: ${r.main} is not a git checkout`);
    }
    for (const f of ['repos.md', 'domain.md', 'environments.md']) if (!existsSync(join(p.dir, f))) problems.push(`missing ${f} (copy it from the plugin's templates/profile/)`);
    if (problems.length) { out(problems.map(x => `✕ ${x}`).join('\n')); process.exit(1); }
    out('✓ profile OK'); break;
  }
  default:
    process.stderr.write('usage: mg-config [path|workspace|json|get <key>|repos|repo <key>|slug <ticket>|branch-re|env|check]\n'); process.exit(2);
}

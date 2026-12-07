#!/usr/bin/env bun
/**
 * mg-state — the ONLY writer of mathewsgirls run state and the per-ticket ledger.
 * The progress UI (mathewsgirls-progress) only reads.
 *
 * Runs (one per phase invocation):
 *   mg-state init <TICKET> <sonya|natasha|local|stage> [title]   → prints the new run dir
 *   mg-state <runDir> <milestone> <running|done|failed|skipped|awaiting> [detail] [counts-json]
 *   mg-state <runDir> finding <severity> <id> <title>             → row under the current milestone
 *   mg-state <runDir> finish <passed|failed|aborted|skipped> [detail]   (skipped = phase not run on purpose, e.g. a repo with qa_mode "skip")
 *
 * Ledger (one per ticket — what the next phase picks up):
 *   mg-state ledger <TICKET>                                      → print ledger.json
 *   mg-state ledger <TICKET> plan <path>                          → Sonya's PRD/plan file
 *   mg-state ledger <TICKET> northstar <file> <approved-by> [reason]
 *                                                                 → snapshot a NEW North Star version
 *   mg-state ledger <TICKET> branch <repo> <branch> <worktree>    → a branch Natasha cut
 *   mg-state ledger <TICKET> pr <repo> <url> [prod-loc]           → a PR Marya opened (prod-loc from mg-size.sh)
 *   mg-state ledger <TICKET> note <text>                          → free-form decision record
 *   mg-state ledger <TICKET> slices <n>                           → Sonya's approved slice count (Y5)
 *   mg-state ledger <TICKET> slice <k>                            → the slice now being built (1..n)
 *   mg-state ledger <TICKET> followup <fix-pr-url> <original-pr-url> <found-by> <text>
 *                                                                 → a PR that fixes a defect in an already-merged PR
 *                                                                   found-by: stage-qa | ci | prod | self | other-engineer
 *   mg-state stats                                                → follow-up rate by PR size bucket, across all tickets
 *
 * branch / pr / init are tagged with the ledger's current slice (default 1), so one ticket can
 * carry several sequential slices (shared/references/branching.md → One PR per slice).
 *
 * Every run call appends to <runDir>/events.jsonl and rewrites <runDir>/state.json.
 * Every ledger write appends to <ticketDir>/ledger.jsonl and rewrites <ticketDir>/ledger.json.
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join, resolve } from 'path';
import { loadProfile } from './lib/config.ts';

export const MG_ROOT = process.env.MG_ROOT || join(homedir(), '.mathewsgirls');
export const RUNS_ROOT = join(MG_ROOT, 'runs');
export const TICKETS_ROOT = join(MG_ROOT, 'tickets');

export type Phase = 'sonya' | 'natasha' | 'local' | 'stage';
export const PHASES: Phase[] = ['sonya', 'natasha', 'local', 'stage'];

export const MILESTONES: Record<Phase, { id: string; title: string }[]> = {
  sonya: [
    { id: 'Y0', title: 'Fetch ticket' },
    { id: 'Y1', title: 'Ground (call-sites, domain)' },
    { id: 'Y2', title: 'Concepts (your call)' },
    { id: 'Y3', title: 'North Star (your call)' },
    { id: 'Y4', title: 'Design' },
    { id: 'Y5', title: 'Plan hand-off (your call)' },
  ],
  natasha: [
    { id: 'N0', title: 'Branches' },
    { id: 'N1', title: 'Implement' },
    { id: 'N2', title: 'Tests' },
    { id: 'N3', title: 'Self-check vs base' },
    { id: 'N4', title: 'North Star drift' },
    { id: 'N5', title: 'Commit & hand-off' },
  ],
  local: [
    { id: 'L0', title: 'Ticket & branches' },
    { id: 'L1', title: 'North Star' },
    { id: 'L2', title: 'Code review' },
    { id: 'L3', title: 'Triage (your call)' },
    { id: 'L4', title: 'Fix loop' },
    { id: 'L5', title: 'Functional QA' },
    { id: 'L6', title: 'Frontend QA' },
    { id: 'L7', title: 'Report & PRs' },
  ],
  stage: [
    { id: 'S0', title: 'Deploy check' },
    { id: 'S1', title: 'North Star' },
    { id: 'S2', title: 'Stage probes' },
    { id: 'S3', title: 'Bug report (your call)' },
    { id: 'S4', title: 'Bugfix' },
    { id: 'S5', title: 'Re-verify & record' },
  ],
};

export type Status = 'pending' | 'running' | 'done' | 'failed' | 'skipped' | 'awaiting';
const WRITABLE: Status[] = ['running', 'done', 'failed', 'skipped', 'awaiting'];

export interface Finding { severity: string; id: string; title: string }
export interface MilestoneState {
  id: string; title: string; status: Status; detail?: string;
  counts?: Record<string, number>; startedAt?: string; endedAt?: string; findings: Finding[];
}
export interface RunState {
  ticket: string; phase: Phase; title?: string; startedAt: string;
  outcome?: 'passed' | 'failed' | 'aborted' | 'skipped'; outcomeDetail?: string; endedAt?: string;
  current?: string; milestones: MilestoneState[];
  /** legacy runs may carry `flavor` instead of `phase` */
  flavor?: 'local' | 'stage';
}
export interface NorthStarVersion { v: number; file: string; approvedBy: string; reason?: string; at: string }
export interface Ledger {
  ticket: string; title?: string; createdAt: string; updatedAt: string;
  plan?: string;
  northStar: NorthStarVersion[];
  branches: { repo: string; branch: string; worktree: string; slice?: number; at: string }[];
  prs: { repo: string; url: string; slice?: number; prodLoc?: number; at: string }[];
  runs: { phase: Phase; dir: string; slice?: number; at: string }[];
  notes: { text: string; at: string }[];
  slices?: { total: number; current: number };
  followups?: { fixPr: string; originalPr: string; foundBy: string; text: string; at: string }[];
}
export const FOUND_BY = ['stage-qa', 'ci', 'prod', 'self', 'other-engineer'];
export const currentSlice = (l: Ledger): number => l.slices?.current ?? 1;

function fail(msg: string): never { process.stderr.write(`mg-state: ${msg}\n`); process.exit(2); }
const now = () => new Date().toISOString();
/**
 * Ticket keys are tracker-agnostic: ENG-123 (Linear/Jira), 4821 or #4821 (GitHub/GitLab issues),
 * or any filesystem-safe id. A leading '#' is dropped and letters are upper-cased so eng-12 == ENG-12.
 * Optional stricter pattern: MG_TICKET_PATTERN (a regex, from the profile's config.json → ticket_pattern).
 */
const TICKET_RE = /^[A-Z0-9][A-Z0-9._-]{0,63}$/;
export function normTicket(raw: string | undefined): string {
  const t = (raw ?? '').trim().replace(/^#/, '').toUpperCase();
  if (!TICKET_RE.test(t) || t.includes('..')) fail(`ticket key must be letters, digits, '-', '_' or '.', got "${raw}"`);
  const extra = process.env.MG_TICKET_PATTERN ?? loadProfile(false)?.config.tracker.ticket_pattern;
  if (extra && !new RegExp(extra, 'i').test(t)) fail(`ticket "${t}" doesn't match ticket_pattern ${extra} (profile config.json)`);
  return t;
}

// ── ledger ────────────────────────────────────────────────────────────────────
export function ticketDir(ticket: string): string { return join(TICKETS_ROOT, ticket); }

export function loadLedger(ticket: string): Ledger {
  const p = join(ticketDir(ticket), 'ledger.json');
  if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8')) as Ledger;
  const t = now();
  return { ticket, createdAt: t, updatedAt: t, northStar: [], branches: [], prs: [], runs: [], notes: [] };
}

export function saveLedger(l: Ledger, event: Record<string, unknown>): void {
  const dir = ticketDir(l.ticket);
  mkdirSync(join(dir, 'northstar'), { recursive: true });
  l.updatedAt = now();
  appendFileSync(join(dir, 'ledger.jsonl'), JSON.stringify({ ts: l.updatedAt, ...event }) + '\n');
  writeFileSync(join(dir, 'ledger.json'), JSON.stringify(l, null, 2));
}

function ledgerCmd(rawTicket: string, op?: string, a?: string, b?: string, c?: string, d?: string): void {
  const ticket = normTicket(rawTicket);
  const l = loadLedger(ticket);
  const t = now();
  switch (op) {
    case undefined:
      process.stdout.write(JSON.stringify(l, null, 2) + '\n'); return;
    case 'plan': {
      if (!a) fail('usage: ledger <TICKET> plan <path>');
      const p = resolve(a); if (!existsSync(p)) fail(`plan file not found: ${p}`);
      l.plan = p; saveLedger(l, { type: 'plan', path: p }); break;
    }
    case 'northstar': {
      if (!a || !b) fail('usage: ledger <TICKET> northstar <file> <approved-by> [reason]');
      const src = resolve(a); if (!existsSync(src)) fail(`North Star file not found: ${src}`);
      const v = (l.northStar.at(-1)?.v ?? 0) + 1;
      if (v > 1 && !c) fail('a North Star revision (v2+) needs a reason — what changed and why');
      const dest = join(ticketDir(ticket), 'northstar', `v${v}.md`);
      mkdirSync(join(ticketDir(ticket), 'northstar'), { recursive: true });
      copyFileSync(src, dest);
      l.northStar.push({ v, file: dest, approvedBy: b, reason: c, at: t });
      saveLedger(l, { type: 'northstar', v, approvedBy: b, reason: c });
      process.stdout.write(dest + '\n'); return;
    }
    case 'branch': {
      if (!a || !b || !c) fail('usage: ledger <TICKET> branch <repo> <branch> <worktree>');
      const slice = currentSlice(l);
      l.branches = l.branches.filter(x => !(x.repo === a && (x.slice ?? 1) === slice));
      l.branches.push({ repo: a, branch: b, worktree: c, slice, at: t });
      saveLedger(l, { type: 'branch', repo: a, branch: b, worktree: c, slice }); break;
    }
    case 'pr': {
      if (!a || !b) fail('usage: ledger <TICKET> pr <repo> <url> [prod-loc]');
      const prodLoc = c === undefined ? undefined : Number(c);
      if (prodLoc !== undefined && !Number.isFinite(prodLoc)) fail(`prod-loc must be a number, got "${c}"`);
      const slice = currentSlice(l);
      const existing = l.prs.find(x => x.url === b);
      if (existing) { if (prodLoc !== undefined) existing.prodLoc = prodLoc; }
      else l.prs.push({ repo: a, url: b, slice, prodLoc, at: t });
      saveLedger(l, { type: 'pr', repo: a, url: b, slice, prodLoc }); break;
    }
    case 'note': {
      if (!a) fail('usage: ledger <TICKET> note <text>');
      l.notes.push({ text: a, at: t }); saveLedger(l, { type: 'note', text: a }); break;
    }
    case 'slices': {
      const n = Number(a);
      if (!Number.isInteger(n) || n < 1) fail('usage: ledger <TICKET> slices <n>   (n ≥ 1)');
      l.slices = { total: n, current: Math.min(l.slices?.current ?? 1, n) };
      saveLedger(l, { type: 'slices', total: n }); break;
    }
    case 'slice': {
      const k = Number(a);
      const total = l.slices?.total ?? 1;
      if (!Number.isInteger(k) || k < 1 || k > total) fail(`usage: ledger <TICKET> slice <k>   (1..${total}; set the count with "slices <n>" first)`);
      l.slices = { total, current: k };
      saveLedger(l, { type: 'slice', current: k }); break;
    }
    case 'followup': {
      if (!a || !b || !c || !d) fail(`usage: ledger <TICKET> followup <fix-pr-url> <original-pr-url> <${FOUND_BY.join('|')}> <text>`);
      if (!FOUND_BY.includes(c)) fail(`found-by must be ${FOUND_BY.join('|')}, got "${c}"`);
      l.followups ??= [];
      if (!l.followups.some(x => x.fixPr === a && x.originalPr === b)) l.followups.push({ fixPr: a, originalPr: b, foundBy: c, text: d, at: t });
      saveLedger(l, { type: 'followup', fixPr: a, originalPr: b, foundBy: c, text: d }); break;
    }
    default: fail(`unknown ledger op "${op}" (plan | northstar | branch | pr | note | slices | slice | followup)`);
  }
  process.stdout.write(`ok: ${ticket} ${op}\n`);
}

// ── runs ──────────────────────────────────────────────────────────────────────
function load(runDir: string): RunState {
  const p = join(runDir, 'state.json');
  if (!existsSync(p)) fail(`no state.json in ${runDir} (run "mg-state init" first)`);
  return JSON.parse(readFileSync(p, 'utf8')) as RunState;
}

function save(runDir: string, state: RunState, event: Record<string, unknown>): void {
  appendFileSync(join(runDir, 'events.jsonl'), JSON.stringify({ ts: now(), ...event }) + '\n');
  writeFileSync(join(runDir, 'state.json'), JSON.stringify(state, null, 2));
}

function init(rawTicket: string, phase: string, title?: string): void {
  const ticket = normTicket(rawTicket);
  if (!PHASES.includes(phase as Phase)) fail(`phase must be ${PHASES.join('|')}, got "${phase}"`);
  const stamp = now().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const runDir = join(RUNS_ROOT, `${ticket}-${phase}-${stamp}`);
  mkdirSync(join(runDir, 'screenshots'), { recursive: true });
  const state: RunState = {
    ticket, phase: phase as Phase, title, startedAt: now(),
    milestones: MILESTONES[phase as Phase].map(m => ({ ...m, status: 'pending', findings: [] })),
  };
  save(runDir, state, { type: 'init', ticket, phase, title });
  const l = loadLedger(ticket);
  if (title && !l.title) l.title = title;
  l.runs.push({ phase: phase as Phase, dir: runDir, slice: currentSlice(l), at: state.startedAt });
  saveLedger(l, { type: 'run', phase, dir: runDir });
  process.stdout.write(runDir + '\n');
}

function setMilestone(runDir: string, id: string, status: string, detail?: string, countsJson?: string): void {
  if (!WRITABLE.includes(status as Status)) fail(`status must be one of ${WRITABLE.join('|')}, got "${status}"`);
  const state = load(runDir);
  const m = state.milestones.find(x => x.id === id);
  const phase = state.phase ?? state.flavor;
  if (!m) fail(`unknown milestone "${id}" for a ${phase} run (${state.milestones.map(x => x.id).join(', ')})`);
  let counts: Record<string, number> | undefined;
  if (countsJson) { try { counts = JSON.parse(countsJson); } catch { fail(`counts must be JSON, got ${countsJson}`); } }
  const t = now();
  if ((status === 'running' || status === 'awaiting') && !m.startedAt) m.startedAt = t;
  if (status === 'done' || status === 'failed' || status === 'skipped') m.endedAt = t;
  m.status = status as Status;
  if (detail !== undefined) m.detail = detail;
  if (counts) m.counts = counts;
  state.current = id;
  save(runDir, state, { type: 'milestone', milestone: id, status, detail, counts });
}

function addFinding(runDir: string, severity: string, id: string, title: string): void {
  const state = load(runDir);
  const m = state.milestones.find(x => x.id === state.current) ?? state.milestones[0];
  m.findings.push({ severity, id, title });
  save(runDir, state, { type: 'finding', milestone: m.id, severity, id, title });
}

function finish(runDir: string, outcome: string, detail?: string): void {
  if (!['passed', 'failed', 'aborted', 'skipped'].includes(outcome)) fail(`outcome must be passed|failed|aborted|skipped, got "${outcome}"`);
  const state = load(runDir);
  state.outcome = outcome as RunState['outcome'];
  state.outcomeDetail = detail;
  state.endedAt = now();
  save(runDir, state, { type: 'finish', outcome, detail });
}

// ── stats: follow-up rate by PR size (docs/why-small-prs.md) ──────────────────
const BUCKETS: [string, number][] = [['<50', 50], ['50–199', 200], ['200–399', 400], ['400–999', 1000], ['≥1000', Infinity]];
function stats(): void {
  const { readdirSync } = require('fs') as typeof import('fs');
  const tickets = existsSync(TICKETS_ROOT) ? readdirSync(TICKETS_ROOT).filter(t => TICKET_RE.test(t)) : [];
  const ledgers = tickets.map(loadLedger);
  const fixedUrls = new Set(ledgers.flatMap(l => (l.followups ?? []).map(f => f.originalPr)));
  const rows = BUCKETS.map(([name]) => ({ name, prs: 0, followedUp: 0 }));
  let unsized = 0, unsizedFollowed = 0;
  for (const l of ledgers) for (const pr of l.prs) {
    const hit = fixedUrls.has(pr.url);
    if (pr.prodLoc === undefined) { unsized++; if (hit) unsizedFollowed++; continue; }
    const i = BUCKETS.findIndex(([, max]) => pr.prodLoc! < max);
    rows[i].prs++; if (hit) rows[i].followedUp++;
  }
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '–');
  const out = ['prod LOC   PRs  followed-up  rate', ...rows.map(r => `${r.name.padEnd(9)} ${String(r.prs).padStart(4)}  ${String(r.followedUp).padStart(11)}  ${pct(r.followedUp, r.prs).padStart(4)}`),
    `unsized   ${String(unsized).padStart(4)}  ${String(unsizedFollowed).padStart(11)}  ${pct(unsizedFollowed, unsized).padStart(4)}`,
    '', 'found-by: ' + FOUND_BY.map(f => `${f} ${ledgers.flatMap(l => l.followups ?? []).filter(x => x.foundBy === f).length}`).join(' · ')];
  process.stdout.write(out.join('\n') + '\n');
}

if (import.meta.main) {
  const [a, b, c, d, e] = process.argv.slice(2);
  if (!a) fail('usage: mg-state init <TICKET> <sonya|natasha|local|stage> [title] | mg-state <runDir> <milestone|finding|finish> ... | mg-state ledger <TICKET> [op ...]');
  if (a === 'init') init(b, c, d);
  else if (a === 'stats') stats();
  else if (a === 'ledger') ledgerCmd(b, c, d, e, process.argv[7], process.argv[8]);
  else if (b === 'finding') addFinding(a, c, d, e ?? '');
  else if (b === 'finish') finish(a, c, d);
  else setMilestone(a, b, c, d, e);
}

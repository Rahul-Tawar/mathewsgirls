#!/usr/bin/env bun
/**
 * mg-budget — subscription-quota gate for the mathewsgirls pipeline. Read-only except
 * <runDir>/budget.jsonl.
 *
 * Source of truth: ~/.mathewsgirls/usage.json, written by shared/bin/mg-statusline.sh
 * (the statusLine command) from the rate_limits / context_window fields Claude Code passes
 * every statusline. Nothing else exposes live quota to a skill.
 *
 *   mg-budget                      → snapshot: 5h %, reset, 7d %, reset, context tokens, freshness
 *   mg-budget gate <phase>         → first line GO | LEAN | ASK | UNKNOWN, then the reasons
 *   mg-budget mark <runDir> <start|end|label>
 *                                  → append the current snapshot to <runDir>/budget.jsonl
 *   mg-budget history [phase]      → measured 5h-window cost per phase (percentage points)
 *
 * Phase cost = five_hour.used_percentage(end) − (start), counted only when both marks are in
 * the same 5h window (same resets_at). Until a phase has 3 measurements the gate uses the
 * PLACEHOLDER costs below — guesses, replaced automatically by the median of real runs.
 * Note: the account's quota is shared with claude.ai chat and any other open session, so a
 * delta can include their usage too. The median absorbs the odd outlier.
 */
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { basename, join } from 'path';

const MG_ROOT = process.env.MG_ROOT || join(homedir(), '.mathewsgirls');
const USAGE = join(MG_ROOT, 'usage.json');
const RUNS = join(MG_ROOT, 'runs');
const PHASES = ['sonya', 'natasha', 'local', 'stage'] as const;

// ── Policy (keep in step with shared/references/budget.md) ──────────────────────────
const STALE_SECS = 15 * 60;          // snapshot older than this → UNKNOWN
const ASK_5H_PROJECTED = 95;         // used + expected phase cost ≥ this → ASK (would stall mid-phase)
const LEAN_5H = 70;                  // 5h used ≥ this → LEAN
const LEAN_7D = 75;                  // 7d used ≥ this → LEAN
const ASK_7D = 90;                   // 7d used ≥ this → ASK (weekly reset may be days away)
const CLEAR_CTX_TOKENS = 150_000;    // context above this at a phase boundary → /clear + resume
const PLACEHOLDER_COST: Record<string, number> = { sonya: 15, natasha: 30, local: 35, stage: 15 };
const MIN_SAMPLES = 3;

type Win = { used_percentage?: number; resets_at?: number };
type Snap = {
  captured_at: number;
  rate_limits?: { five_hour?: Win; seven_day?: Win };
  context_window?: { total_input_tokens?: number; used_percentage?: number; context_window_size?: number };
  model?: { id?: string; display_name?: string };
};

function fail(msg: string): never { process.stderr.write(`mg-budget: ${msg}\n`); process.exit(2); }

function readSnap(): Snap | null {
  if (!existsSync(USAGE)) return null;
  try { return JSON.parse(readFileSync(USAGE, 'utf8')); } catch { return null; }
}

const now = () => Math.floor(Date.now() / 1000);
function until(epoch?: number): string {
  if (!epoch) return '?';
  const m = Math.round((epoch - now()) / 60);
  if (m < 0) return 'passed';
  const at = new Date(epoch * 1000).toLocaleString('en-IN', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  return m < 60 ? `in ${m}m (${at})` : `in ${Math.floor(m / 60)}h${m % 60}m (${at})`;
}
/** A window whose resets_at has passed has reset to 0. */
function used(w?: Win): number | null {
  if (!w || w.used_percentage == null) return null;
  if (w.resets_at && w.resets_at < now()) return 0;
  return w.used_percentage;
}

function describe(s: Snap): string[] {
  const age = now() - s.captured_at;
  const f = s.rate_limits?.five_hour, w = s.rate_limits?.seven_day;
  const ctx = s.context_window;
  return [
    `5h window : ${used(f) ?? '?'}% used, resets ${until(f?.resets_at)}`,
    `weekly    : ${used(w) ?? '?'}% used, resets ${until(w?.resets_at)}`,
    `context   : ${ctx?.total_input_tokens != null ? `${Math.round(ctx.total_input_tokens / 1000)}K tokens` : '?'}` +
      (ctx?.total_input_tokens != null && ctx.total_input_tokens > CLEAR_CTX_TOKENS ? `  (> ${CLEAR_CTX_TOKENS / 1000}K: /clear + resume at the next phase boundary)` : ''),
    `model     : ${s.model?.display_name ?? s.model?.id ?? '?'}`,
    `snapshot  : ${age}s old${age > STALE_SECS ? '  (STALE)' : ''}`,
  ];
}

type Mark = { label: string; at: number; five_hour?: Win; seven_day?: Win; ctx_tokens?: number };
function phaseCosts(): Record<string, { costs: number[]; runs: string[] }> {
  const out: Record<string, { costs: number[]; runs: string[] }> = {};
  for (const p of PHASES) out[p] = { costs: [], runs: [] };
  if (!existsSync(RUNS)) return out;
  for (const dir of readdirSync(RUNS)) {
    const file = join(RUNS, dir, 'budget.jsonl');
    if (!existsSync(file)) continue;
    const phase = PHASES.find((p) => dir.includes(`-${p}-`));
    if (!phase) continue;
    const marks: Mark[] = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const start = marks.find((m) => m.label === 'start');
    const end = [...marks].reverse().find((m) => m.label === 'end');
    if (!start || !end) continue;
    const a = start.five_hour, b = end.five_hour;
    if (a?.used_percentage == null || b?.used_percentage == null || a.resets_at !== b.resets_at) continue; // crossed a window
    out[phase].costs.push(Math.max(0, b.used_percentage - a.used_percentage));
    out[phase].runs.push(dir);
  }
  return out;
}
const median = (xs: number[]) => { const s = [...xs].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function expectedCost(phase: string): { cost: number; basis: string } {
  const c = phaseCosts()[phase]?.costs ?? [];
  if (c.length >= MIN_SAMPLES) return { cost: median(c), basis: `median of ${c.length} measured runs` };
  return { cost: PLACEHOLDER_COST[phase] ?? 30, basis: `placeholder (${c.length}/${MIN_SAMPLES} runs measured)` };
}

function gate(phase: string): void {
  if (!PHASES.includes(phase as any)) fail(`unknown phase ${phase}`);
  const s = readSnap();
  if (!s || now() - s.captured_at > STALE_SECS) {
    console.log('UNKNOWN');
    console.log(s ? `snapshot is ${now() - s.captured_at}s old — the statusline hasn't refreshed (non-interactive run?)` : `no ${USAGE} — statusLine not configured (mg-statusline.sh)`);
    console.log('→ proceed in normal mode, and tell the user quota could not be read.');
    return;
  }
  const f = used(s.rate_limits?.five_hour), w = used(s.rate_limits?.seven_day);
  const { cost, basis } = expectedCost(phase);
  const reasons: string[] = [];
  let verdict: 'GO' | 'LEAN' | 'ASK' = 'GO';
  const bump = (v: 'LEAN' | 'ASK', why: string) => { reasons.push(why); if (v === 'ASK' || verdict === 'GO') verdict = v; };

  if (w != null && w >= ASK_7D) bump('ASK', `weekly at ${w}% (≥ ${ASK_7D}); resets ${until(s.rate_limits?.seven_day?.resets_at)}`);
  else if (w != null && w >= LEAN_7D) bump('LEAN', `weekly at ${w}% (≥ ${LEAN_7D})`);
  if (f != null && f + cost >= ASK_5H_PROJECTED) bump('ASK', `5h at ${f}% + ~${cost} for ${phase} (${basis}) ≥ ${ASK_5H_PROJECTED}; resets ${until(s.rate_limits?.five_hour?.resets_at)}`);
  else if (f != null && f >= LEAN_5H) bump('LEAN', `5h at ${f}% (≥ ${LEAN_5H})`);
  if (!reasons.length) reasons.push(`5h ${f ?? '?'}% + ~${cost} for ${phase} (${basis}); weekly ${w ?? '?'}%`);

  console.log(verdict);
  for (const r of reasons) console.log(`- ${r}`);
  for (const l of describe(s)) console.log(`  ${l}`);
}

function mark(runDir: string, label: string): void {
  if (!runDir || !existsSync(runDir)) fail(`run dir not found: ${runDir}`);
  const s = readSnap();
  const row: Mark & { stale?: boolean } = s
    ? { label, at: now(), five_hour: s.rate_limits?.five_hour, seven_day: s.rate_limits?.seven_day,
        ctx_tokens: s.context_window?.total_input_tokens, ...(now() - s.captured_at > STALE_SECS ? { stale: true } : {}) }
    : { label, at: now(), stale: true };
  appendFileSync(join(runDir, 'budget.jsonl'), JSON.stringify(row) + '\n');
  console.log(`${basename(runDir)} ${label}: 5h ${used(row.five_hour) ?? '?'}% · weekly ${used(row.seven_day) ?? '?'}%`);
}

function history(only?: string): void {
  const all = phaseCosts();
  for (const p of PHASES) {
    if (only && p !== only) continue;
    const { costs } = all[p];
    const e = expectedCost(p);
    console.log(`${p.padEnd(8)} n=${costs.length}  ${costs.length ? `median ${median(costs)}  min ${Math.min(...costs)}  max ${Math.max(...costs)}` : '—'}  → gate uses ${e.cost} (${e.basis})`);
  }
}

const [cmd, a, b] = process.argv.slice(2);
switch (cmd) {
  case undefined: case 'status': {
    const s = readSnap();
    if (!s) fail(`no ${USAGE} yet — is the statusLine set to mg-statusline.sh?`);
    describe(s).forEach((l) => console.log(l));
    break;
  }
  case 'gate': gate(a ?? fail('usage: mg-budget gate <phase>')); break;
  case 'mark': mark(a, b ?? fail('usage: mg-budget mark <runDir> <start|end|label>')); break;
  case 'history': history(a); break;
  default: fail(`unknown command ${cmd}`);
}

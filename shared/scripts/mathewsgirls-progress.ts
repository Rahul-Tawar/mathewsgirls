#!/usr/bin/env bun
/**
 * mathewsgirls-progress — live vertical milestone rail for a mathewsgirls run (Sonya, Natasha or
 * Marya), with the ticket's whole pipeline as a strip on top. Read-only: it never writes.
 *
 *   mathewsgirls-progress                    follow the newest run (switches to newer runs as they start)
 *   mathewsgirls-progress ENG-596            newest run for that ticket, any phase (any tracker key)
 *   mathewsgirls-progress ENG-596 --phase natasha    newest run of one phase (sonya|natasha|local|stage)
 *   mathewsgirls-progress --run <dir>        a specific run directory (no auto-switching)
 *   mathewsgirls-progress --once             print one static frame and exit (non-TTY, scripts)
 *   mathewsgirls-progress --md               plain-text snapshot in a ```text fence — for pasting into a
 *                                           chat reply (no ANSI codes, no animation, findings expanded)
 *
 * Keys: j/k or ↓/↑ move · g/G top/bottom · enter expand findings · f follow · n newest run · q quit
 * Exit code: 0 if the run passed or was skipped, 1 if it failed/aborted, 2 if still running when you quit.
 */
import { existsSync, readdirSync, readFileSync, statSync, watch } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const MG_ROOT = process.env.MG_ROOT || join(homedir(), '.mathewsgirls');
const RUNS_ROOT = join(MG_ROOT, 'runs');
type Phase = 'sonya' | 'natasha' | 'local' | 'stage';
const PHASES: Phase[] = ['sonya', 'natasha', 'local', 'stage'];

type Status = 'pending' | 'running' | 'done' | 'failed' | 'skipped' | 'awaiting';
interface Finding { severity: string; id: string; title: string }
interface Milestone {
  id: string; title: string; status: Status; detail?: string; counts?: Record<string, number>;
  startedAt?: string; endedAt?: string; findings: Finding[];
}
interface RunState {
  ticket: string; phase?: Phase; flavor?: 'local' | 'stage'; title?: string; startedAt: string;
  outcome?: 'passed' | 'failed' | 'aborted' | 'skipped'; outcomeDetail?: string; endedAt?: string;
  current?: string; milestones: Milestone[];
}

// ── ANSI ──────────────────────────────────────────────────────────────────────
const ESC = '\x1b[';
const c = {
  reset: `${ESC}0m`, bold: `${ESC}1m`, dim: `${ESC}2m`, inv: `${ESC}7m`,
  red: `${ESC}31m`, green: `${ESC}32m`, yellow: `${ESC}33m`, blue: `${ESC}34m`,
  magenta: `${ESC}35m`, cyan: `${ESC}36m`, grey: `${ESC}90m`, amber: `${ESC}38;5;214m`, amberDim: `${ESC}38;5;130m`,
};
const visibleLen = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '').length;
function fit(s: string, width: number): string {
  if (visibleLen(s) <= width) return s + ' '.repeat(width - visibleLen(s));
  // truncate while keeping escape sequences intact
  let out = ''; let n = 0;
  for (let i = 0; i < s.length && n < width - 1; i++) {
    if (s[i] === '\x1b') { const j = s.indexOf('m', i); out += s.slice(i, j + 1); i = j; continue; }
    out += s[i]; n++;
  }
  return out + '…' + c.reset;
}

// ── run discovery ─────────────────────────────────────────────────────────────
function runDirs(prefix?: string, phase?: string): string[] {
  if (!existsSync(RUNS_ROOT)) return [];
  return readdirSync(RUNS_ROOT)
    .filter(d => (!prefix || d.startsWith(prefix + '-')) && (!phase || d.includes(`-${phase}-`)))
    .filter(d => existsSync(join(RUNS_ROOT, d, 'state.json')))
    .map(d => join(RUNS_ROOT, d))
    .sort((a, b) => statSync(join(a, 'state.json')).birthtimeMs - statSync(join(b, 'state.json')).birthtimeMs);
}

const args = process.argv.slice(2);
const md = args.includes('--md');
const once = md || args.includes('--once');
const runFlag = args.indexOf('--run');
// The ticket is the first bare argument that isn't a flag's value (tracker-agnostic: ENG-12, 4821, #4821).
const FLAG_VALUES = new Set(['--run', '--phase'].map(f => args[args.indexOf(f) + 1]).filter((v, i) => args.includes(['--run', '--phase'][i])));
const ticketArg = args.find(a => !a.startsWith('-') && !FLAG_VALUES.has(a))?.replace(/^#/, '').toUpperCase();
const phaseFlag = args.indexOf('--phase');
const phaseArg = phaseFlag >= 0 ? args[phaseFlag + 1] : undefined;
if (phaseArg && !PHASES.includes(phaseArg as Phase)) {
  process.stderr.write(`mathewsgirls-progress: --phase must be ${PHASES.join('|')}\n`); process.exit(64);
}
const pinned = runFlag >= 0;
const newest = () => runDirs(ticketArg, phaseArg).at(-1);
let runDir: string | undefined = pinned ? args[runFlag + 1] : newest();

function readStateAt(dir?: string): RunState | undefined {
  if (!dir) return undefined;
  try { return JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')) as RunState; } catch { return undefined; }
}
const readState = () => readStateAt(runDir);
const phaseOf = (st: RunState): Phase => (st.phase ?? st.flavor ?? 'local') as Phase;
const PHASE_LABEL: Record<Phase, string> = {
  sonya: `${'\x1b[38;5;141m'}Sonya · plan`,
  natasha: `${'\x1b[38;5;45m'}Natasha · build`,
  local: `${'\x1b[34m'}Marya · local (pre-stage)`,
  stage: `${'\x1b[35m'}Marya · stage (post-stage)`,
};
const PHASE_SHORT: Record<Phase, string> = { sonya: 'Sonya', natasha: 'Natasha', local: 'Marya·local', stage: 'Marya·stage' };

// ── formatting ────────────────────────────────────────────────────────────────
function dur(fromIso?: string, toIso?: string): string {
  if (!fromIso) return '';
  const s = Math.max(0, Math.round(((toIso ? Date.parse(toIso) : Date.now()) - Date.parse(fromIso)) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
}
const SEV_COLOR: Record<string, string> = { critical: c.red, warning: c.yellow, warnings: c.yellow, nit: c.grey, nits: c.grey, pass: c.green, passed: c.green, fail: c.red, failed: c.red };
function countsLine(counts?: Record<string, number>): string {
  if (!counts) return '';
  return Object.entries(counts).map(([k, v]) => `${SEV_COLOR[k.toLowerCase()] ?? c.cyan}${v} ${k}${c.reset}`).join(`${c.grey} · ${c.reset}`);
}
const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

// ── view state ────────────────────────────────────────────────────────────────
let tick = 0;
let follow = true;
let selected = 0;
let scroll = 0;
const expanded = new Set<string>();

interface Line { text: string; milestoneIndex: number }

function buildLines(st: RunState): Line[] {
  const lines: Line[] = [];
  const pulse = Math.floor(tick / 6) % 2 === 0;
  st.milestones.forEach((m, i) => {
    const sel = i === selected;
    let node: string; let colour: string; let right = '';
    switch (m.status) {
      case 'done': node = '◉'; colour = c.green; right = `${c.grey}${dur(m.startedAt, m.endedAt)}${c.reset}`; break;
      case 'failed': node = '✕'; colour = c.red; right = `${c.red}failed${c.reset} ${c.grey}${dur(m.startedAt, m.endedAt)}${c.reset}`; break;
      case 'skipped': node = '⊘'; colour = c.grey; right = `${c.grey}skipped${c.reset}`; break;
      case 'running': node = md ? '▶' : SPINNER[tick % SPINNER.length]; colour = c.cyan; right = `${c.cyan}running ${dur(m.startedAt)}${c.reset}`; break;
      case 'awaiting': node = '◆'; colour = pulse ? c.amber : c.amberDim; right = `${pulse ? c.amber + c.bold : c.amberDim}▶ WAITING FOR YOU${c.reset}`; break;
      default: node = '○'; colour = c.grey;
    }
    const idTxt = sel ? `${c.inv}${m.id}${c.reset}` : `${c.bold}${m.id}${c.reset}`;
    const titleTxt = m.status === 'pending' ? `${c.grey}${m.title}${c.reset}` : `${c.bold}${m.title}${c.reset}`;
    const nf = m.findings.length;
    const more = nf ? ` ${c.grey}${expanded.has(m.id) ? '▾' : '▸'} ${nf} finding${nf > 1 ? 's' : ''}${c.reset}` : '';
    lines.push({ text: `  ${colour}${node}${c.reset}  ${idTxt}  ${titleTxt}${more}\t${right}`, milestoneIndex: i });

    // the connector below this node: filled when this milestone is finished, flowing when running
    const isLast = i === st.milestones.length - 1;
    const segColour = m.status === 'done' ? c.green : m.status === 'failed' ? c.red : m.status === 'skipped' ? c.grey : m.status === 'awaiting' ? c.amberDim : c.grey;
    const bar = m.status === 'done' || m.status === 'failed' ? '┃' : '│';
    const sub: string[] = [];
    if (m.detail) sub.push(m.detail);
    const cl = countsLine(m.counts); if (cl) sub.push(cl);
    if (expanded.has(m.id)) for (const f of m.findings) {
      sub.push(`${SEV_COLOR[f.severity.toLowerCase()] ?? c.cyan}▪ ${f.id} ${f.severity}${c.reset}  ${f.title}`);
    }
    const connectorRows = Math.max(isLast ? sub.length : 1, sub.length);
    for (let r = 0; r < connectorRows; r++) {
      let glyph = isLast ? ' ' : bar;
      if (!isLast && m.status === 'running' && !md) glyph = (tick % 4 === r % 4) ? '•' : '│'; // flowing dot
      const g = isLast ? ' ' : `${m.status === 'running' ? c.cyan : segColour}${glyph}${c.reset}`;
      lines.push({ text: `  ${g}     ${sub[r] ?? ''}`, milestoneIndex: i });
    }
  });
  return lines;
}

// The ticket's whole pipeline, from the newest run of each phase:  Sonya ◉ ─ Natasha ▶ ─ Marya·local ○ ─ Marya·stage ○
function pipelineStrip(st: RunState): string {
  const shown = phaseOf(st);
  const parts = PHASES.map(p => {
    const latest = p === shown ? st : readStateAt(runDirs(st.ticket, p).at(-1));
    let g = `${c.grey}○`;
    if (latest?.outcome === 'passed') g = `${c.green}◉`;
    else if (latest?.outcome === 'skipped') g = `${c.grey}⊘`;
    else if (latest?.outcome) g = `${c.red}✕`;
    else if (latest?.milestones.some(m => m.status === 'awaiting')) g = `${c.amber}◆`;
    else if (latest) g = `${c.cyan}▶`;
    const name = p === shown ? `${c.bold}${PHASE_SHORT[p]}` : `${c.grey}${PHASE_SHORT[p]}`;
    return `${name}${c.reset} ${g}${c.reset}`;
  });
  return parts.join(` ${c.grey}─${c.reset} `);
}

function header(st: RunState | undefined, cols: number): string[] {
  if (!st) return [`${c.bold}mathewsgirls-progress${c.reset}  ${c.grey}no run found under ${RUNS_ROOT}${ticketArg ? ` for ${ticketArg}` : ''}${c.reset}`, ''];
  const done = st.milestones.filter(m => m.status === 'done' || m.status === 'skipped').length;
  const total = st.milestones.length;
  const barW = md ? 24 : Math.max(10, Math.min(30, cols - 60));
  const filled = Math.round((done / total) * barW);
  const pbar = `${c.green}${'█'.repeat(filled)}${c.grey}${'░'.repeat(barW - filled)}${c.reset}`;
  let outcome = '';
  if (st.outcome === 'passed') outcome = `${c.green}${c.bold}✔ PASSED${c.reset}`;
  else if (st.outcome === 'failed') outcome = `${c.red}${c.bold}✕ FAILED${c.reset}`;
  else if (st.outcome === 'aborted') outcome = `${c.yellow}${c.bold}■ ABORTED${c.reset}`;
  else if (st.outcome === 'skipped') outcome = `${c.grey}${c.bold}⊘ SKIPPED${c.reset}`;
  else if (st.milestones.some(m => m.status === 'awaiting')) outcome = `${c.amber}${c.bold}◆ needs you${c.reset}`;
  else outcome = `${c.cyan}${md ? '▶' : SPINNER[tick % SPINNER.length]} running${c.reset}`;
  return [
    `${c.bold}mathewsgirls${c.reset} ${c.grey}·${c.reset} ${c.bold}${st.ticket}${c.reset} ${c.grey}·${c.reset} ${PHASE_LABEL[phaseOf(st)]}${c.reset}  ${outcome}`,
    pipelineStrip(st),
    `${pbar} ${done}/${total}  ${c.grey}${dur(st.startedAt, st.endedAt)}${st.title ? `  ·  ${st.title}` : ''}${c.reset}`,
    st.outcomeDetail ? `${c.grey}${st.outcomeDetail}${c.reset}` : '',
  ];
}

function render(st: RunState | undefined, cols: number, rows: number, interactive: boolean): string[] {
  const head = header(st, cols);
  const foot = interactive
    ? [`${c.grey}j/k move · g/G top/bottom · enter findings · f follow ${follow ? `${c.green}on` : `${c.yellow}off`}${c.grey} · n newest · q quit${c.reset}`]
    : [];
  if (!st) return [...head, ...foot];
  const lines = buildLines(st);
  const viewH = interactive ? Math.max(3, rows - head.length - foot.length - 1) : lines.length;

  if (interactive) {
    // keep the selected milestone's first line visible
    const selFirst = lines.findIndex(l => l.milestoneIndex === selected);
    const selLast = lines.length - 1 - [...lines].reverse().findIndex(l => l.milestoneIndex === selected);
    if (selFirst < scroll) scroll = selFirst;
    if (selLast >= scroll + viewH) scroll = Math.min(selFirst, selLast - viewH + 1);
    scroll = Math.max(0, Math.min(scroll, Math.max(0, lines.length - viewH)));
  }

  const overflow = lines.length > viewH;
  const bodyW = cols - (overflow ? 2 : 0);
  const thumbH = overflow ? Math.max(1, Math.round((viewH * viewH) / lines.length)) : 0;
  const thumbTop = overflow ? Math.round((scroll / Math.max(1, lines.length - viewH)) * (viewH - thumbH)) : 0;

  const body: string[] = [];
  for (let r = 0; r < viewH; r++) {
    const l = lines[scroll + r];
    let text = '';
    if (l) {
      const [left, right = ''] = l.text.split('\t');
      const gap = bodyW - visibleLen(left) - visibleLen(right) - 1;
      text = gap > 0 ? left + ' '.repeat(gap) + right : left + ' ' + right;
    }
    text = fit(text, bodyW);
    if (overflow) {
      const inThumb = r >= thumbTop && r < thumbTop + thumbH;
      text += inThumb ? ` ${c.cyan}█${c.reset}` : ` ${c.grey}│${c.reset}`;
    }
    body.push(text);
  }
  return [...head, ...body, ...foot];
}

// ── static mode ───────────────────────────────────────────────────────────────
function exitCodeFor(st?: RunState): number {
  if (!st || !st.outcome) return 2;
  return st.outcome === 'passed' || st.outcome === 'skipped' ? 0 : 1;
}
if (once || !process.stdout.isTTY) {
  const st = readState();
  selected = -1; // no cursor in a static frame
  for (const m of st?.milestones ?? []) expanded.add(m.id);
  if (md) {
    // Chat-safe: fixed 72-column width, no ANSI, trailing padding trimmed, fenced as text.
    const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '').replace(/\s+$/, '');
    const body = render(st, 72, 1000, false).map(strip).filter((l, i) => l || i > 3);
    process.stdout.write('```text\n' + body.join('\n') + '\n```\n');
  } else {
    process.stdout.write(render(st, process.stdout.columns || 100, 1000, false).filter((l, i) => l || i > 3).join('\n') + '\n');
  }
  process.exit(exitCodeFor(st));
}

// ── interactive mode ──────────────────────────────────────────────────────────
let state = readState();
let lastMtime = 0;
function refresh(): void {
  // following + not pinned: hop to a newer run as soon as one starts (Sonya → Natasha → Marya)
  if (!pinned && (follow || !runDir)) {
    const n = newest();
    if (n && n !== runDir) { runDir = n; lastMtime = 0; watchRun(); }
  }
  if (!runDir) return;
  try {
    const mt = statSync(join(runDir, 'state.json')).mtimeMs;
    if (mt !== lastMtime) {
      lastMtime = mt; state = readState();
      if (follow && state) {
        const cur = state.milestones.findIndex(m => m.id === state!.current);
        if (cur >= 0) selected = cur;
      }
    }
  } catch { /* file mid-write; next tick */ }
}

let watcher: ReturnType<typeof watch> | undefined;
function watchRun(): void {
  watcher?.close();
  if (runDir && existsSync(runDir)) { try { watcher = watch(runDir, () => refresh()); } catch { /* poll fallback covers it */ } }
}

const out = process.stdout;
function draw(): void {
  const lines = render(state, out.columns || 80, out.rows || 24, true);
  out.write(`${ESC}H` + lines.map(l => fit(l, out.columns || 80)).join('\r\n') + `${ESC}J`);
}

function quit(): never {
  clearInterval(loop); watcher?.close();
  out.write(`${ESC}?25h${ESC}?1049l`);
  // leave a static copy of the final state in the normal screen
  const st = readState();
  if (st) {
    selected = -1;
    for (const m of st.milestones) expanded.add(m.id);
    out.write(render(st, out.columns || 100, 1000, false).filter(Boolean).join('\n') + '\n');
  }
  process.exit(exitCodeFor(st));
}

out.write(`${ESC}?1049h${ESC}?25l${ESC}2J`);
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
out.on('resize', draw);
process.stdin.setRawMode?.(true);
process.stdin.resume();
process.stdin.setEncoding('utf8');
process.stdin.on('data', (k: string) => {
  const n = state?.milestones.length ?? 0;
  if (k === 'q' || k === '\u0003') quit();
  else if (k === 'j' || k === `${ESC}B`) { follow = false; selected = Math.min(n - 1, selected + 1); }
  else if (k === 'k' || k === `${ESC}A`) { follow = false; selected = Math.max(0, selected - 1); }
  else if (k === 'g') { follow = false; selected = 0; scroll = 0; }
  else if (k === 'G') { follow = false; selected = Math.max(0, n - 1); }
  else if (k === 'f') { follow = !follow; lastMtime = 0; refresh(); }
  else if (k === 'n') { runDir = newest(); lastMtime = 0; watchRun(); refresh(); }
  else if (k === '\r' || k === '\n' || k === ' ') {
    const id = state?.milestones[selected]?.id;
    if (id) { if (expanded.has(id)) expanded.delete(id); else expanded.add(id); }
  }
  draw();
});

watchRun();
refresh();
const loop = setInterval(() => { tick++; if (tick % 3 === 0) refresh(); draw(); }, 80);
draw();

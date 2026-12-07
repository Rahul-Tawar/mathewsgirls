#!/usr/bin/env bash
# mg-demo.sh — watch mathewsgirls-progress animate on a fake ticket. Touches nothing real:
# everything lives in a temp MG_ROOT that is deleted when you quit.
#   mathewsgirls-demo [all|sonya|natasha|local|stage]     default: all (Sonya → Natasha → Marya local → Marya stage)
set -euo pipefail
WHAT="${1:-all}"
case "$WHAT" in all|sonya|natasha|local|stage) ;; *) echo "usage: mathewsgirls-demo [all|sonya|natasha|local|stage]" >&2; exit 64 ;; esac
# Resolve the real script location: this file is usually run through the ~/.local/bin symlink,
# where $0's directory holds no mg-state.ts.
SELF="$0"
while [ -L "$SELF" ]; do
  LINK="$(readlink "$SELF")"
  case "$LINK" in /*) SELF="$LINK" ;; *) SELF="$(dirname "$SELF")/$LINK" ;; esac
done
HERE="$(cd "$(dirname "$SELF")" && pwd)"
S="$HERE/mg-state.ts"
PROGRESS="$HERE/mathewsgirls-progress.ts"
export MG_ROOT; MG_ROOT="$(mktemp -d /tmp/mathewsgirls-demo.XXXX)"
SIM=""
cleanup() {
  # Only signal the simulator if it was started: `kill 0` would kill this script's whole
  # process group (that is what once printed "terminated" and leaked the temp dir).
  if [ -n "$SIM" ]; then pkill -P "$SIM" 2>/dev/null || true; kill "$SIM" 2>/dev/null || true; fi
  rm -rf "$MG_ROOT"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP PIPE   # route signals through EXIT so cleanup always runs

T=DEMO-1
play() {  # $1 phase
  local phase="$1" steps gates review
  case "$phase" in
    sonya)   steps="Y0 Y1 Y2 Y3 Y4 Y5"; gates="Y2 Y3 Y5"; review="" ;;
    natasha) steps="N0 N1 N2 N3 N4 N5"; gates="";         review="N3" ;;
    local)   steps="L0 L1 L2 L3 L4 L5 L6 L7"; gates="L3"; review="L2" ;;
    stage)   steps="S0 S1 S2 S3 S4 S5"; gates="S3";       review="S2" ;;
  esac
  RUN=$(bun "$S" init "$T" "$phase" "Demo ticket — nothing real")
  for m in $steps; do
    if [[ " $gates " == *" $m "* ]]; then
      q "$m" awaiting "Your call"; sleep 4; q "$m" done "you approved"; continue
    fi
    q "$m" running "working…"; sleep 2
    if [ "$m" = "$review" ]; then
      for i in $(seq 1 12); do q finding "$( [ "$i" -le 2 ] && echo critical || ([ "$i" -le 8 ] && echo warning || echo nit))" "F$i" "demo finding number $i"; done
      q "$m" done "reviewers + validators" '{"critical":2,"warnings":6,"nits":4}'
    elif [ "$m" = N4 ]; then
      q "$m" skipped "no drift from North Star v1"
    else
      q "$m" done "done"
    fi
  done
  q finish passed "$phase finished"
}
q() { bun "$S" "$RUN" "$@" >/dev/null; }

(
  if [ "$WHAT" = all ]; then for p in sonya natasha local stage; do play "$p"; sleep 1; done; else play "$WHAT"; fi
) 2>/dev/null &   # the simulator is noise-only; job notices on Ctrl-C would garble the screen
SIM=$!
disown "$SIM"   # so bash doesn't print the job when it's killed on quit
echo "Demo starting… (q quits; try j/k, enter on a review milestone, f)"; sleep 1
bun "$PROGRESS" "$T" || true

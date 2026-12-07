#!/usr/bin/env bash
# mg-statusline — Claude Code statusLine command.
# 1. Snapshots the subscription usage fields Claude Code hands every statusline
#    (rate_limits.five_hour / seven_day, context_window, model) to
#    ~/.mathewsgirls/usage.json, so mg-budget can read them. That file is the
#    ONLY way a skill can see live quota: no env var or command exposes it.
# 2. Prints a one-line status: model · 5h % (reset) · 7d % · context.
# Read-only apart from that one file. Never prints or stores prompt content.
set -u
IN=$(cat)
DIR="${MG_ROOT:-$HOME/.mathewsgirls}"
mkdir -p "$DIR" 2>/dev/null

# Only overwrite the snapshot when this payload actually carries rate limits
# (absent before the first API response and on non-subscription auth).
if printf '%s' "$IN" | jq -e '.rate_limits' >/dev/null 2>&1; then
  TMP="$DIR/.usage.$$.json"
  printf '%s' "$IN" | jq -c --arg now "$(date +%s)" '{
      captured_at: ($now|tonumber),
      session_id, model: .model,
      rate_limits, context_window
    }' > "$TMP" 2>/dev/null && mv -f "$TMP" "$DIR/usage.json"
fi

printf '%s' "$IN" | jq -r '
  def rel($t): if $t == null then "" else
    (($t - now) / 60 | floor) as $m |
    if $m < 0 then "" elif $m < 60 then " ↻\($m)m" else " ↻\($m/60|floor)h\($m%60)m" end end;
  def pct($w): if $w == null or $w.used_percentage == null then null
    else ($w.used_percentage|floor|tostring) + "%" end;
  [ (.model.display_name // .model.id // "?"),
    ( pct(.rate_limits.five_hour) as $p | if $p then "5h \($p)\(rel(.rate_limits.five_hour.resets_at))" else empty end ),
    ( pct(.rate_limits.seven_day) as $p | if $p then "7d \($p)" else empty end ),
    ( .context_window.used_percentage // null | if . then "ctx \(floor)%" else empty end )
  ] | join(" · ")' 2>/dev/null || echo "claude"

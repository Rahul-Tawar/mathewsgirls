#!/usr/bin/env bash
# mg-size.sh — size-and-scope check for one worktree's diff (Marya L2 standing check, Natasha N3, Sonya
# estimates). Evidence and thresholds: docs/why-small-prs.md in the plugin repo.
#
#   mg-size.sh <worktree> <base> [--prd <prd.md>]
#     base: origin/<base> from the repo's entry in the profile config. Diff = <base>...HEAD (merge-base, like the PR).
#
# Counts PRODUCTION lines (added + deleted) and files. Not counted: tests (*.test.*, *.spec.*,
# __tests__/, test/, tests/, test-support/), lockfiles, generated/build output, snapshots, docs
# (*.md, docs/, .claude/), and
# files deleted outright (deleting is cheap to review — Google "Small CLs").
# Budget (soft, per PR): ≤ 400 prod LOC, ≤ 10 prod files, ≤ 2 top-level modules, one kind of change.
# Prints a summary, a `size:` line for the PR body, WARN lines, and `verdict: OK | OVER`. Exit 0 either way
# (a gate decision is the user's at L3 / Y5, not this script's). Exit 2 on bad usage.
set -euo pipefail

# Budget is overridable; the mg-size wrapper exports these from the profile's config.json → size_budget.
MAX_LOC="${MG_MAX_PROD_LOC:-400}"; MAX_FILES="${MG_MAX_PROD_FILES:-10}"; MAX_MODULES="${MG_MAX_MODULES:-2}"
die() { echo "mg-size: $*" >&2; exit 2; }
[[ $# -ge 2 ]] || die "usage: mg-size.sh <worktree> <base> [--prd <prd.md>]"
WT="$1"; BASE="$2"; shift 2; PRD=""
while [[ $# -gt 0 ]]; do case "$1" in --prd) PRD="${2:-}"; shift 2 ;; *) die "unknown arg $1" ;; esac; done
git -C "$WT" rev-parse --verify -q "$BASE" >/dev/null || die "base '$BASE' not found in $WT (git fetch first)"
[[ -z "$PRD" || -f "$PRD" ]] || die "PRD not found: $PRD"

is_test()  { [[ "$1" =~ (\.test\.|\.spec\.|(^|/)__tests__/|(^|/)tests?/|(^|/)test-support/|__snapshots__/|\.snap$) ]]; }
is_docs()  { [[ "$1" =~ (\.md$|(^|/)docs/|^\.claude/) ]]; }
is_noise() { [[ "$1" =~ (^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$|(^|/)(dist|build|coverage|\.next)/|\.generated\.|\.min\.(js|css)$ ]]; }
module_of() { # one "module" = one area a reviewer has to load into their head
  local p="$1" a b c; IFS=/ read -r a b c _ <<<"$p"
  case "$p" in
    src/modules/*/*) echo "$a/$b/$c" ;;
    apps/*/*|portals/*/*|packages/*/*|services/*/*|web/*/*) echo "$a/$b" ;;
    src/*/*) echo "src (layers)" ;;   # legacy layered layout: controllers/services/routes/dtos of one feature = one area
    */*) echo "$a" ;;
    *) echo "(root)" ;;
  esac
}

prod_loc=0; prod_files=0; test_loc=0; noise_loc=0; docs_loc=0; deleted_files=0
PROD_PATHS=""; MODS=""   # newline lists (macOS bash 3.2: no associative arrays)
deleted_set=$(git -C "$WT" diff --name-only --diff-filter=D "$BASE"...HEAD)
while IFS=$'\t' read -r add del path; do
  [[ -z "${path:-}" ]] && continue
  if [[ "$path" =~ ^(.*)\{(.*)\ =\>\ (.*)\}(.*)$ ]]; then          # rename: pre{old => new}post
    path="${BASH_REMATCH[1]}${BASH_REMATCH[3]}${BASH_REMATCH[4]}"; path="${path//\/\//\/}"
  elif [[ "$path" == *" => "* ]]; then path="${path##* => }"; fi
  [[ "$add" == "-" ]] && { add=0; del=0; }                                   # binary
  n=$((add + del))
  if is_noise "$path"; then noise_loc=$((noise_loc + n))
  elif is_test "$path"; then test_loc=$((test_loc + n))
  elif is_docs "$path"; then docs_loc=$((docs_loc + n))
  elif grep -qxF "$path" <<<"$deleted_set"; then deleted_files=$((deleted_files + 1))
  else prod_loc=$((prod_loc + n)); prod_files=$((prod_files + 1)); PROD_PATHS+="$path"$'\n'; MODS+="$(module_of "$path")"$'\n'
  fi
done < <(git -C "$WT" diff --numstat "$BASE"...HEAD)

mods=$(printf "%s" "$MODS" | sort -u | grep . || true); nmods=$(grep -c . <<<"$mods" || true)
subjects=$(git -C "$WT" log --format=%s "$BASE"..HEAD)
mixed=0
if grep -qiE '^refactor(\(|:)' <<<"$subjects" && grep -qiE '^(feat|fix)(\(|:)' <<<"$subjects"; then mixed=1; fi

echo "worktree: $WT  ($BASE...HEAD, $(grep -c . <<<"$subjects" || true) commits)"
echo "prod: ${prod_loc} LOC in ${prod_files} files · modules: ${nmods} ($(tr '\n' ' ' <<<"${mods:-none}" | sed 's/ $//'))"
echo "not counted: tests ${test_loc} LOC · lock/generated ${noise_loc} LOC · docs ${docs_loc} LOC · ${deleted_files} files deleted outright"
echo "size: prod ${prod_loc} LOC / ${prod_files} files / test ${test_loc} LOC"

over=0
(( prod_loc > MAX_LOC ))         && { echo "WARN size: ${prod_loc} prod LOC > ${MAX_LOC}"; over=1; }
(( prod_files > MAX_FILES ))     && { echo "WARN spread: ${prod_files} prod files > ${MAX_FILES}"; over=1; }
(( nmods > MAX_MODULES ))       && { echo "WARN spread: ${nmods} top-level modules > ${MAX_MODULES}"; over=1; }
(( mixed ))                      && { echo "WARN mixed: refactor commits alongside feat/fix commits — refactors go in their own slice"; over=1; }
if [[ -n "$PRD" ]]; then
  while IFS= read -r f; do
    [[ -z "$f" ]] && continue
    grep -qF "$f" "$PRD" || grep -qF "$(basename "$f")" "$PRD" || { echo "WARN scope: $f is not named in the PRD"; over=1; }
  done <<<"$PROD_PATHS"
fi
(( over )) && echo "verdict: OVER" || echo "verdict: OK"

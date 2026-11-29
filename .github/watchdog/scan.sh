#!/usr/bin/env bash
# Repo watchdog: scans every push for signs of the hidden-payload attack this
# repo was hit with in Nov 2026 (code hidden after long whitespace runs,
# obfuscated _0x… JavaScript, `node init` added to package.json scripts,
# force-pushed history) and opens an issue when it finds any.
#
# Required env: BEFORE, AFTER, REF_NAME, ACTOR, FORCED, DEFAULT_BRANCH, REPO
# Optional env: COMPARE_URL, ALERT_ASSIGNEE, DRY_RUN=1 (print instead of opening an issue)
#
# This only detects. Anyone with write access can edit or delete this file.
set -uo pipefail

ZERO=0000000000000000000000000000000000000000
EMPTY_TREE=$(git hash-object -t tree /dev/null)
high=()
review=()

# Files this scanner never content-scans (generated, binary-ish, or its own patterns).
skip_content() {
  [[ "$1" =~ (^|/)pnpm-lock\.yaml$ || "$1" =~ ^\.github/watchdog/ || "$1" =~ (^|/)\.impeccable/ ]]
}

# Config and agent files that run code or steer tools: any change needs a look.
sensitive_path() {
  [[ "$1" =~ (^|/)(\.gitignore|\.gitattributes|\.npmrc|\.yarnrc(\.yml)?|pnpm-workspace\.yaml|nest-cli\.json|app\.json|eas\.json|docker-compose\.ya?ml|Dockerfile|AGENTS\.md|CLAUDE\.md)$ \
     || "$1" =~ (^|/)[^/]+\.config\.(js|cjs|mjs|ts|cts|mts)$ \
     || "$1" =~ ^\.github/ || "$1" =~ (^|/)\.vscode/ || "$1" =~ (^|/)\.claude/ ]]
}

# --- Work out what this push changed -----------------------------------------
git fetch --quiet origin "$DEFAULT_BRANCH" 2>/dev/null || true

if [[ "$FORCED" == "true" ]]; then
  high+=("**Force-push:** history on \`$REF_NAME\` was rewritten (\`${BEFORE:0:7}\` → \`${AFTER:0:7}\`). Check that the old commits weren't replaced with modified copies.")
fi

base=""
if [[ "$BEFORE" != "$ZERO" ]]; then
  # After a force-push the old tip isn't on any branch; fetch it by SHA.
  if git cat-file -e "$BEFORE^{commit}" 2>/dev/null || git fetch --quiet origin "$BEFORE" 2>/dev/null; then
    base="$BEFORE"
  fi
fi
if [[ -z "$base" ]]; then
  # New branch: compare against where it forked from the default branch.
  base=$(git merge-base "origin/$DEFAULT_BRANCH" "$AFTER" 2>/dev/null || true)
  [[ "$base" == "$(git rev-parse "$AFTER")" ]] && base=""
fi
if [[ -z "$base" ]]; then
  base=$(git rev-parse --verify --quiet "$AFTER^" || echo "$EMPTY_TREE")
fi

mapfile -t changed < <(git diff --name-only --diff-filter=ACMR "$base" "$AFTER")
mapfile -t added < <(git diff --name-only --diff-filter=A "$base" "$AFTER")
mapfile -t binary < <(git diff --numstat "$base" "$AFTER" | awk -F'\t' '$1=="-" {print $3}')

is_binary() { local b; for b in "${binary[@]}"; do [[ "$b" == "$1" ]] && return 0; done; return 1; }

# --- Suspicious new files ------------------------------------------------------
for f in "${added[@]}"; do
  name=${f##*/}
  if [[ "$name" == "init" || "$name" =~ \.(bat|cmd|ps1|vbs|exe|scr|dll)$ ]]; then
    high+=("**Suspicious new file:** \`$f\`")
  fi
done

# --- Content of added lines ----------------------------------------------------
for f in "${changed[@]}"; do
  skip_content "$f" && continue
  is_binary "$f" && continue
  lines=$(git diff -U0 "$base" "$AFTER" -- "$f" | grep -E '^\+' | grep -vE '^\+\+\+ ' | cut -c2-)
  [[ -z "$lines" ]] && continue

  if grep -qE '[[:space:]]{80,}[^[:space:]]' <<<"$lines"; then
    high+=("**Code hidden after a long run of spaces/tabs** in \`$f\`. It sits off-screen in diff views.")
  fi
  if grep -qP '[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2066}-\x{2069}\x{FEFF}]' <<<"$lines" 2>/dev/null; then
    high+=("**Invisible or text-direction Unicode characters** in \`$f\`.")
  fi
  if grep -qE '_0x[0-9a-fA-F]{4,}' <<<"$lines"; then
    high+=("**Obfuscated JavaScript** (\`_0x…\` identifiers) in \`$f\`.")
  fi
  if [[ ! "$f" =~ \.(md|svg)$ ]] && awk 'length > 1000 { found=1 } END { exit !found }' <<<"$lines"; then
    high+=("**Line longer than 1,000 characters** in \`$f\`.")
  fi
  if grep -qE '\beval[[:space:]]*\(|new Function[[:space:]]*\(|child_process|String\.fromCharCode|\batob[[:space:]]*\(' <<<"$lines"; then
    review+=("Dynamic code execution or decoding (\`eval\`, \`new Function\`, \`child_process\`, \`fromCharCode\`, \`atob\`) in \`$f\`.")
  fi
done

# --- package.json scripts ------------------------------------------------------
for f in "${changed[@]}"; do
  [[ "$f" =~ (^|/)package\.json$ ]] || continue
  old=$(git show "$base:$f" 2>/dev/null | jq -S '.scripts // {}' 2>/dev/null || echo '{}')
  new=$(git show "$AFTER:$f" | jq -S '.scripts // {}' 2>/dev/null || echo '{}')
  [[ "$old" == "$new" ]] && continue

  hooks=$(jq -rn --argjson o "$old" --argjson n "$new" \
    '[ "preinstall","install","postinstall","prepare","prepublish","prepack" ][]
     | select(($n[.] // null) != null and ($n[.] != ($o[.] // null)))')
  if [[ -n "$hooks" ]]; then
    high+=("**Install-time script added or changed** in \`$f\`: \`$(paste -sd, - <<<"$hooks" | sed 's/,/`, `/g')\`. These run automatically on \`pnpm install\`.")
  fi

  dir=$(dirname "$f"); [[ "$dir" == "." ]] && dir=""
  for a in "${added[@]}"; do
    rel=${a#"${dir:+$dir/}"}
    [[ "$rel" == "$a" && -n "$dir" ]] && continue
    if jq -e --arg r "$rel" '[.[]] | any(test("(^|[ ;&|(])(node|bash|sh|bun|deno|tsx|npx)[[:space:]]+(\\./)?" + ($r | gsub("[.]"; "\\.")) + "([[:space:];&|)]|$)"))' <<<"$new" >/dev/null; then
      high+=("**A script in \`$f\` now runs \`$rel\`, a file added in this same push.**")
    fi
  done
  review+=("\`scripts\` changed in \`$f\`.")
done

# --- Sensitive config files ----------------------------------------------------
for f in "${changed[@]}"; do
  sensitive_path "$f" && review+=("Config or agent file changed: \`$f\`")
done
while IFS= read -r f; do
  [[ -n "$f" ]] && sensitive_path "$f" && review+=("Config or agent file deleted: \`$f\`")
done < <(git diff --name-only --diff-filter=D "$base" "$AFTER")

# --- Report --------------------------------------------------------------------
if (( ${#high[@]} == 0 && ${#review[@]} == 0 )); then
  echo "Watchdog: nothing suspicious in ${base:0:7}..${AFTER:0:7} on $REF_NAME."
  exit 0
fi

level="review"; (( ${#high[@]} )) && level="high"
body=$(mktemp)
{
  if [[ "$level" == "high" ]]; then
    echo "## ⚠️ Possible malicious push"
    echo
    echo "**Do not pull, check out, install, or run this branch** until someone has reviewed the changes below."
  else
    echo "## Push needs a review"
    echo
    echo "Nothing matched known malware patterns, but this push changed files that run code or steer tools."
  fi
  echo
  echo "| | |"
  echo "|---|---|"
  echo "| Branch | \`$REF_NAME\` |"
  echo "| Pushed by | @$ACTOR |"
  echo "| Commits | \`${base:0:7}\` → \`${AFTER:0:7}\` |"
  [[ -n "${COMPARE_URL:-}" ]] && echo "| Diff | $COMPARE_URL |"
  echo
  if (( ${#high[@]} )); then
    echo "### High risk"; printf -- '- %s\n' "${high[@]}"; echo
  fi
  if (( ${#review[@]} )); then
    echo "### Check these"; printf -- '- %s\n' "${review[@]}"; echo
  fi
  echo "### How to check"
  echo "- Open the diff and scroll right on every long or whitespace-padded line: a horizontal scrollbar on a short-looking line is a red flag."
  echo "- Run \`git diff ${base:0:7} ${AFTER:0:7} | awk 'length > 300'\` locally to show hidden content."
  echo "- If it's malicious: reset the branch to the last clean commit, remove the pusher's access, and tell them their machine is likely infected."
} >"$body"

cat "$body"
[[ -n "${GITHUB_STEP_SUMMARY:-}" ]] && cat "$body" >>"$GITHUB_STEP_SUMMARY"

if [[ "${DRY_RUN:-}" != "1" ]]; then
  if [[ "$level" == "high" ]]; then
    title="⚠️ Watchdog: possible malicious push to $REF_NAME by $ACTOR"
    label="watchdog: high risk"; color="B60205"
  else
    title="Watchdog: review push to $REF_NAME by $ACTOR"
    label="watchdog: review"; color="FBCA04"
  fi
  gh label create "$label" --repo "$REPO" --color "$color" --force >/dev/null
  args=(--repo "$REPO" --title "$title" --body-file "$body" --label "$label")
  [[ -n "${ALERT_ASSIGNEE:-}" ]] && args+=(--assignee "$ALERT_ASSIGNEE")
  gh issue create "${args[@]}"
fi

# Fail the run on high-risk findings so it shows red in the Actions tab.
[[ "$level" == "high" ]] && exit 1
exit 0

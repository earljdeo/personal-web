# Test double for the Vercel CLI, used by tests/int/ci-config.int.spec.ts to run the deploy
# workflow's build step without network access. Load it with `source` before a step's script:
# the `vercel` function then replaces the real command in that shell.
#
# Every call's arguments are recorded in $FAKE_VERCEL/argv.
#
# What it prints comes from files in $FAKE_VERCEL, split the way the real CLI splits it:
# `stdout` (only the deployment URL), `stderr` (progress and Vercel's remote build log) and
# `exit` (the exit status, 0 when there is no file).
vercel() {
  printf '%s\n' "$*" >> "$FAKE_VERCEL/argv"
  if [ -f "$FAKE_VERCEL/stderr" ]; then
    cat "$FAKE_VERCEL/stderr" >&2
  fi
  if [ -f "$FAKE_VERCEL/stdout" ]; then
    cat "$FAKE_VERCEL/stdout"
  fi
  return "$(cat "$FAKE_VERCEL/exit" 2> /dev/null || echo 0)"
}

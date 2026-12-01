# Test double for curl, used by tests/int/ci-config.int.spec.ts to run the deploy workflow's
# steps without network access. Load it with `source` before a step's script: the `curl`
# function then replaces the real command in that shell.
#
# Every call is recorded in $FAKE_API: `calls` (method and URL), `argv` (all arguments) and
# `headers` (what an API call sent on stdin with --header @-).
#
# Answers come from files in $FAKE_API. The file name is the method and the URL without its
# scheme and query, with "/" replaced by "_", such as GET_api.vercel.com_v9_projects_prj_x.
# `<name>.<n>` answers the n-th call, and `<name>` answers any call without a numbered file.
# The first line of a file is the HTTP status; the rest is the body.
#
# Like curl with --fail or --fail-with-body, it exits with 22 on an HTTP error, and only
# --fail-with-body still prints the body. With --write-out it prints the status instead.
curl() {
  local method=GET url='' write_out='' fail='' name count file status body
  printf '%s\n' "$*" >> "$FAKE_API/argv"
  while [ $# -gt 0 ]; do
    case "$1" in
      --request) method="$2"; shift ;;
      --write-out) write_out="$2"; shift ;;
      --fail | --fail-with-body) fail="$1" ;;
      https://*) url="$1" ;;
    esac
    shift
  done
  if [[ "$url" == https://api.vercel.com/* ]]; then
    cat >> "$FAKE_API/headers"
  fi
  printf '%s %s\n' "$method" "${url#https://}" >> "$FAKE_API/calls"

  name="${url#https://}"
  name="${name%%\?*}"
  name="${method}_${name//\//_}"
  count=$(( $(cat "$FAKE_API/count_$name" 2> /dev/null || echo 0) + 1 ))
  echo "$count" > "$FAKE_API/count_$name"
  file="$FAKE_API/$name.$count"
  [ -f "$file" ] || file="$FAKE_API/$name"
  if [ -f "$file" ]; then
    status="$(head -n 1 "$file")"
    body="$(tail -n +2 "$file")"
  else
    status=404
    body='{"error":{"code":"not_found","message":"The fake API has no answer for this."}}'
  fi

  if [ -n "$write_out" ]; then
    printf '%s' "$status"
  elif [ "$status" -lt 400 ] || [ "$fail" = --fail-with-body ]; then
    printf '%s' "$body"
  fi
  if [ "$status" -ge 400 ] && [ -n "$fail" ]; then
    echo "curl: (22) The requested URL returned error: $status" >&2
    return 22
  fi
}

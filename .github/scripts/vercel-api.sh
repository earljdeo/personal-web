# Shell helpers for the production deploy workflow. Steps load them with `source`.
#
# Why not `vercel promote`: the Vercel CLI first looks up the signed-in user (GET /v2/user).
# The deploy token is scoped to this one project, and Vercel answers that user-level request
# with "User not found" (404), so the CLI stops before it promotes anything. These helpers
# call only project and deployment endpoints of the REST API, which that token can use.
#
# The token comes from the VERCEL_TOKEN environment variable, which "Prepare the Vercel token"
# cleans and masks. It reaches curl through stdin, so it is never part of a command line and
# is never printed.

# vercel_api METHOD PATH [JSON_BODY]
# Calls https://api.vercel.com<PATH> and prints the response body. When the request fails,
# it prints Vercel's error message as a GitHub error and returns non-zero.
vercel_api() {
  local method="$1" path="$2" body="${3-}" response
  local args=(--silent --show-error --fail-with-body --max-time 30 --request "$method" --header @-)
  if [ -n "$body" ]; then
    args+=(--header 'Content-Type: application/json' --data "$body")
  else
    # Only reads are retried (after a network error, a 429 or a 5xx). A write is sent once.
    args+=(--retry 3 --retry-delay 2)
  fi
  if ! response="$(printf 'Authorization: Bearer %s\n' "$VERCEL_TOKEN" |
    curl "${args[@]}" "https://api.vercel.com${path}")"; then
    echo "::error::Vercel API ${method} ${path%%\?*} failed: ${response:-no response}" >&2
    return 1
  fi
  printf '%s\n' "$response"
}

# json_get FIELD
# Prints one field of the JSON on stdin, such as `id` or `lastAliasRequest.jobStatus`.
# `*` steps into every item of an array (`aliases.*.alias`), one value per line.
# A missing field prints nothing. Node.js is already installed in the deploy job.
json_get() {
  node -e '
    const read = (value, keys) => {
      if (keys.length === 0) return value == null ? [] : [value]
      const [key, ...rest] = keys
      if (key === "*") return Array.isArray(value) ? value.flatMap((item) => read(item, rest)) : []
      return read(value?.[key], rest)
    }
    let text = ""
    process.stdin.on("data", (chunk) => (text += chunk))
    process.stdin.on("end", () => {
      process.stdout.write(read(JSON.parse(text), process.argv[1].split(".")).join("\n"))
    })
  ' "$1"
}

# url_host URL
# Prints the host name of a URL: https://example.vercel.app/path -> example.vercel.app
url_host() {
  local host="${1#*://}"
  printf '%s\n' "${host%%/*}"
}

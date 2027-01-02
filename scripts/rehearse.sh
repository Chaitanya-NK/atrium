#!/usr/bin/env bash
# Rehearses this commit's migrations on a throwaway copy of the production database, then
# deletes the copy. The shared Jenkins runs it (Atrium → Rehearse migrations, which Production
# runs before Approve), with:
#   NEON_API_KEY     a Neon API key for Atrium's project only
#   NEON_PROJECT_ID  Atrium's Neon project
#   DATABASE_URL     the production owner's connection string. The copy has the same roles, so
#                    only the role, the database and the options are taken from it: this script
#                    never connects to production.
#   REHEARSAL_NAME   the copy's name, such as rehearsal-12
#   COMMIT           the commit being rehearsed (checked out here)
#   SUMMARY          a file for one line about the result
# It makes the copy (a Neon branch of the default branch, with a compute of its own, which
# deletes itself after 2 hours if this script can't), runs scripts/migrate.ts on it twice (the
# second run must apply nothing), and deletes it. The log shows migration names and timings,
# never the connection string or any data.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${NEON_API_KEY:?the Jenkins credential neon is missing}" "${NEON_PROJECT_ID:?}" "${DATABASE_URL:?the Jenkins credential atrium-database is missing}"
api="${NEON_API:-https://console.neon.tech/api/v2}/projects/$NEON_PROJECT_ID"
name="${REHEARSAL_NAME:-rehearsal-$(date +%s)}"
short="${COMMIT:-$(git rev-parse HEAD)}"
short="${short:0:7}"
summary="${SUMMARY:-/dev/null}"
scratch="$(mktemp -d)"
branch=""
doing="making the copy"

# One Neon API call. The key goes to curl on stdin, never on its command line. Prints the body.
neon() { # method, path, then more curl options
  local method="$1" path="$2" status
  shift 2
  status="$(printf 'header = "Authorization: Bearer %s"\n' "$NEON_API_KEY" |
    curl --config - --silent --max-time 60 --request "$method" --output "$scratch/neon.json" \
      --write-out '%{http_code}' --header 'Accept: application/json' "$@" "$api$path")" || true
  if [[ "$status" != 2* ]]; then
    echo "Neon answered HTTP ${status:-000} to $method $path: $(jq -r '.message // empty' "$scratch/neon.json" 2>/dev/null || true)" >&2
    return 1
  fi
  cat "$scratch/neon.json"
}

finish() {
  local code=$?
  if [ -n "$branch" ]; then
    if neon DELETE "/branches/$branch" >/dev/null; then
      echo "Deleted the copy ($branch)."
    else
      echo "Couldn't delete the copy $branch: it deletes itself within 2 hours." >&2
    fi
  fi
  if [ "$code" -ne 0 ]; then
    echo "Rehearsal of $short failed while $doing." | tee "$summary"
  fi
  rm -rf "$scratch"
}
trap finish EXIT

# A part of the production connection string, or the string with another host and password.
# Node parses it, so a password with any characters stays intact.
url_part() { # username, pathname or search
  PART="$1" node -e 'const u = new URL(process.env.DATABASE_URL); const v = u[process.env.PART];
    process.stdout.write(decodeURIComponent(process.env.PART === "pathname" ? v.slice(1) : v))'
}
copy_url() { # host, password
  HOST="$1" PASSWORD="$2" node -e 'const u = new URL(process.env.DATABASE_URL);
    u.host = process.env.HOST; u.password = encodeURIComponent(process.env.PASSWORD);
    process.stdout.write(u.toString())'
}
role="$(url_part username)"
database="$(url_part pathname)"

echo "== Copy production (Neon branch $name, as $role, database $database)"
expires="$(date -u -d '+2 hours' +%Y-%m-%dT%H:%M:%SZ)"
neon POST /branches --header 'Content-Type: application/json' --data "$(jq -n --arg name "$name" \
  --arg expires "$expires" '{branch: {name: $name, expires_at: $expires}, endpoints: [{type: "read_write"}]}')" \
  >"$scratch/branch.json"
branch="$(jq -r '.branch.id' "$scratch/branch.json")"
host="$(jq -r '.endpoints[0].host' "$scratch/branch.json")"
echo "Made $branch on $host; it deletes itself at $expires if this script can't."

# A protected production branch gives its copies new passwords: Neon tells the copy's. If the key
# may not read it, production's is the copy's too (the branch isn't protected).
password="$(url_part password)"
if neon GET "/branches/$branch/roles/$role/reveal_password" >"$scratch/password.json" 2>"$scratch/password.err"; then
  password="$(jq -r '.password' "$scratch/password.json")"
  echo "The copy's password: from Neon."
else
  echo "The copy's password: production's ($(cat "$scratch/password.err"))."
fi
url="$(copy_url "$host" "$password")"

doing="getting the dependencies"
npm ci --no-audit --no-fund --loglevel=error

doing="waiting for the copy to start"
ready=0
for _ in $(seq 40); do
  # shellcheck disable=SC2016 # JavaScript, not shell
  if URL="$url" node --input-type=module -e 'import postgres from "postgres";
    const sql = postgres(process.env.URL, { max: 1, connect_timeout: 10, onnotice: () => {} });
    try { await sql`select 1` } finally { await sql.end() }' 2>/dev/null; then
    ready=1
    break
  fi
  sleep 3
done
[ "$ready" = 1 ] || { echo "The copy didn't accept connections within 2 minutes." >&2 && exit 1; }

migrate() { # log file
  ATRIUM_MIGRATE_DATABASE_URL="$url" npx tsx --conditions=react-server scripts/migrate.ts | tee "$1"
}

echo "== Migrate the copy, as Production will"
doing="migrating the copy"
started="$(date +%s)"
migrate "$scratch/first.log"
took=$(($(date +%s) - started))
mapfile -t applied < <(sed -n 's/^applied //p' "$scratch/first.log")

echo "== Migrate it again: it must apply nothing"
doing="migrating the copy a second time"
migrate "$scratch/second.log"
if grep -q '^applied ' "$scratch/second.log"; then
  echo "The second run applied migrations again: $(sed -n 's/^applied //p' "$scratch/second.log" | paste -sd ' ')" >&2
  exit 1
fi

doing="deleting the copy"
if [ "${#applied[@]}" -eq 0 ]; then
  line="Rehearsed $short on a copy of production: no new migrations, functions reload cleanly (${took}s)"
else
  line="Rehearsed $short on a copy of production: ${#applied[@]} migration(s) in ${took}s (${applied[*]}), second run clean"
fi
echo
echo "$line" | tee "$summary"

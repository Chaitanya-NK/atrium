#!/usr/bin/env bash
# The production steps that the shared Jenkins runs (see Jenkinsfile). Each gets its secret from
# a Jenkins credential, in its environment:
#   release.sh migrate          migrations on the production database   (ATRIUM_DATABASE_URL)
#   release.sh deploy VERSION   build VERSION on Vercel, then make it live (VERCEL_TOKEN)
#   release.sh back VERSION     if VERSION is live, put the deployment before it back (VERCEL_TOKEN)
# Jenkins also sets COMMIT and RELEASE_BUILD: the deployment shows them on /api/health.
set -euo pipefail
cd "$(dirname "$0")/.."
team=chaitanyanks-projects # Vercel team and project: infra/envs/prod/variables.tf
project=atrium
site=atrium.chaitanya-nk.com

version() {
  if [[ ! "${1:-}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "A version looks like v0.1.0, not like \"${1:-}\"." >&2
    return 1
  fi
}

# The Vercel CLI for this project. It reads the token from VERCEL_TOKEN, never from its
# command line, where other processes could see it.
vc() { # command, then its options
  : "${VERCEL_TOKEN:?the Jenkins credential vercel is missing}"
  local command="$1"
  shift
  vercel "$command" --scope "$team" --no-color "$@"
}

# The version that the live site runs, or nothing.
live_version() {
  curl --silent --max-time 15 "https://$site/api/health" | jq -r '.version // empty' 2>/dev/null || true
}

case "${1:-}" in
  migrate)
    : "${ATRIUM_DATABASE_URL:?the Jenkins credential atrium-database is missing}"
    [ -d node_modules ] || npm ci --no-audit --no-fund
    ATRIUM_MIGRATE_DATABASE_URL="$ATRIUM_DATABASE_URL" npx tsx --conditions=react-server scripts/migrate.ts
    ;;
  deploy)
    version "${2:-}"
    args=(--env "ATRIUM_VERSION=$2" --meta "version=$2")
    if [ -n "${COMMIT:-}" ]; then args+=(--env "ATRIUM_COMMIT=$COMMIT" --meta "commit=$COMMIT"); fi
    if [ -n "${RELEASE_BUILD:-}" ]; then args+=(--env "ATRIUM_RELEASE_BUILD=$RELEASE_BUILD"); fi
    # A production build that doesn't take the domain yet: if the build fails, nothing changes.
    out="$(vc deploy --project "$project" --prod --skip-domain --yes "${args[@]}")"
    # stdout is the deployment's address, or a JSON document in non-interactive mode.
    if [[ "$out" == \{* ]]; then
      url="$(jq -r '.url // .deployment.url // empty' <<<"$out")"
    else
      url="$(tail -n 1 <<<"$out")"
    fi
    [[ "$url" == http* ]] || url="https://$url"
    echo "Built $2: $url"
    # Promoting also turns automatic domains back on after an earlier rollback.
    vc promote "$url" --yes --timeout 5m
    echo "$2 is live on https://$site"
    ;;
  back)
    version "${2:-}"
    live="$(live_version)"
    if [ "$live" != "$2" ]; then
      echo "The site runs ${live:-an unknown version}, not $2, so there is nothing to put back."
      exit 0
    fi
    vc rollback --yes --timeout 5m
    echo "Put back the deployment before $2. The next deploy makes its version live again."
    ;;
  *) sed -n '2,7s/^# \{0,1\}//p' "$0" && exit 1 ;;
esac

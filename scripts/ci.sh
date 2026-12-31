#!/usr/bin/env bash
# Every check that a commit must pass. The shared Jenkins runs them (see Jenkinsfile), and so
# can you, with Docker running:
#   ci.sh prepare           get the dependencies
#   ci.sh web               format, lint, types, unit tests
#   ci.sh database          a throwaway Postgres: migrations, roles, demo seed, permission
#                           tests, then the production build (it may read the database)
#   ci.sh files             shell scripts and Terraform (format, validate)
#   ci.sh secrets           is there a secret anywhere in the Git history?
#   ci.sh vulnerabilities   known problems in production dependencies
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p reports
export NEXT_TELEMETRY_DISABLED=1 CI=true

# Builds run in a Docker engine of their own (CI_DOCKER_HOST); on your machine it's localhost.
db_host="${CI_DOCKER_HOST:-localhost}"
db_port="${CI_DB_PORT:-55433}"
container=atrium-ci-postgres

# The settings of a throwaway database that exists only for this run: not real secrets.
ci_env() {
  export ATRIUM_SECRET_SOURCE=env \
    DATABASE_URL="postgres://atrium:atrium@$db_host:$db_port/atrium" \
    APP_DATABASE_URL="postgres://atrium_app:atrium_app@$db_host:$db_port/atrium" \
    ATRIUM_SECRET_ID=ci-unused \
    ATRIUM_AWS_REGION=ap-south-1 \
    ATRIUM_S3_BUCKET=ci-unused \
    ATRIUM_APP_URL=http://localhost:3000 \
    ATRIUM_EMAIL_TRANSPORT=log
}

# psql inside the database's container, so the build machine needs no Postgres client.
psql_file() {
  docker exec -i "$container" psql --quiet --username atrium --dbname atrium -v ON_ERROR_STOP=1 -f - <"$1"
}

database() {
  # shellcheck disable=SC2064 # the name is known now
  trap "docker rm --force --volumes $container >/dev/null 2>&1 || true" EXIT
  docker rm --force --volumes "$container" >/dev/null 2>&1 || true
  docker run --detach --name "$container" --publish "$db_port:5432" \
    --env POSTGRES_USER=atrium --env POSTGRES_PASSWORD=atrium --env POSTGRES_DB=atrium \
    postgres:17 >/dev/null
  # While it sets itself up, it answers on its socket but not on its port.
  local ready=0
  for _ in $(seq 60); do
    if docker exec "$container" pg_isready --quiet --host 127.0.0.1 --username atrium; then
      ready=1
      break
    fi
    sleep 1
  done
  [ "$ready" = 1 ] || { echo "Postgres did not start." >&2 && return 1; }

  ci_env
  NODE_ENV='test' npx tsx --conditions=react-server scripts/migrate.ts
  psql_file db/seeds/dev_roles.sql
  psql_file db/seeds/demo.sql
  npx vitest run --project db --reporter=default --reporter=junit --outputFile.junit=reports/db.xml
  npm run build
}

case "${1:-}" in
  prepare)
    node --version
    docker version --format 'Docker {{.Server.Version}}' # better now than after ten minutes
    npm ci --no-audit --no-fund
    ;;
  web)
    ci_env
    npm run format:check
    npm run lint
    npm run typecheck
    npx vitest run --project unit --reporter=default --reporter=junit --outputFile.junit=reports/unit.xml
    ;;
  database) database ;;
  files)
    git ls-files -z '*.sh' | xargs -0 --no-run-if-empty shellcheck -x
    for stack in bootstrap global envs/dev envs/prod; do
      echo "Terraform: infra/$stack"
      terraform -chdir="infra/$stack" fmt -check -diff
      # No backend: CI has no AWS login. A readonly lock file fails if it doesn't match.
      terraform -chdir="infra/$stack" init -backend=false -input=false -lockfile=readonly >/dev/null
      terraform -chdir="infra/$stack" validate
    done
    ;;
  secrets) gitleaks git --redact --verbose . ;;
  vulnerabilities) npm audit --omit=dev --audit-level=high ;;
  *) sed -n '2,10s/^# \{0,1\}//p' "$0" && exit 1 ;;
esac

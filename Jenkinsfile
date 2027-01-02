// Checked and deployed by the shared Jenkins: github.com/Chaitanya-NK/jenkins-shared-library
// CI runs these checks for every commit on every branch (scripts/ci.sh). Production runs them
// on main, rehearses the migrations on a copy of the production database (the job Rehearse
// migrations, scripts/rehearse.sh), waits for your approval, migrates the database, deploys to
// Vercel, smoke-tests the live site and publishes a GitHub Release (scripts/release.sh,
// scripts/smoke.sh). Vercel no longer deploys on its own (vercel.json).
@Library('pipelines') _

standardPipeline(
  site: 'atrium.chaitanya-nk.com',
  checks: [
    [name: 'Get dependencies', run: 'scripts/ci.sh prepare'],
    [parallel: [
      'Format, lint, types, unit tests': 'scripts/ci.sh web',
      'Scripts and Terraform': 'scripts/ci.sh files',
      'Secrets in the history': 'scripts/ci.sh secrets',
      'Known vulnerabilities': 'scripts/ci.sh vulnerabilities',
    ]],
    [name: 'Database, permissions and build', run: 'scripts/ci.sh database'],
  ],
  ciTimeoutMinutes: 30,
  // Vercel runs it: no server, no images. Jenkins credentials become these variables.
  server: false,
  publish: null,
  secrets: [VERCEL_TOKEN: 'vercel', ATRIUM_DATABASE_URL: 'atrium-database'],
  migrate: 'scripts/release.sh migrate',
  // Before Approve: the job in Atrium's folder runs scripts/rehearse.sh on a Neon copy.
  rehearse: 'rehearse',
  deploy: 'scripts/release.sh deploy "$VERSION"',
  rollback: 'scripts/release.sh back "$VERSION"',
)

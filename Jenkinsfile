// Checked (and, from Step 54B, deployed) by the shared Jenkins:
// github.com/Chaitanya-NK/jenkins-shared-library. CI runs these checks for every commit on
// every branch; see scripts/ci.sh for what each one does.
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
)

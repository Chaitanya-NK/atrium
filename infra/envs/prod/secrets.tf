# The app's prod secrets (Neon database URLs, Google OAuth).
#
# Terraform manages the secret, never its value: anything Terraform sets ends up in
# its state file in plain text. The value is set at deploy time with put-secret-value.

resource "aws_secretsmanager_secret" "app" {
  name        = "atrium/prod"
  description = "Atrium production: database URLs and Google OAuth keys."

  lifecycle {
    prevent_destroy = true
  }
}
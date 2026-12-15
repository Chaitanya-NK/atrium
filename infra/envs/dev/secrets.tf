# The app's dev secrets (database URLs, Google OAuth). Created by hand in Step 23.
#
# Terraform manages the secret, never its value: anything Terraform sets ends up in
# its state file in plain text. Values are set with:
#   aws-atrium secretsmanager put-secret-value --secret-id atrium/dev --secret-string file://...

resource "aws_secretsmanager_secret" "app" {
  name = "atrium/dev"

  lifecycle {
    prevent_destroy = true
  }
}
provider "aws" {
  region              = var.region
  allowed_account_ids = [var.account_id]

  # Every resource gets these tags, so the console shows what Terraform owns.
  default_tags {
    tags = {
      Project   = "atrium"
      ManagedBy = "terraform"
      Env       = "prod"
    }
  }
}
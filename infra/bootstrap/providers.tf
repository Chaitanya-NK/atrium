provider "aws" {
  region = var.region

  # Safety net: if the wrong credentials are ever active (say, the office account),
  # Terraform stops before touching anything.
  allowed_account_ids = [var.account_id]

  # Every resource gets these tags, so the console shows what Terraform owns.
  default_tags {
    tags = {
      Project   = "atrium"
      ManagedBy = "terraform"
      Stack     = "bootstrap"
    }
  }
}
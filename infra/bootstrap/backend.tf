# Where this stack's own state lives: in the bucket it created.
# Backend settings can't use variables, so the values are written out here.
terraform {
  backend "s3" {
    bucket       = "atrium-tfstate-chaitanya-nk"
    key          = "bootstrap/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
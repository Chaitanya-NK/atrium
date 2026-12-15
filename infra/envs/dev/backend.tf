# The dev stack's state: same bucket as bootstrap, its own key.
terraform {
  backend "s3" {
    bucket       = "atrium-tfstate-chaitanya-nk"
    key          = "envs/dev/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
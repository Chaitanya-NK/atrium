# Account-wide pieces shared by every environment: email domain and sign-in.
terraform {
  backend "s3" {
    bucket       = "atrium-tfstate-chaitanya-nk"
    key          = "global/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
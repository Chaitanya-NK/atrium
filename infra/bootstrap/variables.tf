variable "region" {
  description = "Where Atrium lives."
  type        = string
  default     = "ap-south-1"
}

variable "account_id" {
  description = "Atrium's AWS account. Terraform refuses to run against any other."
  type        = string
  default     = "940482445599"
}

variable "state_bucket_name" {
  description = "Holds the Terraform state of every Atrium stack."
  type        = string
  default     = "atrium-tfstate-chaitanya-nk"
}
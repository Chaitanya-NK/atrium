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

variable "uploads_bucket_name" {
  description = "Photos for moments and profiles."
  type        = string
  default     = "atrium-dev-chaitanya-nk"
}

variable "app_origins" {
  description = "Where the app runs. Browsers upload straight to S3 from these origins."
  type        = list(string)
  default     = ["http://localhost:3000"]
}
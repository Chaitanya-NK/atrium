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
  description = "Photos for moments and profiles, in production."
  type        = string
  default     = "atrium-prod-chaitanya-nk"
}

variable "app_origins" {
  description = "Where the live app runs. Browsers upload straight to S3 from these origins."
  type        = list(string)
  default     = ["https://atrium.chaitanya-nk.com"]
}

variable "email_domain" {
  description = "The SES domain identity the app sends from (created in the global stack)."
  type        = string
  default     = "chaitanya-nk.com"
}

variable "app_sender" {
  description = "The only From address the app may send as."
  type        = string
  default     = "atrium@chaitanya-nk.com"
}

variable "vercel_team_slug" {
  description = "Vercel team the app deploys under (the part after vercel.com/)."
  type        = string
  default     = "chaitanyanks-projects"
}

variable "vercel_project" {
  description = "The one Vercel project allowed to use the prod role."
  type        = string
  default     = "atrium"
}
variable "region" {
  description = "Where Atrium lives. SES identities are per region."
  type        = string
  default     = "ap-south-1"
}

variable "account_id" {
  description = "Atrium's AWS account. Terraform refuses to run against any other."
  type        = string
  default     = "940482445599"
}

variable "domain" {
  description = "The domain Atrium sends email from. DNS stays at GoDaddy."
  type        = string
  default     = "chaitanya-nk.com"
}

variable "mail_from_subdomain" {
  description = "Bounce handling (MAIL FROM) lives on this subdomain of var.domain."
  type        = string
  default     = "mail"
}

variable "test_inbox" {
  description = "Verified for sending tests while SES was in sandbox."
  type        = string
  default     = "chaitanya.nk2002@gmail.com"
}

variable "app_sender" {
  description = "The only From address the app may send as."
  type        = string
  default     = "atrium@chaitanya-nk.com"
}

variable "sso_user_name" {
  description = "Your Identity Center user."
  type        = string
  default     = "chaitanya"
}
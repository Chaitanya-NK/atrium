output "godaddy_dns_records" {
  description = "Every DNS record SES needs. Add any that are missing at GoDaddy."
  value       = local.godaddy_dns_records
}

output "sso_start_url" {
  description = "Where you sign in."
  value       = "https://${local.identity_store_id}.awsapps.com/start"
}
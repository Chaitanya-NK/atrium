output "uploads_bucket" {
  description = "Goes into ATRIUM_S3_BUCKET."
  value       = aws_s3_bucket.uploads.bucket
}

output "app_secret" {
  description = "Goes into ATRIUM_SECRET_ID."
  value       = aws_secretsmanager_secret.app.name
}
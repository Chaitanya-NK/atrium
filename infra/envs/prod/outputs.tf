output "uploads_bucket" {
  description = "Goes into Vercel as ATRIUM_S3_BUCKET."
  value       = aws_s3_bucket.uploads.bucket
}

output "app_secret" {
  description = "Goes into Vercel as ATRIUM_SECRET_ID."
  value       = aws_secretsmanager_secret.app.name
}

output "app_role_arn" {
  description = "Goes into Vercel as AWS_ROLE_ARN: the role the app assumes."
  value       = aws_iam_role.app.arn
}
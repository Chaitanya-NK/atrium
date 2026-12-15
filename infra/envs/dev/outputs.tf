output "uploads_bucket" {
  description = "Goes into ATRIUM_S3_BUCKET."
  value       = aws_s3_bucket.uploads.bucket
}
# The prod uploads bucket: photos for moments and profiles. Same setup as dev.

resource "aws_s3_bucket" "uploads" {
  bucket = var.uploads_bucket_name

  # Real people's photos: a plan that would delete the bucket fails instead.
  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_ownership_controls" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Nothing is public: the app hands out short-lived signed links instead.
resource "aws_s3_bucket_public_access_block" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled       = true
    blocked_encryption_types = ["SSE-C"]
  }
}

# The browser uploads straight to S3 with a presigned POST, and reads the ETag back.
resource "aws_s3_bucket_cors_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST"]
    allowed_origins = var.app_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

# No versioning, as in dev: the uploads cleanup job deletes files on purpose.
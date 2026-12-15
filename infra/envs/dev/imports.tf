# "These already exist: adopt them instead of creating new ones."
# For every S3 bucket setting, the import ID is simply the bucket name.

import {
  to = aws_s3_bucket.uploads
  id = "atrium-dev-chaitanya-nk"
}

import {
  to = aws_s3_bucket_ownership_controls.uploads
  id = "atrium-dev-chaitanya-nk"
}

import {
  to = aws_s3_bucket_public_access_block.uploads
  id = "atrium-dev-chaitanya-nk"
}

import {
  to = aws_s3_bucket_server_side_encryption_configuration.uploads
  id = "atrium-dev-chaitanya-nk"
}

import {
  to = aws_s3_bucket_cors_configuration.uploads
  id = "atrium-dev-chaitanya-nk"
}
# How the live app reaches AWS: Vercel's OIDC tokens, swapped for short-lived role
# credentials. No access keys exist anywhere.

locals {
  vercel_issuer   = "oidc.vercel.com/${var.vercel_team_slug}"
  vercel_audience = "https://vercel.com/${var.vercel_team_slug}"
  # Only production deployments of this one project. Previews get nothing.
  vercel_subject = "owner:${var.vercel_team_slug}:project:${var.vercel_project}:environment:production"
}

# AWS learns to trust tokens Vercel signs for this team.
resource "aws_iam_openid_connect_provider" "vercel" {
  url            = "https://${local.vercel_issuer}"
  client_id_list = [local.vercel_audience]
}

data "aws_iam_policy_document" "app_trust" {
  statement {
    sid     = "VercelProductionOnly"
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.vercel.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "${local.vercel_issuer}:aud"
      values   = [local.vercel_audience]
    }

    condition {
      test     = "StringEquals"
      variable = "${local.vercel_issuer}:sub"
      values   = [local.vercel_subject]
    }
  }
}

resource "aws_iam_role" "app" {
  name                 = "atrium-prod-app"
  description          = "The live Atrium app on Vercel. Production deployments only."
  assume_role_policy   = data.aws_iam_policy_document.app_trust.json
  max_session_duration = 3600
}

# Exactly what the app does, on prod resources only. Same shape as AtriumDev.
data "aws_iam_policy_document" "app" {
  statement {
    sid       = "ReadProdSecret"
    actions   = ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"]
    resources = [aws_secretsmanager_secret.app.arn]
  }

  statement {
    sid       = "ProdBucketObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.uploads.arn}/*"]
  }

  statement {
    sid       = "ProdBucketList"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.uploads.arn]
  }

  statement {
    sid       = "SendEmail"
    actions   = ["ses:SendEmail"]
    resources = ["arn:aws:ses:${var.region}:${var.account_id}:identity/${var.email_domain}"]

    condition {
      test     = "StringEquals"
      variable = "ses:FromAddress"
      values   = [var.app_sender]
    }
  }
}

resource "aws_iam_role_policy" "app" {
  name   = "atrium-prod-app"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.app.json
}
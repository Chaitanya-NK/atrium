# Sign-in: who can do what in the AWS account, through IAM Identity Center.

data "aws_ssoadmin_instances" "this" {}

locals {
  sso_instance_arn  = tolist(data.aws_ssoadmin_instances.this.arns)[0]
  identity_store_id = tolist(data.aws_ssoadmin_instances.this.identity_store_ids)[0]
}

data "aws_identitystore_user" "me" {
  identity_store_id = local.identity_store_id

  alternate_identifier {
    unique_attribute {
      attribute_path  = "UserName"
      attribute_value = var.sso_user_name
    }
  }
}

# ---- AtriumDev: what the app needs while you run it locally, nothing more ----

resource "aws_ssoadmin_permission_set" "dev" {
  name             = "AtriumDev"
  instance_arn     = local.sso_instance_arn
  session_duration = "PT8H"
}

# Written exactly as it was set up by hand, so the import changes nothing.
# T6 replaces the literal names with references to the resources themselves.
data "aws_iam_policy_document" "dev" {
  statement {
    sid       = "ReadDevSecret"
    actions   = ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"]
    resources = ["arn:aws:secretsmanager:${var.region}:*:secret:atrium/dev-*"]
  }

  statement {
    sid       = "DevBucketObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["arn:aws:s3:::atrium-dev-chaitanya-nk/*"]
  }

  statement {
    sid       = "DevBucketList"
    actions   = ["s3:ListBucket"]
    resources = ["arn:aws:s3:::atrium-dev-chaitanya-nk"]
  }

  statement {
    sid       = "SendEmail"
    actions   = ["ses:SendEmail"]
    resources = ["arn:aws:ses:${var.region}:${var.account_id}:identity/*"]

    condition {
      test     = "StringEquals"
      variable = "ses:FromAddress"
      values   = [var.app_sender]
    }
  }
}

resource "aws_ssoadmin_permission_set_inline_policy" "dev" {
  instance_arn       = local.sso_instance_arn
  permission_set_arn = aws_ssoadmin_permission_set.dev.arn
  inline_policy      = data.aws_iam_policy_document.dev.json
}

resource "aws_ssoadmin_account_assignment" "dev" {
  instance_arn       = local.sso_instance_arn
  permission_set_arn = aws_ssoadmin_permission_set.dev.arn
  principal_id       = data.aws_identitystore_user.me.user_id
  principal_type     = "USER"
  target_id          = var.account_id
  target_type        = "AWS_ACCOUNT"
}

# ---- AtriumInfra: Terraform's own login ----
# Terraform runs AS this permission set, so destroying it would lock Terraform out.
# prevent_destroy makes any plan that would do that fail instead.

resource "aws_ssoadmin_permission_set" "infra" {
  name             = "AtriumInfra"
  description      = "Terraform only. Never for running the app."
  instance_arn     = local.sso_instance_arn
  session_duration = "PT1H"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_ssoadmin_managed_policy_attachment" "infra_admin" {
  instance_arn       = local.sso_instance_arn
  permission_set_arn = aws_ssoadmin_permission_set.infra.arn
  managed_policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_ssoadmin_account_assignment" "infra" {
  instance_arn       = local.sso_instance_arn
  permission_set_arn = aws_ssoadmin_permission_set.infra.arn
  principal_id       = data.aws_identitystore_user.me.user_id
  principal_type     = "USER"
  target_id          = var.account_id
  target_type        = "AWS_ACCOUNT"

  lifecycle {
    prevent_destroy = true
  }
}
# Email: the domain Atrium sends from. DNS records are output for GoDaddy (see outputs.tf).

resource "aws_sesv2_email_identity" "domain" {
  email_identity = var.domain

  # Easy DKIM: AWS holds the keys; three CNAMEs at GoDaddy point to them.
  dkim_signing_attributes {
    next_signing_key_length = "RSA_2048_BIT"
  }
}

# Bounces go to mail.<domain> instead of amazonses.com, so SPF and DMARC line up with the domain.
resource "aws_sesv2_email_identity_mail_from_attributes" "domain" {
  email_identity         = aws_sesv2_email_identity.domain.email_identity
  mail_from_domain       = "${var.mail_from_subdomain}.${var.domain}"
  behavior_on_mx_failure = "USE_DEFAULT_VALUE"
}

# Verified while SES was in sandbox, when mail could only go to verified addresses.
resource "aws_sesv2_email_identity" "test_inbox" {
  email_identity = var.test_inbox
}

# Every record GoDaddy needs, written out. Names are relative to the domain, as GoDaddy expects.
locals {
  godaddy_dns_records = concat(
    [
      for token in aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens : {
        type  = "CNAME"
        name  = "${token}._domainkey"
        value = "${token}.dkim.amazonses.com"
      }
    ],
    [
      {
        type  = "MX"
        name  = var.mail_from_subdomain
        value = "10 feedback-smtp.${var.region}.amazonses.com"
      },
      {
        type  = "TXT"
        name  = var.mail_from_subdomain
        value = "v=spf1 include:amazonses.com ~all"
      },
    ],
  )
}
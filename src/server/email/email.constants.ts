/**
 * Every email comes from this address. It must be on the SES-verified domain, and it is the
 * only From address the AtriumDev login may send as (see infra/global/access.tf).
 */
export const EMAIL_FROM_ADDRESS = 'atrium@chaitanya-nk.com';
export const EMAIL_FROM = `Atrium <${EMAIL_FROM_ADDRESS}>`;

import 'server-only';
import { fromNodeProviderChain, fromSSO } from '@aws-sdk/credential-providers';
import { env } from './env';

/** Region + credentials for every AWS client. Always explicit, never from AWS_* variables. */
export function awsClientConfig() {
  return {
    region: env.ATRIUM_AWS_REGION,
    credentials: env.ATRIUM_AWS_PROFILE
      ? fromSSO({ profile: env.ATRIUM_AWS_PROFILE, configFilepath: env.ATRIUM_AWS_CONFIG_FILE })
      : fromNodeProviderChain(), // replaced by Vercel OIDC at deploy time
  };
}

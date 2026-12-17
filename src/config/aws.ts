import 'server-only';
import { fromNodeProviderChain, fromSSO } from '@aws-sdk/credential-providers';
import { awsCredentialsProvider } from '@vercel/oidc-aws-credentials-provider';
import { env } from './env';

/** Region + credentials for every AWS client. Always explicit, never from AWS_* variables. */
export function awsClientConfig() {
  return { region: env.ATRIUM_AWS_REGION, credentials: credentials() };
}

function credentials() {
  // Dev: your SSO login.
  if (env.ATRIUM_AWS_PROFILE) {
    return fromSSO({ profile: env.ATRIUM_AWS_PROFILE, configFilepath: env.ATRIUM_AWS_CONFIG_FILE });
  }
  // Prod on Vercel: the deployment's OIDC token, swapped for the prod role. No keys anywhere.
  if (env.ATRIUM_AWS_ROLE_ARN) {
    return awsCredentialsProvider({
      roleArn: env.ATRIUM_AWS_ROLE_ARN,
      roleSessionName: 'atrium-app',
      clientConfig: { region: env.ATRIUM_AWS_REGION },
    });
  }
  return fromNodeProviderChain(); // CI tests: nothing reaches AWS there
}

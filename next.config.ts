import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { ROUTES } from './src/shared/constants/routes';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Its font and layout engines load files at run time: keep it out of the server bundle.
  serverExternalPackages: ['@react-pdf/renderer'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  devIndicators: { position: 'bottom-right' },
  // The dev server prints every server action's arguments. Concern reports and case codes
  // (src/features/concerns) must not land in a terminal or its history, so it doesn't.
  logging: { serverFunctions: false },
  async redirects() {
    return [{ source: '/', destination: ROUTES.dashboard, permanent: false }];
  },
};

export default withNextIntl(nextConfig);

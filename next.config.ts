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
  async redirects() {
    return [{ source: '/', destination: ROUTES.dashboard, permanent: false }];
  },
};

export default withNextIntl(nextConfig);

import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

// ── Forbidden import patterns, defined once and reused below ──
const featureInternals = {
  group: ['@/features/*/*'],
  message: 'Import another feature only through its public API: @/features/<name>',
};
const serverCode = {
  group: ['@/server/*', '@/server/**', '**/server/*'],
  message: 'Server code cannot be imported here. Go through a hook → api → handler/action.',
};
const apiCallers = {
  group: ['**/api/*'],
  message: 'Components never call the API. Use a hook from hooks/.',
};
const anyFeature = {
  group: ['@/features/*', '@/features/**'],
  message: 'shared/ is used by features, so it must not depend on them.',
};

const restrict = (...patterns) => ['error', { patterns }];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,

  // 1. Everywhere in src: no reaching into another feature's folders,
  //    and no process.env outside config/.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(featureInternals),
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read settings from @/config/env or @/config/secrets.',
        },
      ],
    },
  },

  // 2. shared/: must not depend on features or server code.
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(featureInternals, anyFeature, serverCode),
    },
  },

  // 3a. Feature components and screens: render only.
  //     May use another feature through its index (@/features/leave), nothing deeper.
  {
    files: ['src/features/*/components/**/*.{ts,tsx}', 'src/features/*/screens/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(featureInternals, serverCode, apiCallers),
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Components never fetch. Use a hook from hooks/.' },
      ],
    },
  },

  // 3b. Shared components: render only, and no features at all.
  {
    files: ['src/shared/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict(featureInternals, anyFeature, serverCode, apiCallers),
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Components never fetch. Use a hook from hooks/.' },
      ],
    },
  },

  // 4. config/ is the one place allowed to read process.env.
  {
    files: ['src/config/**/*.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },

  // 5. API route files only re-export handlers from features/*/server.
  {
    files: ['src/app/api/**/route.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },

  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);

export default eslintConfig;

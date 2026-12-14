import path from 'node:path';
import { defineConfig } from 'vitest/config';

try {
    process.loadEnvFile('.env.local');
} catch {
    // no .env.local (CI)
}

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve('src'),
            'server-only': path.resolve('tests/setup/server-only.ts'),
        },
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
        projects: [
            { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts'] } },
            {
                extends: true,
                test: {
                    name: 'db',
                    include: ['db/tests/**/*.db.test.ts'],
                    testTimeout: 20_000,
                    fileParallelism: false,
                },
            },
        ],
    },
});

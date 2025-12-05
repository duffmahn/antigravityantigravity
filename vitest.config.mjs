import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // Test file patterns
        include: ['tests/**/*.test.mjs', 'tests/**/*.test.js'],

        // ESM support
        environment: 'node',

        // Timeouts
        testTimeout: 10000,
        hookTimeout: 10000,

        // Reporter
        reporter: ['verbose'],

        // Coverage (optional)
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json-summary'],
            include: ['src/**/*.mjs'],
            exclude: ['node_modules', 'tests', 'tools']
        }
    }
});

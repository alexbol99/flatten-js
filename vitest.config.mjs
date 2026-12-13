import {defineConfig} from 'vitest/config';

export default defineConfig({
    test: {
        // The suite was written for Mocha: describe/it/beforeEach come from globals and
        // assertions use Chai's expect, imported from 'chai' in each file.
        globals: true,
        include: ['test/**/*.js'],
        exclude: ['test/**/fixtures/**', 'test/golden/lib/**', 'test/golden/snapshots/**'],
        testTimeout: 30_000,
        typecheck: {
            enabled: true,
            include: ['test/types/**/*.test-d.ts'],
            tsconfig: './test/types/tsconfig.json'
        },
        coverage: {
            provider: 'v8',
            include: ['index.ts', 'src/**'],
            reporter: ['text-summary', 'html', 'json-summary'],
            // Floor from the 1.7.1 baseline (86% lines under nyc; 92% under V8); the port must not drop below it.
            thresholds: {lines: 86}
        }
    }
});

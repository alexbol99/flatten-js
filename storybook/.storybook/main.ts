import {fileURLToPath} from 'node:url';
import type {StorybookConfig} from '@storybook/html-vite';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

const config: StorybookConfig = {
    framework: '@storybook/html-vite',
    stories: ['../stories/**/*.mdx', '../stories/**/*.stories.ts'],
    addons: ['@storybook/addon-docs'],
    storySorts: [{order: ['Introduction', 'Shapes', 'Operations', 'Transforms']}],
    core: {disableTelemetry: true},
    viteFinal: config => ({
        ...config,
        // The stories import the library by its package name and run against the sources next door
        resolve: {
            ...config.resolve,
            alias: [{find: /^@flatten-js\/core$/, replacement: `${repoRoot}index.ts`}]
        },
        server: {...config.server, fs: {allow: [repoRoot]}}
    })
};

export default config;

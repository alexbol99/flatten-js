import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
    {
        // index.d.ts and compat.d.ts are hand-written 1.x typings; tsc generates declarations after the port (P3.14).
        ignores: ['dist/**', 'docs/**', 'coverage/**', 'examples/**', 'node_modules/**', 'index.d.ts', 'compat.d.ts']
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {...globals.browser, ...globals.node}
        },
        rules: {
            // Pre-existing in 1.x sources; cleaned up during the TypeScript port (P3), not in a
            // tooling PR, so they warn instead of failing CI.
            '@typescript-eslint/no-unused-vars': 'warn',
            'no-useless-assignment': 'warn'
        }
    },
    {
        files: ['test/**'],
        languageOptions: {globals: {...globals.mocha, ...globals.vitest}},
        rules: {
            // Chai property assertions (expect(x).to.be.true) are expressions by design.
            '@typescript-eslint/no-unused-expressions': 'off'
        }
    },
    {
        // The type tests use `import X = require()` on purpose: it is how CJS consumers see the typings.
        files: ['test/types/**'],
        rules: {'@typescript-eslint/no-require-imports': 'off'}
    },
    {
        files: ['**/*.cjs', 'scripts/**/*.js'],
        languageOptions: {sourceType: 'commonjs'},
        rules: {'@typescript-eslint/no-require-imports': 'off'}
    },
    prettier
);

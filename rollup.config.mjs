import {nodeResolve} from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

// Builds the same three files as 1.x: dist/main.cjs, dist/main.mjs and dist/main.umd.js.
// The TypeScript plugin compiles .ts sources as the port (P3) converts them; .js sources
// pass through unchanged. Type declarations are not emitted here: index.d.ts is hand-written
// until P3.14, then tsc --emitDeclarationOnly produces them.
export default {
    input: 'index.js',
    output: [
        {
            file: 'dist/main.cjs',
            format: 'cjs',
            exports: 'named'
        },
        {
            file: 'dist/main.mjs',
            format: 'esm',
            exports: 'named'
        },
        {
            file: 'dist/main.umd.js',
            format: 'umd',
            name: '@flatten-js/core',
            exports: 'named'
        },
    ],
    plugins: [
        nodeResolve({extensions: ['.mjs', '.js', '.ts', '.json']}),
        typescript({
            tsconfig: './tsconfig.json',
            include: ['index.ts', 'src/**/*.ts'],
            compilerOptions: {noEmit: false, declaration: false, outDir: 'dist'}
        })
    ]
};

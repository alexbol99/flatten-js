import {nodeResolve} from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

// Two entries (P3.7):
//   index.ts             -> dist/main.mjs, dist/main.cjs      (@flatten-js/core: named exports only)
//   src/compat/index.ts  -> dist/compat.mjs, dist/compat.cjs  (@flatten-js/core/compat: 1.x surface)
// ESM and CJS are built together, so the compat files import the classes from dist/main.* instead
// of carrying a second copy: a shape from one entry is an instance of the other entry's class.
// dist/main.umd.js is built from the compat entry, so the script-tag global keeps its 1.x shape.
// The TypeScript plugin compiles the .ts sources. Type declarations are not emitted here:
// npm run build:types (tsc -p tsconfig.types.json) writes them to dist/types (P3.14).
const plugins = () => [
    nodeResolve({extensions: ['.mjs', '.js', '.ts', '.json']}),
    typescript({
        tsconfig: './tsconfig.json',
        include: ['index.ts', 'src/**/*.ts'],
        compilerOptions: {noEmit: false, declaration: false, outDir: 'dist'}
    })
];

const input = {main: 'index.ts', compat: 'src/compat/index.ts'};

export default [
    {
        input,
        output: [
            {
                dir: 'dist',
                format: 'cjs',
                exports: 'named',
                entryFileNames: '[name].cjs',
                chunkFileNames: 'shared-[name].cjs'
            },
            {
                dir: 'dist',
                format: 'esm',
                exports: 'named',
                entryFileNames: '[name].mjs',
                chunkFileNames: 'shared-[name].mjs'
            }
        ],
        plugins: plugins()
    },
    {
        input: 'src/compat/index.ts',
        output: {
            file: 'dist/main.umd.js',
            format: 'umd',
            name: '@flatten-js/core',
            exports: 'named'
        },
        plugins: plugins()
    }
];

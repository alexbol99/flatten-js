import {nodeResolve} from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

// Two entries (P3.7):
//   index.ts             -> dist/main.mjs, dist/main.cjs      (@flatten-js/core: named exports only)
//   src/compat/index.ts  -> dist/compat.mjs, dist/compat.cjs  (@flatten-js/core/compat: 1.x surface)
// ESM and CJS are built together, so the compat files import the classes from dist/main.* instead
// of carrying a second copy: a shape from one entry is an instance of the other entry's class.
// ESM is published as one file per source module (dist/esm/**): esbuild and webpack keep every
// class that has a computed member such as the [KIND] brand, but "sideEffects": false in
// package.json lets them skip whole files that are not used. CJS stays in one shared chunk.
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

// npm never packs a directory called node_modules, so the bundled interval-tree needs another name
const esmFileName = ({name}) =>
    name.includes('node_modules/')
        ? `esm/vendor/${name.split('node_modules/').pop().replace('@flatten-js/', '')}.mjs`
        : `${name.replace(/^src\//, 'esm/')}.mjs`;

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
                preserveModules: true,
                entryFileNames: esmFileName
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

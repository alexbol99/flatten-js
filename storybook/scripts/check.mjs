// Runs every story without a browser: with its default args, and with every combination of its
// select controls. Fails on an error that is not the library's own, on a default that throws,
// and on a picture with NaN in it. Run it with --verbose to list the combinations the library rejects.
import {fileURLToPath} from 'node:url';
import {glob} from 'node:fs/promises';
import {createServer} from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const verbose = process.argv.includes('--verbose');

const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: {middlewareMode: true, ws: false, watch: null},
    optimizeDeps: {noDiscovery: true},
    resolve: {alias: [{find: /^@flatten-js\/core$/, replacement: `${root}../index.ts`}]}
});

const problems = [];
let runs = 0;

function combinations({args, argTypes = {}}) {
    let all = [args];
    for (const [key, {options}] of Object.entries(argTypes)) {
        if (options) all = all.flatMap(a => options.map(value => ({...a, [key]: value})));
    }
    return all;
}

try {
    const {Scene} = await server.ssrLoadModule('/src/scene.ts');
    const {isFlattenError} = await server.ssrLoadModule('@flatten-js/core');
    const {definitions} = await server.ssrLoadModule('/src/story.ts');

    for await (const file of glob('stories/**/*.stories.ts', {cwd: root})) {
        const first = definitions.length;
        await server.ssrLoadModule(`/${file}`);
        if (definitions.length === first) problems.push(`${file}: no stories`);
        for (const definition of definitions.slice(first)) {
            for (const args of [definition.args, ...combinations(definition)]) {
                runs++;
                const scene = new Scene();
                const where = `${file} ${JSON.stringify(args)}`;
                try {
                    definition.draw(scene, args);
                    definition.code(args);
                    definition.handles?.(args);
                } catch (error) {
                    if (!isFlattenError(error) || args === definition.args) {
                        problems.push(`${where}\n${error.stack}`);
                    } else if (verbose) {
                        console.log(`${error.code}: ${where}`);
                    }
                }
                if (/NaN|undefined|Infinity/.test(scene.shapes)) problems.push(`${where}: bad SVG\n${scene.shapes}`);
            }
        }
    }
    console.log(`${definitions.length} stories, ${runs} runs, ${problems.length} problems`);
} finally {
    await server.close();
}
if (problems.length > 0) {
    console.error(problems.join('\n\n'));
    process.exit(1);
}

#!/usr/bin/env node
/**
 * Runs every example of examples/ against the package built from this commit: packs it, installs the
 * tarball in a copy of the examples, runs the Node scripts, and opens the pages in headless Chrome.
 * Needs a build in dist/ and Chrome (set CHROME to its path if it is not "google-chrome").
 */
import {execFile} from 'node:child_process';
import {cp, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const exec = promisify(execFile);
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CHROME = process.env.CHROME || 'google-chrome';
const CDN = /https:\/\/unpkg\.com\/@flatten-js\/core@next\//g;
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css'};

const work = await mkdtemp(path.join(tmpdir(), 'flatten-js-examples-'));
let server;
let failed = false;

async function check(name, run) {
    try {
        await run();
        console.log(`ok    ${name}`);
    } catch (error) {
        failed = true;
        console.error(`FAIL  ${name}\n${error.stdout ?? ''}${error.stderr ?? ''}${error.message}`);
    }
}

function expectMatch(text, patterns) {
    for (const pattern of patterns) {
        if (!pattern.test(text)) throw new Error(`no match for ${pattern} in:\n${text}`);
    }
}

async function install(dir, tarball) {
    const file = path.join(dir, 'package.json');
    const manifest = JSON.parse(await readFile(file, 'utf8'));
    manifest.dependencies['@flatten-js/core'] = `file:${tarball}`;
    await writeFile(file, JSON.stringify(manifest));
    await exec('npm', ['install', '--no-audit', '--no-fund'], {cwd: dir});
}

/** The DOM of a page after its scripts ran */
async function open(page) {
    const url = `http://127.0.0.1:${server.address().port}/${page}`;
    const flags = ['--headless', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=5000', '--dump-dom'];
    const {stdout} = await exec(CHROME, [...flags, `--user-data-dir=${path.join(work, 'chrome')}`, url], {
        timeout: 60_000
    });
    return stdout;
}

try {
    await exec('npm', ['pack', '--ignore-scripts', '--pack-destination', work], {cwd: ROOT});
    const tarball = path.join(
        work,
        (await readdir(work)).find(name => name.endsWith('.tgz'))
    );
    await cp(path.join(ROOT, 'examples'), path.join(work, 'examples'), {
        recursive: true,
        filter: source => !/[\\/](node_modules|dist|package-lock\.json)$/.test(source)
    });
    const node = path.join(work, 'examples/node');
    const react = path.join(work, 'examples/vite-react');

    // The pages load the library from unpkg.com; here they get the packed files from this server
    server = createServer(async (request, response) => {
        const file = path.join(work, new URL(request.url, 'http://localhost').pathname);
        try {
            let body = await readFile(file);
            if (file.endsWith('.html'))
                body = body.toString().replace(CDN, '/examples/node/node_modules/@flatten-js/core/');
            response
                .writeHead(200, {'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'})
                .end(body);
        } catch {
            response.writeHead(404).end();
        }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

    await Promise.all([install(node, tarball), install(react, tarball)]);

    for (const script of ['polygon.mjs', 'polygon.cjs']) {
        await check(`node/${script}`, async () => {
            const {stdout} = await exec('node', [script], {cwd: node});
            expectMatch(stdout, [/^area: 24345\.13$/m, /^edges: 7$/m, /^outlines cross at: 250,65 250,185$/m]);
        });
    }
    for (const page of ['module.html', 'script-tag.html']) {
        await check(`browser/${page}`, async () => {
            expectMatch(await open(`examples/browser/${page}`), [
                /<path [^>]*d="\s*M250,65 A60,60/,
                /<circle [^>]*cy="185"/
            ]);
        });
    }
    await check('vite-react', async () => {
        await exec('npm', ['run', 'build'], {cwd: react});
        expectMatch(await open('examples/vite-react/dist/index.html'), [
            /<output>\d{5}<\/output>/,
            /cross at 2 points/
        ]);
    });
} finally {
    server?.close();
    await rm(work, {recursive: true, force: true});
}

process.exitCode = failed ? 1 : 0;

/**
 * Builds the whole GitHub Pages site into site/ (P5.2, P5.3). .github/workflows/pages.yml deploys it.
 *
 *     npm run docs:site
 *     npm run docs:site -- --version 2.0.0    # layout of another version, to preview the final one
 *
 * The version in package.json sets the layout:
 *
 *                 prerelease of 2.0         final 2.0 and later
 *   /             1.x docs                  2.x docs; the old 1.x pages redirect to /v1/
 *   /v1/          -                         1.x docs
 *   /v2/          2.0 docs                  redirects to /
 *   /storybook/   Storybook                 Storybook
 *
 * - The 1.x docs are taken from the docs/ folder of the latest v1.* tag, so they need the tags of the repository.
 * - The 2.x docs are made by TypeDoc (typedoc.json), with llms.txt, llms-full.txt and a markdown copy of every page.
 * - The Storybook is built if storybook/package.json exists.
 */
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SITE = join(ROOT, 'site');
const BASE_URL = 'https://alexbol99.github.io/flatten-js/';

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const {version} = parseArgs({options: {version: {type: 'string', default: pkg.version}}}).values;
const isPrerelease = version.includes('-');
const docsPath = isPrerelease ? 'v2/' : '';
const v1Path = isPrerelease ? '' : 'v1/';

const hasStorybook = existsSync(join(ROOT, 'storybook', 'package.json'));

const run = (command, args) => execFileSync(command, args, {cwd: ROOT, stdio: 'inherit'});

/** Paths of the files with the extension under a folder, relative to it, with forward slashes */
function filesIn(folder, extension) {
    return readdirSync(folder, {recursive: true})
        .filter(name => name.endsWith(extension))
        .map(name => name.split(sep).join('/'))
        .sort();
}

/** Writes a page that forwards to another page of the site, keeping the #anchor */
function writeRedirect(from, to) {
    const file = join(SITE, from);
    const target = relative(dirname(file), join(SITE, to)).split(sep).join('/');
    mkdirSync(dirname(file), {recursive: true});
    writeFileSync(
        file,
        `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved</title>
<link rel="canonical" href="${BASE_URL}${to}">
<script>location.replace('${target}' + location.hash)</script>
<meta http-equiv="refresh" content="1; url=${target}">
</head>
<body><a href="${target}">This page has moved</a></body>
</html>
`
    );
}

function buildV1Docs() {
    const tags = execFileSync('git', ['tag', '--list', 'v1.*', '--sort=-v:refname'], {cwd: ROOT, encoding: 'utf8'});
    const tag = tags.split('\n')[0];
    if (!tag) throw new Error('No v1.* tag found: fetch the tags first (git fetch --tags)');
    console.log(`1.x docs: docs/ of ${tag}`);
    const temp = mkdtempSync(join(tmpdir(), 'flatten-docs-'));
    const archive = join(temp, 'docs.tar');
    run('git', ['archive', '--format=tar', `--output=${archive}`, tag, 'docs']);
    run('tar', ['-xf', archive, '-C', temp]);
    cpSync(join(temp, 'docs'), join(SITE, v1Path), {recursive: true});
    rmSync(temp, {recursive: true});
}

function buildV2Docs() {
    const out = join(SITE, docsPath);
    const url = BASE_URL + docsPath;
    const typedoc = join('node_modules', 'typedoc', 'bin', 'typedoc');
    // typedoc.json, with links in the page header to the other parts of the site
    const config = join(ROOT, 'typedoc.json');
    const {navigationLinks} = JSON.parse(readFileSync(config, 'utf8'));
    const temp = mkdtempSync(join(tmpdir(), 'flatten-typedoc-'));
    const options = join(temp, 'typedoc.json');
    const siteLinks = {'1.x docs': BASE_URL + v1Path, ...(hasStorybook && {Storybook: `${BASE_URL}storybook/`})};
    writeFileSync(options, JSON.stringify({extends: [config], navigationLinks: {...siteLinks, ...navigationLinks}}));
    // cleanOutputDir would delete the 1.x docs when both are at the root
    run('node', [
        typedoc,
        ...['--options', options, '--out', out, '--cleanOutputDir', 'false', '--hostedBaseUrl', url]
    ]);
    rmSync(temp, {recursive: true});

    const markdown = join(out, 'markdown');
    run('node', [
        typedoc,
        ...['--plugin', 'typedoc-plugin-markdown', '--out', markdown, '--readme', 'none', '--disableSources', 'true'],
        ...['--entryFileName', 'index', '--hidePageHeader', 'true', '--hideBreadcrumbs', 'true'],
        ...['--logLevel', 'Warn']
    ]);
    writeLlmsFiles(out, markdown, url);
}

/** The first sentence of the description on a markdown page, as plain text */
function firstSentence(text) {
    const paragraph = text.split(/\n{2,}/).find(part => /^[A-Z0-9]/.test(part)) ?? '';
    return paragraph
        .replace(/<br\b[\s\S]*/, '')
        .replace(/\s+/g, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/\[((?:\\.|[^\]])+)\]\([^)]*\)/g, '$1')
        .replaceAll('\\', '')
        .replace(/[.:](\s.*)?$/, '')
        .trim();
}

/** llms.txt: a list of the markdown pages for AI agents (https://llmstxt.org); llms-full.txt: all of them in one file */
function writeLlmsFiles(out, markdown, url) {
    const pages = filesIn(markdown, '.md').map(path => {
        // Links between pages are relative: make them work from any file
        const text = readFileSync(join(markdown, path), 'utf8').replace(
            /\]\((?![a-z]+:|#)([^)\s]+)\)/g,
            (_, link) => `](${new URL(link, `${url}markdown/${path}`)})`
        );
        const heading = text.match(/^# (.*)$/m)?.[1].replaceAll('\\', '') ?? path;
        const namespace = path.match(/namespaces\/([^/]+)\/./)?.[1];
        const name = heading.replace(/^[\w ]+: /, '');
        const title = namespace && name !== namespace ? `${namespace}.${name}` : name;
        return {path, text, title, summary: path.startsWith('documents/') ? '' : firstSentence(text)};
    });

    const sections = new Map([
        ['Guides', /^documents\//],
        ['Classes', /^(.*\/)?classes\//],
        ['Namespaces', /\/namespaces\/[^/]+\/index\.md$/],
        ['Functions', /^(.*\/)?functions\//],
        ['Types and constants', /^(.*\/)?(interfaces|type-aliases|variables)\//]
    ]);
    const intro = [
        `# flatten-js ${version}`,
        '',
        `> ${pkg.description}. npm package: ${pkg.name}. Points, vectors, lines, rays, segments, arcs, circles, ` +
            'rectangles, multilines and polygons, with intersections, distances, affine transformations, ' +
            'boolean operations, DE-9IM relations and a spatial index.',
        ''
    ].join('\n');

    let index = `${intro}\n- [README](https://raw.githubusercontent.com/alexbol99/flatten-js/next/README.md): overview and first steps
- [All pages in one file](${url}llms-full.txt)\n`;
    for (const [name, pattern] of sections) {
        const links = pages.filter(({path}) => pattern.test(path));
        if (links.length === 0) throw new Error(`llms.txt: no pages in "${name}", the output of TypeDoc has changed`);
        const lines = links.map(({path, title, summary}) => {
            return `- [${title}](${url}markdown/${path})${summary && `: ${summary}`}`;
        });
        index += `\n## ${name}\n\n${lines.join('\n')}\n`;
    }
    writeFileSync(join(out, 'llms.txt'), index);

    const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    writeFileSync(join(out, 'llms-full.txt'), [intro, readme, ...pages.map(page => page.text)].join('\n\n---\n\n'));
}

function buildStorybook() {
    if (!hasStorybook) return;
    run('npm', ['ci', '--prefix', 'storybook']);
    run('npm', ['run', 'build', '--prefix', 'storybook']);
    const dist = join(ROOT, 'storybook', 'dist');
    if (!existsSync(join(dist, 'index.html'))) throw new Error('The Storybook build has no dist/index.html');
    cpSync(dist, join(SITE, 'storybook'), {recursive: true});
}

/** The addresses of the 1.x docs and of the 2.0 prerelease docs keep working after the final release */
function writeRedirects() {
    for (const page of filesIn(join(SITE, v1Path), '.html')) {
        if (!existsSync(join(SITE, page))) writeRedirect(page, v1Path + page);
    }
    const pages = filesIn(SITE, '.html').filter(page => !/^(v1|storybook)\//.test(page));
    for (const page of pages) writeRedirect(`v2/${page}`, page);
}

rmSync(SITE, {recursive: true, force: true});
mkdirSync(SITE);
buildV1Docs();
buildV2Docs();
if (!isPrerelease) writeRedirects();
buildStorybook();
console.log(`Site built in site/: 2.x docs at /${docsPath}, 1.x docs at /${v1Path}`);

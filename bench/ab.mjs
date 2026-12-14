#!/usr/bin/env node
/**
 * Same-process interleaved A/B comparison of two builds (milestone P3.15).
 *
 *   node bench/ab.mjs --ref path/to/1.7.1/package --cur dist/main.mjs
 *   node bench/ab.mjs --ref ... --suite micro --filter matrix --rounds 9 --cur-first
 *
 * Both libraries are loaded into one process and every case is timed in alternating order
 * (ABBA) for several rounds; the reported number is the median of the per-round ratios
 * cur / ref. This cancels most of the machine noise that makes separate runs differ by
 * 30-90% locally, so it is the tool for local decisions; CI keeps using run.mjs.
 *
 * Load order and earlier cases affect V8's inline caches (a shared helper turns megamorphic
 * once it has seen many shape types), so check a suspected regression with --cur-first too,
 * and with the full suite as well as with --filter.
 *
 * --suite: "ci" (bench/cases.mjs), "micro" (bench/micro.mjs) or "all" (default)
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {buildCases} from './cases.mjs';
import {buildMicroCases} from './micro.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
}

function resolveLib(spec) {
    const p = path.resolve(spec);
    if (fs.statSync(p).isDirectory()) {
        const pkg = JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8'));
        return path.join(p, pkg.module || pkg.main);
    }
    return p;
}

const refSpec = arg('ref');
if (!refSpec) {
    console.error('Usage: node bench/ab.mjs --ref <package dir or module> [--cur dist/main.mjs] [options]');
    process.exit(2);
}
const refFile = resolveLib(refSpec);
const curFile = resolveLib(arg('cur', path.join(HERE, '..', 'dist', 'main.mjs')));
const filter = arg('filter') ? new RegExp(arg('filter')) : null;
const rounds = Number(arg('rounds', 7));
const suite = arg('suite', 'all');
const curFirst = process.argv.includes('--cur-first');

const load = file => import(pathToFileURL(file).href);
let ref, cur;
if (curFirst) {
    cur = await load(curFile);
    ref = await load(refFile);
} else {
    ref = await load(refFile);
    cur = await load(curFile);
}

function build(lib) {
    const cases = [];
    if (suite !== 'micro') cases.push(...buildCases(lib));
    if (suite !== 'ci') cases.push(...buildMicroCases(lib));
    return cases.filter(c => !filter || filter.test(c.name));
}
const refCases = build(ref);
const curCases = build(cur);

/** Mean time of one call in ms, calling fn repeatedly for at least budget ms */
function time(fn, budget) {
    let n = 0;
    const t0 = performance.now();
    let t;
    do {
        fn();
        n++;
        t = performance.now() - t0;
    } while (t < budget);
    return t / n;
}
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const ms = x => (x < 1 ? `${(x * 1000).toFixed(1)} µs` : `${x.toFixed(2)} ms`);

console.log(`ref ${refFile}\ncur ${curFile}\n${rounds} rounds, ratio = cur / ref (median, [min-max])\n`);
for (let i = 0; i < refCases.length; i++) {
    const a = refCases[i].fn;
    const b = curCases[i].fn;
    const budget = refCases[i].profile === 'slow' ? 300 : 150;
    time(a, 100);
    time(b, 100);
    const ra = [];
    const rb = [];
    const ratios = [];
    for (let r = 0; r < rounds; r++) {
        let x, y;
        if (r % 2) {
            y = time(b, budget);
            x = time(a, budget);
        } else {
            x = time(a, budget);
            y = time(b, budget);
        }
        ra.push(x);
        rb.push(y);
        ratios.push(y / x);
    }
    const range = `[${Math.min(...ratios).toFixed(2)}-${Math.max(...ratios).toFixed(2)}]`;
    console.log(
        `${refCases[i].name.padEnd(36)} ref ${ms(median(ra)).padStart(10)}  cur ${ms(median(rb)).padStart(10)}  ` +
            `ratio ${median(ratios).toFixed(3)} ${range}`
    );
}

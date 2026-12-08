#!/usr/bin/env node
/**
 * Runs the benchmark suite once and writes one result file.
 *
 *   node bench/run.mjs                          # measures dist/main.mjs (run `npm run build` first)
 *   node bench/run.mjs --lib path/to/package    # a package directory (uses its "module" entry)
 *   node bench/run.mjs --lib path/to/main.mjs   # or a module file
 *   node bench/run.mjs --out result.json --filter boolean
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Bench} from 'tinybench';
import {buildCases, PROFILES} from './cases.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
}

function resolveLib(spec) {
    const p = path.resolve(spec);
    if (fs.statSync(p).isDirectory()) {
        const pkg = JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8'));
        return {file: path.join(p, pkg.module || pkg.main), version: `${pkg.name}@${pkg.version}`};
    }
    let version = 'unknown';
    for (let dir = path.dirname(p); dir !== path.dirname(dir); dir = path.dirname(dir)) {
        const pj = path.join(dir, 'package.json');
        if (fs.existsSync(pj)) {
            const pkg = JSON.parse(fs.readFileSync(pj, 'utf8'));
            version = `${pkg.name}@${pkg.version}`;
            break;
        }
    }
    return {file: p, version};
}

const lib = resolveLib(arg('lib', path.join(HERE, '..', 'dist', 'main.mjs')));
const out = arg('out');
const filter = arg('filter') ? new RegExp(arg('filter')) : null;

const mod = await import(pathToFileURL(lib.file).href);
const cases = buildCases(mod).filter(c => !filter || filter.test(c.name));
if (!cases.length) {
    console.error('No cases match the filter.');
    process.exit(1);
}

const results = {};
const t0 = Date.now();
for (const [profile, options] of Object.entries(PROFILES)) {
    const group = cases.filter(c => c.profile === profile);
    if (!group.length) continue;
    const bench = new Bench({name: profile, throws: true, ...options});
    for (const c of group) bench.add(c.name, c.fn);
    await bench.run();
    for (const task of bench.tasks) {
        const r = task.result;
        if (!r || !r.latency) throw new Error(`bench: "${task.name}" has no result (${r && r.state})`);
        const l = r.latency;
        results[task.name] = {
            median: l.p50,
            mean: l.mean,
            p75: l.p75,
            p99: l.p99,
            min: l.min,
            max: l.max,
            rme: l.rme,
            samples: l.samplesCount
        };
        console.log(
            `${task.name.padEnd(36)} median ${fmt(l.p50).padStart(10)}  ±${l.rme.toFixed(1)}%  (${l.samplesCount} samples)`
        );
    }
}

function fmt(ms) {
    return ms >= 1 ? `${ms.toFixed(2)} ms` : `${(ms * 1000).toFixed(1)} µs`;
}

const report = {
    lib: lib.version,
    date: new Date().toISOString(),
    node: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cpus: os.cpus().length,
    seconds: Math.round((Date.now() - t0) / 1000),
    unit: 'ms',
    cases: results
};
console.log(
    `${Object.keys(results).length} cases in ${report.seconds} s, ${report.lib}, Node ${report.node}, ${report.cpu}`
);
if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');

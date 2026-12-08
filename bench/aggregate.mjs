#!/usr/bin/env node
/**
 * Combines result files from several runs (bench/run.mjs --out) into one summary.
 *
 *   node bench/aggregate.mjs --out bench/baseline-1.7.1.json run-*.json
 *
 * Per case: `median` is the median of the per-run medians, and `spread` is the noise
 * across runs, (max - min) / median of the per-run medians. `runs` keeps every per-run
 * median so the numbers can be checked later.
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const outIdx = argv.indexOf('--out');
const out = outIdx >= 0 ? argv[outIdx + 1] : null;
const files = argv.filter((a, i) => outIdx < 0 || (i !== outIdx && i !== outIdx + 1));
if (!files.length) {
    console.error('Usage: node bench/aggregate.mjs [--out file] run1.json run2.json ...');
    process.exit(1);
}

const runs = files.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (x) => Number(x.toPrecision(4));

const libs = [...new Set(runs.map(r => r.lib))];
if (libs.length > 1) {
    console.error(`Runs measure different libraries: ${libs.join(', ')}`);
    process.exit(1);
}

const names = [...new Set(runs.flatMap(r => Object.keys(r.cases)))];
const cases = {};
for (const name of names) {
    const medians = runs.map(r => r.cases[name]?.median).filter(x => x !== undefined);
    if (medians.length !== runs.length) {
        console.error(`Case "${name}" is missing from ${runs.length - medians.length} of ${runs.length} runs`);
        process.exit(1);
    }
    const m = median(medians);
    cases[name] = {
        median: round(m),
        spread: round((Math.max(...medians) - Math.min(...medians)) / m),
        runs: medians.map(round)
    };
}

const summary = {
    lib: libs[0],
    recorded: new Date().toISOString(),
    runs: runs.length,
    node: [...new Set(runs.map(r => r.node))],
    platform: [...new Set(runs.map(r => r.platform))],
    cpu: [...new Set(runs.map(r => `${r.cpu} x${r.cpus}`))],
    unit: 'ms',
    noise: 'spread = (max - min) / median of the per-run medians',
    cases
};
const text = JSON.stringify(summary, null, 2) + '\n';
if (out) fs.writeFileSync(out, text);
else process.stdout.write(text);

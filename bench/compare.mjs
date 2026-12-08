#!/usr/bin/env node
/**
 * Applies the regression rule to a result from bench/aggregate.mjs.
 *
 *   node bench/compare.mjs bench/baseline-1.7.1.json result.json [--summary file] [--no-fail]
 *
 * The baseline is an A/A recording (1.7.1 measured against itself), so its `spread` is the
 * noise of the per-run ratio. The result measures a library against the same reference.
 *
 * Regression rule (2.0 plan, P1.4): a case regresses when its median is slower than the
 * baseline by more than max(5%, 2 x spread), i.e. when result.ratio / baseline.ratio - 1 exceeds
 * max(0.05, 2 * baseline.spread). --summary appends the Markdown table to a file
 * (e.g. $GITHUB_STEP_SUMMARY). Exits with code 1 on a regression unless --no-fail.
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const opt = name => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--summary');
if (positional.length !== 2) {
    console.error('Usage: node bench/compare.mjs <baseline.json> <result.json> [--summary file] [--no-fail]');
    process.exit(2);
}

const [baseline, current] = positional.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
if (baseline.ref !== current.ref) {
    console.error(`Reference differs: baseline ${baseline.ref}, result ${current.ref}`);
    process.exit(2);
}
const MIN_THRESHOLD = 0.05;

const fmt = ms => (ms >= 1 ? `${ms.toFixed(2)} ms` : `${(ms * 1000).toFixed(1)} µs`);
const pct = x => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;

const rows = [];
let regressions = 0;
for (const [name, base] of Object.entries(baseline.cases)) {
    const cur = current.cases[name];
    if (!cur) {
        rows.push(`| ${name} | ${fmt(base.median)} | missing | | | ⚠️ missing |`);
        regressions++;
        continue;
    }
    const threshold = Math.max(MIN_THRESHOLD, 2 * base.spread);
    const change = cur.ratio / base.ratio - 1;
    const status = change > threshold ? '❌ slower' : change < -threshold ? '✅ faster' : 'ok';
    if (change > threshold) regressions++;
    rows.push(
        `| ${name} | ${fmt(base.median)} | ${fmt(cur.median)} | ${pct(change)} | ±${(threshold * 100).toFixed(1)}% | ${status} |`
    );
}
for (const name of Object.keys(current.cases)) {
    if (!baseline.cases[name]) rows.push(`| ${name} | | ${fmt(current.cases[name].median)} | | | new |`);
}

const table = [
    `### Benchmarks: ${current.lib} vs ${current.ref}, ${current.runs} paired runs`,
    '',
    'Change is the median over runs of (measured / reference) on the same runner, relative to the baseline A/A ratio.',
    'Timings are medians across runners of mixed CPU models, for orientation only.',
    '',
    `| Case | ${baseline.lib} | ${current.lib} | Change | Allowed | Status |`,
    '| --- | ---: | ---: | ---: | ---: | --- |',
    ...rows,
    '',
    regressions
        ? `**${regressions} case(s) regressed** beyond max(5%, 2 × baseline spread).`
        : 'No regressions beyond max(5%, 2 × baseline spread).',
    ''
].join('\n');

console.log(table);
if (opt('summary')) fs.appendFileSync(opt('summary'), table + '\n');
if (regressions && !argv.includes('--no-fail')) process.exit(1);

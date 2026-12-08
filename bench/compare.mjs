#!/usr/bin/env node
/**
 * Compares a result against a baseline and fails on regressions.
 *
 *   node bench/compare.mjs bench/baseline-1.7.1.json current.json [--summary file] [--no-fail]
 *
 * `current` may be one run (bench/run.mjs) or an aggregate of several (bench/aggregate.mjs);
 * use an aggregate of as many runs as the baseline for a fair comparison.
 *
 * Regression rule (2.0 plan, P1.4): a case regresses when its median is slower than the
 * baseline median by more than max(5%, 2 x spread), where spread is the baseline's noise
 * across runs. --summary appends the Markdown table to a file (e.g. $GITHUB_STEP_SUMMARY).
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--summary');
if (positional.length !== 2) {
    console.error('Usage: node bench/compare.mjs <baseline.json> <current.json> [--summary file] [--no-fail]');
    process.exit(2);
}

const [baseline, current] = positional.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const MIN_THRESHOLD = 0.05;

const fmt = (ms) => ms >= 1 ? `${ms.toFixed(2)} ms` : `${(ms * 1000).toFixed(1)} µs`;
const pct = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;

const rows = [];
let regressions = 0;
for (const [name, base] of Object.entries(baseline.cases)) {
    const cur = current.cases[name];
    if (!cur) {
        rows.push(`| ${name} | ${fmt(base.median)} | missing | | | ⚠️ missing |`);
        regressions++;
        continue;
    }
    const threshold = Math.max(MIN_THRESHOLD, 2 * (base.spread ?? 0));
    const change = cur.median / base.median - 1;
    const status = change > threshold ? '❌ slower' : change < -threshold ? '✅ faster' : 'ok';
    if (change > threshold) regressions++;
    rows.push(`| ${name} | ${fmt(base.median)} | ${fmt(cur.median)} | ${pct(change)} | ±${(threshold * 100).toFixed(1)}% | ${status} |`);
}
for (const name of Object.keys(current.cases)) {
    if (!baseline.cases[name]) rows.push(`| ${name} | | ${fmt(current.cases[name].median)} | | | new |`);
}

const runs = (r) => r.runs ? `${r.runs} runs` : '1 run';
const table = [
    `### Benchmarks: ${current.lib} (${runs(current)}) vs ${baseline.lib} (${runs(baseline)})`,
    '',
    '| Case | Baseline | Current | Change | Allowed | Status |',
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
if (regressions && !flag('no-fail')) process.exit(1);

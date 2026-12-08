#!/usr/bin/env node
/**
 * Combines paired runs into one result.
 *
 *   node bench/aggregate.mjs --ref runs/ref --cur runs/cur --out result.json
 *
 * Each directory holds bench/run.mjs results named run-<i>.json or run-<i>.<k>.json; the
 * files of run <i> in both directories come from the same machine, where the reference and
 * the measured library ran one after the other (several times each, if there are several <k>).
 * A library's median in a run is the mean of its medians over the <k> repeats. GitHub-hosted runners differ in CPU model by up to 2x, so absolute timings from
 * different runs are not comparable; the ratio measured/reference within one run is.
 *
 * Per case:
 *   ratio   median over runs of (measured median / reference median)
 *   spread  noise across runs: max - min of the per-run ratios
 *   median  median of the measured library's per-run medians, in ms (for reference only)
 *   ratios  every per-run ratio
 */
import fs from 'node:fs';
import path from 'node:path';

function arg(name) {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : undefined;
}

const refDir = arg('ref'),
    curDir = arg('cur'),
    out = arg('out');
if (!refDir || !curDir) {
    console.error('Usage: node bench/aggregate.mjs --ref <dir> --cur <dir> [--out file]');
    process.exit(2);
}

/** Load a directory as {run: [result, ...]}, grouping repeats of the same run. */
function load(dir) {
    const runs = {};
    for (const f of fs
        .readdirSync(dir)
        .filter(f => f.endsWith('.json'))
        .sort()) {
        const run = f.split('.')[0];
        (runs[run] ??= []).push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    }
    // Collapse repeats: mean of the per-repeat medians.
    return Object.fromEntries(
        Object.entries(runs).map(([run, reps]) => {
            const cases = {};
            for (const name of Object.keys(reps[0].cases)) {
                const ms = reps.map(r => r.cases[name]?.median);
                if (ms.some(m => m === undefined)) throw new Error(`Case "${name}" is missing from a repeat of ${run}`);
                cases[name] = {median: ms.reduce((a, b) => a + b, 0) / ms.length};
            }
            return [run, {...reps[0], repeats: reps.length, cases}];
        })
    );
}
const ref = load(refDir),
    cur = load(curDir);
const names = Object.keys(cur);
if (!names.length || names.length !== Object.keys(ref).length || names.some(n => !ref[n])) {
    console.error(`Runs do not pair up: ${Object.keys(ref).join(', ')} vs ${names.join(', ')}`);
    process.exit(1);
}

const median = xs => {
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = x => Number(x.toPrecision(4));
const one = (runs, key) => {
    const values = [...new Set(runs.map(r => r[key]))];
    if (values.length > 1) throw new Error(`Runs measure different ${key}: ${values.join(', ')}`);
    return values[0];
};

const cases = {};
for (const name of Object.keys(cur[names[0]].cases)) {
    const ratios = [],
        medians = [];
    for (const run of names) {
        const c = cur[run].cases[name],
            r = ref[run].cases[name];
        if (!c || !r) throw new Error(`Case "${name}" is missing from run ${run}`);
        ratios.push(c.median / r.median);
        medians.push(c.median);
    }
    cases[name] = {
        ratio: round(median(ratios)),
        spread: round(Math.max(...ratios) - Math.min(...ratios)),
        median: round(median(medians)),
        ratios: ratios.map(round)
    };
}

const runs = names.map(n => cur[n]);
const result = {
    lib: one(runs, 'lib'),
    ref: one(
        names.map(n => ref[n]),
        'lib'
    ),
    recorded: new Date().toISOString(),
    runs: names.length,
    repeats: runs[0].repeats,
    node: [...new Set(runs.map(r => r.node))],
    cpu: [...new Set(runs.map(r => `${r.cpu} x${r.cpus}`))],
    unit: 'ms',
    method: 'ratio = median over runs of (lib median / ref median) on the same runner; spread = max - min of the per-run ratios',
    cases
};
const text = JSON.stringify(result, null, 2) + '\n';
if (out) fs.writeFileSync(out, text);
else process.stdout.write(text);

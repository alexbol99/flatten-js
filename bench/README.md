# Benchmarks

A [tinybench](https://github.com/tinylibs/tinybench) suite that measures `@flatten-js/core`
performance, so the 2.0 TypeScript port can be checked against 1.7.1. This is milestone P1.4
of the 2.0 plan. Rule for the port: no case may get slower than the 1.7.1 baseline beyond noise.

## Cases

| Case | What it measures |
| --- | --- |
| `boolean.unify 1k`, `boolean.subtract 1k`, `boolean.intersect 1k` | `BooleanOperations` on the two crossing 1k-edge star polygons from `test/golden/fixtures/large` |
| `polygon.intersect 1k`, `10k`, `50k` | `Polygon.intersect()` on the 1k, 10k and 50k-edge pairs |
| `polygon.distanceTo 1k` | `Polygon.distanceTo()` on the 1k pair |
| `relate polygon 1k` | `Relations.relate()` (DE-9IM) on the 1k pair |
| `distanceTo mixed (13 pairs)` | `distanceTo()` over point, segment, arc, circle, line and polygon pairs from `test/golden/fixtures/classes.json` |
| `relate mixed (10 pairs)` | `Relations.relate()` over line, segment, arc, circle, box and polygon pairs |
| `new Point x1000`, `new Segment x1000`, `new Arc x1000` | Constructor cost |
| `new Polygon from 1k points` | `new Polygon(points)` from 1,000 points |
| `PlanarSet.search 10k x100 boxes` | 100 box searches in a `PlanarSet` of 10,000 random short segments |

Boolean operations and `relate` run only at 1k edges: in 1.7.1 they grow about quadratically
with edge count (about 20 s per boolean operation at 10k edges), and `distanceTo` takes about
3 s at 10k. Cases use only the public named exports, so the same suite measures 1.7.1 and 2.0.

## Running locally

Node 20 or later.

```
npm run build && npm run bench                       # measures dist/main.mjs, about 30 s
node bench/run.mjs --filter boolean                  # only matching cases
node bench/run.mjs --lib path/to/package --out a.json # another build or an unpacked npm package
node bench/aggregate.mjs --out result.json a.json b.json ...
npm run bench:compare -- bench/baseline-1.7.1.json result.json
```

Local numbers are only comparable with a baseline recorded on the same machine.

## Baseline and regression rule

`baseline-1.7.1.json` holds `@flatten-js/core@1.7.1` from npm, measured in 10 runs of the
Benchmarks workflow, each run on its own GitHub-hosted `ubuntu-latest` runner with Node 20.
Per case:

- `median` is the median of the 10 per-run medians;
- `spread` is the noise across runs, `(max - min) / median` of the per-run medians;
- `runs` keeps the 10 per-run medians.

A case **regresses** when its median is slower than the baseline median by more than
`max(5%, 2 × spread)`. `bench/compare.mjs` applies the rule and exits with code 1 on a regression.

## CI

`.github/workflows/bench.yml` runs the suite 10 times (one job per run), aggregates the runs
and compares them with the baseline. It runs on pull requests into `next` and pushes to `next`
that touch `src/`, `index.js` or `bench/`, and on demand (Actions → Benchmarks → Run workflow,
with `lib` = `dist` or an npm version). The comparison table is in the run summary; the check is
not required for merging. The `bench-result` artifact holds the aggregate and every run.

To re-record the baseline, run the workflow with `lib` = `1.7.1` and commit the artifact's
`bench-result.json` as `bench/baseline-1.7.1.json`. Re-record only on purpose (for example
when cases change), and say why in the pull request.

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
npm run build && npm run bench                        # measures dist/main.mjs, about 30 s
node bench/run.mjs --filter boolean                   # only matching cases
node bench/run.mjs --lib path/to/package --out a.json # another build, or an unpacked npm package
```

To compare two libraries locally, run both on the same machine into two directories with
matching file names (`ref/run-1.json` and `cur/run-1.json`, and so on), then:

```
node bench/aggregate.mjs --ref ref --cur cur --out result.json
npm run bench:compare -- bench/baseline-1.7.1.json result.json
```

## Why runs are paired

GitHub-hosted `ubuntu-latest` runners come with several CPU models (AMD EPYC 7763, 9V74, 9V45,
Intel Xeon 8370C, 8573C at the time of writing), and the same case takes up to twice as long on
one as on another. Measured on 10 runners, the spread of absolute timings was 43% to 75% per
case, which would allow almost any regression. So every run measures the library under test
**and** `@flatten-js/core` 1.7.1 from npm on the same runner, twice each in ABBA order, and the
comparison uses the ratio of the two. Absolute timings are kept for orientation only.

## Baseline and regression rule

`baseline-1.7.1.json` is an A/A recording: 1.7.1 measured against itself in 10 runs of the
Benchmarks workflow, each on its own runner, Node 20. Per case:

- `ratio` is the median over runs of (measured median / reference median), about 1.0;
- `spread` is the noise across runs, `max - min` of the 10 per-run ratios;
- `median` is the median 1.7.1 time in ms across runners (for orientation);
- `ratios` keeps every per-run ratio.

A case **regresses** when its median is slower than the baseline by more than
`max(5%, 2 × spread)`: `result.ratio / baseline.ratio - 1 > max(0.05, 2 × spread)`.
`bench/compare.mjs` applies the rule and exits with code 1 on a regression. With the recorded
spreads the allowed slowdown is 13% to 50% per case, 25% for the median case.

## CI

`.github/workflows/bench.yml` runs 10 paired runs (one job each), aggregates them and compares
them with the baseline. It runs on pull requests into `next` and pushes to `next` that touch
`src/`, `index.js` or `bench/`, and on demand (Actions → Benchmarks → Run workflow, with `lib` =
`dist` or an npm version). The comparison table is in the run summary. The check is not required
for merging. The `bench-result` artifact holds the aggregate and every run, and the Aggregate
step prints the aggregate in its log.

To re-record the baseline, run the workflow with `lib` = `1.7.1` and commit the aggregate as
`bench/baseline-1.7.1.json`. Re-record only on purpose (for example when cases change), and say
why in the pull request.

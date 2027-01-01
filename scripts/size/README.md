# Bundle size budgets

`npm run size` measures what a bundler ships for typical imports of `dist/main.mjs` and
`dist/compat.mjs` (bundled with esbuild, minified, brotli-compressed), using
[size-limit](https://github.com/ai/size-limit). Entries and their limits are in
`.size-limit.json`. Since P3.7 the limits are enforced: CI fails when an entry grows past its
limit. The limits sit about 3% above the P3.7 sizes; raise one only with a reason in the PR.
P3.8 raised four of them (`Point`, `Segment`, `Arc`, compat `point`) by 0.2 to 0.3 kB for the
`create()`/`adopt()` subclass hooks, which every shape class carries.
The array and `{a, b, c, d, e, f}` forms of the `Matrix` constructor added about 0.17 kB to every
entry that includes `Matrix`, so the limits of the small entries went up by 0.15 to 0.2 kB.
Together with the polygon orientation check (#322) they also took the large entries over their limits,
so those went up by 0.25 to 0.35 kB and `Matrix` by another 0.05 kB.

The check of faces inside one polygon (#325) raised the same five entries by another 0.05 to 0.15 kB.

`Box.contains()` throws for a value that is neither a box nor a point (#327), so `Box` now includes
the error classes and the check for 1.x shapes. This raised `Box` by 0.65 kB, and `Point`, `Segment`,
`Arc` and compat `point` by 0.05 kB. The other entries already had both.

`new Point({x, y})` and the error of `distanceTo()` for a value that is not a shape (#328) raised `Point`,
`Segment` and compat `point` by another 0.05 kB.

Leaving a face without edges out of the polygon (#350) raised `Polygon` and compat `Flatten` by 0.1 kB.

The check for uneven scale in `transform()` of circles and arcs, and the updates of arc lengths and search indexes
in `addVertex()` and `removeEndVertex()`, raised `Arc` by 0.1 kB and `Polygon`, `BooleanOperations` and the full
bundle by 0.15 kB.

The check in `polygon.cut()` for a multiline that crosses itself raised `Polygon`, `BooleanOperations`, compat
`Flatten` and the full bundle by another 0.05 to 0.15 kB.

The check that an intersection of two segments near a vertex lies on both of them (#329) raised every entry that
includes `Segment` by 0.05 to 0.1 kB.

`face.isSimple()` tells touching from crossing (#358). This raised `Polygon`, `BooleanOperations`, compat `Flatten` and
the full bundle by 0.2 to 0.25 kB.

Reading a `Ray` and a `Multiline` from JSON, and drawing a ray that starts outside the box, raised every entry with
`Ray` in it by about 0.05 kB, and `Polygon`, `BooleanOperations` and the full bundle by 0.1 to 0.15 kB.

Until 2.0.0-alpha.5 the check bundled with rolldown, which drops unused classes that esbuild and webpack keep, so
it missed that `{ isSegment }` cost 100 kB minified there. Since the ESM build has one file per source module, the
check bundles with esbuild. esbuild's output is up to 0.9 kB larger than rolldown's, so the limits of `Polygon`,
`BooleanOperations`, compat `Flatten` and the full bundle went up by 0.85 to 1 kB. The sizes below and in
`baseline.json` were measured with rolldown.

| Entry | P3.7 size | Limit | 1.7.1 |
|---|---|---|---|
| `import { Point }` | 5.61 kB | 6 kB | 20.65 kB |
| `import { Segment }` | 5.61 kB | 6 kB | - |
| `import { Arc }` | 7.96 kB | 8.5 kB | - |
| `import { Matrix }` | 0.96 kB | 1 kB | - |
| `import { Box }` | 1.58 kB | 1.65 kB | - |
| `import { Polygon }` | 19.39 kB | 20 kB | 20.67 kB |
| `import { BooleanOperations }` | 19.51 kB | 20.1 kB | 20.66 kB |
| `full bundle (import *)` | 21.66 kB | 22.3 kB | 21.19 kB |
| compat: `import Flatten` | 21.67 kB | 22.3 kB | - |
| compat: `import { point }` | 5.62 kB | 6 kB | - |

## 1.7.1 baseline

`baseline.json` holds the sizes in bytes (brotli) of the `next` branch at 1.7.1 + fixes,
before any 2.0 refactoring. The CI job reports each entry against it. Then, importing `Point`
alone cost 97% of the full bundle, because every class registered itself on the global
`Flatten` object, so nothing could be shaken out.

Rebuild (`npm run build`) and run `npm run size` to check the limits. size-limit 14 needs
Node 22+.

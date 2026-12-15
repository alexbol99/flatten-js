# Bundle size budgets

`npm run size` measures what a bundler ships for typical imports of `dist/main.mjs` and
`dist/compat.mjs` (bundled with rolldown, minified, brotli-compressed), using
[size-limit](https://github.com/ai/size-limit). Entries and their limits are in
`.size-limit.json`. Since P3.7 the limits are enforced: CI fails when an entry grows past its
limit. The limits sit about 3% above the P3.7 sizes; raise one only with a reason in the PR.

| Entry | P3.7 size | Limit | 1.7.1 |
|---|---|---|---|
| `import { Point }` | 5.61 kB | 5.8 kB | 20.65 kB |
| `import { Segment }` | 5.61 kB | 5.8 kB | - |
| `import { Arc }` | 7.96 kB | 8.2 kB | - |
| `import { Matrix }` | 0.96 kB | 1 kB | - |
| `import { Box }` | 1.58 kB | 1.65 kB | - |
| `import { Polygon }` | 19.39 kB | 20 kB | 20.67 kB |
| `import { BooleanOperations }` | 19.51 kB | 20.1 kB | 20.66 kB |
| `full bundle (import *)` | 21.66 kB | 22.3 kB | 21.19 kB |
| compat: `import Flatten` | 21.67 kB | 22.3 kB | - |
| compat: `import { point }` | 5.62 kB | 5.8 kB | - |

## 1.7.1 baseline

`baseline.json` holds the sizes in bytes (brotli) of the `next` branch at 1.7.1 + fixes,
before any 2.0 refactoring. The CI job reports each entry against it. Then, importing `Point`
alone cost 97% of the full bundle, because every class registered itself on the global
`Flatten` object, so nothing could be shaken out.

Rebuild (`npm run build`) and run `npm run size` to check the limits. size-limit 14 needs
Node 22+.

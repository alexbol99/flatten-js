# Bundle size baseline (P1.5)

`npm run size` measures what a bundler ships for a few typical imports of
`dist/main.mjs` (bundled with rolldown, minified, brotli-compressed), using
[size-limit](https://github.com/ai/size-limit). Entries are configured in
`.size-limit.json`:

| Entry | What it measures |
|---|---|
| `import { Point }` | smallest realistic consumer |
| `import { Polygon }` | typical consumer |
| `import { BooleanOperations }` | heaviest algorithm module |
| `full bundle (import *)` | everything |

No `limit` is set, so the check only reports and never fails. Limits will be
added once the 2.0 port makes tree-shaking work (the plan's phase 3).

## Recorded baseline

`baseline.json` holds sizes in bytes (brotli) for the `next` branch at
1.7.1 + fixes, before any 2.0 refactoring:

| Entry | Size |
|---|---|
| `import { Point }` | 20.65 kB |
| `import { Polygon }` | 20.67 kB |
| `import { BooleanOperations }` | 20.66 kB |
| `full bundle (import *)` | 21.19 kB |

Importing `Point` alone costs 97% of the full bundle, because every class
registers itself on the global `Flatten` object, so nothing can be shaken out.

Rebuild (`npm run build`) and run `npm run size:record` to refresh the file.
size-limit 14 needs Node 22+.

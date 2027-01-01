# Examples

| Example | What it shows | How to run it |
| --- | --- | --- |
| [`node/`](node) | `import` and `require()` in Node.js | `npm install`, then `node polygon.mjs` or `node polygon.cjs` |
| [`browser/module.html`](browser/module.html) | ES module in a page without a bundler, with an import map | open the file in a browser |
| [`browser/script-tag.html`](browser/script-tag.html) | `<script>` tag and the global object (1.x style) | open the file in a browser |
| [`vite-react/`](vite-react) | React, TypeScript and Vite: drag a circle over a polygon and see the boolean operations | `npm install`, then `npm run dev` |

They install `@flatten-js/core@next`, the 2.0 prerelease. CI runs all of them against the package built from the same
commit (`npm run build && npm run check:examples`), so they cannot fall behind the library.

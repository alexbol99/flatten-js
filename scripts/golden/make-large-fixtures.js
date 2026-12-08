#!/usr/bin/env node
/**
 * Writes the large polygons of the golden corpus to test/golden/fixtures/large/*.wkt.
 * Run once; the .wkt files are the source of truth and are committed.
 *
 * Each polygon is star-shaped around its center (one vertex per angle step, radius > 0),
 * so it is simple by construction. Coordinates are integers. The radius is a smooth
 * wave plus seeded noise, so A and B cross a handful of times, not at every vertex.
 * Pure JS: does not use the library, so the fixtures do not depend on its behaviour.
 */
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, '../../test/golden/fixtures/large');

// mulberry32, deterministic
function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function blob(n, seed, cx, cy, phase) {
    const R = 1e6;
    const r = rng(seed);
    const pts = [];
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        const rad = R * (1 + 0.12 * Math.sin(5 * a + phase) + 0.05 * Math.sin(17 * a) + 0.002 * (r() - 0.5));
        pts.push([Math.round(cx + rad * Math.cos(a)), Math.round(cy + rad * Math.sin(a))]);
    }
    pts.push(pts[0]);
    return `POLYGON ((${pts.map(p => p.join(' ')).join(', ')}))\n`;
}

fs.mkdirSync(OUT, {recursive: true});
for (const [label, n] of [
    ['1k', 1000],
    ['10k', 10000],
    ['50k', 50000]
]) {
    fs.writeFileSync(path.join(OUT, `a-${label}.wkt`), blob(n, 1, 0, 0, 0));
    fs.writeFileSync(path.join(OUT, `b-${label}.wkt`), blob(n, 2, 400000, 150000, 1));
}
console.log(`wrote ${OUT}`);

#!/usr/bin/env node
/**
 * Records golden snapshots: test/golden/fixtures/<name>.json -> test/golden/snapshots/<name>.json
 *
 *   npm run golden:record              # all fixtures
 *   npm run golden:record -- classes   # only the named fixtures
 *
 * The snapshots are the 1.7.1 baseline for the 2.0 port. Re-recording them changes the
 * baseline, so do it only on purpose and explain the diff in the pull request.
 */
require('@babel/register');
const fs = require('fs');
const path = require('path');
const {listFixtures, loadFixture, SNAPSHOTS_DIR} = require('../../test/golden/lib/corpus');
const {computeSnapshot, formatSnapshot} = require('../../test/golden/lib/record');
const pkg = require('../../package.json');

const verbose = process.argv.includes('--verbose');
const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
const all = listFixtures();
for (const name of names) {
    if (!all.includes(name)) {
        console.error(`Unknown fixture "${name}". Known: ${all.join(', ')}`);
        process.exit(1);
    }
}

fs.mkdirSync(SNAPSHOTS_DIR, {recursive: true});
for (const name of names.length ? names : all) {
    const t0 = Date.now();
    const snapshot = computeSnapshot(loadFixture(name), {
        version: `${pkg.name}@${pkg.version}`,
        log: verbose ? (m) => console.log(`  ${m}`) : undefined
    });
    const file = path.join(SNAPSHOTS_DIR, `${name}.json`);
    fs.writeFileSync(file, formatSnapshot(snapshot));
    const kb = (fs.statSync(file).size / 1024).toFixed(0);
    console.log(`${name}: ${Object.keys(snapshot.unary).length} shapes, ${Object.keys(snapshot.binary).length} pairs, ${kb} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

#!/usr/bin/env node
/**
 * Checks that require() and import of the built package load the same file, so that an app that
 * mixes them gets one copy of every class (ADR 0001, section 5). Needs Node 20.19+ or 22.12+ and
 * a build in dist/. The package is resolved by its own name, through the exports map.
 */
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
let failed = false;

for (const entry of ['@flatten-js/core', '@flatten-js/core/compat']) {
    const imported = await import(entry);
    const required = require(entry);
    const same = imported.Polygon === required.Polygon;
    console.log(`${entry}: ${same ? 'one copy' : 'TWO COPIES'}`);
    if (!same) failed = true;
}

process.exitCode = failed ? 1 : 0;

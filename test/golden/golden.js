/**
 * Golden runner (milestone P1.2 of the 2.0 plan).
 *
 * Replays every item of test/golden/snapshots/<fixture>.json against the current code and fails
 * on any difference from the 1.7.1 results. See test/golden/README.md.
 *
 * Shapes marked "tier": "full" in a fixture (the 10k and 50k-edge polygons) take minutes in
 * 1.7.1, so `npm test` skips every item that uses them. `npm run golden:full` (GOLDEN=full)
 * replays everything; CI runs it in its own job.
 */
import {expect} from 'chai';
import fs from 'fs';
import path from 'path';
import {listFixtures, loadFixture, loadMatrices, SNAPSHOTS_DIR} from './lib/corpus';
import {listItems} from './lib/record';
import {compare, normalize, formatDiffs} from './lib/compare';

const FULL = process.env.GOLDEN === 'full';
const ONLY = (process.env.GOLDEN_FIXTURES || '').split(',').filter(Boolean);

function itemShapeIds(item) {
    return item.section === 'unary' ? [item.key] : item.key.split('|');
}

describe('#Golden corpus (1.7.1 snapshots)', {timeout: 60 * 60 * 1000}, function () {
    const matrices = loadMatrices();

    describe('compare()', function () {
        it('accepts identical values and -0 for 0', function () {
            expect(compare({a: [1, 0, 'x']}, normalize({a: [1, -0, 'x']}))).to.deep.equal([]);
        });
        it('reports changed numbers, order, keys and lengths with their path', function () {
            const diffs = compare({a: [1, 2], b: {x: 1, y: 2}, c: 3}, {a: [2, 1, 0], b: {y: 2, x: 1}, d: 3});
            expect(diffs.map(d => d.path)).to.deep.equal(['(root)', '.a.length', '.a[0]', '.a[1]', '.b']);
        });
        it('matches a library crash by type only, a library error by message too', function () {
            expect(
                compare({$error: 'x is undefined', type: 'TypeError'}, {$error: 'other wording', type: 'TypeError'})
            ).to.deep.equal([]);
            expect(
                compare({$error: 'x is undefined', type: 'TypeError'}, {$error: 'x is undefined', type: 'RangeError'})
            ).to.have.length(1);
            expect(
                compare({$error: 'Abstract method', type: 'Error'}, {$error: 'Other', type: 'Error'})
            ).to.have.length(1);
            expect(compare({$error: 'x', type: 'TypeError'}, 5)).to.have.length(1);
        });
    });

    for (const name of listFixtures()) {
        if (ONLY.length && !ONLY.includes(name)) continue;
        const fixture = loadFixture(name);
        const file = path.join(SNAPSHOTS_DIR, `${name}.json`);

        describe(name, function () {
            const snapshot = JSON.parse(fs.readFileSync(file, 'utf8'));
            const items = listItems(fixture);

            it('snapshot holds exactly the items the fixture defines', function () {
                expect(snapshot.fixture).to.equal(name);
                for (const section of ['unary', 'binary']) {
                    const defined = items.filter(i => i.section === section).map(i => i.key);
                    expect(Object.keys(snapshot[section]), `${section} items`).to.deep.equal(defined);
                }
            });

            for (const item of items) {
                const slow = itemShapeIds(item).some(id => fixture.shapes.get(id).tier === 'full');
                const title = `${item.section} ${item.key.replace('|', ' | ')}`;
                if (slow && !FULL) {
                    it.skip(`${title} (full tier: npm run golden:full)`);
                    continue;
                }
                it(title, function () {
                    const expected = snapshot[item.section][item.key];
                    const diffs = compare(
                        expected,
                        normalize(item.run(matrices)),
                        `${name}.${item.section}["${item.key}"]`
                    );
                    if (diffs.length) expect.fail(formatDiffs(diffs));
                });
            }
        });
    }
});

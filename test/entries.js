/**
 * The two entries of the package (P3.7): the main entry (index.ts) has named exports only and no
 * side effects; the compat entry (src/compat/index.ts) keeps the 1.x surface: the default Flatten
 * object, the lowercase factories and every named export of the main entry.
 * Consumer needs from api/consumer-usage.md: the default import, toJSON round-trips, and shapes
 * from one entry working with classes from the other.
 */
'use strict';

import {expect} from 'chai';
import * as Main from '../index';
import * as Compat from '../src/compat/index';
import Flatten from '../src/compat/index';
import {Box as CompatBox} from '../src/compat/box';
import * as Constants from '../src/utils/constants';

const FACTORIES = [
    'point',
    'vector',
    'segment',
    'line',
    'ray',
    'circle',
    'arc',
    'box',
    'matrix',
    'multiline',
    'polygon'
];

describe('#Entries', function () {
    describe('main entry', function () {
        it('has no default export', function () {
            expect(Main).to.not.have.property('default');
        });
        it('has no lowercase factories', function () {
            for (const name of FACTORIES) expect(Main, name).to.not.have.property(name);
        });
        it('exports every constant of utils/constants', function () {
            for (const name of Object.keys(Constants)) expect(Main, name).to.have.property(name, Constants[name]);
        });
    });

    describe('compat entry', function () {
        it('re-exports every named export of the main entry, as the same objects', function () {
            for (const [name, value] of Object.entries(Main)) expect(Compat[name], name).to.equal(value);
        });
        it('exports the lowercase factories, which build main-entry classes', function () {
            for (const name of FACTORIES) expect(Compat[name], name).to.be.a('function');
            expect(Compat.point(1, 2)).to.be.instanceof(Main.Point);
            expect(Compat.segment(0, 0, 1, 1)).to.be.instanceof(Main.Segment);
            expect(Compat.box(0, 0, 1, 1)).to.be.instanceof(Main.Box);
            expect(
                Compat.polygon([
                    [0, 0],
                    [1, 0],
                    [0, 1]
                ])
            ).to.be.instanceof(Main.Polygon);
        });
        it('has no Inversion, which moved to @flatten-js/inversion', function () {
            for (const entry of [Main, Compat, Flatten]) expect(entry).to.not.have.any.keys('Inversion', 'inversion');
        });
        it('default Flatten object holds the 1.x members, sharing classes with the main entry', function () {
            for (const name of [
                'Point',
                'Vector',
                'Segment',
                'Line',
                'Ray',
                'Circle',
                'Arc',
                'Rect',
                'Edge',
                'Face',
                'Multiline',
                'Polygon',
                'Matrix',
                'PlanarSet',
                'Distance',
                'Errors',
                'Utils',
                'BooleanOperations',
                'Relations',
                'parseWKT',
                'isWktString'
            ]) {
                expect(Flatten[name], name).to.equal(Main[name]);
            }
            for (const name of FACTORIES.filter(f => f !== 'box')) expect(Flatten[name], name).to.equal(Compat[name]);
            for (const name of Object.keys(Constants)) expect(Flatten, name).to.have.property(name, Constants[name]);
        });
        it('Flatten.Box is the 1.x Box, a subclass of the 2.0 Box', function () {
            expect(Flatten.Box).to.equal(CompatBox);
            expect(Flatten.box(0, 0, 1, 1)).to.be.instanceof(CompatBox);
            expect(Flatten.box(0, 0, 1, 1)).to.be.instanceof(Main.Box);
        });
        it('Flatten.DP_TOL reads and writes the library tolerance', function () {
            const tol = Main.Utils.getTolerance();
            expect(Flatten.DP_TOL).to.equal(tol);
            try {
                Flatten.DP_TOL = 0.001;
                expect(Main.Utils.getTolerance()).to.equal(0.001);
            } finally {
                Main.Utils.setTolerance(tol);
            }
        });
    });

    describe('shapes cross the entries', function () {
        it('toJSON() of a compat-built polygon round-trips through the main entry', function () {
            const p1 = new Flatten.Polygon([
                Flatten.point(0, 0),
                Flatten.point(4, 0),
                Flatten.point(4, 4),
                Flatten.point(0, 4)
            ]);
            p1.addFace([Flatten.circle(Flatten.point(2, 2), 1).toArc(false)]);
            const p2 = new Main.Polygon(JSON.parse(JSON.stringify(p1.toJSON())));
            expect(p2.toJSON()).to.deep.equal(p1.toJSON());
            expect(p2.area()).to.equal(p1.area());
        });
        it('boolean operations and relations take shapes from both entries', function () {
            const a = new Main.Polygon(new Main.Rect(0, 0, 2, 2));
            const b = Compat.polygon(new Main.Rect(1, 1, 2, 2));
            expect(Flatten.BooleanOperations.unify(a, b).area()).to.equal(7);
            expect(Main.Relations.intersect(a, b)).to.be.true;
            expect(
                Compat.point(1, 1).distanceTo(new Main.Segment(new Main.Point(0, 0), new Main.Point(2, 0)))[0]
            ).to.equal(1);
        });
    });
});

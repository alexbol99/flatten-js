'use strict';

// MIGRATION.md, "Boolean operations and relations": the example, and each row in 1.7.1 and in 2.0

import {expect} from 'chai';
import Flatten1x from 'flatten-js-1x';
import {BooleanOperations, Circle, Errors, Line, Point, Polygon, Relations, Vector} from '../../index';

const SQUARE_A = [
    [0, 0],
    [4, 0],
    [4, 4],
    [0, 4]
];
// Wound the other way than SQUARE_A
const SQUARE_B = [
    [2, 2],
    [2, 6],
    [6, 6],
    [6, 2]
];

describe('#Migration: boolean operations and relations', function () {
    it('the guide example', function () {
        const a = new Polygon(SQUARE_A);
        const b = new Polygon(SQUARE_B);
        if (a.orientation() !== b.orientation()) b.reverse();
        expect(BooleanOperations.unify(a, b).area()).to.equal(28);
    });
    it('operands with opposite orientation: a wrong result in 1.x, an error in 2.0', function () {
        const old = [new Flatten1x.Polygon(SQUARE_A), new Flatten1x.Polygon(SQUARE_B)];
        expect(Flatten1x.BooleanOperations.unify(...old).area()).to.equal(0);
        expect(() => BooleanOperations.unify(new Polygon(SQUARE_A), new Polygon(SQUARE_B))).to.throw(
            Errors.OPPOSITE_POLYGON_ORIENTATION.message
        );
    });
    it('islands with different orientation throw', function () {
        const islands = new Polygon([SQUARE_A, SQUARE_B.map(([x, y]) => [x + 10, y])]);
        expect(() => BooleanOperations.unify(islands, new Polygon(SQUARE_A))).to.throw(
            Errors.DIFFERENT_FACE_ORIENTATION.message
        );
    });
    it('relations do not depend on orientation', function () {
        const old = [new Flatten1x.Polygon(SQUARE_A), new Flatten1x.Polygon(SQUARE_A).reverse()];
        expect(Flatten1x.Relations.equal(...old)).to.equal(false);
        expect(Relations.equal(new Polygon(SQUARE_A), new Polygon(SQUARE_A).reverse())).to.equal(true);
    });
    it('E2I of a line and a circle is an array', function () {
        const relate = F =>
            F.Relations.relate(new F.Line(new F.Point(0, 0), new F.Vector(0, 1)), new F.Circle(new F.Point(0, 0), 1));
        expect(relate(Flatten1x).E2I).to.not.be.an('array');
        expect(relate(Flatten1x).toString()).to.equal('TTT******');
        const de9im = relate({Relations, Line, Point, Vector, Circle});
        expect(de9im.E2I).to.be.an('array').with.lengthOf(1);
        expect(de9im.toString()).to.equal('TTT***T**');
    });
});

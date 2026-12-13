'use strict';

// ADR 0001, section 2: the polygon group (Rect, Edge, Face, Polygon, Multiline, the boolean operations,
// relations, ray shooting, Inversion, parseWKT) works when its modules are imported directly, without
// index.js and without the Flatten registry.
// This file must not import index.js.

import {expect} from 'chai';
import Flatten from '../../src/flatten';
import {Point} from '../../src/classes/point';
import {Vector} from '../../src/classes/vector';
import {Segment} from '../../src/classes/segment';
import {Line} from '../../src/classes/line';
import {Circle} from '../../src/classes/circle';
import {Arc} from '../../src/classes/arc';
import {Rect} from '../../src/classes/rect';
import {Edge} from '../../src/classes/edge';
import {Face} from '../../src/classes/face';
import {Polygon, polygon} from '../../src/classes/polygon';
import {Multiline, multiline} from '../../src/classes/multiline';
import {Inversion, inversion} from '../../src/classes/inversion';
import {Distance} from '../../src/algorithms/distance';
import {ray_shoot} from '../../src/algorithms/ray_shooting';
import * as BooleanOperations from '../../src/algorithms/boolean_op';
import * as Relations from '../../src/algorithms/relation';
import {parseWKT, isWktString} from '../../src/utils/parseWKT';
import {INSIDE, OUTSIDE, BOUNDARY, ORIENTATION} from '../../src/utils/constants';

const square = (x, y, size) =>
    new Polygon([
        [x, y],
        [x + size, y],
        [x + size, y + size],
        [x, y + size]
    ]);

describe('#Polygon group without the registry', function () {
    it('Registry is not populated in this test file', function () {
        for (const name of ['Edge', 'Face', 'Polygon', 'Multiline', 'Distance', 'Inversion', 'parseWKT']) {
            expect(Flatten[name], name).to.be.undefined;
        }
    });
    it('Polygon: construct from points, circle and rect; faces, edges, area, factory', function () {
        const p = square(0, 0, 4);
        expect(p.area()).to.equal(16);
        expect(p.faces.size).to.equal(1);
        expect(p.edges.size).to.equal(4);
        const face = [...p.faces][0];
        expect(face).to.be.instanceof(Face);
        expect(face.first).to.be.instanceof(Edge);
        expect(face.orientation()).to.equal(ORIENTATION.CCW);
        expect(new Polygon(new Circle(new Point(0, 0), 1)).edges.size).to.equal(1);
        expect(new Polygon(new Rect(0, 0, 2, 3)).area()).to.equal(6);
        expect(
            polygon([
                [0, 0],
                [1, 0],
                [0, 1]
            ]).area()
        ).to.equal(0.5);
        expect(p.clone().toJSON()).to.deep.equal(p.toJSON());
    });
    it('Polygon: contains, ray shooting, distance and intersections', function () {
        const p = square(0, 0, 4);
        expect(p.contains(new Point(1, 1))).to.be.true;
        expect(ray_shoot(p, new Point(1, 1))).to.equal(INSIDE);
        expect(ray_shoot(p, new Point(5, 1))).to.equal(OUTSIDE);
        expect(ray_shoot(p, new Point(4, 1))).to.equal(BOUNDARY);
        expect(p.distanceTo(new Point(6, 1))[0]).to.equal(2);
        expect(new Point(6, 1).distanceTo(p)[0]).to.equal(2);
        expect(new Circle(new Point(8, 2), 1).distanceTo(p)[0]).to.equal(3);
        expect(p.distanceTo(square(6, 0, 1))[0]).to.equal(2);
        expect(Distance.point2polygon(new Point(6, 1), p)[0]).to.equal(2);
        expect(p.intersect(new Line(new Point(0, 2), new Vector(0, 1)))).to.have.lengthOf(2);
        expect(new Segment(new Point(-1, 2), new Point(5, 2)).intersect(p)).to.have.lengthOf(2);
        expect(new Arc(new Point(4, 2), 1, 0, 2 * Math.PI).intersect(p)).to.have.lengthOf(2);
        expect(p.intersect(square(2, 2, 4))).to.have.lengthOf(2);
    });
    it('Polygon: transforms and cut', function () {
        const p = square(0, 0, 4);
        expect(p.translate(new Vector(1, 1)).box.xmin).to.equal(1);
        expect(p.rotate(Math.PI / 2).area()).to.be.closeTo(16, 1e-9);
        expect(p.scale(2, 2).area()).to.equal(64);
        expect(p.cutWithLine(new Line(new Point(2, 0), new Vector(1, 0))).faces.size).to.equal(2);
    });
    it('Rect: rotate returns a Polygon', function () {
        const r = new Rect(0, 0, 2, 2).rotate(Math.PI / 4);
        expect(r).to.be.instanceof(Polygon);
        expect(r.area()).to.be.closeTo(4, 1e-9);
    });
    it('Boolean operations and relations', function () {
        const a = square(0, 0, 4);
        const b = square(2, 2, 4);
        expect(BooleanOperations.unify(a, b).area()).to.equal(28);
        expect(BooleanOperations.subtract(a, b).area()).to.equal(12);
        expect(BooleanOperations.intersect(a, b).area()).to.equal(4);
        expect(Relations.intersect(a, b)).to.be.true;
        expect(Relations.disjoint(a, square(10, 10, 1))).to.be.true;
        expect(Relations.inside(square(1, 1, 1), a)).to.be.true;
        expect(Relations.relate(a, square(1, 1, 1)).toString()).to.equal('TTTFFTFF*');
    });
    it('Multiline: construct, split, distance, intersect and factory', function () {
        const m = new Multiline([
            new Segment(new Point(0, 0), new Point(2, 0)),
            new Segment(new Point(2, 0), new Point(2, 2))
        ]);
        expect(m.length).to.equal(4);
        expect(m.split(new Point(1, 0))).to.have.lengthOf(2);
        expect(m.distanceTo(new Point(1, 1))[0]).to.equal(1);
        expect(new Point(1, 1).distanceTo(m)[0]).to.equal(1);
        expect(m.intersect(new Line(new Point(1, 0), new Vector(1, 0)))).to.have.lengthOf(1);
        expect(multiline([new Line(new Point(0, 0), new Vector(0, 1))]).isInfinite).to.be.true;
        expect(square(0, 0, 4).cut(new Multiline([new Line(new Point(2, 0), new Vector(1, 0))])).faces.size).to.equal(
            2
        );
    });
    it('Inversion and parseWKT', function () {
        const inv = new Inversion(new Circle(new Point(0, 0), 2));
        expect(inv.inverse(new Point(4, 0)).equalTo(new Point(1, 0))).to.be.true;
        expect(inversion(new Circle(new Point(0, 0), 1))).to.be.instanceof(Inversion);
        expect(isWktString('POLYGON((0 0,1 0,1 1,0 0))')).to.be.true;
        expect(parseWKT('POLYGON((0 0,4 0,4 4,0 4,0 0))').area()).to.equal(16);
    });
});

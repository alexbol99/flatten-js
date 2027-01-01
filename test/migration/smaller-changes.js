'use strict';

// MIGRATION.md, "SVG output" and "Smaller changes": each row in 1.7.1 and in 2.0

import {expect} from 'chai';
import Flatten1x from 'flatten-js-1x';
import * as Flatten2 from '../../index';

const {Errors} = Flatten2;

/** Runs the same code on both versions */
const both = fn => [fn(Flatten1x), fn(Flatten2)];

describe('#Migration: SVG output', function () {
    it('values are escaped', function () {
        const [old, now] = both(F => new F.Segment(0, 0, 1, 0).svg({id: 'a"b<c'}));
        expect(old).to.contain('id="a"b<c"');
        expect(now).to.contain('id="a&quot;b&lt;c"');
    });
    it('camelCase attributes of SVG keep their names', function () {
        const [old, now] = both(F => new F.Segment(0, 0, 1, 0).svg({viewBox: '0 0 1 1', strokeWidth: 2}));
        expect(old).to.contain('view-box=').and.to.contain('stroke-width=');
        expect(now).to.contain('viewBox=').and.to.contain('stroke-width=');
    });
    it('stroke: null leaves stroke out', function () {
        const [old, now] = both(F => new F.Segment(0, 0, 1, 0).svg({stroke: null}));
        expect(old).to.contain('stroke="black"');
        expect(now).to.not.contain('stroke');
    });
    it('point.svg() writes the radius once', function () {
        const [old, now] = both(F => new F.Point(0, 0).svg({r: 5}).match(/ r="5"/g).length);
        expect([old, now]).to.deep.equal([2, 1]);
    });
    it('ray.svg(box) draws a ray that starts outside the box', function () {
        const [old, now] = both(F => new F.Ray(new F.Point(-5, 1), new F.Vector(0, 1)).svg(new F.Box(0, 0, 4, 4)));
        expect(old).to.equal('');
        expect(now).to.contain('x1="0" y1="1" x2="4" y2="1"');
    });
    it('other output is the same', function () {
        const [old, now] = both(F => new F.Circle(new F.Point(1, 2), 3).svg({id: 'c', className: 'k', fill: 'red'}));
        expect(now).to.equal(old);
    });
});

describe('#Migration: smaller changes', function () {
    it('ray.split(ray.start) returns a copy', function () {
        const [old, now] = both(F => {
            const ray = new F.Ray(new F.Point(0, 0), new F.Vector(0, 1));
            const parts = ray.split(ray.start);
            return [parts.length, parts[0] === ray];
        });
        expect(old).to.deep.equal([1, true]);
        expect(now).to.deep.equal([1, false]);
    });
    it('circle.center returns a copy', function () {
        const [old, now] = both(F => {
            const circle = new F.Circle(new F.Point(0, 0), 1);
            return circle.center === circle.pc;
        });
        expect(old).to.equal(true);
        expect(now).to.equal(false);
    });
    it('arc.distanceTo(line)', function () {
        const outside = F =>
            new F.Arc(new F.Point(0, 0), 1, 0, Math.PI / 2, true).distanceTo(
                new F.Line(new F.Point(-5, 0), new F.Vector(1, 0))
            );
        expect(() => outside(Flatten1x)).to.throw(TypeError);
        expect(outside(Flatten2)[0]).to.be.closeTo(5, 1e-9);
        const [old, now] = both(F =>
            new F.Arc(new F.Point(0, 0), 1, -1, 1, true).distanceTo(new F.Line(new F.Point(5, 0), new F.Vector(1, 0)))
        );
        expect(old[1].start.x).to.be.closeTo(5, 1e-9);
        expect(now[1].start.x).to.be.closeTo(1, 1e-9);
    });
    it('parseWKT() of several LINESTRING records', function () {
        const [old, now] = both(F => F.parseWKT('LINESTRING (0 0, 1 1)\nLINESTRING (2 2, 3 3)'));
        expect(old[0]).to.be.instanceof(Flatten1x.Edge);
        expect(now).to.have.lengthOf(2);
        expect(now[0]).to.be.instanceof(Flatten2.Multiline);
    });
    it('circle.contains()', function () {
        const contains = shape => both(F => new F.Circle(new F.Point(0, 0), 5).contains(shape(F)));
        const triangle = [
            [0, 0],
            [1, 0],
            [1, 1]
        ];
        expect(contains(F => new F.Polygon(triangle))).to.deep.equal([undefined, true]);
        expect(contains(F => new F.Line())).to.deep.equal([undefined, false]);
        expect(contains(F => new F.Circle(new F.Point(2, 0), 3))).to.deep.equal([false, true]);
        expect(contains(F => new F.Arc(new F.Point(0, 0), 5, 0, 1, true))).to.deep.equal([false, true]);
    });
    it('circle.transform() scales the radius, an uneven scale throws', function () {
        const transform = (F, sx, sy) => new F.Circle(new F.Point(0, 0), 1).transform(new F.Matrix().scale(sx, sy));
        expect(transform(Flatten1x, 2, 2).r).to.equal(1);
        expect(transform(Flatten2, 2, 2).r).to.equal(2);
        expect(transform(Flatten1x, 2, 3).r).to.equal(1);
        expect(() => transform(Flatten2, 2, 3)).to.throw(Errors.OPERATION_IS_NOT_SUPPORTED.message);
    });
    it('arc.sortPoints() sorts from the start of the arc', function () {
        const [old, now] = both(F => {
            const arc = new F.Arc(new F.Point(0, 0), 1, 1, 0, false);
            return arc.sortPoints([arc.end, arc.middle(), arc.start])[0].equalTo(arc.start);
        });
        expect([old, now]).to.deep.equal([false, true]);
    });
    it('a polygon that touches itself at a point is valid', function () {
        const bowTie = [
            [0, 0],
            [2, 2],
            [4, 0],
            [4, 4],
            [2, 2],
            [0, 4]
        ];
        expect(both(F => new F.Polygon(bowTie).isValid())).to.deep.equal([false, true]);
    });
    it('normalize() of a very short vector', function () {
        expect(() => new Flatten1x.Vector(1e-8, 0).normalize()).to.throw('Zero division');
        expect(new Flatten2.Vector(1e-8, 0).normalize()).to.include({x: 1, y: 0});
        expect(() => new Flatten2.Vector(0, 0).normalize()).to.throw('Zero division');
    });
    it('distanceTo() of a segment shorter than the tolerance', function () {
        const distance = F => new F.Segment(0, 0, 1e-8, 0).distanceTo(new F.Circle(new F.Point(5, 0), 1))[0];
        expect(() => distance(Flatten1x)).to.throw('Illegal Parameters');
        expect(distance(Flatten2)).to.be.closeTo(4, 1e-6);
    });
    it('distanceTo() of a value that is not a shape', function () {
        const {Point} = Flatten2;
        expect(new Flatten1x.Point(0, 0).distanceTo({x: 3, y: 4})).to.equal(undefined);
        expect(() => new Point(0, 0).distanceTo({x: 3, y: 4})).to.throw(Errors.UNSUPPORTED_SHAPE_TYPE.message);
        expect(new Point(0, 0).distanceTo(new Point({x: 3, y: 4}))[0]).to.equal(5);
    });
    it('removed methods', function () {
        const {Edge, Point, Polygon, Segment, SmartIntersections, INSIDE, OVERLAP_SAME} = Flatten2;
        expect(new Segment(0, 0, 2, 0).distanceToPoint).to.equal(undefined);
        expect(new Segment(0, 0, 2, 0).distanceTo(new Point(1, 3))[0]).to.equal(3);

        expect(Edge.prototype.setInclusion).to.equal(undefined);
        expect(Edge.prototype.setOverlap).to.equal(undefined);
        const square = new Polygon(new Segment(0, 0, 4, 4).box);
        expect(SmartIntersections.setEdgeInclusion(new Edge(new Segment(1, 1, 2, 2)), square)).to.equal(INSIDE);
        const edges = [new Edge(new Segment(0, 0, 1, 0)), new Edge(new Segment(0, 0, 1, 0))];
        for (const edge of edges) edge.bv = 2;
        SmartIntersections.setEdgeOverlap(...edges);
        expect(edges[0].overlap).to.equal(OVERLAP_SAME);
    });
});

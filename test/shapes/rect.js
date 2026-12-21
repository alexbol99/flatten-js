'use strict';

import {expect} from 'chai';
import Flatten, {
    Arc,
    Box,
    Circle,
    Line,
    Matrix,
    Multiline,
    PlanarSet,
    Point,
    Polygon,
    Rect,
    Relations,
    Segment,
    Vector
} from '../../src/compat/index';

describe('#Flatten.Rect', function () {
    describe('constructor', function () {
        it('creates an empty rectangle at the origin', function () {
            expect(new Rect()).to.deep.include({x: 0, y: 0, width: 0, height: 0});
        });
        it('takes x, y, width, height', function () {
            const r = new Rect(1, 2, 3, 4);
            expect(r).to.deep.include({x: 1, y: 2, width: 3, height: 4});
            expect([r.xmin, r.ymin, r.xmax, r.ymax]).to.deep.equal([1, 2, 4, 6]);
        });
        it('takes a box or any object with xmin..ymax', function () {
            expect(new Rect(new Box(1, 2, 4, 6))).to.deep.include({x: 1, y: 2, width: 3, height: 4});
            expect(new Rect({xmin: 1, ymin: 2, xmax: 4, ymax: 6})).to.deep.include({x: 1, y: 2, width: 3, height: 4});
        });
        it('takes its own JSON', function () {
            const r = new Rect(1, 2, 3, 4);
            expect(new Rect(JSON.parse(JSON.stringify(r)))).to.deep.include({x: 1, y: 2, width: 3, height: 4});
        });
        it('throws on illegal parameters', function () {
            expect(() => new Rect(1, 2)).to.throw();
            expect(() => new Rect('a', 1, 2, 3)).to.throw();
            expect(() => new Rect({x: 1})).to.throw();
        });
        it('normalizes negative width and height in xmin..ymax', function () {
            const r = new Rect(4, 6, -3, -4);
            expect([r.xmin, r.ymin, r.xmax, r.ymax]).to.deep.equal([1, 2, 4, 6]);
        });
    });
    it('is a shape: brand, name, toJSON, box, center, clone', function () {
        const r = new Rect(0, 0, 2, 4);
        expect(r.name).to.equal('rect');
        expect(JSON.parse(JSON.stringify(r))).to.deep.equal({x: 0, y: 0, width: 2, height: 4, name: 'rect'});
        expect(r.box).to.be.an.instanceof(Box);
        expect(r.box).to.deep.equal({xmin: 0, ymin: 0, xmax: 2, ymax: 4});
        expect(r.center.equalTo(new Point(1, 2))).to.equal(true);
        const c = r.clone();
        expect(c).to.be.an.instanceof(Rect);
        expect(c).not.to.equal(r);
        expect(c).to.deep.equal(r);
    });
    it('toPoints and toSegments go counterclockwise from the lower left corner', function () {
        const r = new Rect(0, 0, 2, 1);
        expect(r.toPoints().map(p => [p.x, p.y])).to.deep.equal([
            [0, 0],
            [2, 0],
            [2, 1],
            [0, 1]
        ]);
        const segs = r.toSegments();
        expect(segs.length).to.equal(4);
        expect(segs[0].start.equalTo(new Point(0, 0))).to.equal(true);
        expect(segs[3].end.equalTo(new Point(0, 0))).to.equal(true);
    });
    describe('contains', function () {
        const r = new Rect(0, 0, 10, 10);
        it('point, segment, circle, rect and box', function () {
            expect(r.contains(new Point(0, 5))).to.equal(true);
            expect(r.contains(new Point(11, 5))).to.equal(false);
            expect(r.contains(new Segment(new Point(1, 1), new Point(9, 9)))).to.equal(true);
            expect(r.contains(new Circle(new Point(5, 5), 5))).to.equal(true);
            expect(r.contains(new Circle(new Point(5, 5), 6))).to.equal(false);
            expect(r.contains(new Rect(1, 1, 2, 2))).to.equal(true);
            expect(r.contains(new Box(1, 1, 12, 2))).to.equal(false);
        });
        it('arc contained in rect', function () {
            let arc = new Arc(new Point(1, 1), 1, 0, Math.PI / 4, true);
            expect(r.contains(arc)).to.equal(true);
        });
        it('arc fully outside', function () {
            let arc = new Arc(new Point(20, 20), 1, 0, Math.PI / 4, false);
            expect(r.contains(arc)).to.equal(false);
        });
        it('middle of arc partly outside', function () {
            let arc = new Arc(new Point(1, 1), 10, 0, Math.PI / 4, false);
            expect(r.contains(arc)).to.equal(false);
        });
        it('endpoint of arc outside', function () {
            let arc = new Arc(new Point(11, 11), 5, Math.PI, (Math.PI / 2) * 3, false);
            expect(r.contains(arc)).to.equal(false);
        });
        it('line and ray are never contained; polygon and multiline by their extent', function () {
            expect(r.contains(new Line(new Point(0, 0), new Point(1, 1)))).to.equal(false);
            expect(r.contains(new Polygon(new Box(1, 1, 2, 2)))).to.equal(true);
            expect(r.contains(new Multiline([new Segment(1, 1, 2, 2), new Segment(2, 2, 3, 1)]))).to.equal(true);
        });
    });
    describe('intersect returns boundary points', function () {
        const r = new Rect(0, 0, 10, 10);
        it('with a segment, both ways', function () {
            const seg = new Segment(new Point(5, -5), new Point(5, 15));
            expect(r.intersect(seg).length).to.equal(2);
            expect(seg.intersect(r).length).to.equal(2);
        });
        it('with a line, a circle and an arc', function () {
            expect(r.intersect(new Line(new Point(5, 5), new Vector(1, 0))).length).to.equal(2);
            expect(r.intersect(new Circle(new Point(0, 5), 1)).length).to.equal(2);
            expect(new Circle(new Point(0, 5), 1).intersect(r).length).to.equal(2);
            expect(r.intersect(new Arc(new Point(0, 5), 1, -Math.PI / 2, Math.PI / 2, true)).length).to.equal(2);
        });
        it('with another rect', function () {
            expect(r.intersect(new Rect(5, 5, 10, 10)).length).to.equal(2);
        });
        it('with a point: the point if contained', function () {
            expect(r.intersect(new Point(1, 1)).length).to.equal(1);
            expect(r.intersect(new Point(-1, 1)).length).to.equal(0);
        });
    });
    describe('distanceTo', function () {
        it('point, both ways', function () {
            const r = new Rect(-30, -30, 50, 50);
            const [dist, shortest_segment] = r.distanceTo(new Point(30, 0));
            expect(dist).to.equal(10);
            expect(shortest_segment).to.deep.equal({ps: {x: 20, y: 0}, pe: {x: 30, y: 0}});
            const [dist2, segment2] = new Point(30, 0).distanceTo(r);
            expect(dist2).to.equal(10);
            expect(segment2).to.deep.equal({ps: {x: 30, y: 0}, pe: {x: 20, y: 0}});
        });
        it('returns zero for rectangles with intersecting boundaries (issue #210)', function () {
            const a = new Rect(new Box(11.997102737426758, 6.649463176727295, 13.695880889892578, 7.980637073516846));
            const b = new Rect(new Box(13.374691009521484, 6.007083415985107, 15.073468208312988, 7.338257312774658));
            expect(a.distanceTo(b)[0]).to.equal(0);
        });
        it('returns the boundary gap and a segment from the calling rect (issue #210)', function () {
            const [dist, shortest_segment] = new Rect(0, 0, 1, 1).distanceTo(new Rect(3, 0, 1, 1));
            expect(dist).to.equal(2);
            expect(shortest_segment).to.deep.equal({ps: {x: 1, y: 0}, pe: {x: 3, y: 0}});
        });
        it('segment, circle, arc, polygon, multiline and planar set', function () {
            const r = new Rect(0, 0, 1, 1);
            const [d1, s1] = new Segment(new Point(-2, 0.5), new Point(-1, 0.5)).distanceTo(r);
            expect(d1).to.equal(1);
            expect(s1).to.deep.equal({ps: {x: -1, y: 0.5}, pe: {x: 0, y: 0.5}});
            expect(new Circle(new Point(3, 0.5), 1).distanceTo(r)[0]).to.equal(1);
            expect(new Arc(new Point(3, 0.5), 1, Math.PI / 2, (Math.PI * 3) / 2, true).distanceTo(r)[0]).to.equal(1);
            expect(new Polygon(new Box(3, 0, 4, 1)).distanceTo(r)[0]).to.equal(2);
            expect(r.distanceTo(new Polygon(new Box(3, 0, 4, 1)))[0]).to.equal(2);
            expect(new Multiline([new Segment(3, 0.5, 4, 0.5)]).distanceTo(r)[0]).to.equal(2);
            const set = new PlanarSet();
            set.add(new Segment(3, 0.5, 4, 0.5));
            expect(r.distanceTo(set)[0]).to.equal(2);
        });
    });
    describe('transformations', function () {
        it('translate returns a Rect', function () {
            const r = new Rect(0, 0, 2, 1);
            expect(r.translate(1, 2)).to.be.an.instanceof(Rect);
            expect(r.translate(1, 2)).to.deep.include({x: 1, y: 2, width: 2, height: 1});
            expect(r.translate(new Vector(1, 2))).to.deep.include({x: 1, y: 2, width: 2, height: 1});
        });
        it('scale returns a Rect', function () {
            const r = new Rect(1, 1, 2, 1);
            expect(r.scale(2, 3)).to.be.an.instanceof(Rect);
            expect(r.scale(2, 3)).to.deep.include({x: 2, y: 3, width: 4, height: 3});
            expect(r.scale(-1, 1)).to.deep.include({x: -3, y: 1, width: 2, height: 1});
        });
        it('rotate returns a Polygon', function () {
            const p = new Rect(0, 0, 2, 1).rotate(Math.PI / 2);
            expect(p).to.be.an.instanceof(Polygon);
            expect(p.area()).to.be.closeTo(2, 1e-9);
            const b = p.box;
            expect(b.xmin).to.be.closeTo(-1, 1e-9);
            expect(b.ymax).to.be.closeTo(2, 1e-9);
        });
        it('rotate around a center', function () {
            const p = new Rect(0, 0, 2, 2).rotate(Math.PI / 4, new Point(1, 1));
            expect(p.box.xmin).to.be.closeTo(1 - Math.SQRT2, 1e-9);
        });
        it('transform returns a Polygon', function () {
            const p = new Rect(0, 0, 2, 1).transform(new Matrix().scale(2, 2));
            expect(p).to.be.an.instanceof(Polygon);
            expect(p.area()).to.be.closeTo(8, 1e-9);
        });
    });
    it('Polygon can be constructed from a Rect', function () {
        const polygon = new Polygon(new Rect(0, 0, 2, 1));
        expect(polygon.area()).to.equal(2);
        expect([...polygon.faces][0].orientation()).to.equal(Flatten.ORIENTATION.CCW);
    });
    it('Relations work with Rect', function () {
        const r = new Rect(0, 0, 2, 2);
        expect(Relations.intersect(new Line(new Point(1, 1), new Vector(1, 0)), r)).to.equal(true);
        expect(Relations.inside(new Circle(new Point(1, 1), 0.5), r)).to.equal(true);
        expect(Relations.disjoint(new Rect(5, 5, 1, 1), r)).to.equal(true);
    });
    it('svg draws a <rect>', function () {
        const svg = new Rect(-30, -30, 50, 50).svg({id: '123'});
        expect(svg).to.contain('<rect x="-30" y="-30" width="50" height="50"');
        expect(svg).to.contain('id="123"');
    });
});

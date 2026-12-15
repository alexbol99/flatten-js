'use strict';

// Flatten.Box on the default export keeps the 1.x Box surface (ADR 0001, section 6).
// The golden suite builds its "box" shapes through Flatten.Box and checks every 1.x result.

import {expect} from 'chai';
import Flatten, {Box, Point, Polygon, Rect, Segment, Matrix} from '../../src/compat/index';

describe('#Compat Flatten.Box (1.x surface)', function () {
    it('is the 1.x box: a Box with shape methods, not the named Box', function () {
        const b = new Flatten.Box(0, 0, 2, 2);
        expect(Flatten.Box).not.to.equal(Box);
        expect(b).to.be.an.instanceof(Box);
        expect(b).to.be.an.instanceof(Flatten.Box);
        expect(b.name).to.equal('box');
        expect(Flatten.box(0, 0, 1, 1)).to.be.an.instanceof(Flatten.Box);
        expect(Flatten.Rect).to.equal(Rect);
    });
    it('keeps center, and low/high as Points', function () {
        const b = new Flatten.Box(0, 0, 2, 4);
        expect(b.center).to.be.an.instanceof(Point);
        expect(b.center.equalTo(new Point(1, 2))).to.equal(true);
        expect(b.low).to.be.an.instanceof(Point);
        expect(b.high).to.be.an.instanceof(Point);
    });
    it('returns compat boxes from clone, merge, extend, max, box, transform, translate, scale', function () {
        const b = new Flatten.Box(0, 0, 1, 1);
        for (const r of [
            b.clone(),
            b.merge(new Box(2, 2, 3, 3)),
            b.extend(1),
            b.max,
            b.box,
            b.output(),
            b.transform(new Matrix().translate(1, 1)),
            b.translate(1, 1),
            b.scale(2, 2)
        ]) {
            expect(r).to.be.an.instanceof(Flatten.Box);
        }
        expect(b.translate(1, 2)).to.deep.equal({xmin: 1, ymin: 2, xmax: 2, ymax: 3});
    });
    it('rotate throws as in 1.x', function () {
        expect(() => new Flatten.Box(0, 0, 1, 1).rotate(1)).to.throw();
    });
    it('contains(point) and other shapes', function () {
        const b = new Flatten.Box(0, 0, 10, 10);
        expect(b.contains(new Point(1, 1))).to.equal(true);
        expect(b.contains(new Point(11, 1))).to.equal(false);
        expect(b.contains(new Flatten.Box(1, 1, 2, 2))).to.equal(true);
    });
    it('intersect(box) stays the boolean box test', function () {
        expect(new Flatten.Box(0, 0, 1, 1).intersect(new Flatten.Box(0.5, 0.5, 2, 2))).to.equal(true);
        expect(new Flatten.Box(0, 0, 1, 1).intersect(new Flatten.Box(1.5, 1.5, 2, 2))).to.equal(false);
    });
    it('is accepted as a shape by other classes, as in 1.x', function () {
        const b = new Flatten.Box(0, 0, 1, 1);
        const [dist, shortest_segment] = new Point(2, 0.5).distanceTo(b);
        expect(dist).to.equal(1);
        expect(shortest_segment).to.deep.equal({ps: {x: 2, y: 0.5}, pe: {x: 1, y: 0.5}});
        expect(new Segment(new Point(0.5, -1), new Point(0.5, 2)).intersect(b).length).to.equal(2);
        expect(b.distanceTo(new Flatten.Box(3, 0, 4, 1))[0]).to.equal(2);
        expect(new Polygon(b).area()).to.equal(1);
        expect(Flatten.Relations.disjoint(b, new Flatten.Box(3, 3, 4, 4))).to.equal(true);
    });
    it('toJSON is the 1.x form', function () {
        expect(JSON.parse(JSON.stringify(new Flatten.Box(1, 2, 3, 4)))).to.deep.equal({
            xmin: 1,
            ymin: 2,
            xmax: 3,
            ymax: 4,
            name: 'box'
        });
    });
});

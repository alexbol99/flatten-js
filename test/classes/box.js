/**
 * Created by Alex Bol on 9/8/2017.
 */
'use strict';

import {expect} from 'chai';
import {Box, box, Matrix, Point, Polygon, PlanarSet, Rect, Segment} from '../../src/compat/index';

describe('#Flatten.Box', function () {
    it('May create new instance of Box', function () {
        let box = new Box();
        expect(box).to.be.an.instanceof(Box);
    });
    it('Factory box creates a Box', function () {
        expect(box(1, 2, 3, 4)).to.deep.equal({xmin: 1, ymin: 2, xmax: 3, ymax: 4});
    });
    it('Method intersect returns true if two boxes intersected', function () {
        let box1 = new Box(1, 1, 3, 3);
        let box2 = new Box(-3, -3, 2, 2);
        expect(box1.intersect(box2)).to.equal(true);
    });
    it('Method not_intersect returns true for disjoint boxes', function () {
        expect(new Box(0, 0, 1, 1).not_intersect(new Box(2, 2, 3, 3))).to.equal(true);
        expect(new Box(0, 0, 1, 1).not_intersect(new Box(1, 1, 3, 3))).to.equal(false);
    });
    it('Method expand expands current box with other', function () {
        let box1 = new Box(1, 1, 3, 3);
        let box2 = new Box(-3, -3, 2, 2);
        expect(box1.merge(box2)).to.deep.equal({xmin: -3, ymin: -3, xmax: 3, ymax: 3});
    });
    it('Method merge of an empty box returns the other box', function () {
        expect(new Box().merge(new Box(1, 2, 3, 4))).to.deep.equal({xmin: 1, ymin: 2, xmax: 3, ymax: 4});
    });
    it('Method extend returns a bigger box, and a copy for a non-positive extension', function () {
        expect(new Box(0, 0, 1, 1).extend(1)).to.deep.equal({xmin: -1, ymin: -1, xmax: 2, ymax: 2});
        expect(new Box(0, 0, 1, 1).extend(0)).to.deep.equal({xmin: 0, ymin: 0, xmax: 1, ymax: 1});
    });
    it('Width and height are absolute', function () {
        const b = new Box(1, 2, 4, 8);
        expect(b.width).to.equal(3);
        expect(b.height).to.equal(6);
    });
    it('low and high are plain {x, y} objects', function () {
        const b = new Box(1, 2, 3, 4);
        expect(b.low).to.deep.equal({x: 1, y: 2});
        expect(b.high).to.deep.equal({x: 3, y: 4});
        expect(b.low).not.to.be.an.instanceof(Point);
    });
    it('less_than and equal_to compare corners by y, then x, with tolerance', function () {
        expect(new Box(0, 0, 1, 1).less_than(new Box(0, 1, 1, 2))).to.equal(true);
        expect(new Box(0, 0, 1, 1).less_than(new Box(1, 0, 2, 1))).to.equal(true);
        expect(new Box(0, 0, 1, 1).less_than(new Box(0, 0, 1, 2))).to.equal(true);
        expect(new Box(0, 0, 1, 2).less_than(new Box(0, 0, 1, 1))).to.equal(false);
        expect(new Box(0, 0, 1, 1).equal_to(new Box(0, 0, 1 + 1e-9, 1))).to.equal(true);
        expect(new Box(0, 0, 1, 1).equal_to(new Box(0, 0, 1.1, 1))).to.equal(false);
        expect(new Box().comparable_less_than({x: 0, y: 0}, {x: 0, y: 1})).to.equal(true);
    });
    it('Method contains(box) returns true if the other box is inside, boundary included', function () {
        const b = new Box(0, 0, 10, 10);
        expect(b.contains(new Box(1, 1, 2, 2))).to.equal(true);
        expect(b.contains(new Box(0, 0, 10, 10))).to.equal(true);
        expect(b.contains(new Box(5, 5, 11, 6))).to.equal(false);
        expect(b.contains(new Box())).to.equal(false);
    });
    it('Method transform returns the bounding box of the transformed corners', function () {
        const b = new Box(0, 0, 2, 1);
        expect(b.transform(new Matrix().translate(1, 1))).to.deep.equal({xmin: 1, ymin: 1, xmax: 3, ymax: 2});
        const rotated = b.transform(new Matrix().rotate(Math.PI / 2));
        expect(rotated.xmin).to.be.closeTo(-1, 1e-12);
        expect(rotated.xmax).to.be.closeTo(0, 1e-12);
        expect(rotated.ymin).to.be.closeTo(0, 1e-12);
        expect(rotated.ymax).to.be.closeTo(2, 1e-12);
        expect(b.transform()).to.deep.equal({xmin: 0, ymin: 0, xmax: 2, ymax: 1});
        expect(b.transform()).to.be.an.instanceof(Box);
    });
    it('Box is not a shape: no center, no shape methods', function () {
        const b = new Box(0, 0, 1, 1);
        expect(b.center).to.equal(undefined);
        expect(b.distanceTo).to.equal(undefined);
        expect(b.toSegments).to.equal(undefined);
        expect(b.rotate).to.equal(undefined);
        expect(b.translate).to.equal(undefined);
    });
    it('Shapes do not take a Box as a shape argument; a Rect made from it works', function () {
        const b = new Box(0, 0, 1, 1);
        const pt = new Point(2, 0.5);
        expect(pt.distanceTo(b)).to.equal(undefined);
        expect(pt.distanceTo(new Rect(b))[0]).to.equal(1);
        const seg = new Segment(new Point(0.5, -1), new Point(0.5, 2));
        expect(seg.intersect(new Rect(b)).length).to.equal(2);
    });
    it('Polygon can be constructed from a Box', function () {
        const polygon = new Polygon(new Box(0, 0, 2, 1));
        expect(polygon.area()).to.equal(2);
        expect(polygon.edges.size).to.equal(4);
    });
    it('Box can be added to a PlanarSet and found by search', function () {
        const set = new PlanarSet();
        const b = new Box(0, 0, 1, 1);
        set.add(b);
        expect(set.search(new Box(0.5, 0.5, 2, 2))).to.deep.equal([b]);
    });
    it('toJSON keeps the 1.x form', function () {
        expect(JSON.parse(JSON.stringify(new Box(1, 2, 3, 4)))).to.deep.equal({
            xmin: 1,
            ymin: 2,
            xmax: 3,
            ymax: 4,
            name: 'box'
        });
    });
    it('Method svg() without parameters creates svg string with default attributes', function () {
        let box = new Box(-30, -30, 20, 20);
        let svg = box.svg();
        expect(svg.search('stroke')).to.not.equal(-1);
    });
    it('Method svg() with extra parameters may add additional attributes', function () {
        let box = new Box(-30, -30, 20, 20);
        let svg = box.svg({fill: 'red', fillOpacity: 0.4, id: '123', className: 'name'});
        expect(svg.search('stroke')).to.not.equal(-1);
        expect(svg.search('id')).to.not.equal(-1);
        expect(svg.search('class')).to.not.equal(-1);
    });
});

/**
 * Created by Alex Bol on 9/8/2017.
 */
'use strict';

import {expect} from 'chai';
import Flatten, {
    Arc,
    Box,
    box,
    Circle,
    Line,
    Matrix,
    Multiline,
    Point,
    Polygon,
    PlanarSet,
    Ray,
    Rect,
    Relations,
    Segment,
    Vector
} from '../../src/compat/index';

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
    it('new Box() is empty: +Infinity/-Infinity bounds, isEmpty, width and height 0', function () {
        const e = new Box();
        expect([e.xmin, e.ymin, e.xmax, e.ymax]).to.deep.equal([Infinity, Infinity, -Infinity, -Infinity]);
        expect(e.isEmpty).to.equal(true);
        expect(e.width).to.equal(0);
        expect(e.height).to.equal(0);
        expect(new Box(1, 2, 3, 4).isEmpty).to.equal(false);
        expect(new Box(1, 1, 1, 1).isEmpty).to.equal(false);
    });
    it('An empty box is neutral for merge, intersects nothing and stays empty when transformed', function () {
        const b = new Box(1, 2, 3, 4);
        expect(b.merge(new Box())).to.deep.equal({xmin: 1, ymin: 2, xmax: 3, ymax: 4});
        expect(new Box().merge(new Box()).isEmpty).to.equal(true);
        expect(new Box().intersect(b)).to.equal(false);
        expect(b.intersect(new Box())).to.equal(false);
        expect(new Box().transform(new Matrix().rotate(1)).isEmpty).to.equal(true);
        expect(new Box().extend(1).isEmpty).to.equal(true);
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
    it('Method contains(point) returns true if the point is inside, boundary included', function () {
        const b = new Box(0, 0, 10, 10);
        expect(b.contains(new Point(1, 1))).to.equal(true);
        expect(b.contains({x: 1, y: 1})).to.equal(true);
        expect(b.contains(b.center)).to.equal(true);
        expect(b.contains(new Point(10, 0))).to.equal(true);
        expect(b.contains(new Point(11, 5))).to.equal(false);
        expect(b.contains({x: 5, y: -1})).to.equal(false);
        expect(new Box().contains(new Point(0, 0))).to.equal(false);
    });
    it('Method contains accepts the compat Box as a box', function () {
        const b = new Box(0, 0, 10, 10);
        expect(b.contains(new Flatten.Box(1, 1, 2, 2))).to.equal(true);
        expect(b.contains(new Flatten.Box(5, 5, 11, 6))).to.equal(false);
    });
    it('The compat Box contains any shape, and a plain {x, y}', function () {
        const b = new Flatten.Box(0, 0, 10, 10);
        expect(b.contains(new Segment(new Point(1, 1), new Point(2, 2)))).to.equal(true);
        expect(b.contains({x: 1, y: 1})).to.equal(true);
        expect(b.contains({x: 11, y: 1})).to.equal(false);
    });
    it('Method contains throws for any other shape or value', function () {
        const b = new Box(0, 0, 10, 10);
        const pt = new Point(1, 1);
        const segment = new Segment(pt, new Point(2, 2));
        const others = [
            segment,
            new Line(pt, new Vector(0, 1)),
            new Ray(pt),
            new Circle(pt, 1),
            new Arc(pt, 1, 0, Math.PI, true),
            // has x and y, but is not a point
            new Rect(1, 1, 2, 2),
            new Polygon(new Box(1, 1, 2, 2)),
            new Multiline([segment]),
            {x: 1},
            null,
            undefined
        ];
        for (const other of others) {
            expect(() => b.contains(other), other?.name).to.throw('Unsupported shape type');
        }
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
    it('center is a plain {x, y} object', function () {
        const b = new Box(0, 0, 2, 4);
        expect(b.center).to.deep.equal({x: 1, y: 2});
        expect(b.center).not.to.be.an.instanceof(Point);
    });
    it('Box is not a shape: no shape methods', function () {
        const b = new Box(0, 0, 1, 1);
        expect(b.distanceTo).to.equal(undefined);
        expect(b.toSegments).to.equal(undefined);
        expect(b.rotate).to.equal(undefined);
        expect(b.translate).to.equal(undefined);
    });
    it('Shapes throw on a Box passed as a shape; a Rect made from it works', function () {
        const b = new Box(0, 0, 1, 1);
        const pt = new Point(2, 0.5);
        expect(() => pt.distanceTo(b)).to.throw('Box is not a shape, use new Rect(box) instead');
        expect(pt.distanceTo(new Rect(b))[0]).to.equal(1);
        const seg = new Segment(new Point(0.5, -1), new Point(0.5, 2));
        expect(seg.intersect(new Rect(b)).length).to.equal(2);
    });
    it('Every shape method throws the same error for a Box argument', function () {
        const b = new Box(0, 0, 1, 1);
        const message = 'Box is not a shape, use new Rect(box) instead';
        const shapes = [
            new Point(2, 0.5),
            new Segment(new Point(0.5, -1), new Point(0.5, 2)),
            new Line(new Point(0, 0), new Vector(0, 1)),
            new Ray(new Point(0, 0)),
            new Circle(new Point(0, 0), 1),
            new Arc(new Point(0, 0), 1, 0, Math.PI, true),
            new Rect(0, 0, 1, 1),
            new Polygon(new Box(2, 2, 3, 3)),
            new Multiline([new Segment(new Point(2, 2), new Point(3, 3))])
        ];
        for (const shape of shapes) {
            if (shape.distanceTo) expect(() => shape.distanceTo(b), shape.name + '.distanceTo').to.throw(message);
            if (shape.intersect) expect(() => shape.intersect(b), shape.name + '.intersect').to.throw(message);
        }
        expect(() => Relations.relate(shapes[1], b)).to.throw(message);
        expect(() => Relations.relate(b, shapes[1])).to.throw(message);
        expect(() => shapes[7].contains(b)).to.throw(message);
        // Rect.contains takes a Box: it is a containment test of extents
        expect(shapes[6].contains(new Box(0.2, 0.2, 0.8, 0.8))).to.equal(true);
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

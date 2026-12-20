'use strict';

// Examples of MIGRATION.md, section "Vector is a math class, not a shape"

import {expect} from 'chai';
import {Circle, Errors, Line, Matrix, Point, Polygon, Ray, Relations, Segment, Vector} from '../../index';
import Flatten from '../../src/compat/index';

describe('#Migration: Vector is a math class', function () {
    it('the guide example', function () {
        const v = new Vector(1, 2);
        const m = new Matrix().translate(10, -5).rotate(Math.PI / 2);
        expect(v.transform(m).equalTo(new Vector(-2, 1))).to.equal(true);
        expect(new Point(0, 0).translate(v)).to.deep.equal(new Point(1, 2));
    });
    it('Vector is not a Shape and has no translate, svg or box', function () {
        const v = new Vector(1, 2);
        expect(v).to.not.be.an.instanceof(Object.getPrototypeOf(Point.prototype).constructor);
        expect(v.translate).to.equal(undefined);
        expect(v.svg).to.equal(undefined);
        expect(v.box).to.equal(undefined);
        expect(v.adopt).to.equal(undefined);
    });
    it('transform ignores the translation of the matrix', function () {
        const v = new Vector(1, 2);
        expect(v.transform(new Matrix().translate(10, -5))).to.deep.equal(new Vector(1, 2));
        expect(v.transform(new Matrix(2, 0, 0, 3, 7, 7))).to.deep.equal(new Vector(2, 6));
        const [x, y] = new Matrix().translate(10, -5).transform([v.x, v.y]);
        expect(new Vector(x, y)).to.deep.equal(new Vector(11, -3));
    });
    it('rotate turns around the origin; another center throws', function () {
        const v = new Vector(1, 0);
        expect(v.rotate(Math.PI / 2).equalTo(new Vector(0, 1))).to.equal(true);
        expect(v.rotate(Math.PI / 2, {x: 0, y: 0}).equalTo(new Vector(0, 1))).to.equal(true);
        expect(() => v.rotate(Math.PI / 2, new Point(1, 1))).to.throw(Errors.OPERATION_IS_NOT_SUPPORTED.message);
    });
    it('scale and toJSON are unchanged', function () {
        expect(new Vector(1, 2).scale(2, 3)).to.deep.equal(new Vector(2, 6));
        expect(JSON.stringify(new Vector(1, 2))).to.equal('{"x":1,"y":2,"name":"vector"}');
    });
    it('shape methods throw UNSUPPORTED_SHAPE_TYPE for a vector', function () {
        const v = new Vector(1, 2);
        const msg = Errors.UNSUPPORTED_SHAPE_TYPE.message;
        const pt = new Point(0, 0);
        const seg = new Segment(new Point(0, 0), new Point(1, 1));
        const line = new Line(new Point(0, 0), new Vector(0, 1));
        const ray = new Ray(new Point(0, 0), new Vector(0, 1));
        const circle = new Circle(new Point(0, 0), 1);
        const arc = circle.toArc();
        const rect = new Flatten.Rect(0, 0, 1, 1);
        const polygon = new Polygon([
            [0, 0],
            [1, 0],
            [1, 1]
        ]);
        for (const s of [pt, seg, line, circle, arc, rect, polygon]) {
            expect(() => s.distanceTo(v), `${s.name}.distanceTo`).to.throw(msg);
        }
        for (const s of [seg, line, ray, circle, arc, rect, polygon]) {
            expect(() => s.intersect(v), `${s.name}.intersect`).to.throw(msg);
        }
        for (const s of [circle, rect, polygon]) {
            expect(() => s.contains(v), `${s.name}.contains`).to.throw(msg);
        }
        expect(() => pt.on(v)).to.throw(msg);
        expect(() => Relations.relate(polygon, v)).to.throw(msg);
        expect(() => Relations.relate(v, seg)).to.throw(msg);
    });
    it('shapes still take a vector where they did', function () {
        const v = new Vector(0, 1);
        expect(new Segment(new Point(0, 0), new Point(1, 0)).translate(v).start).to.deep.equal(new Point(0, 1));
        expect(new Line(new Point(0, 0), v).norm).to.deep.equal(v);
        expect(new Ray(new Point(0, 0), v).norm).to.deep.equal(v);
        expect(new Matrix().translate(v)).to.deep.equal(new Matrix(1, 0, 0, 1, 0, 1));
    });
});

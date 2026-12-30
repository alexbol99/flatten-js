/**
 * Created by Alex Bol on 9/8/2017.
 */

'use strict';

import {expect} from 'chai';
import Flatten from '../../src/compat/index';

import {Point, Vector, Circle, Line, Segment, Arc, Box, Polygon, Edge, Face, Ray} from '../../index';
import {point, vector, circle, line, segment, arc, ray} from '../../src/compat/index';

describe('#Flatten.Ray', function () {
    it('May create new instance of Ray', function () {
        let ray = new Ray();
        expect(ray).to.be.an.instanceof(Ray);
        expect(ray.start).to.be.deep.equal({x: 0, y: 0});
    });
    for (const [name, matrix, factor = 1] of [
        ['identity', new Flatten.Matrix()],
        ['translation', new Flatten.Matrix().translate(7, -2)],
        ['rotation', new Flatten.Matrix().rotate(Math.PI / 2)],
        ['shear', new Flatten.Matrix(1, 0, 2, 1)],
        ['nonuniform scale', new Flatten.Matrix().scale(2, 3)],
        ['reflection', new Flatten.Matrix().scale(-1, 1)],
        ['general affine', new Flatten.Matrix(2, 1, -1, 3, 7, -4)],
        ['singular without collapse', new Flatten.Matrix().scale(1, 0)],
        ['small scale', new Flatten.Matrix().scale(1e-6, 1e-6), 1e6]
    ]) {
        it(`May transform a ray by ${name}`, function () {
            for (const sign of [1, -1]) {
                const origin = point(2 * factor, 3 * factor);
                const normal = vector(-3 * sign, 4 * sign);
                const r = ray(origin, normal);
                const transformed = r.transform(matrix);
                const forward = point((2 + 4 * sign) * factor, (3 + 3 * sign) * factor);
                const behind = point((2 - 4 * sign) * factor, (3 - 3 * sign) * factor);
                const offRay = point((2 - 3 * sign) * factor, (3 + 4 * sign) * factor);

                expect(transformed.start.equalTo(origin.transform(matrix))).to.be.true;
                expect(transformed.contains(forward.transform(matrix))).to.be.true;
                expect(transformed.contains(behind.transform(matrix))).to.be.false;
                expect(transformed.contains(offRay.transform(matrix))).to.be.false;
                expect(transformed.norm.length).to.be.closeTo(normal.length, 1e-12);
                if (name === 'identity' || name === 'translation') {
                    expect(transformed.norm).to.deep.equal(normal);
                }
                expect(r.start).to.deep.equal(origin);
                expect(r.norm).to.deep.equal(normal);
            }
        });
    }
    it('Cannot transform a ray into a point', function () {
        const r = ray(point(2, 3), vector(0, 1));
        for (const matrix of [new Flatten.Matrix().scale(0, 1), new Flatten.Matrix().scale(0, 0)]) {
            expect(() => r.transform(matrix)).to.throw(Flatten.Errors.ILLEGAL_PARAMETERS.message);
        }
    });
    it('Contains the same points for a normal of any length', function () {
        // direction (0.8, -0.6)
        for (const length of [1e-4, 1e-3, 1, 1e3, 1e7]) {
            const r = new Ray(new Point(1, 2), new Vector(0.6 * length, 0.8 * length));
            const at = (along, off) => new Point(1 + 0.8 * along + 0.6 * off, 2 - 0.6 * along + 0.8 * off);
            expect(r.contains(at(5, 0)), `on the ray, normal ${length}`).to.equal(true);
            expect(r.contains(at(5, 5e-7)), `within the tolerance, normal ${length}`).to.equal(true);
            expect(r.contains(at(5, 5e-4)), `off the ray, normal ${length}`).to.equal(false);
            expect(r.contains(at(-5e-4, 0)), `behind the start, normal ${length}`).to.equal(false);
        }
    });
    it('May return bounding box of ray', function () {
        let ray = new Ray(point(2, 2));
        expect(ray.box).to.be.deep.equal({xmin: 2, ymin: 2, xmax: Number.POSITIVE_INFINITY, ymax: 2});
    });
    it('May find intersection between ray and segment. Case 1. Quick reject', function () {
        let r = ray(point(2, 2));
        let seg = segment(point(0, 3), point(1, 1));
        let ip = r.intersect(seg);
        expect(ip.length).to.be.equal(0);
    });
    it('May find intersection between ray and segment. Case 2. No intersection', function () {
        let r = ray(point(2, 2));
        let seg = segment(point(0, 3), point(3, 0));
        let ip = r.intersect(seg);
        expect(ip.length).to.be.equal(0);
    });
    it('May find intersection between ray and segment. Case 3. Start intersection', function () {
        let r = ray(point(2, 2));
        let seg = segment(point(1, 1), point(3, 3));
        let ip = r.intersect(seg);
        expect(ip.length).to.be.equal(1);
        expect(ip[0]).to.be.deep.equal(point(2, 2));
    });
    it('May find intersection between ray and segment. Case 4. One not start intersection', function () {
        let r = ray(point(2, 2));
        let seg = segment(point(4, 0), point(4, 4));
        let ip = r.intersect(seg);
        expect(ip.length).to.be.equal(1);
        expect(ip[0]).to.be.deep.equal(point(4, 2));
    });
    it('May find intersection between ray and segment. Case 5. Two intersections', function () {
        let r = ray(point(2, 2));
        let seg = segment(point(4, 2), point(8, 2));
        let ip = r.intersect(seg);
        expect(ip.length).to.be.equal(2);
        expect(ip[0]).to.be.deep.equal(point(4, 2));
        expect(ip[1]).to.be.deep.equal(point(8, 2));
    });
    it('May find intersection between ray and arc. Case 1. Quick reject', function () {
        let r = ray(point(3, 3));
        let a = arc(point(6, 0), 2, 0, Math.PI, Flatten.CCW);
        let ip = r.intersect(a);
        expect(ip.length).to.be.equal(0);
    });
    it('May find intersection between ray and arc. Case 2. No interection', function () {
        let r = ray(point(3, 3));
        let a = arc(point(4, 3), 2, Math.PI / 2, (3 * Math.PI) / 2, Flatten.CCW);
        let ip = r.intersect(a);
        expect(ip.length).to.be.equal(0);
    });
    it('May find intersection between ray and arc. Case 3. One touching interection', function () {
        let r = ray(point(3, 3));
        let a = arc(point(6, 0), 3, Math.PI / 2, (3 * Math.PI) / 2, Flatten.CCW);
        let ip = r.intersect(a);
        expect(ip.length).to.be.equal(1);
        expect(ip[0]).to.be.deep.equal(point(6, 3));
    });
    it('May find intersection between ray and arc. Case 4. One regular interection', function () {
        let r = ray(point(3, 3));
        let a = arc(point(4, 3), 2, Math.PI / 2, (3 * Math.PI) / 2, Flatten.CW);
        let ip = r.intersect(a);
        expect(ip.length).to.be.equal(1);
        expect(ip[0]).to.be.deep.equal(point(6, 3));
    });
    it('May find intersection between ray and arc. Case 5. Two interections', function () {
        let r = ray(point(3, 3));
        let a = arc(point(6, 3), 3, 0, Math.PI, Flatten.CW);
        let ip = r.intersect(a);
        expect(ip.length).to.be.equal(2);
        expect(ip[0]).to.be.deep.equal(point(3, 3));
        expect(ip[1]).to.be.deep.equal(point(9, 3));
    });
    it('May construct and treat ray by pi/4 slope', function () {
        let r = ray(point(3, 3), vector(Math.cos((3 * Math.PI) / 4), Math.sin((3 * Math.PI) / 4)));
        let seg = segment(point(10, 0), point(0, 10));
        expect(r.slope).to.equal(Math.PI / 4);
        expect(r.box.xmin).to.equal(3);
        expect(r.box.ymin).to.equal(3);
        expect(r.box.xmax).to.equal(Number.POSITIVE_INFINITY);
        expect(r.box.ymax).to.equal(Number.POSITIVE_INFINITY);
        expect(r.contains(point(5, 5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(5, 5))).to.be.true;
    });
    it('May construct and treat ray by pi/2 slope', function () {
        let r = ray(point(3, 3), vector(Math.cos(Math.PI), Math.sin(Math.PI)));
        let seg = segment(point(-10, 5), point(10, 5));
        expect(r.slope).to.equal(Math.PI / 2);
        expect(r.box.xmin).to.equal(3);
        expect(r.box.ymin).to.equal(3);
        expect(r.box.xmax).to.equal(3);
        expect(r.box.ymax).to.equal(Number.POSITIVE_INFINITY);
        expect(r.contains(point(3, 5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(3, 5))).to.be.true;
    });
    it('May construct and treat ray by 3*pi/4 slope', function () {
        let r = ray(point(-3, 3), vector(Math.cos((5 * Math.PI) / 4), Math.sin((5 * Math.PI) / 4)));
        let seg = segment(point(-10, 0), point(0, 10));
        expect(r.slope).to.equal((3 * Math.PI) / 4);
        expect(r.box.xmin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.ymin).to.equal(3);
        expect(r.box.xmax).to.equal(-3);
        expect(r.box.ymax).to.equal(Number.POSITIVE_INFINITY);
        expect(r.contains(point(-5, 5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(-5, 5))).to.be.true;
    });
    it('May construct and treat ray by pi slope', function () {
        let r = ray(point(3, 3), vector(Math.cos((3 * Math.PI) / 2), Math.sin((3 * Math.PI) / 2)));
        let seg = segment(point(-10, 0), point(-10, 5));
        expect(r.slope).to.equal(Math.PI);
        expect(r.box.xmin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.ymin).to.equal(3);
        expect(r.box.xmax).to.equal(3);
        expect(r.box.ymax).to.equal(3);
        expect(r.contains(point(-10, 3))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(-10, 3))).to.be.true;
    });
    it('May construct and treat ray by 5*pi/4 slope', function () {
        let r = ray(point(-3, -3), vector(Math.cos((7 * Math.PI) / 4), Math.sin((7 * Math.PI) / 4)));
        let seg = segment(point(-10, 0), point(0, -10));
        expect(Flatten.Utils.EQ(r.slope, (5 * Math.PI) / 4)).to.be.true;
        expect(r.box.xmin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.ymin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.xmax).to.equal(-3);
        expect(r.box.ymax).to.equal(-3);
        expect(r.contains(point(-5, -5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(-5, -5))).to.be.true;
    });
    it('May construct and treat ray by 3*pi/2 slope', function () {
        let r = ray(point(0, -3), vector(Math.cos(0), Math.sin(0)));
        let seg = segment(point(10, -5), point(-10, -5));
        expect(r.slope).to.equal((3 * Math.PI) / 2);
        expect(r.box.xmin).to.equal(0);
        expect(r.box.ymin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.xmax).to.equal(0);
        expect(r.box.ymax).to.equal(-3);
        expect(r.contains(point(0, -5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(0, -5))).to.be.true;
    });
    it('May construct and treat ray by 7*pi/4 slope', function () {
        let r = ray(point(3, -3), vector(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)));
        let seg = segment(point(10, 0), point(0, -10));
        expect(Flatten.Utils.EQ(r.slope, (7 * Math.PI) / 4)).to.be.true;
        expect(r.box.xmin).to.equal(3);
        expect(r.box.ymin).to.equal(Number.NEGATIVE_INFINITY);
        expect(r.box.xmax).to.equal(Number.POSITIVE_INFINITY);
        expect(r.box.ymax).to.equal(-3);
        expect(r.contains(point(5, -5))).to.be.true;
        expect(r.intersect(seg)[0].equalTo(point(5, -5))).to.be.true;
    });
    it('Split at its start point returns a copy of the ray, not the ray itself', function () {
        const r = new Ray(new Point(1, 2), new Vector(0, 1));
        const pieces = r.split(new Point(1, 2));
        expect(pieces.length).to.equal(1);
        expect(pieces[0]).to.not.equal(r);
        expect(pieces[0]).to.be.an.instanceof(Ray);
        expect(pieces[0].start.equalTo(r.start)).to.be.true;
        expect(pieces[0].norm.equalTo(r.norm)).to.be.true;
    });
    it('May be constructed from its JSON or from another ray', function () {
        const r = new Ray(new Point(1, 2), new Vector(3, 4));
        for (const copy of [new Ray(JSON.parse(JSON.stringify(r))), new Ray(r)]) {
            expect(copy.toJSON()).to.deep.equal(r.toJSON());
            expect(copy.pt).to.be.an.instanceof(Point);
            expect(copy.pt).to.not.equal(r.pt);
            expect(copy.norm).to.be.an.instanceof(Vector);
        }
    });
    describe('svg()', function () {
        const box = new Box(0, 0, 10, 10);
        const up = new Vector(0, 1); // normal of a ray that goes to the right
        const ends = (x, y, norm) =>
            (new Ray(new Point(x, y), norm).svg(box).match(/[xy][12]="[^"]*"/g) || []).map(s => +s.slice(4, -1));

        it('starts at the ray start when it is inside the box', function () {
            expect(ends(4, 5, up)).to.deep.equal([4, 5, 10, 5]);
        });
        it('starts where the ray enters the box when the ray starts outside', function () {
            expect(ends(-5, 5, up)).to.deep.equal([0, 5, 10, 5]);
            expect(ends(15, 5, up.invert())).to.deep.equal([10, 5, 0, 5]);
        });
        it('draws a ray that starts on the side of the box', function () {
            expect(ends(0, 5, up)).to.deep.equal([0, 5, 10, 5]);
        });
        it('draws a ray along the diagonal and along the side of the box', function () {
            expect(ends(-5, -5, new Vector(-1, 1))).to.deep.equal([0, 0, 10, 10]);
            expect(ends(-5, 0, up)).to.deep.equal([0, 0, 10, 0]);
        });
        it('does not leave the box when the ray only touches a corner', function () {
            expect(ends(-5, 5, new Vector(-1, 1))).to.deep.equal([0, 10, 0, 10]);
        });
        it('is empty when the ray misses the box or goes away from it', function () {
            expect(new Ray(new Point(-5, 15), up).svg(box)).to.equal('');
            expect(new Ray(new Point(15, 5), up).svg(box)).to.equal('');
        });
    });
});

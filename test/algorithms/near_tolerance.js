/**
 * Geometry near the tolerance: edges and radii shorter than DP_TOL have a direction and a position,
 * so operations on them give a result instead of throwing "Zero division" or "Illegal Parameters".
 */
'use strict';

import {expect} from 'chai';
import {
    Arc,
    BooleanOperations,
    Circle,
    Errors,
    Line,
    Point,
    Polygon,
    Rect,
    Relations,
    Segment,
    Vector
} from '../../index';

const TINY = 5e-7; // half of the default tolerance

/** Segment shorter than the tolerance, starting at (x, y) */
const tinySegment = (x, y) => new Segment(new Point(x, y), new Point(x + TINY, y));

describe('#Geometry near the tolerance', function () {
    describe('short segments', function () {
        it('do not contain points past their ends', function () {
            for (const length of [1e-1, 1e-3, 1e-5]) {
                const segment = new Segment(new Point(0, 0), new Point(length, 0));
                for (const past of [length / 2, 2e-6]) {
                    for (const x of [length + past, -past]) {
                        const pt = new Point(x, 0);
                        expect(segment.contains(pt), `length ${length}, x ${x}`).to.equal(false);
                        expect(segment.distanceTo(pt)[0]).to.be.closeTo(past, 1e-12);
                    }
                }
                expect(segment.contains(new Point(length / 2, 0))).to.equal(true);
                // within the tolerance of an end
                expect(segment.contains(new Point(length + TINY, 0))).to.equal(true);
                expect(segment.contains(new Point(-TINY, 0))).to.equal(true);
            }
        });
    });

    describe('directions', function () {
        it('normalize() works for a vector shorter than the tolerance', function () {
            const v = new Vector(3e-8, 4e-8).normalize();
            expect(v.x).to.be.closeTo(0.6, 1e-12);
            expect(v.y).to.be.closeTo(0.8, 1e-12);
        });
        it('normalize() still throws for a vector of exactly zero length', function () {
            expect(() => new Vector(0, 0).normalize()).to.throw(Errors.ZERO_DIVISION.message);
        });
        it('angleTo() and projectionOn() work for vectors shorter than the tolerance', function () {
            const v = new Vector(TINY, 0);
            expect(v.angleTo(new Vector(0, TINY))).to.be.closeTo(Math.PI / 2, 1e-12);
            const projection = new Vector(3, 4).projectionOn(v);
            expect(projection.x).to.be.closeTo(3, 1e-12);
            expect(projection.y).to.be.closeTo(0, 1e-12);
        });
        it('tangents of a segment shorter than the tolerance', function () {
            const segment = tinySegment(1, 2);
            expect(segment.tangentInStart().equalTo(new Vector(1, 0))).to.equal(true);
            expect(segment.tangentInEnd().equalTo(new Vector(-1, 0))).to.equal(true);
        });
        it('tangents of an arc with a radius shorter than the tolerance', function () {
            const arc = new Arc(new Point(1, 2), TINY, 0, Math.PI, true);
            expect(arc.tangentInStart().equalTo(new Vector(0, 1))).to.equal(true);
            expect(arc.tangentInEnd().equalTo(new Vector(0, 1))).to.equal(true);
        });
        it('tangents of a segment with equal ends still throw: it has no direction', function () {
            const segment = new Segment(new Point(1, 2), new Point(1, 2));
            expect(() => segment.tangentInStart()).to.throw(Errors.ZERO_DIVISION.message);
        });
        it('sortPoints() of a zero-length segment returns the points in a new array', function () {
            const points = [new Point(1, 2), new Point(1 + TINY, 2)];
            const sorted = tinySegment(1, 2).sortPoints(points);
            expect(sorted).to.deep.equal(points);
            expect(sorted).to.not.equal(points);
        });
    });

    describe('distances', function () {
        const expectDistance = (from, to, expected) => {
            for (const [a, b] of [
                [from, to],
                [to, from]
            ]) {
                const [distance, shortest] = a.distanceTo(b);
                expect(distance).to.be.closeTo(expected, 3e-6);
                expect(shortest.length).to.be.closeTo(expected, 3e-6);
                expect(shortest.start.distanceTo(a)[0]).to.be.closeTo(0, 3e-6);
                expect(shortest.end.distanceTo(b)[0]).to.be.closeTo(0, 3e-6);
            }
        };
        const zeroSegment = new Segment(new Point(5, 0), new Point(5, 0));

        it('segment shorter than the tolerance to circle', function () {
            expectDistance(tinySegment(5, 0), new Circle(new Point(0, 0), 2), 3);
            expectDistance(tinySegment(1, 0), new Circle(new Point(0, 0), 2), 1);
            expectDistance(zeroSegment, new Circle(new Point(0, 0), 2), 3);
        });
        it('segment shorter than the tolerance to arc', function () {
            expectDistance(tinySegment(5, 0), new Arc(new Point(0, 0), 2, -1, 1, true), 3);
            expectDistance(tinySegment(5, 0), new Arc(new Point(0, 0), 2, Math.PI / 2, Math.PI, true), Math.sqrt(29));
            expectDistance(zeroSegment, new Arc(new Point(0, 0), 2, -1, 1, true), 3);
        });
        it('polygon with an edge shorter than the tolerance to circle and arc', function () {
            const polygon = new Polygon([
                new Point(5, 0),
                new Point(8, 0),
                new Point(8, 3),
                new Point(5, 3),
                new Point(5, TINY)
            ]);
            expectDistance(polygon, new Circle(new Point(0, 0), 2), 3);
            expectDistance(polygon, new Arc(new Point(0, 0), 2, -1, 1, true), 3);
        });
        it('rect narrower than the tolerance to circle', function () {
            expectDistance(new Rect(5, -1, TINY, 2), new Circle(new Point(0, 0), 2), 3);
        });
        for (const r of [0, 1e-9, TINY, 1e-6]) {
            it(`circles and arcs with radius ${r}`, function () {
                const small = new Circle(new Point(5, 0), r);
                const smallArc = new Arc(new Point(5, 0), r, 0, Math.PI, true);
                const big = new Circle(new Point(0, 0), 2);
                expectDistance(small, big, 3);
                expectDistance(small, new Circle(new Point(5, 4), r), 4);
                expectDistance(small, new Arc(new Point(0, 0), 2, -1, 1, true), 3);
                expectDistance(smallArc, big, 3);
                expectDistance(smallArc, new Arc(new Point(0, 0), 2, -1, 1, true), 3);
            });
        }
    });

    describe('relations and boolean operations', function () {
        const square = () => new Polygon([new Point(0, 0), new Point(4, 0), new Point(4, 4), new Point(0, 4)]);

        it('relations of a segment shorter than the tolerance and a polygon or a circle', function () {
            expect(Relations.inside(tinySegment(2, 2), square())).to.equal(true);
            expect(Relations.disjoint(tinySegment(9, 2), square())).to.equal(true);
            expect(Relations.inside(tinySegment(0, 0), new Circle(new Point(0, 0), 2))).to.equal(true);
            expect(square().contains(tinySegment(2, 2))).to.equal(true);
        });
        it('point in a polygon whose rounded corner has a radius shorter than the tolerance', function () {
            // The length of a 3/4 arc is above the tolerance, so ray shooting does not skip the edge
            // and asks for its tangent; its radius is below the tolerance
            const r = TINY;
            const pc = new Point(4, 2);
            const loop = new Arc(pc, r, -Math.PI / 4, (-3 * Math.PI) / 4, true);
            const polygon = new Polygon([
                new Segment(new Point(0, 0), new Point(4, 0)),
                new Segment(new Point(4, 0), loop.start),
                loop,
                new Segment(loop.end, new Point(0, 4)),
                new Segment(new Point(0, 4), new Point(0, 0))
            ]);
            expect(polygon.contains(new Point(1, loop.start.y))).to.equal(true);
            expect(polygon.contains(new Point(-1, loop.start.y))).to.equal(false);
        });
        it('boolean operations on a polygon with an edge shorter than the tolerance', function () {
            const other = new Polygon([
                new Point(2, 2),
                new Point(6, 2),
                new Point(6, 2 + TINY),
                new Point(6, 6),
                new Point(2, 6)
            ]);
            expect(BooleanOperations.intersect(square(), other).area()).to.be.closeTo(4, 1e-5);
            expect(BooleanOperations.unify(square(), other).area()).to.be.closeTo(28, 1e-5);
            expect(BooleanOperations.subtract(square(), other).area()).to.be.closeTo(12, 1e-5);
        });
        describe('segment passing within the tolerance of a vertex, but not through it (issue #329)', function () {
            const triangle = () =>
                new Polygon([
                    [0, 0],
                    [10, 0],
                    [0, 10]
                ]);
            // passes 1.1e-6 below the vertex (0, 10): the vertex is 1.07e-6 away from the segment
            const segment = () => new Segment(new Point(4, 10.9999989), new Point(-8, 7.9999989));

            it('intersection with an edge is a point on both segments', function () {
                const edge = new Segment(new Point(10, 0), new Point(0, 10));
                const ip = segment().intersect(edge);
                expect(ip.length).to.equal(1);
                expect(segment().contains(ip[0])).to.equal(true);
                expect(edge.contains(ip[0])).to.equal(true);
            });
            it('Relations.relate() returns a result', function () {
                const de9im = Relations.relate(segment(), triangle());
                expect(de9im.I2I.length).to.equal(0);
                expect(de9im.I2E.length).to.be.greaterThan(0);
            });
            it('polygon.contains() returns false', function () {
                expect(triangle().contains(segment())).to.equal(false);
            });

            describe('segment ending just before the vertex', function () {
                // The line through the segment crosses the line through the edge x = 0 next to the vertex (0, 0),
                // 1.24e-6 past the end of the segment, but less than the tolerance away from it by x and by y
                const end = () => new Point(9.9e-7, -1.53e-6);
                const segments = () => [new Segment(new Point(4, -3), end()), new Segment(end(), new Point(4, -3))];

                it('has no intersection with the edge, in any order', function () {
                    const edge = new Segment(new Point(0, 10), new Point(0, 0));
                    for (const seg of segments()) {
                        expect(seg.intersect(edge)).to.deep.equal([]);
                        expect(edge.intersect(seg)).to.deep.equal([]);
                    }
                });
                it('Relations.relate() and polygon.contains() return a result', function () {
                    for (const seg of segments()) {
                        expect(Relations.disjoint(seg, triangle())).to.equal(true);
                        expect(triangle().contains(seg)).to.equal(false);
                    }
                });
            });
        });
    });

    describe('boundaries of two polygons closer than a few tolerances', function () {
        const polygon = vertices => new Polygon(vertices.map(([x, y]) => new Point(x, y)));
        const check = (a, b, common) => {
            const [p, q] = [polygon(a), polygon(b)];
            const [areaP, areaQ] = [p.area(), q.area()];
            expect(BooleanOperations.unify(p, q).area()).to.be.closeTo(areaP + areaQ - common, 1e-3);
            expect(BooleanOperations.intersect(p, q).area()).to.be.closeTo(common, 1e-3);
            expect(BooleanOperations.subtract(p, q).area()).to.be.closeTo(areaP - common, 1e-3);
            expect(BooleanOperations.subtract(q, p).area()).to.be.closeTo(areaQ - common, 1e-3);
            expect(() => Relations.relate(p, q)).to.not.throw();
        };

        it('unify() keeps both polygons when a vertex of one touches an edge of the other', function () {
            const square = [
                [0, 0],
                [10, 0],
                [10, 10],
                [0, 10]
            ];
            const triangle = [
                [3, 1.2e-6],
                [-2, -5],
                [8, -6]
            ];
            check(square, triangle, 0);
            check(triangle, square, 0);
        });
        it('a vertex of the second polygon next to an edge of the first', function () {
            const a = [
                [5.89, -6.23],
                [3.05, 6.73],
                [-8.86, -2.04]
            ];
            const b = [
                [3.7, -2.77],
                [3.9923365, 2.4297557],
                [3.51, 9.72]
            ];
            check(a, b, 1.303966);
        });
        it('two vertices of one polygon next to vertices of the other', function () {
            const a = [
                [-8.5, 3.66],
                [-1.02, -6.93],
                [6.44, 3.56]
            ];
            const b = [
                [-8.4999985, 3.6599983],
                [5.19, -1.56],
                [6.4400011, 3.5600012]
            ];
            check(a, b, 33.045168);
        });
    });

    it('a line through two points equal up to the tolerance is still rejected', function () {
        expect(() => new Line(new Point(1, 1), new Point(1 + TINY, 1))).to.throw(Errors.ILLEGAL_PARAMETERS.message);
    });
});

'use strict';

import {expect} from 'chai';
import Flatten from '../../src/compat/index';
import {uniquePoints} from '../../src/algorithms/intersection';

let {Polygon, Multiline} = Flatten;
let {point, vector, segment, line, ray, circle, arc, box} = Flatten;

// true if no two points in the array are equal up to library tolerance
function allDistinct(points) {
    for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
            if (points[i].equalTo(points[j])) return false;
        }
    }
    return true;
}

// true if every expected point is found in the result (order independent, tolerance based)
function containsAll(points, expected) {
    return expected.every(e => points.some(p => p.equalTo(e)));
}

describe('#Algorithms.Intersection', function () {
    describe('uniquePoints', function () {
        it('Returns empty array for empty input', function () {
            expect(uniquePoints([])).to.deep.equal([]);
        });
        it('Returns a new array and does not modify the input', function () {
            const input = [point(1, 1), point(1, 1)];
            const result = uniquePoints(input);
            expect(result).to.not.equal(input);
            expect(input.length).to.equal(2);
            expect(result.length).to.equal(1);
        });
        it('Keeps the first occurrence and preserves the order', function () {
            const p1 = point(3, 0),
                p2 = point(1, 0),
                p3 = point(2, 0);
            const result = uniquePoints([p1, p2, point(3, 0), p3, point(1, 0)]);
            expect(result.length).to.equal(3);
            expect(result[0]).to.equal(p1);
            expect(result[1]).to.equal(p2);
            expect(result[2]).to.equal(p3);
        });
        it('Treats points equal up to tolerance as duplicates', function () {
            const tol = Flatten.Utils.getTolerance();
            const result = uniquePoints([point(1, 1), point(1 + tol / 2, 1 - tol / 2)]);
            expect(result.length).to.equal(1);
        });
        it('Keeps points that differ by more than tolerance', function () {
            const tol = Flatten.Utils.getTolerance();
            const result = uniquePoints([point(1, 1), point(1 + 2 * tol, 1), point(1, 1 + 2 * tol)]);
            expect(result.length).to.equal(3);
        });
        it('Keeps points with equal x and different y', function () {
            const result = uniquePoints([point(0, 0), point(0, 1), point(0, 2), point(0, 1)]);
            expect(result.length).to.equal(3);
        });
        it('Respects tolerance set by Flatten.Utils.setTolerance', function () {
            const saved = Flatten.Utils.getTolerance();
            try {
                Flatten.Utils.setTolerance(0.01);
                expect(uniquePoints([point(0, 0), point(0.005, 0.005)]).length).to.equal(1);
            } finally {
                Flatten.Utils.setTolerance(saved);
            }
            expect(uniquePoints([point(0, 0), point(0.005, 0.005)]).length).to.equal(2);
        });
    });

    // Issue #200: composite shapes are intersected edge by edge, and an intersection
    // at a vertex shared by two edges used to be reported twice
    describe('Intersection point at a shared vertex is reported once (issue #200)', function () {
        const b = box(0, 0, 10, 10);
        const square = new Polygon(b.toPoints());
        // polyline (0,0) -> (5,0) -> (5,5) -> (10,5)
        const polyline = new Multiline([
            segment(point(0, 0), point(5, 0)),
            segment(point(5, 0), point(5, 5)),
            segment(point(5, 5), point(10, 5))
        ]);

        it('Segment through box corners', function () {
            const ip = segment(point(-5, -5), point(15, 15)).intersect(b);
            expect(ip.length).to.equal(2);
            expect(containsAll(ip, [point(0, 0), point(10, 10)])).to.be.true;
        });
        it('Segment touching box at a corner only', function () {
            const ip = segment(point(10, 10), point(20, 0)).intersect(b);
            expect(ip.length).to.equal(1);
            expect(ip[0].equalTo(point(10, 10))).to.be.true;
        });
        it('Line through box corners', function () {
            const ip = line(point(0, 0), point(10, 10)).intersect(b);
            expect(ip.length).to.equal(2);
        });
        it('Ray through box corners', function () {
            const ip = ray(point(-5, -5), vector(-1, 1)).intersect(b); // ray towards (1,1)
            expect(ip.length).to.equal(2);
            expect(allDistinct(ip)).to.be.true;
        });
        it('Circle through box corners', function () {
            const ip = circle(point(0, 0), 10).intersect(b);
            expect(ip.length).to.equal(2);
            expect(containsAll(ip, [point(10, 0), point(0, 10)])).to.be.true;
        });
        it('Arc through box corners', function () {
            const ip = arc(point(0, 0), 10, 0, Math.PI / 2, true).intersect(b);
            expect(ip.length).to.equal(2);
            expect(containsAll(ip, [point(10, 0), point(0, 10)])).to.be.true;
        });
        it('Segment through polygon vertices, both argument orders', function () {
            const seg = segment(point(-5, -5), point(15, 15));
            for (let ip of [seg.intersect(square), square.intersect(seg)]) {
                expect(ip.length).to.equal(2);
                expect(containsAll(ip, [point(0, 0), point(10, 10)])).to.be.true;
            }
        });
        it('Circle through polygon vertices, both argument orders', function () {
            const c = circle(point(0, 0), 10);
            for (let ip of [c.intersect(square), square.intersect(c)]) {
                expect(ip.length).to.equal(2);
            }
        });
        it('Arc through polygon vertices, both argument orders', function () {
            const a = arc(point(0, 0), 10, 0, Math.PI / 2, true);
            for (let ip of [a.intersect(square), square.intersect(a)]) {
                expect(ip.length).to.equal(2);
            }
        });
        it('Polygon touching polygon at a vertex', function () {
            const other = new Polygon(box(10, 10, 20, 20).toPoints());
            const ip = square.intersect(other);
            expect(ip.length).to.equal(1);
            expect(ip[0].equalTo(point(10, 10))).to.be.true;
        });
        it('Polygon crossing polygon at vertices', function () {
            // diamond whose vertices lie on the sides of the square, and whose sides
            // pass through no square vertex
            const diamond = new Polygon([point(5, 0), point(10, 5), point(5, 10), point(0, 5)]);
            const ip = square.intersect(diamond);
            expect(ip.length).to.equal(4);
            expect(allDistinct(ip)).to.be.true;
        });
        it('Segment through multiline vertices (the case from issue #200)', function () {
            const seg = segment(point(5, -5), point(5, 10));
            for (let ip of [seg.intersect(polyline), polyline.intersect(seg)]) {
                expect(ip.length).to.equal(2);
                expect(containsAll(ip, [point(5, 0), point(5, 5)])).to.be.true;
            }
        });
        it('Line overlapping a multiline edge', function () {
            const ip = line(point(0, 5), point(10, 5)).intersect(polyline);
            expect(ip.length).to.equal(2);
            expect(containsAll(ip, [point(5, 5), point(10, 5)])).to.be.true;
        });
        it('Circle through a multiline vertex', function () {
            const ip = circle(point(5, -5), 5).intersect(polyline);
            expect(ip.length).to.equal(1);
            expect(ip[0].equalTo(point(5, 0))).to.be.true;
        });
        it('Multiline crossing multiline at vertices', function () {
            const other = new Multiline([segment(point(0, -5), point(5, 0)), segment(point(5, 0), point(10, 5))]);
            const ip = polyline.intersect(other);
            expect(allDistinct(ip)).to.be.true;
            expect(containsAll(ip, [point(5, 0), point(10, 5)])).to.be.true;
            expect(ip.length).to.equal(2);
        });
        it('Multiline through polygon vertices, both argument orders', function () {
            const ml = new Multiline([segment(point(-5, -5), point(5, 5)), segment(point(5, 5), point(15, 15))]);
            for (let ip of [ml.intersect(square), square.intersect(ml)]) {
                expect(ip.length).to.equal(2);
                expect(containsAll(ip, [point(0, 0), point(10, 10)])).to.be.true;
            }
        });
        it('Duplicates are detected up to tolerance', function () {
            const tol = Flatten.Utils.getTolerance();
            // multiline joint shifted by less than tolerance from the crossing point
            const ml = new Multiline([
                segment(point(0, 0), point(5 + tol / 10, 0)),
                segment(point(5 + tol / 10, 0), point(10, 0))
            ]);
            const ip = segment(point(5, -5), point(5, 5)).intersect(ml);
            expect(ip.length).to.equal(1);
        });
    });

    describe('Coincident end points of overlapping primitives are reported once', function () {
        it('Equal arcs', function () {
            const a = arc(point(0, 0), 5, 0, Math.PI, true);
            const ip = a.intersect(arc(point(0, 0), 5, 0, Math.PI, true));
            expect(ip.length).to.equal(2);
            expect(containsAll(ip, [point(5, 0), point(-5, 0)])).to.be.true;
        });
        it('Full-circle arc and the same circle', function () {
            const ip = arc(point(0, 0), 5, 0, 2 * Math.PI, true).intersect(circle(point(0, 0), 5));
            expect(ip.length).to.equal(1);
        });
    });

    describe('Edges that coincide within tolerance are intersected (issue #207)', function () {
        // Horizontal edges have flat bounding boxes, so a rounding-noise offset
        // in y made the exact box search miss them
        const y = -334.17999999999995;
        const p1 = new Polygon([
            [-268, -334.18],
            [-1768, -334.18],
            [-1768, -686.18],
            [-268, -686.18]
        ]);
        const p2 = new Polygon([
            [-968, y],
            [-868, y],
            [-868, y + 100],
            [-968, y + 100]
        ]);
        const expected = [point(-968, -334.18), point(-868, -334.18)];

        it('Polygon to polygon', function () {
            for (let ip of [p1.intersect(p2), p2.intersect(p1)]) {
                expect(ip.length).to.equal(2);
                expect(containsAll(ip, expected)).to.be.true;
            }
        });
    });
});

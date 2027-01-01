'use strict';

import { expect } from 'chai';
import Flatten from '../../index';
import {Polygon, point, circle, segment, arc} from '../../index';
import {issue229Pair1} from './fixtures/issue_229_shapes';
import {ray_shoot} from "../../src/algorithms/ray_shooting";

describe('#Algorithms.Ray_Shooting', function() {
    it('Function defined', function () {
        expect(ray_shoot).to.exist;
        expect(ray_shoot).to.be.a('function');
    });
    it('Can check point in contour. Rectangle Case 1 Inside',function() {
        let polygon = new Polygon();
        let points = [point(1,1), point(3,1), point(3,3), point(1,3)];
        let face = polygon.addFace(points);
        let contains = ray_shoot(polygon, point(2,2));
        expect(contains).to.be.equal(Flatten.INSIDE);
    });
    it('Can check point in contour. Rectangle Case 2 Quick reject - outside',function() {
        let polygon = new Polygon();
        let points = [point(1,1), point(3,1), point(3,3), point(1,3)];
        let face = polygon.addFace(points);
        let contains = ray_shoot(polygon, point(0,2));
        expect(contains).to.be.equal(Flatten.OUTSIDE);
    });
    it('Can check point in contour. Rectangle Case 3. Boundary overlapping',function() {
        let polygon = new Polygon();
        let points = [point(1,1), point(3,1), point(3,3), point(1,3)];
        let face = polygon.addFace(points);
        let contains = ray_shoot(polygon, point(2,3));
        expect(contains).to.be.equal(Flatten.BOUNDARY);
    });
    it('Can check point in contour. Circle Case 1 Boundary top',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        polygon.addFace([a]);
        //polygon.addFace([b]);
        let pt = point(200,100);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.BOUNDARY);
    });
    it('Can check point in contour. Donut Case 1 Boundary top',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        polygon.addFace([a]);
        polygon.addFace([b]);
        let pt = point(200,100);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.BOUNDARY);
    });
    it('Can check point in contour. Donut Case 2 Center',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        polygon.addFace([a]);
        polygon.addFace([b]);
        let pt = point(200,200);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.OUTSIDE);
    });
    it('Can check point in contour. Donut Case 3 Inside',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        polygon.addFace([a]);
        polygon.addFace([b]);
        let pt = point(200,290);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.INSIDE);
    });
    it('Can check point in contour. Donut Case 4 Boundary inner circle start',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        polygon.addFace([a]);
        polygon.addFace([b]);
        let pt = point(125, 200);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.BOUNDARY);
    });
    it('Can check point in contour. Donut Case 5 Another island inside',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        let c = circle(point(200,200), 20).toArc(true);
        polygon.addFace([a]);
        polygon.addFace([b]);
        polygon.addFace([c]);
        let pt = point(200, 200);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.INSIDE);
    });
    it('Can check point in contour. Donut Case 6 Another island inside',function() {
        let polygon = new Polygon();
        let a = circle(point(200,200), 100).toArc(true);
        let b = circle(point(200,200), 75).toArc(false);
        let c = circle(point(200,200), 20).toArc(true);
        polygon.addFace([a]);
        polygon.addFace([b]);
        polygon.addFace([c]);
        let pt = point(150, 210);
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.OUTSIDE);
    });
    it('Can check point in contour. Multipolygon with touching faces - outside', function() {
        const polygon = new Flatten.Polygon();
        polygon.addFace([ point(90, 10), point(100, 10), point(100, 50), point(90, 50) ]);
        polygon.addFace([ point(100, 0), point(120, 0), point(120, 10), point(100, 10) ]);
        const pt = point(85, 10)
        let contains = ray_shoot(polygon, pt);
        expect(contains).to.be.equal(Flatten.OUTSIDE);
    })
    it('Can check point in contour. Multipolygon with touching faces - boundary', function() {
        const polygon = new Flatten.Polygon();
        polygon.addFace([ point(90, 10), point(100, 10), point(100, 50), point(90, 50) ]);
        polygon.addFace([ point(100, 0), point(120, 0), point(120, 10), point(100, 10) ]);

        let contains = ray_shoot(polygon, point(95, 10));
        expect(contains).to.be.equal(Flatten.BOUNDARY);
    })
    it('Can check point in contour. Polygon with self-touching face - outside', function() {
        const polygon = new Flatten.Polygon();
        polygon.addFace([
            point(90, 10), point(100, 10), point(100, 50), point(110, 50), point(110, 10), point(100, 10), point(100, 0),
            point(120, 0), point(120, 60), point(90, 60)
        ]);

        let contains = ray_shoot(polygon, point(85, 10));
        expect(contains).to.be.equal(Flatten.OUTSIDE);
    })
    it('classifies points when a cutout has a near-zero edge', function() {
        const polygon = new Polygon();
        polygon.addFace([point(0, -10000000), point(5000000, -10000000),
            point(5000000, 0), point(0, 0)]);
        const vertices = [
            point(2006000.0000000026, -7048999.999999999),
            point(2006000.0000000026, -7048999.999999997),
            point(2005559.9998705671, -7040043.591610284),
            point(3000000, -7000000)
        ];
        polygon.addFace(vertices.map((v, i) => new Flatten.Segment(v, vertices[(i + 1) % vertices.length])));
        expect(ray_shoot(polygon, point(1901000.0000000028, -7048999.999999999))).to.equal(Flatten.INSIDE);
        expect(ray_shoot(polygon, point(2330000, -7030000))).to.equal(Flatten.OUTSIDE);
        expect(ray_shoot(polygon, point(5000001, -7020000))).to.equal(Flatten.OUTSIDE);
    });

    it('counts shared vertices across zero-length edges in either direction', function() {
        const vertices = [point(0, 0), point(3, 0), point(3, 2),
            point(3, 2 + 5e-7), point(3, 2 + 9e-7), point(3, 4), point(0, 4)];
        for (const ordered of [vertices, [...vertices].reverse()]) {
            for (let start = 0; start < ordered.length; start++) {
                const points = ordered.slice(start).concat(ordered.slice(0, start));
                const polygon = new Polygon();
                polygon.addFace(points.map((v, i) => new Flatten.Segment(v, points[(i + 1) % points.length])));
                expect(ray_shoot(polygon, point(1, 2))).to.equal(Flatten.INSIDE);
                expect(ray_shoot(polygon, point(-1, 2))).to.equal(Flatten.OUTSIDE);
            }
        }
    });
    it('retains boundaries and avoids looping on an entirely degenerate face', function() {
        const polygon = new Polygon();
        const vertices = [point(1, 1), point(1 + 1e-7, 1), point(1, 1 + 1e-7)];
        polygon.addFace(vertices.map((v, i) => new Flatten.Segment(v, vertices[(i + 1) % vertices.length])));
        expect(ray_shoot(polygon, point(1, 1))).to.equal(Flatten.BOUNDARY);
        expect(ray_shoot(polygon, point(0, 1))).to.equal(Flatten.OUTSIDE);
    });

    describe('half-open crossings for tiny segment chains', function() {
        // Changing the first edge or orientation must not change containment.
        function checkVariants(shapes, queries) {
            for (const ordered of [shapes, shapes.slice().reverse().map(shape => shape.reverse())]) {
                for (let first = 0; first < ordered.length; first++) {
                    const polygon = new Polygon();
                    polygon.addFace(ordered.slice(first).concat(ordered.slice(0, first)));
                    for (const [query, expected] of queries) {
                        expect(ray_shoot(polygon, query),
                            `first=${first}, query=(${query.x}, ${query.y})`).to.equal(expected);
                    }
                }
            }
        }

        function segments(vertices) {
            return vertices.map((v, i) => new Flatten.Segment(v, vertices[(i + 1) % vertices.length]));
        }

        it('preserves crossings of tiny segment chains spanning more than tolerance', function() {
            for (const count of [2, 6]) {
                const vertices = [point(0, 0), point(3, 0),
                    ...Array.from({length: count + 1}, (_, i) => point(3, 2 + i * 9e-7)),
                    point(3, 4), point(0, 4)];
                // For six short edges neither long neighbor reaches the ray.
                const y = 2 + count * 9e-7 / 2;
                checkVariants(segments(vertices), [
                    [point(1, y), Flatten.INSIDE], [point(-1, y), Flatten.OUTSIDE],
                    [point(3, y), Flatten.BOUNDARY]
                ]);
            }
        });

        it('retains an enclosed area even when every edge is shorter than tolerance', function() {
            const step = 8e-7;
            const vertices = [];
            for (let i = 0; i < 10; i++) vertices.push(point(i * step, 0));
            for (let i = 0; i < 10; i++) vertices.push(point(10 * step, i * step));
            for (let i = 0; i < 10; i++) vertices.push(point((10 - i) * step, 10 * step));
            for (let i = 0; i < 10; i++) vertices.push(point(0, (10 - i) * step));
            checkVariants(segments(vertices), [[point(4e-6, 4e-6), Flatten.INSIDE],
                [point(-4e-6, 4e-6), Flatten.OUTSIDE], [point(0, 4e-6), Flatten.BOUNDARY]]);
        });

    });
    describe('Ray passes along boundary edges (issue #229)', function() {
        // Boundary comes from below, runs along the ray y=0 and leaves upward through an arc
        // whose tangent at the vertex is parallel to the ray: one crossing
        it('counts a crossing when the boundary leaves the ray through a tangent arc', function() {
            const polygon = new Polygon([
                segment(point(0, -2), point(2, -2)),
                segment(point(2, -2), point(2, 0)),
                segment(point(2, 0), point(3, 0)),       // lies on the ray
                arc(point(3, 1), 1, -Math.PI / 2, 0, true),
                segment(point(4, 1), point(4, 2)),
                segment(point(4, 2), point(0, 2)),
                segment(point(0, 2), point(0, -2))
            ]);
            expect(ray_shoot(polygon, point(1, 0))).to.equal(Flatten.INSIDE);
            expect(ray_shoot(polygon, point(-1, 0))).to.equal(Flatten.OUTSIDE);
        });
        it('counts a crossing when a tangent arc starts right at the vertex', function() {
            const polygon = new Polygon([
                segment(point(0, -2), point(2, -2)),
                segment(point(2, -2), point(2, 0)),
                arc(point(2, 1), 1, -Math.PI / 2, 0, true),
                segment(point(3, 1), point(3, 2)),
                segment(point(3, 2), point(0, 2)),
                segment(point(0, 2), point(0, -2))
            ]);
            expect(ray_shoot(polygon, point(1, 0))).to.equal(Flatten.INSIDE);
            expect(ray_shoot(polygon, point(-1, 0))).to.equal(Flatten.OUTSIDE);
        });
        it('does not count a touch when the ray runs along the top or bottom of a rounded rectangle', function() {
            // rounded rectangle x in [2,6], y in [-1,1], corner radius 1: top and bottom edges are on y = +-1
            const polygon = new Polygon([
                arc(point(3, 0), 1, Math.PI, 3 * Math.PI / 2, true),
                segment(point(3, -1), point(5, -1)),
                arc(point(5, 0), 1, 3 * Math.PI / 2, 2 * Math.PI, true),
                arc(point(5, 0), 1, 0, Math.PI / 2, true),
                segment(point(5, 1), point(3, 1)),
                arc(point(3, 0), 1, Math.PI / 2, Math.PI, true)
            ]);
            expect(ray_shoot(polygon, point(0, 1))).to.equal(Flatten.OUTSIDE);
            expect(ray_shoot(polygon, point(0, -1))).to.equal(Flatten.OUTSIDE);
            expect(ray_shoot(polygon, point(2.5, 0))).to.equal(Flatten.INSIDE);
        });
        it('keeps the tangent side of an arc that is only nearly tangent to the ray', function() {
            // Huge arc crossing y=0 at a tiny angle: its tangent at the vertex is within tolerance
            // of the ray, but the arc dips 1.5e-5 below it, so the boundary only touches the ray there
            const r = 1e8;
            const cy = r - 2 ** -16;
            const startAngle = Math.atan2(-cy, -Math.sqrt((r - cy) * (r + cy)));
            const bigArc = arc(point(0, cy), r, startAngle, -Math.PI / 2 + 0.001, true);
            const polygon = new Polygon([
                segment(point(-60, -10), bigArc.start),
                bigArc,
                segment(bigArc.end, point(bigArc.end.x, -10)),
                segment(point(bigArc.end.x, -10), point(-60, -10))
            ]);
            expect(ray_shoot(polygon, point(-100, 0))).to.equal(Flatten.OUTSIDE);
            expect(ray_shoot(polygon, point(0, -5))).to.equal(Flatten.INSIDE);
        });
        it('handles a long run of segments lying on the ray in linear time', function() {
            // Boundary comes from below, runs along y=0 split into 2000 segments, then goes up
            const points = [point(0, -2), point(2, -2)];
            const count = 2000;
            for (let i = 0; i <= count; i++) points.push(point(2 + 2 * i / count, 0));
            points.push(point(4, 2), point(0, 2));
            const polygon = new Polygon(points);
            expect(ray_shoot(polygon, point(1, 0))).to.equal(Flatten.INSIDE);
            expect(ray_shoot(polygon, point(-1, 0))).to.equal(Flatten.OUTSIDE);
        });
        it('classifies vertices of the issue #229 shapes', function() {
            const A = new Polygon(issue229Pair1.A);
            // inside A, on the lines of the tab edges y = +-0.4445
            expect(ray_shoot(A, point(-0.3224, 0.4445))).to.equal(Flatten.INSIDE);
            expect(ray_shoot(A, point(-0.3224, -0.4445))).to.equal(Flatten.INSIDE);
            // outside A, left of it, on the same lines
            expect(ray_shoot(A, point(-1.587, 0.4445))).to.equal(Flatten.OUTSIDE);
            expect(ray_shoot(A, point(-1.587, -0.4445))).to.equal(Flatten.OUTSIDE);
        });
    });
    describe('ray that grazes an arc within the tolerance', function () {
        // Copper pour and trace with round end caps, tscircuit/checks#588 and circuit-json-util#360.
        // The top of the end cap is at y = 9.000001, and the pour has a vertex at y = 9, 61 mm to the left.
        const trace = capsule(-7.11539641921472, -3.14, 4.94960458078528, 8.925001, 0.075);
        const pourVertex = point(-56.8, 9);

        function capsule(x1, y1, x2, y2, r) {
            const angle = Math.atan2(y2 - y1, x2 - x1);
            const first = arc(point(x1, y1), r, angle + Math.PI / 2, angle - Math.PI / 2, true);
            const second = arc(point(x2, y2), r, angle - Math.PI / 2, angle + Math.PI / 2, true);
            return new Polygon([first, segment(first.end, second.start), second, segment(second.end, first.start)]);
        }

        it('does not contain a point far outside (tscircuit/checks#588)', function () {
            expect(trace.distanceTo(pourVertex)[0]).to.be.greaterThan(50);
            expect(trace.contains(pourVertex)).to.equal(false);
            expect(trace.reverse().contains(pourVertex)).to.equal(false);
        });
        it('contains a point inside when the ray grazes an arc of a hole', function () {
            const pour = new Polygon([point(-63, -10), point(20, -10), point(20, 20), point(-63, 20)]);
            pour.addFace([...trace.edges].map(edge => edge.shape));
            expect(ray_shoot(pour, pourVertex)).to.equal(Flatten.INSIDE);
        });
        it('gives the right answer at any height near the top and the bottom of a round cap', function () {
            for (const angle of [0, 0.3, Math.PI / 4, Math.PI / 2, 2, Math.PI, 4, 5.5]) {
                const [x, y] = [10 * Math.cos(angle), 10 * Math.sin(angle)];
                const shape = capsule(0, 0, x, y, 0.5);
                for (const height of [0.5, -0.5, y + 0.5, y - 0.5]) {
                    for (const offset of [0, 1e-12, 3e-7, 9.9e-7, 1e-6, 1.01e-6, 1e-5]) {
                        for (const sign of [1, -1]) {
                            const pt = point(-50, height + sign * offset);
                            expect(ray_shoot(shape, pt), `angle ${angle}, y ${pt.y}`).to.equal(Flatten.OUTSIDE);
                        }
                    }
                }
            }
        });
    });
    describe('#Issue 368: point equalTo() a vertex within tolerance box corners', function () {
        const square = () => new Polygon([point(0, 0), point(10, 0), point(10, 10), point(0, 10)]);
        it('returns BOUNDARY for a point within DP_TOL on each axis but farther than DP_TOL by distance', function () {
            const poly = square();
            expect(ray_shoot(poly, point(-8e-7, -8e-7))).to.equal(Flatten.BOUNDARY);
            expect(ray_shoot(poly, point(10 + 8e-7, -8e-7))).to.equal(Flatten.BOUNDARY);
            expect(ray_shoot(poly, point(10 + 8e-7, 10 + 8e-7))).to.equal(Flatten.BOUNDARY);
            expect(ray_shoot(poly, point(-8e-7, 10 + 8e-7))).to.equal(Flatten.BOUNDARY);
        });
        it('returns OUTSIDE once either coordinate exceeds DP_TOL from the vertex', function () {
            const poly = square();
            expect(ray_shoot(poly, point(-1.5e-6, -8e-7))).to.equal(Flatten.OUTSIDE);
            expect(ray_shoot(poly, point(-8e-7, -1.5e-6))).to.equal(Flatten.OUTSIDE);
        });
        it('relates and contains a segment starting or ending almost at a polygon vertex', function () {
            const poly = square();
            const segIn = new Flatten.Segment(point(-8e-7, -8e-7), point(5, 5));
            const relIn = Flatten.Relations.relate(segIn, poly);
            expect(relIn.I2I.length).to.equal(1);
            expect(relIn.I2E.length).to.equal(0);
            expect(poly.contains(segIn)).to.equal(true);

            const segRev = new Flatten.Segment(point(5, 5), point(-8e-7, -8e-7));
            expect(poly.contains(segRev)).to.equal(true);

            const segDiag = new Flatten.Segment(point(-8e-7, -8e-7), point(10 + 8e-7, 10 + 8e-7));
            const relDiag = Flatten.Relations.relate(segDiag, poly);
            expect(relDiag.I2I.length).to.equal(1);
            expect(relDiag.I2E.length).to.equal(0);
            expect(poly.contains(segDiag)).to.equal(true);

            const segEdge = new Flatten.Segment(point(-8e-7, -8e-7), point(10 + 8e-7, -8e-7));
            const relEdge = Flatten.Relations.relate(segEdge, poly);
            expect(relEdge.I2I.length).to.equal(0);
            expect(relEdge.I2E.length).to.equal(0);

            const segOut = new Flatten.Segment(point(-8e-7, -8e-7), point(-5, -5));
            expect(new Flatten.Edge(segOut).setInclusion(poly)).to.equal(Flatten.OUTSIDE);
        });
        it('returns BOUNDARY for a point equalTo() an arc edge endpoint', function () {
            const poly = new Polygon([
                new Flatten.Arc(point(0, 0), 10, 0, Math.PI, true),
                new Flatten.Segment(point(-10, 0), point(10, 0))
            ]);
            const edge = [...poly.edges][0];
            const near = point(edge.start.x + 8e-7, edge.start.y - 8e-7);
            expect(near.equalTo(edge.start)).to.equal(true);
            expect(near.distanceTo(edge.start)[0]).to.be.greaterThan(Flatten.DP_TOL);
            expect(ray_shoot(poly, near)).to.equal(Flatten.BOUNDARY);
        });
    });
});

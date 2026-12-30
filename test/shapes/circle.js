'use strict';

import {expect} from 'chai';
import Flatten from '../../src/compat/index';

import {Point, Vector, Circle, Line, Segment, Arc, Polygon, Edge, Face, Ray, Rect, Box, Multiline} from '../../index';

import {point, vector, circle, line, segment, arc, matrix, ray} from '../../src/compat/index';

describe('#Flatten.Circle', function () {
    it('May create new instance of Circle', function () {
        let circle = new Circle(new Point(0, 0), 1);
        expect(circle).to.be.an.instanceof(Circle);
    });
    it('Constructor Circle(pt, r) creates new circle', function () {
        let circle = new Circle(new Point(1, 1), 2);
        expect(circle.pc).to.deep.equal({x: 1, y: 1});
        expect(circle.r).to.equal(2);
    });
    it('New circle may be constructed by function call', function () {
        expect(circle(point(1, 1), 3)).to.deep.equal(new Circle(new Point(1, 1), 3));
    });
    it('May create new instance by clone', function () {
        let circle = new Circle(new Point(1, 1), 2);
        let circle1 = circle.clone();
        expect(circle1).to.deep.equal(circle);
        expect(circle1 === circle).to.be.false;
    });
    it('Method contains returns true if point belongs to the circle', function () {
        let pt = new Point(0, 1);
        let circle = new Circle(new Point(0, 0), 2);
        expect(circle.contains(pt)).to.equal(true);
    });
    describe('Method contains with other shapes (P3.16)', function () {
        const circle = new Circle(new Point(0, 0), 5);
        it('contains a rect when all four corners are inside or on the circle', function () {
            expect(circle.contains(new Rect(-2, -2, 4, 4))).to.equal(true);
            expect(circle.contains(new Rect(-3, -4, 6, 8))).to.equal(true); // corners on the circle
            expect(circle.contains(new Rect(0, 0, 4, 4))).to.equal(false);
            expect(circle.contains(new Rect(10, 10, 1, 1))).to.equal(false);
        });
        it('contains a polygon when every edge is inside, holes included', function () {
            const square = new Polygon([
                [-3, -3],
                [3, -3],
                [3, 3],
                [-3, 3]
            ]);
            expect(circle.contains(square)).to.equal(true);
            const withHole = square.clone();
            withHole.addFace([new Point(-1, -1), new Point(-1, 1), new Point(1, 1), new Point(1, -1)]);
            expect(circle.contains(withHole)).to.equal(true);
            const big = new Polygon([
                [-4, -4],
                [4, -4],
                [4, 4],
                [-4, 4]
            ]);
            expect(circle.contains(big)).to.equal(false);
            // A second face outside the circle
            const twoIslands = square.clone();
            twoIslands.addFace([new Point(10, 10), new Point(11, 10), new Point(11, 11)]);
            expect(circle.contains(twoIslands)).to.equal(false);
        });
        it('contains a polygon with arc edges', function () {
            const inner = new Polygon(new Circle(new Point(1, 0), 2));
            expect(circle.contains(inner)).to.equal(true);
            const crossing = new Polygon(new Circle(new Point(4, 0), 2));
            expect(circle.contains(crossing)).to.equal(false);
        });
        it('contains a multiline of segments and arcs; never a multiline with a line or a ray', function () {
            const ml = new Multiline([
                new Segment(new Point(-1, 0), new Point(0, 0)),
                new Arc(new Point(1, 0), 1, Math.PI, 0, false)
            ]);
            expect(circle.contains(ml)).to.equal(true);
            const out = new Multiline([new Segment(new Point(0, 0), new Point(6, 0))]);
            expect(circle.contains(out)).to.equal(false);
            const split = new Line(new Point(0, 0), new Vector(0, 1)).split([new Point(0, 0)]);
            expect(circle.contains(new Multiline(split))).to.equal(false);
        });
        it('contains an arc or a circle that touches it from inside (P3.16)', function () {
            expect(circle.contains(new Circle(new Point(3, 0), 2))).to.equal(true);
            expect(circle.contains(new Circle(new Point(3, 0), 2.1))).to.equal(false);
            expect(circle.contains(new Circle(new Point(0, 0), 5))).to.equal(true);
            expect(circle.contains(new Arc(new Point(3, 0), 2, -1, 1, true))).to.equal(true);
            expect(circle.contains(new Arc(new Point(0, 0), 5, 0, 1, true))).to.equal(true);
            expect(circle.contains(new Arc(new Point(0, 0), 5.1, 0, 1, true))).to.equal(false);
            // The far side of its circle is not on the arc: the ends decide
            expect(circle.contains(new Arc(new Point(4, 0), 2, Math.PI / 2, (3 * Math.PI) / 2, true))).to.equal(true);
            expect(circle.contains(new Arc(new Point(4, 0), 2, -Math.PI / 2, Math.PI / 2, true))).to.equal(false);
            // A polygon inscribed with arc edges
            expect(circle.contains(new Polygon(new Circle(new Point(1, 0), 4)))).to.equal(true);
        });
        it('never contains a line or a ray', function () {
            expect(circle.contains(new Line(new Point(0, 0), new Vector(0, 1)))).to.equal(false);
            expect(circle.contains(new Ray(new Point(0, 0), new Vector(0, 1)))).to.equal(false);
        });
        it('throws for a Box, a Vector and unknown values', function () {
            expect(() => circle.contains(new Box(0, 0, 1, 1))).to.throw('Box is not a shape');
            expect(() => circle.contains(new Vector(1, 1))).to.throw('Unsupported shape type');
            expect(() => circle.contains({x: 1, y: 1})).to.throw('Unsupported shape type');
        });
    });
    it('Getter center returns a copy of the center point', function () {
        let circle = new Circle(new Point(1, 2), 2);
        let center = circle.center;
        expect(center).to.deep.equal({x: 1, y: 2});
        expect(center === circle.pc).to.be.false;
        center.x = 10;
        expect(circle.pc).to.deep.equal({x: 1, y: 2});
    });
    it('Can return circle bounding box', function () {
        let circle = new Circle(new Point(0, 0), 2);
        expect(circle.box).to.deep.equal({xmin: -2, ymin: -2, xmax: 2, ymax: 2});
    });
    it('Can scale the radius of a circle using transformation matrix', function () {
        const c = new Circle(new Point(3, 4), 2);
        const scaled = c.transform(
            matrix()
                .translate(1, -2)
                .rotate(Math.PI / 3)
                .scale(3, 3)
        );
        expect(scaled.r).to.be.closeTo(6, Flatten.DP_TOL);

        const mirrored = c.transform(matrix().scale(-0.5, 0.5));
        expect(mirrored.pc.equalTo(point(-1.5, 2))).to.be.true;
        expect(mirrored.r).to.be.closeTo(1, Flatten.DP_TOL);
    });
    it('Transformation that makes an ellipse of a circle or an arc throws', function () {
        const c = new Circle(new Point(1, 1), 2);
        const a = arc(point(1, 1), 2, 0, Math.PI / 2, true);
        const round = new Polygon(c);
        const skew = matrix(1, 0, 0.5, 1, 0, 0);
        for (const shape of [c, a, round, new Multiline([a])]) {
            for (const m of [matrix().scale(2, 1), skew, matrix().scale(2e-4, 1e-4)]) {
                expect(() => shape.transform(m)).to.throw('Operation is not supported');
            }
        }
        expect(() => round.scale(2, 1)).to.throw('Operation is not supported');
        // small and large even scales are fine, a polygon of segments scales in any way
        expect(c.transform(matrix().rotate(1).scale(1e-4, -1e-4)).r).to.be.closeTo(2e-4, 1e-12);
        expect(c.transform(matrix().rotate(1).scale(1e6, 1e6)).r).to.be.closeTo(2e6, 1e-3);
        expect(c.transform(matrix().scale(0, 0)).r).to.equal(0);
        expect(new Polygon(new Box(0, 0, 1, 1)).scale(2, 1).area()).to.equal(2);
    });
    it('Can transform circle into closed CCW arc', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let arc = circle.toArc(true);
        expect(arc.sweep).to.equal(Flatten.PIx2);
        expect(arc.start.equalTo(point(-2, 0))).to.be.true;
        expect(arc.end.equalTo(point(-2, 0))).to.be.true;
    });
    it('Can transform circle into closed CW arc', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let arc = circle.toArc(false);
        expect(arc.sweep).to.equal(Flatten.PIx2);
        expect(arc.start.equalTo(point(-2, 0))).to.be.true;
        expect(arc.end.equalTo(point(-2, 0))).to.be.true;
    });
    it('Can intersect circle with line. Case 1 no intersection', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let line = new Line(point(3, 3), vector(0, 1));
        let ip = circle.intersect(line);
        expect(ip.length).to.equal(0);
    });
    it('Can intersect circle with line. Case 2 Touching', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let line = new Line(point(3, 2), vector(0, 1));
        let ip = circle.intersect(line);
        expect(ip.length).to.equal(1);
        expect(ip[0]).to.deep.equal({x: 0, y: 2});
    });
    it('Can intersect circle with line. Case 3 Two points', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let line = new Line(point(1, 1), vector(0, 1));
        let ip = circle.intersect(line);
        expect(ip.length).to.equal(2);
    });
    it('Can intersect circle with segment. One point', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let segment = new Segment(point(1, 1), point(3, 3));
        let ip = circle.intersect(segment);
        expect(ip.length).to.equal(1);
    });
    it('Can intersect circle with segment.2 points', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let segment = new Segment(point(-3, -3), point(3, 3));
        let ip = circle.intersect(segment);
        expect(ip.length).to.equal(2);
    });
    it('Can intersect circle with arc', function () {
        let circle = new Circle(new Point(0, 0), 2);
        let circle1 = new Circle(new Point(0, 1), 2);
        let arc = circle1.toArc();
        let ip = circle.intersect(arc);
        expect(ip.length).to.equal(2);
    });
    it('Can intersect circle with circle - quick reject', function () {
        let circle1 = new Circle(new Point(0, 0), 2);
        let circle2 = new Circle(new Point(5, 4), 2);
        let ip = circle1.intersect(circle2);
        expect(ip.length).to.equal(0);
    });
    it('Can intersect circle with circle - no intersection r1 + r2 < dist', function () {
        let circle1 = new Circle(new Point(0, 0), 2);
        let circle2 = new Circle(new Point(2, 2), 0.5);
        let ip = circle1.intersect(circle2);
        expect(ip.length).to.equal(0);
    });
    it('Can intersect circle with circle - no intersection: one inside another', function () {
        let circle1 = new Circle(new Point(0, 0), 4);
        let circle2 = new Circle(new Point(0, 0), 3);
        let ip = circle1.intersect(circle2);
        expect(ip.length).to.equal(0);
    });
    it('Can intersect circle with circle - touching from outside', function () {
        const circle1 = new Circle(new Point(0, 0), 2);
        const circle2 = new Circle(new Point(5, 0), 3);
        expect(circle1.intersect(circle2)).to.deep.equal([{x: 2, y: 0}]);
        expect(circle2.intersect(circle1)).to.deep.equal([{x: 2, y: 0}]);
    });
    it('Can intersect circle with circle - touching from inside, in both orders', function () {
        const outer = new Circle(new Point(0, 0), 4);
        const inner = new Circle(new Point(1, 0), 3);
        expect(outer.intersect(inner)).to.deep.equal([{x: 4, y: 0}]);
        expect(inner.intersect(outer)).to.deep.equal([{x: 4, y: 0}]);
    });
    it('Can intersect arc with arc - touching from inside, in both orders', function () {
        const outer = new Arc(new Point(0, 0), 4, -Math.PI / 2, Math.PI / 2, true);
        const inner = new Arc(new Point(1, 0), 3, -Math.PI / 2, Math.PI / 2, true);
        expect(outer.intersect(inner)).to.deep.equal([{x: 4, y: 0}]);
        expect(inner.intersect(outer)).to.deep.equal([{x: 4, y: 0}]);
    });
    it('Can intersect circle with circle - same circle, one intersection, leftmost point', function () {
        let circle = new Circle(new Point(0, 0), 4);
        let ip = circle.intersect(circle.clone());
        expect(ip.length).to.equal(1);
        expect(ip[0]).to.deep.equal({x: -4, y: 0});
    });
    it('Can intersect circle with circle - degenerated circle', function () {
        let circle1 = new Circle(new Point(0, 0), 2);
        let circle2 = new Circle(new Point(2, 0), 0);
        let ip = circle1.intersect(circle2);
        expect(ip.length).to.equal(0);
    });
    it('Intersect circle with polygon', function () {
        let points = [
            point(100, 20),
            point(250, 75),
            point(350, 75),
            point(300, 200),
            point(170, 200),
            point(120, 350),
            point(70, 120)
        ];
        let polygon = new Polygon();
        polygon.addFace(points);
        let circle = new Circle(point(150, 50), 50);
        expect(circle.intersect(polygon).length).to.equal(2);
    });
    it('Intersect circle with box', function () {
        let points = [
            point(100, 20),
            point(250, 75),
            point(350, 75),
            point(300, 200),
            point(170, 200),
            point(120, 350),
            point(70, 120)
        ];
        let polygon = new Polygon();
        polygon.addFace(points);
        let circle = new Circle(point(150, 50), 50);
        expect(circle.intersect(new Rect(polygon.box)).length).to.equal(2);
    });
    describe('#Flatten.Circle.DistanceTo', function () {
        it('Can measure distance between circle and point', function () {
            let c = circle(point(200, 200), 50);
            let pt = point(200, 100);

            let [dist, shortest_segment] = c.distanceTo(pt);
            expect(dist).to.equal(50);
            expect(shortest_segment.ps).to.deep.equal({x: 200, y: 150});
            expect(shortest_segment.pe).to.deep.equal(pt);
        });
        it('Can measure distance between circle and circle', function () {
            let c1 = circle(point(200, 200), 50);
            let c2 = circle(point(200, 230), 100);

            let [dist, shortest_segment] = c1.distanceTo(c2);
            expect(dist).to.equal(20);
            expect(shortest_segment.ps).to.deep.equal({x: 200, y: 150});
            expect(shortest_segment.pe).to.deep.equal({x: 200, y: 130});
        });
        it('Can measure distance between circle and line', function () {
            let c = circle(point(200, 200), 50);
            let l = line(point(200, 130), vector(0, 1));

            let [dist, shortest_segment] = c.distanceTo(l);
            expect(dist).to.equal(20);
            expect(shortest_segment.ps).to.deep.equal({x: 200, y: 150});
            expect(shortest_segment.pe).to.deep.equal({x: 200, y: 130});
        });
        it('Can measure distance between circle and segment', function () {
            let c = circle(point(200, 200), 50);
            let seg = segment(point(200, 130), point(220, 130));

            let [dist, shortest_segment] = c.distanceTo(seg);
            expect(dist).to.equal(20);
            expect(shortest_segment.ps).to.deep.equal({x: 200, y: 150});
            expect(shortest_segment.pe).to.deep.equal({x: 200, y: 130});
        });
        it('Can measure distance between circle and arc', function () {
            let c = circle(point(200, 200), 50);
            let a = circle(point(200, 100), 20).toArc();

            let [dist, shortest_segment] = c.distanceTo(a);
            expect(dist).to.equal(30);
            expect(shortest_segment.ps).to.deep.equal({x: 200, y: 150});
            expect(shortest_segment.pe).to.deep.equal({x: 200, y: 120});
        });
        it('Can measure distance between circle and polygon', function () {
            let points = [
                point(100, 20),
                point(250, 75),
                point(350, 75),
                point(300, 270),
                point(170, 200),
                point(120, 350),
                point(70, 120)
            ];

            let poly = new Polygon();
            poly.addFace(points);
            poly.addFace([circle(point(175, 150), 30).toArc()]);

            let c = circle(point(300, 25), 25);

            let [dist, shortest_segment] = c.distanceTo(poly);

            expect(dist).to.equal(25);
            expect(shortest_segment.ps).to.deep.equal({x: 300, y: 50});
            expect(shortest_segment.pe).to.deep.equal({x: 300, y: 75});
        });
        it('Can measure distance between circle and box', function () {
            const c = circle(point(3, 0.5), 1);
            const [dist, shortest_segment] = c.distanceTo(new Rect(0, 0, 1, 1));

            expect(dist).to.equal(1);
            expect(shortest_segment).to.deep.equal({ps: {x: 2, y: 0.5}, pe: {x: 1, y: 0.5}});
        });
    });
    it('Method svg() without parameters creates svg string with default attributes', function () {
        let c = circle(point(300, 25), 25);
        let svg = c.svg();
        expect(svg.search('stroke')).to.not.equal(-1);
    });
    it('Method svg() with extra parameters may add additional attributes', function () {
        let c = circle(point(300, 25), 25);
        let svg = c.svg({id: '123', className: 'name'});
        expect(svg.search('stroke')).to.not.equal(-1);
        expect(svg.search('id')).to.not.equal(-1);
        expect(svg.search('class')).to.not.equal(-1);
    });
});

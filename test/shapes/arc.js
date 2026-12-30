'use strict';

import {expect} from 'chai';
import Flatten from '../../src/compat/index';

import {Point, Vector, Circle, Line, Segment, Arc, Polygon, Edge, Face, Ray, Rect, Matrix} from '../../index';
import {point, vector, circle, line, segment, arc, matrix, ray} from '../../src/compat/index';

describe('#Flatten.Arc', function () {
    it('May create new instance of Arc', function () {
        let arc = new Arc();
        expect(arc).to.be.an.instanceof(Arc);
    });
    it('Default constructor constructs full circle unit arc with zero center and sweep 2PI CCW', function () {
        let arc = new Arc();
        expect(arc.pc).to.deep.equal({x: 0, y: 0});
        expect(arc.sweep).to.equal(Flatten.PIx2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor creates CCW arc if parameter counterClockwise is omitted', function () {
        let arc = new Arc(new Point(), 1, Math.PI / 4, (3 * Math.PI) / 4);
        expect(arc.sweep).to.equal(Math.PI / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor can create different CCW arcs if counterClockwise=true 1', function () {
        let arc = new Arc(new Point(), 1, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        expect(arc.sweep).to.equal(Math.PI / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor can create different CCW arcs if counterClockwise=true 2', function () {
        let arc = new Arc(new Point(), 1, (3 * Math.PI) / 4, Math.PI / 4, Flatten.CCW);
        expect(arc.sweep).to.equal((3 * Math.PI) / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor can create different CCW arcs if counterClockwise=true 3', function () {
        let arc = new Arc(new Point(3, 4), 1, Math.PI / 4, -Math.PI / 4, Flatten.CCW);
        expect(arc.sweep).to.equal((3 * Math.PI) / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor can create different CCW arcs if counterClockwise=true 4', function () {
        let arc = new Arc(new Point(2, -2), 1, -Math.PI / 4, Math.PI / 4, Flatten.CCW);
        expect(arc.sweep).to.equal(Math.PI / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CCW);
    });
    it('Constructor can create different CW arcs if counterClockwise=false 1', function () {
        let arc = new Arc(new Point(), 1, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CW);
        expect(arc.sweep).to.equal((3 * Math.PI) / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CW);
    });
    it('Constructor can create different CW arcs if counterClockwise=false 2', function () {
        let arc = new Arc(new Point(), 1, (3 * Math.PI) / 4, Math.PI / 4, Flatten.CW);
        expect(arc.sweep).to.equal(Math.PI / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CW);
    });
    it('Constructor can create different CW arcs if counterClockwise=false 3', function () {
        let arc = new Arc(new Point(3, 4), 1, Math.PI / 4, -Math.PI / 4, Flatten.CW);
        expect(arc.sweep).to.equal(Math.PI / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CW);
    });
    it('Constructor can create different CW arcs if counterClockwise=false 4', function () {
        let arc = new Arc(new Point(2, -2), 1, -Math.PI / 4, Math.PI / 4, Flatten.CW);
        expect(arc.sweep).to.equal((3 * Math.PI) / 2);
        expect(arc.counterClockwise).to.equal(Flatten.CW);
    });
    it('In order to construct full circle, set end_angle = start_angle + 2pi', function () {
        let arc = new Arc(new Point(), 5, Math.PI, 3 * Math.PI, true);
        expect(arc.sweep).to.equal(2 * Math.PI);
    });
    it('Constructor creates zero arc when end_angle = start_angle', function () {
        let arc = new Arc(new Point(), 5, Math.PI / 4, Math.PI / 4, true);
        expect(arc.sweep).to.equal(0);
    });
    it('New arc may be constructed by function call', function () {
        expect(arc(point(), 5, Math.PI, 3 * Math.PI, true)).to.deep.equal(
            new Arc(new Point(), 5, Math.PI, 3 * Math.PI, true)
        );
    });
    it('Getter arc.start returns start point', function () {
        let arc = new Arc(new Point(), 1, -Math.PI / 4, Math.PI / 4, true);
        expect(arc.start).to.deep.equal({x: Math.cos(-Math.PI / 4), y: Math.sin(-Math.PI / 4)});
    });
    it('Getter arc.end returns end point', function () {
        let arc = new Arc(new Point(), 1, -Math.PI / 4, Math.PI / 4, true);
        expect(arc.end).to.deep.equal({x: Math.cos(Math.PI / 4), y: Math.sin(Math.PI / 4)});
    });
    it('Getter arc.length returns arc length', function () {
        let arc = new Arc(new Point(), 1, -Math.PI / 4, Math.PI / 4, true);
        expect(arc.length).to.equal(Math.PI / 2);
    });
    it('Getter arc.length returns arc length', function () {
        let arc = new Arc(new Point(), 5, -Math.PI / 4, Math.PI / 4, false);
        expect(arc.length).to.equal((5 * 3 * Math.PI) / 2);
    });
    it('Getter arc.box returns arc bounding box, CCW case', function () {
        let arc = new Arc(new Point(), 1, -Math.PI / 4, Math.PI / 4, true);
        let box = arc.box;
        expect(Flatten.Utils.EQ(box.xmin, Math.sqrt(2) / 2)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymin, -Math.sqrt(2) / 2)).to.equal(true);
        expect(Flatten.Utils.EQ(box.xmax, 1)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymax, Math.sqrt(2) / 2)).to.equal(true);
    });
    it('Getter arc.box returns arc bounding box, CW case', function () {
        let arc = new Arc(new Point(), 1, -Math.PI / 4, Math.PI / 4, false);
        let box = arc.box;
        expect(Flatten.Utils.EQ(box.xmin, -1)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymin, -1)).to.equal(true);
        expect(Flatten.Utils.EQ(box.xmax, Math.sqrt(2) / 2)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymax, 1)).to.equal(true);
    });
    it('Getter arc.box returns arc bounding box, circle case', function () {
        let arc = circle(point(200, 200), 75).toArc(false);
        let box = arc.box;
        expect(Flatten.Utils.EQ(box.xmin, 125)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymin, 125)).to.equal(true);
        expect(Flatten.Utils.EQ(box.xmax, 275)).to.equal(true);
        expect(Flatten.Utils.EQ(box.ymax, 275)).to.equal(true);
    });
    it('Getter arc.box returns arc bounding box when an end angle is 2*PI', function () {
        for (const [start, end, ccw] of [
            [2 * Math.PI, Math.PI, false],
            [Math.PI, 2 * Math.PI, true]
        ]) {
            // lower half of the circle
            const {box} = new Arc(new Point(1, 2), 2, start, end, ccw);
            expect(box.xmin).to.be.closeTo(-1, 1e-9);
            expect(box.xmax).to.be.closeTo(3, 1e-9);
            expect(box.ymin).to.be.closeTo(0, 1e-9);
            expect(box.ymax).to.be.closeTo(2, 1e-9);
        }
    });
    describe('#Flatten.Arc.breakToFunctional', function () {
        it('Break a clockwise arc that starts at 2*PI like the same arc that starts at 0', function () {
            const arc1 = new Arc(new Point(), 1, 2 * Math.PI, Math.PI, false);
            const arc2 = new Arc(new Point(), 1, 0, Math.PI, false);
            expect(arc1.breakToFunctional().length).to.equal(2);
            expect(arc1.breakToFunctional()).to.deep.equal(arc2.breakToFunctional());
        });
        it('Case 1. No intersection with axes', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 6, Math.PI / 3, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(1);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, arc.endAngle)).to.equal(true);
        });
        it('Case 2. One intersection, two sub arcs', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 6, (3 * Math.PI) / 4, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(2);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].startAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].endAngle, arc.endAngle)).to.equal(true);
        });
        it('Case 3. One intersection, two sub arcs, CW', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 6, -Math.PI / 6, false);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(2);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, 0)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].startAngle, 0)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].endAngle, 2 * Math.PI + arc.endAngle)).to.equal(true);
        });
        it('Case 4. One intersection, start at extreme point', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 2, (3 * Math.PI) / 4, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(1);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, arc.endAngle)).to.equal(true);
        });
        it('Case 5. 2 intersections, 3 parts', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 4, (5 * Math.PI) / 4, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(3);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].endAngle, Math.PI)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[2].endAngle, arc.endAngle)).to.equal(true);
        });
        it('Case 6. 2 intersections, 3 parts, CW', function () {
            let arc = new Arc(new Point(), 1, (3 * Math.PI) / 4, -Math.PI / 4, false);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(3);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].startAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[1].endAngle, 0)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[2].startAngle, 0)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[2].endAngle, 2 * Math.PI + arc.endAngle)).to.equal(true);
        });
        it('Case 7. 2 intersections on extreme points, 1 parts, CW', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 2, 0, false);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(1);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, Math.PI / 2)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[0].endAngle, 0)).to.equal(true);
        });
        it('Case 7. 4 intersections on extreme points, 5 parts', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 3, Math.PI / 6, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(5);
            expect(Flatten.Utils.EQ(f_arcs[0].startAngle, arc.startAngle)).to.equal(true);
            expect(Flatten.Utils.EQ(f_arcs[4].endAngle, arc.endAngle)).to.equal(true);
        });
        it('Case 8. Full circle, 4 intersections on extreme points, 4 parts', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 2, Math.PI / 2 + 2 * Math.PI, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(4);
        });
        it('#220 case 1. Start/end very close to extreme points', function () {
            let arc = new Arc(new Point(0, 0), 1, 2 * Math.PI * 0.9999999, 0.000001, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(2);
        });
        it('#220 case 2. Start/end very close to extreme points', function () {
            let arc = new Arc(new Point(0, 0), 1, 2 * Math.PI * 0.9999999, (Math.PI / 2) * 0.9999993, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(2);
        });
        it('#220 case 3. Start/end very close to extreme points', function () {
            let arc = new Arc(new Point(), 1, 2 * Math.PI * 1.4999998, 0.000001, true);
            let f_arcs = arc.breakToFunctional();
            expect(f_arcs.length).to.equal(4);
        });
    });
    describe('short part of an arc with a large radius', function () {
        // Longer than the tolerance, but its angle is below it, on both sides of the zero angle
        const PART = 5e-6;
        const r = 20;
        const pointAt = angle => new Point(1 + r * Math.cos(angle), 2 + r * Math.sin(angle));
        const start = -PART / r / 2;
        const arcs = [
            new Arc(new Point(1, 2), r, start + 2 * Math.PI, 2, true),
            new Arc(new Point(1, 2), r, start, 2, true)
        ];
        const pt = pointAt(PART / r / 2);

        it('is not split into a full circle', function () {
            for (const arc of [...arcs, ...arcs.map(arc => arc.reverse())]) {
                const lengths = arc.split(pt).map(part => part.length);
                expect(Math.min(...lengths)).to.be.closeTo(PART, 1e-9);
                expect(Math.max(...lengths)).to.be.closeTo(arc.length - PART, 1e-9);
            }
        });
        it('is contained in the arc', function () {
            for (const arc of arcs) expect(arc.contains(pt)).to.equal(true);
        });
        it('is not transformed to a full circle', function () {
            const [part] = arcs[0].split(pt);
            expect(part.translate(3, 4).length).to.be.closeTo(PART, 1e-9);
            expect(part.rotate(1).length).to.be.closeTo(PART, 1e-9);
            expect(part.transform(new Matrix(1, 0, 0, -1, 0, 0)).length).to.be.closeTo(PART, 1e-9);
        });
        it('a full circle is still a full circle after split and transform', function () {
            const full = new Arc(new Point(1, 2), r, 0, 2 * Math.PI, true);
            expect(full.translate(3, 4).sweep).to.equal(2 * Math.PI);
            expect(full.split(pointAt(1)).map(part => part.sweep)[1]).to.be.closeTo(2 * Math.PI - 1, 1e-9);
        });
    });
    describe('#Flatten.Arc.intersect', function () {
        it('Intersect arc with segment', function () {
            let arc = new Arc(point(), 1, 0, Math.PI, true);
            let segment = new Segment(-1, 0.5, 1, 0.5);
            let ip = arc.intersect(segment);
            expect(ip.length).to.equal(2);
        });
        it('Intersect arc with line', function () {
            let line = new Line(point(1, 0), vector(1, 0));
            let arc = new Arc(point(1, 0), 3, -Math.PI / 3, Math.PI / 3, Flatten.CW);
            let ip = arc.intersect(line);
            expect(ip.length).to.equal(2);
        });
        it('Intersect arc with circle, same center and radius - return two end points', function () {
            let circle = new Circle(point(1, 0), 3);
            let arc = new Arc(point(1, 0), 3, -Math.PI / 3, Math.PI / 3, Flatten.CW);
            let ip = arc.intersect(circle);
            expect(ip.length).to.equal(2);
        });
        it('Intersect arc with arc', function () {
            let arc1 = new Arc(point(), 1, 0, Math.PI, true);
            let arc2 = new Arc(point(0, 1), 1, Math.PI, 2 * Math.PI, true);
            let ip = arc1.intersect(arc2);
            expect(ip.length).to.equal(2);
        });
        it('Intersect arc with arc, case of touching', function () {
            let arc1 = new Arc(point(), 1, 0, Math.PI, true);
            let arc2 = new Arc(point(0, 2), 1, -Math.PI / 4, -3 * Math.PI * 4, false);
            let ip = arc1.intersect(arc2);
            expect(ip.length).to.equal(1);
            expect(ip[0]).to.deep.equal({x: 0, y: 1});
        });
        it('Intersect arc with arc, overlapping case', function () {
            let arc1 = new Arc(point(), 1, 0, Math.PI, true);
            let arc2 = new Arc(point(), 1, -Math.PI / 2, Math.PI / 2, true);
            let ip = arc1.intersect(arc2);
            expect(ip.length).to.equal(2);
            expect(ip[0].equalTo(point(1, 0))).to.equal(true);
            expect(ip[1].equalTo(point(0, 1))).to.equal(true);
        });
        it('Intersect arc with arc, overlapping case, 4 points', function () {
            let arc1 = new Arc(point(), 1, -Math.PI / 4, (5 * Math.PI) / 4, true);
            let arc2 = new Arc(point(), 1, Math.PI / 4, (3 * Math.PI) / 4, false);
            let ip = arc1.intersect(arc2);
            expect(ip.length).to.equal(4);
        });
        it('Intersect arc with polygon', function () {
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
            let arc = new Arc(point(150, 50), 50, Math.PI / 3, (5 * Math.PI) / 3, Flatten.CCW);
            expect(arc.intersect(polygon).length).to.equal(1);
        });
        it('Intersect arc with box', function () {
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
            let arc = new Arc(point(150, 50), 50, Math.PI / 3, (5 * Math.PI) / 3, Flatten.CCW);
            expect(arc.intersect(new Rect(polygon.box)).length).to.equal(1);
        });
    });
    it('Calculate signed area under circular arc, full circle case, CCW', function () {
        let arc = new Arc(point(0, 1), 1, 0, 2 * Math.PI, true);
        let area = arc.definiteIntegral();
        expect(Flatten.Utils.EQ(area, -Math.PI)).to.equal(true);
    });
    it('Calculate signed area under circular arc, full circle case, CW', function () {
        let arc = new Arc(point(0, 1), 1, 0, 2 * Math.PI, false);
        let area = arc.definiteIntegral();
        expect(Flatten.Utils.EQ(area, Math.PI)).to.equal(true);
    });
    it('It can calculate tangent vector in start point, CCW case', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let tangent = arc.tangentInStart();
        expect(tangent.equalTo(vector(Math.cos((3 * Math.PI) / 4), Math.sin((3 * Math.PI) / 4)))).to.be.true;
    });
    it('It can calculate tangent vector in start point, CW case', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CW);
        let tangent = arc.tangentInStart();
        expect(tangent.equalTo(vector(Math.cos((7 * Math.PI) / 4), Math.sin((7 * Math.PI) / 4)))).to.be.true;
    });
    it('It can calculate tangent vector in end point, CCW case', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let tangent = arc.tangentInEnd();
        expect(tangent.equalTo(vector(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)))).to.be.true;
    });
    it('It can calculate tangent vector in end point, CW case', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CW);
        let tangent = arc.tangentInEnd();
        expect(tangent.equalTo(vector(Math.cos((5 * Math.PI) / 4), Math.sin((5 * Math.PI) / 4)))).to.be.true;
    });
    it('It can calculate middle point case 1 full circle', function () {
        let arc = new Circle(point(), 3).toArc();
        let middle = arc.middle();
        expect(middle.equalTo(point(3, 0))).to.be.true;
    });
    it('It can calculate middle point case 2 ccw', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let middle = arc.middle();
        expect(middle.equalTo(point(0, 5))).to.be.true;
    });
    it('It can calculate middle point case 3 cw', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CW);
        let middle = arc.middle();
        expect(middle.equalTo(point(0, -5))).to.be.true;
    });
    it('It can calculate middle point case 4 cw, startAngle > endAngle', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, -Math.PI / 4, Flatten.CW);
        let middle = arc.middle();
        expect(middle.equalTo(point(5, 0))).to.be.true;
    });
    it('Keeps direction of a full circle when it is moved, and reverses it when mirrored', () => {
        for (const ccw of [true, false]) {
            for (const start of [0, 1, Math.PI, 2 * Math.PI]) {
                const full = arc(point(5, 5), 2, start, start + (ccw ? 2 : -2) * Math.PI, ccw);
                for (const moved of [
                    full.translate(1, 2),
                    full.rotate(1, point(3, 0)),
                    full.transform(matrix().scale(3, 3))
                ]) {
                    expect(moved.counterClockwise).to.equal(ccw);
                    expect(moved.sweep).to.be.closeTo(2 * Math.PI, Flatten.DP_TOL);
                }
                expect(full.transform(matrix().scale(-1, 1)).counterClockwise).to.equal(!ccw);
            }
        }
    });
    it('Static arcSE() with equal start and end makes a full circle in the given direction', () => {
        const [center, start] = [point(0, 0), point(3, 0)];
        expect(Arc.arcSE(center, start, start, true).counterClockwise).to.equal(true);
        expect(Arc.arcSE(center, start, start, false).counterClockwise).to.equal(false);
        expect(Arc.arcSE(center, start, start, false).sweep).to.be.closeTo(2 * Math.PI, Flatten.DP_TOL);
    });
    it('Can reverse arc', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let reversed_arc = arc.reverse();
        expect(reversed_arc.counterClockwise).to.equal(Flatten.CW);
        expect(Flatten.Utils.EQ(arc.sweep, reversed_arc.sweep)).to.be.true;
    });
    it('Can mirror arc by Y axis using transformation matrix', () => {
        let a1 = arc(point(0, 10), 20, -Math.PI / 4, Math.PI / 4, true);
        let m = matrix().scale(-1, 1);
        let a2 = a1.transform(m);
        expect(a2.start.x).to.be.closeTo(-a1.start.x, Flatten.DP_TOL);
        expect(a2.start.y).to.be.closeTo(a1.start.y, Flatten.DP_TOL);
        expect(a2.end.x).to.be.closeTo(-a1.end.x, Flatten.DP_TOL);
        expect(a2.end.y).to.be.closeTo(a1.end.y, Flatten.DP_TOL);
        expect(a2.center.x).to.be.closeTo(-a1.center.x, Flatten.DP_TOL);
        expect(a2.center.y).to.be.closeTo(a1.center.y, Flatten.DP_TOL);
        expect(a2.counterClockwise).to.be.equal(!a1.counterClockwise);
    });
    it('Can mirror arc by a line that is not parallel to an axis', () => {
        const a1 = arc(point(1, 0), 2, 0, Math.PI / 2, true);
        // swaps x and y
        const mirrored = a1.transform(matrix(0, 1, 1, 0, 0, 0));
        const middle = a1.middle();
        expect(mirrored.counterClockwise).to.be.equal(false);
        expect(mirrored.sweep).to.be.closeTo(a1.sweep, Flatten.DP_TOL);
        expect(mirrored.middle().equalTo(point(middle.y, middle.x))).to.be.true;

        // two reflections are a rotation
        const rotated = a1.transform(
            matrix()
                .rotate(Math.PI / 3)
                .scale(-1, 1)
                .rotate(Math.PI / 2)
                .scale(-1, 1)
        );
        expect(rotated.counterClockwise).to.be.equal(true);
        expect(rotated.sweep).to.be.closeTo(a1.sweep, Flatten.DP_TOL);
    });
    it('Method svg() without parameters creates svg string with default attributes', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let svg = arc.svg();
        expect(svg.search('stroke')).to.not.equal(-1);
    });
    it('Method svg() with extra parameters may add additional attributes', function () {
        let arc = new Arc(point(), 5, Math.PI / 4, (3 * Math.PI) / 4, Flatten.CCW);
        let svg = arc.svg({id: '123', className: 'name'});
        expect(svg.search('stroke')).to.not.equal(-1);
        expect(svg.search('id')).to.not.equal(-1);
        expect(svg.search('class')).to.not.equal(-1);
    });

    describe('#Flatten.Arc.pointAtLength', function () {
        it('gets the point at specific length', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 4, (3 * Math.PI) / 4);
            expect(arc.length).to.equal(Math.abs(Math.PI / -2));
            let start = arc.pointAtLength(0);
            expect(start.x).to.equal(arc.start.x);
            expect(start.y).to.equal(arc.start.y);
            let end = arc.pointAtLength(arc.length);
            expect(end.x).to.equal(arc.end.x);
            expect(end.y).to.equal(arc.end.y);
        });
        it('points at specific length is on arc', function () {
            let arc = new Arc(new Point(), 1, Math.PI / 4, (3 * Math.PI) / 4);
            let length = arc.length;
            for (let i = 0; i < 33; i++) {
                let point = arc.pointAtLength((i / 33) * length);
                expect(arc.contains(point)).to.be.true;
            }
        });
    });

    describe('#Flatten.Arc.distanceTo', function () {
        it('distance to a line when the nearest point of the circle is outside the arc', function () {
            // Upper half of the unit circle, line y = -3: the circle point nearest to the line is (0,-1),
            // outside the arc, so the nearest points are the arc ends. 1.x threw a TypeError here.
            let arc = new Arc(new Point(0, 0), 1, 0, Math.PI, true);
            let line = new Line(new Point(0, -3), new Vector(0, 1));
            let [dist, shortest] = arc.distanceTo(line);
            expect(dist).to.be.closeTo(3, 1e-9);
            expect(shortest.start.equalTo(new Point(1, 0)) || shortest.start.equalTo(new Point(-1, 0))).to.be.true;
            expect(shortest.end.y).to.be.closeTo(-3, 1e-9);
            let [dist2, shortest2] = line.distanceTo(arc);
            expect(dist2).to.be.closeTo(3, 1e-9);
            expect(shortest2.start.y).to.be.closeTo(-3, 1e-9);
            expect(shortest2.end.equalTo(shortest.start)).to.be.true;
        });
        it('distance to a line starts at the arc and ends at the line', function () {
            // Lower half of the unit circle, line y = -5: nearest points (0,-1) and (0,-5).
            // 1.x returned this segment reversed.
            let arc = new Arc(new Point(0, 0), 1, Math.PI, 2 * Math.PI, true);
            let line = new Line(new Point(0, -5), new Vector(0, 1));
            let [dist, shortest] = arc.distanceTo(line);
            expect(dist).to.be.closeTo(4, 1e-9);
            expect(shortest.start.equalTo(new Point(0, -1))).to.be.true;
            expect(shortest.end.equalTo(new Point(0, -5))).to.be.true;
            let [, shortest2] = line.distanceTo(arc);
            expect(shortest2.start.equalTo(new Point(0, -5))).to.be.true;
            expect(shortest2.end.equalTo(new Point(0, -1))).to.be.true;
        });
        /**
         *         ---X---
         *    -----       -----
         *  --                 --
         */
        it('distance to point on arc', function () {
            let arc = new Arc(new Point(0, 0), 1, Math.PI / 4, (3 * Math.PI) / 4);
            let point = arc.pointAtLength(arc.length / 2);
            const distanceInfo = arc.distanceTo(point);
            expect(distanceInfo[0]).to.equal(0);
        });
        /**
         *         -------         X
         *    -----       -----
         *  --                 --
         */
        it('distance to point outside arc', function () {
            let arc = new Arc(new Point(0, 0), 1, Math.PI / 4, (3 * Math.PI) / 4);
            let point = new Point(2, 2);
            const distanceInfo = arc.distanceTo(point);
            expect(distanceInfo[0]).to.be.closeTo(Math.sqrt(2 * 2 + 2 * 2) - 1, Flatten.DP_TOL);
        });
        /**
         *         -------
         *    -----       -----
         *  --                 --
         * -             X       -
         */
        it('distance to point inside arc', function () {
            let arc = new Arc(new Point(0, 0), 1, Math.PI / 4, (3 * Math.PI) / 4);
            let point = new Point(0.5, 0.5);
            const distanceInfo = arc.distanceTo(point);
            expect(distanceInfo[0]).to.be.closeTo(1 - Math.sqrt(0.5 * 0.5 + 0.5 * 0.5), Flatten.DP_TOL);
        });
        /**
         *         -------
         *    -----       -----
         *  --                 --
         * -                     -
         * -
         *  --     X
         *    -----
         *         ----
         **/
        it('distance to point inside 3rd quadrant of the arc', function () {
            let arc = new Arc(new Point(0, 0), 1, 0, (2 * Math.PI * 3) / 4, true);
            let point = new Point(-0.5, -0.5);
            const distanceInfo = arc.distanceTo(point);
            expect(distanceInfo[0]).to.be.closeTo(1 - Math.sqrt(0.5 * 0.5 + 0.5 * 0.5), Flatten.DP_TOL);
        });
        it('distance to box', function () {
            const arc = new Arc(new Point(3, 0.5), 1, Math.PI / 2, (Math.PI * 3) / 2, true);
            const [dist, shortest_segment] = arc.distanceTo(new Rect(0, 0, 1, 1));

            expect(dist).to.equal(1);
            expect(shortest_segment).to.deep.equal({ps: {x: 2, y: 0.5}, pe: {x: 1, y: 0.5}});
        });
    });
    describe('#Flatten.Arc.sortPoints() sorts from the start of the arc to its end (issue #360)', function () {
        const deg = Math.PI / 180;
        const center = new Point(3, -2);
        const at = angle => new Point(3 + 10 * Math.cos(angle * deg), -2 + 10 * Math.sin(angle * deg));
        const arcOf = (start, end, counterClockwise) => new Arc(center, 10, start * deg, end * deg, counterClockwise);

        const cases = [
            ['counterclockwise', arcOf(20, 160, true), [40, 90, 140]],
            ['clockwise', arcOf(160, 20, false), [140, 90, 40]],
            ['counterclockwise through angle 0', arcOf(300, 120, true), [330, 30, 90]],
            ['clockwise through angle 0', arcOf(60, 240, false), [30, 330, 270]],
            ['full circle', arcOf(180, 540, true), [270, 0, 90]],
            ['clockwise full circle', arcOf(180, -180, false), [90, 0, 270]],
            ['negative start angle', arcOf(-60, 120, true), [330, 30, 90]],
            ['start angle above 2*PI', arcOf(660, 840, true), [330, 30, 90]]
        ];
        for (const [name, arc, angles] of cases) {
            it(name, function () {
                const [p1, p2, p3] = angles.map(at);
                for (const points of [
                    [p1, p2, p3],
                    [p3, p2, p1],
                    [p2, p3, p1]
                ]) {
                    const input = points.slice();
                    const sorted = arc.sortPoints(points);
                    expect(sorted.map(pt => [p1, p2, p3].indexOf(pt))).to.deep.equal([0, 1, 2]);
                    expect(points).to.deep.equal(input);
                }
            });
        }
        it('start and end points of the arc come first and last', function () {
            for (const arc of [arcOf(300, 120, true), arcOf(120, 300, false), arcOf(0, 90, true)]) {
                const {start, end} = arc;
                const middle = arc.middle();
                expect(arc.sortPoints([end, middle, start])).to.deep.equal([start, middle, end]);
            }
        });
        it('start point comes first when rounding puts it just before the start', function () {
            const arc = new Arc(new Point(0, 0), 1, 0, Math.PI / 2, true);
            const start = new Point(1, -1e-12);
            const end = new Point(0, 1);
            expect(arc.sortPoints([end, start])).to.deep.equal([start, end]);
        });
        it('splitting at the sorted points one after another gives pieces that cover the arc once', function () {
            for (const [, arc, angles] of cases) {
                let rest = arc;
                let length = 0;
                for (const pt of arc.sortPoints([angles[1], angles[0], angles[2]].map(at))) {
                    const [before, after] = rest.split(pt);
                    length += before.length;
                    rest = after;
                }
                expect(length + rest.length).to.be.closeTo(arc.length, 1e-9);
            }
        });
    });
});

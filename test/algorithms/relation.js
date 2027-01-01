'use strict';

import { expect } from 'chai';
import Flatten from '../../index';
import {issue229Pair1, issue229Pair2} from './fixtures/issue_229_shapes';

let {Polygon} = Flatten;
let {point, vector, circle, line, box, segment, arc} = Flatten;
let {relate, disjoint, equal, intersect, touch, inside, contain, covered, cover} = Flatten.Relations;

// Transpose DE-9IM string: relation of (b, a) from the relation of (a, b)
function transposedString(de9im) {
    const str = de9im.toString();
    let res = '';
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            res += str[col * 3 + row];
        }
    }
    return res;
}

describe('#Algorithms.Relation', function() {
    it('Function relate defined', () => {
        expect(relate).to.exist;
        expect(relate).to.be.a('function');
    });
    it('Namespace Relations exist on Flatten', () => {
        expect(Flatten.Relations).to.exist;
    });
    it('Relations may be consumed from Flatten.Relations namespace', () => {
        expect(Flatten.Relations.disjoint).to.exist;
        expect(Flatten.Relations.intersect).to.exist;
        expect(Flatten.Relations.equal).to.exist;
        expect(Flatten.Relations.touch).to.exist;
        expect(Flatten.Relations.inside).to.exist;
        expect(Flatten.Relations.contain).to.exist;
        expect(Flatten.Relations.covered).to.exist;
        expect(Flatten.Relations.cover).to.exist;
    })
    it('Functions disjoint,equals,intersects,touches exist', () => {
        expect(disjoint).to.be.a('function');
        expect(equal).to.be.a('function');
        expect(intersect).to.be.a('function');
        expect(touch).to.be.a('function');
    });
    it('v1.4 Relations.intersect() doesnt allow Polygon argument #149', () => {
        const polygon = new Flatten.Polygon(new Flatten.Box(2, 2, 3, 3));
        const box = new Flatten.Box(1, 1, 10, 10);
        const bIntersect = Flatten.Relations.intersect(polygon, box);
        expect(bIntersect).to.be.true;
    })
    describe('#Algorithms.Relation.Line2Line', function() {
        it ('Parallel case (disjoint)', () => {
            let l1 = line( point(10,10), vector(1,1) );
            let l2 = line( l1.pt.translate(vector(10,10)), l1.norm );
            let de9im = relate(l1, l2);

            expect(de9im.I2E[0]).to.be.deep.equal(l1);
            expect(de9im.E2I[0]).to.be.deep.equal(l2);
            expect(disjoint(l1,l2)).to.be.true;
            expect(equal(l1,l2)).to.be.false;
            expect(intersect(l1,l2)).to.be.false;
            expect(touch(l1,l2)).to.be.false;
        });
        it ('Equal case', () => {
            let l1 = line( point(10,10), vector(1,1) );
            let l2 = line( point(10,10), vector(-1,-1) );

            expect(equal(l1,l2)).to.be.true;
            expect(intersect(l1,l2)).to.be.true;
            expect(disjoint(l1,l2)).to.be.false;
            expect(touch(l1,l2)).to.be.false;
        });
        it ('Intersection case', () => {
            let l1 = line( point(10,10), vector(1,1) );
            let l2 = line( point(20,20), vector(1,-1) );

            expect(equal(l1,l2)).to.be.false;
            expect(intersect(l1,l2)).to.be.true;
            expect(disjoint(l1,l2)).to.be.false;
            expect(touch(l1,l2)).to.be.false;
        });
    });
    describe('#Algorithms.Relation.Line2Circle', function() {
        it ('Disjoint case', () => {
            let l = line( point(10,10), vector(1,0) );
            let c = circle( point(0,0), 5 );

            expect(disjoint(l, c)).to.be.true;
            expect(equal(l, c)).to.be.false;
            expect(intersect(l, c)).to.be.false;
            expect(touch(l, c)).to.be.false;
        });
        it ('Touching case', () => {
            let l = line( point(10,10), vector(1,0) );
            let c = circle( point(0,0), 10 );

            expect(equal(l, c)).to.be.false;
            expect(intersect(l, c)).to.be.true;
            expect(disjoint(l, c)).to.be.false;
            expect(touch(l, c)).to.be.true;
        });
        it ('Intersection case', () => {
            let l = line( point(5,5), vector(1,0) );
            let c = circle( point(0,0), 10 );

            expect(equal(l, c)).to.be.false;
            expect(intersect(l, c)).to.be.true;
            expect(disjoint(l, c)).to.be.false;
            expect(touch(l, c)).to.be.false;
        });
    });
    describe('#Algorithms.Relation.Line2Box', function() {
        it ('Intersection case', () => {
            let l = line( point(400,120), vector(0.5,1) );
            let b = circle(point(300,150), 100).box;

            expect(equal(l, b)).to.be.false;
            expect(intersect(l, b)).to.be.true;
            expect(disjoint(l, b)).to.be.false;
            expect(touch(l, b)).to.be.false;
        });
    });

    describe('#Algorithms.Relation.Line2Polygon', function() {
        it ('Disjoint case', () => {
            let l = line( point(400,0), vector(1,0) );
            let points = [point(100, 20), point(250, 75), point(350, 75), point(300, 200), point(170, 200), point(120, 350), point(70, 120) ];
            let p = new Polygon(points);

            expect(disjoint(l, p)).to.be.true;
            expect(equal(l, p)).to.be.false;
            expect(intersect(l, p)).to.be.false;
            expect(touch(l, p)).to.be.false;
        });
        it ('Touching case - touch in one point', () => {
            let l = line( point(100,350), vector(0,1) );
            let points = [point(100, 20), point(250, 75), point(350, 75), point(300, 200), point(170, 200), point(120, 350), point(70, 120) ];
            let p = new Polygon(points);

            expect(equal(l, p)).to.be.false;
            expect(intersect(l, p)).to.be.true;
            expect(disjoint(l, p)).to.be.false;
            expect(touch(l, p)).to.be.true;
        });
        it ('Intersection case - 2 intersection point', () => {
            let l = line( point(100,175), vector(0,1) );
            let points = [point(100, 20), point(250, 75), point(350, 75), point(300, 200), point(170, 200), point(120, 350), point(70, 120) ];
            let p = new Polygon(points);

            let de9im = relate(l, p);
            expect(de9im.I2I.length).to.equal(1);
            expect(de9im.I2I[0]).to.be.instanceof(Flatten.Segment);

            expect(equal(l, p)).to.be.false;
            expect(intersect(l, p)).to.be.true;
            expect(disjoint(l, p)).to.be.false;
            expect(touch(l, p)).to.be.false;
        });
        it('Can properly detect contains / covered relation. Issue #65', () => {
            function rectangle(xmin, ymin, xmax, ymax) {
                const box = new Flatten.Box(xmin, ymin, xmax, ymax);
                return new Flatten.Polygon(box);
            }

            const width = 200;
            const buffer = 60;
            const height = 20;
            let poly1 = rectangle(
                -width / 2 - buffer,
                -buffer,
                width / 2 + buffer,
                height + buffer
            )
                .rotate(Math.PI)
                .translate(Flatten.vector(180, 150));

            let poly2 = rectangle(
                -width / 2 - buffer,
                -buffer,
                width / 2 + buffer,
                height + buffer
            )
                .rotate(Math.PI)
                .translate(Flatten.vector(420, 145));

            let poly3 = rectangle(0, 0, 800, 500);

            const combo = Flatten.BooleanOperations.subtract(
                poly3,
                Flatten.BooleanOperations.unify(poly1, poly2)
            );

            const seg = Flatten.segment(Flatten.point(255, 65), Flatten.point(390, 215));

            //
            // The created combo polygon is a rectangle with a hole. The segment passes over this hole.
            // However the checks still show that the segment is contained in the polygon, even though most of it is over the
            // hole.
            //

            const bContains = combo.contains(seg) // Should be false, but is true
            const bCovered = Flatten.Relations.covered(seg, combo) // Should be false, but is true

            expect(bContains).to.be.false;
            expect(bCovered).to.be.false;
        });
        it('Can properly detect touch relation. Issue #65', () => {
            const poly = new Flatten.Polygon([
                Flatten.point(710, 750),
                Flatten.point(688.9918693812442, 814.656377752172),
                Flatten.point(633.9918693812442, 854.6162167924668),
                Flatten.point(566.0081306187558, 854.616216792467),
                Flatten.point(511.0081306187558, 814.656377752172),
                Flatten.point(490, 750),
                Flatten.point(511.0081306187558, 685.343622247828),
                Flatten.point(566.0081306187558, 645.3837832075332),
                Flatten.point(633.9918693812442, 645.383783207533),
                Flatten.point(688.9918693812442, 685.343622247828)
            ]);
            const seg = Flatten.segment(Flatten.point(600, 900), Flatten.point(620, 570));

            const bTouch = Flatten.Relations.touch(seg, poly); // Should be false, but is true

            expect(bTouch).to.be.false;
        })
    });
    describe('#Algorithms.Relation.Circle2Circle', function() {
        it ('Intersection case', () => {
            const c1 = circle(point(250, 150), 100);
            const c2 = circle(point(350, 150), 50);
            expect(intersect(c1, c2)).to.be.true;
        });
        it ('Disjoint case', () => {
            const c1 = circle(point(250, 150), 100);
            const c2 = circle(point(450, 150), 50);
            expect(disjoint(c1, c2)).to.be.true;
            expect(intersect(c1, c2)).to.be.false;
        });
        it ('Touching case', () => {
            const c1 = circle(point(250, 150), 100);
            const c2 = circle(point(400, 150), 50);
            expect(disjoint(c1, c2)).to.be.false;
            expect(intersect(c1, c2)).to.be.true;
            expect(touch(c1, c2)).to.be.true;
        });
        it ('Contain case', () => {
            const c1 = circle(point(250, 150), 100);
            const c2 = circle(point(275, 150), 50);
            expect(disjoint(c1, c2)).to.be.false;
            expect(intersect(c1, c2)).to.be.true;
            expect(contain(c1, c2)).to.be.true;
        });
        it ('Inside case', () => {
            const c1 = circle(point(250, 150), 100);
            const c2 = circle(point(275, 150), 50);
            expect(disjoint(c1, c2)).to.be.false;
            expect(intersect(c1, c2)).to.be.true;
            expect(inside(c2, c1)).to.be.true;
        });
    });
    describe('#Algorithms.Relation.Polygon2Polygon', function() {
        it('May calculate relations. Disjoint case', () => {
            let p1 = new Polygon(box(0,0,50,100).toSegments());
            let p2 = new Polygon(box(100,50,150,150).toSegments());

            let de9im = relate(p1, p2);

            expect(de9im.I2I.length).to.equal(0);

            expect(disjoint(p1, p2)).to.be.true;
            expect(equal(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.false;
            expect(touch(p1, p2)).to.be.false;
            expect(inside(p1, p2)).to.be.false;
            expect(contain(p1, p2)).to.be.false;
        });
        it('May calculate relations. Touching from outside case', () => {
            let p1 = new Polygon(box(0,0,50,100).toSegments());
            let p2 = new Polygon(box(50,50,100,150).toSegments());

            expect(disjoint(p1, p2)).to.be.false;
            expect(equal(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.true;
            expect(touch(p1, p2)).to.be.true;
            expect(inside(p1, p2)).to.be.false;
            expect(contain(p1, p2)).to.be.false;
            expect(covered(p1,p2)).to.be.false;
            expect(cover(p1,p2)).to.be.false;
        });
        it('Touching from outside when edges coincide within tolerance (issue #207)', () => {
            // p2 y values differ from -334.18 by float rounding noise only
            const y = -334.17999999999995;
            const p1 = new Polygon([[-268, -334.18], [-1768, -334.18], [-1768, -686.18], [-268, -686.18]]);
            const p2 = new Polygon([[-968, y], [-868, y], [-868, y + 100], [-968, y + 100]]);

            expect(relate(p1, p2).I2I.length).to.equal(0);
            expect(disjoint(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.true;
            expect(touch(p1, p2)).to.be.true;
            expect(contain(p1, p2)).to.be.false;
        });
        it('May calculate relations. Case of inclusion', () => {
            let p1 = new Polygon(box(0,0,50,100).toSegments());
            let p2 = new Polygon(box(20,20,30,30).toSegments());

            expect(disjoint(p1, p2)).to.be.false;
            expect(equal(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.true;
            expect(touch(p1, p2)).to.be.false;
            expect(inside(p1, p2)).to.be.false;
            expect(contain(p1, p2)).to.be.true;
            expect(covered(p1,p2)).to.be.false;
            expect(cover(p1,p2)).to.be.true;
        });
        it('May calculate relations. Case of covered', () => {
            let p1 = new Polygon(box(0,0,50,100).toSegments());
            let p2 = new Polygon(box(20,0,50,30).toSegments());

            expect(disjoint(p1, p2)).to.be.false;
            expect(equal(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.true;
            expect(touch(p1, p2)).to.be.false;
            expect(inside(p1, p2)).to.be.false;
            expect(contain(p1, p2)).to.be.true;
            expect(covered(p1,p2)).to.be.false;
            expect(cover(p1,p2)).to.be.true;
        });
        it('May calculate relations. Case of intersected polygons', () => {
            let p1 = new Polygon(box(0,0,50,100).toSegments());
            let p2 = new Polygon(box(20,20,150,200).toSegments());

            let de9im = relate(p1, p2);

            expect(disjoint(p1, p2)).to.be.false;
            expect(equal(p1, p2)).to.be.false;
            expect(intersect(p1, p2)).to.be.true;
            expect(touch(p1, p2)).to.be.false;
            expect(inside(p1, p2)).to.be.false;
            expect(contain(p1, p2)).to.be.false;
            expect(covered(p1,p2)).to.be.false;
            expect(cover(p1,p2)).to.be.false;
        });
        it('Infinite loop error in Relations.relate()  issue #63', () => {
            let polygonA = new Polygon(JSON.parse('[[{"pc":{"x":361.86046511627904,"y":358.1395348837209,"name":"point"},"r":3.7013112186046513,"startAngle":0.8060492302297078,"endAngle":4.549840858948246,"counterClockwise":false,"name":"arc"},{"ps":{"x":361.26146984929693,"y":354.4870139177165,"name":"point"},"pe":{"x":355.3805768669687,"y":355.45145110913296,"name":"point"},"name":"segment"},{"pc":{"x":356.27906976744185,"y":360.93023255813955,"name":"point"},"r":5.551966827906977,"startAngle":4.549840858948247,"endAngle":0.8060492302297152,"counterClockwise":false,"name":"arc"},{"ps":{"x":360.12299918636324,"y":364.936295747922,"name":"point"},"pe":{"x":364.42308472889334,"y":360.8102436769092,"name":"point"},"name":"segment"}]]'));
            let polygonB = new Polygon(JSON.parse('[[{"pc":{"x":356.27906976744185,"y":360.93023255813955,"name":"point"},"r":5.551966827906977,"startAngle":4.569083935001064,"endAngle":1.9978954813868353,"counterClockwise":false,"name":"arc"},{"ps":{"x":353.979265872936,"y":365.9834728754998,"name":"point"},"pe":{"x":359.7242924817441,"y":368.59811887275936,"name":"point"},"name":"segment"},{"pc":{"x":362.7906976744186,"y":361.86046511627904,"name":"point"},"r":7.402622437209303,"startAngle":1.9978954813868424,"endAngle":4.56908393500106,"counterClockwise":false,"name":"arc"},{"ps":{"x":361.7334917412655,"y":354.5337240561091,"name":"point"},"pe":{"x":355.48616531757705,"y":355.4351767630121,"name":"point"},"name":"segment"}]]'));

            let de9im = relate(polygonA, polygonB);

            expect(de9im.intersect()).to.be.true;
        });
        it('Calculate contains relation for multipolygon. Issue #81', function() {
            const pA = new Flatten.Polygon([
                [50, 100],
                [100, 100],
                [100, 50],
                [100, 0],
                [50, 0],
                [0, 0],
                [0, 50],
                [50, 50],
                [50, 100]
            ]);
            const pB = new Flatten.Polygon([
                [50, 50],
                [100, 50],
                [100, 0],
                [50, 0],
                [50, 50]
            ]);
            const pC = new Flatten.Polygon([
                [50, 50],
                [50, 100],
                [100, 100],
                [100, 50],
                [50, 50]
            ]);

            const p0 = Flatten.BooleanOperations.subtract(pA, pB);
            expect(p0.faces.size).to.equal(1);
            expect(p0.edges.size).to.equal(8);

            expect(p0.contains(pB)).to.be.false;
            expect(p0.contains(pC)).to.be.true;
        });
        it('covered/intersect/relate do not throw for shapes of issue #229', function() {
            for (const pair of [issue229Pair1, issue229Pair2]) {
                const pA = new Polygon(pair.A);
                const pB = new Polygon(pair.B);
                // B sticks out of A on the left: they intersect, neither covers the other
                expect(covered(pA, pB)).to.be.false;
                expect(covered(pB, pA)).to.be.false;
                expect(intersect(pA, pB)).to.be.true;
                expect(disjoint(pA, pB)).to.be.false;
                expect(() => relate(pA, pB)).to.not.throw();
            }
        });
    });
    describe('#Algorithms.Relation.Curve2Curve (issue #241)', function() {
        it('Segments cross each other', () => {
            const s1 = segment(point(0, 0), point(10, 10));
            const s2 = segment(point(0, 10), point(10, 0));
            expect(Flatten.Relations.intersect(s1, s2)).to.be.true;
            expect(disjoint(s1, s2)).to.be.false;
            expect(touch(s1, s2)).to.be.false;
            expect(relate(s1, s2).I2I[0].equalTo(point(5, 5))).to.be.true;
        });
        it('Segments are disjoint', () => {
            const s1 = segment(point(0, 0), point(10, 0));
            const s2 = segment(point(0, 5), point(10, 5));
            expect(intersect(s1, s2)).to.be.false;
            expect(disjoint(s1, s2)).to.be.true;
            // Collinear, but apart
            expect(disjoint(s1, segment(point(11, 0), point(20, 0)))).to.be.true;
        });
        it('Segments touch at common end point or end point on interior', () => {
            const s1 = segment(point(0, 0), point(10, 0));
            expect(touch(s1, segment(point(10, 0), point(10, 10)))).to.be.true;
            expect(touch(s1, segment(point(10, 0), point(20, 0)))).to.be.true;
            expect(touch(segment(point(5, 0), point(5, 10)), s1)).to.be.true;
            expect(touch(s1, segment(point(5, 0), point(5, 10)))).to.be.true;
            expect(intersect(s1, segment(point(5, 0), point(5, 10)))).to.be.true;
        });
        it('Collinear segments overlap', () => {
            const s1 = segment(point(0, 0), point(6, 0));
            const s2 = segment(point(4, 0), point(10, 0));
            const de9im = relate(s1, s2);
            expect(de9im.I2I.length).to.equal(1);
            expect(de9im.I2I[0].length).to.be.closeTo(2, Flatten.Utils.getTolerance());
            expect(intersect(s1, s2)).to.be.true;
            expect(touch(s1, s2)).to.be.false;
            expect(covered(s1, s2)).to.be.false;
        });
        it('Equal, inside, covered and contain for segments', () => {
            const s1 = segment(point(0, 0), point(10, 0));
            expect(equal(s1, segment(point(10, 0), point(0, 0)))).to.be.true;
            expect(inside(segment(point(2, 0), point(8, 0)), s1)).to.be.true;
            expect(contain(s1, segment(point(2, 0), point(8, 0)))).to.be.true;
            expect(covered(segment(point(0, 0), point(8, 0)), s1)).to.be.true;
            expect(cover(s1, segment(point(0, 0), point(8, 0)))).to.be.true;
            expect(equal(s1, segment(point(0, 0), point(8, 0)))).to.be.false;
        });
        it('Arc and segment', () => {
            const a = arc(point(0, 0), 5, 0, Math.PI, true);   // upper half of the circle
            expect(intersect(a, segment(point(0, -1), point(0, 10)))).to.be.true;
            expect(intersect(segment(point(0, -1), point(0, 10)), a)).to.be.true;
            expect(disjoint(a, segment(point(-5, -1), point(5, -1)))).to.be.true;
            // segment ends at the end point of the arc
            expect(touch(a, segment(point(5, 0), point(10, 0)))).to.be.true;
        });
        it('Arcs of the same circle', () => {
            const a1 = arc(point(0, 0), 5, 0, Math.PI, true);
            const a2 = arc(point(0, 0), 5, Math.PI / 4, Math.PI / 2, true);
            const a3 = arc(point(0, 0), 5, Math.PI, 3 * Math.PI / 2, true);
            expect(inside(a2, a1)).to.be.true;
            expect(touch(a1, a3)).to.be.true;
            expect(intersect(a1, arc(point(0, 0), 5, Math.PI / 2, 3 * Math.PI / 2, true))).to.be.true;
        });
        it('Zero-length segment is a point, result does not depend on the order (PR #276 review)', () => {
            const s = segment(point(0, 0), point(10, 0));
            const onInterior = segment(point(5, 0), point(5, 0));
            const onEnd = segment(point(0, 0), point(0, 0));
            const outside = segment(point(5, 5), point(5, 5));
            const l = line(point(0, 0), vector(0, 1));        // horizontal line y = 0

            for (const [a, b] of [[onInterior, s], [s, onInterior], [onInterior, l], [l, onInterior]]) {
                expect(intersect(a, b)).to.be.true;
                expect(touch(a, b)).to.be.false;
            }
            expect(inside(onInterior, s)).to.be.true;
            expect(contain(s, onInterior)).to.be.true;

            for (const [a, b] of [[onEnd, s], [s, onEnd]]) {
                expect(intersect(a, b)).to.be.true;
                expect(touch(a, b)).to.be.true;
            }
            expect(inside(onEnd, s)).to.be.false;

            for (const [a, b] of [[outside, s], [s, outside], [outside, l], [l, outside]]) {
                expect(disjoint(a, b)).to.be.true;
            }

            expect(relate(s, onInterior).toString()).to.equal(transposedString(relate(onInterior, s)));
            expect(relate(s, onEnd).toString()).to.equal(transposedString(relate(onEnd, s)));

            expect(equal(onInterior, segment(point(5, 0), point(5, 0)))).to.be.true;
            expect(disjoint(onInterior, outside)).to.be.true;
        });
        it('Zero-radius arc is a point (PR #276 review)', () => {
            const full = circle(point(0, 0), 5).toArc();
            const half = arc(point(0, 0), 5, 0, Math.PI, true);   // upper half of the circle
            const onCircle = arc(point(0, 5), 0, 0, Math.PI, true);
            const atHalfEnd = arc(point(5, 0), 0, 0, Math.PI, true);
            const offCircle = arc(point(0, 6), 0, 0, Math.PI, true);

            for (const [a, b] of [[full, onCircle], [onCircle, full], [half, onCircle], [onCircle, half]]) {
                expect(intersect(a, b)).to.be.true;
                expect(touch(a, b)).to.be.false;
            }
            expect(touch(half, atHalfEnd)).to.be.true;
            expect(touch(atHalfEnd, half)).to.be.true;
            expect(disjoint(full, offCircle)).to.be.true;
            expect(disjoint(offCircle, full)).to.be.true;
            expect(intersect(onCircle, segment(point(5, 0), point(5, 0)))).to.be.false;
            expect(equal(onCircle, segment(point(0, 5), point(0, 5)))).to.be.true;
        });
        it('Line and segment, in both orders', () => {
            const l = line(point(0, 0), vector(0, 1));        // horizontal line y = 0
            expect(intersect(l, segment(point(0, -5), point(0, 5)))).to.be.true;
            expect(intersect(segment(point(0, -5), point(0, 5)), l)).to.be.true;
            expect(touch(l, segment(point(0, 0), point(5, 5)))).to.be.true;
            expect(disjoint(l, segment(point(0, 1), point(5, 5)))).to.be.true;
            expect(inside(segment(point(-5, 0), point(5, 0)), l)).to.be.true;
        });
    });
    describe('#Algorithms.Relation.ReversedOrder (issue #241)', function() {
        it('Polygon, box and circle may come before segment, arc or line', () => {
            const s = segment(point(5, 5), point(20, 5));
            const b = box(0, 0, 10, 10);
            expect(intersect(b, s)).to.be.true;
            expect(intersect(new Polygon(b), s)).to.be.true;
            expect(intersect(circle(point(0, 0), 10), segment(point(1, 1), point(2, 2)))).to.be.true;
            expect(contain(circle(point(0, 0), 10), segment(point(1, 1), point(2, 2)))).to.be.true;
            expect(disjoint(b, segment(point(20, 20), point(30, 30)))).to.be.true;
            expect(intersect(b, line(point(5, 5), vector(0, 1)))).to.be.true;
        });
        it('Relation in reversed order is the transposed matrix', () => {
            const s = segment(point(5, 5), point(20, 5));
            const p = new Polygon(box(0, 0, 10, 10));
            const direct = relate(s, p);
            const reversed = relate(p, s);
            expect(reversed.B2I).to.deep.equal(direct.I2B);
            expect(reversed.I2B).to.deep.equal(direct.B2I);
            expect(reversed.E2I).to.deep.equal(direct.I2E);
        });
    });
    describe('#Algorithms.Relation.Unsupported (issue #241)', function() {
        it('Throws explicit error for unsupported shapes', () => {
            const s = segment(point(0, 0), point(10, 0));
            expect(() => relate(point(1, 0), s)).to.throw(Error, 'Operation is not supported');
            expect(() => intersect(s, point(1, 0))).to.throw(Error, 'Operation is not supported');
            expect(() => intersect(s, new Flatten.Ray(point(0, 0)))).to.throw(Error, 'Operation is not supported');
        });
    });
    describe('segment starting just outside a slanted edge within the tolerance box (issue #375)', function () {
        it('relates and contains the segment as starting on the boundary', function () {
            const polygon = new Polygon([point(10, 0), point(0, 10), point(-10, 0), point(0, -10)]);
            const seg = segment(5 + 0.78e-6, 5 + 0.78e-6, -3, -2);
            expect(seg.intersect(polygon).length).to.equal(1);
            const de9im = relate(seg, polygon);
            expect(de9im.I2I.length).to.equal(1);
            expect(de9im.I2E.length).to.equal(0);
            expect(polygon.contains(seg)).to.equal(true);
        });
        it('keeps a segment starting beyond the tolerance box partially outside', function () {
            const polygon = new Polygon([point(10, 0), point(0, 10), point(-10, 0), point(0, -10)]);
            const seg = segment(5 + 1.01e-6, 5 + 1.01e-6, -3, -2);
            const de9im = relate(seg, polygon);
            expect(de9im.I2I.length).to.equal(1);
            expect(de9im.I2E.length).to.equal(1);
            expect(polygon.contains(seg)).to.equal(false);
        });
    });
    describe('segment passing within the tolerance of a vertex, but not through it (issue #329)', function () {
        const triangle = () => new Polygon([point(0, 0), point(10, 0), point(0, 10)]);
        // passes 1.1e-6 below the vertex (0, 10): the vertex is 1.07e-6 away from the segment
        const passing = () => segment(4, 10.9999989, -8, 7.9999989);
        // ends just before the vertex (0, 0): the line through it crosses the line x = 0 1.24e-6 past its end
        const end = [9.9e-7, -1.53e-6];
        const ending = () => [segment(4, -3, ...end), segment(...end, 4, -3)];

        it('intersection with an edge is a point on both segments', function () {
            const edge = segment(10, 0, 0, 10);
            const ip = passing().intersect(edge);
            expect(ip.length).to.equal(1);
            expect(passing().contains(ip[0])).to.equal(true);
            expect(edge.contains(ip[0])).to.equal(true);
        });
        it('relate() and contains() return a result for a segment that passes the vertex', function () {
            const de9im = relate(passing(), triangle());
            expect(de9im.I2I.length).to.equal(0);
            expect(de9im.I2E.length).to.be.greaterThan(0);
            expect(triangle().contains(passing())).to.equal(false);
        });
        it('a segment that ends before the vertex does not meet the edge', function () {
            const edge = segment(0, 10, 0, 0);
            for (const seg of ending()) {
                expect(seg.intersect(edge)).to.deep.equal([]);
                expect(edge.intersect(seg)).to.deep.equal([]);
                expect(disjoint(seg, triangle())).to.equal(true);
                expect(triangle().contains(seg)).to.equal(false);
            }
        });
        it('a segment that goes outside from a point equal to the vertex is outside', function () {
            const square = new Polygon([point(0, 0), point(10, 0), point(10, 10), point(0, 10)]);
            const de9im = relate(segment(-8e-7, -8e-7, -5, -5), square);
            expect(de9im.I2I.length).to.equal(0);
            expect(de9im.I2E.length).to.equal(1);
        });
    });
});

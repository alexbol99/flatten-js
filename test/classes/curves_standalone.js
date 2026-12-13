'use strict';

// ADR 0001, section 2: the curves group (Circle, Arc) works when its modules are imported
// directly, without index.js and without the Flatten registry.
// This file must not import index.js or any module of a higher group. Box is a group 0 leaf since
// the Box/Rect split (ADR 0001, section 6), so it is used here too.

import {expect} from 'chai';
import Flatten from '../../src/flatten';
import {Point} from '../../src/classes/point';
import {Vector} from '../../src/classes/vector';
import {Segment} from '../../src/classes/segment';
import {Line} from '../../src/classes/line';
import {Ray} from '../../src/classes/ray';
import {Matrix} from '../../src/classes/matrix';
import {Circle, circle} from '../../src/classes/circle';
import {Arc, arc} from '../../src/classes/arc';
import {Box} from '../../src/classes/box';

describe('#Curves without the registry', function () {
    it('Registry is not populated in this test file', function () {
        expect(Flatten.Circle).to.be.undefined;
        expect(Flatten.Arc).to.be.undefined;
        expect(Flatten.Polygon).to.be.undefined;
        expect(Flatten.Box).to.be.undefined;
    });
    it('Box: bounding boxes of curves, and as a drawing area for Line.svg and Ray.svg', function () {
        const box = new Circle(new Point(0, 0), 1).box.merge(new Arc(new Point(3, 0), 1, 0, Math.PI, true).box);
        expect(box).to.be.instanceof(Box);
        expect([box.xmin, box.ymin, box.xmax, box.ymax]).to.deep.equal([-1, -1, 4, 1]);
        expect(box.contains(new Circle(new Point(3, 0), 0.5).box)).to.be.true;
        expect(new Line(new Point(0, 0), new Vector(0, 1)).svg(box)).to.contain('<line');
        expect(new Ray(new Point(0, 0)).svg(box)).to.contain('<line');
    });
    it('Circle: construct, clone, box, toArc and factory', function () {
        const c = new Circle(new Point(1, 1), 2);
        expect(c.clone().r).to.equal(2);
        expect(c.box.xmax).to.equal(3);
        expect(c.toArc().sweep).to.equal(2 * Math.PI);
        expect(circle(new Point(), 1)).to.be.instanceof(Circle);
        expect(new Circle(c.toJSON()).pc.equalTo(c.pc)).to.be.true;
    });
    it('Circle: distance to and from lower-ranked shapes', function () {
        const c = new Circle(new Point(0, 0), 1);
        const [d1, s1] = c.distanceTo(new Point(3, 0));
        expect(d1).to.equal(2);
        expect(s1.start.equalTo(new Point(1, 0))).to.be.true;
        const [d2, s2] = new Point(3, 0).distanceTo(c);
        expect(d2).to.equal(2);
        expect(s2.start.equalTo(new Point(3, 0))).to.be.true;
        expect(new Segment(new Point(3, -1), new Point(3, 1)).distanceTo(c)[0]).to.equal(2);
        expect(new Line(new Point(0, 3), new Vector(0, 1)).distanceTo(c)[0]).to.equal(2);
        expect(c.distanceTo(new Circle(new Point(5, 0), 1))[0]).to.equal(3);
    });
    it('Circle: intersections with lower-ranked shapes', function () {
        const c = new Circle(new Point(0, 0), 1);
        expect(c.intersect(new Line(new Point(0, 0), new Vector(0, 1)))).to.have.lengthOf(2);
        expect(new Segment(new Point(0, 0), new Point(2, 0)).intersect(c)).to.have.lengthOf(1);
        expect(new Ray(new Point(0, 0), new Vector(0, 1)).intersect(c)).to.have.lengthOf(1);
        expect(c.intersect(new Circle(new Point(1, 0), 1))).to.have.lengthOf(2);
        expect(c.contains(new Point(0.5, 0))).to.be.true;
    });
    it('Arc: geometry, split, transform and factory', function () {
        const a = new Arc(new Point(0, 0), 1, 0, Math.PI, true);
        expect(a.start.equalTo(new Point(1, 0))).to.be.true;
        expect(a.middle().equalTo(new Point(0, 1))).to.be.true;
        expect(a.box.ymax).to.equal(1);
        expect(a.split(new Point(0, 1))).to.have.lengthOf(2);
        expect(a.transform(new Matrix().translate(1, 0)).pc.equalTo(new Point(1, 0))).to.be.true;
        expect(a.contains(new Point(0, 1))).to.be.true;
        expect(arc(new Point(), 1, 0, 1)).to.be.instanceof(Arc);
        expect(a.svg()).to.contain('<path');
        expect(new Arc(new Point(), 1, 0, 2 * Math.PI).svg()).to.contain('<circle');
        expect(a.definiteIntegral(0)).to.be.closeTo(-Math.PI / 2, 1e-9);
    });
    it('Arc: distance and intersections with lower-ranked shapes and curves', function () {
        const a = new Arc(new Point(0, 0), 1, 0, Math.PI, true);
        const [d1, s1] = new Point(0, 3).distanceTo(a);
        expect(d1).to.equal(2);
        expect(s1.end.equalTo(new Point(0, 1))).to.be.true;
        expect(a.distanceTo(new Point(0, 3))[1].start.equalTo(new Point(0, 1))).to.be.true;
        expect(new Segment(new Point(-1, 3), new Point(1, 3)).distanceTo(a)[0]).to.equal(2);
        expect(a.distanceTo(new Circle(new Point(0, 4), 1))[0]).to.equal(2);
        expect(a.distanceTo(new Arc(new Point(0, 4), 1, Math.PI, 2 * Math.PI, true))[0]).to.equal(2);
        expect(new Segment(new Point(-2, 0.5), new Point(2, 0.5)).intersect(a)).to.have.lengthOf(2);
        expect(a.intersect(new Circle(new Point(0, 1), 1))).to.have.lengthOf(2);
    });
});

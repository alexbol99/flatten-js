'use strict';

// ADR 0001, section 2: the linear group (Shape, Vector, Point, Segment, Line, Ray) works when its
// modules are imported directly, without index.js and without the Flatten registry.
// This file must not import index.js or any module of a higher group.

import {expect} from 'chai';
import Flatten from '../../src/flatten';
import {Point} from '../../src/classes/point';
import {Vector} from '../../src/classes/vector';
import {Segment} from '../../src/classes/segment';
import {Line} from '../../src/classes/line';
import {Ray} from '../../src/classes/ray';

describe('#Linear shapes without the registry', function () {
    it('Registry is not populated in this test file', function () {
        expect(Flatten.Point).to.be.undefined;
        expect(Flatten.Segment).to.be.undefined;
        expect(Flatten.Multiline).to.be.undefined;
    });
    it('Point: distance to point, segment and line', function () {
        const pt = new Point(0, 1);
        const [d1, s1] = pt.distanceTo(new Point(3, 5));
        expect(d1).to.equal(5);
        expect(s1.start.equalTo(pt)).to.be.true;
        expect(pt.distanceTo(new Segment(new Point(-1, 0), new Point(1, 0)))[0]).to.equal(1);
        const [d3, s3] = pt.distanceTo(new Line(new Point(0, 0), new Point(1, 0)));
        expect(d3).to.equal(1);
        expect(s3.end.equalTo(new Point(0, 0))).to.be.true;
    });
    it('Segment and Line: distance and orientation of the shortest segment', function () {
        const seg = new Segment(new Point(0, 2), new Point(2, 2));
        const line = new Line(new Point(0, 0), new Point(1, 0));
        const [d1, s1] = seg.distanceTo(line);
        expect(d1).to.equal(2);
        expect(s1.start.y).to.equal(2);
        const [d2, s2] = line.distanceTo(seg);
        expect(d2).to.equal(2);
        expect(s2.start.y).to.equal(0);
        const [d3, s3] = seg.distanceTo(new Point(1, 0));
        expect(d3).to.equal(2);
        expect(s3.end.equalTo(new Point(1, 0))).to.be.true;
    });
    it('Intersections between linear shapes', function () {
        const seg = new Segment(new Point(-1, -1), new Point(1, 1));
        const line = new Line(new Point(0, 0), new Point(1, 0));
        const ray = new Ray(new Point(0, -2), new Vector(-1, 0));
        expect(seg.intersect(line)[0].equalTo(new Point(0, 0))).to.be.true;
        expect(seg.intersect(new Segment(new Point(-1, 1), new Point(1, -1)))).to.have.lengthOf(1);
        expect(ray.intersect(seg)).to.have.lengthOf(1);
        expect(line.intersect(new Line(new Point(0, 0), new Point(0, 1)))).to.have.lengthOf(1);
        expect(ray.intersect(new Ray(new Point(-1, 0), new Vector(0, 1)))).to.have.lengthOf(1);
    });
    it('Line.split by points without Multiline', function () {
        const line = new Line(new Point(0, 0), new Point(1, 0));
        const shapes = line.split([new Point(3, 0), new Point(1, 0), new Point(1, 0)]);
        expect(shapes.map(s => s.name)).to.deep.equal(['ray', 'segment', 'ray']);
        expect(shapes[0].start.equalTo(new Point(1, 0))).to.be.true;
        expect(shapes[1].start.equalTo(new Point(1, 0))).to.be.true;
        expect(shapes[1].end.equalTo(new Point(3, 0))).to.be.true;
        expect(shapes[2].start.equalTo(new Point(3, 0))).to.be.true;
    });
    it('Transformations, box and svg', function () {
        const seg = new Segment(new Point(1, 0), new Point(2, 0));
        expect(seg.rotate(Math.PI / 2).end.equalTo(new Point(0, 2))).to.be.true;
        expect(new Vector(1, 0).rotate(Math.PI).equalTo(new Vector(-1, 0))).to.be.true;
        expect(seg.box.xmax).to.equal(2);
        expect(seg.svg()).to.contain('<line');
    });
});

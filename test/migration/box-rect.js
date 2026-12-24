'use strict';

// Examples of MIGRATION.md, section "Box and Rect"

import {expect} from 'chai';
import Flatten, {Box, Point, Polygon, Rect, Segment, Matrix} from '../../src/compat/index';

describe('#Migration: Box and Rect', function () {
    it('the README-style example', function () {
        const polygon = new Polygon([
            [0, 0],
            [4, 0],
            [4, 2]
        ]);
        const box = polygon.box;
        expect(box).to.be.an.instanceof(Box);
        expect(box).to.deep.equal({xmin: 0, ymin: 0, xmax: 4, ymax: 2});
        const {x, y} = box.center;
        expect([x, y]).to.deep.equal([2, 1]);

        const rect = new Rect(box);
        expect(rect).to.deep.include({x: 0, y: 0, width: 4, height: 2});
        const segment = new Segment(new Point(1, -1), new Point(1, 3));
        expect(segment.intersect(rect).length).to.equal(2);
        expect(new Point(6, 1).distanceTo(rect)[0]).to.equal(2);
        expect(rect.contains(new Point(1, 1))).to.equal(true);
    });
    it('box.contains takes a point or a box, and throws for other shapes', function () {
        const box = new Box(0, 0, 4, 2);
        const segment = new Segment(new Point(1, 1), new Point(2, 1));
        expect(box.contains(new Point(1, 1))).to.equal(true);
        expect(box.contains({x: 1, y: 1})).to.equal(true);
        expect(box.contains(segment.box)).to.equal(true);
        expect(() => box.contains(segment)).to.throw('Unsupported shape type');
        expect(new Rect(box).contains(segment)).to.equal(true);
    });
    it('a Box passed as a shape throws a message that names Rect', function () {
        const box = new Box(0, 0, 1, 1);
        expect(() => new Segment(new Point(0.5, -1), new Point(0.5, 2)).intersect(box)).to.throw(
            'Box is not a shape, use new Rect(box) instead'
        );
    });
    it('box.center can be passed to rotate', function () {
        const s = new Segment(new Point(20, 30), new Point(60, 70));
        const rotated = s.rotate(Math.PI / 2, s.box.center);
        expect(rotated.start.equalTo(new Point(60, 30))).to.equal(true);
    });
    it('box.center becomes a Point with new Point(box.center)', function () {
        const {center} = new Box(0, 0, 6, 8);
        const origin = new Point(0, 0);
        expect(new Point(center)).to.be.an.instanceof(Point);
        expect(origin.distanceTo(new Point(center))[0]).to.equal(5);
        expect(() => origin.distanceTo(center)).to.throw('Unsupported shape type');
    });
    it('Rect transforms: translate and scale give a Rect, rotate and transform a Polygon', function () {
        const rect = new Rect(0, 0, 2, 1);
        expect(rect.translate(1, 1)).to.be.an.instanceof(Rect);
        expect(rect.scale(2, 2)).to.be.an.instanceof(Rect);
        expect(rect.rotate(Math.PI / 4, rect.center)).to.be.an.instanceof(Polygon);
        expect(rect.transform(new Matrix().rotate(1))).to.be.an.instanceof(Polygon);
        expect(new Box(0, 0, 2, 1).transform(new Matrix().translate(1, 1))).to.deep.equal({
            xmin: 1,
            ymin: 1,
            xmax: 3,
            ymax: 2
        });
    });
    it('Flatten.Box keeps the 1.x class for boxes the code creates', function () {
        const box = new Flatten.Box(0, 0, 1, 1);
        expect(box.center).to.be.an.instanceof(Point);
        expect(box.contains(new Point(0.5, 0.5))).to.equal(true);
        expect(
            new Flatten.Polygon([
                [0, 0],
                [1, 0],
                [1, 1]
            ]).box
        ).not.to.be.an.instanceof(Flatten.Box);
    });
});

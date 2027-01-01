'use strict';

// MIGRATION.md, "Per-call tolerance"

import {expect} from 'chai';
import {BooleanOperations, Errors, Point, Polygon, Rect, Relations, Segment, Utils} from '../../index';

describe('#Migration: per-call tolerance', function () {
    it('the guide example', function () {
        const segment = new Segment(new Point(0, 0), new Point(10, 0));
        expect(segment.contains(new Point(5, 0.001))).to.equal(false);
        expect(segment.contains(new Point(5, 0.001), {tolerance: 0.01})).to.equal(true);
        expect(Utils.EQ(1, 1.001, {tolerance: 0.01})).to.equal(true);

        const polygon1 = new Polygon(new Rect(0, 0, 4, 4));
        const polygon2 = new Polygon(new Rect(2, 2, 4, 4));
        expect(BooleanOperations.unify(polygon1, polygon2, {tolerance: 1e-4}).area()).to.equal(28);
        expect(Relations.relate(polygon1, polygon2, {tolerance: 1e-4}).intersect()).to.equal(true);
    });
    it('the notes below it', function () {
        const rect = new Rect(0, 0, 1, 1);
        expect(rect.contains(new Point(1.001, 0.5))).to.equal(false);
        expect(rect.contains(new Point(1.001, 0.5), {tolerance: 0.01})).to.equal(true);
        expect(() => Utils.EQ(1, 1, {tolerance: 0})).to.throw(Errors.ILLEGAL_PARAMETERS.message);
        expect(Utils.EQ(1, 1.001, {})).to.equal(false);
    });
});

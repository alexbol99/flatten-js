'use strict';

// MIGRATION.md, "Your own subclasses"

import {expect} from 'chai';
import Flatten1x from 'flatten-js-1x';
import {Point, Segment} from '../../index';

describe('#Migration: your own subclasses', function () {
    class NamedPoint extends Point {
        constructor(label, x, y) {
            super(x, y);
            this.label = label;
        }
        create(x, y) {
            return new NamedPoint(this.label, x, y);
        }
    }

    it('the guide example', function () {
        const moved = new NamedPoint('A', 1, 2).translate(3, 0);
        expect(moved).to.be.instanceof(NamedPoint);
        expect(moved).to.include({x: 4, y: 2, label: 'A'});
    });
    it('1.x returns the library class, 2.0 the subclass', function () {
        class Old extends Flatten1x.Segment {}
        class New extends Segment {}
        expect(new Old(0, 0, 1, 1).translate(1, 1)).to.not.be.instanceof(Old);
        expect(new New(0, 0, 1, 1).translate(1, 1)).to.be.instanceof(New);
    });
    it('another constructor without create() gets the wrong arguments', function () {
        class Broken extends Point {
            constructor(label, x, y) {
                super(x, y);
                this.label = label;
            }
        }
        expect(() => new Broken('A', 1, 2).clone()).to.throw('Illegal Parameters');
    });
    it('results of another class pass through adopt(), getters do not', function () {
        class MyPoint extends Point {}
        class MySegment extends Segment {
            adopt(shape) {
                return shape instanceof Point ? new MyPoint(shape.x, shape.y) : shape;
            }
        }
        const s = new MySegment(0, 0, 2, 0);
        expect(s.intersect(new Segment(1, -1, 1, 1))[0]).to.be.instanceof(MyPoint);
        expect(s.start).to.not.be.instanceof(MyPoint);
    });
});

/** Examples of MIGRATION.md, section "Two copies of the library" */
'use strict';

import {expect} from 'chai';
import {Point, isBox, isPoint, isRect, isSegment} from '../../index';
import Flatten from '../../src/compat/index';

describe('#Migration: two copies of the library', function () {
    it('type checks replace instanceof', function () {
        expect(isPoint(new Point(1, 2))).to.be.true;
        expect(isSegment(new Point(1, 2))).to.be.false;
    });
    it('the 1.x box of the compat entry is a rectangle shape', function () {
        const box = new Flatten.Box(0, 0, 1, 1);
        expect(isRect(box)).to.be.true;
        expect(isBox(box)).to.be.false;
    });
});

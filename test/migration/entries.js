'use strict';

// MIGRATION.md, "Default import and factories": every example of that section.

import {expect} from 'chai';
import Flatten, {point, segment} from '../../src/compat/index';
import * as Main from '../../index';
import {Point, Polygon} from '../../index';

describe('Migration: default import and factories', function () {
    it('the main entry has no default export and no factories', function () {
        expect(Main).to.not.have.property('default');
        expect(Main).to.not.have.property('point');
        expect(Main).to.not.have.property('segment');
    });
    it('the compat entry builds the same classes as the main entry', function () {
        const s = segment(point(0, 0), point(4, 0));
        expect(s).to.be.instanceof(Flatten.Segment);
        expect(point(1, 1)).to.be.instanceof(Point);
        expect(
            new Flatten.Polygon([
                [0, 0],
                [4, 0],
                [4, 4]
            ])
        ).to.be.instanceof(Polygon);
    });
});

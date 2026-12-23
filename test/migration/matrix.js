'use strict';

// Examples of MIGRATION.md, section "Matrix from a 3x3 array or a DOMMatrix"

import {expect} from 'chai';
import {Matrix} from '../../index';

describe('#Migration: Matrix from a 3x3 array or a DOMMatrix', function () {
    it('the guide example', function () {
        const expected = {a: 1, b: 0, c: 0, d: 1, tx: 10, ty: 20};
        const fromArray = new Matrix([
            [1, 0, 10],
            [0, 1, 20],
            [0, 0, 1]
        ]);
        expect(fromArray).to.deep.equal(expected);
        expect(new Matrix({a: 1, b: 0, c: 0, d: 1, e: 10, f: 20})).to.deep.equal(expected);
    });
});

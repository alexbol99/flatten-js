'use strict';

import {expect} from 'chai';
import {vi} from 'vitest';
import Flatten1x from 'flatten-js-1x';
import {BooleanOperations, Errors, Point, Polygon, Segment, Vector, isFlattenError, parseWKT} from '../../index';

vi.resetModules();
const SecondCopy = await import('../../index');

/** The error thrown by fn */
function caught(fn) {
    try {
        fn();
    } catch (error) {
        return error;
    }
    throw new Error('nothing was thrown');
}

const names = Object.getOwnPropertyNames(Errors).filter(name => /^[A-Z_0-9]+$/.test(name));

describe('#Errors', function () {
    it('every error has a code equal to its name', function () {
        expect(names).to.have.lengthOf(13);
        for (const name of names) {
            expect(Errors[name], name).to.be.instanceof(Error);
            expect(Errors[name].code).to.equal(name);
            expect(isFlattenError(Errors[name]), name).to.equal(true);
        }
    });
    it('messages and names are those of 1.x, except that ILLEGAL_PARAMETERS is a TypeError', function () {
        const old = Object.getOwnPropertyNames(Flatten1x.Errors).filter(name => names.includes(name));
        expect(old).to.have.lengthOf(8);
        for (const name of old) {
            expect(Errors[name].message, name).to.equal(Flatten1x.Errors[name].message);
            if (name !== 'ILLEGAL_PARAMETERS') expect(Errors[name].name, name).to.equal(Flatten1x.Errors[name].name);
        }
        expect(Flatten1x.Errors.ILLEGAL_PARAMETERS).to.be.instanceof(ReferenceError);
        expect(Errors.ILLEGAL_PARAMETERS).to.be.instanceof(TypeError);
        expect(Errors.ILLEGAL_PARAMETERS).to.not.be.instanceof(ReferenceError);
    });
    it('thrown errors carry the code', function () {
        expect(caught(() => new Segment(1, 2)).code).to.equal('ILLEGAL_PARAMETERS');
        expect(caught(() => new Vector(0, 0).normalize()).code).to.equal('ZERO_DIVISION');
        expect(caught(() => new Point(0, 0).distanceTo({x: 1, y: 1})).code).to.equal('UNSUPPORTED_SHAPE_TYPE');
        expect(caught(() => parseWKT('POINT EMPTY')).code).to.equal('EMPTY_GEOMETRY');
    });
    it('isFlattenError() accepts errors of another copy and nothing else', function () {
        expect(isFlattenError(SecondCopy.Errors.ZERO_DIVISION)).to.equal(true);
        expect(isFlattenError(Object.assign(new Error('Zero division'), {code: 'ZERO_DIVISION'}))).to.equal(false);
        for (const value of [new Error('x'), new TypeError('x'), null, undefined, 'x', {}]) {
            expect(isFlattenError(value)).to.equal(false);
        }
    });
    it('the guide example: reverse an operand with opposite orientation', function () {
        const a = new Polygon([
            [0, 0],
            [4, 0],
            [4, 4],
            [0, 4]
        ]);
        const b = new Polygon([
            [2, 2],
            [2, 6],
            [6, 6],
            [6, 2]
        ]);
        let result;
        try {
            result = BooleanOperations.unify(a, b);
        } catch (error) {
            if (!isFlattenError(error) || error.code !== 'OPPOSITE_POLYGON_ORIENTATION') throw error;
            result = BooleanOperations.unify(a, b.clone().reverse());
        }
        expect(result.area()).to.equal(28);
    });
});

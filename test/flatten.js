/**
 * Created by Alex Bol on 9/8/2017.
 */

'use strict';

import {expect} from 'chai';
import Flatten from '../src/compat/index';
import * as FlattenModule from '../src/compat/index';
import * as Constants from '../src/utils/constants';

import {
    Point,
    Vector,
    Circle,
    Line,
    Segment,
    Arc,
    Box,
    Polygon,
    Edge,
    Face,
    Ray,
    Matrix,
    Distance,
    Inversion
} from '../index';

describe('#Flatten-JS', function () {
    it('Namespace Flatten defined', function () {
        expect(Flatten).to.exist;
    });
    it('Constant DP_TOL is defined', function () {
        expect(Flatten.DP_TOL).to.exist;
    });
    it('Class Matrix defined', function () {
        expect(Matrix).to.exist;
    });
    it('Class Point defined', function () {
        expect(Point).to.exist;
    });
    it('Class Vector defined', function () {
        expect(Vector).to.exist;
    });
    it('Class Box defined', function () {
        expect(Box).to.exist;
    });
    it('Class Line defined', function () {
        expect(Line).to.exist;
    });
    it('Class Circle defined', function () {
        expect(Circle).to.exist;
    });
    it('Class Segment defined', function () {
        expect(Segment).to.exist;
    });
    it('Class Arc defined', function () {
        expect(Arc).to.exist;
    });
    it('Class Polygon defined', function () {
        expect(Polygon).to.exist;
    });
    it('Class Face defined', function () {
        expect(Polygon).to.exist;
    });
    it('Class Edge defined', function () {
        expect(Edge).to.exist;
    });
    it('Class Ray defined', function () {
        expect(Ray).to.exist;
    });
    it('Namespace Distance defined', function () {
        expect(Distance).to.exist;
    });
    it('Class Inverse defined', function () {
        expect(Inversion).to.exist;
    });
    it('Constant PIx2 is defined and equals 2*PI', function () {
        expect(Flatten.PIx2).to.equal(Constants.PIx2);
        expect(Flatten.Utils.EQ(Flatten.PIx2, 2 * Math.PI)).to.be.true;
    });
    it('Every constant from utils/constants is exposed on Flatten (#262)', function () {
        for (const name of Object.keys(Constants)) {
            expect(Flatten, name).to.have.property(name, Constants[name]);
        }
    });
    it('Every constant from utils/constants is a named export of the package (#262)', function () {
        // require-style consumers (`import Flatten = require(...)`) see the module object
        for (const name of Object.keys(Constants)) {
            expect(FlattenModule, name).to.have.property(name, Constants[name]);
        }
    });
});

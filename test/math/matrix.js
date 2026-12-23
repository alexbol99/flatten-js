'use strict';

import {expect} from 'chai';
import Flatten from '../../src/compat/index';

import {Errors, Matrix} from '../../index';
import {matrix, point} from '../../src/compat/index';

describe('#Flatten.Matrix', function () {
    it('May create new instance of Matrix', function () {
        let matrix = new Matrix();
        expect(matrix).to.be.an.instanceof(Matrix);
    });
    it('Default constructor creates identity matrix', function () {
        let matrix = new Matrix();
        expect(matrix).to.deep.equal({a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0});
    });
    it('Matrix can translate vector', function () {
        let m = matrix(1, 0, 0, 1, 5, 10);
        let vector = [10, 5];
        expect(m.transform(vector)).to.deep.equal([15, 15]);
    });
    it('Method translate returns translation matrix', function () {
        let m = matrix().translate(5, 10);
        let vector = [10, 5];
        expect(m.transform(vector)).to.deep.equal([15, 15]);
    });
    it('Matrix can rotate vector counterclockwise', function () {
        let cos = 0.0;
        let sin = 1.0;
        let m = matrix(cos, sin, -sin, cos, 0, 0);
        let vector = [3, 0];
        expect(m.transform(vector)).to.deep.equal([0, 3]);
    });
    it('Method rotate returns rotation matrix to rotate around (0,0)', function () {
        let m = matrix().rotate(Math.PI / 2);
        let pt = point(3, 0);
        let [x, y] = m.transform([pt.x, pt.y]);
        let transformed_pt = point(x, y);
        let expected_pt = point(0, 3);
        expect(transformed_pt.equalTo(expected_pt)).to.be.true;
    });
    it('Method rotate and translate may compose rotation matrix to rotate around point other than (0,0)', function () {
        let pt = point(4, 1);
        let pc = point(1, 1);
        let [x, y] = [pt.x, pt.y];
        // Transform coordinate origin into point x,y, then rotate, then transform origin back
        let m = matrix()
            .translate(pc.x, pc.y)
            .rotate((3 * Math.PI) / 2)
            .translate(-pc.x, -pc.y);
        [x, y] = m.transform([x, y]);
        let transformed_pt = point(x, y);
        let expected_pt = point(1, -2);
        expect(transformed_pt.equalTo(expected_pt)).to.be.true;
    });
    it('Composition of methods rotate and translate return same matrix as formula', function () {
        let angle = Math.PI / 4;
        let sin = Math.sin(angle);
        let cos = Math.cos(angle);
        let pc = point(10001, -555);
        // https://stackoverflow.com/questions/8275882/one-step-affine-transform-for-rotation-around-a-point
        let m = matrix().translate(pc.x, pc.y).rotate(angle).translate(-pc.x, -pc.y);
        let m1 = matrix(cos, sin, -sin, cos, pc.x - pc.x * cos + pc.y * sin, pc.y - pc.x * sin - pc.y * cos);
        expect(m.equalTo(m1)).to.be.true;
    });
    it('Matrix can scale vector', function () {
        let vector = [1, 1];
        let m = matrix(10, 0, 0, 5, 0, 0);
        expect(m.transform(vector)).to.deep.equal([10, 5]);
    });
    it('Method scale returns matrix that may scale vector', function () {
        let m = matrix().scale(5, 10);
        let vector = [1, 1];
        expect(m.transform(vector)).to.deep.equal([5, 10]);
    });
    it('Method cofactor returns cofactor matrix of linear part', function () {
        const m = matrix(2, 1, -1, 3, 7, -4);
        expect(m.cofactor()).to.deep.equal(matrix(3, 1, -1, 2, 0, 0));
    });
    it('Cofactor matrix maps normal to perpendicular of transformed tangent', function () {
        const m = matrix(2, 1, -1, 3, 7, -4);
        const tangent = Flatten.vector(4, 3);
        const norm = Flatten.vector(-3, 4);
        const t = Flatten.vector(m.a * tangent.x + m.c * tangent.y, m.b * tangent.x + m.d * tangent.y);
        expect(norm.transform(m.cofactor()).dot(t)).to.be.closeTo(0, 1e-12);
    });

    describe('new Matrix(3x3 array)', function () {
        it('reads the rows of the matrix', function () {
            const m = new Matrix([
                [1, 3, 5],
                [2, 4, 6],
                [0, 0, 1]
            ]);
            expect(m).to.deep.equal(new Matrix(1, 2, 3, 4, 5, 6));
            expect(m.transform([10, 100])).to.deep.equal([315, 426]);
        });
        it('round-trips with toMatrix3x3', function () {
            const m = new Matrix().translate(5, 6).rotate(0.3).scale(2, -3);
            expect(new Matrix(m.toMatrix3x3())).to.deep.equal(m);
        });
        it('accepts rounding noise in the last row', function () {
            const m = new Matrix([
                [1, 0, 5],
                [0, 1, 6],
                [0, 1e-17, 1 - 1e-16]
            ]);
            expect(m).to.deep.equal(new Matrix(1, 0, 0, 1, 5, 6));
        });
        it('throws when the last row is not [0, 0, 1]', function () {
            for (const row of [
                [0.1, 0, 1],
                [0, 0.1, 1],
                [0, 0, 2]
            ]) {
                expect(() => new Matrix([[1, 0, 0], [0, 1, 0], row])).to.throw(Errors.ILLEGAL_PARAMETERS.message);
            }
        });
        it('throws on an array that is not 3x3 numbers', function () {
            for (const arr of [
                [],
                [1, 0, 0, 1, 5, 6],
                [
                    [1, 0, 5],
                    [0, 1, 6]
                ],
                [
                    [1, 0],
                    [0, 1],
                    [0, 0]
                ],
                [
                    [1, 0, 0, 5],
                    [0, 1, 0, 6],
                    [0, 0, 1, 0],
                    [0, 0, 0, 1]
                ],
                [
                    [1, 0, '5'],
                    [0, 1, 6],
                    [0, 0, 1]
                ]
            ]) {
                expect(() => new Matrix(arr)).to.throw(Errors.ILLEGAL_PARAMETERS.message);
            }
        });
    });

    describe('new Matrix({a, b, c, d, e, f})', function () {
        // Like the browser's DOMMatrix: the values are getters of the prototype, not own properties
        class FakeDOMMatrix {
            constructor(m14 = 0, m24 = 0, m44 = 1) {
                this.row = [m14, m24, m44];
            }
            get a() {
                return 1;
            }
            get b() {
                return 2;
            }
            get c() {
                return 3;
            }
            get d() {
                return 4;
            }
            get e() {
                return 5;
            }
            get f() {
                return 6;
            }
            get m14() {
                return this.row[0];
            }
            get m24() {
                return this.row[1];
            }
            get m44() {
                return this.row[2];
            }
        }
        it('takes e and f as the translation', function () {
            const m = new Matrix({a: 1, b: 2, c: 3, d: 4, e: 5, f: 6});
            expect(m).to.deep.equal(new Matrix(1, 2, 3, 4, 5, 6));
        });
        it('works with the matrix() factory', function () {
            expect(matrix({a: 1, b: 2, c: 3, d: 4, e: 5, f: 6})).to.deep.equal(new Matrix(1, 2, 3, 4, 5, 6));
        });
        it('accepts a DOMMatrix', function () {
            expect(new Matrix(new FakeDOMMatrix())).to.deep.equal(new Matrix(1, 2, 3, 4, 5, 6));
        });
        it('throws on a DOMMatrix with perspective', function () {
            for (const args of [
                [0.1, 0, 1],
                [0, 0.1, 1],
                [0, 0, 2]
            ]) {
                expect(() => new Matrix(new FakeDOMMatrix(...args))).to.throw(Errors.ILLEGAL_PARAMETERS.message);
            }
        });
        it('throws when a number is missing', function () {
            for (const obj of [null, {}, {a: 1, b: 0, c: 0, d: 1}, {a: 1, b: 0, c: 0, d: 1, e: '5', f: 6}]) {
                expect(() => new Matrix(obj)).to.throw(Errors.ILLEGAL_PARAMETERS.message);
            }
        });
        it('creates an instance of a subclass', function () {
            class MyMatrix extends Matrix {}
            const m = new MyMatrix({a: 1, b: 0, c: 0, d: 1, e: 5, f: 6}).translate(1, 1);
            expect(m).to.be.an.instanceof(MyMatrix);
            expect([m.tx, m.ty]).to.deep.equal([6, 7]);
        });
    });
});

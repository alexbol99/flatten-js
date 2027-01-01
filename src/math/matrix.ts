import {EQ} from '../utils/utils';
import {Errors} from '../utils/errors';
import {KIND} from '../utils/kind';
import type {PointLike, ToleranceOptions} from '../types';

/** 3x3 affine transformation matrix, as rows; the last row is always [0, 0, 1] */
export type AffineMatrix3x3 = [[number, number, number], [number, number, number], [0, 0, 1]];

/**
 * 2D affine transformation as a plain object: <code>x' = ax + cy + e</code>, <code>y' = bx + dy + f</code>.
 * <code>DOMMatrix</code>, <code>SVGMatrix</code> and the matrices of the transformation-matrix package have this form.
 */
export interface AffineMatrix2D {
    /** x' per unit of x */
    a: number;
    /** y' per unit of x */
    b: number;
    /** x' per unit of y */
    c: number;
    /** y' per unit of y */
    d: number;
    /** translation by x, <code>tx</code> of a Matrix */
    e: number;
    /** translation by y, <code>ty</code> of a Matrix */
    f: number;
}

/** DOMMatrix keeps the last row of its 3x3 part in m14, m24, m44; other {a,b,c,d,e,f} objects have none */
type AffineObject = AffineMatrix2D & {m14?: number; m24?: number; m44?: number};

/**
 * Reads the array and object forms of the Matrix constructor
 * @returns a, b, c, d, tx, ty and the three numbers of the last row
 */
function affineParams(matrix: AffineMatrix3x3 | AffineMatrix2D | null): number[] {
    let params: number[];
    if (Array.isArray(matrix)) {
        const m = matrix.length == 3 ? matrix.flat() : [];
        params = [m[0], m[3], m[1], m[4], m[2], m[5], ...m.slice(6)];
    } else {
        const {a, b, c, d, e, f, m14 = 0, m24 = 0, m44 = 1} = (matrix || {}) as AffineObject;
        params = [a, b, c, d, e, f, m14, m24, m44];
    }
    if (
        params.length != 9 ||
        params.some(p => typeof p != 'number') ||
        !(EQ(params[6], 0) && EQ(params[7], 0) && EQ(params[8], 1))
    ) {
        throw Errors.ILLEGAL_PARAMETERS;
    }
    return params;
}

/**
 * Class representing an affine transformation 3x3 matrix:
 * <pre>
 *      [ a  c  tx
 * A =    b  d  ty
 *        0  0  1  ]
 * </pre>
 *
 * @example
 * import {Matrix, Point, Segment} from '@flatten-js/core';
 *
 * // The last call is applied first: scale, then translate
 * const matrix = new Matrix().translate(10, 20).scale(2, 2);
 * const point = new Point(1, 1).transform(matrix);
 * [point.x, point.y]; // => [12, 22]
 * new Segment(0, 0, 3, 4).transform(matrix).length; // => 10
 */
export class Matrix {
    /** Position (0,0) of the matrix: scale by x */
    declare a: number;
    /** Position (1,0) of the matrix */
    declare b: number;
    /** Position (0,1) of the matrix */
    declare c: number;
    /** Position (1,1) of the matrix: scale by y */
    declare d: number;
    /** Translation by x */
    declare tx: number;
    /** Translation by y */
    declare ty: number;

    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'matrix' {
        return 'matrix';
    }

    /**
     * Construct new instance of affine transformation matrix <br/>
     * If parameters omitted, construct identity matrix a = 1, d = 1 <br/>
     * Instead of the six numbers it accepts a 3x3 matrix, as <code>toMatrix3x3()</code> returns it, or an
     * object <code>{a, b, c, d, e, f}</code> such as a <code>DOMMatrix</code>, where <code>e</code> and
     * <code>f</code> are the translation. Throws <code>Errors.ILLEGAL_PARAMETERS</code> if a number is
     * missing or the transformation is not affine (last row other than [0, 0, 1]).
     * @param matrix3x3 - 3x3 affine matrix as an array of rows
     */
    constructor(matrix3x3: AffineMatrix3x3);
    /**
     * Construct a matrix from an object with the six numbers, such as a <code>DOMMatrix</code>
     * @param matrix2D - object with numbers a, b, c, d, e, f
     */
    constructor(matrix2D: AffineMatrix2D);
    /**
     * Construct a matrix from its six numbers; the identity matrix if they are omitted
     * @param a - sx*cos(alpha)
     * @param b - sx*sin(alpha)
     * @param c - -sy*sin(alpha)
     * @param d - sy*cos(alpha)
     * @param tx - translation by x
     * @param ty - translation by y
     */
    constructor(a?: number, b?: number, c?: number, d?: number, tx?: number, ty?: number);
    constructor(a: number | AffineMatrix3x3 | AffineMatrix2D = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0) {
        if (typeof a == 'object') {
            // Read by index: destructuring makes the constructor too big for V8 to inline
            const p = affineParams(a);
            a = p[0];
            b = p[1];
            c = p[2];
            d = p[3];
            tx = p[4];
            ty = p[5];
        }
        this.a = a;
        this.b = b;
        this.c = c;
        this.d = d;
        this.tx = tx;
        this.ty = ty;
    }

    /**
     * Return 3x3 affine transformation matrix
     */
    toMatrix3x3(): AffineMatrix3x3 {
        return [
            [this.a, this.c, this.tx],
            [this.b, this.d, this.ty],
            [0, 0, 1]
        ];
    }

    /**
     * Builds a new Matrix of the same class as this one, passing the arguments to its constructor.
     * Methods that return a matrix build it here, so a subclass gets instances of the subclass back.
     * Methods always call it with <code>(a, b, c, d, tx, ty)</code>.
     * Override it in a subclass whose constructor takes different arguments.
     * @returns new instance of this.constructor
     */
    create(a: number, b: number, c: number, d: number, tx: number, ty: number): this {
        return new (this.constructor as MatrixConstructor<this>)(a, b, c, d, tx, ty);
    }

    /**
     * Return new cloned instance of matrix
     **/
    clone(): this {
        return this.create(this.a, this.b, this.c, this.d, this.tx, this.ty);
    }

    /**
     * Transform vector [x,y] using transformation matrix. <br/>
     * Vector [x,y] is an abstract array[2] of numbers and not a FlattenJS object <br/>
     * The result is also an abstract vector [x',y'] = A * [x,y]:
     * <code>
     * [x'       [ ax + cy + tx
     *  y'   =     bx + dy + ty
     *  1]                    1 ]
     * </code>
     * @param vector - array[2] of numbers
     * @returns transformation result - array[2] of numbers
     */
    transform(vector: readonly [number, number] | readonly number[]): [number, number] {
        return [vector[0] * this.a + vector[1] * this.c + this.tx, vector[0] * this.b + vector[1] * this.d + this.ty];
    }

    /**
     * Returns result of multiplication of this matrix by other matrix
     * @param other_matrix - matrix to multiply by
     */
    multiply(other_matrix: Matrix): this {
        return this.create(
            this.a * other_matrix.a + this.c * other_matrix.b,
            this.b * other_matrix.a + this.d * other_matrix.b,
            this.a * other_matrix.c + this.c * other_matrix.d,
            this.b * other_matrix.c + this.d * other_matrix.d,
            this.a * other_matrix.tx + this.c * other_matrix.ty + this.tx,
            this.b * other_matrix.tx + this.d * other_matrix.ty + this.ty
        );
    }

    /**
     * Return new matrix as a result of multiplication of the current matrix
     * by the matrix(1,0,0,1,tx,ty)
     * @param vector - Translation by vector
     */
    translate(vector: PointLike): this;
    /**
     * Return new matrix as a result of multiplication of the current matrix
     * by the matrix(1,0,0,1,tx,ty)
     * @param tx - translation by x-axis
     * @param ty - translation by y-axis
     */
    translate(tx: number, ty: number): this;
    translate(...args: [PointLike] | [number, number]): this {
        let tx: number, ty: number;
        if (args.length == 1 && !isNaN(args[0].x) && !isNaN(args[0].y)) {
            tx = args[0].x;
            ty = args[0].y;
        } else if (args.length === 2 && typeof args[0] == 'number' && typeof args[1] == 'number') {
            tx = args[0];
            ty = args[1];
        } else {
            throw Errors.ILLEGAL_PARAMETERS;
        }
        return this.multiply(new Matrix(1, 0, 0, 1, tx, ty));
    }

    /**
     * Return new matrix as a result of multiplication of the current matrix
     * by the matrix that defines rotation by given angle (in radians) around
     * center of rotation (centerX,centerY) in counterclockwise direction
     * @param angle - angle in radians
     * @param centerX - center of rotation
     * @param centerY - center of rotation
     */
    rotate(angle: number, centerX = 0.0, centerY = 0.0): this {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        // Same floating-point steps as this.translate(centerX, centerY).multiply(rotation)
        // .translate(-centerX, -centerY), without building the intermediate matrices (P3.15).
        // x * 1 is exactly x, so the terms of the identity part are written without it.
        if (typeof centerX != 'number' || typeof centerY != 'number') throw Errors.ILLEGAL_PARAMETERS;
        const {a, b, c, d} = this;
        const a1 = a + c * 0,
            b1 = b + d * 0,
            c1 = a * 0 + c,
            d1 = b * 0 + d;
        const a2 = a1 * cos + c1 * sin,
            b2 = b1 * cos + d1 * sin,
            c2 = a1 * -sin + c1 * cos,
            d2 = b1 * -sin + d1 * cos;
        return this.create(
            a2 + c2 * 0,
            b2 + d2 * 0,
            a2 * 0 + c2,
            b2 * 0 + d2,
            a2 * -centerX + c2 * -centerY + (a1 * 0 + c1 * 0 + (a * centerX + c * centerY + this.tx)),
            b2 * -centerX + d2 * -centerY + (b1 * 0 + d1 * 0 + (b * centerX + d * centerY + this.ty))
        );
    }

    /**
     * Return new matrix as a result of multiplication of the current matrix
     * by the matrix (sx,0,0,sy,0,0) that defines scaling
     * @param sx
     * @param sy
     */
    scale(sx: number, sy: number): this {
        return this.multiply(new Matrix(sx, 0, 0, sy, 0, 0));
    }

    /**
     * Returns the cofactor matrix of the 2x2 linear part [a c; b d] of this matrix: [d -b; -c a].
     * Translation is dropped, so the result has tx = ty = 0.
     * Applied to the normal vector of a line, it gives the normal of the transformed line
     * (perpendicular of the transformed tangent), which is correct for rotations, shears,
     * non-uniform scales and reflections. Applying the matrix itself to a normal is not.
     */
    cofactor(): this {
        return this.create(this.d, -this.c, -this.b, this.a, 0, 0);
    }

    /**
     * Returns true if two matrix are equal parameter by parameter
     * @param matrix - other matrix
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns true if equal, false otherwise
     */
    equalTo(matrix: Matrix, options?: ToleranceOptions): boolean {
        if (!EQ(this.tx, matrix.tx, options)) return false;
        if (!EQ(this.ty, matrix.ty, options)) return false;
        if (!EQ(this.a, matrix.a, options)) return false;
        if (!EQ(this.b, matrix.b, options)) return false;
        if (!EQ(this.c, matrix.c, options)) return false;
        if (!EQ(this.d, matrix.d, options)) return false;
        return true;
    }
}

/** Constructor of a Matrix subclass, as create() calls it */
type MatrixConstructor<T> = new (a: number, b: number, c: number, d: number, tx: number, ty: number) => T;

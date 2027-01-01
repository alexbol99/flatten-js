/**
 * Created by Alex Bol on 2/19/2017.
 */

import {Matrix} from './matrix';
import {Errors} from '../utils/errors';
import {KIND} from '../utils/kind';
import {EQ, EQ_0} from '../utils/utils';
import {isPoint} from '../utils/kind';
import {reject1xShapes} from '../utils/legacy';
import type {Point} from '../shapes/point';
import type {Segment} from '../shapes/segment';
import type {PointLike, ToleranceOptions} from '../types';

/** Result of <code>Vector.toJSON()</code> */
export interface VectorJSON {
    /** x-coordinate */
    x: number;
    /** y-coordinate */
    y: number;
    /** Name of the type */
    name: 'vector';
    [key: string]: unknown;
}

/**
 * Class representing a vector: a direction and a length, with no position. <br/>
 * Vector is a math class, not a shape: it has no <code>translate()</code>, no <code>box</code> and no
 * <code>svg()</code>, {@link Vector#transform} applies only the linear part of the matrix (translation
 * does not move a vector), and shape methods such as <code>distanceTo()</code> or <code>intersect()</code>
 * reject a Vector argument with <code>Errors.UNSUPPORTED_SHAPE_TYPE</code>.
 *
 * @example
 * import {Point, Vector} from '@flatten-js/core';
 *
 * const v = new Vector(new Point(1, 1), new Point(4, 5));
 * v.length; // => 5
 * v.dot(new Vector(1, 0)); // => 3
 * v.rotate90CCW().x; // => -4
 */
export class Vector {
    /** x-coordinate of a vector (float number) */
    declare x: number;
    /** y-coordinate of a vector (float number) */
    declare y: number;

    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'vector' {
        return 'vector';
    }

    /**
     * Vector may be constructed by two points, or by two float numbers,
     * or by array of two numbers or by segment
     */
    constructor(x?: number, y?: number);
    constructor(arr: [number, number]);
    constructor(ps: Point, pe: Point);
    constructor(v: Vector);
    constructor(segment: Segment);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        this.x = 0;
        this.y = 0;

        /* return zero vector */
        if (args.length === 0) {
            return;
        }

        if (args.length === 1 && args[0] instanceof Array && args[0].length === 2) {
            const arr = args[0];
            if (typeof arr[0] == 'number' && typeof arr[1] == 'number') {
                this.x = arr[0];
                this.y = arr[1];
                return;
            }
        }

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Vector).name === 'vector') {
            const {x, y} = args[0] as Vector;
            this.x = x;
            this.y = y;
            return;
        }

        if (args.length === 1 && args[0] instanceof Object && (args[0] as Segment).name === 'segment') {
            const {start, end} = args[0] as Segment;
            this.x = end.x - start.x;
            this.y = end.y - start.y;
            return;
        }

        if (args.length === 2) {
            const a1 = args[0];
            const a2 = args[1];

            if (typeof a1 == 'number' && typeof a2 == 'number') {
                this.x = a1;
                this.y = a2;
                return;
            }

            if (isPoint(a1) && isPoint(a2)) {
                this.x = a2.x - a1.x;
                this.y = a2.y - a1.y;
                return;
            }
        }

        reject1xShapes(...args);
        throw Errors.ILLEGAL_PARAMETERS;
    }

    /**
     * Builds a new Vector of the same class as this one. Every method that returns a Vector builds it
     * here, so a subclass gets instances of the subclass back. Methods always call it with
     * <code>(x, y)</code>; override it in a subclass whose constructor takes other arguments.
     */
    create(x: number, y: number): this {
        return new (this.constructor as VectorConstructor<this>)(x, y);
    }

    /**
     * Method clone returns new instance of Vector
     */
    clone(): this {
        return this.create(this.x, this.y);
    }

    /**
     * Slope of the vector in radians from 0 to 2PI
     */
    get slope(): number {
        let angle = Math.atan2(this.y, this.x);
        if (angle < 0) angle = 2 * Math.PI + angle;
        return angle;
    }

    /**
     * Length of vector
     */
    get length(): number {
        return Math.sqrt(this.dot(this));
    }

    /**
     * Returns true if the vector is zero length
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isZeroLength(options?: ToleranceOptions): boolean {
        return EQ_0(this.length, options);
    }

    /**
     * Returns true if vectors are equal up to the tolerance, see {@link Utils.setTolerance}
     * @param v
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    equalTo(v: Vector, options?: ToleranceOptions): boolean {
        return EQ(this.x, v.x, options) && EQ(this.y, v.y, options);
    }

    /**
     * Returns new vector multiplied by scalar
     * @param scalar
     */
    multiply(scalar: number): this {
        return this.create(scalar * this.x, scalar * this.y);
    }

    /**
     * Returns scalar product (dot product) of two vectors <br/>
     * <code>dot_product = (this * v)</code>
     * @param v Other vector
     */
    dot(v: PointLike): number {
        return this.x * v.x + this.y * v.y;
    }

    /**
     * Returns vector product (cross product) of two vectors <br/>
     * <code>cross_product = (this x v)</code>
     * @param v Other vector
     */
    cross(v: PointLike): number {
        return this.x * v.y - this.y * v.x;
    }

    /**
     * Returns unit vector.<br/>
     * Throws an error only if the length is exactly zero. A vector shorter than the tolerance still has
     * a direction, so it is normalized (1.x threw "Zero division" for it).
     * @throws {Errors.ZERO_DIVISION}
     */
    normalize(): this {
        const length = this.length;
        if (length === 0) {
            throw Errors.ZERO_DIVISION;
        }
        return this.create(this.x / length, this.y / length);
    }

    /**
     * Returns new vector rotated by given angle around the origin,
     * positive angle defines rotation in counterclockwise direction,
     * negative - in clockwise direction. <br/>
     * A vector has no position, so there is no center of rotation (since 2.0).
     * @param angle - Angle in radians
     */
    rotate(angle: number): this {
        return this.transform(new Matrix().rotate(angle));
    }

    /**
     * Return new vector with coordinates multiplied by scaling factors
     * @param sx - x-axis scaling factor
     * @param sy - y-axis scaling factor
     */
    scale(sx: number, sy: number): this {
        return this.create(sx * this.x, sy * this.y);
    }

    /**
     * Return new vector transformed by the linear part (a,b,c,d) of the affine transformation matrix m.
     * Translation (tx,ty) is ignored: translating does not change a vector (since 2.0;
     * in 1.x it was added to x and y).
     * @param m - affine transformation matrix (a,b,c,d,tx,ty)
     */
    transform(m: Matrix): this {
        return this.create(this.x * m.a + this.y * m.c, this.x * m.b + this.y * m.d);
    }

    /**
     * Returns vector rotated 90 degrees counterclockwise
     */
    rotate90CCW(): this {
        return this.create(-this.y, this.x);
    }

    /**
     * Returns vector rotated 90 degrees clockwise
     */
    rotate90CW(): this {
        return this.create(this.y, -this.x);
    }

    /**
     * Return inverted vector
     */
    invert(): this {
        return this.create(-this.x, -this.y);
    }

    /**
     * Return result of addition of other vector to this vector as a new vector
     * @param v Other vector
     */
    add(v: PointLike): this {
        return this.create(this.x + v.x, this.y + v.y);
    }

    /**
     * Return result of subtraction of other vector from current vector as a new vector
     * @param v Another vector
     */
    subtract(v: PointLike): this {
        return this.create(this.x - v.x, this.y - v.y);
    }

    /**
     * Return angle between this vector and other vector. <br/>
     * Angle is measured from 0 to 2*PI in the counterclockwise direction
     * from current vector to  another.
     * @param v Another vector
     */
    angleTo(v: Vector): number {
        const norm1 = this.normalize();
        const norm2 = v.normalize();
        let angle = Math.atan2(norm1.cross(norm2), norm1.dot(norm2));
        if (angle < 0) angle += 2 * Math.PI;
        return angle;
    }

    /**
     * Return vector projection of the current vector on another vector
     * @param v Another vector
     */
    projectionOn(v: Vector): this {
        const n = v.normalize();
        const d = this.dot(n);
        return this.create(d * n.x, d * n.y);
    }

    /** Name of the type, <code>"vector"</code> */
    get name(): 'vector' {
        return 'vector';
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     */
    toJSON(): VectorJSON {
        // Own fields and the name, as Shape.toJSON() builds it (a subclass keeps its extra fields)
        return Object.assign({}, this, {name: this.name}) as unknown as VectorJSON;
    }
}

/** Constructor of a Vector subclass, as create() calls it */
type VectorConstructor<T> = new (x: number, y: number) => T;

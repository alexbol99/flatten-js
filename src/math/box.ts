/**
 * Created by Alex Bol on 3/7/2017.
 */
import {convertToString} from '../utils/attributes';
import type {SVGAttributes} from '../utils/attributes';
import {Errors} from '../utils/errors';
import {KIND, kindOf} from '../utils/kind';
import {reject1xShapes} from '../utils/legacy';
import {getTolerance} from '../utils/utils';
import type {Matrix} from './matrix';
import type {PointLike} from '../types';
import type {IntervalLike} from '@flatten-js/interval-tree';

/**
 * "Less than" between two corners, as <code>Point.lessThan</code>: by y first, then by x,
 * with the library tolerance.
 * @private
 */
function cornerLessThan(pt1: PointLike, pt2: PointLike): boolean {
    // The hot path of every index search: the tolerance is read once, without the options of LT and EQ
    const tolerance = getTolerance();
    const dy = pt1.y - pt2.y;
    return dy < -tolerance || (dy > -tolerance && dy < tolerance && pt1.x - pt2.x < -tolerance);
}

/**
 * Equality of two corners, as <code>Point.equalTo</code>, with the library tolerance.
 * @private
 */
function cornerEqualTo(pt1: PointLike, pt2: PointLike): boolean {
    const tolerance = getTolerance();
    const dx = pt1.x - pt2.x;
    const dy = pt1.y - pt2.y;
    return dx < tolerance && dx > -tolerance && dy < tolerance && dy > -tolerance;
}

const inRange = (v: number, min: number, max: number): boolean => v >= min && v <= max;

/**
 * Class Box represents an axis-aligned bounding box: the <code>box</code> of every shape,
 * and the key of the interval tree in <code>PlanarSet</code>. <br/>
 * Box is not a shape and depends on no other class. To draw, transform, intersect or measure
 * an axis-aligned rectangle as a shape, use {@link Rect}.
 * <br/>
 * A box built with no arguments is empty: <code>xmin = ymin = +Infinity</code> and
 * <code>xmax = ymax = -Infinity</code>, so merging it with any box gives that box, and
 * <code>isEmpty</code> is true. (In 1.x its coordinates were <code>undefined</code>.)
 *
 * @example
 * import {Box, Segment} from '@flatten-js/core';
 *
 * const box = new Segment(0, 0, 4, 3).box;
 * box.width; // => 4
 * box.merge(new Box(10, 10, 20, 20)).ymax; // => 20
 * box.intersect(new Box(4, 3, 5, 5)); // => true
 */
export class Box implements IntervalLike<PointLike> {
    /** Minimal x coordinate */
    declare xmin: number;
    /** Minimal y coordinate */
    declare ymin: number;
    /** Maximal x coordinate */
    declare xmax: number;
    /** Maximal y coordinate */
    declare ymax: number;

    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'box' {
        return 'box';
    }

    /**
     *
     * @param xmin - minimal x coordinate
     * @param ymin - minimal y coordinate
     * @param xmax - maximal x coordinate
     * @param ymax - maximal y coordinate
     */
    // The defaults make an empty box. Default values also keep Box.length at 0, as in 1.x.
    constructor(xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity) {
        this.xmin = xmin;
        this.ymin = ymin;
        this.xmax = xmax;
        this.ymax = ymax;
    }

    /**
     * True if the box is empty: it contains no point (<code>xmin > xmax</code> or <code>ymin > ymax</code>).
     * <code>new Box()</code> is empty.
     */
    get isEmpty(): boolean {
        return this.xmin > this.xmax || this.ymin > this.ymax;
    }

    /**
     * Builds a new Box of the same class as this one, passing the arguments to its constructor.
     * Methods that return a box build it here, so a subclass gets instances of the subclass back.
     * Methods call it with <code>(xmin, ymin, xmax, ymax)</code>, or with no arguments for an empty box.
     * Override it in a subclass whose constructor takes different arguments.
     * @returns new instance of this.constructor
     */
    create(xmin?: number, ymin?: number, xmax?: number, ymax?: number): this {
        return new (this.constructor as BoxConstructor<this>)(xmin, ymin, xmax, ymax);
    }

    /**
     * Return new cloned instance of box
     */
    clone(): this {
        return this.create(this.xmin, this.ymin, this.xmax, this.ymax);
    }

    /**
     * Lower left corner, as a plain <code>{x, y}</code> object. Needed for the interval tree interface
     */
    get low(): PointLike {
        return {x: this.xmin, y: this.ymin};
    }

    /**
     * Upper right corner, as a plain <code>{x, y}</code> object. Needed for the interval tree interface
     */
    get high(): PointLike {
        return {x: this.xmax, y: this.ymax};
    }

    /**
     * Property max returns the box itself !
     */
    get max(): this {
        return this.clone();
    }

    /**
     * Center of the box, as a plain <code>{x, y}</code> object (not a Point: Box depends on no shape class)
     */
    get center(): PointLike {
        return {x: (this.xmin + this.xmax) / 2, y: (this.ymin + this.ymax) / 2};
    }

    /**
     * Return the width of the box, 0 for an empty box
     */
    get width(): number {
        if (this.isEmpty) return 0;
        return Math.abs(this.xmax - this.xmin);
    }

    /**
     * Return the height of the box, 0 for an empty box
     */
    get height(): number {
        if (this.isEmpty) return 0;
        return Math.abs(this.ymax - this.ymin);
    }

    /**
     * Return the box itself (a copy), so that a box may be added to a <code>PlanarSet</code> like a shape
     */
    get box(): this {
        return this.clone();
    }

    /**
     * Returns true if not intersected with other box
     * @param other_box - other box to test
     */
    not_intersect(other_box: Box): boolean {
        return (
            this.xmax < other_box.xmin ||
            this.xmin > other_box.xmax ||
            this.ymax < other_box.ymin ||
            this.ymin > other_box.ymax
        );
    }

    /**
     * Returns true if intersected with other box
     * @param other_box - Query box
     */
    intersect(other_box: Box): boolean {
        return !this.not_intersect(other_box);
    }

    /**
     * Returns new box merged with other box
     * @param other_box - Other box to merge with
     */
    merge(other_box: Box): this {
        return this.create(
            Math.min(this.xmin, other_box.xmin),
            Math.min(this.ymin, other_box.ymin),
            Math.max(this.xmax, other_box.xmax),
            Math.max(this.ymax, other_box.ymax)
        );
    }

    /**
     * Defines predicate "less than" between two boxes. Need for interval index
     * @param other_box - other box
     * @returns true if this box less than other box, false otherwise
     */
    less_than(other_box: Box): boolean {
        const low = this.low;
        const other_low = other_box.low;
        if (cornerLessThan(low, other_low)) return true;
        if (cornerEqualTo(low, other_low) && cornerLessThan(this.high, other_box.high)) return true;
        return false;
    }

    /**
     * Returns true if this box is equal to other box, false otherwise
     * @param other_box - query box
     */
    equal_to(other_box: Box): boolean {
        return cornerEqualTo(this.low, other_box.low) && cornerEqualTo(this.high, other_box.high);
    }

    /** Returns a copy of the box. Needed for the interval tree interface */
    output(): this {
        return this.clone();
    }

    /**
     * "Less than" between two corners (<code>low</code> or <code>high</code> values). Need for interval index
     * @param pt1
     * @param pt2
     */
    comparable_less_than(pt1: PointLike, pt2: PointLike): boolean {
        return cornerLessThan(pt1, pt2);
    }

    /**
     * Set new values to the box object
     * @param xmin - mininal x coordinate
     * @param ymin - minimal y coordinate
     * @param xmax - maximal x coordinate
     * @param ymax - maximal y coordinate
     */
    set(xmin: number, ymin: number, xmax: number, ymax: number): void {
        this.xmin = xmin;
        this.ymin = ymin;
        this.xmax = xmax;
        this.ymax = ymax;
    }

    /**
     * Return new extended box
     * @param extension - positive number, how much to extend the box
     */
    extend(extension: number): this {
        if (extension <= 0) return this.clone();
        return this.create(this.xmin - extension, this.ymin - extension, this.xmax + extension, this.ymax + extension);
    }

    /**
     * Return true if this box contains the other box or the point: no corner of the other box, or not
     * the point, lies outside this box. The boundary belongs to the box
     * @param other - query box, or a point as any object with numeric <code>x</code> and <code>y</code>
     * @throws {Error} UNSUPPORTED_SHAPE_TYPE for any other value. To test a shape, use {@link Rect#contains}
     */
    contains(other: Box | PointLike): boolean {
        const kind = kindOf(other);
        // The compat Box is branded 'rect', so it is recognized by its name
        if (kind === 'box' || (other as Box | null)?.name === 'box') {
            const {xmin, ymin, xmax, ymax} = other as Box;
            return (
                inRange(xmin, this.xmin, this.xmax) &&
                inRange(xmax, this.xmin, this.xmax) &&
                inRange(ymin, this.ymin, this.ymax) &&
                inRange(ymax, this.ymin, this.ymax)
            );
        }
        // A Rect has x and y too, but it is not a point
        if (kind !== 'rect') {
            const {x, y} = (other ?? {}) as PointLike;
            if (typeof x === 'number' && typeof y === 'number') {
                return inRange(x, this.xmin, this.xmax) && inRange(y, this.ymin, this.ymax);
            }
        }
        reject1xShapes(other);
        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Return new box transformed using affine transformation matrix
     * New box is a bounding box of transformed corner points
     * @param [m] - affine transformation matrix, identity if omitted
     */
    transform(m: Matrix | undefined = undefined): this {
        if (this.isEmpty) return this.clone();
        const corners = [
            [this.xmin, this.ymin],
            [this.xmax, this.ymin],
            [this.xmax, this.ymax],
            [this.xmin, this.ymax]
        ];
        let new_box = this.create();
        for (const corner of corners) {
            const [x, y] = m ? m.transform(corner) : corner;
            new_box = new_box.merge(new Box(x, y, x, y));
        }
        return new_box;
    }

    /** Name of the type, <code>"box"</code> */
    get name(): 'box' {
        return 'box';
    }

    /**
     * Return object with box coordinates and name, like 1.x <code>Shape.toJSON()</code>
     */
    toJSON(): {
        /** Minimal x coordinate */
        xmin: number;
        /** Minimal y coordinate */
        ymin: number;
        /** Maximal x coordinate */
        xmax: number;
        /** Maximal y coordinate */
        ymax: number;
        /** Name of the type */
        name: 'box';
    } {
        return Object.assign({}, this, {name: this.name});
    }

    /**
     * Return string to draw box in svg
     * @param attrs - an object with attributes of svg rectangle element
     */
    svg(attrs: SVGAttributes = {}): string {
        const width = this.xmax - this.xmin;
        const height = this.ymax - this.ymin;
        return `\n<rect x="${this.xmin}" y="${this.ymin}" width="${width}" height="${height}"
                ${convertToString({fill: 'none', ...attrs})} />`;
    }
}

/** Constructor of a Box subclass, as create() calls it */
type BoxConstructor<T> = new (xmin?: number, ymin?: number, xmax?: number, ymax?: number) => T;

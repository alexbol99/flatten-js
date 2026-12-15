/**
 * Created by Alex Bol on 3/7/2017.
 */
'use strict';

import {convertToString} from '../utils/attributes';
import {KIND} from '../utils/kind';
import {EQ, LT} from '../utils/utils';

/**
 * "Less than" between two corners, as <code>Point.lessThan</code>: by y first, then by x,
 * with the library tolerance.
 * @param {{x: number, y: number}} pt1
 * @param {{x: number, y: number}} pt2
 * @returns {boolean}
 * @private
 */
function cornerLessThan(pt1, pt2) {
    if (LT(pt1.y, pt2.y)) return true;
    if (EQ(pt1.y, pt2.y) && LT(pt1.x, pt2.x)) return true;
    return false;
}

/**
 * Equality of two corners, as <code>Point.equalTo</code>, with the library tolerance.
 * @param {{x: number, y: number}} pt1
 * @param {{x: number, y: number}} pt2
 * @returns {boolean}
 * @private
 */
function cornerEqualTo(pt1, pt2) {
    return EQ(pt1.x, pt2.x) && EQ(pt1.y, pt2.y);
}

const inRange = (v, min, max) => v >= min && v <= max;

/**
 * Class Box represents an axis-aligned bounding box: the <code>box</code> of every shape,
 * and the key of the interval tree in <code>PlanarSet</code>. <br/>
 * Box is not a shape and depends on no other class. To draw, transform, intersect or measure
 * an axis-aligned rectangle as a shape, use {@link Rect}.
 * @type {Box}
 */
export class Box {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'box';
    }

    /**
     *
     * @param {number} xmin - minimal x coordinate
     * @param {number} ymin - minimal y coordinate
     * @param {number} xmax - maximal x coordinate
     * @param {number} ymax - maximal y coordinate
     */
    constructor(xmin = undefined, ymin = undefined, xmax = undefined, ymax = undefined) {
        /**
         * Minimal x coordinate
         * @type {number}
         */
        this.xmin = xmin;
        /**
         * Minimal y coordinate
         * @type {number}
         */
        this.ymin = ymin;
        /**
         * Maximal x coordinate
         * @type {number}
         */
        this.xmax = xmax;
        /**
         * Maximal y coordinate
         * @type {number}
         */
        this.ymax = ymax;
    }

    /**
     * Builds a new Box of the same class as this one, passing the arguments to its constructor.
     * Methods that return a box build it here, so a subclass gets instances of the subclass back.
     * Methods call it with <code>(xmin, ymin, xmax, ymax)</code>, or with no arguments for an empty box.
     * Override it in a subclass whose constructor takes different arguments.
     * @protected
     * @returns {Box} new instance of this.constructor
     */
    create(xmin, ymin, xmax, ymax) {
        return new this.constructor(xmin, ymin, xmax, ymax);
    }

    /**
     * Return new cloned instance of box
     * @returns {Box}
     */
    clone() {
        return this.create(this.xmin, this.ymin, this.xmax, this.ymax);
    }

    /**
     * Lower left corner, as a plain <code>{x, y}</code> object. Needed for the interval tree interface
     * @returns {{x: number, y: number}}
     */
    get low() {
        return {x: this.xmin, y: this.ymin};
    }

    /**
     * Upper right corner, as a plain <code>{x, y}</code> object. Needed for the interval tree interface
     * @returns {{x: number, y: number}}
     */
    get high() {
        return {x: this.xmax, y: this.ymax};
    }

    /**
     * Property max returns the box itself !
     * @returns {Box}
     */
    get max() {
        return this.clone();
    }

    /**
     * Center of the box, as a plain <code>{x, y}</code> object (not a Point: Box depends on no shape class)
     * @returns {{x: number, y: number}}
     */
    get center() {
        return {x: (this.xmin + this.xmax) / 2, y: (this.ymin + this.ymax) / 2};
    }

    /**
     * Return the width of the box
     * @returns {number}
     */
    get width() {
        return Math.abs(this.xmax - this.xmin);
    }

    /**
     * Return the height of the box
     * @returns {number}
     */
    get height() {
        return Math.abs(this.ymax - this.ymin);
    }

    /**
     * Return the box itself (a copy), so that a box may be added to a <code>PlanarSet</code> like a shape
     * @returns {Box}
     */
    get box() {
        return this.clone();
    }

    /**
     * Returns true if not intersected with other box
     * @param {Box} other_box - other box to test
     * @returns {boolean}
     */
    not_intersect(other_box) {
        return (
            this.xmax < other_box.xmin ||
            this.xmin > other_box.xmax ||
            this.ymax < other_box.ymin ||
            this.ymin > other_box.ymax
        );
    }

    /**
     * Returns true if intersected with other box
     * @param {Box} other_box - Query box
     * @returns {boolean}
     */
    intersect(other_box) {
        return !this.not_intersect(other_box);
    }

    /**
     * Returns new box merged with other box
     * @param {Box} other_box - Other box to merge with
     * @returns {Box}
     */
    merge(other_box) {
        return this.create(
            this.xmin === undefined ? other_box.xmin : Math.min(this.xmin, other_box.xmin),
            this.ymin === undefined ? other_box.ymin : Math.min(this.ymin, other_box.ymin),
            this.xmax === undefined ? other_box.xmax : Math.max(this.xmax, other_box.xmax),
            this.ymax === undefined ? other_box.ymax : Math.max(this.ymax, other_box.ymax)
        );
    }

    /**
     * Defines predicate "less than" between two boxes. Need for interval index
     * @param {Box} other_box - other box
     * @returns {boolean} - true if this box less than other box, false otherwise
     */
    less_than(other_box) {
        const low = this.low;
        const other_low = other_box.low;
        if (cornerLessThan(low, other_low)) return true;
        if (cornerEqualTo(low, other_low) && cornerLessThan(this.high, other_box.high)) return true;
        return false;
    }

    /**
     * Returns true if this box is equal to other box, false otherwise
     * @param {Box} other_box - query box
     * @returns {boolean}
     */
    equal_to(other_box) {
        return cornerEqualTo(this.low, other_box.low) && cornerEqualTo(this.high, other_box.high);
    }

    output() {
        return this.clone();
    }

    /**
     * "Less than" between two corners (<code>low</code> or <code>high</code> values). Need for interval index
     * @param {{x: number, y: number}} pt1
     * @param {{x: number, y: number}} pt2
     * @returns {boolean}
     */
    comparable_less_than(pt1, pt2) {
        return cornerLessThan(pt1, pt2);
    }

    /**
     * Set new values to the box object
     * @param {number} xmin - mininal x coordinate
     * @param {number} ymin - minimal y coordinate
     * @param {number} xmax - maximal x coordinate
     * @param {number} ymax - maximal y coordinate
     */
    set(xmin, ymin, xmax, ymax) {
        this.xmin = xmin;
        this.ymin = ymin;
        this.xmax = xmax;
        this.ymax = ymax;
    }

    /**
     * Return new extended box
     * @param {number} extension - positive number, how much to extend the box
     * @returns {Box}
     */
    extend(extension) {
        if (extension <= 0) return this.clone();
        return this.create(this.xmin - extension, this.ymin - extension, this.xmax + extension, this.ymax + extension);
    }

    /**
     * Return true if this box contains the other box: no corner of the other box lies outside this box
     * @param {Box} other_box - query box
     * @returns {boolean}
     */
    contains(other_box) {
        return (
            inRange(other_box.xmin, this.xmin, this.xmax) &&
            inRange(other_box.xmax, this.xmin, this.xmax) &&
            inRange(other_box.ymin, this.ymin, this.ymax) &&
            inRange(other_box.ymax, this.ymin, this.ymax)
        );
    }

    /**
     * Return new box transformed using affine transformation matrix
     * New box is a bounding box of transformed corner points
     * @param {Matrix} [m] - affine transformation matrix, identity if omitted
     * @returns {Box}
     */
    transform(m = undefined) {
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

    get name() {
        return 'box';
    }

    /**
     * Return object with box coordinates and name, like 1.x <code>Shape.toJSON()</code>
     * @returns {{xmin: number, ymin: number, xmax: number, ymax: number, name: string}}
     */
    toJSON() {
        return Object.assign({}, this, {name: this.name});
    }

    /**
     * Return string to draw box in svg
     * @param {Object} attrs - an object with attributes of svg rectangle element
     * @returns {string}
     */
    svg(attrs = {}) {
        const width = this.xmax - this.xmin;
        const height = this.ymax - this.ymin;
        return `\n<rect x="${this.xmin}" y="${this.ymin}" width="${width}" height="${height}"
                ${convertToString({fill: 'none', ...attrs})} />`;
    }
}

import {Matrix} from './matrix';
import {Errors} from '../utils/errors';

/**
 * Base class representing shape
 * Implement common methods of affine transformations
 */
export class Shape {
    get name() {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    get box() {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    clone() {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    /**
     * Hook for results of another class than this one. Every method that returns such a shape
     * (intersection points, the shortest segment of distanceTo(), toArc(), middle(), split pieces
     * of another class...) passes each one through this method. The default returns it unchanged.
     * Override it in a subclass to return your own classes, typically with one shared function
     * for a whole family of subclasses:
     * <pre>
     * const toMyShape = s => {
     *     if (s instanceof Point) return s instanceof MyPoint ? s : new MyPoint(s);
     *     if (s instanceof Segment) return s instanceof MySegment ? s : new MySegment(s);
     *     return s;
     * };
     * class MyCircle extends Circle { adopt(shape) { return toMyShape(shape); } }
     * </pre>
     * The receiver's adopt() applies. When the receiver hands a pair to a higher-ranked argument
     * (segment.intersect(polygon) asks the polygon), the argument's adopt() applies first.
     * Results of this object's own class are built by create(), not passed here. Getters
     * (start, end, center, box, vertices) and edges and faces of polygons are not passed here.
     * @protected
     * @param {Object} shape - result built by the library
     * @returns {Object} the shape to return to the caller
     */
    adopt(shape) {
        return shape;
    }

    /**
     * Builds a new shape of the same class as this one, passing the arguments to its constructor.
     * Every method that returns a shape of the receiver's class builds it here, so a subclass gets
     * instances of the subclass back from clone(), translate(), rotate(), split() and so on. <br/>
     * Override it in a subclass whose constructor takes different arguments, or that carries
     * extra data the copy should keep. <br/>
     * Methods always call it with the same arguments for a given class:
     * Point and Vector <code>(x, y)</code> numbers, Segment <code>(start, end)</code> points,
     * Line and Ray <code>(pt, norm)</code>, Circle <code>(pc, r)</code>,
     * Arc <code>(pc, r, startAngle, endAngle, counterClockwise)</code>,
     * Rect <code>(x, y, width, height)</code> numbers. Each of these classes declares its own
     * fixed-arity create(), so each class keeps its own (monomorphic) construct site.
     * @protected
     * @param {...*} args - arguments of the base class constructor
     * @returns {Shape} new instance of this.constructor
     */
    create(...args) {
        return new this.constructor(...args);
    }

    /**
     * Returns new shape translated by given vector.
     * Translation vector may be also defined by a pair of numbers.
     * @param {Vector | (number, number) } args - Translation vector
     * or tuple of numbers
     * @returns {Shape}
     */
    translate(...args) {
        return this.transform(new Matrix().translate(...args));
    }

    /**
     * Returns new shape rotated by given angle around given center point.
     * If center point is omitted, rotates around zero point (0,0).
     * Positive value of angle defines rotation in counterclockwise direction,
     * negative angle defines rotation in clockwise direction
     * @param {number} angle - angle in radians
     * @param {Point} [center=(0,0)] center
     * @returns {Shape}
     */
    rotate(angle, center = {x: 0, y: 0}) {
        return this.transform(new Matrix().rotate(angle, center.x, center.y));
    }

    /**
     * Return new shape with coordinates multiplied by scaling factor
     * @param {number} sx - x-axis scaling factor
     * @param {number} sy - y-axis scaling factor
     * @returns {Shape}
     */
    scale(sx, sy) {
        return this.transform(new Matrix().scale(sx, sy));
    }

    transform(...args) {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     * @returns {Object}
     */
    toJSON() {
        return Object.assign({}, this, {name: this.name});
    }

    svg(attrs = {}) {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }
}

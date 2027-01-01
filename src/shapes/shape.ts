import {Matrix} from '../math/matrix';
import type {Box} from '../math/box';
import {Errors} from '../utils/errors';
import type {PointLike} from '../types';

/** Constructor of a Shape subclass, as the generic create() calls it */
type ShapeConstructor<T> = new (...args: unknown[]) => T;

/** Result of <code>Shape.toJSON()</code>: the own fields of the shape, and its name */
export interface ShapeJSON {
    /** Name of the shape type */
    name: string;
    [key: string]: unknown;
}

/**
 * Base class representing shape
 * Implement common methods of affine transformations.
 * Abstract: only its subclasses are instantiated. The methods a subclass must provide
 * (name, box, clone, transform, svg) throw here, as in 1.x, so JavaScript subclasses keep working.
 */
export abstract class Shape {
    /** Name of the shape type in lower case, for example <code>"segment"</code>. <code>toJSON()</code> writes it */
    get name(): string {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    /** Bounding box of the shape */
    get box(): Box {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    /** Returns a copy of the shape */
    clone(): this {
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
     * @param shape - result built by the library
     * @returns the shape to return to the caller
     */
    adopt<T>(shape: T): T {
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
     * @param args - arguments of the base class constructor
     * @returns new instance of this.constructor
     */
    create(...args: unknown[]): this {
        return new (this.constructor as ShapeConstructor<this>)(...args);
    }

    /**
     * Returns new shape translated by given vector.
     * Translation vector may be also defined by a pair of numbers.
     * @param args - Translation vector or tuple of numbers
     */
    translate(...args: [PointLike] | [number, number]): this {
        // Cast: TypeScript cannot spread a union of tuples into a rest parameter typed with the same union
        return this.transform(new Matrix().translate(...(args as [number, number])));
    }

    /**
     * Returns new shape rotated by given angle around given center point.
     * If center point is omitted, rotates around zero point (0,0).
     * Positive value of angle defines rotation in counterclockwise direction,
     * negative angle defines rotation in clockwise direction
     * @param angle - angle in radians
     * @param [center=(0,0)] center
     */
    rotate(angle: number, center: PointLike = {x: 0, y: 0}): this {
        return this.transform(new Matrix().rotate(angle, center.x, center.y));
    }

    /**
     * Return new shape with coordinates multiplied by scaling factor
     * @param sx - x-axis scaling factor
     * @param sy - y-axis scaling factor
     */
    scale(sx: number, sy: number): this {
        return this.transform(new Matrix().scale(sx, sy));
    }

    /**
     * Returns a new shape transformed by an affine transformation matrix
     * @param args - the {@link Matrix}
     */
    // Rest parameter, not (m: Matrix): keeps Shape.prototype.transform.length at 0, as in 1.x
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    transform(...args: unknown[]): this {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     */
    toJSON(): ShapeJSON {
        // Own fields of the shape, plus its name
        return Object.assign({}, this, {name: this.name}) as unknown as ShapeJSON;
    }

    /**
     * Returns a string that draws the shape as an SVG element
     * @param attrs - attributes of the element, see {@link SVGAttributes}; Line and Ray take a box first
     */
    // Parameter typed unknown: Line and Ray take (box, attrs), the other shapes (attrs)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    svg(attrs: unknown = {}): string {
        throw Errors.CANNOT_INVOKE_ABSTRACT_METHOD;
    }
}

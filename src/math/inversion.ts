import {Circle} from '../shapes/circle';
import {Line} from '../shapes/line';
import {Point} from '../shapes/point';
import {Vector} from './vector';
import * as Utils from '../utils/utils';
import {isCircle, isLine, isPoint, kindOf} from '../utils/kind';
import {Errors} from '../utils/errors';
import {reject1xShapes} from '../utils/legacy';
import type {ToleranceOptions} from '../types';

/**
 * Class Inversion represent operator of inversion in circle
 * Inversion is a transformation of the Euclidean plane that maps generalized circles
 * (where line is considered as a circle with infinite radius) into generalized circles
 * See also https://en.wikipedia.org/wiki/Inversive_geometry and
 * http://mathworld.wolfram.com/Inversion.html <br/>
 */
export class Inversion {
    /** Inversion circle */
    declare circle: Circle;

    /**
     * Inversion constructor
     * @param inversion_circle inversion circle
     */
    constructor(inversion_circle: Circle) {
        this.circle = inversion_circle;
    }

    get inversion_circle(): Circle {
        return this.circle;
    }

    static inversePoint(inversion_circle: Circle, point: Point, options?: ToleranceOptions): Point {
        const v = new Vector(inversion_circle.pc, point);
        const k2 = inversion_circle.r * inversion_circle.r;
        const len2 = v.dot(v);
        const reflected_point = Utils.EQ_0(len2, options)
            ? new Point(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)
            : inversion_circle.pc.translate(v.multiply(k2 / len2));
        return reflected_point;
    }

    static inverseCircle(inversion_circle: Circle, circle: Circle, options?: ToleranceOptions): Line | Circle {
        const dist = inversion_circle.pc.distanceTo(circle.pc, options)[0];
        if (Utils.EQ(dist, circle.r, options)) {
            // Circle passing through inversion center mapped into line
            const d = (inversion_circle.r * inversion_circle.r) / (2 * circle.r);
            let v = new Vector(inversion_circle.pc, circle.pc);
            v = v.normalize();
            const pt = inversion_circle.pc.translate(v.multiply(d));

            return new Line(pt, v, options);
        } else {
            // Circle not passing through inversion center - map into another circle */
            /* Taken from http://mathworld.wolfram.com */
            const v = new Vector(inversion_circle.pc, circle.pc);
            const s = (inversion_circle.r * inversion_circle.r) / (v.dot(v) - circle.r * circle.r);
            const pc = inversion_circle.pc.translate(v.multiply(s));
            const r = Math.abs(s) * circle.r;

            return new Circle(pc, r);
        }
    }

    static inverseLine(inversion_circle: Circle, line: Line, options?: ToleranceOptions): Line | Circle {
        const [dist, shortest_segment] = inversion_circle.pc.distanceTo(line, options);
        if (Utils.EQ_0(dist, options)) {
            // Line passing through inversion center, is mapping to itself
            return line.clone();
        } else {
            // Line not passing through inversion center is mapping into circle
            const r = (inversion_circle.r * inversion_circle.r) / (2 * dist);
            let v = new Vector(inversion_circle.pc, shortest_segment.end);
            v = v.multiply(r / dist);
            return new Circle(inversion_circle.pc.translate(v), r);
        }
    }

    /**
     * Returns the image of the shape under the inversion
     * @param shape - point, line or circle
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    inverse(shape: Point, options?: ToleranceOptions): Point;
    inverse(shape: Line | Circle, options?: ToleranceOptions): Line | Circle;
    inverse(shape: Point | Line | Circle, options?: ToleranceOptions): Point | Line | Circle {
        if (isPoint(shape)) {
            return Inversion.inversePoint(this.circle, shape, options);
        } else if (isCircle(shape)) {
            return Inversion.inverseCircle(this.circle, shape, options);
        } else if (isLine(shape)) {
            return Inversion.inverseLine(this.circle, shape, options);
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as Point;
    }
}

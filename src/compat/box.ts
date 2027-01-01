import {Box as BoundingBox} from '../math/box';
import {Rect} from '../shapes/rect';
import {Point} from '../shapes/point';
import {Matrix} from '../math/matrix';
import {Errors} from '../utils/errors';
import {KIND, kindOf} from '../utils/kind';
import type {AnyShape, DistanceResult, PointLike, ToleranceOptions} from '../types';
import type {Segment} from '../shapes/segment';

/**
 * 1.x <code>Box</code>, kept on the default <code>Flatten</code> object only (<code>Flatten.Box</code>,
 * <code>Flatten.box</code>) for code written against 1.x. <br/>
 * It is a {@link Box} with the 1.x shape surface on top: <code>center</code>, <code>low</code>/<code>high</code>
 * as Points, <code>contains(shape)</code>, <code>distanceTo</code>, <code>toPoints</code>, <code>toSegments</code>,
 * <code>translate</code>/<code>scale</code>/<code>transform</code> returning a box, and <code>rotate</code> throwing.
 * Other shapes treat it as a {@link Rect}, so <code>segment.intersect(box)</code>, <code>point.distanceTo(box)</code>,
 * <code>new Polygon(box)</code> and the relations give the 1.x results. <code>box.intersect(other)</code> stays
 * the 1.x boolean box test. New code should use {@link Box} for bounding boxes and {@link Rect} for rectangles.
 * <br/>
 * Methods that build a new box return a 1.x Box, typed <code>this</code> like the methods of the 2.0 Box.
 * @ignore
 */
export class Box extends BoundingBox {
    /**
     * Type brand: dispatched as a rectangle shape, as 1.x Box was. Left out of the published
     * declarations (stripInternal): they cannot carry the @ts-expect-error below.
     * @ignore
     * @internal
     */
    // @ts-expect-error The 2.0 Box is branded 'box'; the 1.x Box is dispatched as a rect (ADR 0001, section 6)
    get [KIND](): 'rect' {
        return 'rect';
    }

    clone(): this {
        return new Box(this.xmin, this.ymin, this.xmax, this.ymax) as this;
    }

    get low(): Point {
        return new Point(this.xmin, this.ymin);
    }

    get high(): Point {
        return new Point(this.xmax, this.ymax);
    }

    get center(): Point {
        return new Point((this.xmin + this.xmax) / 2, (this.ymin + this.ymax) / 2);
    }

    merge(other_box: BoundingBox): this {
        const {xmin, ymin, xmax, ymax} = super.merge(other_box);
        return new Box(xmin, ymin, xmax, ymax) as this;
    }

    extend(extension: number): this {
        const {xmin, ymin, xmax, ymax} = super.extend(extension);
        return new Box(xmin, ymin, xmax, ymax) as this;
    }

    toPoints(): Point[] {
        return Rect.prototype.toPoints.call(this);
    }

    toSegments(): Segment[] {
        return Rect.prototype.toSegments.call(this);
    }

    contains(shape: AnyShape | BoundingBox | PointLike, options?: ToleranceOptions): boolean {
        // A plain {x, y}, which the 2.0 Box accepts and Rect does not
        if (kindOf(shape) === undefined && typeof (shape as PointLike | null)?.x === 'number') {
            return Rect.prototype.contains.call(this, new Point(shape as PointLike), options);
        }
        return Rect.prototype.contains.call(this, shape as AnyShape | BoundingBox, options);
    }

    /**
     * Call-back hook of distanceTo() for the lower-ranked shapes (ADR 0001, section 3)
     * @internal
     */
    distanceFrom(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        return Rect.prototype.distanceFrom.call(this, shape, options);
    }

    distanceTo(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        return Rect.prototype.distanceTo.call(this, shape, options);
    }

    translate(...args: [PointLike] | [number, number]): this {
        return this.transform(new Matrix().translate(...(args as [number, number])));
    }

    // 1.x signature kept (function length 1): rotating a box is not supported
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    rotate(angle: number, center: PointLike | undefined = undefined): never {
        throw Errors.OPERATION_IS_NOT_SUPPORTED;
    }

    scale(sx: number, sy: number): this {
        return this.transform(new Matrix().scale(sx, sy));
    }

    transform(m: Matrix = new Matrix()): this {
        const {xmin, ymin, xmax, ymax} = super.transform(m);
        return new Box(xmin, ymin, xmax, ymax) as this;
    }
}

/**
 * 1.x shortcut to create a new box (compat)
 * @param args - arguments of the Box constructor
 */
export const box = (...args: ConstructorParameters<typeof Box>): Box => new Box(...args);

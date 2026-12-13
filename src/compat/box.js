'use strict';

import {Box as BoundingBox} from '../classes/box';
import {Rect} from '../classes/rect';
import {Point} from '../classes/point';
import {Matrix} from '../classes/matrix';
import {Errors} from '../utils/errors';
import {KIND} from '../utils/kind';

/**
 * 1.x <code>Box</code>, kept on the default <code>Flatten</code> object only (<code>Flatten.Box</code>,
 * <code>Flatten.box</code>) for code written against 1.x. <br/>
 * It is a {@link Box} with the 1.x shape surface on top: <code>center</code>, <code>low</code>/<code>high</code>
 * as Points, <code>contains(shape)</code>, <code>distanceTo</code>, <code>toPoints</code>, <code>toSegments</code>,
 * <code>translate</code>/<code>scale</code>/<code>transform</code> returning a box, and <code>rotate</code> throwing.
 * Other shapes treat it as a {@link Rect}, so <code>segment.intersect(box)</code>, <code>point.distanceTo(box)</code>,
 * <code>new Polygon(box)</code> and the relations give the 1.x results. <code>box.intersect(other)</code> stays
 * the 1.x boolean box test. New code should use {@link Box} for bounding boxes and {@link Rect} for rectangles.
 * @ignore
 */
export class Box extends BoundingBox {
    /**
     * Type brand: dispatched as a rectangle shape, as 1.x Box was
     * @ignore
     */
    get [KIND]() {
        return 'rect';
    }

    clone() {
        return new Box(this.xmin, this.ymin, this.xmax, this.ymax);
    }

    get low() {
        return new Point(this.xmin, this.ymin);
    }

    get high() {
        return new Point(this.xmax, this.ymax);
    }

    get center() {
        return new Point((this.xmin + this.xmax) / 2, (this.ymin + this.ymax) / 2);
    }

    merge(other_box) {
        const {xmin, ymin, xmax, ymax} = super.merge(other_box);
        return new Box(xmin, ymin, xmax, ymax);
    }

    extend(extension) {
        const {xmin, ymin, xmax, ymax} = super.extend(extension);
        return new Box(xmin, ymin, xmax, ymax);
    }

    toPoints() {
        return Rect.prototype.toPoints.call(this);
    }

    toSegments() {
        return Rect.prototype.toSegments.call(this);
    }

    contains(shape) {
        return Rect.prototype.contains.call(this, shape);
    }

    distanceFrom(shape) {
        return Rect.prototype.distanceFrom.call(this, shape);
    }

    distanceTo(shape) {
        return Rect.prototype.distanceTo.call(this, shape);
    }

    translate(...args) {
        return this.transform(new Matrix().translate(...args));
    }

    // 1.x signature kept (function length 1): rotating a box is not supported
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    rotate(angle, center = undefined) {
        throw Errors.OPERATION_IS_NOT_SUPPORTED;
    }

    scale(sx, sy) {
        return this.transform(new Matrix().scale(sx, sy));
    }

    transform(m = new Matrix()) {
        const {xmin, ymin, xmax, ymax} = super.transform(m);
        return new Box(xmin, ymin, xmax, ymax);
    }
}

/**
 * 1.x shortcut to create a new box (compat)
 * @param args
 * @returns {Box}
 */
export const box = (...args) => new Box(...args);

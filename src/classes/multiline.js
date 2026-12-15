'use strict';

import LinkedList from '../data_structures/linked_list';
import {convertToString} from '../utils/attributes';
import * as Intersection from '../algorithms/intersection';
import {INSIDE} from '../utils/constants';
import {KIND, isArc, isBox, isCircle, isLine, isMultiline, isPoint, isRay, isRect, isSegment} from '../utils/kind';
import {Box} from './box';
import {Point} from './point';
import {Segment} from './segment';
import {Line} from './line';
import {Ray} from './ray';
import {Edge} from './edge';
import {setEdgeInclusion} from '../data_structures/smart_intersections';
import {Polygon} from './polygon';
import {shape2multiline, multiline2multiline} from '../algorithms/distance_linear';
import {Errors} from '../utils/errors';
import {Matrix} from './matrix';
import {splitShapeByPoints} from '../algorithms/split';

/**
 * Class Multiline represent connected path of [edges]{@link Edge}, where each edge may be
 * [segment]{@link Segment}, [arc]{@link Arc}, [line]{@link Line} or [ray]{@link Ray}
 */
export class Multiline extends LinkedList {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'multiline';
    }

    constructor(...args) {
        super();
        this.isInfinite = false;

        if (args.length === 1 && args[0] instanceof Array && args[0].length > 0) {
            // there may be only one line and
            // only first and last may be rays
            const shapes = args[0];
            const L = shapes.length;
            const anyShape = s => isSegment(s) || isArc(s) || isRay(s) || isLine(s);
            const anyShapeExceptLine = s => isSegment(s) || isArc(s) || isRay(s);
            const shapeSegmentOrArc = s => isSegment(s) || isArc(s);
            const validShapes =
                (L === 1 && anyShape(shapes[0])) ||
                (L > 1 &&
                    anyShapeExceptLine(shapes[0]) &&
                    anyShapeExceptLine(shapes[L - 1]) &&
                    shapes.slice(1, L - 1).every(shapeSegmentOrArc));

            if (validShapes) {
                this.isInfinite = shapes.some(shape => isRay(shape) || isLine(shape));

                for (let shape of shapes) {
                    let edge = new Edge(shape);
                    this.append(edge);
                }

                this.setArcLength();
            } else {
                throw Errors.ILLEGAL_PARAMETERS;
            }
        }
    }

    /**
     * (Getter) Return array of edges
     * @returns {Edge[]}
     */
    get edges() {
        return [...this];
    }

    /**
     * (Getter) Return bounding box of the multiline
     * @returns {Box}
     */
    get box() {
        return this.edges.reduce((acc, edge) => acc.merge(edge.box), new Box());
    }

    /**
     * (Getter) Returns array of vertices
     * @returns {Point[]}
     */
    get vertices() {
        let v = this.edges.map(edge => edge.start);
        v.push(this.last.end);
        return v;
    }

    /**
     * (Getter) Returns length of the multiline, return POSITIVE_INFINITY if multiline is infinite
     * @returns {number}
     */
    get length() {
        if (this.isEmpty()) return 0;
        if (this.isInfinite) return Number.POSITIVE_INFINITY;

        let len = 0;
        for (let edge of this) {
            len += edge.length;
        }
        return len;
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
     * Builds a new Multiline of the same class as this one, passing the arguments to its constructor.
     * Methods that return a multiline build it here, so a subclass gets instances of the subclass back.
     * Methods always call it with one argument, an array of shapes. Override it in a subclass whose
     * constructor takes different arguments.
     * @protected
     * @returns {Multiline} new instance of this.constructor
     */
    create(shapes) {
        return new this.constructor(shapes);
    }

    /**
     * Return new cloned instance of Multiline
     * @returns {Multiline}
     */
    clone() {
        return this.create(this.toShapes());
    }

    /**
     * Set arc_length property for each of the edges in the multiline.
     * Arc_length of the edge is the arc length from the multiline start vertex to the edge start vertex
     */
    setArcLength() {
        for (let edge of this) {
            this.setOneEdgeArcLength(edge);
        }
    }

    setOneEdgeArcLength(edge) {
        if (edge === this.first) {
            edge.arc_length = 0.0;
        } else if (edge.prev === this.first && isRay(edge.prev.shape)) {
            // The leading ray has infinite length, so arc length is measured from its origin
            // (the start of this edge); points on the leading ray get negative arc length
            edge.arc_length = 0.0;
        } else {
            edge.arc_length = edge.prev.arc_length + edge.prev.length;
        }
    }

    /**
     * Return point on multiline at given length from the start of the multiline
     * @param length
     * @returns {Point | null}
     */
    pointAtLength(length) {
        if (length > this.length || length < 0) return null;
        if (this.isInfinite) return null;

        let point = null;
        for (let edge of this) {
            if (length >= edge.arc_length && (edge === this.last || length < edge.next.arc_length)) {
                point = edge.pointAtLength(length - edge.arc_length);
                break;
            }
        }
        return adoptOne(this, point);
    }

    /**
     * Split edge and add new vertex, return new edge inserted
     * @param {Point} pt - point on edge that will be added as new vertex
     * @param {Edge} edge - edge to split
     * @returns {Edge}
     */
    addVertex(pt, edge) {
        // Issue #267: split the edge with respect to the direction of the multiline.
        // Plain shape.split() does not know that the first ray is traversed from infinity to its origin,
        // and Ray.split() returns a single ray when the point is its origin
        let shapes = this.splitEdgeShape(edge, pt);

        if (shapes[0] === null)
            // point incident to edge start vertex, return previous edge
            return edge.prev;

        if (shapes[1] === null)
            // point incident to edge end vertex, return edge itself
            return edge;

        let newEdge = new Edge(shapes[0]);
        let edgeBefore = edge.prev;

        /* Insert first split edge into linked list after edgeBefore */
        this.insert(newEdge, edgeBefore); // edge.face ?

        // Update edge shape with second split edge keeping links
        edge.shape = shapes[1];

        return newEdge;
    }

    getChain(edgeFrom, edgeTo) {
        let edges = [];
        for (let edge = edgeFrom; edge !== edgeTo.next; edge = edge.next) {
            edges.push(edge);
        }
        return edges;
    }

    /**
     * Split multiline. The method has two forms, chosen by the type of the argument:<br/>
     * <ul>
     * <li><b>split(pt: Point)</b> - works like [Segment.split]{@link Segment#split} and
     * [Arc.split]{@link Arc#split}: returns array of two new multilines <code>[before, after]</code>,
     * this multiline is not changed. If the point is incident to the start of the multiline, returns
     * <code>[null, clone]</code>, if it is incident to the end, returns <code>[clone, null]</code>.
     * Returns empty array if the point does not belong to the multiline.
     * If the multiline crosses itself and the point lies on several edges, the multiline is split
     * at the first such edge.</li>
     * <li><b>split(ip: Point[])</b> - adds the points as new vertices, mutates and returns this multiline
     * (original behavior, kept for backward compatibility).</li>
     * </ul>
     * The original multiline may be restored from the parts with
     * <code>new Multiline([...before.toShapes(), ...after.toShapes()])</code>
     * @param {Point|Point[]} ip - split point, or array of points to be added as new vertices
     * @returns {Array<Multiline|null>|Multiline}
     */
    split(ip) {
        // New form (issue #196): split by a single point into two multilines, like other shapes do
        if (isPoint(ip)) {
            return this.splitByPoint(ip);
        }

        // Original form: add points as vertices and return mutated multiline
        for (let pt of ip) {
            let edge = this.findEdgeByPoint(pt);
            this.addVertex(pt, edge);
        }
        return this;
    }

    /**
     * Split multiline by a point into two new multilines, see {@link Multiline#split}
     * @param {Point} pt - split point
     * @returns {Array<Multiline|null>} [before, after], or empty array if point does not belong to multiline
     * @private
     */
    splitByPoint(pt) {
        const edge = this.findEdgeByPoint(pt);
        if (edge === undefined) return [];

        // Split the edge that contains the point into the part before and the part after the point
        const [head, tail] = this.splitEdgeShape(edge, pt);

        // Edges before and after the split edge are copied without changes
        const before = [];
        for (let e = this.first; e !== edge; e = e.next) {
            before.push(e.shape.clone());
        }
        const after = [];
        for (let e = edge.next; e !== undefined; e = e.next) {
            after.push(e.shape.clone());
        }

        if (head) before.push(head);
        if (tail) after.unshift(tail);

        return [before.length > 0 ? this.create(before) : null, after.length > 0 ? this.create(after) : null];
    }

    /**
     * Split shape of the given edge by a point lying on it, taking into account the direction
     * of the multiline. Returns pair [head, tail], where head is the part between the start of the edge
     * and the point and tail is the part between the point and the end of the edge.
     * Part is null when the point is incident to the start or to the end of the edge.
     * @param {Edge} edge - edge of this multiline that contains the point
     * @param {Point} pt - split point
     * @returns {Array<Shape|null>}
     * @private
     */
    splitEdgeShape(edge, pt) {
        const shape = edge.shape;

        if (isLine(shape)) {
            // A line may only be the single edge of the multiline. Line.split(pt) returns two opposite rays:
            // the first one goes from the point back to infinity, the second one goes forward
            return shape.split(pt);
        }

        if (isRay(shape)) {
            if (edge === this.first && edge !== this.last) {
                // The first ray of the multiline is traversed from infinity towards its origin,
                // which is the start of the next edge. So its origin is the end of the edge,
                // the part before the point remains a ray and the part after the point is a segment
                if (shape.pt.equalTo(pt)) return [shape.clone(), null];
                return [new Ray(pt, shape.norm), new Segment(pt, shape.pt)];
            }
            // The last ray (or the single ray) is traversed from its origin to infinity.
            // Unlike Ray.split(), return null for the empty part to be consistent with segments and arcs
            if (shape.pt.equalTo(pt)) return [null, shape.clone()];
            return [new Segment(shape.pt, pt), new Ray(pt, shape.norm)];
        }

        // Segment or arc: split() already returns [head, tail] with null for empty part
        return shape.split(pt);
    }

    /**
     * Clip multiline by polygon and return the parts of the multiline that lie inside the polygon.<br/>
     * The algorithm (see issue #91):
     * 1) for each edge, find its intersection points with the polygon boundary,
     * 2) split that edge's shape at these points (sorted along the edge, duplicates removed),
     * 3) classify each piece as inside / outside / boundary of the polygon,
     * 4) collect runs of consecutive inside pieces into new multilines.
     * Parts that only run along the polygon boundary are not considered inside.
     * Holes are respected, so a multiline crossing a hole is split into several parts.
     * Resulting multilines keep the direction of the original multiline and are
     * returned in the order they appear along it. The original multiline is not mutated.
     * @param {Polygon} polygon - clipping polygon
     * @returns {Multiline[]} - array of multilines inside the polygon, empty if there are none
     */
    clip(polygon) {
        if (this.isEmpty() || polygon.isEmpty()) return [];

        // Intersections are computed and applied per edge rather than collected into one
        // list for split(): split() looks up the edge by point, which picks the wrong edge
        // when the path revisits the same boundary point.
        const result = [];
        let chain = [];
        const closeChain = () => {
            if (chain.length > 0) {
                result.push(this.create(chain));
                chain = [];
            }
        };

        for (let edge of this) {
            const ip = Intersection.intersectEdge2Polygon(edge, polygon);
            let pieces = splitShapeByPoints(edge.shape, ip);
            if (isRay(edge.shape) && edge === this.first && edge !== this.last) {
                // splitShapeByPoints() returns pieces of a ray from its origin to infinity, but the first ray
                // of the multiline is traversed from infinity to its origin (see splitEdgeShape()).
                // Reverse the order of the pieces and the direction of each segment to keep
                // the direction of the multiline
                pieces = pieces.reverse().map(piece => (piece === null ? null : piece.reverse()));
            }
            for (let piece of pieces) {
                // null marks an unbounded piece (tail of a ray or line), always outside a polygon.
                // setEdgeInclusion() uses ray shooting with library tolerance
                if (piece !== null && setEdgeInclusion(new Edge(piece), polygon) === INSIDE) {
                    chain.push(piece);
                } else {
                    closeChain();
                }
            }
        }
        closeChain();
        return result;
    }

    /**
     * Returns edge which contains given point
     * @param {Point} pt
     * @returns {Edge}
     */
    findEdgeByPoint(pt) {
        let edgeFound;
        for (let edge of this) {
            if (edge.shape.contains(pt)) {
                edgeFound = edge;
                break;
            }
        }
        return edgeFound;
    }

    /**
     * Distance from a lower-ranked shape (Point, Segment, Line, Circle, Arc) to this shape, oriented from that shape:
     * the same result as <code>shape.distanceTo(this)</code> in 1.x. Lets the lower-ranked classes answer
     * <code>distanceTo()</code> by calling back, without importing this class (ADR 0001, section 3).
     * @param {Point|Segment|Line|Circle|Arc} shape
     * @returns {Array} [distance, shortest segment from the shape to this shape]
     * @protected
     * @ignore
     */
    distanceFrom(shape) {
        if (isPoint(shape) || isSegment(shape) || isCircle(shape) || isArc(shape)) {
            return shape2multiline(shape, this);
        }
    }

    /**
     * Calculate distance and shortest segment from any shape to multiline
     * @param shape
     * @returns {[number,Segment]}
     */
    distanceTo(shape) {
        if (isPoint(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isLine(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isCircle(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isSegment(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isArc(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            const [dist, shortest_segment] = shape2multiline(new Polygon(shape), this);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isMultiline(shape)) {
            return adoptDistance(this, multiline2multiline(this, shape));
        }

        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Calculate intersection of multiline with other shape
     * @param {Shape} shape
     * @returns {Point[]}
     */
    intersect(shape) {
        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }
        if (isMultiline(shape)) {
            return adoptEach(this, Intersection.intersectMultiline2Multiline(this, shape));
        } else {
            return adoptEach(this, Intersection.intersectShape2Multiline(shape, this));
        }
    }

    /**
     * Return true if multiline contains the shape: no point of shape lies outside
     * @param shape
     * @returns {boolean}
     */
    contains(shape) {
        if (isPoint(shape)) {
            return this.edges.some(edge => edge.shape.contains(shape));
        }

        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Returns new multiline translated by vector vec
     * @param {Vector} vec
     * @returns {Multiline}
     */
    translate(vec) {
        return this.create(this.edges.map(edge => edge.shape.translate(vec)));
    }

    /**
     * Return new multiline rotated by given angle around given point
     * If point omitted, rotate around origin (0,0)
     * Positive value of angle defines rotation counterclockwise, negative - clockwise
     * @param {number} angle - rotation angle in radians
     * @param {Point} center - rotation center, default is (0,0)
     * @returns {Multiline} - new rotated polygon
     */
    rotate(angle = 0, center = new Point()) {
        return this.create(this.edges.map(edge => edge.shape.rotate(angle, center)));
    }

    /**
     * Return new multiline transformed using affine transformation matrix
     * Method does not support unbounded shapes
     * @param {Matrix} matrix - affine transformation matrix
     * @returns {Multiline} - new multiline
     */
    transform(matrix = new Matrix()) {
        return this.create(this.edges.map(edge => edge.shape.transform(matrix)));
    }

    /**
     * Transform multiline into array of shapes
     * @returns {Shape[]}
     */
    toShapes() {
        return this.edges.map(edge => edge.shape.clone());
    }

    /**
     * Name of the class, as the name getter of the other shapes
     * @returns {string}
     */
    get name() {
        return 'multiline';
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     * @returns {Object}
     */
    toJSON() {
        return this.edges.map(edge => edge.toJSON());
    }

    /**
     * Return string to be inserted into 'points' attribute of <polyline> element
     * @returns {string}
     */
    svgPoints() {
        return this.vertices.map(p => `${p.x},${p.y}`).join(' ');
    }

    /**
     * Return string to be assigned to 'd' attribute of <path> element.<br/>
     * A multiline may start or end with a [ray]{@link Ray} or consist of a single
     * [line]{@link Line}. These infinite parts cannot be drawn as is, so they are clipped
     * by the given box (usually the drawing area). If box is omitted, infinite parts are skipped:
     * a ray contributes only its origin vertex and a line produces an empty string.
     * @param {Box} [box] - drawing area used to clip infinite edges
     * @returns {string}
     */
    dpath(box) {
        if (this.isEmpty()) return '';

        // Infinite multiline made of a single line: draw the chord of the line inside the box
        if (isLine(this.first.shape)) {
            if (box === undefined) return '';
            const ips = Intersection.intersectLine2Box(this.first.shape, box);
            if (ips.length < 2) return ''; // line misses the box or only touches its corner
            return `M${ips[0].x},${ips[0].y} L${ips[1].x},${ips[1].y}`;
        }

        let dPathStr = '';
        for (let edge of this) {
            const shape = edge.shape;
            if (isRay(shape)) {
                // Only the first and the last edges may be rays (checked in the constructor).
                // Point where the ray leaves the box, undefined if the ray does not reach the box
                const exitPoint = box === undefined ? undefined : rayExitPoint(shape, box);
                if (edge === this.first) {
                    // The path comes from infinity: start from the clipped far end and go to the ray origin,
                    // which is the start vertex of the next edge
                    dPathStr += exitPoint
                        ? `M${exitPoint.x},${exitPoint.y} L${shape.pt.x},${shape.pt.y}`
                        : `M${shape.pt.x},${shape.pt.y}`;
                } else if (exitPoint) {
                    // The last ray: the path is already at the ray origin, continue to the clipped far end
                    dPathStr += ` L${exitPoint.x},${exitPoint.y}`;
                }
            } else {
                if (edge === this.first) {
                    dPathStr += `M${edge.start.x},${edge.start.y}`;
                }
                dPathStr += edge.svg();
            }
        }
        return dPathStr;
    }

    /**
     * Return string to draw multiline in svg.<br/>
     * Infinite parts of the multiline (rays or line) are clipped by the given box,
     * see {@link Multiline#dpath}. Calling svg(attrs) without a box is still supported.
     * @param {Box} [box] - drawing area used to clip infinite edges
     * @param {Object} [attrs] - an object with attributes for svg path element
     * @returns {string}
     */
    svg(...args) {
        // Backward compatible signature: svg(attrs) or svg(box, attrs)
        const box = isBox(args[0]) || isRect(args[0]) ? args[0] : undefined;
        const attrs = (box ? args[1] : args[0]) || {};
        return `\n<path ${convertToString({fill: 'none', ...attrs})} d="\n${this.dpath(box)}" >\n</path>`;
    }
}

/**
 * Return the point where the ray leaves the box, i.e. the farthest point of the ray inside the box,
 * or undefined if the ray does not intersect the box
 * @param {Ray} ray
 * @param {Box} box
 * @returns {Point|undefined}
 */
function rayExitPoint(ray, box) {
    const line = new Line(ray.pt, ray.norm);
    // Intersect the supporting line with the box and keep points on the ray (Ray.contains uses library tolerance)
    const ips = Intersection.intersectLine2Box(line, box).filter(pt => ray.contains(pt));
    let exitPoint;
    let maxDist = -1;
    for (let pt of ips) {
        const dist = ray.pt.distanceTo(pt)[0];
        if (dist > maxDist) {
            maxDist = dist;
            exitPoint = pt;
        }
    }
    return exitPoint;
}

// adopt() helpers (P3.8): pass results of another class through the receiver's adopt() hook.
// Arrays and [distance, segment] results are new objects built for this call, so they are updated
// in place. An owner without adopt() (a method borrowed with call(), as the compat Box does) keeps
// them unchanged. Each class module has its own copy on purpose: one shared helper sees every
// class at the same property read, which turned megamorphic and slowed distanceTo() and boolean
// operations by about 6% in mixed workloads.
function adoptDistance(owner, result) {
    if (result != null && result[1] != null && owner.adopt !== undefined) {
        result[1] = owner.adopt(result[1]);
    }
    return result;
}

function adoptEach(owner, list) {
    if (list != null && owner.adopt !== undefined) {
        for (let i = 0; i < list.length; i++) {
            const shape = list[i];
            if (shape != null) list[i] = owner.adopt(shape);
        }
    }
    return list;
}

function adoptOne(owner, shape) {
    return shape == null || owner.adopt === undefined ? shape : owner.adopt(shape);
}

'use strict';

import Flatten from '../flatten';
import LinkedList from '../data_structures/linked_list';
import {convertToString} from '../utils/attributes';
import * as Intersection from '../algorithms/intersection';
import {INSIDE} from '../utils/constants';
import {KIND} from '../utils/kind';
import {Errors} from '../utils/errors';
import {Matrix} from './matrix';

/**
 * Class Multiline represent connected path of [edges]{@link Flatten.Edge}, where each edge may be
 * [segment]{@link Flatten.Segment}, [arc]{@link Flatten.Arc}, [line]{@link Flatten.Line} or [ray]{@link Flatten.Ray}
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
            const anyShape = s =>
                s instanceof Flatten.Segment ||
                s instanceof Flatten.Arc ||
                s instanceof Flatten.Ray ||
                s instanceof Flatten.Line;
            const anyShapeExceptLine = s =>
                s instanceof Flatten.Segment || s instanceof Flatten.Arc || s instanceof Flatten.Ray;
            const shapeSegmentOrArc = s => s instanceof Flatten.Segment || s instanceof Flatten.Arc;
            const validShapes =
                (L === 1 && anyShape(shapes[0])) ||
                (L > 1 &&
                    anyShapeExceptLine(shapes[0]) &&
                    anyShapeExceptLine(shapes[L - 1]) &&
                    shapes.slice(1, L - 1).every(shapeSegmentOrArc));

            if (validShapes) {
                this.isInfinite = shapes.some(shape => shape instanceof Flatten.Ray || shape instanceof Flatten.Line);

                for (let shape of shapes) {
                    let edge = new Flatten.Edge(shape);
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
        return this.edges.reduce((acc, edge) => acc.merge(edge.box), new Flatten.Box());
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
     * Return new cloned instance of Multiline
     * @returns {Multiline}
     */
    clone() {
        return new Multiline(this.toShapes());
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
        } else if (edge.prev === this.first && edge.prev.shape instanceof Flatten.Ray) {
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
        return point;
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

        let newEdge = new Flatten.Edge(shapes[0]);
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
     * <li><b>split(pt: Point)</b> - works like [Segment.split]{@link Flatten.Segment#split} and
     * [Arc.split]{@link Flatten.Arc#split}: returns array of two new multilines <code>[before, after]</code>,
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
        if (ip instanceof Flatten.Point) {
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

        return [before.length > 0 ? new Multiline(before) : null, after.length > 0 ? new Multiline(after) : null];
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

        if (shape instanceof Flatten.Line) {
            // A line may only be the single edge of the multiline. Line.split(pt) returns two opposite rays:
            // the first one goes from the point back to infinity, the second one goes forward
            return shape.split(pt);
        }

        if (shape instanceof Flatten.Ray) {
            if (edge === this.first && edge !== this.last) {
                // The first ray of the multiline is traversed from infinity towards its origin,
                // which is the start of the next edge. So its origin is the end of the edge,
                // the part before the point remains a ray and the part after the point is a segment
                if (shape.pt.equalTo(pt)) return [shape.clone(), null];
                return [new Flatten.Ray(pt, shape.norm), new Flatten.Segment(pt, shape.pt)];
            }
            // The last ray (or the single ray) is traversed from its origin to infinity.
            // Unlike Ray.split(), return null for the empty part to be consistent with segments and arcs
            if (shape.pt.equalTo(pt)) return [null, shape.clone()];
            return [new Flatten.Segment(shape.pt, pt), new Flatten.Ray(pt, shape.norm)];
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
                result.push(new Multiline(chain));
                chain = [];
            }
        };

        for (let edge of this) {
            const ip = Intersection.intersectEdge2Polygon(edge, polygon);
            let pieces = splitShapeByPoints(edge.shape, ip);
            if (edge.shape instanceof Flatten.Ray && edge === this.first && edge !== this.last) {
                // splitShapeByPoints() returns pieces of a ray from its origin to infinity, but the first ray
                // of the multiline is traversed from infinity to its origin (see splitEdgeShape()).
                // Reverse the order of the pieces and the direction of each segment to keep
                // the direction of the multiline
                pieces = pieces.reverse().map(piece => (piece === null ? null : piece.reverse()));
            }
            for (let piece of pieces) {
                // null marks an unbounded piece (tail of a ray or line), always outside a polygon.
                // setInclusion() uses ray shooting with library tolerance
                if (piece !== null && new Flatten.Edge(piece).setInclusion(polygon) === INSIDE) {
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
     * Calculate distance and shortest segment from any shape to multiline
     * @param shape
     * @returns {[number,Flatten.Segment]}
     */
    distanceTo(shape) {
        if (shape instanceof Flatten.Point) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(shape, this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Line) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(shape, this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Circle) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(shape, this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Segment) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(shape, this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Arc) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(shape, this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Box) {
            const [dist, shortest_segment] = Flatten.Distance.shape2multiline(new Flatten.Polygon(shape), this);
            return [dist, shortest_segment.reverse()];
        }

        if (shape instanceof Flatten.Multiline) {
            return Flatten.Distance.multiline2multiline(this, shape);
        }

        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Calculate intersection of multiline with other shape
     * @param {Shape} shape
     * @returns {Point[]}
     */
    intersect(shape) {
        if (shape instanceof Flatten.Multiline) {
            return Intersection.intersectMultiline2Multiline(this, shape);
        } else {
            return Intersection.intersectShape2Multiline(shape, this);
        }
    }

    /**
     * Return true if multiline contains the shape: no point of shape lies outside
     * @param shape
     * @returns {boolean}
     */
    contains(shape) {
        if (shape instanceof Flatten.Point) {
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
        return new Multiline(this.edges.map(edge => edge.shape.translate(vec)));
    }

    /**
     * Return new multiline rotated by given angle around given point
     * If point omitted, rotate around origin (0,0)
     * Positive value of angle defines rotation counterclockwise, negative - clockwise
     * @param {number} angle - rotation angle in radians
     * @param {Point} center - rotation center, default is (0,0)
     * @returns {Multiline} - new rotated polygon
     */
    rotate(angle = 0, center = new Flatten.Point()) {
        return new Multiline(this.edges.map(edge => edge.shape.rotate(angle, center)));
    }

    /**
     * Return new multiline transformed using affine transformation matrix
     * Method does not support unbounded shapes
     * @param {Matrix} matrix - affine transformation matrix
     * @returns {Multiline} - new multiline
     */
    transform(matrix = new Matrix()) {
        return new Multiline(this.edges.map(edge => edge.shape.transform(matrix)));
    }

    /**
     * Transform multiline into array of shapes
     * @returns {Shape[]}
     */
    toShapes() {
        return this.edges.map(edge => edge.shape.clone());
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
     * A multiline may start or end with a [ray]{@link Flatten.Ray} or consist of a single
     * [line]{@link Flatten.Line}. These infinite parts cannot be drawn as is, so they are clipped
     * by the given box (usually the drawing area). If box is omitted, infinite parts are skipped:
     * a ray contributes only its origin vertex and a line produces an empty string.
     * @param {Box} [box] - drawing area used to clip infinite edges
     * @returns {string}
     */
    dpath(box) {
        if (this.isEmpty()) return '';

        // Infinite multiline made of a single line: draw the chord of the line inside the box
        if (this.first.shape instanceof Flatten.Line) {
            if (box === undefined) return '';
            const ips = Intersection.intersectLine2Box(this.first.shape, box);
            if (ips.length < 2) return ''; // line misses the box or only touches its corner
            return `M${ips[0].x},${ips[0].y} L${ips[1].x},${ips[1].y}`;
        }

        let dPathStr = '';
        for (let edge of this) {
            const shape = edge.shape;
            if (shape instanceof Flatten.Ray) {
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
        const box = args[0] instanceof Flatten.Box ? args[0] : undefined;
        const attrs = (box ? args[1] : args[0]) || {};
        return `\n<path ${convertToString({fill: 'none', ...attrs})} d="\n${this.dpath(box)}" >\n</path>`;
    }
}

/**
 * Split a multiline edge shape at given points and return its pieces in the order
 * they appear along the shape. Points are sorted by position along the shape and
 * points equal (within library tolerance) to a previous point are dropped.
 * Bounded shapes (segment, arc) are split into pieces that cover the whole shape.
 * For unbounded shapes (ray, line) the finite pieces are returned as segments,
 * and each unbounded part is represented by null.
 * @param {Segment|Arc|Ray|Line} shape
 * @param {Point[]} points - points lying on the shape
 * @returns {Array<Segment|Arc|null>}
 */
function splitShapeByPoints(shape, points) {
    // position of a point along the shape, measured from its start
    // (for a line - its coordinate along the line direction)
    const position = pt => {
        if (shape instanceof Flatten.Line) return shape.coord(pt);
        if (shape instanceof Flatten.Arc) {
            const [before] = shape.split(pt);
            return before ? before.length : 0;
        }
        return shape.start.distanceTo(pt)[0]; // segment or ray
    };

    const sorted = points
        .map(pt => ({pt, pos: position(pt)}))
        .sort((a, b) => a.pos - b.pos)
        .map(item => item.pt);
    const unique = [];
    for (let pt of sorted) {
        if (unique.length === 0 || !unique[unique.length - 1].equalTo(pt)) {
            unique.push(pt);
        }
    }

    if (shape instanceof Flatten.Line || shape instanceof Flatten.Ray) {
        // a ray starts at its origin; a line starts at infinity
        const vertices =
            shape instanceof Flatten.Ray ? [shape.start, ...unique.filter(pt => !pt.equalTo(shape.start))] : unique;
        const pieces = shape instanceof Flatten.Line ? [null] : [];
        for (let i = 0; i < vertices.length - 1; i++) {
            pieces.push(new Flatten.Segment(vertices[i], vertices[i + 1]));
        }
        pieces.push(null);
        return pieces;
    }

    // Segment or arc: split the remaining tail at each point in turn.
    // split() returns null for the part of zero length when the point is at an end.
    const pieces = [];
    let rest = shape.clone();
    for (let pt of unique) {
        const [before, after] = rest.split(pt);
        if (before) pieces.push(before);
        if (!after) {
            rest = null;
            break;
        }
        rest = after;
    }
    if (rest) pieces.push(rest);
    return pieces;
}

/**
 * Return the point where the ray leaves the box, i.e. the farthest point of the ray inside the box,
 * or undefined if the ray does not intersect the box
 * @param {Ray} ray
 * @param {Box} box
 * @returns {Point|undefined}
 */
function rayExitPoint(ray, box) {
    const line = new Flatten.Line(ray.pt, ray.norm);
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

Flatten.Multiline = Multiline;

/**
 * Shortcut function to create multiline
 * @param args
 */
export const multiline = (...args) => new Flatten.Multiline(...args);
Flatten.multiline = multiline;

import LinkedList from '../data_structures/linked_list';
import {convertToString} from '../utils/attributes';
import * as Intersection from '../algorithms/intersection';
import {INSIDE} from '../utils/constants';
import {KIND, isArc, isBox, isCircle, isLine, isMultiline, isPoint, isRay, isRect, isSegment} from '../utils/kind';
import {Box} from '../math/box';
import {Point} from './point';
import {Segment} from './segment';
import {Line} from './line';
import {Ray} from './ray';
import {Arc} from './arc';
import {Edge} from './edge';
import {setEdgeInclusion} from '../data_structures/smart_intersections';
import {Polygon} from './polygon';
import {shape2multiline, multiline2multiline} from '../algorithms/distance_linear';
import {Errors} from '../utils/errors';
import {reject1xShapes} from '../utils/legacy';
import {Matrix} from '../math/matrix';
import {splitShapeByPoints} from '../algorithms/split';
import type {SVGAttributes} from '../utils/attributes';
import type {Rect} from './rect';
import type {ShapeJSON} from './shape';
import type {ArcLengthOwner, EdgeShape, MultilineEdge, MultilineEdgeShape} from './edge';
import type {AnyShape, DistanceResult, PointLike, ToleranceOptions} from '../types';

/**
 * Class Multiline represent connected path of {@link Edge | edges}, where each edge may be
 * {@link Segment | segment}, {@link Arc | arc}, {@link Line | line} or {@link Ray | ray}
 * @typeParam S - shape of the edges. <code>Multiline</code> is a multiline of any edges. A multiline built
 * from segments and arcs only is typed by them, for example <code>Multiline&lt;Segment&gt;</code>, and
 * <code>edge.start</code> and <code>edge.end</code> of its edges are always points
 *
 * @example
 * import {Multiline, Point, Polygon, Segment} from '@flatten-js/core';
 *
 * const multiline = new Multiline([new Segment(0, 0, 10, 0), new Segment(10, 0, 10, 10)]);
 * multiline.size; // => 2
 *
 * const [before, after] = multiline.split(new Point(5, 0));
 * after.size; // => 2
 *
 * const parts = multiline.clip(new Polygon([[2, -5], [8, -5], [8, 5], [2, 5]]));
 * parts[0].first.length; // => 6
 */
export class Multiline<S extends MultilineEdgeShape = MultilineEdgeShape> extends LinkedList<Edge<S>> {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'multiline' {
        return 'multiline';
    }

    /** True if the multiline has a ray or a line edge */
    declare isInfinite: boolean;

    /**
     * Multiline is constructed from an array of shapes, each one starting where the previous one ends:
     * segments and arcs, a ray as the first and as the last shape, or a single line
     * @param shapes - array of shapes, or their JSON, as <code>multiline.toJSON()</code> writes it
     */
    // An empty multiline may get any edges later
    constructor(shapes?: []);
    // Segments and arcs only: S is inferred from the shapes
    constructor(shapes: (S & EdgeShape)[]);
    // With a ray or a line S is not inferred and stays the default. Splitting a line gives rays, and
    // splitting a ray gives a segment, so Multiline<Line> would become wrong after split()
    constructor(shapes: MultilineEdgeShape extends S ? MultilineEdgeShape[] : never);
    // The names in the JSON tell the shapes at runtime only
    constructor(shapes: MultilineEdgeShape extends S ? ShapeJSON[] : never);
    // Constructor arguments are parsed at runtime, as in 1.x; the overloads above are the typed forms
    constructor(...args: unknown[]) {
        super();
        this.isInfinite = false;

        if (args.length === 1 && args[0] instanceof Array && args[0].length > 0) {
            // there may be only one line and
            // only first and last may be rays
            let shapes = args[0] as S[];
            const L = shapes.length;
            // One brand read per shape, at read sites of their own: the shared isSegment()/isArc()/..
            // helpers are megamorphic in mixed workloads, see ADR 0001 section 4
            const kind = (s: unknown) => (s == null ? undefined : (s as {[KIND]?: string})[KIND]);
            if (kind(shapes[0]) === undefined) {
                reject1xShapes(shapes);
                shapes = (args[0] as ShapeJSON[]).map(shapeFromJSON) as S[];
            }
            const anyShape = (s: unknown) => {
                const k = kind(s);
                return k === 'segment' || k === 'arc' || k === 'ray' || k === 'line';
            };
            const anyShapeExceptLine = (s: unknown) => {
                const k = kind(s);
                return k === 'segment' || k === 'arc' || k === 'ray';
            };
            const shapeSegmentOrArc = (s: unknown) => {
                const k = kind(s);
                return k === 'segment' || k === 'arc';
            };
            const validShapes =
                (L === 1 && anyShape(shapes[0])) ||
                (L > 1 &&
                    anyShapeExceptLine(shapes[0]) &&
                    anyShapeExceptLine(shapes[L - 1]) &&
                    shapes.slice(1, L - 1).every(shapeSegmentOrArc));

            if (validShapes) {
                this.isInfinite = shapes.some(shape => {
                    const k = kind(shape);
                    return k === 'ray' || k === 'line';
                });

                for (const shape of shapes) {
                    const edge = new Edge(shape);
                    this.append(edge);
                }

                this.setArcLength();
            } else {
                reject1xShapes(shapes);
                throw Errors.ILLEGAL_PARAMETERS;
            }
        }
    }

    /**
     * (Getter) Return array of edges
     */
    get edges(): Edge<S>[] {
        return [...this];
    }

    /**
     * (Getter) Return bounding box of the multiline
     */
    get box(): Box {
        return this.edges.reduce((acc, edge) => acc.merge(edge.box), new Box());
    }

    /**
     * (Getter) Returns array of vertices
     */
    get vertices(): Point[] {
        // A line has no start, the last ray has no end: undefined vertices, as in 1.x
        const v = this.edges.map(edge => edge.start) as Point[];
        v.push(this.last!.end as Point);
        return v;
    }

    /**
     * (Getter) Returns length of the multiline, return POSITIVE_INFINITY if multiline is infinite
     */
    get length(): number {
        if (this.isEmpty()) return 0;
        if (this.isInfinite) return Number.POSITIVE_INFINITY;

        let len = 0;
        for (const edge of this) {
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
     * @param shape - result built by the library
     * @returns the shape to return to the caller
     */
    adopt<T>(shape: T): T {
        return shape;
    }

    /**
     * Builds a new Multiline of the same class as this one, passing the arguments to its constructor.
     * Methods that return a multiline build it here, so a subclass gets instances of the subclass back.
     * Methods always call it with one argument, an array of shapes. Override it in a subclass whose
     * constructor takes different arguments.
     * @returns new instance of this.constructor
     */
    create(shapes: MultilineEdgeShape[]): this {
        return new (this.constructor as MultilineConstructor<this>)(shapes);
    }

    /**
     * Return new cloned instance of Multiline
     */
    clone(): this {
        return this.create(this.toShapes());
    }

    /**
     * Set arc_length property for each of the edges in the multiline.
     * Arc_length of the edge is the arc length from the multiline start vertex to the edge start vertex
     * @internal
     */
    setArcLength(): void {
        for (const edge of this) {
            this.setOneEdgeArcLength(edge);
        }
    }

    /** @internal */
    setOneEdgeArcLength(edge: MultilineEdge): void {
        if (edge === this.first) {
            (edge as ArcLengthOwner).arc_length = 0.0;
        } else if (edge.prev === this.first && isRay(edge.prev!.shape)) {
            // The leading ray has infinite length, so arc length is measured from its origin
            // (the start of this edge); points on the leading ray get negative arc length
            (edge as ArcLengthOwner).arc_length = 0.0;
        } else {
            // Not the first edge: it has a previous one
            (edge as ArcLengthOwner).arc_length = edge.prev!.arc_length + edge.prev!.length;
        }
    }

    /**
     * Return point on multiline at given length from the start of the multiline
     * @param length
     */
    pointAtLength(length: number): Point | null {
        if (length > this.length || length < 0) return null;
        if (this.isInfinite) return null;

        let point = null;
        for (const edge of this) {
            if (length >= edge.arc_length && (edge === this.last || length < edge.next!.arc_length)) {
                point = edge.pointAtLength(length - edge.arc_length);
                break;
            }
        }
        return adoptOne(this, point);
    }

    /**
     * Split edge and add new vertex, return new edge inserted
     * @param pt - point on edge that will be added as new vertex
     * @param edge - edge to split
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    addVertex(pt: Point, edge: Edge<S>, options?: ToleranceOptions): Edge<S> | undefined {
        // Issue #267: split the edge with respect to the direction of the multiline.
        // Plain shape.split() does not know that the first ray is traversed from infinity to its origin,
        // and Ray.split() returns a single ray when the point is its origin
        const shapes = this.splitEdgeShape(edge, pt, options);

        if (shapes[0] === null)
            // point incident to edge start vertex, return previous edge (undefined at the start of the multiline)
            return edge.prev;

        if (shapes[1] === null)
            // point incident to edge end vertex, return edge itself
            return edge;

        // A part of a segment or an arc has the class of the edge; with rays and lines S is any edge shape
        const newEdge = new Edge(shapes[0] as S);
        const edgeBefore = edge.prev;

        /* Insert first split edge into linked list after edgeBefore */
        this.insert(newEdge, edgeBefore); // edge.face ?

        // Update edge shape with second split edge keeping links
        edge.shape = shapes[1] as S;

        return newEdge;
    }

    /**
     * Returns array of edges from edgeFrom to edgeTo, following the links
     * @param edgeFrom - first edge of the chain
     * @param edgeTo - last edge of the chain
     * @internal
     */
    getChain(edgeFrom: MultilineEdge, edgeTo: MultilineEdge): MultilineEdge[] {
        const edges = [];
        // edgeTo follows edgeFrom, so the chain ends before running past the last edge
        for (let edge = edgeFrom; edge !== edgeTo.next; edge = edge.next!) {
            edges.push(edge);
        }
        return edges;
    }

    /**
     * Split multiline. The method has two forms, chosen by the type of the argument:<br/>
     * <ul>
     * <li><b>split(pt: Point)</b> - works like {@link Segment#split | Segment.split} and
     * {@link Arc#split | Arc.split}: returns array of two new multilines <code>[before, after]</code>,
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
     * @param ip - split point, or array of points to be added as new vertices
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    split(ip: Point, options?: ToleranceOptions): [this | null, this | null] | [];
    split(ip: Point[], options?: ToleranceOptions): this;
    split(ip: Point | Point[], options?: ToleranceOptions): [this | null, this | null] | [] | this {
        // New form (issue #196): split by a single point into two multilines, like other shapes do
        if (isPoint(ip)) {
            return this.splitByPoint(ip, options);
        }

        // Original form: add points as vertices and return mutated multiline
        for (const pt of ip as Point[]) {
            // A point off the multiline gives undefined, and addVertex() throws TypeError, as in 1.x
            const edge = this.findEdgeByPoint(pt, options) as Edge<S>;
            this.addVertex(pt, edge, options);
        }
        return this;
    }

    /**
     * Split multiline by a point into two new multilines, see {@link Multiline#split}
     * @param pt - split point
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [before, after], or empty array if point does not belong to multiline
     * @internal Helper of split()
     */
    splitByPoint(pt: Point, options?: ToleranceOptions): [this | null, this | null] | [] {
        const edge = this.findEdgeByPoint(pt, options);
        if (edge === undefined) return [];

        // Split the edge that contains the point into the part before and the part after the point
        const [head, tail] = this.splitEdgeShape(edge, pt, options);

        // Edges before and after the split edge are copied without changes
        const before: MultilineEdgeShape[] = [];
        for (let e = this.first!; e !== edge; e = e.next!) {
            before.push(e.shape.clone());
        }
        const after: MultilineEdgeShape[] = [];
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
     * @param edge - edge of this multiline that contains the point
     * @param pt - split point
     * @param options - comparison options, see {@link ToleranceOptions}
     * @internal Helper of split() and addVertex()
     */
    splitEdgeShape(
        edge: MultilineEdge,
        pt: Point,
        options?: ToleranceOptions
    ): [MultilineEdgeShape | null, MultilineEdgeShape | null] {
        const shape = edge.shape;

        if (isLine(shape)) {
            // A line may only be the single edge of the multiline. Line.split(pt) returns two opposite rays:
            // the first one goes from the point back to infinity, the second one goes forward
            return shape.split(pt, options) as [Ray, Ray];
        }

        if (isRay(shape)) {
            if (edge === this.first && edge !== this.last) {
                // The first ray of the multiline is traversed from infinity towards its origin,
                // which is the start of the next edge. So its origin is the end of the edge,
                // the part before the point remains a ray and the part after the point is a segment
                if (shape.pt.equalTo(pt, options)) return [shape.clone(), null];
                return [new Ray(pt, shape.norm), new Segment(pt, shape.pt)];
            }
            // The last ray (or the single ray) is traversed from its origin to infinity.
            // Unlike Ray.split(), return null for the empty part to be consistent with segments and arcs
            if (shape.pt.equalTo(pt, options)) return [null, shape.clone()];
            return [new Segment(shape.pt, pt), new Ray(pt, shape.norm)];
        }

        // Segment or arc: split() already returns [head, tail] with null for empty part
        return (shape as Segment | Arc).split(pt, options);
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
     * @param polygon - clipping polygon
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns array of multilines inside the polygon, empty if there are none
     */
    clip(polygon: Polygon, options?: ToleranceOptions): this[] {
        if (this.isEmpty() || polygon.isEmpty()) return [];

        // Intersections are computed and applied per edge rather than collected into one
        // list for split(): split() looks up the edge by point, which picks the wrong edge
        // when the path revisits the same boundary point.
        const result: this[] = [];
        let chain: MultilineEdgeShape[] = [];
        const closeChain = () => {
            if (chain.length > 0) {
                result.push(this.create(chain));
                chain = [];
            }
        };

        for (const edge of this) {
            const ip: Point[] = Intersection.intersectEdge2Polygon(edge, polygon, options);
            let pieces = splitShapeByPoints(edge.shape, ip, options);
            if (isRay(edge.shape) && edge === this.first && edge !== this.last) {
                // splitShapeByPoints() returns pieces of a ray from its origin to infinity, but the first ray
                // of the multiline is traversed from infinity to its origin (see splitEdgeShape()).
                // Reverse the order of the pieces and the direction of each segment to keep
                // the direction of the multiline
                // Pieces of a ray are segments and a ray; only the segments are reversed here
                pieces = pieces.reverse().map(piece => (piece === null ? null : (piece as Segment).reverse()));
            }
            for (const piece of pieces) {
                // null marks an unbounded piece (tail of a ray or line), always outside a polygon.
                // setEdgeInclusion() uses ray shooting with library tolerance
                if (piece !== null && setEdgeInclusion(new Edge(piece), polygon, options) === INSIDE) {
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
     * @param pt
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    findEdgeByPoint(pt: Point, options?: ToleranceOptions): Edge<S> | undefined {
        let edgeFound;
        for (const edge of this) {
            if (edge.shape.contains(pt, options)) {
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
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment from the shape to this shape]
     * @internal
     */
    distanceFrom(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        if (isPoint(shape) || isSegment(shape) || isCircle(shape) || isArc(shape)) {
            return shape2multiline(shape, this, options);
        }
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Calculate distance and shortest segment from any shape to multiline
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment from this multiline to the shape]
     */
    distanceTo(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        if (isPoint(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isLine(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isCircle(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isSegment(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isArc(shape)) {
            const [dist, shortest_segment] = shape2multiline(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            const [dist, shortest_segment] = shape2multiline(new Polygon(shape), this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isMultiline(shape)) {
            return adoptDistance(this, multiline2multiline(this, shape, options));
        }

        reject1xShapes(shape);
        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Calculate intersection of multiline with other shape
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }
        if (isMultiline(shape)) {
            return adoptEach(this, Intersection.intersectMultiline2Multiline(this, shape, options));
        } else {
            reject1xShapes(shape);
            return adoptEach(this, Intersection.intersectShape2Multiline(shape, this, options));
        }
    }

    /**
     * Return true if multiline contains the shape: no point of shape lies outside
     * @param shape
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(shape: AnyShape, options?: ToleranceOptions): boolean {
        if (isPoint(shape)) {
            return this.edges.some(edge => edge.shape.contains(shape, options));
        }

        reject1xShapes(shape);
        throw Errors.UNSUPPORTED_SHAPE_TYPE;
    }

    /**
     * Returns new multiline translated by a vector, or by a pair of numbers (dx, dy), as the other shapes
     * @param args - translation vector, or dx and dy
     */
    translate(...args: [PointLike] | [number, number]): this {
        // Cast: TypeScript cannot spread a union of tuples into a rest parameter typed with the same union
        return this.create(this.edges.map(edge => edge.shape.translate(...(args as [number, number]))));
    }

    /**
     * Return new multiline rotated by given angle around given point
     * If point omitted, rotate around origin (0,0)
     * Positive value of angle defines rotation counterclockwise, negative - clockwise
     * @param angle - rotation angle in radians
     * @param center - rotation center, default is (0,0)
     * @returns new rotated multiline
     */
    rotate(angle = 0, center: PointLike = new Point()): this {
        return this.create(this.edges.map(edge => edge.shape.rotate(angle, center)));
    }

    /**
     * Return new multiline transformed using affine transformation matrix
     * Method does not support unbounded shapes
     * @param matrix - affine transformation matrix
     * @returns new multiline
     */
    transform(matrix: Matrix = new Matrix()): this {
        return this.create(this.edges.map(edge => edge.shape.transform(matrix)));
    }

    /**
     * Transform multiline into array of shapes
     */
    toShapes(): S[] {
        return this.edges.map(edge => edge.shape.clone() as S);
    }

    /**
     * Name of the class, as the name getter of the other shapes
     */
    get name(): 'multiline' {
        return 'multiline';
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     */
    toJSON(): ShapeJSON[] {
        return this.edges.map(edge => edge.toJSON());
    }

    /**
     * Return string to be inserted into 'points' attribute of <polyline> element
     */
    svgPoints(): string {
        return this.vertices.map(p => `${p.x},${p.y}`).join(' ');
    }

    /**
     * Return string to be assigned to 'd' attribute of <path> element.<br/>
     * A multiline may start or end with a {@link Ray | ray} or consist of a single
     * {@link Line | line}. These infinite parts cannot be drawn as is, so they are clipped
     * by the given box (usually the drawing area). If box is omitted, infinite parts are skipped:
     * a ray contributes only its origin vertex and a line produces an empty string.
     * @param [box] - drawing area used to clip infinite edges
     */
    dpath(box?: Box | Rect): string {
        if (this.isEmpty()) return '';

        // Infinite multiline made of a single line: draw the chord of the line inside the box
        if (isLine(this.first!.shape)) {
            if (box === undefined) return '';
            const ips = Intersection.intersectLine2Box(this.first!.shape, box);
            if (ips.length < 2) return ''; // line misses the box or only touches its corner
            return `M${ips[0].x},${ips[0].y} L${ips[1].x},${ips[1].y}`;
        }

        let dPathStr = '';
        for (const edge of this) {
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
                    // Segment or arc here: they have a start
                    dPathStr += `M${edge.start!.x},${edge.start!.y}`;
                }
                dPathStr += edge.svg();
            }
        }
        return dPathStr;
    }

    /**
     * Return string to draw multiline in svg.<br/>
     * Infinite parts of the multiline (rays or line) are clipped by the given box,
     * see {@link Multiline#dpath}. Without a box they are skipped.
     * @param attrs - an object with attributes for svg path element
     */
    svg(attrs?: SVGAttributes): string;
    /**
     * Return string to draw multiline in svg, with its infinite parts (rays or line) clipped by the given box,
     * see {@link Multiline#dpath}.
     * @param box - drawing area used to clip infinite edges
     * @param attrs - an object with attributes for svg path element
     */
    svg(box: Box | Rect, attrs?: SVGAttributes): string;
    svg(...args: unknown[]): string {
        // Backward compatible signature: svg(attrs) or svg(box, attrs)
        const box = isBox(args[0]) || isRect(args[0]) ? args[0] : undefined;
        const attrs = ((box ? args[1] : args[0]) || {}) as SVGAttributes;
        return `\n<path ${convertToString({fill: 'none', ...attrs})} d="\n${this.dpath(box)}" >\n</path>`;
    }
}

/**
 * Return the point where the ray leaves the box, i.e. the farthest point of the ray inside the box,
 * or undefined if the ray does not intersect the box
 * @param ray
 * @param box
 */
function rayExitPoint(ray: Ray, box: Box | Rect): Point | undefined {
    const line = new Line(ray.pt, ray.norm);
    // Intersect the supporting line with the box and keep points on the ray (Ray.contains uses library tolerance)
    const ips = (Intersection.intersectLine2Box(line, box) as Point[]).filter(pt => ray.contains(pt));
    let exitPoint;
    let maxDist = -1;
    for (const pt of ips) {
        const dist = ray.pt.distanceTo(pt)[0];
        if (dist > maxDist) {
            maxDist = dist;
            exitPoint = pt;
        }
    }
    return exitPoint;
}

/** Shape of an edge from its JSON. Other values are returned as they are */
function shapeFromJSON(json: ShapeJSON): MultilineEdgeShape {
    const shape = json as unknown as MultilineEdgeShape;
    switch (json?.name) {
        case 'segment':
            return new Segment(shape as Segment);
        case 'arc':
            return new Arc(shape as Arc);
        case 'ray':
            return new Ray(shape as Ray);
        case 'line':
            return new Line(shape as Line);
        default:
            return shape;
    }
}

// adopt() helpers (P3.8): pass results of another class through the receiver's adopt() hook.
// Arrays and [distance, segment] results are new objects built for this call, so they are updated
// in place. An owner without adopt() (a method borrowed with call(), as the compat Box does) keeps
// them unchanged. Each class module has its own copy on purpose: one shared helper sees every
// class at the same property read, which turned megamorphic and slowed distanceTo() and boolean
// operations by about 6% in mixed workloads.
// The owner is typed AdoptOwner: adopt() is missing on a borrowing owner.
/** Receiver of the adopt() helpers */
interface AdoptOwner {
    adopt?<T>(shape: T): T;
}

function adoptDistance(owner: object, result: DistanceResult): DistanceResult {
    if (result != null && result[1] != null && (owner as AdoptOwner).adopt !== undefined) {
        result[1] = (owner as AdoptOwner).adopt!(result[1]);
    }
    return result;
}

function adoptEach<T>(owner: object, list: T[]): T[] {
    if (list != null && (owner as AdoptOwner).adopt !== undefined) {
        for (let i = 0; i < list.length; i++) {
            const shape = list[i];
            if (shape != null) list[i] = (owner as AdoptOwner).adopt!(shape);
        }
    }
    return list;
}

function adoptOne<T>(owner: object, shape: T): T {
    return shape == null || (owner as AdoptOwner).adopt === undefined ? shape : (owner as AdoptOwner).adopt!(shape);
}

/** Constructor of a Multiline subclass, as create() calls it */
type MultilineConstructor<T> = new (shapes: MultilineEdgeShape[]) => T;

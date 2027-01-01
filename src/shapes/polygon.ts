/**
 * Created by Alex Bol on 3/15/2017.
 */

import {ray_shoot} from '../algorithms/ray_shooting';
import * as Intersection from '../algorithms/intersection';
import * as Relations from '../algorithms/relation';
import {
    addToIntPoints,
    calculateInclusionFlags,
    filterDuplicatedIntersections,
    getSortedArray,
    initializeInclusionFlags,
    insertBetweenIntPoints,
    splitByIntersections,
    edgeAfter
} from '../data_structures/smart_intersections';
import {Multiline} from './multiline';
import {intersectEdge2Edge} from '../algorithms/intersection';
import {INSIDE, BOUNDARY, ORIENTATION} from '../utils/constants';
import {convertToString} from '../utils/attributes';
import {Matrix} from '../math/matrix';
import {
    KIND,
    isArc,
    isBox,
    isCircle,
    isLine,
    isMultiline,
    isPoint,
    isPolygon,
    isRay,
    isRect,
    isSegment,
    kindOf
} from '../utils/kind';
import {Box} from '../math/box';
import {Point} from './point';
import {Segment} from './segment';
import {PlanarSet} from '../data_structures/planar_set';
import {Edge} from './edge';
import type {PolygonEdge} from './edge';
import {Face} from './face';
import {point2polygon, shape2polygon} from '../algorithms/distance_polygon';
import {shape2planarSet} from '../algorithms/distance_linear';
import {LT, getTolerance} from '../utils/utils';
import {Errors} from '../utils/errors';
import {reject1xShapes, rejectNonShape} from '../utils/legacy';
import type {Orientation} from '../utils/constants';
import type {SVGAttributes} from '../utils/attributes';
import type {Circle} from './circle';
import type {Line} from './line';
import type {Rect} from './rect';
import type {FaceArgs, LoopOfShapes, NumericPair} from './face';
import type {ShapeJSON} from './shape';
import type {AnyShape, DistanceResult, IntersectionPoint, Intersections, PointLike, ToleranceOptions} from '../types';
import type {MultilineEdge} from './edge';

/** Several loops: each one a loop of shapes, or (GeoJSON style) an array of loops of numeric pairs */
export type MultiLoopOfShapes = Array<LoopOfShapes | NumericPair[][]>;

/**
 * Class representing a polygon.<br/>
 * Polygon in FlattenJS is a multipolygon comprised from a set of {@link Face | faces}. <br/>
 * Face, in turn, is a closed loop of {@link Edge | edges}, where edge may be segment or circular arc<br/>
 *
 * @example
 * import {Circle, Point, Polygon} from '@flatten-js/core';
 *
 * const polygon = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * polygon.area(); // => 100
 * polygon.contains(new Point(5, 5)); // => true
 *
 * // A hole is a face with the opposite orientation
 * polygon.addFace(new Circle(new Point(5, 5), 1)).reverse();
 * polygon.faces.size; // => 2
 * polygon.contains(new Point(5, 5)); // => false
 */
export class Polygon {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'polygon' {
        return 'polygon';
    }

    /** Container of faces (closed loops), may be empty */
    declare faces: PlanarSet<Face>;
    /** Container of edges */
    declare edges: PlanarSet<PolygonEdge>;

    /**
     * Constructor creates new instance of polygon. With no arguments new polygon is empty.<br/>
     * Constructor accepts as argument array that define loop of shapes
     * or array of arrays in case of multi polygon <br/>
     * Loop may be defined in different ways: <br/>
     * - array of shapes of type Segment or Arc <br/>
     * - array of points (Point) <br/>
     * - array of numeric pairs which represent points <br/>
     * - box or circle object <br/>
     * Alternatively, it is possible to use polygon.addFace method
     * @param loops - array of shapes or array of arrays
     */
    constructor(loops?: LoopOfShapes | MultiLoopOfShapes | Circle | Box | Rect);
    // Constructor arguments are parsed at runtime, as in 1.x; the overload above is the typed form
    constructor(...args: unknown[]) {
        this.faces = new PlanarSet<Face>();
        this.edges = new PlanarSet<PolygonEdge>();

        /* It may be array of something that may represent one loop (face) or
         array of arrays that represent multiple loops
         */
        if (
            args.length === 1 &&
            ((args[0] instanceof Array && args[0].length > 0) || isCircle(args[0]) || isBox(args[0]) || isRect(args[0]))
        ) {
            const argsArray = args[0] as unknown[] | Circle | Box | Rect;
            if (
                args[0] instanceof Array &&
                args[0].every(loop => {
                    return loop instanceof Array;
                })
            ) {
                const loops = args[0] as unknown[][];
                if (
                    loops.every(el => {
                        return (
                            el instanceof Array &&
                            el.length === 2 &&
                            typeof el[0] === 'number' &&
                            typeof el[1] === 'number'
                        );
                    })
                ) {
                    this.addFace(loops as NumericPair[]); // one-loop polygon as array of pairs of numbers
                } else {
                    for (const loop of loops) {
                        // multi-loop polygon
                        /* Check extra level of nesting for GeoJSON-style multi polygons */
                        if (
                            loop instanceof Array &&
                            loop[0] instanceof Array &&
                            loop[0].every(el => {
                                return (
                                    el instanceof Array &&
                                    el.length === 2 &&
                                    typeof el[0] === 'number' &&
                                    typeof el[1] === 'number'
                                );
                            })
                        ) {
                            for (const loop1 of loop as NumericPair[][]) {
                                this.addFace(loop1);
                            }
                        } else {
                            this.addFace(loop as LoopOfShapes);
                        }
                    }
                }
            } else {
                this.addFace(argsArray as LoopOfShapes | Circle | Box | Rect); // one-loop polygon
            }
        } else {
            reject1xShapes(...args);
        }
    }

    /**
     * (Getter) Returns bounding box of the polygon
     */
    get box(): Box {
        return [...this.faces].reduce((acc, face) => acc.merge(face.box), new Box());
    }

    /**
     * (Getter) Returns array of vertices
     */
    get vertices(): Point[] {
        return [...this.faces].flatMap(face => face.vertices);
        // return [...this.edges].map(edge => edge.start);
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
     * Builds a new Polygon of the same class as this one, passing the arguments to its constructor.
     * Methods that return a polygon build it here, so a subclass gets instances of the subclass back.
     * Methods always call it with no arguments and then add faces. Override it in a subclass whose
     * constructor takes different arguments.
     * @returns new instance of this.constructor
     */
    create(): this {
        return new (this.constructor as PolygonConstructor<this>)();
    }

    /**
     * Create new cloned instance of the polygon
     */
    clone(): this {
        const polygon = this.create();
        for (const face of this.faces) {
            polygon.addFace(face.shapes);
        }
        return polygon;
    }

    /**
     * Create a polygon from an array of polygons. Each polygon is an outer face with all containing inner faces
     * @param polygons
     * @internal
     */
    createFromArray(polygons: Polygon[]): this {
        const newPolygon = this.create();
        polygons.forEach(polygon => [...polygon.faces].forEach(face => newPolygon.addFace(face.shapes)));
        return newPolygon;
    }

    /**
     * Return true is polygon has no edges or faces
     */
    isEmpty(): boolean {
        return this.edges.size === 0 || this.faces.size === 0;
    }

    /**
     * Return true if polygon is valid for boolean operations
     * Polygon is valid if <br/>
     * 1. All faces are simple polygons (there are no self-intersected polygons).
     * A face may touch itself at a point, but its edges may not cross or overlap <br/>
     * 2. All faces are orientable and there is no island inside island or hole inside hole - TODO <br/>
     * 3. There is no intersections between faces (excluding touching) - TODO <br/>
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isValid(options?: ToleranceOptions): boolean {
        let valid = true;
        // 1. Polygon is invalid if at least one face is not simple
        for (const face of this.faces) {
            if (!face.isSimple(this.edges, options)) {
                valid = false;
                break;
            }
        }
        // 2. TODO: check if no island inside island and no hole inside hole
        // 3. TODO: check the there is no intersection between faces
        return valid;
    }

    /**
     * Returns area of the polygon. Area of an island will be added, area of a hole will be subtracted
     */
    area(): number {
        const signedArea = [...this.faces].reduce((acc, face) => acc + face.signedArea(), 0);
        return Math.abs(signedArea);
    }

    /**
     * Add a new face to polygon. Returns added face
     * @param args -  new face may be create with one of the following ways: <br/>
     * 1) array of points that describe closed path (edges are segments) <br/>
     * 2) array of shapes (segments and arcs) which describe closed path <br/>
     * 3) circle - will be added as counterclockwise arc <br/>
     * 4) box - will be added as counterclockwise rectangle <br/>
     * You can chain method face.reverse() is you need to change direction of the created face <br/>
     * If all the points are equal within the tolerance, the new face has no edges: it is returned, but not added to
     * the polygon
     */
    addFace(...args: FaceArgs): Face {
        const face = new Face(this, ...args);
        // A face without edges has an empty box and breaks everything that walks its edges (issue #350)
        if (!face.isEmpty()) {
            this.faces.add(face);
        }
        return face;
    }

    /**
     * Delete existing face from polygon
     * @param face Face to be deleted
     */
    deleteFace(face: Face): boolean {
        for (const edge of face) {
            this.edges.delete(edge);
        }
        return this.faces.delete(face);
    }

    /**
     * Clear all faces and create new faces from edges
     * @internal
     */
    recreateFaces(): void {
        // Remove all faces
        this.faces.clear();
        for (const edge of this.edges) {
            // Marks the edge as not assigned to a face yet (until addFace() below links it again)
            (edge as Edge).face = undefined;
        }

        // Restore faces
        let first: PolygonEdge | undefined;
        let unassignedEdgeFound = true;
        while (unassignedEdgeFound) {
            unassignedEdgeFound = false;
            for (const edge of this.edges) {
                if ((edge as Edge).face === undefined) {
                    first = edge;
                    unassignedEdgeFound = true;
                    break;
                }
            }

            if (unassignedEdgeFound) {
                let last = first!;
                do {
                    last = last.next;
                } while (last.next !== first);

                this.addFace(first!, last);
            }
        }
    }

    /**
     * Delete chain of edges from the face.
     * @param face Face to remove chain
     * @param edgeFrom Start of the chain of edges to be removed
     * @param edgeTo End of the chain of edges to be removed
     * @internal
     */
    removeChain(face: Face, edgeFrom: PolygonEdge, edgeTo: PolygonEdge): void {
        // Special case: all edges removed
        if (edgeTo.next === edgeFrom) {
            this.deleteFace(face);
            return;
        }
        for (let edge = edgeFrom; edge !== edgeTo.next; edge = edge.next) {
            face.remove(edge);
            this.edges.delete(edge); // delete from PlanarSet of edges and update index
            if (face.isEmpty()) {
                this.deleteFace(face); // delete from PlanarSet of faces and update index
                break;
            }
        }
    }

    /**
     * Add point as a new vertex and split edge. Point supposed to belong to an edge.
     * When edge is split, new edge created from the start of the edge to the new vertex
     * and inserted before current edge.
     * Current edge is trimmed and updated.
     * Method returns new edge added. If no edge added, it returns edge before vertex
     * @param pt Point to be added as a new vertex
     * @param edge Edge to be split with new vertex and then trimmed from start
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    addVertex(pt: Point, edge: PolygonEdge, options?: ToleranceOptions): PolygonEdge {
        const shapes = edge.shape.split(pt, options);
        // if (shapes.length < 2) return;

        if (shapes[0] === null)
            // point incident to edge start vertex, return previous edge
            return edge.prev;

        if (shapes[1] === null)
            // point incident to edge end vertex, return edge itself
            return edge;

        // Linked into the face by insert() below
        const newEdge = new Edge(shapes[0]) as PolygonEdge;
        const edgeBefore = edge.prev;

        /* Insert first split edge into linked list after edgeBefore */
        edge.face.insert(newEdge, edgeBefore);

        // Remove old edge from edges container and 2d index
        this.edges.delete(edge);

        // Insert new edge to the edges container and 2d index
        this.edges.add(newEdge);

        // Update edge shape with second split edge keeping links
        edge.shape = shapes[1];

        if (edge === edge.face.first) {
            // The face starts at the new vertex now, and the new edge is its last one
            edge.face.setArcLength();
        } else {
            edge.face.setOneEdgeArcLength(edge);
        }

        // Add updated edge to the edges container and 2d index
        this.edges.add(edge);

        return newEdge;
    }

    /**
     * Merge given edge with next edge and remove vertex between them
     * @param edge
     * @internal
     */
    removeEndVertex(edge: PolygonEdge): void {
        const edge_next = edge.next;
        if (edge_next === edge) return;
        const face = edge.face;
        // Both indexes are keyed by box: take the old boxes out before the edge changes
        this.edges.delete(edge);
        this.edges.delete(edge_next);
        this.faces.index.remove(face.box, face);

        face.merge_with_next_edge(edge);
        face._box = undefined;
        face._orientation = undefined;

        this.edges.add(edge);
        // Through the index and not delete() and add(), to keep the order of the faces
        this.faces.index.insert(face.box, face);
    }

    /**
     * Cut polygon with multiline and return a new polygon
     * The cutting is done by intersection of multiline with edges of the polygon.
     * @throws {Error} OPERATION_IS_NOT_SUPPORTED if the multiline crosses or touches itself
     * @param multiline
     * @param options - comparison options, see {@link ToleranceOptions}
     *
     * @example
     * import {Line, Multiline, Point, Polygon} from '@flatten-js/core';
     *
     * const square = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
     * const line = new Line(new Point(4, 0), new Point(4, 10));
     * const parts = square.cut(new Multiline([line])).splitToIslands();
     * parts.map(part => part.area()).sort(); // => [40, 60]
     */
    cut(multiline: Multiline, options?: ToleranceOptions): this {
        if (crossesItself(multiline, options)) throw Errors.OPERATION_IS_NOT_SUPPORTED;

        const polygons = this.splitToIslands(options);
        const result = polygons
            .flatMap(polygon => polygon._cutSingleIsland(multiline, options))
            .filter(polygon => polygon.isValid(options) && polygon.isEmpty() === false);
        return this.createFromArray(result);
    }

    /**
     * Cut polygon with multiline and return a new polygon
     * @param inputMultiline
     * @param options - comparison options, see {@link ToleranceOptions}
     * @internal Helper of cut()
     */
    _cutSingleIsland(inputMultiline: Multiline, options?: ToleranceOptions): this {
        const newPoly = this.clone();
        const multiline = inputMultiline.clone();

        // smart intersections
        // 1: points on the multiline, 2: points on the polygon
        const intersections: Intersections<MultilineEdge, PolygonEdge> = {
            int_points1: [],
            int_points2: [],
            int_points1_sorted: [],
            int_points2_sorted: []
        };

        // intersect each edge of multiline with each edge of the polygon
        // and create smart intersections
        for (const edge1 of multiline.edges) {
            for (const edge2 of newPoly.edges) {
                const ip: Point[] = intersectEdge2Edge(edge1, edge2, options);
                // for each intersection point
                for (const pt of ip) {
                    addToIntPoints(edge1, pt, intersections.int_points1, options);
                    addToIntPoints(edge2, pt, intersections.int_points2, options);
                }
            }
        }

        // No intersections - return a copy of the original polygon
        if (intersections.int_points1.length === 0) return newPoly;

        // sort smart intersections
        intersections.int_points1_sorted = getSortedArray(intersections.int_points1);
        intersections.int_points2_sorted = getSortedArray(intersections.int_points2);

        // split by intersection points
        splitByIntersections(multiline, intersections.int_points1_sorted, options);
        splitByIntersections(newPoly, intersections.int_points2_sorted, options);

        // filter duplicated intersection points
        filterDuplicatedIntersections(intersections, options);

        // sort intersection points again after filtering
        intersections.int_points1_sorted = getSortedArray(intersections.int_points1);
        intersections.int_points2_sorted = getSortedArray(intersections.int_points2);

        // initialize inclusion flags for edges of multiline incident to intersections
        initializeInclusionFlags(intersections.int_points1);

        // calculate inclusion flag for edges of multiline incident to intersections
        calculateInclusionFlags(intersections.int_points1, newPoly, options);

        // filter intersections between two edges that got same inclusion flag
        for (const int_point1 of intersections.int_points1_sorted) {
            if (
                int_point1.edge_before &&
                int_point1.edge_after &&
                int_point1.edge_before.bv === int_point1.edge_after.bv
            ) {
                // Mark both points of the pair; the filters below drop them
                intersections.int_points2[int_point1.id].id = -1;
                int_point1.id = -1;
            }
        }
        intersections.int_points1 = intersections.int_points1.filter(int_point => int_point.id >= 0);
        intersections.int_points2 = intersections.int_points2.filter(int_point => int_point.id >= 0);
        intersections.int_points1.forEach((int_point, index) => {
            int_point.id = index;
        });
        intersections.int_points2.forEach((int_point, index) => {
            int_point.id = index;
        });

        // No intersections left after filtering - return a copy of the original polygon
        if (intersections.int_points1.length === 0) return newPoly;

        // sort intersection points 3d time after filtering
        intersections.int_points1_sorted = getSortedArray(intersections.int_points1);
        intersections.int_points2_sorted = getSortedArray(intersections.int_points2);

        // Add new inner edges between intersection points
        let int_point1_prev: IntersectionPoint<MultilineEdge>;
        let int_point1_curr: IntersectionPoint<MultilineEdge>;
        for (let i = 1; i < intersections.int_points1_sorted.length; i++) {
            int_point1_curr = intersections.int_points1_sorted[i];
            int_point1_prev = intersections.int_points1_sorted[i - 1];
            if (int_point1_curr.edge_before && int_point1_curr.edge_before.bv === INSIDE) {
                const edgeFrom = edgeAfter(int_point1_prev);
                const edgeTo = int_point1_curr.edge_before;
                // Edges of the multiline between two intersection points: they become polygon edges,
                // linked into rings by insertBetweenIntPoints() and recreateFaces()
                let newEdges = multiline.getChain(edgeFrom, edgeTo) as unknown as PolygonEdge[];
                insertBetweenIntPoints(
                    intersections.int_points2[int_point1_prev.id],
                    intersections.int_points2[int_point1_curr.id],
                    newEdges
                );
                newEdges.forEach(edge => newPoly.edges.add(edge));

                newEdges = newEdges.reverse().map(edge => new Edge(edge.shape.reverse()) as PolygonEdge);
                for (let k = 0; k < newEdges.length - 1; k++) {
                    newEdges[k].next = newEdges[k + 1];
                    newEdges[k + 1].prev = newEdges[k];
                }
                insertBetweenIntPoints(
                    intersections.int_points2[int_point1_curr.id],
                    intersections.int_points2[int_point1_prev.id],
                    newEdges
                );
                newEdges.forEach(edge => newPoly.edges.add(edge));
            }
        }

        // Recreate faces
        newPoly.recreateFaces();

        return newPoly;
    }

    /**
     * A special case of cut() function
     * The return is a polygon cut with line
     * @param line - cutting line
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns newPoly - resulted polygon
     */
    cutWithLine(line: Line, options?: ToleranceOptions): this {
        const multiline = new Multiline([line]);
        return this.cut(multiline, options);
    }

    /**
     * Returns the first found edge of polygon that contains given point
     * If point is a vertex, return the edge where the point is an end vertex, not a start one
     * @param pt
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    findEdgeByPoint(pt: Point, options?: ToleranceOptions): PolygonEdge | undefined {
        let edge;
        for (const face of this.faces) {
            edge = face.findEdgeByPoint(pt, options);
            if (edge !== undefined) break;
        }
        return edge;
    }

    /**
     * Split polygon into an array of islands with their contained holes.
     * The largest face defines the outer orientation; opposite-oriented faces represent voids.
     * Holes not contained in any island are omitted from the result, without changing
     * their orientation or the input polygon. This method does not clip overlapping faces.
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    splitToIslands(options?: ToleranceOptions): this[] {
        if (this.isEmpty()) return []; // return empty array if polygon is empty
        const polygons = this.toArray(); // split into array of one-loop polygons
        /* Sort polygons by area in descending order */
        polygons.sort((polygon1, polygon2) => polygon2.area() - polygon1.area());
        /* define orientation of the island by orientation of the first polygon in array */
        const orientation = [...polygons[0].faces][0].orientation(options);
        /* Create output array from polygons with same orientation as a first polygon (array of islands) */
        const newPolygons = polygons.filter(polygon => [...polygon.faces][0].orientation(options) === orientation);
        for (const polygon of polygons) {
            const face = [...polygon.faces][0];
            if (face.orientation(options) === orientation) continue; // skip same orientation
            /* Proceed with opposite orientation */
            /* Look if any of island polygons contains tested polygon as a hole */
            for (const islandPolygon of newPolygons) {
                if (face.shapes.every(shape => islandPolygon.contains(shape, options))) {
                    islandPolygon.addFace(face.shapes); // add polygon as a hole in islandPolygon
                    break;
                }
            }
            // An uncontained hole is a void outside the islands and contributes no filled region.
        }
        return newPolygons;
    }

    /**
     * Rearrange polygon to ensure that all outer faces go first and all inner faces (holes) go after
     * @param options - comparison options, see {@link ToleranceOptions}
     * @internal
     */
    rearrange(options?: ToleranceOptions): this {
        if (this.faces.size <= 1) return this.clone();
        const islands = this.splitToIslands(options);
        const newPolygon = this.create();
        islands.forEach(island => {
            island.faces.forEach(face => newPolygon.addFace(face.shapes));
        });
        return newPolygon;
    }

    /**
     * Helper method to get orientation of the polygon as the first face orientation
     * Assume that polygon is properly arranged and the first face is the outer face
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    orientation(options?: ToleranceOptions): Orientation {
        if (this.isEmpty()) return ORIENTATION.NOT_ORIENTABLE;
        return [...this.faces][0].orientation(options);
    }

    /**
     * Helper method to check if face is outer face of the polygon
     * @param face - face to check
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isOuter(face: Face, options?: ToleranceOptions): boolean {
        return face.orientation(options) === this.orientation(options);
    }

    /**
     * Helper method to check if a polygon is a multi-polygon (has more than one outer face)
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isMultiPolygon(options?: ToleranceOptions): boolean {
        let outerCounter = 0;
        this.faces.forEach(face => {
            if (this.isOuter(face, options)) outerCounter++;
        });
        return outerCounter > 1;
    }

    /**
     * Reverse orientation of all faces to opposite
     */
    reverse(): this {
        for (const face of this.faces) {
            face.reverse();
        }
        return this;
    }

    /**
     * Returns true if polygon contains shape: no point of shape lay outside of the polygon,
     * false otherwise
     * @param shape - test shape
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    contains(shape: AnyShape, options?: ToleranceOptions): boolean {
        if (isPoint(shape)) {
            const rel = ray_shoot(this, shape, options);
            return rel === INSIDE || rel === BOUNDARY;
        } else {
            return Relations.cover(this, shape, options);
        }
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
        if (isPoint(shape)) {
            return point2polygon(shape, this, options);
        }
        if (isSegment(shape) || isLine(shape) || isCircle(shape) || isArc(shape)) {
            return shape2polygon(shape, this, options);
        }
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Return distance and shortest segment between polygon and other shape as array [distance, shortest_segment]
     * @param shape Shape of one of the types Point, Circle, Line, Segment, Arc, Rect or Polygon
     * @param options - comparison options, see {@link ToleranceOptions}
     * @returns [distance, shortest segment from this polygon to the shape]
     */
    distanceTo(shape: AnyShape, options?: ToleranceOptions): DistanceResult {
        if (isPoint(shape)) {
            const [dist, shortest_segment] = point2polygon(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isCircle(shape) || isLine(shape) || isSegment(shape) || isArc(shape)) {
            const [dist, shortest_segment] = shape2polygon(shape, this, options);
            return adoptDistance(this, [dist, shortest_segment.reverse()]);
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }

        if (isRect(shape)) {
            return this.distanceTo(new Polygon(shape), options);
        }

        /* this method is bit faster */
        if (isPolygon(shape)) {
            let min_dist_and_segment: DistanceResult = [Number.POSITIVE_INFINITY, new Segment()];
            let dist, shortest_segment;

            for (const edge of this.edges) {
                // let [dist, shortest_segment] = Distance.shape2polygon(edge.shape, shape);
                const min_stop = min_dist_and_segment[0];
                [dist, shortest_segment] = shape2planarSet(edge.shape, shape.edges, min_stop, options);
                if (LT(dist, min_stop, options)) {
                    min_dist_and_segment = [dist, shortest_segment];
                }
            }
            return adoptDistance(this, min_dist_and_segment);
        }
        rejectNonShape(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as DistanceResult;
    }

    /**
     * Return array of intersection points between polygon and other shape
     * @param shape Shape of the one of supported types <br/>
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    intersect(shape: AnyShape, options?: ToleranceOptions): Point[] {
        if (isPoint(shape)) {
            return adoptEach(this, this.contains(shape, options) ? [shape] : []);
        }

        if (isLine(shape)) {
            return adoptEach(this, Intersection.intersectLine2Polygon(shape, this, options));
        }

        if (isRay(shape)) {
            return adoptEach(this, Intersection.intersectRay2Polygon(shape, this, options));
        }

        if (isCircle(shape)) {
            return adoptEach(this, Intersection.intersectCircle2Polygon(shape, this, options));
        }

        if (isSegment(shape)) {
            return adoptEach(this, Intersection.intersectSegment2Polygon(shape, this, options));
        }

        if (isArc(shape)) {
            return adoptEach(this, Intersection.intersectArc2Polygon(shape, this, options));
        }

        if (isPolygon(shape)) {
            return adoptEach(this, Intersection.intersectPolygon2Polygon(shape, this, options));
        }

        if (isMultiline(shape)) {
            return adoptEach(this, Intersection.intersectMultiline2Polygon(shape, this, options));
        }

        if (isBox(shape)) {
            throw Errors.BOX_IS_NOT_A_SHAPE;
        }
        // A Vector is not a shape (P3.16)
        if (kindOf(shape) === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
        reject1xShapes(shape);
        // Other shapes are not supported: undefined, as in 1.x
        return undefined as unknown as Point[];
    }

    /**
     * Returns new polygon translated by a vector, or by a pair of numbers (dx, dy), as the other shapes
     * @param args - translation vector, or dx and dy
     */
    translate(...args: [PointLike] | [number, number]): this {
        const newPolygon = this.create();
        for (const face of this.faces) {
            // Cast: TypeScript cannot spread a union of tuples into a rest parameter typed with the same union
            newPolygon.addFace(face.shapes.map(shape => shape.translate(...(args as [number, number]))));
        }
        return newPolygon;
    }

    /**
     * Return new polygon rotated by given angle around given point
     * If point omitted, rotate around origin (0,0)
     * Positive value of angle defines rotation counterclockwise, negative - clockwise
     * @param angle - rotation angle in radians
     * @param center - rotation center, default is (0,0)
     * @returns new rotated polygon
     */
    rotate(angle = 0, center: PointLike = new Point()): this {
        const newPolygon = this.create();
        for (const face of this.faces) {
            newPolygon.addFace(face.shapes.map(shape => shape.rotate(angle, center)));
        }
        return newPolygon;
    }

    /**
     * Return new polygon with coordinates multiplied by scaling factor
     * @param sx - x-axis scaling factor
     * @param sy - y-axis scaling factor
     */
    scale(sx: number, sy: number): this {
        const newPolygon = this.create();
        for (const face of this.faces) {
            newPolygon.addFace(face.shapes.map(shape => shape.scale(sx, sy)));
        }
        return newPolygon;
    }

    /**
     * Return new polygon transformed using affine transformation matrix
     * @param matrix - affine transformation matrix
     * @returns new polygon
     */
    transform(matrix: Matrix = new Matrix()): this {
        const newPolygon = this.create();
        for (const face of this.faces) {
            newPolygon.addFace(face.shapes.map(shape => shape.transform(matrix)));
        }
        return newPolygon;
    }

    /**
     * Name of the class, as the name getter of the other shapes
     */
    get name(): 'polygon' {
        return 'polygon';
    }

    /**
     * This method returns an object that defines how data will be
     * serialized when called JSON.stringify() method
     */
    toJSON(): ShapeJSON[][] {
        return [...this.faces].map(face => face.toJSON());
    }

    /**
     * Transform all faces into array of polygons
     */
    toArray(): this[] {
        return [...this.faces].map(face => {
            const polygon = this.create();
            polygon.addFace(face.shapes);
            return polygon;
        });
    }

    /**
     * Return string to be assigned to 'd' attribute of <path> element
     */
    dpath(): string {
        return [...this.faces].reduce((acc, face) => acc + face.svg(), '');
    }

    /**
     * Return string to draw polygon in svg
     * @param attrs  - an object with attributes for svg path element
     */
    svg(attrs: SVGAttributes = {}): string {
        let svgStr = `\n<path ${convertToString({fillRule: 'evenodd', fill: 'lightcyan', ...attrs})} d="`;
        for (const face of this.faces) {
            svgStr += `\n${face.svg()}`;
        }
        svgStr += `" >\n</path>`;
        return svgStr;
    }
}

/** True if edges of a multiline have a common point, except the vertex between two neighbors */
function crossesItself(multiline: Multiline, options?: ToleranceOptions): boolean {
    const edges = multiline.edges;
    // Without options the boxes are compared exactly; a given tolerance can be wider than the gap between them
    const margin = options === undefined ? 0 : getTolerance(options);
    const boxes = edges.map(edge => edge.box.extend(margin));
    for (let i = 0; i < edges.length; i++) {
        for (let j = i + 1; j < edges.length; j++) {
            if (boxes[i].not_intersect(boxes[j])) continue;
            const ip: Point[] = edges[i].shape.intersect(edges[j].shape, options);
            if (ip.some(pt => j > i + 1 || !edges[j].start!.equalTo(pt, options))) return true;
        }
    }
    return false;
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

/** Constructor of a Polygon subclass, as create() calls it */
type PolygonConstructor<T> = new () => T;

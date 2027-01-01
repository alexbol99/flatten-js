/**
 * Created by Alex Bol on 3/17/2017.
 */

import CircularLinkedList from '../data_structures/circular_linked_list';
import {CCW, ORIENTATION, PIx2} from '../utils/constants';
import {KIND, isArc, isBox, isCircle, isEdge, isFace, isPoint, isRect, isSegment} from '../utils/kind';
import {reject1xShapes} from '../utils/legacy';
import {Box} from '../math/box';
import {Vector} from '../math/vector';
import {Point} from './point';
import {Segment} from './segment';
import {Arc} from './arc';
import {Edge} from './edge';
import type {ArcLengthOwner, PolygonEdge} from './edge';
import {Polygon} from './polygon';
import {EQ, EQ_0, LT, searchMargin} from '../utils/utils';
import type {Orientation} from '../utils/constants';
import type {Circle} from './circle';
import type {Rect} from './rect';
import type {PlanarSet} from '../data_structures/planar_set';
import type {ShapeJSON} from './shape';
import type {ToleranceOptions} from '../types';

/** A point given as a pair of numbers */
export type NumericPair = [number, number];

/**
 * A closed loop given as an array of points, of pairs of numbers, or of segments and arcs
 * (or their JSON, as <code>polygon.toJSON()</code> writes it)
 */
export type LoopOfShapes = Array<Point | NumericPair | Segment | Arc | ShapeJSON>;

/**
 * Arguments of a new face after the polygon: a loop, a face to copy, a circle, a box or
 * a rectangle, or the first and the last edges of a loop already linked (used by boolean operations)
 */
export type FaceArgs = [loop: LoopOfShapes | Face | Circle | Box | Rect] | [first: Edge, last: Edge];

/**
 * Class representing a face (closed loop) in a {@link Polygon | polygon} object.
 * Face is a circular bidirectionally linked list of {@link Edge | edges}.
 * Face object cannot be instantiated with a constructor.
 * Instead, use {@link Polygon#addFace | polygon.addFace()} method.
 * <br/>
 * Note, that face only set entry point to the linked list of edges but does not contain edges by itself.
 * Container of edges is a property of the polygon object. <br/>
 *
 * @example
 * import {Polygon} from '@flatten-js/core';
 *
 * const polygon = new Polygon([[0, 0], [10, 0], [10, 5], [0, 5]]);
 * const [face] = polygon.faces;
 * face.perimeter; // => 30
 *
 * // A face is iterable
 * let length = 0;
 * for (const edge of face) length += edge.shape.length;
 * length; // => 30
 *
 * // Its edges are also linked to each other, starting from face.first
 * face.first.next.shape.length; // => 5
 * face.last.next === face.first; // => true
 */
export class Face extends CircularLinkedList<PolygonEdge> {
    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     * @internal
     */
    get [KIND](): 'face' {
        return 'face';
    }

    /**
     * Reference to the first edge in face. Typed as set: a face of a polygon is never empty
     * (polygon.addFace() with no arguments is not part of the typed API)
     */
    declare first: PolygonEdge;
    /** Reference to the last edge in face */
    declare last: PolygonEdge;
    /**
     * Cached bounding box
     * @internal
     */
    declare _box: Box | undefined;
    /**
     * Cached orientation
     * @internal
     */
    declare _orientation: Orientation | undefined;

    /**
     * Face is not built with its constructor, but with {@link Polygon#addFace | polygon.addFace()}
     * @param polygon - polygon whose edges container gets the edges of the face
     * @param args - loop of the face, as {@link Polygon#addFace} takes it
     */
    constructor(polygon: Polygon, ...args: FaceArgs) {
        super(); // construct empty list of edges

        this._box = undefined; // new Box();
        this._orientation = undefined;

        // An empty face: not part of the typed API, kept at runtime as in 1.x
        if ((args as unknown[]).length === 0) {
            return;
        }

        /* If passed an array it supposed to be:
         1) array of shapes that performs close loop or
         2) array of points that performs set of vertices
         */
        if (args.length === 1) {
            if (args[0] instanceof Array) {
                // let argsArray = args[0];
                const shapes: unknown[] = args[0]; // argsArray[0];
                if (shapes.length === 0) return;

                /* array of Points */
                if (
                    shapes.every(shape => {
                        return isPoint(shape);
                    })
                ) {
                    const segments = Face.points2segments(shapes as Point[]);
                    this.shapes2face(polygon.edges, segments);
                }
                /* array of points as pairs of numbers */
                else if (
                    shapes.every(shape => {
                        return shape instanceof Array && shape.length === 2;
                    })
                ) {
                    const points = (shapes as NumericPair[]).map(shape => new Point(shape[0], shape[1]));
                    const segments = Face.points2segments(points);
                    this.shapes2face(polygon.edges, segments);
                }
                /* array of segments ot arcs */
                else if (
                    shapes.every(shape => {
                        return isSegment(shape) || isArc(shape);
                    })
                ) {
                    this.shapes2face(polygon.edges, shapes as Array<Segment | Arc>);
                }
                // this is from JSON.parse object
                else if (
                    shapes.every(shape => {
                        return (shape as ShapeJSON).name === 'segment' || (shape as ShapeJSON).name === 'arc';
                    })
                ) {
                    const flattenShapes: Array<Segment | Arc> = [];
                    for (const shape of shapes as ShapeJSON[]) {
                        let flattenShape;
                        // Segment-like and arc-like objects, as the constructors parse them
                        if (shape.name === 'segment') {
                            flattenShape = new Segment(shape as unknown as Segment);
                        } else {
                            flattenShape = new Arc(shape as unknown as Arc);
                        }
                        flattenShapes.push(flattenShape);
                    }
                    this.shapes2face(polygon.edges, flattenShapes);
                } else {
                    reject1xShapes(shapes);
                }
            }
            /* Create new face and copy edges into polygon.edges set */
            else if (isFace(args[0])) {
                const face = args[0];
                this.first = face.first;
                this.last = face.last;
                for (const edge of face) {
                    polygon.edges.add(edge);
                }
            }
            /* Instantiate face from a circle in CCW orientation */
            else if (isCircle(args[0])) {
                this.shapes2face(polygon.edges, [args[0].toArc(CCW)]);
            }
            /* Instantiate face from a box or a rectangle in CCW orientation */
            else if (isBox(args[0]) || isRect(args[0])) {
                const box = args[0];
                this.shapes2face(polygon.edges, [
                    new Segment(new Point(box.xmin, box.ymin), new Point(box.xmax, box.ymin)),
                    new Segment(new Point(box.xmax, box.ymin), new Point(box.xmax, box.ymax)),
                    new Segment(new Point(box.xmax, box.ymax), new Point(box.xmin, box.ymax)),
                    new Segment(new Point(box.xmin, box.ymax), new Point(box.xmin, box.ymin))
                ]);
            } else {
                reject1xShapes(args[0]);
            }
        }
        /* If passed two edges, consider them as start and end of the face loop */
        /* THIS METHOD WILL BE USED BY BOOLEAN OPERATIONS */
        /* Assume that edges already copied to polygon.edges set in the clip algorithm !!! */
        if (args.length === 2 && isEdge(args[0]) && isEdge(args[1])) {
            this.first = args[0] as PolygonEdge; // first edge in face or undefined
            this.last = args[1] as PolygonEdge; // last edge in face or undefined
            this.last.next = this.first;
            this.first.prev = this.last;

            // set arc length
            this.setArcLength();

            // this.box = this.getBox();
            // this.orientation = this.getOrientation();      // face direction cw or ccw
        }
    }

    /**
     * Return array of edges from first to last
     */
    get edges(): PolygonEdge[] {
        return this.toArray();
    }

    /**
     * Return array of vertices from first to last
     */
    get vertices(): Point[] {
        return this.edges.map(edge => edge.shape.start.clone());
    }

    /**
     * Return array of shapes which comprise the face
     */
    get shapes(): Array<Segment | Arc> {
        return this.edges.map(edge => edge.shape.clone());
    }

    /**
     * Return bounding box of the face
     */
    get box(): Box {
        if (this._box === undefined) {
            let box = new Box();
            for (const edge of this) {
                box = box.merge(edge.box);
            }
            this._box = box;
        }
        return this._box;
    }

    /**
     * Get all edges length
     */
    get perimeter(): number {
        return this.last.arc_length + this.last.length;
    }

    /**
     * Get point on face boundary at given length
     * @param length - The length along the face boundary
     */
    pointAtLength(length: number): Point | null {
        if (length > this.perimeter || length < 0) return null;
        let point = null;
        for (const edge of this) {
            if (length >= edge.arc_length && (edge === this.last || length < edge.next.arc_length)) {
                point = edge.pointAtLength(length - edge.arc_length);
                break;
            }
        }
        return point;
    }

    /** @internal */
    static points2segments(points: Point[]): Segment[] {
        const segments = [];
        for (let i = 0; i < points.length; i++) {
            // skip zero length segment
            if (points[i].equalTo(points[(i + 1) % points.length])) continue;
            segments.push(new Segment(points[i], points[(i + 1) % points.length]));
        }
        return segments;
    }

    /** @internal */
    shapes2face(edges: PlanarSet<PolygonEdge>, shapes: Array<Segment | Arc>): void {
        for (const shape of shapes) {
            const edge = new Edge(shape) as PolygonEdge; // linked by append()
            this.append(edge);
            // this.box = this.box.merge(shape.box);
            edges.add(edge);
        }
        // this.orientation = this.getOrientation();              // face direction cw or ccw
    }

    /**
     * Append edge after the last edge of the face (and before the first edge). <br/>
     * @param edge - Edge to be appended to the linked list
     */
    append(edge: Edge): this {
        // The edge becomes a PolygonEdge here: append() links it into the ring and sets its face
        super.append(edge as PolygonEdge);
        // set arc length
        this.setOneEdgeArcLength(edge as PolygonEdge);
        edge.face = this;
        // edges.add(edge);      // Add new edges into edges container
        return this;
    }

    /**
     * Insert edge newEdge into the linked list after the edge edgeBefore <br/>
     * @param newEdge - Edge to be inserted into linked list
     * @param edgeBefore - Edge to insert newEdge after it
     */
    insert(newEdge: Edge, edgeBefore?: Edge | null): this {
        // The edge becomes a PolygonEdge here, as in append()
        super.insert(newEdge as PolygonEdge, edgeBefore as PolygonEdge | null | undefined);
        // set arc length
        this.setOneEdgeArcLength(newEdge as PolygonEdge);
        newEdge.face = this;
        return this;
    }

    /**
     * Remove the given edge from the linked list of the face <br/>
     * @param edge - Edge to be removed
     */
    remove(edge: PolygonEdge): this {
        super.remove(edge);
        // Recalculate arc length
        this.setArcLength();
        return this;
    }

    /**
     * Merge current edge with the next edge. Given edge will be extended,
     * next edge after it will be removed. The distortion of the polygon
     * is on the responsibility of the user of this method
     * @param edge - edge to be extended
     * @internal
     */
    merge_with_next_edge(edge: PolygonEdge): this {
        edge.shape.end.x = edge.next.shape.end.x;
        edge.shape.end.y = edge.next.shape.end.y;
        this.remove(edge.next);
        return this;
    }

    /**
     * Reverse orientation of the face: first edge become last and vice a verse,
     * all edges starts and ends swapped, direction of arcs inverted. If face was oriented
     * clockwise, it becomes counterclockwise and vice versa
     */
    reverse(): void {
        if (this.isEmpty()) return;

        // collect edges in revert order with reverted shapes
        const edges = [];
        let edge_tmp = this.last;
        do {
            // reverse shape
            edge_tmp.shape = edge_tmp.shape.reverse();
            edges.push(edge_tmp);
            edge_tmp = edge_tmp.prev;
        } while (edge_tmp !== this.last);

        // restore linked list
        // Emptied for a moment, then linked again below
        this.first = undefined as unknown as PolygonEdge;
        this.last = undefined as unknown as PolygonEdge;
        for (const edge of edges) {
            if (this.first === undefined) {
                edge.prev = edge;
                edge.next = edge;
                this.first = edge;
                this.last = edge;
            } else {
                // append to end
                edge.prev = this.last;
                this.last.next = edge;

                // update edge to be last
                this.last = edge;

                // restore circular links
                this.last.next = this.first;
                this.first.prev = this.last;
            }
            // set arc length
            this.setOneEdgeArcLength(edge);
        }

        // Recalculate orientation, if set
        if (this._orientation !== undefined) {
            this._orientation = undefined;
            this._orientation = this.orientation();
        }
    }

    /**
     * Set arc_length property for each of the edges in the face.
     * Arc_length of the edge it the arc length from the first edge of the face
     * @internal
     */
    setArcLength(): void {
        for (const edge of this) {
            this.setOneEdgeArcLength(edge);
            edge.face = this;
        }
    }

    /** @internal */
    setOneEdgeArcLength(edge: PolygonEdge): void {
        if (edge === this.first) {
            (edge as ArcLengthOwner).arc_length = 0.0;
        } else {
            (edge as ArcLengthOwner).arc_length = edge.prev.arc_length + edge.prev.length;
        }
    }

    /**
     * Returns the absolute value of the area of the face
     */
    area(): number {
        return Math.abs(this.signedArea());
    }

    /**
     * Returns signed area of the simple face.
     * Face is simple if it has no self intersections that change its orientation.
     * Then the area will be positive if the orientation of the face is clockwise,
     * and negative if orientation is counterclockwise.
     * It may be zero if polygon is degenerated.
     */
    signedArea(): number {
        let sArea = 0;
        const ymin = this.box.ymin;
        for (const edge of this) {
            sArea += edge.shape.definiteIntegral(ymin);
        }
        return sArea;
    }

    /**
     * Return face orientation: one of ORIENTATION.CCW, ORIENTATION.CW, ORIENTATION.NOT_ORIENTABLE <br/>
     * According to Green theorem the area of a closed curve may be calculated as double integral,
     * and the sign of the integral will be defined by the direction of the curve.
     * When the integral ("signed area") will be negative, direction is counterclockwise,
     * when positive - clockwise and when it is zero, polygon is not orientable.
     * See {@link https://mathinsight.org/greens_theorem_find_area}
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    orientation(options?: ToleranceOptions): Orientation {
        // Only the orientation found with the library tolerance is cached
        if (options?.tolerance !== undefined) return orientationOfArea(this.signedArea(), options);
        if (this._orientation === undefined) {
            this._orientation = orientationOfArea(this.signedArea());
        }
        return this._orientation;
    }

    /**
     * Returns true if face of the polygon is simple: its edges do not cross and do not overlap each other.
     * A face that touches itself at a point is simple.
     * @param edges - reference to polygon edges to provide search index
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    isSimple(edges: PlanarSet<PolygonEdge>, options?: ToleranceOptions): boolean {
        const skip = (edge1: PolygonEdge, edge2: PolygonEdge, pt: Point) => isTouching(edge1, edge2, pt, options);
        const ip = Face.getSelfIntersections(this, edges, true, skip, options);
        return ip.length === 0;
    }

    /**
     * Common points of edges of the face, except the vertices between two neighbors
     * @param skip - leaves out the points for which it returns true
     * @internal
     */
    static getSelfIntersections(
        face: Face,
        edges: PlanarSet<PolygonEdge>,
        exitOnFirst = false,
        skip?: (edge1: PolygonEdge, edge2: PolygonEdge, pt: Point) => boolean,
        options?: ToleranceOptions
    ): Point[] {
        const int_points = [];

        // calculate intersections
        for (const edge1 of face) {
            // Request edges of polygon in the box of edge1, extended by the tolerance,
            // so that edges touching within DP_TOL are compared too (issue #207)
            const resp = edges.search(edge1.box.extend(searchMargin(options)));

            // for each edge2 in response
            for (const edge2 of resp) {
                // Skip itself
                if (edge1 === edge2) continue;

                // Skip is edge2 belongs to another face
                if (edge2.face !== face) continue;

                // Skip next and previous edge if both are segment (if one of them arc - calc intersection)
                if (isSegment(edge1.shape) && isSegment(edge2.shape) && (edge1.next === edge2 || edge1.prev === edge2))
                    continue;

                // calculate intersections between edge1 and edge2
                const ip = edge1.shape.intersect(edge2.shape, options);

                // for each intersection point
                for (const pt of ip) {
                    // skip start-end connections
                    if (pt.equalTo(edge1.start, options) && pt.equalTo(edge2.end, options) && edge2 === edge1.prev)
                        continue;
                    if (pt.equalTo(edge1.end, options) && pt.equalTo(edge2.start, options) && edge2 === edge1.next)
                        continue;

                    if (skip?.(edge1, edge2, pt)) continue;

                    int_points.push(pt);

                    if (exitOnFirst) break;
                }

                if (int_points.length > 0 && exitOnFirst) break;
            }

            if (int_points.length > 0 && exitOnFirst) break;
        }
        return int_points;
    }

    /**
     * Returns edge which contains given point
     * @param pt - test point
     * @param options - comparison options, see {@link ToleranceOptions}
     */
    findEdgeByPoint(pt: Point, options?: ToleranceOptions): PolygonEdge | undefined {
        let edgeFound;
        for (const edge of this) {
            if (pt.equalTo(edge.shape.start, options)) continue;
            if (pt.equalTo(edge.shape.end, options) || edge.shape.contains(pt, options)) {
                edgeFound = edge;
                break;
            }
        }
        return edgeFound;
    }

    /**
     * Returns new polygon created from one face
     */
    toPolygon(): Polygon {
        return new Polygon(this.shapes);
    }

    /** Returns the JSON of the shapes of the face, for <code>JSON.stringify()</code> */
    toJSON(): ShapeJSON[] {
        return this.edges.map(edge => edge.toJSON());
    }

    /**
     * Returns string to be assigned to "d" attribute inside defined "path"
     */
    svg(): string {
        let svgStr = `M${this.first.start.x},${this.first.start.y}`;
        for (const edge of this) {
            svgStr += edge.svg();
        }
        svgStr += ` z`;
        return svgStr;
    }
}

function orientationOfArea(area: number, options?: ToleranceOptions): Orientation {
    if (EQ_0(area, options)) return ORIENTATION.NOT_ORIENTABLE;
    return LT(area, 0, options) ? ORIENTATION.CCW : ORIENTATION.CW;
}

/** Direction of an edge at a point, and how much it bends to the left there */
type Heading = [slope: number, curvature: number];

/** The two headings from a point of the face boundary: back along the boundary and forward */
function headings(edge: PolygonEdge, pt: Point, options?: ToleranceOptions): [Heading, Heading] {
    const heading = ({shape}: PolygonEdge, forward: boolean): Heading => {
        if (isSegment(shape)) {
            return [forward ? shape.slope : new Vector(shape.end, shape.start).slope, 0];
        }
        // Counterclockwise move along the circle turns to the left of the radius
        const ccw = shape.counterClockwise === forward;
        const radius = new Vector(shape.pc, pt);
        return [(ccw ? radius.rotate90CCW() : radius.rotate90CW()).slope, (ccw ? 1 : -1) / shape.r];
    };
    return [
        heading(pt.equalTo(edge.start, options) ? edge.prev : edge, false),
        heading(pt.equalTo(edge.end, options) ? edge.next : edge, true)
    ];
}

/** Order of two headings counterclockwise from the base one: by slope, then by curvature. 0 if they are equal */
function compareHeadings(base: Heading, h1: Heading, h2: Heading, options?: ToleranceOptions): number {
    const angle = ([slope, curvature]: Heading): number => {
        const angle = (slope - base[0] + PIx2) % PIx2;
        // The same slope as the base: bending to the right of it means almost a full turn
        if (EQ_0(angle, options) || EQ(angle, PIx2, options)) return LT(curvature, base[1], options) ? PIx2 : 0;
        return angle;
    };
    const diff = angle(h1) - angle(h2);
    if (!EQ_0(diff, options)) return diff;
    return EQ(h1[1], h2[1], options) ? 0 : h1[1] - h2[1];
}

/**
 * True if the boundary of a face touches itself at the common point of two edges, and does not cross or
 * overlap itself: both headings of one edge are on the same side of the other one
 */
function isTouching(edge1: PolygonEdge, edge2: PolygonEdge, pt: Point, options?: ToleranceOptions): boolean {
    const [back, forward] = headings(edge1, pt, options);
    const sides = headings(edge2, pt, options).map(heading =>
        compareHeadings(back, heading, back, options) === 0
            ? 0
            : Math.sign(compareHeadings(back, heading, forward, options))
    );
    return sides[0] !== 0 && sides[0] === sides[1];
}

/**
 * Compat entry of @flatten-js/core (`@flatten-js/core/compat`).
 *
 * Everything the 1.x main entry exported: every named export of the main entry, the lowercase
 * factories (point(), segment()...), and the default `Flatten` object. The UMD bundle is built
 * from this file, so the script-tag global keeps its 1.x shape.
 *
 * The classes are the ones of the main entry, not copies: a shape built through this entry is an
 * instance of the class imported from `@flatten-js/core`, and the other way round.
 *
 * Flatten.Box (and Flatten.box) is the 1.x Box, a shape (src/compat/box.ts, ADR 0001 section 6).
 * The named Box export is the 2.0 bounding box, as on the main entry.
 */

import * as Utils from '../utils/utils';
import * as BooleanOperations from '../algorithms/boolean_op';
import * as Relations from '../algorithms/relation';
import {
    CCW,
    CW,
    ORIENTATION,
    PIx2,
    INSIDE,
    OUTSIDE,
    BOUNDARY,
    CONTAINS,
    INTERLACE,
    OVERLAP_SAME,
    OVERLAP_OPPOSITE,
    NOT_VERTEX,
    START_VERTEX,
    END_VERTEX
} from '../utils/constants';
import {Errors} from '../utils/errors';
import {Matrix} from '../classes/matrix';
import {PlanarSet} from '../data_structures/planar_set';
import {Point} from '../classes/point';
import {Vector} from '../classes/vector';
import {Segment} from '../classes/segment';
import {Line} from '../classes/line';
import {Ray} from '../classes/ray';
import {Circle} from '../classes/circle';
import {Arc} from '../classes/arc';
import {Box} from '../classes/box';
import {Rect} from '../classes/rect';
import {Edge} from '../classes/edge';
import {Face} from '../classes/face';
import {Multiline} from '../classes/multiline';
import {Polygon} from '../classes/polygon';
import {Inversion} from '../classes/inversion';
import {Distance} from '../algorithms/distance';
import {parseWKT, isWktString} from '../utils/parseWKT';
import {Box as CompatBox, box as compatBox} from './box';
import type * as Main from '../../index';
import type * as Compat1x from './types';

export * from '../../index';
export type * from './types';

/**
 * Constructor whose overloads are parsed at runtime from <code>...args</code>: the factories pass
 * their arguments through, as in 1.x.
 */
type ArgsConstructor<T> = new (...args: unknown[]) => T;

// Each factory is typed with the overloads of its class constructor (P3.14), so a call is checked
// like the matching `new`. The implementation only passes the arguments through.

/**
 * Function to create point equivalent to "new" constructor
 * @param args
 */
export const point: {
    (x?: number, y?: number): Point;
    (arr: [number, number]): Point;
    (pt: Point): Point;
} = (...args: unknown[]): Point => new (Point as ArgsConstructor<Point>)(...args);
/**
 * Function to create vector equivalent to "new" constructor
 * @param args
 */
export const vector: {
    (x?: number, y?: number): Vector;
    (arr: [number, number]): Vector;
    (ps: Point, pe: Point): Vector;
    (v: Vector): Vector;
    (segment: Segment): Vector;
} = (...args: unknown[]): Vector => new (Vector as ArgsConstructor<Vector>)(...args);
/**
 * Shortcut method to create new segment
 */
export const segment: {
    (ps?: Point, pe?: Point): Segment;
    (coords: [number, number, number, number]): Segment;
    (x1: number, y1: number, x2: number, y2: number): Segment;
    (seg: Segment): Segment;
} = (...args: unknown[]): Segment => new (Segment as ArgsConstructor<Segment>)(...args);
/**
 * Function to create line equivalent to "new" constructor
 * @param args
 */
export const line: {
    (pt?: Point, norm?: Vector): Line;
    (norm: Vector, pt: Point): Line;
    (pt1: Point, pt2: Point): Line;
    (line: Line): Line;
} = (...args: unknown[]): Line => new (Line as ArgsConstructor<Line>)(...args);
/**
 * Function to create ray equivalent to "new" constructor
 * @param args
 */
export const ray: (...args: ConstructorParameters<typeof Ray>) => Ray = (...args: unknown[]): Ray =>
    new (Ray as ArgsConstructor<Ray>)(...args);
/**
 * Shortcut to create new circle
 * @param args
 */
export const circle: {
    (pc?: Point, r?: number): Circle;
    (circle: Circle): Circle;
} = (...args: unknown[]): Circle => new (Circle as ArgsConstructor<Circle>)(...args);
/**
 * Function to create arc equivalent to "new" constructor
 * @param args
 */
export const arc: {
    (pc?: Point, r?: number, startAngle?: number, endAngle?: number, counterClockwise?: boolean): Arc;
    (arc: Arc): Arc;
} = (...args: unknown[]): Arc => new (Arc as ArgsConstructor<Arc>)(...args);
/**
 * Shortcut to create new box (the 2.0 bounding box, like the named Box export).
 * Flatten.box creates the 1.x Box.
 * @param args
 */
export const box = (...args: ConstructorParameters<typeof Box>): Box => new Box(...args);
/**
 * Function to create matrix equivalent to "new" constructor
 * @param args
 */
export const matrix = (...args: ConstructorParameters<typeof Matrix>): Matrix => new Matrix(...args);
/**
 * Shortcut function to create multiline
 * @param args
 */
export const multiline: (...args: ConstructorParameters<typeof Multiline>) => Multiline = (
    ...args: unknown[]
): Multiline => new (Multiline as ArgsConstructor<Multiline>)(...args);
/**
 * Shortcut method to create new polygon
 */
export const polygon: (...args: ConstructorParameters<typeof Polygon>) => Polygon = (...args: unknown[]): Polygon =>
    new (Polygon as ArgsConstructor<Polygon>)(...args);
/**
 * Shortcut to create inversion operator
 * @param circle
 */
export const inversion = (circle: Circle): Inversion => new Inversion(circle);

// Keys in the 1.x order: first the members the 1.x registry declared (Planar_set and Ray_shooting
// were always undefined there and stay so), then the ones added later.
// DP_TOL is a non-enumerable accessor, kept for 1.x code: reading it calls Utils.getTolerance(),
// assigning it calls Utils.setTolerance(). The call is marked pure so that bundlers drop the whole
// object when only named exports of this entry are used.
const Flatten = /* @__PURE__ */ Object.defineProperty(
    {
        Utils,
        Errors,
        Matrix,
        Planar_set: undefined,
        Point,
        Vector,
        Line,
        Circle,
        Segment,
        Arc,
        Box: CompatBox,
        Edge,
        Face,
        Ray,
        Ray_shooting: undefined,
        Multiline,
        Polygon,
        Distance,
        Inversion,
        CCW,
        CW,
        ORIENTATION,
        PIx2,
        INSIDE,
        OUTSIDE,
        BOUNDARY,
        CONTAINS,
        INTERLACE,
        OVERLAP_SAME,
        OVERLAP_OPPOSITE,
        NOT_VERTEX,
        START_VERTEX,
        END_VERTEX,
        BooleanOperations,
        Relations,
        matrix,
        PlanarSet,
        point,
        vector,
        segment,
        line,
        ray,
        circle,
        arc,
        box: compatBox,
        Rect,
        multiline,
        polygon,
        inversion,
        parseWKT,
        isWktString
    },
    'DP_TOL',
    {
        get: function (): number {
            return Utils.getTolerance();
        },
        set: function (value: number) {
            Utils.setTolerance(value);
        }
    }
);

/**
 * Types of the default Flatten object, so that <code>Flatten.Polygon</code> works as a type as in
 * 1.x (<code>import Flatten from '@flatten-js/core/compat'</code>; <code>(f: Flatten.Face) => ...</code>).
 * A namespace of types only: it merges with the Flatten object and emits no code. Flatten.Box is
 * the 1.x Box, like the value Flatten.Box.
 */
// eslint-disable-next-line @typescript-eslint/no-namespace
declare namespace Flatten {
    type Point = Main.Point;
    type Vector = Main.Vector;
    type Line = Main.Line;
    type Ray = Main.Ray;
    type Circle = Main.Circle;
    type Segment = Main.Segment;
    type Arc = Main.Arc;
    type Box = CompatBox;
    type Rect = Main.Rect;
    type Edge = Main.Edge;
    type Face = Main.Face;
    type Multiline = Main.Multiline;
    type Polygon = Main.Polygon;
    type Inversion = Main.Inversion;
    type Matrix = Main.Matrix;
    type PlanarSet = Main.PlanarSet;
    type Errors = Main.Errors;
    type Shape = Main.Shape;
    type LinkedList = Main.LinkedList;
    type CircularLinkedList = Main.CircularLinkedList;
    type DE9IM = Main.DE9IM;
    type AnyShape = Main.AnyShape;
    type AffineMatrix3x3 = Main.AffineMatrix3x3;
    type SVGAttributes = Main.SVGAttributes;
    type LinkedListElement<T> = Main.LinkedListElement<T>;
    type LoopOfShapes = Main.LoopOfShapes;
    type MultiLoopOfShapes = Main.MultiLoopOfShapes;
    type MultilineEdge = Main.MultilineEdge;
    type MultilineEdgeShape = Main.MultilineEdgeShape;
    type NumericPair = Main.NumericPair;
    type Comparable = Compat1x.Comparable;
    type Value = Compat1x.Value;
    type Interval = Compat1x.Interval;
    type DE9IM_element = Compat1x.DE9IM_element;
    type DE9IM_matrix = Compat1x.DE9IM_matrix;
    type EdgeRelationType = Compat1x.EdgeRelationType;
    type EdgeOverlappingType = Compat1x.EdgeOverlappingType;
    type PolygonEdge = Compat1x.PolygonEdge;
    type ConstructorEdgeShape = Compat1x.ConstructorEdgeShape;
    type MultilineShapes = Compat1x.MultilineShapes;
    type PlanarSetEntry = Compat1x.PlanarSetEntry;
    type RelationShape = Compat1x.RelationShape;
}

export default Flatten;

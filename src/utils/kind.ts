/**
 * Type identity without instanceof (ADR 0001, section 4).
 *
 * Every class carries a brand under a shared symbol. Symbol.for returns the same symbol in
 * every copy of the library, so shapes built by a second copy (for example ESM and CJS
 * builds loaded together) are still recognized. Subclasses inherit the brand.
 *
 * Each check is its own function: checks built from one shared factory would share one
 * property-lookup site in V8, which turns megamorphic and slows every check down.
 *
 * The classes are imported as types only: this module stays a group 0 leaf at runtime.
 */

import type {Point} from '../classes/point';
import type {Vector} from '../classes/vector';
import type {Segment} from '../classes/segment';
import type {Line} from '../classes/line';
import type {Ray} from '../classes/ray';
import type {Circle} from '../classes/circle';
import type {Arc} from '../classes/arc';
import type {Box} from '../classes/box';
import type {Rect} from '../classes/rect';
import type {Edge} from '../classes/edge';
import type {Face} from '../classes/face';
import type {Multiline} from '../classes/multiline';
import type {Polygon} from '../classes/polygon';
import type {PlanarSet} from '../data_structures/planar_set';
import type {Matrix} from '../classes/matrix';

export const KIND: unique symbol = Symbol.for('@flatten-js/core/kind');

/** Brand of a library object, as read by {@link kindOf} */
export type Kind =
    | 'point'
    | 'vector'
    | 'segment'
    | 'line'
    | 'ray'
    | 'circle'
    | 'arc'
    | 'box'
    | 'rect'
    | 'edge'
    | 'face'
    | 'multiline'
    | 'polygon'
    | 'planarset'
    | 'matrix';

/**
 * Brand of a value, for dispatch with switch: one property read instead of one per check,
 * which matters where the argument types are mixed (one megamorphic read instead of several).
 * @param s
 * @returns brand, e.g. "point", or undefined if s is not a flatten-js object
 */
export function kindOf(s: unknown): Kind | undefined {
    return s == null ? undefined : (s as {[KIND]?: Kind})[KIND];
}

/**
 * @param s
 * @returns true if s is a Point (from any copy of the library)
 */
export function isPoint(s: unknown): s is Point {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'point';
}

/**
 * @param s
 * @returns true if s is a Vector (from any copy of the library)
 */
export function isVector(s: unknown): s is Vector {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'vector';
}

/**
 * @param s
 * @returns true if s is a Segment (from any copy of the library)
 */
export function isSegment(s: unknown): s is Segment {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'segment';
}

/**
 * @param s
 * @returns true if s is a Line (from any copy of the library)
 */
export function isLine(s: unknown): s is Line {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'line';
}

/**
 * @param s
 * @returns true if s is a Ray (from any copy of the library)
 */
export function isRay(s: unknown): s is Ray {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'ray';
}

/**
 * @param s
 * @returns true if s is a Circle (from any copy of the library)
 */
export function isCircle(s: unknown): s is Circle {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'circle';
}

/**
 * @param s
 * @returns true if s is an Arc (from any copy of the library)
 */
export function isArc(s: unknown): s is Arc {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'arc';
}

/**
 * @param s
 * @returns true if s is a Box (from any copy of the library)
 */
export function isBox(s: unknown): s is Box {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'box';
}

/**
 * @param s
 * @returns true if s is a Rect (from any copy of the library)
 */
export function isRect(s: unknown): s is Rect {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'rect';
}

/**
 * @param s
 * @returns true if s is an Edge (from any copy of the library)
 */
export function isEdge(s: unknown): s is Edge {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'edge';
}

/**
 * @param s
 * @returns true if s is a Face (from any copy of the library)
 */
export function isFace(s: unknown): s is Face {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'face';
}

/**
 * @param s
 * @returns true if s is a Multiline (from any copy of the library)
 */
export function isMultiline(s: unknown): s is Multiline {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'multiline';
}

/**
 * @param s
 * @returns true if s is a Polygon (from any copy of the library)
 */
export function isPolygon(s: unknown): s is Polygon {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'polygon';
}

/**
 * @param s
 * @returns true if s is a PlanarSet (from any copy of the library)
 */
export function isPlanarSet(s: unknown): s is PlanarSet {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'planarset';
}

/**
 * @param s
 * @returns true if s is a Matrix (from any copy of the library)
 */
export function isMatrix(s: unknown): s is Matrix {
    return s != null && (s as {[KIND]?: Kind})[KIND] === 'matrix';
}

/**
 * 1.x type names of the hand-written typings that 2.0 renamed or dropped (P3.14). Types only, on
 * the compat entry only: the main entry exports the 2.0 names. Each alias is the closest 2.0 type.
 */
import type {Interval as IntervalTreeInterval} from '@flatten-js/interval-tree';
import type {Arc} from '../shapes/arc';
import type {Circle} from '../shapes/circle';
import type {Edge, EdgeShape, MultilineEdgeShape} from '../shapes/edge';
import type {Line} from '../shapes/line';
import type {Point} from '../shapes/point';
import type {Polygon} from '../shapes/polygon';
import type {Rect} from '../shapes/rect';
import type {Segment} from '../shapes/segment';
import type {DE9IMElement, DE9IMMatrix} from '../data_structures/de9im';
import type {PlanarSetKeyedEntry, PlanarSetShape} from '../data_structures/planar_set';
import type {Inclusion, Overlap} from '../utils/constants';

/** @deprecated 1.x name; any value the interval tree can compare */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Comparable = any;
/** @deprecated 1.x name; any value stored in a planar set */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Value = any;
/** @deprecated 1.x name; the interval of @flatten-js/interval-tree */
export type Interval = IntervalTreeInterval;
/** @deprecated use {@link DE9IMElement} */
export type DE9IM_element = DE9IMElement;
/** @deprecated use {@link DE9IMMatrix} */
export type DE9IM_matrix = DE9IMMatrix;
/** @deprecated use {@link Inclusion} (INSIDE, OUTSIDE or BOUNDARY) */
export type EdgeRelationType = Inclusion;
/** @deprecated use {@link Overlap} (OVERLAP_SAME or OVERLAP_OPPOSITE) */
export type EdgeOverlappingType = Overlap;
/**
 * 1.x type of an edge of a polygon, looser than the <code>PolygonEdge</code> of the main entry: a
 * <code>new Edge(segment)</code> that is in no face yet is assignable to it, so <code>next</code>, <code>prev</code>
 * and <code>face</code> may be undefined.
 * @deprecated use <code>PolygonEdge</code> of the main entry for an edge of a face, <code>Edge</code> for a new edge
 */
export type PolygonEdge = Edge<EdgeShape>;
/** @deprecated 1.x name; a shape of a polygon loop */
export type ConstructorEdgeShape = Point | Segment | Arc;
/** @deprecated 1.x name; the argument of the Multiline constructor */
export type MultilineShapes = MultilineEdgeShape[] | [Line];
/** @deprecated use {@link PlanarSetShape} or {@link PlanarSetKeyedEntry} */
export type PlanarSetEntry = PlanarSetShape | PlanarSetKeyedEntry<PlanarSetShape>;
/** @deprecated 1.x name; a shape the Relations functions accept in the 1.x typings */
export type RelationShape = Line | Circle | Rect | Segment | Arc | Polygon;

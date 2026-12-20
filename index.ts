/**
 * Created by Alex Bol on 2/18/2017.
 */

// Main entry of @flatten-js/core: named exports only, no side effects (ADR 0001, section 1).
// The default Flatten object and the lowercase factories (point(), segment()...) live in the
// compat entry, @flatten-js/core/compat (src/compat/index.ts).
// The published type declarations are generated from this file and src by tsc (P3.14,
// npm run build:types); there are no hand-written .d.ts files.

import * as Utils from './src/utils/utils';
import * as BooleanOperations from './src/algorithms/boolean_op';
import * as Relations from './src/algorithms/relation';
import * as SmartIntersections from './src/data_structures/smart_intersections';

export {Utils};
export {Errors} from './src/utils/errors';
export {Matrix} from './src/classes/matrix';
export {PlanarSet} from './src/data_structures/planar_set';
export {Point} from './src/classes/point';
export {Vector} from './src/classes/vector';
export {Segment} from './src/classes/segment';
export {Line} from './src/classes/line';
export {Circle} from './src/classes/circle';
export {Arc} from './src/classes/arc';
export {Box} from './src/classes/box';
export {Rect} from './src/classes/rect';
export {Edge} from './src/classes/edge';
export {Face} from './src/classes/face';
export {Ray} from './src/classes/ray';
export {ray_shoot} from './src/algorithms/ray_shooting';
export {Multiline} from './src/classes/multiline';
export {Polygon} from './src/classes/polygon';
export {Inversion} from './src/classes/inversion';
export {Distance} from './src/algorithms/distance';
export {BooleanOperations};
export {Relations};
export {SmartIntersections};
export {parseWKT, isWktString} from './src/utils/parseWKT';

// Named exports must cover every constant of src/utils/constants.ts: require-style consumers get
// the module object, not a default export (#262).
export {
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
} from './src/utils/constants';

// Types only: these names have no runtime value. 1.x type names that 2.0 renamed or dropped
// (DE9IM_matrix, EdgeOverlappingType, PolygonEdge...) are kept as deprecated aliases on the compat
// entry only (src/compat/types.ts).
export type {AnyShape, DistanceResult, PointLike} from './src/types';
export type {Shape, ShapeJSON} from './src/classes/shape';
export type {AffineMatrix3x3} from './src/classes/matrix';
export type {SVGAttributes} from './src/utils/attributes';
export type {Orientation, Inclusion, Overlap} from './src/utils/constants';
export type {default as LinkedList, LinkedListElement} from './src/data_structures/linked_list';
export type {default as CircularLinkedList} from './src/data_structures/circular_linked_list';
export type {default as DE9IM, DE9IMElement, DE9IMMatrix} from './src/data_structures/de9im';
export type {PlanarSetShape, PlanarSetKeyedEntry} from './src/data_structures/planar_set';
export type {EdgeShape, MultilineEdgeShape, MultilineEdge} from './src/classes/edge';
export type {NumericPair, LoopOfShapes} from './src/classes/face';
export type {MultiLoopOfShapes} from './src/classes/polygon';
export type {WKTResult} from './src/utils/parseWKT';

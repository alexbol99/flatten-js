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
export {Errors, isFlattenError} from './src/utils/errors';
// Type checks that work for a shape of any loaded copy of the library, unlike instanceof
export {
    isPoint,
    isVector,
    isSegment,
    isLine,
    isRay,
    isCircle,
    isArc,
    isBox,
    isRect,
    isEdge,
    isFace,
    isMultiline,
    isPolygon,
    isPlanarSet,
    isMatrix
} from './src/utils/kind';
export {Matrix} from './src/math/matrix';
export {PlanarSet} from './src/data_structures/planar_set';
export {Point} from './src/shapes/point';
export {Vector} from './src/math/vector';
export {Segment} from './src/shapes/segment';
export {Line} from './src/shapes/line';
export {Circle} from './src/shapes/circle';
export {Arc} from './src/shapes/arc';
export {Box} from './src/math/box';
export {Rect} from './src/shapes/rect';
export {Edge} from './src/shapes/edge';
export {Face} from './src/shapes/face';
export {Ray} from './src/shapes/ray';
export {ray_shoot} from './src/algorithms/ray_shooting';
export {Multiline} from './src/shapes/multiline';
export {Polygon} from './src/shapes/polygon';
export {Inversion} from './src/math/inversion';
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
// (DE9IM_matrix, EdgeOverlappingType...) are kept as deprecated aliases on the compat
// entry only (src/compat/types.ts).
export type {
    AnyShape,
    DistanceResult,
    PointLike,
    ToleranceOptions,
    IntersectionPoint,
    Intersections
} from './src/types';
export type {FlattenError, FlattenErrorCode} from './src/utils/errors';
export type {Shape, ShapeJSON} from './src/shapes/shape';
export type {AffineMatrix2D, AffineMatrix3x3} from './src/math/matrix';
export type {VectorJSON} from './src/math/vector';
export type {BoxLike} from './src/algorithms/intersection_linear';
export type {SVGAttributes} from './src/utils/attributes';
export type {Orientation, Inclusion, Overlap} from './src/utils/constants';
export type {default as LinkedList, LinkedListElement} from './src/data_structures/linked_list';
export type {default as CircularLinkedList} from './src/data_structures/circular_linked_list';
export type {default as DE9IM, DE9IMElement, DE9IMMatrix} from './src/data_structures/de9im';
export type {PlanarSetShape, PlanarSetKeyedEntry} from './src/data_structures/planar_set';
export type {EdgeShape, PolygonEdge, MultilineEdgeShape, MultilineEdge} from './src/shapes/edge';
export type {NumericPair, LoopOfShapes} from './src/shapes/face';
export type {MultiLoopOfShapes} from './src/shapes/polygon';
export type {WKTResult} from './src/utils/parseWKT';

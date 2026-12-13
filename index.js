/**
 * Created by Alex Bol on 2/18/2017.
 */

import Flatten from './src/flatten';
import * as Utils from './src/utils/utils';
import * as BooleanOperations from './src/algorithms/boolean_op';
import * as Relations from './src/algorithms/relation';
import * as SmartIntersections from './src/data_structures/smart_intersections';

export {Utils};
export {Errors} from './src/utils/errors';
export {Matrix, matrix} from './src/classes/matrix';
export {PlanarSet} from './src/data_structures/planar_set';
export {Point, point} from './src/classes/point';
export {Vector, vector} from './src/classes/vector';
export {Segment, segment} from './src/classes/segment';
export {Line, line} from './src/classes/line';
export {Circle, circle} from './src/classes/circle';
export {Arc, arc} from './src/classes/arc';
export {Box, box} from './src/classes/box';
export {Rect} from './src/classes/rect';
export {Edge} from './src/classes/edge';
export {Face} from './src/classes/face';
export {Ray, ray} from './src/classes/ray';
export {ray_shoot} from './src/algorithms/ray_shooting';
export {Multiline, multiline} from './src/classes/multiline';
export {Polygon, polygon} from './src/classes/polygon';
export {Inversion, inversion} from './src/classes/inversion';
export {Distance} from './src/algorithms/distance';
export {BooleanOperations};
export {Relations};
export {SmartIntersections};
export {parseWKT, isWktString} from './src/utils/parseWKT';

Flatten.BooleanOperations = BooleanOperations;
Flatten.Relations = Relations;

// Named exports must cover every constant declared on the Flatten namespace in
// index.d.ts: with `export = Flatten`, require-style consumers get this module
// object, not the default export (#262).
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

// Temporary (P3.2 to P3.7): no module registers itself on the Flatten object any more (P3.6), so the
// default export is filled here until the registry is deleted in P3.7.
import {Errors as ErrorsClass} from './src/utils/errors';
import {Matrix as MatrixClass, matrix as matrixFactory} from './src/classes/matrix';
import {PlanarSet as PlanarSetClass} from './src/data_structures/planar_set';
import {Point as PointClass, point as pointFactory} from './src/classes/point';
import {Vector as VectorClass, vector as vectorFactory} from './src/classes/vector';
import {Segment as SegmentClass, segment as segmentFactory} from './src/classes/segment';
import {Line as LineClass, line as lineFactory} from './src/classes/line';
import {Ray as RayClass, ray as rayFactory} from './src/classes/ray';
import {Circle as CircleClass, circle as circleFactory} from './src/classes/circle';
import {Arc as ArcClass, arc as arcFactory} from './src/classes/arc';
import {Rect as RectClass} from './src/classes/rect';
import {Edge as EdgeClass} from './src/classes/edge';
import {Face as FaceClass} from './src/classes/face';
import {Multiline as MultilineClass, multiline as multilineFactory} from './src/classes/multiline';
import {Polygon as PolygonClass, polygon as polygonFactory} from './src/classes/polygon';
import {Inversion as InversionClass, inversion as inversionFactory} from './src/classes/inversion';
import {Distance as DistanceClass} from './src/algorithms/distance';
import {parseWKT as parseWKTFn, isWktString as isWktStringFn} from './src/utils/parseWKT';
// Flatten.Box keeps the 1.x Box (a shape) for code written against 1.x; the named Box export is
// the 2.0 bounding box, and Rect is the rectangle shape (ADR 0001, section 6)
import {Box as CompatBox, box as compatBoxFactory} from './src/compat/box';
Object.assign(Flatten, {
    Errors: ErrorsClass,
    Matrix: MatrixClass,
    matrix: matrixFactory,
    PlanarSet: PlanarSetClass,
    Point: PointClass,
    point: pointFactory,
    Vector: VectorClass,
    vector: vectorFactory,
    Segment: SegmentClass,
    segment: segmentFactory,
    Line: LineClass,
    line: lineFactory,
    Ray: RayClass,
    ray: rayFactory,
    Circle: CircleClass,
    circle: circleFactory,
    Arc: ArcClass,
    arc: arcFactory,
    Box: CompatBox,
    box: compatBoxFactory,
    Rect: RectClass,
    Edge: EdgeClass,
    Face: FaceClass,
    Multiline: MultilineClass,
    multiline: multilineFactory,
    Polygon: PolygonClass,
    polygon: polygonFactory,
    Inversion: InversionClass,
    inversion: inversionFactory,
    Distance: DistanceClass,
    parseWKT: parseWKTFn,
    isWktString: isWktStringFn
});

export default Flatten;

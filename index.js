/**
 * Created by Alex Bol on 2/18/2017.
 */

// Main entry of @flatten-js/core: named exports only, no side effects (ADR 0001, section 1).
// The default Flatten object and the lowercase factories (point(), segment()...) live in the
// compat entry, @flatten-js/core/compat (src/compat/index.js).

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

// Named exports must cover every constant of src/utils/constants.js: with `export = Flatten`
// typings, require-style consumers get the module object, not a default export (#262).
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

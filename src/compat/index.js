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
 * Flatten.Box (and Flatten.box) is the 1.x Box, a shape (src/compat/box.js, ADR 0001 section 6).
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

export * from '../../index';

/**
 * Function to create point equivalent to "new" constructor
 * @param args
 */
export const point = (...args) => new Point(...args);
/**
 * Function to create vector equivalent to "new" constructor
 * @param args
 */
export const vector = (...args) => new Vector(...args);
/**
 * Shortcut method to create new segment
 */
export const segment = (...args) => new Segment(...args);
/**
 * Function to create line equivalent to "new" constructor
 * @param args
 */
export const line = (...args) => new Line(...args);
export const ray = (...args) => new Ray(...args);
/**
 * Shortcut to create new circle
 * @param args
 */
export const circle = (...args) => new Circle(...args);
/**
 * Function to create arc equivalent to "new" constructor
 * @param args
 */
export const arc = (...args) => new Arc(...args);
/**
 * Shortcut to create new box (the 2.0 bounding box, like the named Box export).
 * Flatten.box creates the 1.x Box.
 * @param args
 * @returns {Box}
 */
export const box = (...args) => new Box(...args);
/**
 * Function to create matrix equivalent to "new" constructor
 * @param args
 */
export const matrix = (...args) => new Matrix(...args);
/**
 * Shortcut function to create multiline
 * @param args
 */
export const multiline = (...args) => new Multiline(...args);
/**
 * Shortcut method to create new polygon
 */
export const polygon = (...args) => new Polygon(...args);
/**
 * Shortcut to create inversion operator
 * @param circle
 * @returns {Inversion}
 */
export const inversion = circle => new Inversion(circle);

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
        get: function () {
            return Utils.getTolerance();
        },
        set: function (value) {
            Utils.setTolerance(value);
        }
    }
);

export default Flatten;

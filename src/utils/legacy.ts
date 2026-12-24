import {Errors} from './errors';
import {kindOf} from './kind';

const NAMES_1X = ['point', 'vector', 'segment', 'line', 'ray', 'circle', 'arc', 'box'];

/**
 * True for an object built by a 1.x copy of the library: it has methods and a 1.x name (or the
 * edges of a polygon, a face or a multiline), but no brand. Shapes parsed from JSON have no methods, and
 * shapes of any 2.x copy have the brand, so neither is matched.
 */
function is1xShape(v: unknown): boolean {
    if (v === null || typeof v !== 'object' || kindOf(v) !== undefined) return false;
    const s = v as {name?: unknown; edges?: unknown; clone?: unknown; svg?: unknown};
    return (
        (typeof s.clone === 'function' && NAMES_1X.includes(s.name as string)) ||
        (typeof s.svg === 'function' && !!s.edges)
    );
}

/**
 * Throws a clear error if one of the values, or an item of an array among them, was built by a 1.x
 * copy of the library. 1.x and 2.x shapes cannot be mixed: without this check the call would return
 * undefined, or ignore the shape. Called only where an argument was not recognized, so it costs
 * nothing on the normal path.
 * @param values
 * @throws {Error} SHAPE_FROM_1X
 */
export function reject1xShapes(...values: unknown[]): void {
    for (const v of values) {
        if (is1xShape(v) || (Array.isArray(v) && v.some(is1xShape))) throw Errors.SHAPE_FROM_1X;
    }
}

/**
 * Throws if the argument of a shape method is not a shape: a shape of a 1.x copy, a Vector (P3.16), or
 * a value that is no flatten-js object at all, such as a plain {x, y} (#328). Other library objects pass:
 * the caller decides what to do with a pair of shapes it does not support. Called as reject1xShapes(), only
 * where an argument was not recognized.
 * @param shape
 * @throws {Error} SHAPE_FROM_1X, UNSUPPORTED_SHAPE_TYPE
 */
export function rejectNonShape(shape: unknown): void {
    reject1xShapes(shape);
    const kind = kindOf(shape);
    if (kind === undefined || kind === 'vector') throw Errors.UNSUPPORTED_SHAPE_TYPE;
}

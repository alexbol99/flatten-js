/**
 * Created by Alex Bol on 2/19/2017.
 */

/**
 * What went wrong, as read from <code>error.code</code>. Codes are the names of the members of
 * {@link Errors}. They are stable through 2.x, the texts of the messages are not part of the API.
 */
export type FlattenErrorCode =
    | 'ILLEGAL_PARAMETERS'
    | 'ZERO_DIVISION'
    | 'UNRESOLVED_BOUNDARY_CONFLICT'
    | 'INFINITE_LOOP'
    | 'OPPOSITE_POLYGON_ORIENTATION'
    | 'DIFFERENT_FACE_ORIENTATION'
    | 'CANNOT_COMPLETE_BOOLEAN_OPERATION'
    | 'CANNOT_INVOKE_ABSTRACT_METHOD'
    | 'OPERATION_IS_NOT_SUPPORTED'
    | 'UNSUPPORTED_SHAPE_TYPE'
    | 'BOX_IS_NOT_A_SHAPE'
    | 'SHAPE_FROM_1X'
    | 'EMPTY_GEOMETRY';

/**
 * An error thrown by the library. A type, not a class: <code>ILLEGAL_PARAMETERS</code> is a TypeError and the
 * others are plain Errors, and instanceof would fail for a second copy of the library. Test an error with
 * {@link isFlattenError}.
 */
export interface FlattenError extends Error {
    /** What went wrong, see {@link FlattenErrorCode} */
    readonly code: FlattenErrorCode;
}

/** Marks the errors of every copy of the library, like the KIND brand of the classes (ADR 0001, section 4) */
const ERROR_BRAND = Symbol.for('@flatten-js/core/error');

function withCode<E extends Error>(error: E, code: FlattenErrorCode): E & FlattenError {
    Object.defineProperty(error, ERROR_BRAND, {value: true});
    return Object.assign(error, {code});
}

/**
 * Tells the errors thrown by the library from all others, for example in a <code>catch</code>
 * @param error
 * @returns true if the error was thrown by flatten-js (any 2.x copy of it)
 *
 * @example
 * import {BooleanOperations, Polygon, isFlattenError} from '@flatten-js/core';
 *
 * const a = new Polygon([[0, 0], [10, 0], [10, 10], [0, 10]]);
 * const b = new Polygon([[5, 5], [5, 15], [15, 15], [15, 5]]); // clockwise, unlike a
 * let result;
 * try {
 *     result = BooleanOperations.unify(a, b);
 * } catch (error) {
 *     if (!isFlattenError(error) || error.code !== 'OPPOSITE_POLYGON_ORIENTATION') throw error;
 *     result = BooleanOperations.unify(a, b.clone().reverse());
 * }
 * result.area(); // => 175
 */
export function isFlattenError(error: unknown): error is FlattenError {
    return error != null && (error as {[ERROR_BRAND]?: boolean})[ERROR_BRAND] === true;
}

/**
 * The errors of the library. Each getter returns a new error with a <code>code</code> equal to its name
 */
export class Errors {
    /**
     * Throw error ILLEGAL_PARAMETERS when cannot instantiate from given parameter
     */
    static get ILLEGAL_PARAMETERS(): TypeError & FlattenError {
        return withCode(new TypeError('Illegal Parameters'), 'ILLEGAL_PARAMETERS');
    }

    /**
     * Throw error ZERO_DIVISION to catch situation of zero division
     */
    static get ZERO_DIVISION(): FlattenError {
        return withCode(new Error('Zero division'), 'ZERO_DIVISION');
    }

    /**
     * Error to throw from BooleanOperations module in case when fixBoundaryConflicts not capable to fix it
     */
    static get UNRESOLVED_BOUNDARY_CONFLICT(): FlattenError {
        return withCode(new Error('Unresolved boundary conflict in boolean operation'), 'UNRESOLVED_BOUNDARY_CONFLICT');
    }

    /**
     * Error to throw from LinkedList:testInfiniteLoop static method
     * in case when circular loop detected in linked list
     */
    static get INFINITE_LOOP(): FlattenError {
        return withCode(new Error('Infinite loop'), 'INFINITE_LOOP');
    }

    /**
     * Thrown by boolean operations when the outer faces of the two polygons are wound in
     * opposite directions: one clockwise, the other counterclockwise. Call reverse() on one of them
     */
    static get OPPOSITE_POLYGON_ORIENTATION(): FlattenError {
        return withCode(
            new Error('Polygons have opposite orientation, reverse() one of them before calling a boolean operation'),
            'OPPOSITE_POLYGON_ORIENTATION'
        );
    }

    /**
     * Thrown by boolean operations and relations when one polygon has clockwise and counterclockwise
     * outer faces. Call face.reverse() on some of the faces, and on their holes, to make them the same
     */
    static get DIFFERENT_FACE_ORIENTATION(): FlattenError {
        return withCode(
            new Error('Outer faces of the polygon have different orientation'),
            'DIFFERENT_FACE_ORIENTATION'
        );
    }

    /**
     * Thrown by boolean operations and by <code>Polygon.cut()</code> when the boundary of the result cannot be
     * closed, usually because an operand is not a valid polygon, see {@link Polygon#isValid}
     */
    static get CANNOT_COMPLETE_BOOLEAN_OPERATION(): FlattenError {
        return withCode(new Error('Cannot complete boolean operation'), 'CANNOT_COMPLETE_BOOLEAN_OPERATION');
    }

    /** @internal */
    static get CANNOT_INVOKE_ABSTRACT_METHOD(): FlattenError {
        return withCode(new Error('Abstract method cannot be invoked'), 'CANNOT_INVOKE_ABSTRACT_METHOD');
    }

    /**
     * Thrown for a call the library has no algorithm for, for example {@link Relations.relate} with a Point, or
     * a transformation that would turn a circle into an ellipse
     */
    static get OPERATION_IS_NOT_SUPPORTED(): FlattenError {
        return withCode(new Error('Operation is not supported'), 'OPERATION_IS_NOT_SUPPORTED');
    }

    /** Thrown when an argument is not a shape of a type the method accepts, for example a Vector */
    static get UNSUPPORTED_SHAPE_TYPE(): FlattenError {
        return withCode(new Error('Unsupported shape type'), 'UNSUPPORTED_SHAPE_TYPE');
    }

    /**
     * Thrown when a Box is passed where a shape is expected. Since 2.0 Box is a bounding box only;
     * the rectangle shape is Rect, e.g. new Rect(box)
     */
    static get BOX_IS_NOT_A_SHAPE(): FlattenError {
        return withCode(new Error('Box is not a shape, use new Rect(box) instead'), 'BOX_IS_NOT_A_SHAPE');
    }

    /**
     * Thrown when a 2.x method gets a shape built by a 1.x copy of the library. The two versions cannot
     * be mixed: install one version of @flatten-js/core
     */
    static get SHAPE_FROM_1X(): FlattenError {
        return withCode(
            new Error(
                'Shape was created by flatten-js 1.x and cannot be used with 2.x. ' +
                    'Check that only one version of @flatten-js/core is installed'
            ),
            'SHAPE_FROM_1X'
        );
    }

    /**
     * Thrown by parseWKT() for an EMPTY geometry, except POLYGON EMPTY, which gives an empty polygon
     */
    static get EMPTY_GEOMETRY(): FlattenError {
        return withCode(new Error('Empty geometry not supported'), 'EMPTY_GEOMETRY');
    }
}

/**
 * Created by Alex Bol on 2/19/2017.
 */

/**
 * Class of system errors
 */
export class Errors {
    /**
     * Throw error ILLEGAL_PARAMETERS when cannot instantiate from given parameter
     */
    static get ILLEGAL_PARAMETERS(): ReferenceError {
        return new ReferenceError('Illegal Parameters');
    }

    /**
     * Throw error ZERO_DIVISION to catch situation of zero division
     */
    static get ZERO_DIVISION(): Error {
        return new Error('Zero division');
    }

    /**
     * Error to throw from BooleanOperations module in case when fixBoundaryConflicts not capable to fix it
     */
    static get UNRESOLVED_BOUNDARY_CONFLICT(): Error {
        return new Error('Unresolved boundary conflict in boolean operation');
    }

    /**
     * Error to throw from LinkedList:testInfiniteLoop static method
     * in case when circular loop detected in linked list
     */
    static get INFINITE_LOOP(): Error {
        return new Error('Infinite loop');
    }

    /**
     * Thrown by boolean operations when the outer faces of the two polygons are wound in
     * opposite directions: one clockwise, the other counterclockwise. Call reverse() on one of them
     */
    static get OPPOSITE_POLYGON_ORIENTATION(): Error {
        return new Error(
            'Polygons have opposite orientation, reverse() one of them before calling a boolean operation'
        );
    }

    /**
     * Thrown by boolean operations and relations when one polygon has clockwise and counterclockwise
     * outer faces. Call face.reverse() on some of the faces, and on their holes, to make them the same
     */
    static get DIFFERENT_FACE_ORIENTATION(): Error {
        return new Error('Outer faces of the polygon have different orientation');
    }

    static get CANNOT_COMPLETE_BOOLEAN_OPERATION(): Error {
        return new Error('Cannot complete boolean operation');
    }

    /** @internal */
    static get CANNOT_INVOKE_ABSTRACT_METHOD(): Error {
        return new Error('Abstract method cannot be invoked');
    }

    static get OPERATION_IS_NOT_SUPPORTED(): Error {
        return new Error('Operation is not supported');
    }

    static get UNSUPPORTED_SHAPE_TYPE(): Error {
        return new Error('Unsupported shape type');
    }

    /**
     * Thrown when a Box is passed where a shape is expected. Since 2.0 Box is a bounding box only;
     * the rectangle shape is Rect, e.g. new Rect(box)
     */
    static get BOX_IS_NOT_A_SHAPE(): Error {
        return new Error('Box is not a shape, use new Rect(box) instead');
    }

    /**
     * Thrown when a 2.x method gets a shape built by a 1.x copy of the library. The two versions cannot
     * be mixed: install one version of @flatten-js/core
     */
    static get SHAPE_FROM_1X(): Error {
        return new Error(
            'Shape was created by flatten-js 1.x and cannot be used with 2.x. ' +
                'Check that only one version of @flatten-js/core is installed'
        );
    }
}

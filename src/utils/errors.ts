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

    static get CANNOT_COMPLETE_BOOLEAN_OPERATION(): Error {
        return new Error('Cannot complete boolean operation');
    }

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
     * @returns {Error}
     */
    static get BOX_IS_NOT_A_SHAPE() {
        return new Error('Box is not a shape, use new Rect(box) instead');
    }
}

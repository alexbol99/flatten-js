/**
 * The comparison tolerance of the library, and comparisons of numbers that use it. Two numbers are equal when they
 * differ by less than the tolerance, 0.000001 by default.
 * @module
 */

import {Errors} from './errors';
import type {ToleranceOptions} from '../types';

const TOLERANCE_KEY = Symbol.for('@flatten-js/core/tolerance');

/**
 * Tolerance of the page or process, kept on globalThis so that every loaded copy of the library
 * compares with the same one (ADR 0001, section 5)
 */
function sharedTolerance(): {value: number} {
    const root = globalThis as {[TOLERANCE_KEY]?: {value: number}};
    return (root[TOLERANCE_KEY] ??= {value: 0.000001});
}

/**
 * Floating point comparison tolerance.
 * Default value is 0.000001 (10e-6)
 */
const DP_TOL = /* @__PURE__ */ sharedTolerance();

/**
 * Set new floating point comparison tolerance
 * @param tolerance
 */
export function setTolerance(tolerance: number): void {
    DP_TOL.value = tolerance;
}

/**
 * Get floating point comparison tolerance: the one given in the options of a call, or the library
 * tolerance if the call has none
 * @param options - comparison options, see {@link ToleranceOptions}
 * @throws {Errors.ILLEGAL_PARAMETERS} if the given tolerance is not a positive number
 */
export function getTolerance(options?: ToleranceOptions): number {
    // The comparisons below repeat this line instead of calling getTolerance(): one call less to inline
    // keeps index searches as fast as without options
    return options === undefined ? DP_TOL.value : callTolerance(options);
}

function callTolerance(options: ToleranceOptions | null): number {
    // Anything without a tolerance means the library tolerance: null, or the index that
    // points.some(line.contains, line) passes as a second argument
    const tolerance = options?.tolerance;
    if (tolerance === undefined) return DP_TOL.value;
    // The comparisons are strict, so with 0 or NaN no value would be equal even to itself
    if (!(tolerance > 0)) throw Errors.ILLEGAL_PARAMETERS;
    return tolerance;
}

/**
 * Margin of a search in the index of a planar set. The index keeps shapes whose boxes are equal up to
 * the library tolerance under the box of the first one, so a call with a smaller tolerance still has to
 * search with the library one to find all of them.
 * @internal
 */
export function searchMargin(options?: ToleranceOptions): number {
    return Math.max(DP_TOL.value, getTolerance(options));
}

/** @internal */
export const DECIMALS = 3;

/**
 * Returns *true* if value comparable to zero
 * @param x
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function EQ_0(x: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x < tolerance && x > -tolerance;
}

/**
 * Returns *true* if two values are equal up to the tolerance
 * @param x
 * @param y
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function EQ(x: number, y: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x - y < tolerance && x - y > -tolerance;
}

/**
 * Returns *true* if first argument greater than second argument up to the tolerance
 * @param x
 * @param y
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function GT(x: number, y: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x - y > tolerance;
}

/**
 * Returns *true* if first argument greater than or equal to second argument up to the tolerance
 * @param x
 * @param y
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function GE(x: number, y: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x - y > -tolerance;
}

/**
 * Returns *true* if first argument less than second argument up to the tolerance
 * @param x
 * @param y
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function LT(x: number, y: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x - y < -tolerance;
}

/**
 * Returns *true* if first argument less than or equal to second argument up to the tolerance
 * @param x
 * @param y
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function LE(x: number, y: number, options?: ToleranceOptions): boolean {
    const tolerance = options === undefined ? DP_TOL.value : callTolerance(options);
    return x - y < tolerance;
}

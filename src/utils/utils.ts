/**
 * Created by Alex Bol on 2/18/2017.
 */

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
 * Get floating point comparison tolerance
 */
export function getTolerance(): number {
    return DP_TOL.value;
}

/** @internal */
export const DECIMALS = 3;

/**
 * Returns *true* if value comparable to zero
 * @param x
 */
export function EQ_0(x: number): boolean {
    return x < DP_TOL.value && x > -DP_TOL.value;
}

/**
 * Returns *true* if two values are equal up to DP_TOL
 * @param x
 * @param y
 */
export function EQ(x: number, y: number): boolean {
    return x - y < DP_TOL.value && x - y > -DP_TOL.value;
}

/**
 * Returns *true* if first argument greater than second argument up to DP_TOL
 * @param x
 * @param y
 */
export function GT(x: number, y: number): boolean {
    return x - y > DP_TOL.value;
}

/**
 * Returns *true* if first argument greater than or equal to second argument up to DP_TOL
 * @param x
 * @param y
 */
export function GE(x: number, y: number): boolean {
    return x - y > -DP_TOL.value;
}

/**
 * Returns *true* if first argument less than second argument up to DP_TOL
 * @param x
 * @param y
 */
export function LT(x: number, y: number): boolean {
    return x - y < -DP_TOL.value;
}

/**
 * Returns *true* if first argument less than or equal to second argument up to DP_TOL
 * @param x
 * @param y
 */
export function LE(x: number, y: number): boolean {
    return x - y < DP_TOL.value;
}

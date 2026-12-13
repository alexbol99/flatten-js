/**
 * Type identity without instanceof (ADR 0001, section 4).
 *
 * Every class carries a brand under a shared symbol. Symbol.for returns the same symbol in
 * every copy of the library, so shapes built by a second copy (for example ESM and CJS
 * builds loaded together) are still recognized. Subclasses inherit the brand.
 *
 * Each check is its own function: checks built from one shared factory would share one
 * property-lookup site in V8, which turns megamorphic and slows every check down.
 */
export const KIND = Symbol.for('@flatten-js/core/kind');

/**
 * Brand of a value, for dispatch with switch: one property read instead of one per check,
 * which matters where the argument types are mixed (one megamorphic read instead of several).
 * @param {*} s
 * @returns {string|undefined} brand, e.g. "point", or undefined if s is not a flatten-js object
 */
export function kindOf(s) {
    return s == null ? undefined : s[KIND];
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Point (from any copy of the library)
 */
export function isPoint(s) {
    return s != null && s[KIND] === 'point';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Vector (from any copy of the library)
 */
export function isVector(s) {
    return s != null && s[KIND] === 'vector';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Segment (from any copy of the library)
 */
export function isSegment(s) {
    return s != null && s[KIND] === 'segment';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Line (from any copy of the library)
 */
export function isLine(s) {
    return s != null && s[KIND] === 'line';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Ray (from any copy of the library)
 */
export function isRay(s) {
    return s != null && s[KIND] === 'ray';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Circle (from any copy of the library)
 */
export function isCircle(s) {
    return s != null && s[KIND] === 'circle';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Arc (from any copy of the library)
 */
export function isArc(s) {
    return s != null && s[KIND] === 'arc';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Box (from any copy of the library)
 */
export function isBox(s) {
    return s != null && s[KIND] === 'box';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Rect (from any copy of the library)
 */
export function isRect(s) {
    return s != null && s[KIND] === 'rect';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Edge (from any copy of the library)
 */
export function isEdge(s) {
    return s != null && s[KIND] === 'edge';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Face (from any copy of the library)
 */
export function isFace(s) {
    return s != null && s[KIND] === 'face';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Multiline (from any copy of the library)
 */
export function isMultiline(s) {
    return s != null && s[KIND] === 'multiline';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Polygon (from any copy of the library)
 */
export function isPolygon(s) {
    return s != null && s[KIND] === 'polygon';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a PlanarSet (from any copy of the library)
 */
export function isPlanarSet(s) {
    return s != null && s[KIND] === 'planarset';
}

/**
 * @param {*} s
 * @returns {boolean} true if s is a Matrix (from any copy of the library)
 */
export function isMatrix(s) {
    return s != null && s[KIND] === 'matrix';
}

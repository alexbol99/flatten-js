/**
 * Global constant CCW defines counterclockwise direction of arc.
 * Not the same as {@link ORIENTATION}.CCW, which is the orientation of a face.
 */
export const CCW = true;

/**
 * Global constant CW defines clockwise direction of arc.
 * Not the same as {@link ORIENTATION}.CW, which is the orientation of a face.
 */
export const CW = false;

/**
 * Defines orientation for face of the polygon: clockwise, counterclockwise
 * or not orientable in the case of self-intersection.
 * Not the same as the arc directions {@link CCW} and {@link CW}, which are booleans.
 */
export const ORIENTATION = {
    /** Counterclockwise */
    CCW: -1,
    /** Clockwise */
    CW: 1,
    /** The face has no orientation: it crosses itself, or its area is zero */
    NOT_ORIENTABLE: 0
} as const;

/** Orientation of a face: one of the values of {@link ORIENTATION} */
export type Orientation = (typeof ORIENTATION)[keyof typeof ORIENTATION];

/** Full turn in radians, 2 * PI */
export const PIx2 = 2 * Math.PI;

/** A point or an edge lies inside the polygon. Returned by {@link ray_shoot} */
export const INSIDE = 1;
/** A point or an edge lies outside the polygon. Returned by {@link ray_shoot} */
export const OUTSIDE = 0;
/** A point or an edge lies on the boundary of the polygon. Returned by {@link ray_shoot} */
export const BOUNDARY = 2;
/** Not used by the library, kept from 1.x */
export const CONTAINS = 3;
/** Not used by the library, kept from 1.x */
export const INTERLACE = 4;

/** Inclusion of an edge or a point in a polygon: {@link INSIDE}, {@link OUTSIDE} or {@link BOUNDARY} */
export type Inclusion = typeof INSIDE | typeof OUTSIDE | typeof BOUNDARY;

/** Two boundary edges coincide and have the same direction */
export const OVERLAP_SAME = 1;
/** Two boundary edges coincide and have opposite directions */
export const OVERLAP_OPPOSITE = 2;

/** Overlap of two coincident boundary edges: {@link OVERLAP_SAME} or {@link OVERLAP_OPPOSITE} */
export type Overlap = typeof OVERLAP_SAME | typeof OVERLAP_OPPOSITE;

/** The intersection point is not a vertex, see {@link IntersectionPoint.is_vertex} */
export const NOT_VERTEX = 0;
/** The intersection point is the start of its edge, see {@link IntersectionPoint.is_vertex} */
export const START_VERTEX = 1;
/** The intersection point is the end of its edge, see {@link IntersectionPoint.is_vertex} */
export const END_VERTEX = 2;

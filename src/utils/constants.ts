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
export const ORIENTATION = {CCW: -1, CW: 1, NOT_ORIENTABLE: 0} as const;

/** Orientation of a face: one of the values of {@link ORIENTATION} */
export type Orientation = (typeof ORIENTATION)[keyof typeof ORIENTATION];

export const PIx2 = 2 * Math.PI;

export const INSIDE = 1;
export const OUTSIDE = 0;
export const BOUNDARY = 2;
export const CONTAINS = 3;
export const INTERLACE = 4;

/** Inclusion of an edge or a point in a polygon: {@link INSIDE}, {@link OUTSIDE} or {@link BOUNDARY} */
export type Inclusion = typeof INSIDE | typeof OUTSIDE | typeof BOUNDARY;

export const OVERLAP_SAME = 1;
export const OVERLAP_OPPOSITE = 2;

/** Overlap of two coincident boundary edges: {@link OVERLAP_SAME} or {@link OVERLAP_OPPOSITE} */
export type Overlap = typeof OVERLAP_SAME | typeof OVERLAP_OPPOSITE;

export const NOT_VERTEX = 0;
export const START_VERTEX = 1;
export const END_VERTEX = 2;

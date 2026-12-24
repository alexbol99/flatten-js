/**
 * Splitting shapes by points, shared by Line.split() and Multiline (ADR 0001, section 2).
 * Group 1 (linear): imports only Segment, other shapes are recognized by brand.
 */

import {Segment} from '../shapes/segment';
import {isArc, isLine, isRay} from '../utils/kind';
import type {Arc} from '../shapes/arc';
import type {Line} from '../shapes/line';
import type {Point} from '../shapes/point';
import type {Ray} from '../shapes/ray';
import type {ToleranceOptions} from '../types';

/** Piece of a split shape: a bounded piece, or null for an unbounded end of a ray or a line */
export type SplitPiece = Segment | Arc | null;

/**
 * Split a shape at given points and return its pieces in the order
 * they appear along the shape. Points are sorted by position along the shape and
 * points equal (within library tolerance) to a previous point are dropped.
 * Bounded shapes (segment, arc) are split into pieces that cover the whole shape.
 * For unbounded shapes (ray, line) the finite pieces are returned as segments,
 * and each unbounded part is represented by null.
 * @param shape
 * @param points - points lying on the shape
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function splitShapeByPoints(
    shape: Segment | Arc | Ray | Line,
    points: Point[],
    options?: ToleranceOptions
): SplitPiece[] {
    // position of a point along the shape, measured from its start
    // (for a line - its coordinate along the line direction)
    const position = (pt: Point): number => {
        if (isLine(shape)) return shape.coord(pt);
        if (isArc(shape)) {
            const [before] = shape.split(pt, options);
            return before ? before.length : 0;
        }
        return (shape as Segment | Ray).start.distanceTo(pt, options)[0]; // segment or ray
    };

    const sorted = points
        .map(pt => ({pt, pos: position(pt)}))
        .sort((a, b) => a.pos - b.pos)
        .map(item => item.pt);
    const unique: Point[] = [];
    for (const pt of sorted) {
        if (unique.length === 0 || !unique[unique.length - 1].equalTo(pt, options)) {
            unique.push(pt);
        }
    }

    if (isLine(shape) || isRay(shape)) {
        // a ray starts at its origin; a line starts at infinity
        const vertices = isRay(shape)
            ? [shape.start, ...unique.filter(pt => !pt.equalTo(shape.start, options))]
            : unique;
        const pieces: SplitPiece[] = isLine(shape) ? [null] : [];
        for (let i = 0; i < vertices.length - 1; i++) {
            pieces.push(new Segment(vertices[i], vertices[i + 1]));
        }
        pieces.push(null);
        return pieces;
    }

    // Segment or arc: split the remaining tail at each point in turn.
    // split() returns null for the part of zero length when the point is at an end.
    const pieces: SplitPiece[] = [];
    // split() of Segment and Arc returns [before | null, after | null]
    let rest: Segment | Arc | null = shape.clone();
    for (const pt of unique) {
        const [before, after] = rest.split(pt, options) as [Segment | Arc | null, Segment | Arc | null];
        if (before) pieces.push(before);
        if (!after) {
            rest = null;
            break;
        }
        rest = after;
    }
    if (rest) pieces.push(rest);
    return pieces;
}

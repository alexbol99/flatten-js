import {ORIENTATION} from '../utils/constants';
import type {Face} from '../shapes/face';
import type {Polygon} from '../shapes/polygon';
import type {Orientation} from '../utils/constants';

/**
 * Orientation of the outer faces of a polygon. Faces may come in any order, a hole can be the first,
 * but the largest face is always an outer one.
 */
function outerOrientation(polygon: Polygon): Orientation {
    let outer: Face | undefined;
    let maxArea = 0;
    for (const face of polygon.faces) {
        const area = face.area();
        if (area > maxArea) {
            outer = face;
            maxArea = area;
        }
    }
    return outer ? outer.orientation() : ORIENTATION.NOT_ORIENTABLE;
}

/**
 * True if outer faces of one polygon are clockwise and of the other counterclockwise.
 * Empty and degenerate polygons have no orientation, so they are never opposite to another polygon.
 */
export function haveOppositeOrientation(polygon1: Polygon, polygon2: Polygon): boolean {
    const orientation1 = outerOrientation(polygon1);
    const orientation2 = outerOrientation(polygon2);
    return (
        orientation1 !== orientation2 &&
        orientation1 !== ORIENTATION.NOT_ORIENTABLE &&
        orientation2 !== ORIENTATION.NOT_ORIENTABLE
    );
}

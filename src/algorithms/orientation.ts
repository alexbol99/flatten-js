import {Polygon} from '../shapes/polygon';
import {ray_shoot} from './ray_shooting';
import {BOUNDARY, INSIDE, ORIENTATION, OUTSIDE} from '../utils/constants';
import type {Face} from '../shapes/face';
import type {Point} from '../shapes/point';
import type {Inclusion, Orientation} from '../utils/constants';
import type {ToleranceOptions} from '../types';

/**
 * Orientation of the outer faces of a polygon. Faces may come in any order, a hole can be the first,
 * but the largest face is always an outer one.
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function outerOrientation(polygon: Polygon, options?: ToleranceOptions): Orientation {
    let outer: Face | undefined;
    let maxArea = 0;
    for (const face of polygon.faces) {
        const area = face.area();
        if (area > maxArea) {
            outer = face;
            maxArea = area;
        }
    }
    return outer ? outer.orientation(options) : ORIENTATION.NOT_ORIENTABLE;
}

/**
 * True if outer faces of one polygon are clockwise and of the other counterclockwise.
 * Empty and degenerate polygons have no orientation, so they are never opposite to another polygon.
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function haveOppositeOrientation(polygon1: Polygon, polygon2: Polygon, options?: ToleranceOptions): boolean {
    const orientation1 = outerOrientation(polygon1, options);
    const orientation2 = outerOrientation(polygon2, options);
    return (
        orientation1 !== orientation2 &&
        orientation1 !== ORIENTATION.NOT_ORIENTABLE &&
        orientation2 !== ORIENTATION.NOT_ORIENTABLE
    );
}

/** Points of the face that show where it lies: start and middle of every edge */
function* probePoints(face: Face): Generator<Point> {
    for (const edge of face) {
        yield edge.start;
        yield edge.middle();
    }
}

/**
 * Where the face lies relative to another face, by its first point that is not on the boundary of that face.
 * The other face is given as a polygon of one face. BOUNDARY means that the faces coincide.
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function locateFace(face: Face, other: Polygon, options?: ToleranceOptions): Inclusion {
    for (const point of probePoints(face)) {
        const location = ray_shoot(other, point, options);
        if (location !== BOUNDARY) return location;
    }
    return BOUNDARY;
}

/**
 * True if the face has points both inside and outside of the other face
 * @param options - comparison options, see {@link ToleranceOptions}
 */
function overlapsPartially(face: Face, other: Polygon, options?: ToleranceOptions): boolean {
    const locations = new Set<Inclusion>();
    for (const point of probePoints(face)) {
        locations.add(ray_shoot(other, point, options));
        if (locations.has(INSIDE) && locations.has(OUTSIDE)) return true;
    }
    return false;
}

/**
 * True if some outer faces of the polygon are clockwise and some counterclockwise.
 * A face is outer when it lies inside an even number of other faces: 0 for an island, 2 for an island in a hole.
 * Only outer faces are compared: a hole that has the same orientation as its island is not reported.
 * Faces that overlap partially or coincide make the polygon invalid in another way and are not reported either.
 * @param options - comparison options, see {@link ToleranceOptions}
 */
export function hasDifferentOuterOrientations(polygon: Polygon, options?: ToleranceOptions): boolean {
    if (polygon.faces.size < 2) return false;
    const orientation = outerOrientation(polygon, options);
    const polygons = new Map<Face, Polygon>();
    const asPolygon = (face: Face): Polygon => {
        let result = polygons.get(face);
        if (!result) {
            result = new Polygon(face.shapes);
            polygons.set(face, result);
        }
        return result;
    };

    for (const face of polygon.faces) {
        // A face that differs from the largest one should be a hole
        if (face.orientation(options) === orientation || face.orientation(options) === ORIENTATION.NOT_ORIENTABLE)
            continue;
        const neighbours = polygon.faces.search(face.box).filter(other => other !== face);
        const locations = neighbours.map(other => locateFace(face, asPolygon(other), options));
        const isOuter = locations.filter(location => location === INSIDE).length % 2 === 0;
        if (
            isOuter &&
            !locations.includes(BOUNDARY) &&
            !neighbours.some(other => overlapsPartially(face, asPolygon(other), options))
        ) {
            return true;
        }
    }
    return false;
}

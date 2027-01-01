import * as lin from './distance_linear';
import * as curves from './distance_curves';
import * as poly from './distance_polygon';
import * as planarSet from '../data_structures/planar_set';

/**
 * Functions that measure the distance between two shapes of given types. Each one returns the distance and the
 * shortest segment, which starts on the first shape, see {@link DistanceResult}. In most code
 * <code>shape1.distanceTo(shape2)</code> is simpler: it chooses the function by the types of the shapes.
 */
export class Distance {
    /** Distance and shortest segment between two points */
    static point2point = lin.point2point;

    /** Distance and shortest segment between a point and a line */
    static point2line = lin.point2line;

    /** Distance and shortest segment between a point and a circle */
    static point2circle = curves.point2circle;

    /** Distance and shortest segment between a point and a segment */
    static point2segment = lin.point2segment;

    /** Distance and shortest segment between a point and an arc */
    static point2arc = curves.point2arc;

    /** Distance and shortest segment between a point and an edge of a polygon */
    static point2edge = poly.point2edge;

    /** Distance and shortest segment between a segment and a line */
    static segment2line = lin.segment2line;

    /** Distance and shortest segment between two segments */
    static segment2segment = lin.segment2segment;

    /** Distance and shortest segment between a segment and a circle */
    static segment2circle = curves.segment2circle;

    /** Distance and shortest segment between a segment and an arc */
    static segment2arc = curves.segment2arc;

    /** Distance and shortest segment between two circles */
    static circle2circle = curves.circle2circle;

    /** Distance and shortest segment between a circle and a line */
    static circle2line = curves.circle2line;

    /** Distance and shortest segment between an arc and a line */
    static arc2line = curves.arc2line;

    /** Distance and shortest segment between an arc and a circle */
    static arc2circle = curves.arc2circle;

    /** Distance and shortest segment between two arcs */
    static arc2arc = curves.arc2arc;

    /** Distance and shortest segment between a point and a polygon */
    static point2polygon = poly.point2polygon;

    /** Distance and shortest segment between a segment, a line, a circle or an arc and a polygon */
    static shape2polygon = poly.shape2polygon;

    /** Distance and shortest segment between two polygons */
    static polygon2polygon = poly.polygon2polygon;

    /** @internal */
    static box2box_minmax = planarSet.box2box_minmax;

    /** @internal */
    static minmax_tree_process_level = planarSet.minmax_tree_process_level;

    /** @internal */
    static minmax_tree = planarSet.minmax_tree;

    /** @internal */
    static minmax_tree_calc_distance = planarSet.minmax_tree_calc_distance;

    /** Distance and shortest segment between a shape and a planar set */
    static shape2planarSet = lin.shape2planarSet;

    /** @internal */
    static sort = lin.sort;

    /** Distance and shortest segment between two shapes, the same as <code>shape1.distanceTo(shape2)</code> */
    static distance = lin.distance;

    /** @internal */
    static distanceToArray = lin.distanceToArray;

    /** Distance and shortest segment between a shape and a multiline */
    static shape2multiline = lin.shape2multiline;

    /** Distance and shortest segment between two multilines */
    static multiline2multiline = lin.multiline2multiline;
}

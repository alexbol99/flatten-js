import * as lin from './distance_linear';
import * as curves from './distance_curves';
import * as poly from './distance_polygon';
import * as planarSet from '../data_structures/planar_set';

/**
 * Distance pair functions of all groups, collected in one object (1.x <code>Flatten.Distance</code>)
 */
export class Distance {
    static point2point = lin.point2point;

    static point2line = lin.point2line;

    static point2circle = curves.point2circle;

    static point2segment = lin.point2segment;

    static point2arc = curves.point2arc;

    static point2edge = poly.point2edge;

    static segment2line = lin.segment2line;

    static segment2segment = lin.segment2segment;

    static segment2circle = curves.segment2circle;

    static segment2arc = curves.segment2arc;

    static circle2circle = curves.circle2circle;

    static circle2line = curves.circle2line;

    static arc2line = curves.arc2line;

    static arc2circle = curves.arc2circle;

    static arc2arc = curves.arc2arc;

    static point2polygon = poly.point2polygon;

    static shape2polygon = poly.shape2polygon;

    static polygon2polygon = poly.polygon2polygon;

    /** @internal */
    static box2box_minmax = planarSet.box2box_minmax;

    /** @internal */
    static minmax_tree_process_level = planarSet.minmax_tree_process_level;

    /** @internal */
    static minmax_tree = planarSet.minmax_tree;

    /** @internal */
    static minmax_tree_calc_distance = planarSet.minmax_tree_calc_distance;

    static shape2planarSet = lin.shape2planarSet;

    /** @internal */
    static sort = lin.sort;

    static distance = lin.distance;

    /** @internal */
    static distanceToArray = lin.distanceToArray;

    static shape2multiline = lin.shape2multiline;

    static multiline2multiline = lin.multiline2multiline;
}

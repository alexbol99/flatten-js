'use strict';

import Flatten from '../flatten';
import * as lin from './distance_linear';
import * as curves from './distance_curves';
import * as planarSet from '../data_structures/planar_set';
import {LT} from '../utils/utils';

export class Distance {
    static point2point = lin.point2point;

    static point2line = lin.point2line;

    static point2circle = curves.point2circle;

    static point2segment = lin.point2segment;

    static point2arc = curves.point2arc;

    /**
     * Calculate distance and shortest segment between point and edge
     * @param pt
     * @param edge
     * @returns {[number, Flatten.Segment]}
     */
    static point2edge(pt, edge) {
        return edge.shape instanceof Flatten.Segment
            ? Distance.point2segment(pt, edge.shape)
            : Distance.point2arc(pt, edge.shape);
    }

    static segment2line = lin.segment2line;

    static segment2segment = lin.segment2segment;

    static segment2circle = curves.segment2circle;

    static segment2arc = curves.segment2arc;

    static circle2circle = curves.circle2circle;

    static circle2line = curves.circle2line;

    static arc2line = curves.arc2line;

    static arc2circle = curves.arc2circle;

    static arc2arc = curves.arc2arc;

    /**
     * Calculate distance and shortest segment between point and polygon
     * @param point
     * @param polygon
     * @returns {[number, Flatten.Segment]} - distance and shortest segment
     */
    static point2polygon(point, polygon) {
        let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Flatten.Segment()];
        for (let edge of polygon.edges) {
            let [dist, shortest_segment] = Distance.point2edge(point, edge);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
        return min_dist_and_segment;
    }

    static shape2polygon(shape, polygon) {
        let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Flatten.Segment()];
        for (let edge of polygon.edges) {
            let [dist, shortest_segment] = shape.distanceTo(edge.shape);
            if (LT(dist, min_dist_and_segment[0])) {
                min_dist_and_segment = [dist, shortest_segment];
            }
        }
        return min_dist_and_segment;
    }

    /**
     * Calculate distance and shortest segment between two polygons
     * @param polygon1
     * @param polygon2
     * @returns {[number, Flatten.Segment]} - distance and shortest segment
     */
    static polygon2polygon(polygon1, polygon2) {
        let min_dist_and_segment = [Number.POSITIVE_INFINITY, new Flatten.Segment()];
        for (let edge1 of polygon1.edges) {
            for (let edge2 of polygon2.edges) {
                let [dist, shortest_segment] = edge1.shape.distanceTo(edge2.shape);
                if (LT(dist, min_dist_and_segment[0])) {
                    min_dist_and_segment = [dist, shortest_segment];
                }
            }
        }
        return min_dist_and_segment;
    }

    static box2box_minmax = planarSet.box2box_minmax;

    static minmax_tree_process_level = planarSet.minmax_tree_process_level;

    static minmax_tree = planarSet.minmax_tree;

    static minmax_tree_calc_distance = planarSet.minmax_tree_calc_distance;

    static shape2planarSet = lin.shape2planarSet;

    static sort = lin.sort;

    static distance = lin.distance;

    static distanceToArray = lin.distanceToArray;

    static shape2multiline = lin.shape2multiline;

    static multiline2multiline = lin.multiline2multiline;
}

Flatten.Distance = Distance;

/**
 * Created by Alex Bol on 3/12/2017.
 */

'use strict';

import IntervalTree from '@flatten-js/interval-tree';
import {KIND, isEdge} from '../utils/kind';
import {LE, LT} from '../utils/utils';
import {Box} from '../classes/box';

/**
 * Class representing a planar set - a generic container with ability to keep and retrieve shapes and
 * perform spatial queries. Planar set is an extension of Set container, so it supports
 * Set properties and methods
 */
export class PlanarSet extends Set {
    /**
     * Type brand, see src/utils/kind.js
     * @ignore
     */
    get [KIND]() {
        return 'planarset';
    }

    /**
     * Create new instance of PlanarSet
     * @param shapes - array or set of geometric objects to store in planar set
     * Each object should have a <b>box</b> property
     */
    constructor(shapes) {
        super(shapes);
        this.index = new IntervalTree();
        this.forEach(shape => this.index.insert(shape));
    }

    /**
     * Add new shape to planar set and to its spatial index.<br/>
     * If shape already exist, it will not be added again.
     * This happens with no error, it is possible to use <i>size</i> property to check if
     * a shape was actually added.<br/>
     * Method returns planar set object updated and may be chained
     * @param {AnyShape | {Box, AnyShape}} entry - shape to be added, should have valid <i>box</i> property
     * Another option to transfer as an object {key: Box, value: AnyShape}
     * @returns {PlanarSet}
     */
    add(entry) {
        let size = this.size;
        const {key, value} = entry;
        const box = key || entry.box;
        const shape = value || entry;
        super.add(shape);
        // size not changed - item not added, probably trying to add same item twice
        if (this.size > size) {
            let node = this.index.insert(box, shape);
        }
        return this; // in accordance to Set.add interface
    }

    /**
     * Delete shape from planar set. Returns true if shape was actually deleted, false otherwise
     * @param {AnyShape | {Box, AnyShape}} entry - shape to be deleted
     * @returns {boolean}
     */
    delete(entry) {
        const {key, value} = entry;
        const box = key || entry.box;
        const shape = value || entry;
        let deleted = super.delete(shape);
        if (deleted) {
            this.index.remove(box, shape);
        }
        return deleted;
    }

    /**
     * Clear planar set
     */
    clear() {
        super.clear();
        this.index = new IntervalTree();
    }

    /**
     * 2d range search in planar set.<br/>
     * Returns array of all shapes in planar set which bounding box is intersected with query box
     * @param {Box} box - query box
     * @returns {AnyShape[]}
     */
    search(box) {
        let resp = this.index.search(box);
        return resp;
    }

    /**
     * Point location test. Returns array of shapes which contains given point
     * @param {Point} point - query point
     * @returns {AnyShape[]}
     */
    hit(point) {
        let box = new Box(point.x - 1, point.y - 1, point.x + 1, point.y + 1);
        let resp = this.index.search(box);
        return resp.filter(shape => point.on(shape));
    }

    /**
     * Returns svg string to draw all shapes in planar set
     * @returns {String}
     */
    /**
     * Distance from a shape to the nearest shape of the set, found with the min-max distance tree.
     * Called by Distance.shape2planarSet(), see there.
     * @param {Shape} shape - query shape
     * @param {Array} min_dist_and_segment - result to return if no shape of the set is closer
     * @param {number} [min_stop] - stop distance
     * @returns {Array} [distance, shortest segment from the shape to the set]
     * @ignore
     */
    distanceFrom(shape, min_dist_and_segment, min_stop = Number.POSITIVE_INFINITY) {
        const tree = minmax_tree(shape, this, min_stop);
        [min_dist_and_segment] = minmax_tree_calc_distance(shape, tree.root, min_dist_and_segment);
        return min_dist_and_segment;
    }

    svg() {
        let svgcontent = [...this].reduce((acc, shape) => acc + shape.svg(), '');
        return svgcontent;
    }
}

// Same as Distance.distanceToArray(), without a default segment for an empty array: the result
// is only used when its distance is smaller than the current one, so the default is never read.
// Keeps Segment (group 1) out of this module (ADR 0001, section 2).
function minDistanceToArray(shape, shapes) {
    let min_dist_and_segment = [Number.POSITIVE_INFINITY, undefined];
    for (let other of shapes) {
        let [dist, shortest_segment] = shape.distanceTo(other);
        if (LT(dist, min_dist_and_segment[0])) {
            min_dist_and_segment = [dist, shortest_segment];
        }
    }
    return min_dist_and_segment;
}

/**
 * Returns [mindist, maxdist] array of squared minimal and maximal distance between boxes
 * Minimal distance by x is
 *    (box2.xmin - box1.xmax), if box1 is left to box2
 *    (box1.xmin - box2.xmax), if box2 is left to box1
 *    0,                       if box1 and box2 are intersected by x
 * Minimal distance by y is defined in the same way
 *
 * Maximal distance is estimated as a sum of squared dimensions of the merged box
 *
 * @param box1
 * @param box2
 * @returns {Number | Number} - minimal and maximal distance
 */
export function box2box_minmax(box1, box2) {
    let mindist_x = Math.max(Math.max(box1.xmin - box2.xmax, 0), Math.max(box2.xmin - box1.xmax, 0));
    let mindist_y = Math.max(Math.max(box1.ymin - box2.ymax, 0), Math.max(box2.ymin - box1.ymax, 0));
    let mindist = mindist_x * mindist_x + mindist_y * mindist_y;

    let box = box1.merge(box2);
    let dx = box.xmax - box.xmin;
    let dy = box.ymax - box.ymin;
    let maxdist = dx * dx + dy * dy;

    return [mindist, maxdist];
}

export function minmax_tree_process_level(shape, level, min_stop, tree) {
    // Calculate minmax distance to each shape in current level
    // Insert result into the interval tree for further processing
    // update min_stop with maxdist, it will be the new stop distance
    let mindist, maxdist;
    for (let node of level) {
        // [mindist, maxdist] = box2box_minmax(shape.box, node.max);
        // if (GT(mindist, min_stop))
        //     continue;

        // Estimate min-max dist to the shape stored in the node.items, using node.item.key which is shape's box
        [mindist, maxdist] = box2box_minmax(shape.box, node.item.key);
        for (let value of node.item.values) {
            if (isEdge(value)) {
                tree.insert([mindist, maxdist], value.shape);
            } else {
                tree.insert([mindist, maxdist], value);
            }
        }

        if (LT(maxdist, min_stop)) {
            min_stop = maxdist; // this will be the new distance estimation
        }
    }

    if (level.length === 0) return min_stop;

    // Calculate new level from left and right children of the current
    let new_level_left = level
        .map(node => (node.left.isNil() ? undefined : node.left))
        .filter(node => node !== undefined);
    let new_level_right = level
        .map(node => (node.right.isNil() ? undefined : node.right))
        .filter(node => node !== undefined);
    // Merge left and right subtrees and leave only relevant subtrees
    let new_level = [...new_level_left, ...new_level_right].filter(node => {
        // Node subtree quick reject, node.max is a subtree box
        let [mindist, maxdist] = box2box_minmax(shape.box, node.max);
        return LE(mindist, min_stop);
    });

    min_stop = minmax_tree_process_level(shape, new_level, min_stop, tree);
    return min_stop;
}

/**
 * Calculates sorted tree of [mindist, maxdist] intervals between query shape
 * and shapes of the planar set.
 * @param shape
 * @param set
 */
export function minmax_tree(shape, set, min_stop) {
    let tree = new IntervalTree();
    let level = [set.index.root];
    let squared_min_stop = min_stop < Number.POSITIVE_INFINITY ? min_stop * min_stop : Number.POSITIVE_INFINITY;
    squared_min_stop = minmax_tree_process_level(shape, level, squared_min_stop, tree);
    return tree;
}

export function minmax_tree_calc_distance(shape, node, min_dist_and_segment) {
    let min_dist_and_segment_new, stop;
    if (node != null && !node.isNil()) {
        [min_dist_and_segment_new, stop] = minmax_tree_calc_distance(shape, node.left, min_dist_and_segment);

        if (stop) {
            return [min_dist_and_segment_new, stop];
        }

        if (LT(min_dist_and_segment_new[0], Math.sqrt(node.item.key.low))) {
            return [min_dist_and_segment_new, true]; // stop condition
        }

        let [dist, shortest_segment] = minDistanceToArray(shape, node.item.values);
        if (LT(dist, min_dist_and_segment_new[0])) {
            min_dist_and_segment_new = [dist, shortest_segment];
        }

        [min_dist_and_segment_new, stop] = minmax_tree_calc_distance(shape, node.right, min_dist_and_segment_new);

        return [min_dist_and_segment_new, stop];
    }

    return [min_dist_and_segment, false];
}

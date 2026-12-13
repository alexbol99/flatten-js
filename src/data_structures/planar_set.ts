/**
 * Created by Alex Bol on 3/12/2017.
 */

import IntervalTree from '@flatten-js/interval-tree';
import type {IntervalInput, Node} from '@flatten-js/interval-tree';
import {KIND, isEdge} from '../utils/kind';
import {LE, LT} from '../utils/utils';
import {Box} from '../classes/box';
import type {Point} from '../classes/point';
import type {AnyShape, DistanceResult} from '../types';

/**
 * What a planar set stores: any object with a bounding box (shapes, and the edges and faces of a
 * polygon). <code>svg()</code> is needed only by <code>PlanarSet.svg()</code>, and
 * <code>distanceTo()</code> only by the distance from a shape to the set. Its parameter is typed
 * <code>never</code> so that any shape's own <code>distanceTo()</code> fits (P3.14: with a
 * <code>PlanarSetShape</code> parameter, <code>PlanarSet&lt;Segment&gt;</code> did not type check).
 */
export interface PlanarSetShape {
    readonly box: Box;
    svg?(): string;
    distanceTo?(other: never): DistanceResult;
}

/** An entry given with its own key: the shape is indexed under <code>key</code>, not its box */
export interface PlanarSetKeyedEntry<T> {
    key: Box;
    value: T;
}

/** Shape of the minmax distance tree: values are shapes, keys are [mindist, maxdist] */
type MinMaxTree = IntervalTree<PlanarSetShape>;
type MinMaxNode = Node<PlanarSetShape>;

// Box is the key of the interval tree. It has the tree's interval interface (low, high, less_than,
// equal_to, merge...), but with {x, y} corners, which the interval tree's typings do not describe.
const asInterval = (box: Box): IntervalInput => box as unknown as IntervalInput;

/**
 * Class representing a planar set - a generic container with ability to keep and retrieve shapes and
 * perform spatial queries. Planar set is an extension of Set container, so it supports
 * Set properties and methods
 */
export class PlanarSet<T extends PlanarSetShape = PlanarSetShape> extends Set<T> {
    /** Spatial index of the set: an interval tree of the shapes, keyed by their boxes */
    declare index: IntervalTree<T>;

    /**
     * Type brand, see src/utils/kind.ts
     * @ignore
     */
    get [KIND](): 'planarset' {
        return 'planarset';
    }

    /**
     * Create new instance of PlanarSet
     * @param shapes - array or set of geometric objects to store in planar set
     * Each object should have a <b>box</b> property
     */
    constructor(shapes?: Iterable<T> | null) {
        super(shapes);
        this.index = new IntervalTree<T>();
        // Inserts each shape as a key with no value, as 1.x does
        this.forEach(shape => this.index.insert(shape as unknown as IntervalInput));
    }

    /**
     * Add new shape to planar set and to its spatial index.<br/>
     * If shape already exist, it will not be added again.
     * This happens with no error, it is possible to use <i>size</i> property to check if
     * a shape was actually added.<br/>
     * Method returns planar set object updated and may be chained
     * @param entry - shape to be added, should have valid <i>box</i> property
     * Another option to transfer as an object {key: Box, value: AnyShape}
     */
    add(entry: T | PlanarSetKeyedEntry<T>): this {
        const size = this.size;
        const {key, value} = entry as Partial<PlanarSetKeyedEntry<T>>;
        const box = key || (entry as T).box;
        const shape = value || (entry as T);
        super.add(shape);
        // size not changed - item not added, probably trying to add same item twice
        if (this.size > size) {
            this.index.insert(asInterval(box), shape);
        }
        return this; // in accordance to Set.add interface
    }

    /**
     * Delete shape from planar set. Returns true if shape was actually deleted, false otherwise
     * @param entry - shape to be deleted
     */
    delete(entry: T | PlanarSetKeyedEntry<T>): boolean {
        const {key, value} = entry as Partial<PlanarSetKeyedEntry<T>>;
        const box = key || (entry as T).box;
        const shape = value || (entry as T);
        const deleted = super.delete(shape);
        if (deleted) {
            this.index.remove(asInterval(box), shape);
        }
        return deleted;
    }

    /**
     * Clear planar set
     */
    clear(): void {
        super.clear();
        this.index = new IntervalTree<T>();
    }

    /**
     * 2d range search in planar set.<br/>
     * Returns array of all shapes in planar set which bounding box is intersected with query box
     * @param box - query box
     */
    search(box: Box): T[] {
        const resp = this.index.search(asInterval(box));
        return resp;
    }

    /**
     * Point location test. Returns array of shapes which contains given point
     * @param point - query point
     */
    hit(point: Point): T[] {
        const box = new Box(point.x - 1, point.y - 1, point.x + 1, point.y + 1);
        const resp = this.index.search(asInterval(box));
        // The set holds any PlanarSetShape; Point.on() is typed with the library shapes
        return resp.filter(shape => point.on(shape as unknown as AnyShape));
    }

    /**
     * Distance from a shape to the nearest shape of the set, found with the min-max distance tree.
     * Called by Distance.shape2planarSet(), see there.
     * @param shape - query shape
     * @param min_dist_and_segment - result to return if no shape of the set is closer
     * @param [min_stop] - stop distance
     * @returns [distance, shortest segment from the shape to the set]
     * @internal Call-back hook of ADR 0001, section 3; hidden from the public typings (ADR 0002, list A)
     */
    distanceFrom(
        shape: PlanarSetShape,
        min_dist_and_segment: DistanceResult,
        min_stop = Number.POSITIVE_INFINITY
    ): DistanceResult {
        const tree = minmax_tree(shape, this, min_stop);
        [min_dist_and_segment] = minmax_tree_calc_distance(shape, tree.root, min_dist_and_segment);
        return min_dist_and_segment;
    }

    /**
     * Returns svg string to draw all shapes in planar set
     */
    svg(): string {
        const svgcontent = [...this].reduce((acc, shape) => acc + shape.svg!(), '');
        return svgcontent;
    }
}

/** A shape whose <code>distanceTo()</code> is called with another shape of the set */
interface DistanceToAny {
    distanceTo(other: PlanarSetShape): DistanceResult;
}

// Same as Distance.distanceToArray(), without a default segment for an empty array: the result
// is only used when its distance is smaller than the current one, so the default is never read.
// Keeps Segment (group 1) out of this module (ADR 0001, section 2).
function minDistanceToArray(shape: PlanarSetShape, shapes: PlanarSetShape[]): DistanceResult {
    let min_dist_and_segment = [Number.POSITIVE_INFINITY, undefined] as unknown as DistanceResult;
    for (const other of shapes) {
        const [dist, shortest_segment] = (shape as DistanceToAny).distanceTo(other);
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
 * @returns minimal and maximal distance
 */
export function box2box_minmax(box1: Box, box2: Box): [mindist: number, maxdist: number] {
    const mindist_x = Math.max(Math.max(box1.xmin - box2.xmax, 0), Math.max(box2.xmin - box1.xmax, 0));
    const mindist_y = Math.max(Math.max(box1.ymin - box2.ymax, 0), Math.max(box2.ymin - box1.ymax, 0));
    const mindist = mindist_x * mindist_x + mindist_y * mindist_y;

    const box = box1.merge(box2);
    const dx = box.xmax - box.xmin;
    const dy = box.ymax - box.ymin;
    const maxdist = dx * dx + dy * dy;

    return [mindist, maxdist];
}

export function minmax_tree_process_level(
    shape: PlanarSetShape,
    level: MinMaxNode[],
    min_stop: number,
    tree: MinMaxTree
): number {
    // Calculate minmax distance to each shape in current level
    // Insert result into the interval tree for further processing
    // update min_stop with maxdist, it will be the new stop distance
    let mindist: number, maxdist: number;
    for (const node of level) {
        // [mindist, maxdist] = box2box_minmax(shape.box, node.max);
        // if (GT(mindist, min_stop))
        //     continue;

        // Estimate min-max dist to the shape stored in the node.items, using node.item.key which is shape's box
        [mindist, maxdist] = box2box_minmax(shape.box, node.item.key as unknown as Box);
        for (const value of node.item.values) {
            if (isEdge(value)) {
                tree.insert([mindist, maxdist], value.shape as PlanarSetShape);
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
    const new_level_left = level
        .map(node => (node.left!.isNil() ? undefined : node.left!))
        .filter(node => node !== undefined);
    const new_level_right = level
        .map(node => (node.right!.isNil() ? undefined : node.right!))
        .filter(node => node !== undefined);
    // Merge left and right subtrees and leave only relevant subtrees
    const new_level = [...new_level_left, ...new_level_right].filter(node => {
        // Node subtree quick reject, node.max is a subtree box
        const [mindist] = box2box_minmax(shape.box, node.max as unknown as Box);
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
 * @param min_stop
 */
export function minmax_tree(shape: PlanarSetShape, set: PlanarSet, min_stop: number): MinMaxTree {
    const tree: MinMaxTree = new IntervalTree();
    const level = [set.index.root as MinMaxNode];
    const squared_min_stop = min_stop < Number.POSITIVE_INFINITY ? min_stop * min_stop : Number.POSITIVE_INFINITY;
    minmax_tree_process_level(shape, level, squared_min_stop, tree);
    return tree;
}

export function minmax_tree_calc_distance(
    shape: PlanarSetShape,
    node: MinMaxNode | null,
    min_dist_and_segment: DistanceResult
): [DistanceResult, boolean] {
    let min_dist_and_segment_new: DistanceResult, stop: boolean;
    if (node != null && !node.isNil()) {
        [min_dist_and_segment_new, stop] = minmax_tree_calc_distance(shape, node.left, min_dist_and_segment);

        if (stop) {
            return [min_dist_and_segment_new, stop];
        }

        if (LT(min_dist_and_segment_new[0], Math.sqrt(node.item.key!.low as number))) {
            return [min_dist_and_segment_new, true]; // stop condition
        }

        const [dist, shortest_segment] = minDistanceToArray(shape, node.item.values);
        if (LT(dist, min_dist_and_segment_new[0])) {
            min_dist_and_segment_new = [dist, shortest_segment];
        }

        [min_dist_and_segment_new, stop] = minmax_tree_calc_distance(shape, node.right, min_dist_and_segment_new);

        return [min_dist_and_segment_new, stop];
    }

    return [min_dist_and_segment, false];
}

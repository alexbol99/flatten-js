/*
    Dimensionally extended 9-intersected model
    See https://en.wikipedia.org/wiki/DE-9IM for more details
 */
import type {AnyShape} from '../types';

// const DISJOINT = RegExp('FF.FF....');
const EQUAL = RegExp('T.F..FFF.|T.F...F..');
const INTERSECT = RegExp('T........|.T.......|...T.....|....T....');
const TOUCH = RegExp('FT.......|F..T.....|F...T....');
const INSIDE = RegExp('T.F..F...');
const COVERED = RegExp('T.F..F...|.TF..F...|..FT.F...|..F.TF...');

/**
 * Cell of the DE9IM matrix: the shapes of the intersection, an empty array if the parts do not
 * intersect, or undefined if not computed
 */
export type DE9IMElement = AnyShape[] | undefined;

/** The nine cells of the DE9IM matrix, row by row: interior, boundary, exterior */
export type DE9IMMatrix = [
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement,
    DE9IMElement
];

/**
 * Intersection matrix of two shapes by the
 * [DE-9IM model](https://en.wikipedia.org/wiki/DE-9IM), returned by {@link Relations.relate}. A cell says how a part
 * of the first shape (its interior, boundary or exterior) meets a part of the second one: <code>I2B</code> is the
 * intersection of the interior of the first shape with the boundary of the second.
 */
class DE9IM {
    /**
     * Array representing 3x3 intersection matrix
     */
    declare m: DE9IMMatrix;

    /**
     * Create new instance of DE9IM matrix
     */
    constructor() {
        this.m = new Array(9).fill(undefined) as DE9IMMatrix;
    }

    /**
     * Get Interior To Interior intersection
     */
    get I2I(): DE9IMElement {
        return this.m[0];
    }

    /**
     * Set Interior To Interior intersection
     * @param geom
     */
    set I2I(geom: DE9IMElement) {
        this.m[0] = geom;
    }

    /**
     * Get Interior To Boundary intersection
     */
    get I2B(): DE9IMElement {
        return this.m[1];
    }

    /**
     * Set Interior to Boundary intersection
     * @param geom
     */
    set I2B(geom: DE9IMElement) {
        this.m[1] = geom;
    }

    /**
     * Get Interior To Exterior intersection
     */
    get I2E(): DE9IMElement {
        return this.m[2];
    }

    /**
     * Set Interior to Exterior intersection
     * @param geom
     */
    set I2E(geom: DE9IMElement) {
        this.m[2] = geom;
    }

    /**
     * Get Boundary To Interior intersection
     */
    get B2I(): DE9IMElement {
        return this.m[3];
    }

    /**
     * Set Boundary to Interior intersection
     * @param geom
     */
    set B2I(geom: DE9IMElement) {
        this.m[3] = geom;
    }

    /**
     * Get Boundary To Boundary intersection
     */
    get B2B(): DE9IMElement {
        return this.m[4];
    }

    /**
     * Set Boundary to Boundary intersection
     * @param geom
     */
    set B2B(geom: DE9IMElement) {
        this.m[4] = geom;
    }

    /**
     * Get Boundary To Exterior intersection
     */
    get B2E(): DE9IMElement {
        return this.m[5];
    }

    /**
     * Set Boundary to Exterior intersection
     * @param geom
     */
    set B2E(geom: DE9IMElement) {
        this.m[5] = geom;
    }

    /**
     * Get Exterior To Interior intersection
     */
    get E2I(): DE9IMElement {
        return this.m[6];
    }

    /**
     * Set Exterior to Interior intersection
     * @param geom
     */
    set E2I(geom: DE9IMElement) {
        this.m[6] = geom;
    }

    /**
     * Get Exterior To Boundary intersection
     */
    get E2B(): DE9IMElement {
        return this.m[7];
    }

    /**
     * Set Exterior to Boundary intersection
     * @param geom
     */
    set E2B(geom: DE9IMElement) {
        this.m[7] = geom;
    }

    /**
     * Get Exterior to Exterior intersection
     */
    get E2E(): DE9IMElement {
        return this.m[8];
    }

    /**
     * Set Exterior to Exterior intersection
     * @param geom
     */
    set E2E(geom: DE9IMElement) {
        this.m[8] = geom;
    }

    /**
     * Return de9im matrix as string where<br/>
     * - intersection is 'T'<br/>
     * - not intersected is 'F'<br/>
     * - not relevant is '*'<br/>
     * For example, string 'FF**FF****' means 'DISJOINT'
     */
    toString(): string {
        return this.m
            .map(e => {
                if (e instanceof Array && e.length > 0) {
                    return 'T';
                } else if (e instanceof Array && e.length === 0) {
                    return 'F';
                } else {
                    return '*';
                }
            })
            .join('');
    }

    /** Returns true if the shapes are topologically equal, see {@link Relations.equal} */
    equal(): boolean {
        return EQUAL.test(this.toString());
    }

    /** Returns true if the shapes have at least one point in common, see {@link Relations.intersect} */
    intersect(): boolean {
        return INTERSECT.test(this.toString());
    }

    /** Returns true if the shapes have common points, but their interiors do not intersect, see {@link Relations.touch} */
    touch(): boolean {
        return TOUCH.test(this.toString());
    }

    /** Returns true if the first shape lies in the interior of the second, see {@link Relations.inside} */
    inside(): boolean {
        return INSIDE.test(this.toString());
    }

    /** Returns true if every point of the first shape lies in the interior or on the boundary of the second, see {@link Relations.covered} */
    covered(): boolean {
        return COVERED.test(this.toString());
    }
}

export default DE9IM;

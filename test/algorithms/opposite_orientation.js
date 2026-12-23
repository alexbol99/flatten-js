import {describe, it} from 'vitest';
import {expect} from 'chai';
import {BooleanOperations, Circle, Errors, ORIENTATION, Point, Polygon, Rect, Relations} from '../../index';

const {CCW, CW} = ORIENTATION;
const operations = ['unify', 'subtract', 'intersect', 'innerClip', 'outerClip'];
const predicates = ['equal', 'intersect', 'touch', 'disjoint', 'inside', 'covered', 'contain', 'cover'];

/** Rectangle given by its corners, wound in the given direction */
function rectangle(xmin, ymin, xmax, ymax, orientation) {
    const polygon = new Polygon(new Rect(xmin, ymin, xmax - xmin, ymax - ymin));
    return orientation === CW ? polygon.reverse() : polygon;
}

/** Square with a square hole; the hole is the first face */
function holeFirst(orientation) {
    const polygon = new Polygon();
    polygon.addFace([...rectangle(4, 4, 6, 6, orientation === CW ? CCW : CW).faces][0].shapes);
    polygon.addFace([...rectangle(0, 0, 10, 10, orientation).faces][0].shapes);
    return polygon;
}

describe('Polygons with opposite orientation (issue #295)', () => {
    const mixed = [
        [CW, CCW],
        [CCW, CW]
    ];

    for (const operation of operations) {
        it(`${operation} throws a clear error and leaves the operands as they were`, () => {
            for (const [first, second] of mixed) {
                const a = rectangle(0, 0, 10, 10, first);
                const b = rectangle(5, 5, 15, 15, second);
                const before = JSON.stringify([a, b]);
                expect(() => BooleanOperations[operation](a, b)).to.throw(
                    /opposite orientation.*reverse\(\).*before calling/
                );
                expect(JSON.stringify([a, b])).to.equal(before);
            }
        });

        it(`${operation} throws for polygons that do not intersect too`, () => {
            const a = rectangle(0, 0, 10, 10, CW);
            expect(() => BooleanOperations[operation](a, rectangle(20, 0, 30, 10, CCW))).to.throw(
                Errors.OPPOSITE_POLYGON_ORIENTATION.message
            );
        });
    }

    it('operands with the same orientation keep it, and so does the result', () => {
        for (const orientation of [CCW, CW]) {
            const a = rectangle(0, 0, 10, 10, orientation);
            const b = rectangle(5, 5, 15, 15, orientation);
            const areas = {unify: 175, subtract: 75, intersect: 25};
            for (const [operation, area] of Object.entries(areas)) {
                const result = BooleanOperations[operation](a, b);
                expect(result.area()).to.be.closeTo(area, 1e-9);
                expect(result.orientation()).to.equal(orientation);
            }
            expect(a.orientation()).to.equal(orientation);
            expect(b.orientation()).to.equal(orientation);
        }
    });

    it('the outer face decides, not the first one', () => {
        const strip = [5, -1, 11, 11];
        expect(BooleanOperations.intersect(holeFirst(CCW), rectangle(...strip, CCW)).area()).to.be.closeTo(48, 1e-9);
        expect(BooleanOperations.intersect(holeFirst(CW), rectangle(...strip, CW)).area()).to.be.closeTo(48, 1e-9);
        expect(() => BooleanOperations.intersect(holeFirst(CCW), rectangle(...strip, CW))).to.throw(
            Errors.OPPOSITE_POLYGON_ORIENTATION.message
        );
    });

    it('an empty polygon has no orientation and is accepted', () => {
        for (const orientation of [CCW, CW]) {
            const a = rectangle(0, 0, 10, 10, orientation);
            expect(BooleanOperations.unify(a, new Polygon()).area()).to.equal(100);
            expect(BooleanOperations.subtract(a, new Polygon()).area()).to.equal(100);
        }
    });

    describe('Relations do not depend on orientation', () => {
        const pairs = {
            overlap: [5, 5, 15, 15],
            'common edge': [10, 0, 20, 10],
            inside: [2, 2, 4, 4],
            'inside, on the edge': [0, 2, 4, 4],
            equal: [0, 0, 10, 10],
            disjoint: [20, 0, 30, 10]
        };
        for (const [name, corners] of Object.entries(pairs)) {
            it(name, () => {
                const relations = (first, second) => {
                    const a = rectangle(0, 0, 10, 10, first);
                    const b = rectangle(...corners, second);
                    return predicates.filter(predicate => Relations[predicate](a, b));
                };
                const expected = relations(CCW, CCW);
                for (const [first, second] of mixed) expect(relations(first, second)).to.deep.equal(expected);
            });
        }

        it('a clockwise polygon with a circle and a rect', () => {
            const a = rectangle(0, 0, 10, 10, CW);
            expect(Relations.equal(a, new Rect(0, 0, 10, 10))).to.equal(true);
            expect(Relations.cover(a, new Circle(new Point(5, 5), 5))).to.equal(true);
            expect(a.contains(rectangle(0, 2, 4, 4, CCW))).to.equal(true);
        });

        it('cells keep the direction of the polygon they come from', () => {
            const a = rectangle(0, 0, 10, 10, CW);
            const b = rectangle(5, 5, 15, 15, CCW);
            const matrix = Relations.relate(a, b);
            expect(matrix.I2I[0].orientation()).to.equal(CW);
            expect(matrix.I2E[0].orientation()).to.equal(CW);
            expect(matrix.E2I[0].orientation()).to.equal(CCW);
            const follows = (shapes, polygon) =>
                shapes.every(shape =>
                    [...polygon.edges].some(
                        edge =>
                            shape.start.on(edge.shape) &&
                            shape.end.on(edge.shape) &&
                            shape.tangentInStart().equalTo(edge.shape.tangentInStart())
                    )
                );
            expect(follows([...matrix.B2I, ...matrix.B2E], a)).to.equal(true);
            expect(follows([...matrix.I2B, ...matrix.E2B], b)).to.equal(true);
        });
    });
});

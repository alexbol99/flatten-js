import {describe, it} from 'vitest';
import {expect} from 'chai';
import {BooleanOperations, Circle, Errors, ORIENTATION, Point, Polygon, Rect, Relations, parseWKT} from '../../index';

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

describe('One polygon with differently oriented faces (issue #295)', () => {
    /** Polygon of rectangular faces, each given as [xmin, ymin, xmax, ymax, orientation] */
    const polygonOf = (...faces) => {
        const polygon = new Polygon();
        for (const face of faces) polygon.addFace([...rectangle(...face).faces][0].shapes);
        return polygon;
    };
    const other = rectangle(-5, -5, 3, 3, CCW);
    const message = Errors.DIFFERENT_FACE_ORIENTATION.message;

    const invalid = {
        'two islands': [
            [0, 0, 10, 10, CCW],
            [20, 0, 30, 10, CW]
        ],
        'islands with a common edge': [
            [0, 0, 10, 10, CCW],
            [10, 0, 20, 10, CW]
        ],
        'an island with a hole and another island': [
            [0, 0, 10, 10, CCW],
            [4, 4, 6, 6, CW],
            [20, 0, 30, 10, CW]
        ],
        'an island in a hole': [
            [0, 0, 10, 10, CCW],
            [2, 2, 8, 8, CW],
            [4, 4, 6, 6, CW]
        ]
    };
    for (const [name, faces] of Object.entries(invalid)) {
        it(`throws: ${name}`, () => {
            for (const operation of operations) {
                expect(() => BooleanOperations[operation](polygonOf(...faces), other)).to.throw(message);
                expect(() => BooleanOperations[operation](other, polygonOf(...faces))).to.throw(message);
            }
            expect(() => Relations.relate(polygonOf(...faces), other)).to.throw(message);
        });
    }

    const valid = {
        'a hole': [
            [0, 0, 10, 10, CCW],
            [4, 4, 6, 6, CW]
        ],
        'a hole before its island': [
            [4, 4, 6, 6, CW],
            [0, 0, 10, 10, CCW]
        ],
        'a hole on the edge of its island': [
            [0, 0, 10, 10, CCW],
            [0, 4, 6, 6, CW]
        ],
        'an island in a hole': [
            [0, 0, 10, 10, CCW],
            [2, 2, 8, 8, CW],
            [4, 4, 6, 6, CCW]
        ]
    };
    for (const [name, faces] of Object.entries(valid)) {
        it(`accepts: ${name}`, () => {
            for (const operation of operations) {
                expect(() => BooleanOperations[operation](polygonOf(...faces), other)).to.not.throw();
                expect(() => BooleanOperations[operation](other, polygonOf(...faces))).to.not.throw();
            }
        });
    }

    it('works after reversing the face that differs', () => {
        const polygon = parseWKT('MULTIPOLYGON (((0 0, 10 0, 10 10, 0 10, 0 0)), ((20 0, 20 10, 30 10, 30 0, 20 0)))');
        const strip = rectangle(5, -1, 25, 5, CCW);
        expect(() => BooleanOperations.intersect(polygon, strip)).to.throw(message);
        for (const face of polygon.faces) if (face.orientation() === CW) face.reverse();
        expect(BooleanOperations.intersect(polygon, strip).area()).to.be.closeTo(50, 1e-9);
    });
});

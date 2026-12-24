/**
 * Two copies of the library in one process (issue #316, ADR 0001 sections 4 and 5).
 * The second copy is made by resetting the module registry and importing index.ts again: the same
 * source, other classes. That is what happens when Vitest and Node both load the package, or when a
 * dependency installs its own copy. The 1.x copy is the published 1.7.1.
 */
'use strict';

import {expect} from 'chai';
import {vi} from 'vitest';
import * as A from '../index';
import * as V1 from 'flatten-js-1x';

vi.resetModules();
const B = await import('../index');

const square = (Lib, x, y, size) =>
    new Lib.Polygon([
        [x, y],
        [x, y + size],
        [x + size, y + size],
        [x + size, y]
    ]);

/** One object of each class, built by the given copy */
const samples = Lib => {
    const p = new Lib.Point(0, 0);
    const polygon = square(Lib, 0, 0, 4);
    return {
        isPoint: p,
        isVector: new Lib.Vector(1, 0),
        isSegment: new Lib.Segment(p, new Lib.Point(1, 1)),
        isLine: new Lib.Line(p, new Lib.Point(1, 1)),
        isRay: new Lib.Ray(p, new Lib.Vector(0, 1)),
        isCircle: new Lib.Circle(p, 1),
        isArc: new Lib.Arc(p, 1, 0, 1, true),
        isBox: new Lib.Box(0, 0, 1, 1),
        isRect: new Lib.Rect(0, 0, 1, 1),
        isEdge: [...polygon.edges][0],
        isFace: [...polygon.faces][0],
        isMultiline: new Lib.Multiline([new Lib.Segment(0, 0, 1, 1)]),
        isPolygon: polygon,
        isPlanarSet: new Lib.PlanarSet(),
        isMatrix: new Lib.Matrix()
    };
};

describe('#Two copies of the library', function () {
    it('are really two copies', function () {
        expect(B.Point).to.not.equal(A.Point);
        expect(new B.Point(0, 0)).to.not.be.instanceof(A.Point);
    });

    describe('type checks', function () {
        const own = samples(A);
        const other = samples(B);
        for (const check of Object.keys(own)) {
            it(`${check}() accepts its class from both copies and nothing else`, function () {
                for (const [name, shape] of Object.entries(own)) expect(A[check](shape), name).to.equal(name === check);
                for (const [name, shape] of Object.entries(other)) {
                    expect(A[check](shape), name).to.equal(name === check);
                }
                for (const v of [undefined, null, 1, 'point', {}, {name: 'point'}]) expect(A[check](v)).to.be.false;
            });
        }
        it('accept a subclass', function () {
            class MyPoint extends B.Point {}
            expect(A.isPoint(new MyPoint(1, 2))).to.be.true;
        });
    });

    describe('operations on shapes of the other 2.x copy', function () {
        it('distanceTo, intersect, contains', function () {
            const seg = new B.Segment(0, 0, 4, 0);
            expect(new A.Point(0, 5).distanceTo(seg)[0]).to.equal(5);
            expect(new A.Segment(1, -1, 1, 1).intersect(seg)).to.have.length(1);
            expect(square(A, 0, 0, 4).contains(new B.Point(2, 2))).to.be.true;
            expect(new A.Box(0, 0, 4, 4).contains(new B.Point(2, 2))).to.be.true;
            expect(new A.Box(0, 0, 4, 4).contains(new B.Box(1, 1, 2, 2))).to.be.true;
        });
        it('boolean operations and relations', function () {
            expect(A.BooleanOperations.unify(square(A, 0, 0, 4), square(B, 2, 2, 4)).area()).to.equal(28);
            expect(A.BooleanOperations.subtract(square(A, 0, 0, 4), square(B, 2, 2, 4)).area()).to.equal(12);
            expect(A.Relations.contain(square(A, 0, 0, 4), square(B, 1, 1, 1))).to.be.true;
        });
        it('addFace(face) copies the edges of the face', function () {
            const polygon = new A.Polygon();
            polygon.addFace([...square(B, 0, 0, 3).faces][0]);
            expect(polygon.area()).to.equal(9);
            expect(polygon.edges.size).to.equal(4);
        });
        it('a line cuts a multiline of the other copy', function () {
            const multiline = new B.Multiline([new B.Segment(0, 0, 4, 0), new B.Segment(4, 0, 4, 4)]);
            const relation = square(A, 1, -1, 2).cut(multiline);
            expect(relation).to.be.instanceof(A.Polygon);
        });
    });

    it('share one tolerance', function () {
        const tol = A.Utils.getTolerance();
        try {
            B.Utils.setTolerance(0.01);
            expect(A.Utils.getTolerance()).to.equal(0.01);
            expect(new A.Point(0, 0).equalTo(new A.Point(0.005, 0))).to.be.true;
        } finally {
            A.Utils.setTolerance(tol);
        }
        expect(B.Utils.getTolerance()).to.equal(tol);
    });
});

describe('#Shapes of a 1.x copy', function () {
    const MESSAGE = A.Errors.SHAPE_FROM_1X.message;
    const p1 = new V1.Point(0, 0);
    const seg1 = new V1.Segment(new V1.Point(0, 0), new V1.Point(4, 0));
    const poly1 = square(V1, 0, 0, 4);
    const old = {
        point: p1,
        segment: seg1,
        line: new V1.Line(p1, new V1.Point(1, 1)),
        ray: new V1.Ray(p1, new V1.Vector(0, 1)),
        circle: new V1.Circle(p1, 1),
        arc: new V1.Arc(p1, 1, 0, 1, true),
        box: new V1.Box(0, 0, 1, 1),
        polygon: poly1,
        multiline: new V1.Multiline([seg1])
    };
    const NOT_SHAPES = ['isVector', 'isBox', 'isEdge', 'isFace', 'isPlanarSet', 'isMatrix'];
    const shapes = Object.fromEntries(Object.entries(samples(A)).filter(([check]) => !NOT_SHAPES.includes(check)));

    for (const [name, oldShape] of Object.entries(old)) {
        it(`${name}: distanceTo() and intersect() of every 2.x shape throw a clear error`, function () {
            for (const [key, shape] of Object.entries(shapes)) {
                // Not every class has both methods: a ray has no distanceTo(), a point no intersect()
                if (shape.distanceTo) {
                    expect(() => shape.distanceTo(oldShape), `${key}.distanceTo`).to.throw(MESSAGE);
                }
                if (shape.intersect) expect(() => shape.intersect(oldShape), `${key}.intersect`).to.throw(MESSAGE);
            }
        });
    }
    it('boolean operations and relations throw it', function () {
        const {unify, subtract, intersect, innerClip, outerClip, calculateIntersections} = A.BooleanOperations;
        for (const op of [unify, subtract, intersect, innerClip, outerClip, calculateIntersections]) {
            expect(() => op(square(A, 0, 0, 4), poly1), op.name).to.throw(MESSAGE);
            expect(() => op(poly1, square(A, 0, 0, 4)), op.name).to.throw(MESSAGE);
        }
        expect(() => A.Relations.relate(square(A, 0, 0, 4), poly1)).to.throw(MESSAGE);
        expect(() => square(A, 0, 0, 4).contains(p1)).to.throw(MESSAGE);
        expect(() => new A.Box(0, 0, 4, 4).contains(seg1)).to.throw(MESSAGE);
    });
    it('constructors throw it instead of ignoring the shape', function () {
        expect(() => new A.Segment(p1, new V1.Point(1, 1))).to.throw(MESSAGE);
        expect(() => new A.Line(p1, new V1.Point(1, 1))).to.throw(MESSAGE);
        expect(() => new A.Ray(p1)).to.throw(MESSAGE);
        expect(() => new A.Circle(p1, 5)).to.throw(MESSAGE);
        expect(() => new A.Arc(p1, 5, 0, 1, true)).to.throw(MESSAGE);
        expect(() => new A.Vector(p1, new V1.Point(1, 1))).to.throw(MESSAGE);
        expect(() => new A.Multiline([seg1])).to.throw(MESSAGE);
        expect(() => new A.Polygon([p1, new V1.Point(1, 0), new V1.Point(1, 1)])).to.throw(MESSAGE);
        expect(() => new A.Polygon(new V1.Circle(p1, 1))).to.throw(MESSAGE);
        expect(() => new A.Polygon().addFace([...poly1.faces][0])).to.throw(MESSAGE);
    });
    it('conversion through toJSON() still works', function () {
        expect(new A.Polygon(JSON.parse(JSON.stringify(poly1))).area()).to.equal(16);
        expect(A.isPoint(new A.Point(p1))).to.be.true;
        expect(new A.Segment(seg1).length).to.equal(4);
    });
    it('other unsupported arguments throw their own error', function () {
        expect(() => new A.Segment(0, 0, 1, 1).distanceTo({name: 'point', x: 1, y: 2})).to.throw(
            'Unsupported shape type'
        );
        expect(() => new A.Segment(1)).to.throw('Illegal Parameters');
    });
});

/**
 * Subclass suite (P3.8 of the 2.0 plan): every method that returns a shape of the receiver's
 * class returns an instance of the subclass when called on a subclass, and an instance of the
 * library class itself when called on a library instance.
 */
'use strict';

import {expect} from 'chai';

import {
    Point,
    Vector,
    Segment,
    Line,
    Ray,
    Circle,
    Arc,
    Box,
    Rect,
    Polygon,
    Multiline,
    Matrix,
    BooleanOperations
} from '../../index';

class MyPoint extends Point {
    get label() {
        return `(${this.x}, ${this.y})`;
    }
}
class MyVector extends Vector {}
class MySegment extends Segment {}
class MyLine extends Line {}
class MyRay extends Ray {}
class MyCircle extends Circle {}
class MyArc extends Arc {}
class MyBox extends Box {}
class MyRect extends Rect {}
class MyPolygon extends Polygon {}
class MyMultiline extends Multiline {}
class MyMatrix extends Matrix {}

const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10]
];

/**
 * Cases: [name, receiver class, factory of the receiver, method calls].
 * Each call returns the result, or an array of results, that must be of the receiver class.
 */
const cases = [
    [
        'Point',
        MyPoint,
        C => new C(1, 2),
        {
            clone: p => p.clone(),
            translate: p => p.translate(1, 1),
            translateVector: p => p.translate(new Vector(1, 1)),
            rotate: p => p.rotate(Math.PI / 2, new Point(0, 0)),
            scale: p => p.scale(2, 3),
            transform: p => p.transform(new Matrix().translate(1, 1)),
            projectionOn: p => p.projectionOn(new Line(new Point(0, 0), new Point(10, 10))),
            'projectionOn (anchor)': p => p.projectionOn(new Line(new Point(1, 2), new Vector(0, 1))),
            'projectionOn (on normal)': p => p.projectionOn(new Line(new Point(0, 0), new Vector(1, 2))),
            vertices: p => p.vertices
        }
    ],
    [
        'Vector',
        MyVector,
        C => new C(3, 4),
        {
            clone: v => v.clone(),
            multiply: v => v.multiply(2),
            normalize: v => v.normalize(),
            rotate: v => v.rotate(Math.PI / 3),
            rotate90CW: v => v.rotate90CW(),
            rotate90CCW: v => v.rotate90CCW(),
            invert: v => v.invert(),
            add: v => v.add(new Vector(1, 1)),
            subtract: v => v.subtract(new Vector(1, 1)),
            transform: v => v.transform(new Matrix().scale(2, 2)),
            scale: v => v.scale(2, 2),
            projectionOn: v => v.projectionOn(new Vector(1, 0))
        }
    ],
    [
        'Segment',
        MySegment,
        C => new C(new Point(0, 0), new Point(10, 0)),
        {
            clone: s => s.clone(),
            reverse: s => s.reverse(),
            split: s => s.split(new Point(4, 0)),
            'split (at start)': s => s.split(new Point(0, 0))[1],
            'split (at end)': s => s.split(new Point(10, 0))[0],
            translate: s => s.translate(1, 1),
            rotate: s => s.rotate(1, new Point(1, 1)),
            scale: s => s.scale(2, 2),
            transform: s => s.transform(new Matrix().translate(1, 2))
        }
    ],
    [
        'Line',
        MyLine,
        C => new C(new Point(0, 0), new Point(10, 10)),
        {
            clone: l => l.clone(),
            translate: l => l.translate(1, 1),
            rotate: l => l.rotate(1, new Point(1, 1)),
            scale: l => l.scale(2, 2),
            transform: l => l.transform(new Matrix().translate(1, 2))
        }
    ],
    [
        'Ray',
        MyRay,
        C => new C(new Point(0, 0), new Vector(0, 1)),
        {
            clone: r => r.clone(),
            'split (ray part)': r => r.split(new Point(5, 0))[1],
            translate: r => r.translate(1, 1),
            rotate: r => r.rotate(1, new Point(1, 1)),
            scale: r => r.scale(2, 2),
            transform: r => r.transform(new Matrix().translate(1, 2))
        }
    ],
    [
        'Circle',
        MyCircle,
        C => new C(new Point(0, 0), 5),
        {
            clone: c => c.clone(),
            translate: c => c.translate(1, 1),
            rotate: c => c.rotate(1, new Point(1, 1)),
            scale: c => c.scale(2, 2),
            transform: c => c.transform(new Matrix().translate(1, 2))
        }
    ],
    [
        'Arc',
        MyArc,
        C => new C(new Point(0, 0), 5, 0, (3 * Math.PI) / 2, true),
        {
            clone: a => a.clone(),
            reverse: a => a.reverse(),
            split: a => a.split(new Point(0, 5)),
            'split (at start)': a => a.split(new Point(5, 0))[1],
            breakToFunctional: a => a.breakToFunctional(),
            translate: a => a.translate(1, 1),
            rotate: a => a.rotate(1, new Point(1, 1)),
            scale: a => a.scale(2, 2),
            transform: a => a.transform(new Matrix().translate(1, 2)),
            'transform (mirror)': a => a.transform(new Matrix().scale(-1, 1))
        }
    ],
    [
        'Box',
        MyBox,
        C => new C(0, 0, 10, 5),
        {
            clone: b => b.clone(),
            merge: b => b.merge(new Box(5, 5, 20, 20)),
            extend: b => b.extend(1),
            'extend (by 0)': b => b.extend(0),
            transform: b => b.transform(new Matrix().rotate(1)),
            'transform (identity)': b => b.transform()
        }
    ],
    [
        'Rect',
        MyRect,
        C => new C(0, 0, 10, 5),
        {
            clone: r => r.clone(),
            translate: r => r.translate(1, 1),
            scale: r => r.scale(2, 3)
        }
    ],
    [
        'Polygon',
        MyPolygon,
        C => {
            const p = new C(square);
            p.addFace([
                [2, 2],
                [2, 4],
                [4, 4],
                [4, 2]
            ]);
            p.addFace([
                [20, 0],
                [30, 0],
                [30, 10]
            ]);
            return p;
        },
        {
            clone: p => p.clone(),
            createFromArray: p => p.createFromArray([new Polygon(square)]),
            translate: p => p.translate(new Vector(1, 1)),
            rotate: p => p.rotate(1, new Point(1, 1)),
            scale: p => p.scale(2, 2),
            transform: p => p.transform(new Matrix().translate(1, 2)),
            reverse: p => p.clone().reverse(),
            toArray: p => p.toArray(),
            splitToIslands: p => p.splitToIslands(),
            rearrange: p => p.rearrange(),
            cut: p => p.cut(new Multiline([new Line(new Point(5, 0), new Vector(1, 0))])),
            cutWithLine: p => p.cutWithLine(new Line(new Point(5, 0), new Vector(1, 0))),
            unify: p => BooleanOperations.unify(p, new Polygon(square).translate(new Vector(5, 5))),
            subtract: p => BooleanOperations.subtract(p, new Polygon(square).translate(new Vector(5, 5))),
            intersect: p => BooleanOperations.intersect(p, new Polygon(square).translate(new Vector(5, 5)))
        }
    ],
    [
        'Multiline',
        MyMultiline,
        C =>
            new C([
                new Segment(new Point(0, 0), new Point(10, 0)),
                new Arc(new Point(10, 5), 5, -Math.PI / 2, Math.PI / 2, true),
                new Segment(new Point(10, 10), new Point(0, 10))
            ]),
        {
            clone: m => m.clone(),
            split: m => m.split(new Point(5, 0)),
            clip: m => m.clip(new Polygon(square).translate(new Vector(-5, -5)).scale(2, 2)),
            translate: m => m.translate(new Vector(1, 1)),
            rotate: m => m.rotate(1, new Point(1, 1)),
            transform: m => m.transform(new Matrix().translate(1, 2))
        }
    ],
    [
        'Matrix',
        MyMatrix,
        C => new C(1, 0, 0, 1, 2, 3),
        {
            clone: m => m.clone(),
            multiply: m => m.multiply(new Matrix(2, 0, 0, 2, 0, 0)),
            translate: m => m.translate(1, 1),
            rotate: m => m.rotate(1, 1, 1),
            scale: m => m.scale(2, 2),
            cofactor: m => m.cofactor(),
            fromMatrix3x3: m =>
                m.fromMatrix3x3([
                    [1, 0, 1],
                    [0, 1, 1],
                    [0, 0, 1]
                ])
        }
    ]
];

function results(value) {
    const list = Array.isArray(value) ? value : [value];
    return list.filter(item => item !== null);
}

describe('#Subclasses', function () {
    for (const [name, Sub, make, calls] of cases) {
        const Base = Object.getPrototypeOf(Sub);
        describe(`subclass of ${name}`, function () {
            for (const [method, call] of Object.entries(calls)) {
                it(`${method}() returns the subclass`, function () {
                    const out = results(call(make(Sub)));
                    expect(out).to.not.be.empty;
                    for (const item of out) {
                        expect(item).to.be.an.instanceof(Sub);
                        expect(item.constructor).to.equal(Sub);
                    }
                });
                it(`${method}() on the library class returns the library class`, function () {
                    const out = results(call(make(Base)));
                    expect(out).to.not.be.empty;
                    for (const item of out) {
                        expect(item.constructor).to.equal(Base);
                    }
                });
            }
        });
    }

    it('subclass methods and getters are available on results', function () {
        const p = new MyPoint(1, 2).translate(1, 1).rotate(Math.PI, new Point(2, 3));
        expect(p.label).to.equal(`(${p.x}, ${p.y})`);
    });

    it('a subclass with another constructor signature overrides create()', function () {
        class Pin extends Point {
            constructor(id, x, y) {
                super(x, y);
                this.id = id;
            }
            create(x, y) {
                return new Pin(this.id, x, y);
            }
        }
        const pin = new Pin('A1', 1, 2);
        const moved = pin.translate(3, 4);
        expect(moved).to.be.an.instanceof(Pin);
        expect(moved.id).to.equal('A1');
        expect(moved.x).to.equal(4);
        expect(moved.y).to.equal(6);
        expect(pin.clone().id).to.equal('A1');
    });

    it('a subclass with extra data overrides create() to carry it', function () {
        class Wire extends Segment {
            constructor(...args) {
                super(...args);
                this.net = 'GND';
            }
            create(...args) {
                const wire = super.create(...args);
                wire.net = this.net;
                return wire;
            }
        }
        const wire = new Wire(new Point(0, 0), new Point(10, 0));
        wire.net = 'VCC';
        const [left, right] = wire.split(new Point(4, 0));
        expect(left.net).to.equal('VCC');
        expect(right.net).to.equal('VCC');
        expect(wire.rotate(1).net).to.equal('VCC');
    });

    it('library constructors accept subclass instances', function () {
        expect(new Point(new MyPoint(1, 2))).to.deep.equal({x: 1, y: 2});
        const seg = new MySegment(new Point(1, 2), new Point(3, 4));
        expect(new Segment(seg).equalTo(seg)).to.be.true;
        expect(new Vector(seg)).to.deep.equal({x: 2, y: 2});
        expect(new Vector(new MyVector(1, 2))).to.deep.equal({x: 1, y: 2});
        expect(new Circle(new MyCircle(new Point(1, 1), 2)).r).to.equal(2);
        expect(new Arc(new MyArc(new Point(0, 0), 1, 0, 1, true)).endAngle).to.equal(1);
        expect(new Line(new MyLine(new Point(0, 0), new Vector(0, 1))).norm).to.deep.equal({x: 0, y: 1});
    });

    it('library constructors still accept JSON objects', function () {
        expect(new Point(JSON.parse(JSON.stringify(new MyPoint(1, 2))))).to.deep.equal({x: 1, y: 2});
        const seg = new MySegment(1, 2, 3, 4);
        expect(new Segment(JSON.parse(JSON.stringify(seg))).equalTo(seg)).to.be.true;
    });

    it('static arcSE returns the class it is called on', function () {
        const args = [new Point(0, 0), new Point(1, 0), new Point(0, 1), true];
        expect(MyArc.arcSE(...args).constructor).to.equal(MyArc);
        expect(Arc.arcSE(...args).constructor).to.equal(Arc);
        const {arcSE} = MyArc;
        expect(arcSE(...args).constructor).to.equal(Arc);
        class Tagged extends Arc {
            create(...a) {
                const arc = new Tagged(...a);
                arc.tag = 'bend';
                return arc;
            }
        }
        expect(Tagged.arcSE(...args).tag).to.equal('bend');
        expect(JSON.stringify(MyArc.arcSE(...args))).to.equal(JSON.stringify(Arc.arcSE(...args)));
    });
});

describe('#Subclasses adopt() hook', function () {
    // A family of subclasses that share one converter, as an application would write it
    class FPoint extends Point {}
    class FVector extends Vector {}
    class FSegment extends Segment {}
    class FArc extends Arc {}
    class FCircle extends Circle {}
    class FLine extends Line {}
    class FRay extends Ray {}
    class FRect extends Rect {}
    class Room extends Polygon {}
    class FMultiline extends Multiline {}

    const toFamily = shape => {
        if (shape instanceof Point) return shape instanceof FPoint ? shape : new FPoint(shape);
        if (shape instanceof Vector) return shape instanceof FVector ? shape : new FVector(shape);
        if (shape instanceof Segment) return shape instanceof FSegment ? shape : new FSegment(shape);
        if (shape instanceof Arc) return shape instanceof FArc ? shape : new FArc(shape);
        if (shape instanceof Ray) return shape instanceof FRay ? shape : new FRay(shape.pt, shape.norm);
        if (shape instanceof Polygon && !(shape instanceof Room)) {
            const room = new Room();
            for (const face of shape.faces) room.addFace(face.shapes);
            return room;
        }
        return shape;
    };
    for (const C of [FPoint, FSegment, FArc, FCircle, FLine, FRay, FRect, Room, FMultiline]) {
        C.prototype.adopt = function (shape) {
            return toFamily(shape);
        };
    }

    const square = new Room([
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10]
    ]);
    const wall = new FSegment(new Point(-5, 5), new Point(15, 5));
    const arc = new FArc(new Point(0, 0), 5, 0, Math.PI, true);
    const circle = new FCircle(new Point(5, 5), 3);
    const line = new FLine(new Point(0, 5), new Vector(0, 1));
    const ray = new FRay(new Point(0, 5), new Vector(0, 1));
    const rect = new FRect(0, 0, 4, 2);
    const ml = new FMultiline([new Segment(new Point(-5, 5), new Point(15, 5))]);

    const expectAll = (list, C) => {
        expect(list).to.not.be.empty;
        for (const item of list) expect(item.constructor).to.equal(C);
    };

    const cases = {
        'point.distanceTo': () => expect(new FPoint(20, 20).distanceTo(square)[1].constructor).to.equal(FSegment),
        'segment.intersect (call-back to polygon)': () => expectAll(wall.intersect(square), FPoint),
        'segment.distanceTo': () => expect(wall.distanceTo(new Point(0, 0))[1].constructor).to.equal(FSegment),
        'segment.middle / pointAtLength': () => {
            expect(wall.middle().constructor).to.equal(FPoint);
            expect(wall.pointAtLength(3).constructor).to.equal(FPoint);
        },
        'segment.tangentInStart': () => expect(wall.tangentInStart().constructor).to.equal(FVector),
        'arc.intersect / distanceTo / middle / tangents': () => {
            expectAll(arc.intersect(new Segment(new Point(-10, 1), new Point(10, 1))), FPoint);
            expect(arc.distanceTo(new Point(0, 0))[1].constructor).to.equal(FSegment);
            expect(arc.middle().constructor).to.equal(FPoint);
            expect(arc.tangentInEnd().constructor).to.equal(FVector);
        },
        'circle.toArc / intersect / distanceTo': () => {
            expect(circle.toArc().constructor).to.equal(FArc);
            expectAll(circle.intersect(new Segment(new Point(0, 5), new Point(10, 5))), FPoint);
            expect(circle.distanceTo(new Point(0, 0))[1].constructor).to.equal(FSegment);
        },
        'line.intersect / split / distanceTo': () => {
            expectAll(line.intersect(square), FPoint);
            expectAll(line.split(new Point(0, 5)), FRay);
            expect(line.distanceTo(new Point(3, 3))[1].constructor).to.equal(FSegment);
        },
        'ray.intersect / split': () => {
            expectAll(ray.intersect(square), FPoint);
            const pt = [new Point(3, 5), new Point(-3, 5)].find(p => ray.contains(p));
            const [segment, rest] = ray.split(pt);
            expect(segment.constructor).to.equal(FSegment);
            expect(rest.constructor).to.equal(FRay);
        },
        'rect.toPoints / toSegments / rotate / intersect / distanceTo': () => {
            expectAll(rect.toPoints(), FPoint);
            expectAll(rect.toSegments(), FSegment);
            expect(rect.rotate(1).constructor).to.equal(Room);
            expect(rect.transform().constructor).to.equal(Room);
            expectAll(rect.intersect(new Segment(new Point(-1, 1), new Point(5, 1))), FPoint);
            expect(rect.distanceTo(new Point(10, 10))[1].constructor).to.equal(FSegment);
        },
        'polygon.intersect / distanceTo': () => {
            expectAll(square.intersect(new Segment(new Point(-5, 5), new Point(15, 5))), FPoint);
            expect(square.distanceTo(new Point(20, 20))[1].constructor).to.equal(FSegment);
        },
        'multiline.intersect / distanceTo / pointAtLength': () => {
            expectAll(ml.intersect(square), FPoint);
            expect(ml.distanceTo(new Point(0, 0))[1].constructor).to.equal(FSegment);
            expect(ml.pointAtLength(2).constructor).to.equal(FPoint);
        }
    };
    for (const [name, check] of Object.entries(cases)) {
        it(`${name} passes results through adopt()`, check);
    }

    it('the receiver adopts; a call-back to a higher-ranked argument adopts first', function () {
        // Segment ranks below Polygon: the library segment asks the Room, which adopts
        expectAll(new Segment(new Point(-5, 5), new Point(15, 5)).intersect(square), FPoint);
        // Polygon ranks above Segment: the library polygon answers itself
        const plain = new Polygon([
            [0, 0],
            [10, 0],
            [10, 10]
        ]);
        expectAll(plain.intersect(new FSegment(new Point(-5, 5), new Point(15, 5))), Point);
        expect(new Circle(new Point(0, 0), 1).toArc().constructor).to.equal(Arc);
    });

    it('Polygon and Multiline have a name, as the other shapes', function () {
        expect(new Polygon().name).to.equal('polygon');
        expect(new Room().name).to.equal('polygon');
        expect(new Multiline().name).to.equal('multiline');
        expect(JSON.stringify(square)).to.not.include('"name":"polygon"');
    });

    it('library classes return the same results as before (adopt is identity)', function () {
        const seg = new Segment(new Point(-5, 5), new Point(15, 5));
        expect(Point.prototype.adopt).to.equal(Segment.prototype.adopt);
        const shape = new Point(1, 2);
        expect(seg.adopt(shape)).to.equal(shape);
        expect(new Polygon().adopt(shape)).to.equal(shape);
        expect(new Multiline().adopt(shape)).to.equal(shape);
    });

    it('a floor plan keeps its classes through boolean operations, cut and queries', function () {
        class Wall extends Segment {
            constructor(...args) {
                super(...args);
                this.thickness = 0.2;
            }
            create(start, end) {
                const wall = new Wall(start, end);
                wall.thickness = this.thickness;
                return wall;
            }
        }
        const walls = [
            new Wall(new Point(0, 0), new Point(10, 0)),
            new Wall(new Point(10, 0), new Point(10, 10)),
            new Wall(new Point(10, 10), new Point(0, 10)),
            new Wall(new Point(0, 10), new Point(0, 0))
        ];
        walls.forEach(w => (w.thickness = 0.3));
        const room = new Room();
        room.addFace(walls);
        const other = new Polygon([
            [5, 5],
            [15, 5],
            [15, 15],
            [5, 15]
        ]);
        const merged = BooleanOperations.unify(room, other);
        expect(merged).to.be.an.instanceof(Room);
        const own = [...merged.edges].filter(edge => edge.shape instanceof Wall);
        expect(own).to.not.be.empty;
        for (const edge of own) expect(edge.shape.thickness).to.equal(0.3);

        const [left] = room.cutWithLine(new Line(new Point(5, 0), new Vector(1, 0))).splitToIslands();
        expect(left).to.be.an.instanceof(Room);
        expectAll(room.intersect(new Segment(new Point(-1, 5), new Point(11, 5))), FPoint);
    });
});

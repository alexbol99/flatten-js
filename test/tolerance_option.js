// Per-call {tolerance} option (P4.5): the last argument of every method that compares numbers
import {expect} from 'chai';
import {
    Arc,
    BooleanOperations,
    Circle,
    Distance,
    Edge,
    Errors,
    Inversion,
    Line,
    Matrix,
    Multiline,
    PlanarSet,
    Point,
    Polygon,
    Ray,
    Rect,
    Relations,
    Segment,
    SmartIntersections,
    Utils,
    Vector,
    OVERLAP_SAME,
    BOUNDARY,
    INSIDE,
    OUTSIDE,
    ORIENTATION,
    ray_shoot
} from '../index';
import Flatten from '../src/compat/index';

const LOOSE = {tolerance: 0.01};
const {EQ, EQ_0, GT, GE, LT, LE, getTolerance, setTolerance} = Utils;

const p = (x, y) => new Point(x, y);
const seg = (x1, y1, x2, y2) => new Segment(x1, y1, x2, y2);
const square = (x, y, size) => new Polygon(new Rect(x, y, size, size));

/** Runs fn as code written before the option existed would: with the library tolerance changed */
function withLibraryTolerance(tolerance, fn) {
    const saved = getTolerance();
    setTolerance(tolerance);
    try {
        return fn();
    } finally {
        setTolerance(saved);
    }
}

/** Result of a call as plain data, or its error */
function outcome(fn) {
    const sorted = value =>
        Array.isArray(value)
            ? value.map(sorted).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
            : value;
    const plain = value => {
        if (value === null || typeof value !== 'object') return value;
        if (value instanceof Edge) return plain(value.shape);
        if (typeof value.toJSON === 'function') return JSON.parse(JSON.stringify(value));
        if (Array.isArray(value)) return value.map(plain);
        if (value.m) return value.m.map(plain); // DE9IM
        throw new Error(`unexpected result ${value}`);
    };
    try {
        return sorted(plain(fn()));
    } catch (e) {
        return `${e.name}: ${e.message}`;
    }
}

describe('#Per-call tolerance option', function () {
    // [method, call, result without the option, result with {tolerance: 0.01}]. Every difference is 0.001 to 0.005
    const cut = polygon => polygon.faces.size;
    const cases = [
        ['Utils.EQ', o => EQ(1, 1.001, o), false, true],
        ['Utils.EQ_0', o => EQ_0(0.001, o), false, true],
        ['Utils.GT', o => GT(1.001, 1, o), true, false],
        ['Utils.GE', o => GE(1, 1.001, o), false, true],
        ['Utils.LT', o => LT(1, 1.001, o), true, false],
        ['Utils.LE', o => LE(1.001, 1, o), false, true],
        ['Utils.getTolerance', o => getTolerance(o), 0.000001, 0.01],

        ['Vector.equalTo', o => new Vector(1, 0).equalTo(new Vector(1.001, 0), o), false, true],
        ['Vector.isZeroLength', o => new Vector(0.001, 0).isZeroLength(o), false, true],
        ['Matrix.equalTo', o => new Matrix().equalTo(new Matrix(1, 0, 0, 1, 0.001, 0), o), false, true],

        ['Point.equalTo', o => p(0, 0).equalTo(p(0.001, 0), o), false, true],
        ['Point.lessThan', o => p(0, 0).lessThan(p(0.001, 0), o), true, false],
        ['Point.leftTo', o => p(0, 0.001).leftTo(new Line(p(0, 0), p(1, 0)), o), true, false],
        ['Point.on', o => p(1, 0.001).on(seg(0, 0, 2, 0), o), false, true],
        ['Point.projectionOn', o => p(0.001, 1).projectionOn(new Line(p(0, 0), p(1, 0)), o).x, 0.001, 0],
        ['Point.distanceTo', o => p(0.001, 0).distanceTo(new Circle(p(0, 0), 1), o)[0], 0.999, 1],

        ['Segment.equalTo', o => seg(0, 0, 1, 0).equalTo(seg(0, 0, 1, 0.001), o), false, true],
        ['Segment.contains', o => seg(0, 0, 2, 0).contains(p(1, 0.001), o), false, true],
        ['Segment.intersect', o => seg(0, 0, 2, 0).intersect(seg(1, 0.001, 1, 5), o).length, 0, 1],
        ['Segment.distanceTo', o => seg(0, 0, 2, 0).distanceTo(seg(1, 0.001, 1, 5), o)[0], 0.001, 0],
        ['Segment.split', o => seg(0, 0, 2, 0).split(p(0.001, 0), o)[0] === null, false, true],
        ['Segment.isZeroLength', o => seg(0, 0, 0.001, 0).isZeroLength(o), false, true],
        // Points of a zero-length segment are not sorted
        ['Segment.sortPoints', o => seg(0, 0, 0.001, 0).sortPoints([p(0.001, 0), p(0, 0)], o)[0].x, 0, 0.001],

        ['Line.contains', o => new Line(p(0, 0), p(1, 0)).contains(p(5, 0.001), o), false, true],
        ['Line.parallelTo', o => new Line(p(0, 0), p(1, 0)).parallelTo(new Line(p(0, 1), p(1, 1.001)), o), false, true],
        [
            'Line.incidentTo',
            o => new Line(p(0, 0), p(1, 0)).incidentTo(new Line(p(0, 0.001), p(1, 0.001)), o),
            false,
            true
        ],
        ['Line.intersect', o => new Line(p(0, 0), p(1, 0)).intersect(seg(1, 0.001, 1, 5), o).length, 0, 1],
        ['Line.distanceTo', o => new Line(p(0, 0), p(1, 0)).distanceTo(seg(1, 0.001, 1, 5), o)[0], 0.001, 0],
        ['Line.split', o => new Line(p(0, 0), p(1, 0)).split([p(1, 0), p(1.001, 0)], o).length, 3, 2],

        ['Ray.contains', o => new Ray(p(0, 0), new Vector(0, 1)).contains(p(5, 0.001), o), false, true],
        ['Ray.intersect', o => new Ray(p(0, 0), new Vector(0, 1)).intersect(seg(5, 0.001, 5, 5), o).length, 0, 1],
        ['Ray.split', o => new Ray(p(0, 0), new Vector(0, 1)).split(p(0.001, 0), o).length, 2, 1],

        ['Circle.contains', o => new Circle(p(0, 0), 1).contains(p(1.001, 0), o), false, true],
        ['Circle.contains(rect)', o => new Circle(p(0, 0), 1).contains(new Rect(0, 0, 1.001, 0), o), false, true],
        ['Circle.intersect', o => new Circle(p(0, 0), 1).intersect(seg(1.001, -1, 1.001, 1), o).length, 0, 1],
        ['Circle.distanceTo', o => new Circle(p(0, 0), 1).distanceTo(seg(1.001, -1, 1.001, 1), o)[0], 0.001, 0],

        ['Arc.contains', o => new Arc(p(0, 0), 1, 0, 3).contains(p(0, 1.001), o), false, true],
        ['Arc.split', o => new Arc(p(0, 0), 1, 0, 3).split(p(1, 0.001), o)[0] === null, false, true],
        ['Arc.intersect', o => new Arc(p(0, 0), 1, 0, 3).intersect(seg(-1, 1.001, 1, 1.001), o).length, 0, 1],
        ['Arc.distanceTo', o => new Arc(p(0, 0), 1, 0, 3).distanceTo(seg(-1, 1.001, 1, 1.001), o)[0], 0.001, 0],

        ['Rect.contains', o => new Rect(0, 0, 1, 1).contains(p(1.001, 0.5), o), false, true],
        ['Rect.intersect', o => new Rect(0, 0, 1, 1).intersect(seg(1.001, 0.5, 2, 0.5), o).length, 0, 1],
        ['Rect.distanceTo', o => new Rect(0, 0, 1, 1).distanceTo(seg(1.001, 0.5, 2, 0.5), o)[0], 0.001, 0],
        ['compat Box.contains', o => new Flatten.Box(0, 0, 1, 1).contains(p(1.001, 0.5), o), false, true],
        ['compat Box.distanceTo', o => new Flatten.Box(0, 0, 1, 1).distanceTo(seg(1.001, 0.5, 2, 0.5), o)[0], 0.001, 0],

        ['Edge.contains', o => new Edge(seg(0, 0, 2, 0)).contains(p(1, 0.001), o), false, true],
        ['Edge.getOverlap', o => Edge.getOverlap(seg(0, 0, 1, 0), seg(0, 0.001, 1, 0), o), undefined, OVERLAP_SAME],
        [
            'Face.orientation',
            o => [...square(0, 0, 0.05).faces][0].orientation(o),
            ORIENTATION.CCW,
            ORIENTATION.NOT_ORIENTABLE
        ],
        [
            'Face.isSimple',
            o => {
                // The boundary comes back and runs along the first edge, 0.001 from it
                const polygon = new Polygon([
                    [0, 0],
                    [4, 0],
                    [4, 4],
                    [3, 0.001],
                    [1, 0.001],
                    [0, 4]
                ]);
                return [...polygon.faces][0].isSimple(polygon.edges, o);
            },
            true,
            false
        ],
        [
            'Face.findEdgeByPoint',
            o => [...square(0, 0, 1).faces][0].findEdgeByPoint(p(0.5, 0.001), o) !== undefined,
            false,
            true
        ],

        ['Multiline.contains', o => new Multiline([seg(0, 0, 2, 0)]).contains(p(1, 0.001), o), false, true],
        ['Multiline.intersect', o => new Multiline([seg(0, 0, 2, 0)]).intersect(seg(1, 0.001, 1, 5), o).length, 0, 1],
        ['Multiline.distanceTo', o => new Multiline([seg(0, 0, 2, 0)]).distanceTo(seg(1, 0.001, 1, 5), o)[0], 0.001, 0],
        [
            'Multiline.findEdgeByPoint',
            o => new Multiline([seg(0, 0, 2, 0)]).findEdgeByPoint(p(1, 0.001), o) !== undefined,
            false,
            true
        ],
        ['Multiline.split(point)', o => new Multiline([seg(0, 0, 2, 0)]).split(p(1, 0.001), o).length, 0, 2],
        ['Multiline.split(points)', o => new Multiline([seg(0, 0, 2, 0)]).split([p(0.001, 0)], o).size, 2, 1],
        [
            'Multiline.addVertex',
            o => {
                const multiline = new Multiline([seg(0, 0, 2, 0)]);
                multiline.addVertex(p(0.001, 0), multiline.first, o);
                return multiline.size;
            },
            2,
            1
        ],
        ['Multiline.clip', o => new Multiline([seg(0.5, 0.001, 0.8, 0.001)]).clip(square(0, 0, 1), o).length, 1, 0],

        ['Polygon.contains(point)', o => square(0, 0, 1).contains(p(1.001, 0.5), o), false, true],
        ['Polygon.contains(segment)', o => square(0, 0, 1).contains(seg(0.5, 0.5, 1.001, 0.5), o), false, true],
        ['Polygon.intersect', o => square(0, 0, 1).intersect(square(1.001, 0, 1), o).length, 0, 2],
        ['Polygon.distanceTo', o => square(0, 0, 1).distanceTo(square(1.001, 0, 1), o)[0], 0.001, 0],
        ['Polygon.findEdgeByPoint', o => square(0, 0, 1).findEdgeByPoint(p(0.5, 0.001), o) !== undefined, false, true],
        [
            'Polygon.addVertex',
            o => {
                const polygon = square(0, 0, 1);
                polygon.addVertex(p(0.001, 0), polygon.findEdgeByPoint(p(0.5, 0)), o);
                return polygon.edges.size;
            },
            5,
            4
        ],
        [
            'Polygon.isValid',
            o =>
                new Polygon([
                    [0, 0],
                    [4, 0],
                    [4, 4],
                    [3, 0.001],
                    [1, 0.001],
                    [0, 4]
                ]).isValid(o),
            true,
            false
        ],
        [
            'Polygon.cut with a multiline that comes back to 0.001 from itself',
            o => {
                const back = new Multiline([seg(-1, 0.5, 2, 0.5), seg(2, 0.5, 2, 2), seg(2, 2, 0.5, 0.501)]);
                try {
                    return square(0, 0, 1).cut(back, o).faces.size > 0;
                } catch (error) {
                    return error.message;
                }
            },
            true,
            Errors.OPERATION_IS_NOT_SUPPORTED.message
        ],
        ['Polygon.cut', o => cut(square(0, 0, 1).cut(new Multiline([seg(-1, 0.001, 2, 0.001)]), o)), 2, 1],
        ['Polygon.cutWithLine', o => cut(square(0, 0, 1).cutWithLine(new Line(p(0, 0.001), p(1, 0.001)), o)), 2, 1],
        ['Polygon.orientation', o => square(0, 0, 0.05).orientation(o), ORIENTATION.CCW, ORIENTATION.NOT_ORIENTABLE],

        ['PlanarSet.hit', o => new PlanarSet().add(seg(0, 0, 2, 0)).hit(p(1, 0.001), o).length, 0, 1],
        ['ray_shoot', o => ray_shoot(square(0, 0, 1), p(0.999, 0.5), o), INSIDE, BOUNDARY],
        ['ray_shoot outside', o => ray_shoot(square(0, 0, 1), p(1.001, 0.5), o), OUTSIDE, BOUNDARY],
        ['Distance.point2circle', o => Distance.point2circle(p(0.001, 0), new Circle(p(0, 0), 1), o)[0], 0.999, 1],
        [
            'SmartIntersections.setEdgeInclusion',
            o => SmartIntersections.setEdgeInclusion(new Edge(seg(0.2, 0.001, 0.8, 0.001)), square(0, 0, 1), o),
            INSIDE,
            BOUNDARY
        ],
        [
            'Inversion.inverse',
            o => new Inversion(new Circle(p(0, 0), 1)).inverse(new Circle(p(1.001, 0), 1), o).name,
            'circle',
            'line'
        ],

        ['Relations.equal', o => Relations.equal(square(0, 0, 1), square(0.001, 0, 1), o), false, true],
        ['Relations.intersect', o => Relations.intersect(square(0, 0, 1), square(1.001, 0, 1), o), false, true],
        ['Relations.touch', o => Relations.touch(square(0, 0, 1), square(1.001, 0, 1), o), false, true],
        ['Relations.disjoint', o => Relations.disjoint(square(0, 0, 1), square(1.001, 0, 1), o), true, false],
        ['Relations.inside', o => Relations.inside(square(-0.001, 1, 1), square(0, 0, 3), o), false, true],
        ['Relations.contain', o => Relations.contain(square(0, 0, 3), square(-0.001, 1, 1), o), false, true],
        ['Relations.covered', o => Relations.covered(square(-0.001, 1, 1), square(0, 0, 3), o), false, true],
        ['Relations.cover', o => Relations.cover(square(0, 0, 3), square(-0.001, 1, 1), o), false, true],
        ['Relations.relate', o => Relations.relate(square(0, 0, 1), square(1.001, 0, 1), o).B2B.length, 0, 2],

        [
            'BooleanOperations.unify',
            o => BooleanOperations.unify(square(0, 0, 1), square(1.001, 0, 1), o).faces.size,
            2,
            1
        ],
        [
            'BooleanOperations.intersect',
            o => BooleanOperations.intersect(square(0, 0, 1), square(0.999, 0, 1), o).faces.size,
            1,
            0
        ],
        [
            'BooleanOperations.subtract',
            o => BooleanOperations.subtract(square(0, 0, 1), square(0.001, 0, 1), o).faces.size,
            1,
            0
        ],
        [
            'BooleanOperations.innerClip',
            o => BooleanOperations.innerClip(square(0, 0, 1), square(0.999, 0, 1), o)[0].length,
            1,
            0
        ],
        [
            'BooleanOperations.outerClip',
            o => BooleanOperations.outerClip(square(0, 0, 1), square(0.001, 0, 1), o).length,
            3,
            0
        ],
        [
            'BooleanOperations.calculateIntersections',
            o => BooleanOperations.calculateIntersections(square(0, 0, 1), square(1.001, 0, 1), o)[0].length,
            0,
            2
        ]
    ];

    for (const [name, call, byDefault, loose] of cases) {
        it(name, function () {
            const check = (actual, expected) =>
                typeof expected === 'number'
                    ? expect(actual).to.be.closeTo(expected, 1e-9)
                    : expect(actual).to.equal(expected);
            check(call(), byDefault);
            check(call(LOOSE), loose);
            // The call changed neither the library tolerance nor the next call
            expect(getTolerance()).to.equal(0.000001);
            check(call(), byDefault);
        });
    }

    it('a tolerance below the library one tells apart points that are equal by default', function () {
        const fine = {tolerance: 1e-15};
        const s1 = seg(0, 0, 1e-7, 0);
        const s2 = seg(5e-8, -1e-7, 5e-8, 1e-7);
        expect(s1.isZeroLength()).to.equal(true);
        expect(s1.isZeroLength(fine)).to.equal(false);
        const [ip] = s1.intersect(s2, fine);
        expect(ip.x).to.be.closeTo(5e-8, 1e-15);
        expect(s1.distanceTo(new Circle(p(5e-7, 0), 1e-7), fine)[0]).to.be.closeTo(3e-7, 1e-12);
    });

    it('Face.orientation() with a tolerance does not change the cached one', function () {
        const [face] = square(0, 0, 0.05).faces;
        expect(face.orientation(LOOSE)).to.equal(ORIENTATION.NOT_ORIENTABLE);
        expect(face.orientation()).to.equal(ORIENTATION.CCW);
        expect(face.orientation(LOOSE)).to.equal(ORIENTATION.NOT_ORIENTABLE);
    });

    it('a last argument without a tolerance means the library tolerance', function () {
        for (const options of [undefined, null, {}, {tolerance: undefined}, 3]) {
            expect(EQ(1, 1 + 1e-7, options)).to.equal(true);
            expect(EQ(1, 1.001, options)).to.equal(false);
        }
        // The index and the array come as extra arguments
        const line = new Line(p(0, 0), p(1, 0));
        expect([p(0, 1), p(1, 0), p(2, 0.5)].map(line.contains, line)).to.deep.equal([false, true, false]);
    });

    it('a tolerance that is not a positive number is rejected', function () {
        for (const tolerance of [0, -1, NaN, null, 'x']) {
            expect(() => p(0, 0).equalTo(p(0, 0), {tolerance})).to.throw('Illegal Parameters');
        }
    });

    it('Line constructor still rejects a third argument', function () {
        expect(() => new Line(p(0, 0), p(1, 0), p(2, 0))).to.throw('Illegal Parameters');
        expect(() => new Line(p(0, 0), p(1, 0), 5)).to.throw('Illegal Parameters');
    });

    // A forgotten argument somewhere down the call chain shows up as a difference here
    describe('gives the same result as the library tolerance set to the same value', function () {
        // Small deterministic generator, so that a failure can be repeated
        let seed = 1;
        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        const NOISE = [0, 0, 1e-8, 1e-7, 1e-5, 1e-4, 1e-3, 5e-3];
        const noise = () => NOISE[Math.floor(random() * NOISE.length)] * (random() < 0.5 ? -1 : 1);
        const coord = () => Math.floor(random() * 5) + noise();
        const point = () => p(coord(), coord());
        const radius = () => 1 + Math.floor(random() * 2) + noise();
        const make = {
            point,
            segment: () => {
                const start = point();
                return new Segment(start, random() < 0.2 ? p(start.x + noise(), start.y + noise()) : point());
            },
            line: () => {
                const start = point();
                return new Line(start, new Vector(Math.floor(random() * 3) - 1 + noise(), 1 + noise()));
            },
            ray: () => new Ray(point(), new Vector(Math.floor(random() * 3) - 1, 1)),
            circle: () => new Circle(point(), radius()),
            arc: () => {
                const start = Math.floor(random() * 4) * (Math.PI / 2);
                return new Arc(point(), radius(), start, start + 1 + random() * 4, random() < 0.5);
            },
            rect: () => new Rect(coord(), coord(), radius(), radius()),
            polygon: () => {
                const [x, y, w, h] = [coord(), coord(), radius(), radius()];
                return random() < 0.7
                    ? new Polygon([
                          p(x + noise(), y + noise()),
                          p(x + w, y + noise()),
                          p(x + w + noise(), y + h),
                          p(x + noise(), y + h)
                      ])
                    : new Polygon(new Circle(p(x, y), w));
            },
            multiline: () => {
                const points = [point(), point(), point()];
                return new Multiline([new Segment(points[0], points[1]), new Segment(points[1], points[2])]);
            }
        };
        const kinds = Object.keys(make);
        const operations = {
            intersect: (a, b, o) => a.intersect && a.intersect(b, o),
            distanceTo: (a, b, o) => a.distanceTo && a.distanceTo(b, o),
            contains: (a, b, o) => a.contains && a.contains(b, o),
            relate: (a, b, o) => Relations.relate(a, b, o)
        };
        const cutLine = polygon => new Multiline([seg(-1, polygon.box.ymin, 9, polygon.box.ymin)]);
        const polygonOperations = {
            unify: (a, b, o) => BooleanOperations.unify(a, b, o),
            subtract: (a, b, o) => BooleanOperations.subtract(a, b, o),
            intersect: (a, b, o) => BooleanOperations.intersect(a, b, o),
            innerClip: (a, b, o) => BooleanOperations.innerClip(a, b, o),
            outerClip: (a, b, o) => BooleanOperations.outerClip(a, b, o),
            calculateIntersections: (a, b, o) => BooleanOperations.calculateIntersections(a, b, o),
            isValid: (a, b, o) => a.isValid(o),
            cut: (a, b, o) => a.cut(cutLine(b), o),
            splitToIslands: (a, b, o) => a.createFromArray([a, b]).splitToIslands(o),
            distanceToSet: (a, b, o) => a.edges.values().next().value.shape.distanceTo(b.edges, o),
            clip: (a, b, o) => new Multiline([...a.faces][0].shapes).clip(b, o)
        };
        // Rect.contains() is exact unless the call has a tolerance, whatever the library tolerance is
        const exactByDefault = (name, a, b) =>
            a instanceof Rect && (name === 'contains' || (name === 'intersect' && b instanceof Point));

        // An arc is a full circle when its angles differ from 2*PI by less than the library tolerance: that
        // belongs to the shape, not to a call. Cutting a circle next to its start point (the leftmost one)
        // makes such an arc, and then the two ways differ
        const cutsNearStart = (a, b) => {
            if (a instanceof Point || b instanceof Point) return false;
            const startsOf = shape => {
                if (shape instanceof Circle) return [shape.toArc().start];
                if (shape instanceof Polygon) {
                    return [...shape.edges].filter(edge => edge.isArc).map(edge => edge.start);
                }
                return [];
            };
            const isNear = (start, shape) => {
                if (shape instanceof Multiline) return shape.toShapes().some(edge => isNear(start, edge));
                const other = shape instanceof Ray ? new Line(shape.start, shape.norm) : shape;
                const [distance] = start.distanceTo(other);
                return distance > 1e-12 && distance < 0.05;
            };
            return startsOf(a).some(start => isNear(start, b)) || startsOf(b).some(start => isNear(start, a));
        };

        for (const tolerance of [1e-9, 1e-3, 1e-2]) {
            it(`${tolerance}`, function () {
                let changed = 0;
                const compare = (name, call, a, b) => {
                    const expected = withLibraryTolerance(tolerance, () => outcome(() => call(a, b)));
                    const actual = outcome(() => call(a, b, {tolerance}));
                    const label = `${name} ${a.name} ${b.name} ${JSON.stringify([a, b])}`;
                    expect(JSON.stringify(actual), label).to.equal(JSON.stringify(expected));
                    if (JSON.stringify(outcome(() => call(a, b))) !== JSON.stringify(expected)) changed++;
                };
                for (const kind1 of kinds) {
                    for (const kind2 of kinds) {
                        for (let i = 0; i < 30; i++) {
                            const [a, b] = [make[kind1](), make[kind2]()];
                            if (cutsNearStart(a, b)) continue;
                            for (const [name, call] of Object.entries(operations)) {
                                if (!exactByDefault(name, a, b)) compare(name, call, a, b);
                            }
                        }
                    }
                }
                for (let i = 0; i < 150; i++) {
                    const [a, b] = [make.polygon(), make.polygon()];
                    if (cutsNearStart(a, b) || cutsNearStart(a, cutLine(b))) continue;
                    for (const [name, call] of Object.entries(polygonOperations)) compare(name, call, a, b);
                }
                // The shapes are close enough for the tolerance to matter
                expect(changed).to.be.greaterThan(50);
            });
        }
    });
});

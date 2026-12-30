// Public types of the generated declarations (P3.14): type-only exports, constructor and factory
// overloads, the default Flatten object as a type namespace, and the 1.x type aliases of the compat entry.
import {test, expectTypeOf} from 'vitest';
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
    Edge,
    Matrix,
    PlanarSet,
    Relations,
    parseWKT,
    isEdge,
    isMultiline,
    isPlanarSet,
    BooleanOperations,
    Utils,
    ray_shoot,
    ORIENTATION,
    INSIDE,
    type AffineMatrix2D,
    type AnyShape,
    type DistanceResult,
    type PointLike,
    type Shape,
    type SVGAttributes,
    type ToleranceOptions,
    type DE9IM,
    type DE9IMMatrix,
    type Orientation,
    type Overlap,
    type Inclusion,
    type WKTResult,
    type MultilineEdge,
    type MultilineEdgeShape,
    type PolygonEdge
} from '@flatten-js/core';
import Flatten, {
    point,
    vector,
    segment,
    line,
    circle,
    arc,
    polygon,
    matrix,
    multiline,
    type DE9IM_matrix,
    type EdgeOverlappingType,
    type EdgeRelationType,
    type PolygonEdge as PolygonEdge1x,
    type RelationShape
} from '@flatten-js/core/compat';

test('type-only exports of the main entry', () => {
    expectTypeOf(new Point(1, 2).distanceTo(new Circle(new Point(), 1))).toEqualTypeOf<DistanceResult>();
    expectTypeOf<DistanceResult>().toEqualTypeOf<[number, Segment]>();
    expectTypeOf(new Point()).toMatchTypeOf<PointLike>();
    expectTypeOf(new Segment()).toMatchTypeOf<AnyShape>();
    expectTypeOf(new Point()).toMatchTypeOf<Shape>();
    // Vector is a math class, not a shape (P3.16)
    expectTypeOf(new Vector(1, 2)).not.toMatchTypeOf<AnyShape>();
    expectTypeOf(new Vector(1, 2)).not.toMatchTypeOf<Shape>();
    expectTypeOf(new Vector(1, 2)).toMatchTypeOf<PointLike>();
    expectTypeOf(new Vector(1, 2)).not.toHaveProperty('translate');
    expectTypeOf(new Vector(1, 2).scale(2, 2)).toEqualTypeOf<Vector>();
    expectTypeOf<{strokeWidth: 2; fill: 'red'}>().toMatchTypeOf<SVGAttributes>();
    expectTypeOf(Relations.relate(new Segment(), new Circle())).toEqualTypeOf<DE9IM>();
    expectTypeOf(Relations.relate(new Segment(), new Circle()).m).toEqualTypeOf<DE9IMMatrix>();
    expectTypeOf(new Polygon().orientation()).toEqualTypeOf<Orientation>();
    expectTypeOf(ORIENTATION.CCW).toEqualTypeOf<-1>();
    expectTypeOf<typeof INSIDE>().toEqualTypeOf<1>();
    expectTypeOf<typeof INSIDE>().toMatchTypeOf<Inclusion>();
    expectTypeOf(parseWKT('POINT (1 2)')).toEqualTypeOf<WKTResult>();
    expectTypeOf<Segment>().toMatchTypeOf<MultilineEdgeShape>();
});

test('constructor overloads', () => {
    expectTypeOf(new Point([1, 2])).toEqualTypeOf<Point>();
    expectTypeOf(new Vector(new Point(), new Point(1, 1))).toEqualTypeOf<Vector>();
    expectTypeOf(new Segment(0, 0, 1, 1)).toEqualTypeOf<Segment>();
    expectTypeOf(new Segment([0, 0, 1, 1])).toEqualTypeOf<Segment>();
    expectTypeOf(new Line(new Point(), new Point(1, 1))).toEqualTypeOf<Line>();
    expectTypeOf(new Ray(new Point(), new Vector(0, 1))).toEqualTypeOf<Ray>();
    expectTypeOf(new Arc(new Point(), 1, 0, Math.PI, true)).toEqualTypeOf<Arc>();
    expectTypeOf(new Rect(0, 0, 2, 1)).toEqualTypeOf<Rect>();
    expectTypeOf(new Rect({xmin: 0, ymin: 0, xmax: 2, ymax: 1})).toEqualTypeOf<Rect>();
    expectTypeOf(
        new Polygon([
            [0, 0],
            [1, 0],
            [1, 1]
        ])
    ).toEqualTypeOf<Polygon>();
    expectTypeOf(new Multiline([new Segment(0, 0, 1, 1)])).toEqualTypeOf<Multiline<Segment>>();
    expectTypeOf(new PlanarSet<Segment>([new Segment()]).search(new Box(0, 0, 1, 1))).toEqualTypeOf<Segment[]>();
    expectTypeOf(new Point(new Box(0, 0, 2, 1).center)).toEqualTypeOf<Point>();
    // @ts-expect-error a plain {x, y} is not a shape, use new Point()
    new Point().distanceTo({x: 1, y: 1});
    // @ts-expect-error a Point takes numbers, an array of two numbers or an object with x and y
    new Point('1', '2');
});

test('Box.contains takes a box or a point', () => {
    const box = new Box(0, 0, 2, 1);
    expectTypeOf(box.contains(new Point(1, 1))).toEqualTypeOf<boolean>();
    expectTypeOf(box.contains({x: 1, y: 1})).toEqualTypeOf<boolean>();
    expectTypeOf(box.contains(box.center)).toEqualTypeOf<boolean>();
    expectTypeOf(box.contains(new Box(0, 0, 1, 1))).toEqualTypeOf<boolean>();
    // @ts-expect-error a segment is neither a box nor a point, use new Rect(box).contains()
    box.contains(new Segment());
});

test('Rect: translate and scale keep the class, rotate and transform give a Polygon', () => {
    const rect = new Rect(0, 0, 2, 1);
    expectTypeOf(rect.translate(1, 1)).toEqualTypeOf<Rect>();
    expectTypeOf(rect.scale(2, 2)).toEqualTypeOf<Rect>();
    expectTypeOf(rect.rotate(Math.PI / 4)).toEqualTypeOf<Polygon>();
    expectTypeOf(rect.transform(new Matrix())).toEqualTypeOf<Polygon>();
    // Rect keeps Shape's protected adopt() hook, so a subclass can override it
    class MyRect extends Rect {
        override adopt<T>(shape: T): T {
            return shape;
        }
    }
    expectTypeOf(new MyRect(0, 0, 1, 1).translate(1, 1)).toEqualTypeOf<MyRect>();
});

test('compat factories are typed with the constructor overloads', () => {
    expectTypeOf(point([1, 2])).toEqualTypeOf<Point>();
    expectTypeOf(vector(point(), point(1, 1))).toEqualTypeOf<Vector>();
    expectTypeOf(segment(0, 0, 1, 1)).toEqualTypeOf<Segment>();
    expectTypeOf(line(point(), vector(0, 1))).toEqualTypeOf<Line>();
    expectTypeOf(circle(point(), 1)).toEqualTypeOf<Circle>();
    expectTypeOf(arc(point(), 1, 0, Math.PI, true)).toEqualTypeOf<Arc>();
    expectTypeOf(
        polygon([
            [0, 0],
            [1, 0],
            [1, 1]
        ])
    ).toEqualTypeOf<Polygon>();
    // @ts-expect-error a point() takes numbers, an array of two numbers or a Point
    point('1', '2');
});

test('default Flatten object: values and type namespace', () => {
    expectTypeOf(new Flatten.Point(1, 2)).toEqualTypeOf<Point>();
    const face = (p: Flatten.Polygon): Flatten.Face | undefined => [...p.faces][0];
    expectTypeOf(face).parameter(0).toEqualTypeOf<Polygon>();
    // Flatten.Box is the 1.x Box (a shape with center and low/high Points), as the value is
    const box: Flatten.Box = new Flatten.Box(0, 0, 1, 1);
    expectTypeOf(box.center).toEqualTypeOf<Point>();
    expectTypeOf(box.low).toEqualTypeOf<Point>();
    expectTypeOf(Flatten.point(1, 2)).toEqualTypeOf<Point>();
    expectTypeOf<Flatten.AnyShape>().toEqualTypeOf<AnyShape>();
});

test('1.x type names on the compat entry', () => {
    expectTypeOf<DE9IM_matrix>().toEqualTypeOf<DE9IMMatrix>();
    expectTypeOf<EdgeOverlappingType>().toEqualTypeOf<Overlap>();
    expectTypeOf<EdgeRelationType>().toEqualTypeOf<Inclusion>();
    expectTypeOf<Flatten.PolygonEdge>().toEqualTypeOf<PolygonEdge1x>();
    expectTypeOf<Polygon>().toMatchTypeOf<RelationShape>();
});

test('PolygonEdge: an edge of a face, always linked', () => {
    const [edge] = new Polygon(new Box(0, 0, 1, 1)).edges;
    expectTypeOf(edge).toEqualTypeOf<PolygonEdge>();
    expectTypeOf(edge.next).toEqualTypeOf<PolygonEdge>();
    expectTypeOf(edge.prev.start).toEqualTypeOf<Point>();
    // The compat type of the same name is looser: it also takes an edge that is in no face yet
    expectTypeOf<PolygonEdge>().toExtend<PolygonEdge1x>();
    expectTypeOf(new Edge(new Segment())).toExtend<PolygonEdge1x>();
    expectTypeOf(new Edge(new Segment())).not.toExtend<PolygonEdge>();
});

test('Multiline is typed by its edge shapes', () => {
    const seg = new Segment(0, 0, 1, 0);
    const arc1 = new Arc(new Point(), 1, 0, Math.PI, true);
    const ray = new Ray(new Point(), new Vector(0, 1));
    const ln = new Line(new Point(), new Point(1, 1));

    const m = new Multiline([seg, seg]);
    expectTypeOf(m.edges[0].start).toEqualTypeOf<Point>();
    expectTypeOf([...m][0].end).toEqualTypeOf<Point>();
    expectTypeOf(m.toShapes()).toEqualTypeOf<Segment[]>();
    expectTypeOf(m.translate(1, 1)).toEqualTypeOf<Multiline<Segment>>();
    expectTypeOf(m.clip(new Polygon())).toEqualTypeOf<Multiline<Segment>[]>();
    expectTypeOf(m.findEdgeByPoint(new Point())!.start).toEqualTypeOf<Point>();
    expectTypeOf(new Multiline([seg, arc1])).toEqualTypeOf<Multiline<Segment | Arc>>();
    expectTypeOf(new Multiline([seg, arc1]).edges[0].start).toEqualTypeOf<Point>();

    // A ray or a line has no start or no end, and splitting it gives edges of another class
    expectTypeOf(new Multiline([ln])).toEqualTypeOf<Multiline>();
    expectTypeOf(new Multiline([ray, seg])).toEqualTypeOf<Multiline>();
    expectTypeOf(new Multiline([ray, seg]).edges[0].start).toEqualTypeOf<Point | undefined>();
    // @ts-expect-error a ray is not a segment
    new Multiline<Segment>([ray]);

    // The shapes in JSON are not known to the compiler
    expectTypeOf(new Multiline(new Multiline([seg]).toJSON())).toEqualTypeOf<Multiline>();

    // An empty multiline, and an array typed as any shapes, stay a multiline of any edges
    expectTypeOf(new Multiline()).toEqualTypeOf<Multiline>();
    expectTypeOf(new Multiline([])).toEqualTypeOf<Multiline>();
    expectTypeOf(new Multiline([] as MultilineEdgeShape[])).toEqualTypeOf<Multiline>();

    // A plain Multiline takes any of them
    expectTypeOf(m).toExtend<Multiline>();
    expectTypeOf(m).toExtend<AnyShape>();
    const parsed = parseWKT('LINESTRING (0 0, 1 1)');
    if (parsed instanceof Multiline) expectTypeOf(parsed.edges[0].start).toEqualTypeOf<Point>();

    expectTypeOf(multiline([seg])).toEqualTypeOf<Multiline<Segment>>();
    expectTypeOf(multiline([ray, seg])).toEqualTypeOf<Multiline>();
    expectTypeOf(multiline()).toEqualTypeOf<Multiline>();
    expectTypeOf<Flatten.Multiline>().toEqualTypeOf<Multiline>();
    expectTypeOf<Flatten.Multiline<Segment>>().toEqualTypeOf<Multiline<Segment>>();
});

test('isMultiline, isEdge and isPlanarSet narrow to the types that the argument has (#338)', () => {
    const parsed = ['LINESTRING (0 0, 1 0)'].map(wkt => parseWKT(wkt));
    expectTypeOf(parsed.filter(isMultiline)).toEqualTypeOf<Multiline<Segment>[]>();
    expectTypeOf(parsed.filter(isMultiline)).toExtend<Multiline[]>();
    if (parsed.every(isMultiline)) expectTypeOf(parsed).toEqualTypeOf<Multiline<Segment>[]>();

    const shape = new Point() as AnyShape;
    if (isMultiline(shape)) expectTypeOf(shape).toEqualTypeOf<Multiline>();
    else expectTypeOf(shape).toEqualTypeOf<Exclude<AnyShape, Multiline>>();
    const unknownValue = shape as unknown;
    if (isMultiline(unknownValue)) expectTypeOf(unknownValue).toEqualTypeOf<Multiline>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyValue = shape as any;
    if (isMultiline(anyValue)) expectTypeOf(anyValue).toEqualTypeOf<Multiline>();
    const base = shape as Shape;
    if (isMultiline(base)) expectTypeOf(base).toExtend<Multiline>();
    expectTypeOf(isMultiline).toExtend<(s: unknown) => s is Multiline>();

    const mixed = [] as (PolygonEdge | Segment)[];
    expectTypeOf(mixed.filter(isEdge)).toEqualTypeOf<PolygonEdge[]>();
    const edge = new Edge(new Segment()) as MultilineEdge;
    if (isEdge(edge)) expectTypeOf(edge).toEqualTypeOf<MultilineEdge>();

    const sets = [] as (PlanarSet<Segment> | Point)[];
    expectTypeOf(sets.filter(isPlanarSet)).toEqualTypeOf<PlanarSet<Segment>[]>();
});

test('Matrix constructor forms', () => {
    const m = new Matrix(1, 0, 0, 1, 5, 6);
    expectTypeOf(new Matrix(m.toMatrix3x3())).toEqualTypeOf<Matrix>();
    expectTypeOf(new Matrix({a: 1, b: 0, c: 0, d: 1, e: 5, f: 6})).toEqualTypeOf<Matrix>();
    expectTypeOf<DOMMatrix>().toExtend<AffineMatrix2D>();
    expectTypeOf(new Matrix(new DOMMatrix())).toEqualTypeOf<Matrix>();
    expectTypeOf(matrix(new DOMMatrix())).toEqualTypeOf<Matrix>();
    expectTypeOf(matrix(1, 0, 0, 1)).toEqualTypeOf<Matrix>();
    // @ts-expect-error e and f are missing
    new Matrix({a: 1, b: 0, c: 0, d: 1});
});

test('per-call tolerance is an optional last argument', () => {
    const options: ToleranceOptions = {tolerance: 1e-3};
    const pt = new Point(1, 2);
    const seg = new Segment(pt, new Point(3, 4));
    const poly = new Polygon();
    expectTypeOf(pt.equalTo(pt, options)).toEqualTypeOf<boolean>();
    expectTypeOf(seg.contains(pt, {tolerance: 1e-3})).toEqualTypeOf<boolean>();
    expectTypeOf(seg.intersect(seg, {})).toEqualTypeOf<Point[]>();
    expectTypeOf(seg.distanceTo(pt, options)).toEqualTypeOf<DistanceResult>();
    expectTypeOf(Relations.relate(poly, seg, options)).toEqualTypeOf<DE9IM>();
    expectTypeOf(BooleanOperations.unify(poly, poly, options)).toEqualTypeOf<Polygon>();
    expectTypeOf(ray_shoot).parameter(2).toEqualTypeOf<ToleranceOptions | undefined>();
    expectTypeOf(Utils.EQ).parameter(2).toEqualTypeOf<ToleranceOptions | undefined>();
    // @ts-expect-error the tolerance is a named option, not a number
    pt.equalTo(pt, 1e-3);
    // @ts-expect-error the tolerance is a number, not a string
    seg.contains(pt, {tolerance: '1e-3'});
});

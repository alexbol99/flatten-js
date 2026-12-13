import {test, expectTypeOf} from 'vitest';
import {Point, Segment, Arc, Polygon, Matrix, Box, BooleanOperations} from '@flatten-js/core';

class MyPoint extends Point {
    tag = 'p';
}
class MyAdopting extends Segment {
    protected adopt<T>(shape: T): T {
        return shape instanceof Point && !(shape instanceof MyPoint) ? (new MyPoint(shape.x, shape.y) as T) : shape;
    }
}
class MySegment extends Segment {}
class MyPolygon extends Polygon {}
class MyMatrix extends Matrix {}
class MyBox extends Box {}
class MyArc extends Arc {}

test('methods return the subclass type (P3.8)', () => {
    expectTypeOf(new MyPoint(1, 2).clone()).toEqualTypeOf<MyPoint>();
    expectTypeOf(new MyPoint(1, 2).translate(1, 1)).toEqualTypeOf<MyPoint>();
    expectTypeOf(new MyPoint(1, 2).rotate(1).tag).toEqualTypeOf<string>();
    expectTypeOf(new MySegment(new Point(0, 0), new Point(1, 1)).split(new Point(0.5, 0.5))).toEqualTypeOf<
        [MySegment | null, MySegment | null]
    >();
    expectTypeOf(new MyPolygon().splitToIslands()).toEqualTypeOf<MyPolygon[]>();
    expectTypeOf(BooleanOperations.unify(new MyPolygon(), new Polygon())).toEqualTypeOf<MyPolygon>();
    expectTypeOf(new MyMatrix().translate(1, 1)).toEqualTypeOf<MyMatrix>();
    expectTypeOf(new MyBox(0, 0, 1, 1).merge(new Box(0, 0, 2, 2))).toEqualTypeOf<MyBox>();
    expectTypeOf(MyArc.arcSE(new Point(0, 0), new Point(1, 0), new Point(0, 1), true)).toEqualTypeOf<MyArc>();
    expectTypeOf(Arc.arcSE(new Point(0, 0), new Point(1, 0), new Point(0, 1), true)).toEqualTypeOf<Arc>();
    expectTypeOf(new MyAdopting(new Point(0, 0), new Point(1, 1)).middle()).toEqualTypeOf<Point>();
    expectTypeOf(new Point(1, 2).clone()).toEqualTypeOf<Point>();
});

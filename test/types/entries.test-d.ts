import {test, expectTypeOf} from 'vitest';
import {Point, Segment, Polygon, Box, Utils, BooleanOperations, type AnyShape} from '@flatten-js/core';
import * as Main from '@flatten-js/core';
import Flatten, {point, segment, Point as CompatPoint} from '@flatten-js/core/compat';

test('main entry: named exports, no default, no factories (P3.7)', () => {
    const p = new Point(1, 2);
    expectTypeOf(p.distanceTo(new Segment(new Point(0, 0), new Point(1, 1)))).toEqualTypeOf<[number, Segment]>();
    expectTypeOf(new Polygon().box).toEqualTypeOf<Box>();
    expectTypeOf(Utils.getTolerance()).toEqualTypeOf<number>();
    expectTypeOf(BooleanOperations.unify).toBeFunction();
    const shape: AnyShape = p;
    expectTypeOf(shape).toMatchTypeOf<AnyShape>();
    // @ts-expect-error the default Flatten object is in @flatten-js/core/compat only
    Main.default;
    // @ts-expect-error lowercase factories are in @flatten-js/core/compat only
    Main.point(1, 2);
});

test('compat entry: default Flatten object, factories, same classes as main', () => {
    expectTypeOf(point(1, 2)).toEqualTypeOf<Point>();
    expectTypeOf(segment(0, 0, 1, 1)).toEqualTypeOf<Segment>();
    expectTypeOf(new CompatPoint()).toEqualTypeOf<Point>();
    // the default import also works as a type namespace
    const firstFace = (polygon: Flatten.Polygon): Flatten.Face => [...polygon.faces][0];
    expectTypeOf(firstFace).returns.toEqualTypeOf<Main.Face>();
    expectTypeOf(new Flatten.Polygon()).toEqualTypeOf<Polygon>();
});

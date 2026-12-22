// Two installed copies of the library (say, at the root of an app and under one of its dependencies)
// must accept each other's shapes, as two copies of 1.x did. TypeScript compares classes member by
// member only while they have no protected or private members and no unique-symbol keys: either one
// ties a type to its own copy. The brand getters are therefore @internal and create() and adopt()
// are public.
// .second-copy is a second build of the declarations, written by npm run build:types:twice.
import {test, expectTypeOf} from 'vitest';
import type * as First from '@flatten-js/core';
import type * as Second from './.second-copy/index';
import type FirstFlatten from '@flatten-js/core/compat';
import type SecondFlatten from './.second-copy/src/compat/index';

test('shapes of one copy are accepted by the other', () => {
    expectTypeOf<Second.Shape>().toExtend<First.Shape>();
    expectTypeOf<Second.Point>().toExtend<First.Point>();
    expectTypeOf<Second.Vector>().toExtend<First.Vector>();
    expectTypeOf<Second.Matrix>().toExtend<First.Matrix>();
    expectTypeOf<Second.Segment>().toExtend<First.Segment>();
    expectTypeOf<Second.Line>().toExtend<First.Line>();
    expectTypeOf<Second.Ray>().toExtend<First.Ray>();
    expectTypeOf<Second.Circle>().toExtend<First.Circle>();
    expectTypeOf<Second.Arc>().toExtend<First.Arc>();
    expectTypeOf<Second.Box>().toExtend<First.Box>();
    expectTypeOf<Second.Rect>().toExtend<First.Rect>();
    expectTypeOf<Second.Edge>().toExtend<First.Edge>();
    expectTypeOf<Second.Face>().toExtend<First.Face>();
    expectTypeOf<Second.Multiline>().toExtend<First.Multiline>();
    expectTypeOf<Second.Polygon>().toExtend<First.Polygon>();
    expectTypeOf<Second.PlanarSet>().toExtend<First.PlanarSet>();
    expectTypeOf<SecondFlatten.Box>().toExtend<FirstFlatten.Box>();
});

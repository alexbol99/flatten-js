// MIGRATION.md, "TypeScript": the rows of its tables, and the types that public signatures name
import {test, expectTypeOf} from 'vitest';
import {
    Arc,
    Box,
    Edge,
    Errors,
    Line,
    Point,
    Polygon,
    Relations,
    Segment,
    SmartIntersections,
    Vector,
    isFlattenError,
    type AnyShape,
    type BoxLike,
    type DE9IMElement,
    type DE9IMMatrix,
    type FlattenError,
    type FlattenErrorCode,
    type Inclusion,
    type IntersectionPoint,
    type Intersections,
    type Overlap,
    type PolygonEdge,
    type VectorJSON
} from '@flatten-js/core';
import type {DE9IM_element, DE9IM_matrix, EdgeOverlappingType, EdgeRelationType} from '@flatten-js/core/compat';

test('1.x names are aliases of the 2.0 names', () => {
    expectTypeOf<DE9IM_matrix>().toEqualTypeOf<DE9IMMatrix>();
    expectTypeOf<DE9IM_element>().toEqualTypeOf<DE9IMElement>();
    expectTypeOf<EdgeRelationType>().toEqualTypeOf<Inclusion>();
    expectTypeOf<EdgeOverlappingType>().toEqualTypeOf<Overlap>();
});

test('stricter declarations', () => {
    expectTypeOf<Vector>().not.toExtend<AnyShape>();
    expectTypeOf<Box>().not.toExtend<AnyShape>();
    expectTypeOf(new Arc().split(new Point())).toEqualTypeOf<[Arc | null, Arc | null]>();
    expectTypeOf(Relations.relate(new Polygon(), new Polygon()).I2I).toEqualTypeOf<AnyShape[] | undefined>();
    expectTypeOf(new Edge(new Segment()).face).toExtend<object | undefined>();
    // @ts-expect-error A new edge may have no next edge
    void new Edge(new Segment()).next.shape;
});

test('types named by public signatures are exported', () => {
    expectTypeOf(new Vector().toJSON()).toEqualTypeOf<VectorJSON>();
    expectTypeOf<Parameters<Line['svg']>[0]>().toEqualTypeOf<BoxLike>();
    expectTypeOf(SmartIntersections.edgeBefore<PolygonEdge>)
        .parameter(0)
        .toEqualTypeOf<IntersectionPoint<PolygonEdge>>();
    expectTypeOf(SmartIntersections.setOverlappingFlags).parameter(0).toEqualTypeOf<Intersections<PolygonEdge>>();
});

test('errors have a typed code', () => {
    expectTypeOf(Errors.ZERO_DIVISION).toEqualTypeOf<FlattenError>();
    expectTypeOf(Errors.ILLEGAL_PARAMETERS).toExtend<TypeError>();
    const error: unknown = Errors.ZERO_DIVISION;
    if (isFlattenError(error)) {
        expectTypeOf(error.code).toEqualTypeOf<FlattenErrorCode>();
        // @ts-expect-error Not a code of the library
        void (error.code === 'ZERO_DIVISON');
    }
});

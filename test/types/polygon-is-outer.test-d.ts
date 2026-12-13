import {test, expectTypeOf} from 'vitest';
import Flatten = require('@flatten-js/core/compat');

declare const polygon: Flatten.Polygon;
declare const face: Flatten.Face;

test('Polygon.isOuter(face) returns boolean', () => {
    const isOuter: boolean = polygon.isOuter(face);
    expectTypeOf(polygon.isOuter).parameter(0).toEqualTypeOf<Flatten.Face>();
    expectTypeOf(polygon.isOuter(face)).toEqualTypeOf<boolean>();
    void isOuter;
});

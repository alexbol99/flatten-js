import {test, expectTypeOf} from 'vitest';
import Flatten = require('@flatten-js/core/compat');

declare const segment: Flatten.Segment;
declare const arc: Flatten.Arc;

test('Edge.getOverlap returns EdgeOverlappingType | undefined', () => {
    const overlap: Flatten.EdgeOverlappingType | undefined = Flatten.Edge.getOverlap(segment, arc);
    expectTypeOf(Flatten.Edge.getOverlap(segment, arc)).toEqualTypeOf<Flatten.EdgeOverlappingType | undefined>();
    void overlap;
});

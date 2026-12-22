import {test} from 'vitest';
import Flatten = require('@flatten-js/core/compat');

declare const segment: Flatten.Segment;
declare const arc: Flatten.Arc;

// Edge.getOverlap is an internal helper of the boolean operations (ADR 0002, list A): it works at
// runtime but is not in the published typings.
test('Edge.getOverlap is hidden from the typings', () => {
    // @ts-expect-error hidden by stripInternal
    void Flatten.Edge.getOverlap(segment, arc);
});

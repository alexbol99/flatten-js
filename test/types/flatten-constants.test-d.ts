import {test, expectTypeOf} from 'vitest';
import Flatten = require('@flatten-js/core/compat');

test('constants on the Flatten namespace are typed (#262)', () => {
    // Constants exposed on the Flatten namespace must be declared in index.d.ts (#262)
    const pix2: number = Flatten.PIx2;
    const flags: number[] = [
        Flatten.CCW ? 1 : 0,
        Flatten.CW ? 1 : 0,
        Flatten.INSIDE,
        Flatten.OUTSIDE,
        Flatten.BOUNDARY,
        Flatten.CONTAINS,
        Flatten.INTERLACE,
        Flatten.OVERLAP_SAME,
        Flatten.OVERLAP_OPPOSITE,
        Flatten.NOT_VERTEX,
        Flatten.START_VERTEX,
        Flatten.END_VERTEX,
        Flatten.ORIENTATION.CCW,
        Flatten.ORIENTATION.CW,
        Flatten.ORIENTATION.NOT_ORIENTABLE
    ];
    void pix2;
    void flags;
    expectTypeOf(Flatten.PIx2).toEqualTypeOf<number>();
});

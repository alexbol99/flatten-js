import {
    CCW,
    CW,
    ORIENTATION,
    PIx2,
    INSIDE,
    OUTSIDE,
    BOUNDARY,
    CONTAINS,
    INTERLACE,
    OVERLAP_SAME,
    OVERLAP_OPPOSITE,
    NOT_VERTEX,
    START_VERTEX,
    END_VERTEX
} from './utils/constants';
import * as Utils from './utils/utils';

let Flatten = {
    Utils: Utils,
    Errors: undefined,
    Matrix: undefined,
    Planar_set: undefined,
    Point: undefined,
    Vector: undefined,
    Line: undefined,
    Circle: undefined,
    Segment: undefined,
    Arc: undefined,
    Box: undefined,
    Edge: undefined,
    Face: undefined,
    Ray: undefined,
    Ray_shooting: undefined,
    Multiline: undefined,
    Polygon: undefined,
    Distance: undefined,
    Inversion: undefined,

    // Constants are listed explicitly (instead of copied in a loop over the
    // module namespace) so IDEs and type tools can resolve e.g. Flatten.PIx2.
    // Keep in sync with ./utils/constants.js; test/flatten.js checks this.
    CCW,
    CW,
    ORIENTATION,
    PIx2,
    INSIDE,
    OUTSIDE,
    BOUNDARY,
    CONTAINS,
    INTERLACE,
    OVERLAP_SAME,
    OVERLAP_OPPOSITE,
    NOT_VERTEX,
    START_VERTEX,
    END_VERTEX
};

Object.defineProperty(Flatten, 'DP_TOL', {
    get: function () {
        return Utils.getTolerance();
    },
    set: function (value) {
        Utils.setTolerance(value);
    }
});

export default Flatten;

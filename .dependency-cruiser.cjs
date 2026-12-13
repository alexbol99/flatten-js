/**
 * Module groups of ADR 0001 (adr/0001-module-layout.md, section 2).
 * A runtime import may point to the same or a lower group, never a higher one.
 * Rect ranks with the polygon group (ADR 0001, section 2, amended in P3.5): its rotate() and transform()
 * return a Polygon. The rest of the polygon group is added when it leaves the registry (P3.6).
 */

// Group 0: leaves
const LEAVES = [
    '^src/utils/(utils|constants|errors|kind|attributes)\\.js$',
    '^src/classes/(matrix|box)\\.js$',
    '^src/data_structures/(linked_list|circular_linked_list|de9im|planar_set)\\.js$'
];
// Group 1: linear
const LINEAR = [
    '^src/classes/(shape|vector|point|segment|line|ray)\\.js$',
    '^src/algorithms/(distance_linear|intersection_linear|split)\\.js$'
];
// Group 2: curves
const CURVES = ['^src/classes/(circle|arc)\\.js$', '^src/algorithms/(distance_curves|intersection_curves)\\.js$'];
// Group 4 (polygon), so far only the modules that have left the registry
const RECT = '^src/classes/rect\\.js$';
// Rect builds a Polygon in rotate() and transform(); that is its only import from the polygon group
const RECT_MAY_IMPORT = [...LEAVES, ...LINEAR, ...CURVES, RECT, '^src/classes/polygon\\.js$'];
// 1.x Box for the default Flatten object; only index.js may import it
const COMPAT = '^src/compat/';

module.exports = {
    forbidden: [
        {
            name: 'leaves-import-only-leaves',
            comment: 'Group 0 modules may import only group 0 modules (ADR 0001, section 2).',
            severity: 'error',
            from: {path: LEAVES},
            to: {path: '^src/', pathNot: LEAVES}
        },
        {
            name: 'linear-import-only-linear-and-leaves',
            comment:
                'Group 1 modules may import only groups 0 and 1, and not the Flatten registry (ADR 0001, section 2).',
            severity: 'error',
            from: {path: LINEAR},
            to: {path: '^src/', pathNot: [...LEAVES, ...LINEAR]}
        },
        {
            name: 'curves-import-only-curves-and-lower',
            comment:
                'Group 2 modules may import only groups 0 to 2, and not the Flatten registry (ADR 0001, section 2).',
            severity: 'error',
            from: {path: CURVES},
            to: {path: '^src/', pathNot: [...LEAVES, ...LINEAR, ...CURVES]}
        },
        {
            name: 'rect-imports-lower-groups-and-polygon',
            comment:
                'Rect may import groups 0 to 2 and polygon.js (for rotate and transform), and not the Flatten registry (ADR 0001, sections 2 and 6).',
            severity: 'error',
            from: {path: RECT},
            to: {path: '^src/', pathNot: RECT_MAY_IMPORT}
        },
        {
            name: 'nothing-imports-compat',
            comment: 'src/compat holds the 1.x Box for the default Flatten object; only index.js may import it.',
            severity: 'error',
            from: {path: '^src/', pathNot: COMPAT},
            to: {path: COMPAT}
        }
    ],
    options: {
        doNotFollow: {path: 'node_modules'},
        exclude: {path: '^(dist|test|bench|scripts|docs)/'},
        tsPreCompilationDeps: false
    }
};

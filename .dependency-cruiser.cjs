/**
 * Module groups of ADR 0001 (adr/0001-module-layout.md, section 2).
 * A runtime import may point to the same or a lower group, never a higher one.
 * Rect ranks with the polygon group (ADR 0001, section 2, amended in P3.5): its rotate() and transform()
 * return a Polygon.
 * The Flatten registry (src/flatten.js) is deleted (P3.7). The default Flatten object and the lowercase
 * factories live in the compat entry, src/compat/index.ts, which nothing else imports.
 * Module patterns match .js and .ts: the TypeScript port (P3.9 to P3.13) renames the groups one by one.
 * Type-only imports (import type) are not dependencies (tsPreCompilationDeps: false): a module may
 * name a type from a higher group, as ADR 0001, section 1 allows.
 */

// Group 0: leaves. src/types.ts holds types only (ADR 0001, section 7): its imports are erased.
const LEAVES = [
    '^src/types\\.ts$',
    '^src/utils/(utils|constants|errors|kind|legacy|attributes)\\.(js|ts)$',
    '^src/math/(vector|matrix|box)\\.(js|ts)$',
    '^src/data_structures/(linked_list|circular_linked_list|de9im|planar_set)\\.(js|ts)$'
];
// Group 1: linear
const LINEAR = [
    '^src/shapes/(shape|point|segment|line|ray)\\.(js|ts)$',
    '^src/algorithms/(distance_linear|intersection_linear|split)\\.(js|ts)$'
];
// Group 2: curves
const CURVES = [
    '^src/shapes/(circle|arc)\\.(js|ts)$',
    '^src/algorithms/(distance_curves|intersection_curves)\\.(js|ts)$'
];
// Group 4: polygon. Rect is listed apart because it has a narrower rule (below).
const RECT = '^src/shapes/rect\\.(js|ts)$';
const POLYGON = [
    RECT,
    '^src/shapes/(edge|face|polygon|multiline)\\.(js|ts)$',
    // Inversion lives in src/math (P3.16) but builds circles and lines: it ranks with the polygon group
    '^src/math/inversion\\.(js|ts)$',
    '^src/algorithms/(distance|distance_polygon|intersection|relation|boolean_op|orientation|ray_shooting)\\.(js|ts)$',
    '^src/data_structures/smart_intersections\\.(js|ts)$',
    '^src/utils/parseWKT\\.(js|ts)$'
];
// Rect builds a Polygon in rotate() and transform(); that is its only import from the polygon group
const RECT_MAY_IMPORT = [...LEAVES, ...LINEAR, ...CURVES, RECT, '^src/shapes/polygon\\.(js|ts)$'];
const GROUPS = [...LEAVES, ...LINEAR, ...CURVES, ...POLYGON];
// Compat entry (@flatten-js/core/compat) and the 1.x Box of its default Flatten object
const COMPAT = '^src/compat/';
// Main entry (@flatten-js/core)
const MAIN = '^index\\.(js|ts)$';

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
            comment: 'Group 1 modules may import only groups 0 and 1 (ADR 0001, section 2).',
            severity: 'error',
            from: {path: LINEAR},
            to: {path: '^src/', pathNot: [...LEAVES, ...LINEAR]}
        },
        {
            name: 'curves-import-only-curves-and-lower',
            comment: 'Group 2 modules may import only groups 0 to 2 (ADR 0001, section 2).',
            severity: 'error',
            from: {path: CURVES},
            to: {path: '^src/', pathNot: [...LEAVES, ...LINEAR, ...CURVES]}
        },
        {
            name: 'rect-imports-lower-groups-and-polygon',
            comment:
                'Rect may import groups 0 to 2 and polygon.js (for rotate and transform) (ADR 0001, sections 2 and 6).',
            severity: 'error',
            from: {path: RECT},
            to: {path: '^src/', pathNot: RECT_MAY_IMPORT}
        },
        {
            name: 'polygon-imports-groups-only',
            comment: 'Group 4 modules may import groups 0 to 4, and not src/compat (ADR 0001, section 2).',
            severity: 'error',
            from: {path: POLYGON},
            to: {path: '^src/', pathNot: GROUPS}
        },
        {
            name: 'every-module-has-a-group',
            comment:
                'Every module in src belongs to a group of ADR 0001, section 2. Add a new module to a group above.',
            severity: 'error',
            from: {path: '^src/', pathNot: [...GROUPS, COMPAT]},
            to: {}
        },
        {
            name: 'nothing-imports-compat',
            comment:
                'src/compat is the compat entry (default Flatten object, factories, 1.x Box); no library module and not the main entry may import it (P3.7).',
            severity: 'error',
            from: {pathNot: COMPAT},
            to: {path: COMPAT}
        },
        {
            name: 'main-entry-only-re-exports-groups',
            comment: 'index.ts (the main entry) re-exports modules of the groups only (ADR 0001, section 1).',
            severity: 'error',
            from: {path: MAIN},
            to: {path: '^src/', pathNot: GROUPS}
        }
    ],
    options: {
        doNotFollow: {path: 'node_modules'},
        exclude: {path: '^(dist|test|bench|scripts|docs)/'},
        tsPreCompilationDeps: false
    }
};

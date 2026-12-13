/**
 * Module groups of ADR 0001 (adr/0001-module-layout.md, section 2).
 * A runtime import may point to the same or a lower group, never a higher one.
 * Groups 2 to 4 (curves, Rect, polygon) are added as their modules leave the registry (P3.4 to P3.6).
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

// Box still extends Shape and reads the registry until the Box/Rect split (ADR 0001, section 6)
const BOX_UNTIL_RECT_SPLIT = '^src/classes/box\\.js$';

module.exports = {
    forbidden: [
        {
            name: 'leaves-import-only-leaves',
            comment: 'Group 0 modules may import only group 0 modules (ADR 0001, section 2).',
            severity: 'error',
            from: {path: LEAVES, pathNot: BOX_UNTIL_RECT_SPLIT},
            to: {path: '^src/', pathNot: LEAVES}
        },
        {
            name: 'linear-import-only-linear-and-leaves',
            comment:
                'Group 1 modules may import only groups 0 and 1, and not the Flatten registry (ADR 0001, section 2).',
            severity: 'error',
            from: {path: LINEAR},
            to: {path: '^src/', pathNot: [...LEAVES, ...LINEAR]}
        }
    ],
    options: {
        doNotFollow: {path: 'node_modules'},
        exclude: {path: '^(dist|test|bench|scripts|docs)/'},
        tsPreCompilationDeps: false
    }
};

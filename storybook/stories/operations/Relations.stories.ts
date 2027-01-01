import type {Meta} from '@storybook/html-vite';
import type {AnyShape} from '@flatten-js/core';
import {Relations} from '@flatten-js/core';
import {pair} from '../../src/pair';
import {KINDS} from '../../src/shapes';
import {story} from '../../src/story';

export default {title: 'Operations/Relations (DE-9IM)'} satisfies Meta;

const PREDICATES = ['equal', 'intersect', 'touch', 'disjoint', 'inside', 'covered', 'contain', 'cover'] as const;

export const Predicates = story(
    pair(
        {
            // relate() throws OPERATION_IS_NOT_SUPPORTED for the other kinds
            kinds: KINDS.filter(kind => !['point', 'ray', 'multiline'].includes(kind)),
            accepts: (shape): shape is AnyShape => true
        },
        {
            shapeA: 'polygon',
            ax1: -170,
            ay1: -110,
            ax2: 130,
            ay2: 110,
            shapeB: 'circle',
            bx1: -80,
            by1: -40,
            bx2: -40,
            by2: -40
        },
        'Spatial predicates of the dimensionally extended 9-intersection model. `relate()` returns the matrix itself.',
        'const matrix = Relations.relate(a, b);\nconst {equal, intersect, touch, disjoint, inside, covered, contain, cover} = Relations;',
        (scene, a, b) => {
            scene.value('relate(a, b)', Relations.relate(a, b).toString());
            for (const name of PREDICATES) scene.value(`${name}(a, b)`, Relations[name](a, b));
        }
    )
);

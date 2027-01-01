import type {Meta} from '@storybook/html-vite';
import type {AnyShape, DistanceResult, Ray} from '@flatten-js/core';
import {isRay} from '@flatten-js/core';
import {notSupported} from '../../src/scene';
import {pair} from '../../src/pair';
import {KINDS} from '../../src/shapes';
import {story} from '../../src/story';

export default {title: 'Operations/Distance'} satisfies Meta;

export const ShortestSegment = story(
    pair(
        {
            // A ray has no distanceTo()
            kinds: KINDS.filter(kind => kind !== 'ray'),
            accepts: (shape): shape is Exclude<AnyShape, Ray> => !isRay(shape)
        },
        {shapeA: 'arc', ax1: -150, ay1: 0, ax2: -90, ay2: 60, shapeB: 'polygon', bx1: 40, by1: -90, bx2: 220, by2: 90},
        '`a.distanceTo(b)` returns the distance and the shortest segment from the first shape to the second.',
        'const [distance, shortest] = a.distanceTo(b);',
        (scene, a, b) => {
            const result = a.distanceTo(b) as DistanceResult | undefined;
            if (result === undefined) return notSupported(scene, a, b);
            const [distance, shortest] = result;
            scene.draw(shortest, 'result');
            scene.draw(shortest.start, 'marker', {r: 4});
            scene.draw(shortest.end, 'marker', {r: 4});
            scene.value('distance', distance);
        }
    )
);

import type {Meta} from '@storybook/html-vite';
import type {AnyShape, Point} from '@flatten-js/core';
import {isPoint} from '@flatten-js/core';
import {coords, notSupported} from '../../src/scene';
import {pair} from '../../src/pair';
import {KINDS} from '../../src/shapes';
import {story} from '../../src/story';

export default {title: 'Operations/Intersections'} satisfies Meta;

export const IntersectionPoints = story(
    pair(
        {
            // A point has no intersect()
            kinds: KINDS.filter(kind => kind !== 'point'),
            accepts: (shape): shape is Exclude<AnyShape, Point> => !isPoint(shape)
        },
        {
            shapeA: 'circle',
            ax1: -50,
            ay1: 0,
            ax2: 50,
            ay2: 40,
            shapeB: 'polygon',
            bx1: -40,
            by1: -90,
            bx2: 190,
            by2: 110
        },
        '`a.intersect(b)` returns the points where two shapes of any kind cross or touch.',
        'const points = a.intersect(b);',
        (scene, a, b) => {
            const points = a.intersect(b) as Point[] | undefined;
            if (points === undefined) return notSupported(scene, a, b);
            for (const point of points) scene.draw(point, 'marker', {r: 5});
            scene.value('points', points.length);
            if (points.length > 0) scene.value('a.intersect(b)', points.map(coords).join(', '));
        }
    )
);

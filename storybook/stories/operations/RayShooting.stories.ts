import type {Meta} from '@storybook/html-vite';
import {BOUNDARY, INSIDE, Point, Polygon, ray_shoot} from '@flatten-js/core';
import {story} from '../../src/story';
import {vertexHandles} from '../../src/vertices';
import type {Vertex} from '../../src/vertices';

export default {title: 'Operations/Ray shooting'} satisfies Meta;

export const PointInPolygon = story({
    about: '`ray_shoot()` tells whether a point is inside a polygon, outside it or on its boundary. `polygon.contains(point)` counts the boundary as inside. Drag the point P or the vertices.',
    args: {
        x: 0,
        y: 40,
        vertices: [
            [-200, -110],
            [0, -30],
            [200, -110],
            [130, 120],
            [0, 10],
            [-130, 120]
        ] as Vertex[]
    },
    handles: ({x, y, vertices}) => [
        {name: 'Point P', x, y, set: (x, y) => ({x, y})},
        ...vertexHandles<{x: number; y: number; vertices: Vertex[]}>(vertices, vertices => ({vertices}))
    ],
    code: ({x, y, vertices}) =>
        `const polygon = new Polygon(${JSON.stringify(vertices)});\n` +
        `const where = ray_shoot(polygon, new Point(${x}, ${y})); // INSIDE, OUTSIDE or BOUNDARY`,
    draw(scene, {x, y, vertices}) {
        const polygon = new Polygon(vertices);
        const point = new Point(x, y);
        const where = ray_shoot(polygon, point);
        const inside = where === INSIDE;
        scene.draw(polygon, 'a', {className: inside ? 'area result' : 'area a'});
        scene.draw(point, 'marker', {r: 5});
        scene.label(point, 'P');
        scene.value('ray_shoot()', inside ? 'INSIDE' : where === BOUNDARY ? 'BOUNDARY' : 'OUTSIDE');
        scene.value('polygon.contains(point)', polygon.contains(point));
    }
});

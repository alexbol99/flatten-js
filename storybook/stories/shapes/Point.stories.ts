import type {Meta} from '@storybook/html-vite';
import {Point} from '@flatten-js/core';
import {coords} from '../../src/scene';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Point'} satisfies Meta;

export const PointStory = story({
    about: 'A point with its two coordinates.',
    args: {x: 100, y: 50},
    argTypes: {x: coordinate, y: coordinate},
    handles: ({x, y}) => [{name: 'Point', x, y, set: (x, y) => ({x, y})}],
    code: ({x, y}) => `const point = new Point(${x}, ${y});`,
    draw(scene, {x, y}) {
        const point = new Point(x, y);
        scene.draw(point, 'marker', {r: 5});
        scene.label(point, coords(point));
        scene.value('distance to (0, 0)', point.distanceTo(new Point(0, 0))[0]);
    }
});
PointStory.storyName = 'Point';

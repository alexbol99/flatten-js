import type {Meta} from '@storybook/html-vite';
import {Point, Segment} from '@flatten-js/core';
import {coords} from '../../src/scene';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Segment'} satisfies Meta;

export const SegmentStory = story({
    about: 'A segment from a start point to an end point.',
    args: {x1: -150, y1: -60, x2: 170, y2: 90},
    argTypes: {x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate},
    handles: ({x1, y1, x2, y2}) => [
        {name: 'Start', x: x1, y: y1, set: (x1, y1) => ({x1, y1})},
        {name: 'End', x: x2, y: y2, set: (x2, y2) => ({x2, y2})}
    ],
    code: ({x1, y1, x2, y2}) => `const segment = new Segment(new Point(${x1}, ${y1}), new Point(${x2}, ${y2}));`,
    draw(scene, {x1, y1, x2, y2}) {
        const segment = new Segment(new Point(x1, y1), new Point(x2, y2));
        scene.draw(segment, 'a');
        scene.draw(segment.middle(), 'marker', {r: 4});
        scene.label(segment.start, 'start');
        scene.label(segment.end, 'end');
        scene.label(segment.middle(), 'middle()');
        scene.value('length', segment.length);
        scene.value('slope', segment.slope);
        scene.value('middle()', coords(segment.middle()));
    }
});
SegmentStory.storyName = 'Segment';

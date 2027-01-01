import type {Meta} from '@storybook/html-vite';
import {Box, Circle, PlanarSet, Point} from '@flatten-js/core';
import {coordinate, story} from '../../src/story';

export default {title: 'Operations/Planar set'} satisfies Meta;

const COUNT = 60;
// The same circles at every run: a low-discrepancy sequence, not random numbers
const CIRCLES = Array.from({length: COUNT}, (_, i) => {
    const x = ((i * 0.754877666) % 1) * 560 - 280;
    const y = ((i * 0.569840291) % 1) * 360 - 180;
    return new Circle(new Point(Math.round(x), Math.round(y)), 6 + (i % 5) * 3);
});

export const Search = story({
    about: 'A planar set keeps shapes in a search tree. `search(box)` returns the shapes whose bounding box meets a box, without looking at all of them.',
    args: {xmin: -100, ymin: -60, xmax: 80, ymax: 70},
    argTypes: {xmin: coordinate, ymin: coordinate, xmax: coordinate, ymax: coordinate},
    handles: ({xmin, ymin, xmax, ymax}) => [
        {name: 'Low corner', x: xmin, y: ymin, set: (x, y) => ({xmin: Math.min(x, xmax), ymin: Math.min(y, ymax)})},
        {name: 'High corner', x: xmax, y: ymax, set: (x, y) => ({xmax: Math.max(x, xmin), ymax: Math.max(y, ymin)})}
    ],
    code: ({xmin, ymin, xmax, ymax}) =>
        `const set = new PlanarSet(circles); // ${COUNT} circles\nconst found = set.search(new Box(${xmin}, ${ymin}, ${xmax}, ${ymax}));`,
    draw(scene, {xmin, ymin, xmax, ymax}) {
        const set = new PlanarSet(CIRCLES);
        const box = new Box(xmin, ymin, xmax, ymax);
        const found = new Set(set.search(box));
        for (const circle of set) {
            if (found.has(circle)) scene.draw(circle, 'result', {className: 'area result'});
            else scene.draw(circle, 'a');
        }
        scene.draw(box, 'faint');
        scene.value('found', `${found.size} of ${set.size}`);
    }
});

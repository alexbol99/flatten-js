import type {Meta} from '@storybook/html-vite';
import {Box} from '@flatten-js/core';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Box'} satisfies Meta;

const list = ({xmin, ymin, xmax, ymax}: Box) => [xmin, ymin, xmax, ymax].join(', ');

export const BoxStory = story({
    about: 'Bounding boxes. A box is not a shape in 2.0: it only answers whether boxes meet. Use `Rect` for a rectangle that takes part in geometry.',
    args: {ax1: -200, ay1: -80, ax2: 20, ay2: 60, bx1: -60, by1: -20, bx2: 180, by2: 120},
    argTypes: {
        ax1: coordinate,
        ay1: coordinate,
        ax2: coordinate,
        ay2: coordinate,
        bx1: coordinate,
        by1: coordinate,
        bx2: coordinate,
        by2: coordinate
    },
    handles: ({ax1, ay1, ax2, ay2, bx1, by1, bx2, by2}) => [
        {name: 'A, low corner', x: ax1, y: ay1, set: (x, y) => ({ax1: Math.min(x, ax2), ay1: Math.min(y, ay2)})},
        {name: 'A, high corner', x: ax2, y: ay2, set: (x, y) => ({ax2: Math.max(x, ax1), ay2: Math.max(y, ay1)})},
        {name: 'B, low corner', x: bx1, y: by1, set: (x, y) => ({bx1: Math.min(x, bx2), by1: Math.min(y, by2)})},
        {name: 'B, high corner', x: bx2, y: by2, set: (x, y) => ({bx2: Math.max(x, bx1), by2: Math.max(y, by1)})}
    ],
    code: g =>
        `const a = new Box(${g.ax1}, ${g.ay1}, ${g.ax2}, ${g.ay2});\n` +
        `const b = new Box(${g.bx1}, ${g.by1}, ${g.bx2}, ${g.by2});\n` +
        'const merged = a.merge(b);',
    draw(scene, {ax1, ay1, ax2, ay2, bx1, by1, bx2, by2}) {
        const a = new Box(ax1, ay1, ax2, ay2);
        const b = new Box(bx1, by1, bx2, by2);
        scene.draw(a.merge(b), 'faint');
        scene.draw(a, 'a', {className: 'area a'});
        scene.draw(b, 'b', {className: 'area b'});
        scene.label({x: ax1, y: ay2}, 'A');
        scene.label({x: bx1, y: by2}, 'B');
        scene.value('a.intersect(b)', a.intersect(b));
        scene.value('a.contains(b)', a.contains(b));
        scene.value('a.merge(b)', list(a.merge(b)));
    }
});
BoxStory.storyName = 'Box';

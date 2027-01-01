import type {Meta} from '@storybook/html-vite';
import {Circle, Point} from '@flatten-js/core';
import {coordinate, size, story} from '../../src/story';

export default {title: 'Shapes/Circle'} satisfies Meta;

export const CircleStory = story({
    about: 'A circle with its bounding box.',
    args: {x: 0, y: 0, r: 110},
    argTypes: {x: coordinate, y: coordinate, r: size},
    handles: ({x, y, r}) => [
        {name: 'Center', x, y, set: (x, y) => ({x, y})},
        {name: 'Radius', x: x + r, y, set: px => ({r: Math.max(0, px - x)})}
    ],
    code: ({x, y, r}) => `const circle = new Circle(new Point(${x}, ${y}), ${r});`,
    draw(scene, {x, y, r}) {
        const circle = new Circle(new Point(x, y), r);
        scene.draw(circle.box, 'faint');
        scene.draw(circle, 'a', {className: 'area a'});
        const {xmin, ymin, xmax, ymax} = circle.box;
        scene.value('box', `${xmin}, ${ymin}, ${xmax}, ${ymax}`);
        scene.value('toArc().length', circle.toArc().length);
    }
});
CircleStory.storyName = 'Circle';

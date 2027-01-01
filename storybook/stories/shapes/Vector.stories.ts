import type {Meta} from '@storybook/html-vite';
import {Vector} from '@flatten-js/core';
import {coords} from '../../src/scene';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Vector'} satisfies Meta;

export const VectorStory = story({
    about: 'Two vectors drawn from the origin, their sum, and the products and the angle between them.',
    args: {ux: 150, uy: 30, vx: 40, vy: 110},
    argTypes: {ux: coordinate, uy: coordinate, vx: coordinate, vy: coordinate},
    handles: ({ux, uy, vx, vy}) => [
        {name: 'Vector u', x: ux, y: uy, set: (ux, uy) => ({ux, uy})},
        {name: 'Vector v', x: vx, y: vy, set: (vx, vy) => ({vx, vy})}
    ],
    code: ({ux, uy, vx, vy}) =>
        `const u = new Vector(${ux}, ${uy});\nconst v = new Vector(${vx}, ${vy});\nconst sum = u.add(v);`,
    draw(scene, {ux, uy, vx, vy}) {
        const u = new Vector(ux, uy);
        const v = new Vector(vx, vy);
        const sum = u.add(v);
        const origin = {x: 0, y: 0};
        scene.arrow(origin, sum, 'result');
        scene.arrow(origin, u, 'a');
        scene.arrow(origin, v, 'b');
        scene.label(u, 'u');
        scene.label(v, 'v');
        scene.label(sum, 'u + v');
        scene.value('u.add(v)', coords(sum));
        scene.value('u.length', u.length);
        scene.value('u.slope', u.slope);
        scene.value('u.dot(v)', u.dot(v));
        scene.value('u.cross(v)', u.cross(v));
        scene.value('u.angleTo(v)', u.angleTo(v));
    }
});
VectorStory.storyName = 'Vector';

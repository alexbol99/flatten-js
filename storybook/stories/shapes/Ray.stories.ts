import type {Meta} from '@storybook/html-vite';
import {Point, Ray, Vector} from '@flatten-js/core';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Ray'} satisfies Meta;

export const RayStory = story({
    about: 'A half-infinite line given by its start point and a normal vector. The ray goes to the right of the normal.',
    args: {x: -120, y: -30, nx: -25, ny: 70},
    argTypes: {x: coordinate, y: coordinate, nx: coordinate, ny: coordinate},
    handles: ({x, y, nx, ny}) => [
        {name: 'Start', x, y, set: (x, y) => ({x, y})},
        {name: 'Normal', x: x + nx, y: y + ny, set: (tx, ty) => ({nx: tx - x, ny: ty - y})}
    ],
    code: ({x, y, nx, ny}) => `const ray = new Ray(new Point(${x}, ${y}), new Vector(${nx}, ${ny}));`,
    draw(scene, {x, y, nx, ny}) {
        const ray = new Ray(new Point(x, y), new Vector(nx, ny));
        scene.draw(ray, 'a');
        scene.arrow(ray.pt, ray.norm, 'b');
        scene.label(ray.start, 'start');
        scene.value('slope', ray.slope);
    }
});
RayStory.storyName = 'Ray';

import type {Meta} from '@storybook/html-vite';
import {Line, Point, Vector} from '@flatten-js/core';
import {num} from '../../src/scene';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Line'} satisfies Meta;

export const PointAndNormal = story({
    about: 'An infinite line given by a point and a normal vector, which is orthogonal to the line.',
    args: {x: -40, y: 20, nx: -30, ny: 80},
    argTypes: {x: coordinate, y: coordinate, nx: coordinate, ny: coordinate},
    handles: ({x, y, nx, ny}) => [
        {name: 'Point', x, y, set: (x, y) => ({x, y})},
        {name: 'Normal', x: x + nx, y: y + ny, set: (tx, ty) => ({nx: tx - x, ny: ty - y})}
    ],
    code: ({x, y, nx, ny}) => `const line = new Line(new Point(${x}, ${y}), new Vector(${nx}, ${ny}));`,
    draw(scene, {x, y, nx, ny}) {
        const line = new Line(new Point(x, y), new Vector(nx, ny));
        scene.draw(line, 'a');
        scene.arrow(line.pt, {x: nx, y: ny}, 'b');
        scene.label(line.pt, 'pt');
        scene.value('slope', line.slope);
        scene.value('standard [A, B, C]', `[${line.standard.map(num).join(', ')}]`);
    }
});

export const TwoPoints = story({
    about: 'An infinite line through two points.',
    args: {x1: -120, y1: -50, x2: 110, y2: 70},
    argTypes: {x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate},
    handles: ({x1, y1, x2, y2}) => [
        {name: 'First point', x: x1, y: y1, set: (x1, y1) => ({x1, y1})},
        {name: 'Second point', x: x2, y: y2, set: (x2, y2) => ({x2, y2})}
    ],
    code: ({x1, y1, x2, y2}) => `const line = new Line(new Point(${x1}, ${y1}), new Point(${x2}, ${y2}));`,
    draw(scene, {x1, y1, x2, y2}) {
        const line = new Line(new Point(x1, y1), new Point(x2, y2));
        scene.draw(line, 'a');
        scene.value('slope', line.slope);
        scene.value('norm', `(${num(line.norm.x)}, ${num(line.norm.y)})`);
    }
});

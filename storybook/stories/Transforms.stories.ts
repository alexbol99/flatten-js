import type {Meta} from '@storybook/html-vite';
import {Matrix, Point} from '@flatten-js/core';
import {num} from '../src/scene';
import {KINDS, fillOf, makeShape, shapeCode} from '../src/shapes';
import type {Kind} from '../src/shapes';
import {coordinate, degrees, radians, select, story} from '../src/story';

export default {title: 'Transforms/Matrix'} satisfies Meta;

const P = new Point(-60, -40);
const Q = new Point(60, 50);
const factor = {control: {type: 'range', min: -2, max: 2, step: 0.1}};

export const Transform = story({
    about: 'An affine transformation built from `translate()`, `rotate()` and `scale()`. The last call is applied to the shape first. Circles and arcs accept only a uniform scale: with different factors the library throws.',
    args: {shape: 'polygon' as Kind, tx: 120, ty: 40, angle: 30, sx: 1.2, sy: 1.2},
    argTypes: {shape: select(KINDS), tx: coordinate, ty: coordinate, angle: degrees, sx: factor, sy: factor},
    handles: ({tx, ty}) => [{name: 'Translation', x: tx, y: ty, set: (tx, ty) => ({tx, ty})}],
    code: ({shape, tx, ty, angle, sx, sy}) =>
        `const shape = ${shapeCode(shape, P, Q)};\n` +
        `const matrix = new Matrix().translate(${tx}, ${ty}).rotate(${num(radians(angle))}).scale(${sx}, ${sy});\n` +
        'const result = shape.transform(matrix);',
    draw(scene, {shape: kind, tx, ty, angle, sx, sy}) {
        const shape = makeShape(kind, P, Q);
        const matrix = new Matrix().translate(tx, ty).rotate(radians(angle)).scale(sx, sy);
        scene.draw(shape, 'a', {className: `${fillOf(kind)}a`});
        const {a, b, c, d} = matrix;
        scene.value('matrix {a, b, c, d, tx, ty}', [a, b, c, d, matrix.tx, matrix.ty].map(num).join(', '));
        const result = shape.transform(matrix);
        scene.draw(result, 'result', {className: `${fillOf(kind)}result`});
        scene.value('result', result.name);
    }
});

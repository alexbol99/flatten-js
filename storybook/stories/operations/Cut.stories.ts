import type {Meta} from '@storybook/html-vite';
import {Line, Point, Polygon} from '@flatten-js/core';
import {coordinate, story} from '../../src/story';

export default {title: 'Operations/Cut'} satisfies Meta;

const VERTICES: [number, number][] = [
    [-200, -120],
    [200, -120],
    [200, 120],
    [110, 120],
    [110, -30],
    [-110, -30],
    [-110, 120],
    [-200, 120]
];

export const CutWithLine = story({
    about: '`cutWithLine()` splits a polygon along a line. The result is one polygon with a face for each piece; `splitToIslands()` makes a polygon of each.',
    args: {x1: -250, y1: 20, x2: 250, y2: 60},
    argTypes: {x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate},
    handles: ({x1, y1, x2, y2}) => [
        {name: 'First point of the line', x: x1, y: y1, set: (x1, y1) => ({x1, y1})},
        {name: 'Second point of the line', x: x2, y: y2, set: (x2, y2) => ({x2, y2})}
    ],
    code: ({x1, y1, x2, y2}) =>
        `const polygon = new Polygon(${JSON.stringify(VERTICES)});\n` +
        `const line = new Line(new Point(${x1}, ${y1}), new Point(${x2}, ${y2}));\n` +
        'const pieces = polygon.cutWithLine(line).splitToIslands();',
    draw(scene, {x1, y1, x2, y2}) {
        const line = new Line(new Point(x1, y1), new Point(x2, y2));
        const pieces = new Polygon(VERTICES).cutWithLine(line).splitToIslands();
        pieces.forEach((piece, i) => {
            const role = (['a', 'b', 'result'] as const)[i % 3];
            scene.draw(piece, role, {className: `area ${role}`});
            scene.label(piece.box.center, String(i + 1));
        });
        scene.draw(line, 'faint');
        scene.value('pieces', pieces.length);
        scene.value('areas', pieces.map(piece => Math.round(piece.area())).join(', '));
    }
});

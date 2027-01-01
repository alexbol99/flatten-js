import type {Meta} from '@storybook/html-vite';
import {Rect} from '@flatten-js/core';
import {coords, num} from '../../src/scene';
import {coordinate, degrees, radians, size, story} from '../../src/story';

export default {title: 'Shapes/Rect'} satisfies Meta;

export const RectStory = story({
    about: 'An axis-aligned rectangle given by a corner, a width and a height. `rotate()` returns a `Polygon`, because the result is not axis-aligned.',
    args: {x: -110, y: -60, width: 220, height: 120, angle: 0},
    argTypes: {x: coordinate, y: coordinate, width: size, height: size, angle: degrees},
    handles: ({x, y, width, height}) => [
        {name: 'Corner', x, y, set: (x, y) => ({x, y})},
        {
            name: 'Opposite corner',
            x: x + width,
            y: y + height,
            set: (px, py) => ({width: Math.max(0, px - x), height: Math.max(0, py - y)})
        }
    ],
    code: ({x, y, width, height, angle}) =>
        `const rect = new Rect(${x}, ${y}, ${width}, ${height});` +
        (angle === 0 ? '' : `\nconst polygon = rect.rotate(${num(radians(angle))}, rect.center);`),
    draw(scene, {x, y, width, height, angle}) {
        const rect = new Rect(x, y, width, height);
        scene.draw(rect, 'a', {className: 'area a'});
        if (angle !== 0) scene.draw(rect.rotate(radians(angle), rect.center), 'result', {className: 'area result'});
        scene.value('center', coords(rect.center));
        scene.value('rotate() returns', rect.rotate(radians(angle), rect.center).name);
    }
});
RectStory.storyName = 'Rect';

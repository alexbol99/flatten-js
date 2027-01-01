import type {Meta} from '@storybook/html-vite';
import {Arc, Point} from '@flatten-js/core';
import {num} from '../../src/scene';
import {coordinate, degrees, radians, size, story} from '../../src/story';

export default {title: 'Shapes/Arc'} satisfies Meta;

export const ArcStory = story({
    about: 'An arc of a circle from a start angle to an end angle, with its bounding box. The controls take degrees, the constructor takes radians.',
    args: {x: 0, y: -20, r: 120, startAngle: 20, endAngle: 250, counterClockwise: true},
    argTypes: {x: coordinate, y: coordinate, r: size, startAngle: degrees, endAngle: degrees},
    handles: ({x, y, r, startAngle, endAngle}) => {
        const at = (angle: number) => ({x: x + r * Math.cos(radians(angle)), y: y + r * Math.sin(radians(angle))});
        const angleOf = (px: number, py: number) => Math.round((Math.atan2(py - y, px - x) * 180) / Math.PI);
        return [
            {name: 'Center', x, y, set: (x, y) => ({x, y})},
            {name: 'Start angle', ...at(startAngle), set: (px, py) => ({startAngle: angleOf(px, py)})},
            {name: 'End angle', ...at(endAngle), set: (px, py) => ({endAngle: angleOf(px, py)})}
        ];
    },
    code: ({x, y, r, startAngle, endAngle, counterClockwise}) =>
        `const arc = new Arc(new Point(${x}, ${y}), ${r}, ${num(radians(startAngle))}, ${num(radians(endAngle))}, ${counterClockwise});`,
    draw(scene, {x, y, r, startAngle, endAngle, counterClockwise}) {
        const arc = new Arc(new Point(x, y), r, radians(startAngle), radians(endAngle), counterClockwise);
        scene.draw(arc.box, 'faint');
        scene.draw(arc, 'a');
        scene.draw(arc.middle(), 'marker', {r: 4});
        scene.label(arc.start, 'start');
        scene.label(arc.end, 'end');
        scene.label(arc.middle(), 'middle()');
        scene.value('sweep', arc.sweep);
        scene.value('length', arc.length);
    }
});
ArcStory.storyName = 'Arc';

import type {Meta} from '@storybook/html-vite';
import {Polygon} from '@flatten-js/core';
import {select, story} from '../../src/story';

export default {title: 'Shapes/Face'} satisfies Meta;

const LOOPS: [number, number][][] = [
    [
        [-240, -100],
        [-20, -100],
        [-20, 100],
        [-240, 100]
    ],
    [
        [-180, -50],
        [-180, 50],
        [-80, 50],
        [-80, -50]
    ],
    [
        [60, -80],
        [240, -80],
        [150, 90]
    ]
];

export const FaceStory = story({
    about: 'A face is one closed loop of edges of a polygon. This polygon has three: an outer face, its hole, and a second island. The area of a face is signed.',
    args: {face: '1'},
    argTypes: {face: select(['1', '2', '3'])},
    code: ({face}) =>
        `const polygon = new Polygon(${JSON.stringify(LOOPS)});\nconst face = [...polygon.faces][${Number(face) - 1}];`,
    draw(scene, {face: index}) {
        const polygon = new Polygon(LOOPS);
        const face = [...polygon.faces][Number(index) - 1];
        scene.draw(polygon, 'a', {className: 'area a'});
        scene.draw(face.toPolygon(), 'result', {className: 'result', fill: 'none'});
        scene.value('size', face.size);
        scene.value('signedArea()', face.signedArea());
        scene.value('perimeter', face.perimeter);
        scene.value('polygon.isOuter(face)', polygon.isOuter(face));
    }
});
FaceStory.storyName = 'Face';

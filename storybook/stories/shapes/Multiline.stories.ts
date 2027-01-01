import type {Meta} from '@storybook/html-vite';
import {Arc, Multiline, Point, Ray, Segment, Vector} from '@flatten-js/core';
import {num} from '../../src/scene';
import {degrees, radians, story} from '../../src/story';
import {vertexHandles} from '../../src/vertices';
import type {Vertex} from '../../src/vertices';

export default {title: 'Shapes/Multiline'} satisfies Meta;

export const Segments = story({
    about: 'A chain of segments. Each shape starts where the previous one ends.',
    args: {
        vertices: [
            [-220, -60],
            [-110, 80],
            [0, -40],
            [90, 70],
            [220, 10]
        ] as Vertex[]
    },
    handles: ({vertices}) => vertexHandles(vertices, vertices => ({vertices})),
    code: ({vertices}) =>
        `const points = ${JSON.stringify(vertices)}.map(p => new Point(p));\n` +
        'const multiline = new Multiline(points.slice(1).map((p, i) => new Segment(points[i], p)));',
    draw(scene, {vertices}) {
        const points = vertices.map(p => new Point(p));
        const multiline = new Multiline(points.slice(1).map((p, i) => new Segment(points[i], p)));
        scene.draw(multiline, 'a');
        scene.value('edges', multiline.size);
        scene.value('length', multiline.length);
    }
});

export const WithArcAndRay = story({
    about: 'A multiline can mix segments and arcs, and can start or end with a ray.',
    args: {direction: 0},
    argTypes: {direction: degrees},
    code: ({direction}) =>
        'const multiline = new Multiline([\n' +
        '    new Segment(new Point(-200, -50), new Point(-50, -50)),\n' +
        '    new Arc(new Point(0, -50), 50, Math.PI, 0, false),\n' +
        `    new Ray(new Point(50, -50), new Vector(0, 1).rotate(${num(radians(direction))}))\n` +
        ']);',
    draw(scene, {direction}) {
        const multiline = new Multiline([
            new Segment(new Point(-200, -50), new Point(-50, -50)),
            new Arc(new Point(0, -50), 50, Math.PI, 0, false),
            new Ray(new Point(50, -50), new Vector(0, 1).rotate(radians(direction)))
        ]);
        scene.draw(multiline, 'a');
        // The last ray has no end, so the last vertex is undefined
        for (const vertex of multiline.vertices.slice(0, -1)) scene.draw(vertex, 'marker', {r: 4});
        scene.value('isInfinite', multiline.isInfinite);
        scene.value('length', multiline.length);
    }
});

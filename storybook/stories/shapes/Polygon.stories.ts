import type {Meta} from '@storybook/html-vite';
import {Circle, ORIENTATION, Point, Polygon} from '@flatten-js/core';
import type {Scene} from '../../src/scene';
import {size, story} from '../../src/story';
import {vertexHandles} from '../../src/vertices';
import type {Vertex} from '../../src/vertices';

export default {title: 'Shapes/Polygon'} satisfies Meta;

const OUTER: Vertex[] = [
    [-190, -110],
    [150, -130],
    [210, 40],
    [20, 140],
    [-170, 90]
];

function describe(scene: Scene, polygon: Polygon): void {
    const orientation = Object.entries(ORIENTATION).find(
        ([, value]) => value === polygon.faces.values().next().value?.orientation()
    );
    scene.value('area()', polygon.area());
    scene.value('faces', polygon.faces.size);
    scene.value('edges', polygon.edges.size);
    scene.value('isValid()', polygon.isValid());
    scene.value('orientation of the first face', orientation?.[0] ?? 'none');
}

export const Vertices = story({
    about: 'A polygon from a list of vertices. Drag a vertex over an edge to make it cross itself: `isValid()` becomes false.',
    args: {vertices: OUTER},
    handles: ({vertices}) => vertexHandles(vertices, vertices => ({vertices})),
    code: ({vertices}) => `const polygon = new Polygon(${JSON.stringify(vertices)});`,
    draw(scene, {vertices}) {
        const polygon = new Polygon(vertices);
        scene.draw(polygon, 'a', {className: 'area a'});
        describe(scene, polygon);
    }
});

export const WithHole = story({
    about: 'A hole is a face inside the outer face, wound in the opposite direction. Here the hole is a circle.',
    args: {x: 0, y: 0, r: 60},
    argTypes: {r: size},
    handles: ({x, y}) => [{name: 'Hole', x, y, set: (x, y) => ({x, y})}],
    code: ({x, y, r}) =>
        `const polygon = new Polygon(${JSON.stringify(OUTER)});\n` +
        `polygon.addFace(new Circle(new Point(${x}, ${y}), ${r}));` +
        '\n// A hole must be wound the other way:\n' +
        'const [outer, hole] = polygon.faces;\n' +
        'if (hole.orientation() === outer.orientation()) hole.reverse();',
    draw(scene, {x, y, r}) {
        const polygon = new Polygon(OUTER);
        polygon.addFace(new Circle(new Point(x, y), r));
        const [outer, hole] = polygon.faces;
        if (hole.orientation() === outer.orientation()) hole.reverse();
        scene.draw(polygon, 'a', {className: 'area a'});
        describe(scene, polygon);
    }
});

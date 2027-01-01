import type {Meta} from '@storybook/html-vite';
import {Arc, Point, Polygon, Segment} from '@flatten-js/core';
import {coordinate, story} from '../../src/story';

export default {title: 'Shapes/Edge'} satisfies Meta;

const code = `const polygon = new Polygon([
    new Segment(new Point(-150, -80), new Point(100, -80)),
    new Arc(new Point(100, 0), 80, -Math.PI / 2, Math.PI / 2, true),
    new Segment(new Point(100, 80), new Point(-150, 80)),
    new Segment(new Point(-150, 80), new Point(-150, -80))
]);`;

export const EdgeStory = story({
    about: 'An edge holds a segment or an arc and links to the next and the previous edge of its face. Drag the point along the boundary to find the edge under it.',
    args: {x: 180, y: 0},
    argTypes: {x: coordinate, y: coordinate},
    handles: ({x, y}) => [{name: 'Point', x, y, set: (x, y) => ({x, y})}],
    code: ({x, y}) => `${code}\nconst edge = polygon.findEdgeByPoint(new Point(${x}, ${y}));`,
    draw(scene, {x, y}) {
        const polygon = new Polygon([
            new Segment(new Point(-150, -80), new Point(100, -80)),
            new Arc(new Point(100, 0), 80, -Math.PI / 2, Math.PI / 2, true),
            new Segment(new Point(100, 80), new Point(-150, 80)),
            new Segment(new Point(-150, 80), new Point(-150, -80))
        ]);
        scene.draw(polygon, 'a', {className: 'area a'});
        const edge = polygon.findEdgeByPoint(new Point(x, y));
        if (edge === undefined) {
            scene.value('edge', 'none at this point');
            return;
        }
        scene.draw(edge.shape, 'result');
        scene.label(edge.start, 'start');
        scene.label(edge.end, 'end');
        scene.value('edge.shape.name', edge.shape.name);
        scene.value('edge.length', edge.length);
        scene.value('edge.arc_length', edge.arc_length);
        scene.value('edge.next.shape.name', edge.next!.shape.name);
    }
});
EdgeStory.storyName = 'Edge';

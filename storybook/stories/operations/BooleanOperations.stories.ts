import type {Meta} from '@storybook/html-vite';
import {BooleanOperations, Circle, Point, Polygon} from '@flatten-js/core';
import type {Segment, Arc} from '@flatten-js/core';
import {num} from '../../src/scene';
import {coordinate, degrees, radians, select, story} from '../../src/story';

export default {title: 'Operations/Boolean operations'} satisfies Meta;

type Loop = [number, number][];

// Outer loops are counterclockwise and holes clockwise: both operands must be wound the same way
const LOOPS = {
    square: [
        [-90, -90],
        [90, -90],
        [90, 90],
        [-90, 90]
    ] as Loop,
    star: Array.from({length: 10}, (_, i) => {
        const r = i % 2 === 0 ? 120 : 50;
        const angle = Math.PI / 2 + (i * Math.PI) / 5;
        return [Math.round(r * Math.cos(angle)), Math.round(r * Math.sin(angle))];
    }) as Loop,
    circle: undefined,
    'square with a hole': [
        [
            [-100, -100],
            [100, -100],
            [100, 100],
            [-100, 100]
        ],
        [
            [-50, -50],
            [-50, 50],
            [50, 50],
            [50, -50]
        ]
    ] as Loop[]
};
type Name = keyof typeof LOOPS;
const NAMES = Object.keys(LOOPS) as Name[];

const makePolygon = (name: Name) => new Polygon(LOOPS[name] ?? new Circle(new Point(0, 0), 90));
const polygonCode = (name: Name) =>
    `new Polygon(${LOOPS[name] ? JSON.stringify(LOOPS[name]) : 'new Circle(new Point(0, 0), 90)'})`;

const OPERATIONS = ['unify', 'subtract', 'intersect', 'innerClip', 'outerClip'] as const;
type Operation = (typeof OPERATIONS)[number];

interface Args {
    operation: Operation;
    shapeA: Name;
    ax: number;
    ay: number;
    shapeB: Name;
    bx: number;
    by: number;
    angleB: number;
}

const args: Args = {
    operation: 'unify',
    shapeA: 'square with a hole',
    ax: -60,
    ay: -10,
    shapeB: 'star',
    bx: 70,
    by: 20,
    angleB: 0
};

const argTypes = {
    operation: select(OPERATIONS),
    shapeA: select(NAMES),
    ax: coordinate,
    ay: coordinate,
    shapeB: select(NAMES),
    bx: coordinate,
    by: coordinate,
    angleB: degrees
};

const ABOUT: Record<Operation, string> = {
    unify: 'The union of two polygons.',
    subtract: 'The first polygon without the second.',
    intersect: 'The common part of two polygons.',
    innerClip:
        'The boundary of the intersection: the edges of the first polygon inside the second, and of the second inside the first.',
    outerClip: 'The edges of the first polygon that are outside the second.'
};

const operationStory = (operation: Operation) =>
    story<Args>({
        about: `${ABOUT[operation]} Drag the handle at the centre of a polygon to move it.`,
        args: {...args, operation},
        argTypes,
        handles: ({ax, ay, bx, by}) => [
            {name: 'Polygon A', x: ax, y: ay, set: (ax, ay) => ({ax, ay})},
            {name: 'Polygon B', x: bx, y: by, set: (bx, by) => ({bx, by})}
        ],
        code: ({operation, shapeA, ax, ay, shapeB, bx, by, angleB}) => {
            const rotation = angleB === 0 ? '' : `.rotate(${num(radians(angleB))})`;
            const result =
                operation === 'innerClip' ? '[edgesOfA, edgesOfB]' : operation === 'outerClip' ? 'edges' : 'result';
            return (
                `const a = ${polygonCode(shapeA)}.translate(${ax}, ${ay});\n` +
                `const b = ${polygonCode(shapeB)}${rotation}.translate(${bx}, ${by});\n` +
                `const ${result} = BooleanOperations.${operation}(a, b);`
            );
        },
        draw(scene, {operation, shapeA, ax, ay, shapeB, bx, by, angleB}) {
            const a = makePolygon(shapeA).translate(ax, ay);
            const b = makePolygon(shapeB).rotate(radians(angleB)).translate(bx, by);
            scene.draw(a, 'faint', {className: 'area a'});
            scene.draw(b, 'faint', {className: 'area b'});
            scene.label({x: ax, y: ay}, 'A');
            scene.label({x: bx, y: by}, 'B');
            if (operation === 'innerClip' || operation === 'outerClip') {
                const edges: (Segment | Arc)[] =
                    operation === 'innerClip'
                        ? BooleanOperations.innerClip(a, b).flat()
                        : BooleanOperations.outerClip(a, b);
                for (const edge of edges) scene.draw(edge, 'result');
                scene.value('edges', edges.length);
                return;
            }
            const result = BooleanOperations[operation](a, b);
            if (!result.isEmpty()) scene.draw(result, 'result', {className: 'area result'});
            scene.value('area()', result.area());
            scene.value('faces', result.faces.size);
            scene.value('edges', result.edges.size);
        }
    });

export const Unify = operationStory('unify');
export const Subtract = operationStory('subtract');
export const Intersect = operationStory('intersect');
export const InnerClip = operationStory('innerClip');
export const OuterClip = operationStory('outerClip');

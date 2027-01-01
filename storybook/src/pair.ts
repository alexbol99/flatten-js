import {Point} from '@flatten-js/core';
import type {AnyShape} from '@flatten-js/core';
import type {Scene} from './scene';
import {coordinate, select} from './story';
import type {StoryDefinition} from './story';
import {fillOf, makeShape, shapeCode} from './shapes';
import type {Kind} from './shapes';

/** Shapes that have the method a story calls, and the list of their kinds for the control */
export interface Operands<S extends AnyShape> {
    kinds: readonly Kind[];
    accepts(shape: AnyShape): shape is S;
}

/** Args of the stories about two shapes: a kind and two points for each */
export interface PairArgs {
    shapeA: Kind;
    ax1: number;
    ay1: number;
    ax2: number;
    ay2: number;
    shapeB: Kind;
    bx1: number;
    by1: number;
    bx2: number;
    by2: number;
}

export function pair<S extends AnyShape>(
    {kinds, accepts}: Operands<S>,
    defaults: PairArgs,
    about: string,
    call: string,
    show: (scene: Scene, a: S, b: S) => void
): StoryDefinition<PairArgs> {
    const points = (g: PairArgs) =>
        [new Point(g.ax1, g.ay1), new Point(g.ax2, g.ay2), new Point(g.bx1, g.by1), new Point(g.bx2, g.by2)] as const;
    return {
        about,
        args: defaults,
        argTypes: {
            shapeA: select(kinds),
            shapeB: select(kinds),
            ...Object.fromEntries(
                Object.keys(defaults)
                    .filter(key => !key.startsWith('shape'))
                    .map(key => [key, coordinate])
            )
        },
        handles: g => [
            {name: 'A, first point', x: g.ax1, y: g.ay1, set: (ax1, ay1) => ({ax1, ay1})},
            // A point has no second handle
            ...(g.shapeA === 'point'
                ? []
                : [{name: 'A, second point', x: g.ax2, y: g.ay2, set: (ax2: number, ay2: number) => ({ax2, ay2})}]),
            {name: 'B, first point', x: g.bx1, y: g.by1, set: (bx1, by1) => ({bx1, by1})},
            ...(g.shapeB === 'point'
                ? []
                : [{name: 'B, second point', x: g.bx2, y: g.by2, set: (bx2: number, by2: number) => ({bx2, by2})}])
        ],
        code: g => {
            const [a1, a2, b1, b2] = points(g);
            return `const a = ${shapeCode(g.shapeA, a1, a2)};\nconst b = ${shapeCode(g.shapeB, b1, b2)};\n${call}`;
        },
        draw: (scene, g) => {
            const [a1, a2, b1, b2] = points(g);
            const a = makeShape(g.shapeA, a1, a2);
            const b = makeShape(g.shapeB, b1, b2);
            scene.draw(a, 'a', {className: `${fillOf(g.shapeA)}a`});
            scene.draw(b, 'b', {className: `${fillOf(g.shapeB)}b`});
            scene.label(a1, 'A');
            scene.label(b1, 'B');
            if (!accepts(a) || !accepts(b)) throw new Error(`No story for ${a.name} and ${b.name}`);
            show(scene, a, b);
        }
    };
}

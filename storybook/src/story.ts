import {useArgs} from 'storybook/preview-api';
import type {StoryObj} from '@storybook/html-vite';
import {Scene} from './scene';
import {Stage} from './stage';

/** A point of the picture that can be dragged. set() returns the args to change */
export interface Handle<A> {
    name: string;
    x: number;
    y: number;
    set(x: number, y: number): Partial<A>;
}

export interface StoryDefinition<A> {
    /** What the story shows. `Backquotes` mark code */
    about: string;
    args: A;
    argTypes?: {[K in keyof A]?: object};
    handles?(args: A): Handle<A>[];
    /** The library calls of the story, as the reader would write them */
    code(args: A): string;
    draw(scene: Scene, args: A): void;
}

/** Every story defined so far: scripts/check.mjs runs them without a browser */
export const definitions: StoryDefinition<never>[] = [];

// One stage per canvas: the element must stay the same while a handle is dragged or has the focus
const stages = new WeakMap<Element, {id: string; stage: Stage<never>}>();

/** Makes a Storybook story of a definition. Handles and controls change the same args */
export function story<A extends object>(definition: StoryDefinition<A>): StoryObj<A> {
    definitions.push(definition as unknown as StoryDefinition<never>);
    return {
        args: definition.args,
        argTypes: definition.argTypes as StoryObj<A>['argTypes'],
        parameters: {
            docs: {
                // The stage shows the code, and it follows the handles
                canvas: {sourceState: 'none'}
            }
        },
        render: (args, context) => {
            const [, updateArgs] = useArgs<A>();
            let entry = stages.get(context.canvasElement as Element);
            if (entry?.id !== context.id) {
                entry = {id: context.id, stage: new Stage(definition) as unknown as Stage<never>};
                stages.set(context.canvasElement as Element, entry);
            }
            const stage = entry.stage as unknown as Stage<A>;
            stage.update(args, updateArgs);
            return stage.element;
        }
    };
}

/** Control of a coordinate */
export const coordinate = {control: {type: 'range', min: -300, max: 300, step: 1}};
/** Control of a length */
export const size = {control: {type: 'range', min: 0, max: 300, step: 1}};
/** Control of an angle in degrees */
export const degrees = {control: {type: 'range', min: -360, max: 360, step: 5}};
export const select = (options: readonly string[]) => ({options, control: {type: 'select'}});

export const radians = (angle: number) => (angle * Math.PI) / 180;

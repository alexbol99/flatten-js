import {Box, Multiline, isFlattenError, isLine, isMultiline, isRay} from '@flatten-js/core';
import type {AnyShape, Box as BoxType, PointLike, SVGAttributes} from '@flatten-js/core';

/** The visible part of the plane. The y axis points up, as in the math the library uses */
export const VIEW = new Box(-300, -200, 300, 200);

/** Colour of a shape in the picture, see stage.css */
export type Role = 'a' | 'b' | 'result' | 'faint' | 'marker';

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rounds for display: two decimals, without a trailing ".00" and without "-0" */
export function num(value: number): string {
    return String(Math.round(value * 100) / 100 + 0);
}

export function coords({x, y}: PointLike): string {
    return `(${num(x)}, ${num(y)})`;
}

/** What one run of a story draws: SVG from the svg() methods of the library, labels and values */
export class Scene {
    shapes = '';
    labels = '';
    readonly values: [name: string, value: string][] = [];

    /** Draws a shape with its own svg() method. Infinite shapes are clipped to the view */
    draw(shape: AnyShape | BoxType, role: Role, attrs: SVGAttributes = {}): void {
        const all = {className: role, ...attrs};
        if (isLine(shape) || isRay(shape)) {
            this.shapes += shape.svg(VIEW, all);
        } else if (isMultiline(shape)) {
            this.shapes += (shape as Multiline).svg(VIEW as never, all);
        } else {
            this.shapes += (shape as {svg(attrs: SVGAttributes): string}).svg(all);
        }
    }

    /** Draws a vector as an arrow that starts at a point */
    arrow(from: PointLike, v: PointLike, role: Role): void {
        const length = Math.hypot(v.x, v.y);
        if (length === 0) return;
        const [ux, uy] = [v.x / length, v.y / length];
        const tip = {x: from.x + v.x, y: from.y + v.y};
        const wing = (side: number) => `${tip.x - 11 * ux - side * 5 * uy},${tip.y - 11 * uy + side * 5 * ux}`;
        this.shapes += `<line class="${role}" x1="${from.x}" y1="${from.y}" x2="${tip.x}" y2="${tip.y}" />`;
        this.shapes += `<polygon class="${role} head" points="${tip.x},${tip.y} ${wing(1)} ${wing(-1)}" />`;
    }

    label(at: PointLike, text: string): void {
        this.labels += `<text x="${at.x + 9}" y="${-at.y - 9}">${escapeHtml(text)}</text>`;
    }

    value(name: string, value: string | number | boolean): void {
        this.values.push([name, typeof value === 'number' ? num(value) : String(value)]);
    }
}

/** For the few pairs of shapes where the library returns undefined, against its typings */
export function notSupported(scene: Scene, a: AnyShape, b: AnyShape): void {
    scene.value('result', `undefined, the library does not support ${a.name} with ${b.name}`);
}

/** Name and code of an error, for the values under the picture. Errors of other origin are bugs and go on */
export function describeError(error: unknown): string {
    if (!isFlattenError(error)) throw error;
    return `${error.code}: ${error.message}`;
}

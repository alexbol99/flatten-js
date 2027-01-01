import {Arc, Circle, Line, Multiline, Point, Polygon, Ray, Rect, Segment, Vector} from '@flatten-js/core';
import type {AnyShape} from '@flatten-js/core';
import {num} from './scene';

/** A shape given by two points, so that the same two handles can edit any kind of shape */
export const KINDS = ['point', 'segment', 'line', 'ray', 'circle', 'arc', 'rect', 'polygon', 'multiline'] as const;
export type Kind = (typeof KINDS)[number];

/** The direction of the ray from p through q. Ray and Line take the normal, which is 90 degrees to the left */
const normal = (p: Point, q: Point) => new Vector(p, q).rotate90CCW();

/** Corners of an L-shaped polygon that fills the rectangle between two points, counterclockwise */
function corners(p: Point, q: Point): [number, number][] {
    const [x1, x2] = [Math.min(p.x, q.x), Math.max(p.x, q.x)];
    const [y1, y2] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
    const [xm, ym] = [(x1 + x2) / 2, (y1 + y2) / 2];
    return [
        [x1, y1],
        [x2, y1],
        [x2, ym],
        [xm, ym],
        [xm, y2],
        [x1, y2]
    ];
}

/** Two segments, p to the corner and the corner to q */
function elbow(p: Point, q: Point): Segment[] {
    const corner = new Point(q.x, p.y);
    return [new Segment(p, corner), new Segment(corner, q)].filter(s => !s.isZeroLength());
}

export function makeShape(kind: Kind, p: Point, q: Point): AnyShape {
    switch (kind) {
        case 'point':
            return p;
        case 'segment':
            return new Segment(p, q);
        case 'line':
            return new Line(p, q);
        case 'ray':
            return new Ray(p, normal(p, q));
        case 'circle':
            return new Circle(p, p.distanceTo(q)[0]);
        case 'arc': {
            const start = new Vector(p, q).slope;
            return new Arc(p, p.distanceTo(q)[0], start, start + (3 * Math.PI) / 2, true);
        }
        case 'rect':
            return new Rect(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.abs(q.x - p.x), Math.abs(q.y - p.y));
        case 'polygon':
            return new Polygon(corners(p, q));
        case 'multiline':
            return new Multiline(elbow(p, q));
    }
}

/** The constructor call that makeShape() stands for */
export function shapeCode(kind: Kind, p: Point, q: Point): string {
    const pt = ({x, y}: Point) => `new Point(${num(x)}, ${num(y)})`;
    switch (kind) {
        case 'point':
            return pt(p);
        case 'segment':
            return `new Segment(${pt(p)}, ${pt(q)})`;
        case 'line':
            return `new Line(${pt(p)}, ${pt(q)})`;
        case 'ray': {
            const n = normal(p, q);
            return `new Ray(${pt(p)}, new Vector(${num(n.x)}, ${num(n.y)}))`;
        }
        case 'circle':
            return `new Circle(${pt(p)}, ${num(p.distanceTo(q)[0])})`;
        case 'arc': {
            const start = new Vector(p, q).slope;
            return `new Arc(${pt(p)}, ${num(p.distanceTo(q)[0])}, ${num(start)}, ${num(start + (3 * Math.PI) / 2)}, true)`;
        }
        case 'rect': {
            const {x, y, width, height} = makeShape('rect', p, q) as Rect;
            return `new Rect(${[x, y, width, height].map(num).join(', ')})`;
        }
        case 'polygon':
            return `new Polygon(${JSON.stringify(corners(p, q))})`;
        case 'multiline':
            return `new Multiline([${elbow(p, q)
                .map(s => `new Segment(${pt(s.start)}, ${pt(s.end)})`)
                .join(', ')}])`;
    }
}

/** Kinds that enclose an area and are drawn filled */
export const fillOf = (kind: string) => (['circle', 'rect', 'polygon'].includes(kind) ? 'area ' : '');

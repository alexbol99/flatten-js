/**
 * Benchmark cases (milestone P1.4 of the 2.0 plan).
 *
 * Every case uses only the public named exports, so the same file can measure
 * 1.7.1 from npm, the current build in dist/, and the 2.0 port.
 *
 * Case names are the keys of the baseline file. Rename a case only together with
 * the baseline, or the comparison loses it.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.resolve(HERE, '../test/golden/fixtures');

/**
 * Speed profiles. Slow cases (tens to hundreds of milliseconds per call) get a
 * small minimum iteration count so that one run stays well under a minute.
 */
export const PROFILES = {
    fast: {time: 500, iterations: 64, warmupTime: 100, warmupIterations: 16},
    slow: {time: 500, iterations: 10, warmupTime: 0, warmupIterations: 2}
};

function readWkt(lib, name) {
    return lib.parseWKT(fs.readFileSync(path.join(FIXTURES, 'large', `${name}.wkt`), 'utf8'));
}

/** Build the small shapes of test/golden/fixtures/classes.json with explicit constructors. */
function classShapes(lib) {
    const {Point, Vector, Segment, Arc, Circle, Line, Ray, Box, Multiline, Polygon} = lib;
    const pt = j => new Point(j.x, j.y);
    const vec = j => new Vector(j.x, j.y);
    const edge = j => {
        switch (j.name) {
            case 'segment':
                return new Segment(pt(j.ps), pt(j.pe));
            case 'arc':
                return new Arc(pt(j.pc), j.r, j.startAngle, j.endAngle, j.counterClockwise);
            default:
                throw new Error(`bench: unsupported edge "${j.name}"`);
        }
    };
    const build = (type, j) => {
        switch (type) {
            case 'point':
                return pt(j);
            case 'vector':
                return vec(j);
            case 'segment':
            case 'arc':
                return edge(Object.assign({name: type}, j));
            case 'circle':
                return new Circle(pt(j.pc), j.r);
            case 'line':
                return new Line(pt(j.pt), vec(j.norm));
            case 'ray':
                return new Ray(pt(j.pt), vec(j.norm));
            case 'box':
                // 2.0 splits the 1.x Box shape into Box (bounding box) and Rect (shape): measure the shape
                return lib.Rect
                    ? new lib.Rect(new Box(j.xmin, j.ymin, j.xmax, j.ymax))
                    : new Box(j.xmin, j.ymin, j.xmax, j.ymax);
            case 'multiline':
                return new Multiline(j.map(edge));
            case 'polygon': {
                const polygon = new Polygon();
                for (const face of j) polygon.addFace(face.map(edge));
                return polygon;
            }
            default:
                throw new Error(`bench: unsupported type "${type}"`);
        }
    };
    const fixture = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'classes.json'), 'utf8'));
    const shapes = {};
    for (const s of fixture.shapes) shapes[s.id] = build(s.type, s.json);
    return shapes;
}

/** Points on a circle, for constructor cases. */
function ring(lib, n, r = 1000) {
    const pts = [];
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        pts.push(new lib.Point(r * Math.cos(a), r * Math.sin(a)));
    }
    return pts;
}

/** Deterministic pseudo-random numbers (mulberry32), so every run builds the same set. */
function rng(seed) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Mixed pairs for distanceTo and relate. Every pair is supported by 1.7.1 in this order.
const DISTANCE_PAIRS = [
    ['point', 'segment'],
    ['point', 'arc'],
    ['point', 'circle'],
    ['point', 'polygon'],
    ['segment', 'arc'],
    ['segment', 'circle'],
    ['segment', 'polygon'],
    ['arc', 'circle'],
    ['arc', 'polygon-arc'],
    ['circle', 'polygon'],
    ['line', 'circle'],
    ['line', 'polygon'],
    ['polygon', 'polygon-arc']
];
const RELATE_PAIRS = [
    ['line', 'circle'],
    ['line', 'box'],
    ['line', 'polygon'],
    ['segment', 'arc'],
    ['segment', 'polygon'],
    ['arc', 'polygon-arc'],
    ['circle', 'box'],
    ['circle', 'polygon'],
    ['box', 'polygon'],
    ['polygon', 'polygon-arc']
];

/**
 * @returns {{name: string, profile: 'fast'|'slow', fn: Function}[]}
 */
export function buildCases(lib) {
    const {Point, Segment, Arc, Polygon, Box, PlanarSet, BooleanOperations, Relations} = lib;
    const cases = [];
    const add = (name, profile, fn) => cases.push({name, profile, fn});

    // Boolean operations and intersections on the large star polygons (test/golden/fixtures/large).
    // Boolean ops run at 1k edges only: 1.7.1 needs about 20 s per op at 10k edges.
    const large = {};
    for (const k of ['1k', '10k', '50k']) large[k] = [readWkt(lib, `a-${k}`), readWkt(lib, `b-${k}`)];
    const [a1, b1] = large['1k'];
    add('boolean.unify 1k', 'slow', () => BooleanOperations.unify(a1, b1));
    add('boolean.subtract 1k', 'slow', () => BooleanOperations.subtract(a1, b1));
    add('boolean.intersect 1k', 'slow', () => BooleanOperations.intersect(a1, b1));
    for (const k of ['1k', '10k', '50k']) {
        const [a, b] = large[k];
        add(`polygon.intersect ${k}`, k === '1k' ? 'fast' : 'slow', () => a.intersect(b));
    }
    add('polygon.distanceTo 1k', 'slow', () => a1.distanceTo(b1));
    add('relate polygon 1k', 'slow', () => Relations.relate(a1, b1));

    // distanceTo and relate on small mixed shapes. One call of the case runs every pair once.
    const s = classShapes(lib);
    const dPairs = DISTANCE_PAIRS.map(([x, y]) => [s[x], s[y]]);
    const rPairs = RELATE_PAIRS.map(([x, y]) => [s[x], s[y]]);
    add(`distanceTo mixed (${dPairs.length} pairs)`, 'fast', () => {
        let sum = 0;
        for (const [x, y] of dPairs) sum += x.distanceTo(y)[0];
        return sum;
    });
    add(`relate mixed (${rPairs.length} pairs)`, 'fast', () => {
        const out = [];
        for (const [x, y] of rPairs) out.push(Relations.relate(x, y));
        return out;
    });

    // Constructor cost.
    const pts = ring(lib, 1000);
    add('new Point x1000', 'fast', () => {
        const out = new Array(1000);
        for (let i = 0; i < 1000; i++) out[i] = new Point(i, -i);
        return out;
    });
    add('new Segment x1000', 'fast', () => {
        const out = new Array(1000);
        for (let i = 0; i < 1000; i++) out[i] = new Segment(pts[i], pts[(i + 1) % 1000]);
        return out;
    });
    add('new Arc x1000', 'fast', () => {
        const out = new Array(1000);
        for (let i = 0; i < 1000; i++) out[i] = new Arc(pts[i], 10, 0, Math.PI, true);
        return out;
    });
    add('new Polygon from 1k points', 'fast', () => new Polygon(pts));

    // PlanarSet search: 10k random short segments in a 1000 x 1000 square.
    const rand = rng(42);
    const set = new PlanarSet();
    for (let i = 0; i < 10000; i++) {
        const x = rand() * 1000,
            y = rand() * 1000;
        set.add(new Segment(new Point(x, y), new Point(x + rand() * 10, y + rand() * 10)));
    }
    const boxes = [];
    for (let i = 0; i < 100; i++) {
        const x = rand() * 950,
            y = rand() * 950;
        boxes.push(new Box(x, y, x + 50, y + 50));
    }
    add('PlanarSet.search 10k x100 boxes', 'fast', () => {
        let n = 0;
        for (const box of boxes) n += set.search(box).length;
        return n;
    });

    return cases;
}

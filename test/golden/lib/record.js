/**
 * Golden snapshot recorder (milestone P1.1 of the 2.0 plan).
 *
 * computeSnapshot(fixture) runs every recorded operation on the fixture's shapes and
 * returns a plain JSON-safe object. scripts/golden/record.js writes it to
 * test/golden/snapshots/<fixture>.json; the golden runner (P1.2) recomputes it
 * and compares exactly.
 *
 * Conventions in a snapshot:
 * - a thrown error is stored as {"$error": message, "type": error name}
 * - undefined is stored as {"$undefined": true}; NaN and ±Infinity as {"$number": "NaN"} etc.
 * - Polygon, Multiline and Face are stored as {"type", "json"} because their toJSON() is a bare array
 * - point lists from intersect() have no meaningful order in 1.x, so they are stored
 *   sorted by x, then y, inside {"order": "sorted", "value": [...]}
 * - a result whose JSON is longer than DIGEST_THRESHOLD characters is stored as
 *   {"$digest": "sha256:…", "chars": n, "summary": {...}}
 */
import crypto from 'crypto';
import {
    Point,
    Vector,
    Segment,
    Arc,
    Circle,
    Line,
    Ray,
    Box,
    Multiline,
    Polygon,
    Face,
    Edge,
    Matrix,
    BooleanOperations,
    Relations,
    ray_shoot
} from '../../../index';
import {buildShape, loadMatrices} from './corpus';

export const DIGEST_THRESHOLD = 20000;

export const UNARY_OPS = ['toJSON', 'svg', 'area', 'transform', 'contains', 'ray_shoot', 'split'];
export const BINARY_OPS = ['intersect', 'distanceTo', 'relate', 'predicates', 'boolean'];
export const PREDICATES = ['equal', 'intersect', 'touch', 'disjoint', 'inside', 'covered', 'contain', 'cover'];
export const BOOLEAN_OPS = ['unify', 'subtract', 'intersect', 'innerClip', 'outerClip'];
const DE9IM_CELLS = ['I2I', 'I2B', 'I2E', 'B2I', 'B2B', 'B2E', 'E2I', 'E2B', 'E2E'];

const PLAIN_SHAPES = [Point, Vector, Segment, Arc, Circle, Line, Ray, Box];

function typeName(obj) {
    if (obj instanceof Polygon) return 'polygon';
    if (obj instanceof Multiline) return 'multiline';
    if (obj instanceof Face) return 'face';
    return obj.constructor && obj.constructor.name;
}

/** Convert any library result to a JSON-safe value. */
export function ser(v) {
    if (v === undefined) return {$undefined: true};
    if (v === null) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : {$number: String(v)};
    if (typeof v === 'boolean' || typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(ser);
    if (v instanceof Set) return [...v].map(ser);
    if (PLAIN_SHAPES.some(C => v instanceof C)) return JSON.parse(JSON.stringify(v));
    if (v instanceof Polygon || v instanceof Multiline || v instanceof Face) {
        return {type: typeName(v), json: JSON.parse(JSON.stringify(v))};
    }
    if (v instanceof Edge) return ser(v.shape);
    if (v instanceof Matrix) return {name: 'matrix', abcdtxty: [v.a, v.b, v.c, v.d, v.tx, v.ty]};
    if (typeof v === 'object' && 'I2I' in v && 'E2E' in v) {
        const out = {};
        for (const cell of DE9IM_CELLS) out[cell] = ser(v[cell]);
        return out;
    }
    if (typeof v === 'object') {
        const out = {};
        for (const k of Object.keys(v)) out[k] = ser(v[k]);
        return out;
    }
    throw new Error(`golden: cannot serialize ${typeof v}`);
}

function summary(raw) {
    if (raw instanceof Polygon) return {faces: raw.faces.size, edges: raw.edges.size, area: ser(raw.area())};
    if (raw instanceof Multiline) return {edges: raw.edges.size};
    if (Array.isArray(raw)) return {length: raw.length};
    return {};
}

/** Serialize an operation result, replacing it by a digest when it is too long to diff usefully. */
export function record(raw) {
    const value = ser(raw);
    const json = JSON.stringify(value);
    if (json.length <= DIGEST_THRESHOLD) return value;
    return {
        $digest: 'sha256:' + crypto.createHash('sha256').update(json).digest('hex'),
        chars: json.length,
        summary: summary(raw)
    };
}

function attempt(fn) {
    try {
        return fn();
    } catch (e) {
        // type tells library errors (Error) from crashes inside the library (TypeError, RangeError).
        // A crash message is engine/transpiler wording; the runner should compare its type only.
        return {$error: e && e.message !== undefined ? String(e.message) : String(e), type: (e && e.name) || typeof e};
    }
}

/** Point sets from intersect(): order carries no meaning in 1.x, store a sorted copy. */
function sortedPoints(points) {
    if (!Array.isArray(points)) return record(points);
    const sorted = [...points].sort((p1, p2) => p1.x - p2.x || p1.y - p2.y);
    return {order: 'sorted', value: record(sorted)};
}

export const probeKey = p => `${p.x},${p.y}`;

function splitPoints(shape, probes) {
    const candidates = [];
    if (typeof shape.middle === 'function') candidates.push(shape.middle());
    if (shape instanceof Multiline) {
        for (const edge of shape) candidates.push(edge.middle(), edge.start);
    }
    for (const key of ['start', 'end']) {
        const p = attempt(() => shape[key]);
        if (p instanceof Point) candidates.push(p);
    }
    for (const p of probes) {
        if (typeof shape.contains === 'function' && attempt(() => shape.contains(p)) === true) candidates.push(p);
    }
    const seen = new Set();
    return candidates.filter(p => {
        const k = probeKey(p);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

export function recordUnary(spec, probes, matrices) {
    const ops = spec.unaryOps || UNARY_OPS;
    const base = buildShape(spec);
    const out = {};
    for (const op of ops) {
        switch (op) {
            case 'toJSON':
                out.toJSON = attempt(() => record(buildShape(spec)));
                break;
            case 'svg':
                if (typeof base.svg === 'function') out.svg = attempt(() => record(buildShape(spec).svg()));
                break;
            case 'area':
                if (typeof base.area === 'function') out.area = attempt(() => record(buildShape(spec).area()));
                break;
            case 'transform':
                if (typeof base.transform === 'function') {
                    out.transform = {};
                    for (const {id, matrix} of matrices) {
                        out.transform[id] = attempt(() => record(buildShape(spec).transform(matrix.clone())));
                    }
                }
                break;
            case 'contains':
                if (typeof base.contains === 'function' && probes.length > 0) {
                    out.contains = {};
                    for (const p of probes)
                        out.contains[probeKey(p)] = attempt(() => record(buildShape(spec).contains(p.clone())));
                }
                break;
            case 'ray_shoot':
                if (base instanceof Polygon && probes.length > 0) {
                    out.ray_shoot = {};
                    for (const p of probes)
                        out.ray_shoot[probeKey(p)] = attempt(() => record(ray_shoot(buildShape(spec), p.clone())));
                }
                break;
            case 'split':
                if (typeof base.split === 'function') {
                    out.split = splitPoints(base, probes).map(p => ({
                        at: ser(p),
                        result: attempt(() => record(buildShape(spec).split(p.clone())))
                    }));
                }
                break;
            default:
                throw new Error(`golden: unknown unary op "${op}"`);
        }
    }
    return out;
}

export function recordBinary(specA, specB, ops) {
    const a = () => buildShape(specA);
    const b = () => buildShape(specB);
    const out = {};
    for (const op of ops) {
        switch (op) {
            case 'intersect':
                if (typeof a().intersect === 'function')
                    out.intersect = attempt(() => sortedPoints(a().intersect(b())));
                break;
            case 'distanceTo':
                if (typeof a().distanceTo === 'function') out.distanceTo = attempt(() => record(a().distanceTo(b())));
                break;
            case 'relate':
                out.relate = attempt(() => record(Relations.relate(a(), b())));
                break;
            case 'predicates':
                out.predicates = {};
                for (const p of PREDICATES) out.predicates[p] = attempt(() => record(Relations[p](a(), b())));
                break;
            case 'boolean':
                if (a() instanceof Polygon && b() instanceof Polygon) {
                    out.boolean = {};
                    for (const p of BOOLEAN_OPS) out.boolean[p] = attempt(() => record(BooleanOperations[p](a(), b())));
                }
                break;
            default:
                throw new Error(`golden: unknown binary op "${op}"`);
        }
    }
    return out;
}

/**
 * The recorded items of a loaded fixture (see corpus.loadFixture), in snapshot order, without
 * running them: [{section: 'unary'|'binary', key, group?, run(matrices) -> result}].
 * The golden runner replays items one by one; computeSnapshot runs them all.
 */
export function listItems(fixture) {
    const items = [];
    for (const [id, spec] of fixture.shapes) {
        items.push({section: 'unary', key: id, run: matrices => recordUnary(spec, fixture.probes, matrices)});
    }
    for (const group of fixture.groups) {
        const ops = group.ops || BINARY_OPS;
        for (let i = 0; i < group.ids.length; i++) {
            for (let j = 0; j < group.ids.length; j++) {
                if (i === j && group.self !== true) continue;
                if (group.ordered === false && j < i) continue;
                const idA = group.ids[i],
                    idB = group.ids[j];
                items.push({
                    section: 'binary',
                    key: `${idA}|${idB}`,
                    group,
                    run: () => recordBinary(fixture.shapes.get(idA), fixture.shapes.get(idB), ops)
                });
            }
        }
    }
    return items;
}

/**
 * Compute the snapshot object for a loaded fixture (see corpus.loadFixture).
 * @param fixture
 * @param {{log?: function(string): void, version?: string}} options
 */
export function computeSnapshot(fixture, options = {}) {
    const log = options.log || (() => {});
    const matrices = loadMatrices();
    const snapshot = {
        fixture: fixture.name,
        recordedWith: options.version,
        conventions: 'See test/golden/README.md and test/golden/lib/record.js',
        unary: {},
        binary: {}
    };
    for (const item of listItems(fixture)) {
        log(`${item.section} ${item.key.replace('|', ' | ')}`);
        snapshot[item.section][item.key] = item.run(matrices);
    }
    return snapshot;
}

/**
 * Stringify a snapshot: indented down to `depth` levels (fixture / section / shape or pair /
 * operation / sub-key), one line per value below that, so a diff shows which result changed
 * without one line per coordinate.
 */
export function formatSnapshot(obj, depth = 4) {
    const fmt = (v, level, indent) => {
        if (level >= depth || v === null || typeof v !== 'object' || Object.keys(v).length === 0) {
            return JSON.stringify(v);
        }
        const pad = ' '.repeat(indent + 1);
        if (Array.isArray(v)) {
            return (
                '[\n' + v.map(x => pad + fmt(x, level + 1, indent + 1)).join(',\n') + '\n' + ' '.repeat(indent) + ']'
            );
        }
        return (
            '{\n' +
            Object.keys(v)
                .map(k => pad + JSON.stringify(k) + ': ' + fmt(v[k], level + 1, indent + 1))
                .join(',\n') +
            '\n' +
            ' '.repeat(indent) +
            '}'
        );
    };
    return fmt(obj, 0, 0) + '\n';
}

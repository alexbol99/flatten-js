/**
 * Golden corpus loader (milestone P1.1 of the 2.0 plan).
 *
 * Fixtures under test/golden/fixtures are plain data: shapes as JSON (the form
 * toJSON() emits in 1.7.1) or as WKT. This module turns them into library objects.
 * It builds every shape through explicit constructors, never through JSON-accepting
 * constructor overloads, so the fixtures stay readable by any later version.
 */
import fs from 'fs';
import path from 'path';
import Flatten, {
    Point,
    Vector,
    Segment,
    Arc,
    Circle,
    Line,
    Ray,
    Multiline,
    Polygon,
    Matrix,
    parseWKT
} from '../../../src/compat/index';

export const GOLDEN_DIR = path.resolve(__dirname, '..');
export const FIXTURES_DIR = path.join(GOLDEN_DIR, 'fixtures');
export const SNAPSHOTS_DIR = path.join(GOLDEN_DIR, 'snapshots');

/** Names of fixture files (without extension) that hold shape sets, in recording order. */
export function listFixtures() {
    return fs
        .readdirSync(FIXTURES_DIR)
        .filter(f => f.endsWith('.json') && !f.startsWith('_'))
        .map(f => f.slice(0, -'.json'.length))
        .sort();
}

const pt = j => new Point(j.x, j.y);
const vec = j => new Vector(j.x, j.y);

function edgeShapeFromJSON(j) {
    switch (j.name) {
        case 'segment':
            return new Segment(pt(j.ps), pt(j.pe));
        case 'arc':
            return new Arc(pt(j.pc), j.r, j.startAngle, j.endAngle, j.counterClockwise);
        case 'ray':
            return new Ray(pt(j.pt), vec(j.norm));
        case 'line':
            return new Line(pt(j.pt), vec(j.norm));
        default:
            throw new Error(`golden: unsupported edge shape "${j.name}"`);
    }
}

/** Build a shape from its 1.7.1 toJSON() form. `type` is needed because arrays carry no name. */
export function shapeFromJSON(type, j) {
    switch (type) {
        case 'point':
            return pt(j);
        case 'vector':
            return vec(j);
        case 'segment':
        case 'arc':
        case 'ray':
        case 'line':
            return edgeShapeFromJSON(Object.assign({name: type}, j));
        case 'circle':
            return new Circle(pt(j.pc), j.r);
        case 'box':
            // The corpus records 1.7.1, where Box was a shape. In 2.0 that Box is kept as the compat
            // Flatten.Box; the named Box export is a plain bounding box (ADR 0001, section 6).
            return new Flatten.Box(j.xmin, j.ymin, j.xmax, j.ymax);
        case 'multiline':
            return new Multiline(j.map(edgeShapeFromJSON));
        case 'polygon': {
            const polygon = new Polygon();
            for (const face of j) polygon.addFace(face.map(edgeShapeFromJSON));
            return polygon;
        }
        default:
            throw new Error(`golden: unsupported shape type "${type}"`);
    }
}

const wktCache = new Map();

function readWktFile(rel) {
    if (!wktCache.has(rel)) {
        wktCache.set(rel, fs.readFileSync(path.join(FIXTURES_DIR, rel), 'utf8'));
    }
    return wktCache.get(rel);
}

/** Build a fresh instance of the shape a fixture entry describes. */
export function buildShape(spec) {
    if (spec.json !== undefined) return shapeFromJSON(spec.type, spec.json);
    if (spec.wkt !== undefined) return parseWKT(spec.wkt);
    if (spec.wktFile !== undefined) return parseWKT(readWktFile(spec.wktFile));
    throw new Error(`golden: shape "${spec.id}" has no json, wkt or wktFile`);
}

/** Shared affine matrices applied by the transform operation, as [a, b, c, d, tx, ty]. */
export function loadMatrices() {
    const data = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, '_matrices.json'), 'utf8'));
    return data.matrices.map(m => ({id: m.id, matrix: new Matrix(...m.abcdtxty)}));
}

/**
 * Load a fixture file. Returns the raw data plus:
 * - shapes: Map id -> spec (call buildShape(spec) for a fresh instance per operation)
 * - groups: [{ids, ops}] where every ordered pair inside a group is recorded
 * - probes: Point[] used by contains, ray_shoot and split
 */
export function loadFixture(name) {
    const data = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, `${name}.json`), 'utf8'));
    const shapes = new Map();
    for (const spec of data.shapes) {
        if (shapes.has(spec.id)) throw new Error(`golden: duplicate shape id "${spec.id}" in ${name}`);
        shapes.set(spec.id, spec);
    }
    const groups = (data.groups || [{ids: data.shapes.filter(s => s.pairs !== false).map(s => s.id)}]).map(g =>
        Array.isArray(g) ? {ids: g} : g
    );
    for (const g of groups) {
        for (const id of g.ids) {
            if (!shapes.has(id)) throw new Error(`golden: group refers to unknown shape "${id}" in ${name}`);
        }
    }
    const probes = (data.probes || []).map(([x, y]) => new Point(x, y));
    return {name, data, shapes, groups, probes};
}

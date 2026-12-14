/**
 * Micro cases for the same-process A/B comparison (bench/ab.mjs), milestone P3.15.
 *
 * They cover the public API more widely than the CI suite in cases.mjs (single-shape methods,
 * Matrix, Multiline, polygons with arcs, PlanarSet updates) and are meant for local decisions
 * only: they have no recorded baseline. Every case uses only the public named exports, so the
 * same file measures 1.7.1 and 2.0.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test/golden/fixtures');

/**
 * @returns {{name: string, profile: 'fast'|'slow', fn: Function}[]}
 */
export function buildMicroCases(lib) {
    const {Point, Vector, Segment, Arc, Circle, Line, Box, Polygon, Matrix, Multiline} = lib;
    const {PlanarSet, BooleanOperations, Relations, parseWKT} = lib;
    const cases = [];
    const add = (name, fn) => cases.push({name, profile: 'fast', fn});
    // 1.x Box is a shape, 2.0 splits it into Box and Rect: measure the shape
    const rect = (xmin, ymin, xmax, ymax) =>
        lib.Rect ? new lib.Rect(new Box(xmin, ymin, xmax, ymax)) : new Box(xmin, ymin, xmax, ymax);

    const pts = [];
    for (let i = 0; i < 1000; i++) {
        const a = (2 * Math.PI * i) / 1000;
        pts.push(new Point(100 * Math.cos(a), 100 * Math.sin(a)));
    }
    const segs = pts.map((p, i) => new Segment(p, pts[(i + 1) % 1000]));
    const arcs = pts.map(p => new Arc(p, 5, 0, 2, true));
    const v = new Vector(1, 2);
    const m = new Matrix().translate(3, 4).rotate(0.3).scale(2, 2);
    const circle = new Circle(new Point(0, 0), 50);
    const line = new Line(new Point(0, 0), new Vector(1, 1));
    const box = rect(-20, -20, 20, 20);
    const ml = new Multiline(segs.slice(0, 200));
    const wkt = fs.readFileSync(path.join(FIXTURES, 'large', 'a-1k.wkt'), 'utf8');
    const big = parseWKT(wkt);
    const sq1 = new Polygon([new Point(0, 0), new Point(10, 0), new Point(10, 10), new Point(0, 10)]);
    const sq2 = new Polygon([new Point(5, 5), new Point(15, 5), new Point(15, 15), new Point(5, 15)]);

    // Single shapes
    add('point ops x1000', () => {
        let s = 0;
        for (const p of pts) {
            const q = p.translate(1, 2).rotate(0.1).scale(2, 2);
            s += q.x + p.distanceTo(q)[0] + (p.equalTo(q) ? 1 : 0) + (p.leftTo(line) ? 1 : 0);
        }
        return s;
    });
    add('point.on x5000', () => {
        let s = 0;
        for (const p of pts) for (let i = 0; i < 5; i++) s += p.on(i % 2 ? segs[i] : arcs[i]) ? 1 : 0;
        return s;
    });
    add('vector ops x1000', () => {
        let s = 0;
        for (const p of pts) {
            const w = new Vector(p.x, p.y);
            s += w.add(v).multiply(2).normalize().dot(v) + w.cross(v) + w.length + w.angleTo(v);
        }
        return s;
    });
    add('matrix rotate x1000', () => {
        let s = 0;
        for (let i = 0; i < 1000; i++) s += m.rotate(i, 1, 2).tx;
        return s;
    });
    add('matrix chain x1000', () => {
        let s = 0;
        for (let i = 0; i < 1000; i++) s += new Matrix().translate(i, 1).rotate(0.1).scale(2, 3).multiply(m).a;
        return s;
    });
    add('segment ops x1000', () => {
        let s = 0;
        for (const g of segs) {
            s += g.length + g.slope + g.middle().x + g.box.xmin + g.pointAtLength(0.5).x;
            s += g.split(g.middle()).length + g.reverse().start.x + g.translate(1, 1).end.x;
        }
        return s;
    });
    add('arc ops x1000', () => {
        let s = 0;
        for (const a of arcs) s += a.length + a.sweep + a.box.xmax + a.middle().x + a.breakToFunctional().length;
        return s;
    });
    add('shape.rotate x1000', () => {
        let s = 0;
        for (let i = 0; i < 1000; i++) s += segs[i].rotate(0.3, pts[0]).start.x + arcs[i].rotate(0.3).end.x;
        return s;
    });
    add('shape.intersect x1000', () => {
        let s = 0;
        for (let i = 0; i < 1000; i++) {
            const g = segs[i];
            s += g.intersect(segs[(i + 500) % 1000]).length + arcs[i].intersect(g).length;
            s += g.intersect(circle).length + g.intersect(line).length + g.intersect(box).length;
        }
        return s;
    });
    add('shape.distanceTo x1000', () => {
        let s = 0;
        for (let i = 0; i < 1000; i++) {
            const p = pts[i];
            s += segs[i].distanceTo(segs[(i + 500) % 1000])[0] + p.distanceTo(circle)[0] + p.distanceTo(line)[0];
            s += arcs[i].distanceTo(p)[0] + circle.distanceTo(segs[i])[0];
        }
        return s;
    });
    add('box ops x1000', () => {
        let s = 0;
        for (const g of segs) {
            const b = g.box;
            s += b.merge(segs[0].box).xmax + (b.intersect(segs[1].box) ? 1 : 0) + (b.less_than(segs[2].box) ? 1 : 0);
        }
        return s;
    });

    // Multiline
    add('new Multiline from 200 segments', () => new Multiline(segs.slice(0, 200)).size);
    add('multiline translate/rotate', () => ml.translate(new Vector(1, 1)).size + ml.rotate(0.1).size);

    // Polygons
    add('polygon.contains point x100 (1k)', () => {
        let s = 0;
        for (let i = 0; i < 100; i++) s += big.contains(new Point(i * 3 - 150, i * 2 - 100)) ? 1 : 0;
        return s;
    });
    add('polygon transform/clone/reverse 1k', () => big.rotate(0.2).transform(m).clone().reverse().edges.size);
    add('polygon.isValid 1k', () => big.isValid());
    add(
        'polygon.cut by line 1k',
        () => big.cut(new Multiline([new Segment(new Point(-1000, 1), new Point(1000, 1))])).length
    );
    add('boolean small x100', () => {
        let s = 0;
        for (let i = 0; i < 100; i++) s += BooleanOperations.unify(sq1, sq2).edges.size;
        return s;
    });
    add('relate small x100', () => {
        let s = 0;
        for (let i = 0; i < 100; i++) s += Relations.intersect(sq1, sq2) ? 1 : 0;
        return s;
    });
    add('parseWKT 1k', () => parseWKT(wkt).edges.size);

    // Polygon with 100 arcs and 100 segments
    const arcEdges = pts
        .filter((p, i) => i % 5 === 0)
        .map((p, i, ring) => {
            const q = ring[(i + 1) % ring.length];
            if (i % 2) return new Segment(p, q);
            const c = new Point((p.x + q.x) / 2, (p.y + q.y) / 2);
            const start = Math.atan2(p.y - c.y, p.x - c.x);
            const end = Math.atan2(q.y - c.y, q.x - c.x);
            return new Arc(c, new Vector(p, q).length / 2, start, end, true);
        });
    const pa = new Polygon();
    pa.addFace(arcEdges);
    const pb = pa.translate(new Vector(30, 10));
    add('arc polygon: build', () => {
        const p = new Polygon();
        p.addFace(arcEdges);
        return p.edges.size;
    });
    add('arc polygon: unify', () => BooleanOperations.unify(pa, pb).edges.size);
    add('arc polygon: intersect', () => pa.intersect(pb).length);
    add('arc polygon: relate', () => Relations.relate(pa, pb));
    add('arc polygon: area', () => pa.area());

    // PlanarSet updates
    add('PlanarSet add/delete 1k', () => {
        const set = new PlanarSet();
        const shapes = [];
        for (let i = 0; i < 1000; i++) {
            const g = new Segment(new Point(i % 37, i % 91), new Point((i % 37) + 3, (i % 91) + 2));
            set.add(g);
            shapes.push(g);
        }
        for (const g of shapes) set.delete(g);
        return set.size;
    });

    return cases;
}

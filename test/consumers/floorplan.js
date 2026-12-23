/**
 * Compat tests for a large private consumer (a floor-plan editor app and two geometry
 * libraries built on flatten-js). Each test pins 1.x behaviour it relies on, from a
 * usage audit on 2026-12-10. Only flatten-js calls with literal data.
 */
'use strict';

import {expect} from 'chai';
import {
    Arc,
    Box,
    BooleanOperations,
    Edge,
    Errors,
    Face,
    Line,
    Matrix,
    Multiline,
    ORIENTATION,
    PlanarSet,
    Point,
    Polygon,
    Ray,
    Relations,
    Segment,
    Vector,
    parseWKT
} from '../../index';

const square = (x0, y0, x1, y1) => [new Point(x0, y0), new Point(x1, y0), new Point(x1, y1), new Point(x0, y1)];
const faceAreas = polygon => [...polygon.faces].map(face => Math.abs(face.area()));

describe('private floor-plan consumer', () => {
    it('main entry keeps every named export the consumers import', () => {
        const used = {
            Arc,
            Box,
            Edge,
            Face,
            Line,
            Matrix,
            Multiline,
            PlanarSet,
            Point,
            Polygon,
            Ray,
            Segment,
            Vector,
            parseWKT
        };
        for (const [name, value] of Object.entries(used)) expect(value, name).to.be.a('function');
        expect(BooleanOperations.subtract).to.be.a('function');
        expect(BooleanOperations.intersect).to.be.a('function');
        expect(BooleanOperations.unify).to.be.a('function');
        expect(Relations.relate).to.be.a('function');
        expect(ORIENTATION).to.include({CCW: -1, CW: 1});
    });

    it('subtract keeps a CCW outer ring and a CW hole apart, then splits into islands', () => {
        const plate = new Polygon();
        plate.addFace(square(0, 0, 10, 10));
        const cut = BooleanOperations.subtract(plate, new Polygon(new Box(4, -1, 6, 11)));
        const islands = cut.splitToIslands();
        expect(islands).to.have.length(2);
        expect(cut.area()).to.be.closeTo(80, 1e-9);
        for (const island of islands) expect(island.faces.size).to.equal(1);
    });

    it('intersect of two overlapping boxes is one face of the overlap area', () => {
        const overlap = BooleanOperations.intersect(
            new Polygon(new Box(0, 0, 10, 10)),
            new Polygon(new Box(5, 5, 15, 15))
        );
        expect(overlap.faces.size).to.equal(1);
        expect(overlap.area()).to.be.closeTo(25, 1e-9);
    });

    it('unify of two touching rects keeps a single face', () => {
        const united = BooleanOperations.unify(new Polygon(new Box(0, 0, 10, 10)), new Polygon(new Box(10, 0, 20, 10)));
        expect(united.faces.size).to.equal(1);
        expect(united.area()).to.be.closeTo(200, 1e-9);
    });

    it('new Polygon(rings) keeps faces in insertion order, outer first', () => {
        const polygon = new Polygon([square(0, 0, 10, 10), square(2, 2, 4, 4).reverse()]);
        expect(faceAreas(polygon)).to.deep.equal([100, 4]);
        expect(polygon.area()).to.be.closeTo(96, 1e-9);
        const [outer, hole] = [...polygon.faces];
        expect(outer).to.be.instanceOf(Face);
        expect(outer.orientation()).to.not.equal(hole.orientation());
    });

    it('a hole wound opposite its outer ring is excluded by contains, the boundary is included', () => {
        const polygon = new Polygon();
        polygon.addFace(square(0, 0, 10, 10));
        polygon.addFace(square(2, 2, 4, 4).reverse());
        expect(polygon.contains(new Point(3, 3))).to.equal(false);
        expect(polygon.contains(new Point(10, 5))).to.equal(true);
        expect(polygon.contains(new Point(7, 7))).to.equal(true);
    });

    it('ORIENTATION values and face.reverse() flipping in place', () => {
        expect(ORIENTATION.CCW).to.equal(-1);
        expect(ORIENTATION.CW).to.equal(1);
        const polygon = new Polygon();
        const face = polygon.addFace(square(0, 0, 10, 10));
        expect(face.orientation()).to.equal(ORIENTATION.CCW);
        face.reverse();
        expect([...polygon.faces][0].orientation()).to.equal(ORIENTATION.CW);
        expect(polygon.area()).to.be.closeTo(100, 1e-9);
    });

    it('splitToIslands groups a hole with the island around it', () => {
        const polygon = new Polygon();
        polygon.addFace(square(0, 0, 10, 10));
        polygon.addFace(square(2, 2, 4, 4).reverse());
        polygon.addFace(square(20, 0, 30, 10));
        expect(polygon.splitToIslands().map(island => island.faces.size)).to.deep.equal([2, 1]);
    });

    it('parseWKT reads a spaced POLYGON with a hole and a LINESTRING as Multiline', () => {
        const polygon = parseWKT('POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0), (2 2, 2 4, 4 4, 4 2, 2 2))');
        expect(polygon).to.be.instanceOf(Polygon);
        expect(polygon.area()).to.be.closeTo(96, 1e-9);
        const line = parseWKT('LINESTRING (0 0, 10 0, 10 10)');
        expect(line).to.be.instanceOf(Multiline);
        expect(line.edges).to.have.length(2);
        expect(line.first.shape.start.equalTo(new Point(0, 0))).to.equal(true);
        expect(line.last.shape.end.equalTo(new Point(10, 10))).to.equal(true);
    });

    it('Relations.relate gives the interior overlap of a run and a polygon as a Segment', () => {
        const run = new Segment(new Point(-5, 5), new Point(15, 5));
        const {I2I} = Relations.relate(run, new Polygon(new Box(0, 0, 10, 10)));
        const pieces = I2I.filter(shape => shape instanceof Segment);
        expect(pieces).to.have.length(1);
        expect(pieces[0].length).to.be.closeTo(10, 1e-9);
    });

    it('PlanarSet.search(box) returns only the shapes whose boxes meet it', () => {
        const set = new PlanarSet();
        set.add(new Segment(new Point(0, 0), new Point(10, 0)));
        set.add(new Segment(new Point(100, 100), new Point(110, 100)));
        const found = set.search(new Box(-1, -1, 11, 1));
        expect(found).to.have.length(1);
        expect(found[0]).to.be.instanceOf(Segment);
    });

    it('an empty new Box() is a neutral start for merge', () => {
        const reach = [new Box(1, 2, 3, 4), new Box(-1, 0, 0, 0)].reduce((box, next) => box.merge(next), new Box());
        expect([reach.xmin, reach.ymin, reach.xmax, reach.ymax]).to.deep.equal([-1, 0, 3, 4]);
        expect(reach.width).to.equal(4);
        expect(reach.height).to.equal(4);
    });

    it('distanceTo returns [distance, shortest segment] and Segment keeps ps/pe', () => {
        const wall = new Segment(new Point(0, 0), new Point(10, 0));
        const [distance, link] = new Point(5, 5).distanceTo(wall);
        expect(distance).to.be.closeTo(5, 1e-9);
        expect(link).to.be.instanceOf(Segment);
        expect(link.end.equalTo(new Point(5, 0))).to.equal(true);
        expect(wall.ps.equalTo(wall.start)).to.equal(true);
        expect(wall.pe.equalTo(wall.end)).to.equal(true);
    });

    it('Matrix.transform([x, y]) returns a pair and shape.transform/translate return new shapes', () => {
        expect(new Matrix().scale(-1, 1).transform([3, 4])).to.deep.equal([-3, 4]);
        const room = new Polygon(new Box(0, 0, 10, 10));
        const moved = room.translate(new Vector(1, 1));
        const mirrored = room.transform(new Matrix().scale(-1, 1));
        expect(room.box.xmin).to.equal(0);
        expect(moved.box.xmin).to.equal(1);
        expect(mirrored.box.xmin).to.equal(-10);
        expect(mirrored.area()).to.be.closeTo(100, 1e-9);
    });

    it('polygon.faces and polygon.edges are sized, iterable sets; edges link next/prev', () => {
        const polygon = new Polygon(new Box(0, 0, 10, 10));
        expect(polygon.faces.size).to.equal(1);
        expect(polygon.edges.size).to.equal(4);
        const [edge] = [...polygon.edges];
        expect(edge.next.prev).to.equal(edge);
        expect(edge.shape).to.be.instanceOf(Segment);
        expect(edge.next.start.equalTo(edge.end)).to.equal(true);
    });

    // The consumer's libraries return polygons with CW outer rings. On 1.x a boolean operation with a CCW
    // polygon was silently wrong (issue #295); 2.0 throws, and the consumer reverses one of the operands.
    it('boolean ops of a CW and a CCW polygon throw until one of them is reversed', () => {
        const ring = [new Point(0, 0), new Point(10, 0), new Point(10, 10), new Point(0, 10)].reverse();
        const cw = new Polygon();
        cw.addFace(ring);
        const strip = new Polygon(new Box(4, -1, 6, 11));
        expect(() => BooleanOperations.subtract(cw, strip)).to.throw(Errors.OPPOSITE_POLYGON_ORIENTATION.message);
        expect(BooleanOperations.subtract(cw, strip.reverse()).area()).to.be.closeTo(80, 1e-9);
        cw.reverse();
        const united = BooleanOperations.unify(cw, new Polygon(new Box(10, 0, 20, 10)));
        expect(united.area()).to.be.closeTo(200, 1e-9);
    });
});


import { expect } from 'chai';
import Flatten, {line, ray, point, segment, vector, Point, Box} from '../../index';
import {Errors} from "../../src/utils/errors";

describe('#Flatten.Multiline', function() {
    "use strict";

    it('May create new instance of Multiline', function () {
        let ml = new Flatten.Multiline();
        expect(ml).to.be.an.instanceof(Flatten.Multiline);
    });
    it('Default constructor creates new empty multiline', function() {
        let ml = new Flatten.Multiline();
        expect(ml.size).to.equal(0);
    });
    it('May construct multiline from sequence of segments', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
            ];
        let ml = new Flatten.Multiline(shapes);
        expect(ml.size).to.equal(2);
    });
    it('May construct multiline from two ray', function() {
        let shapes = [
            ray(point(0,0),vector(1,0)),
            ray(point(50,0),vector(1,1)),
        ];
        let ml = new Flatten.Multiline(shapes);
        expect(ml.size).to.equal(2);
    });
    it('May throw exception when trying to construct multiline with ray in the middle', function() {
        let shapes = [
            segment(point(0,0), point(1,0)),
            ray(point(1,0),vector(1,0)),
            ray(point(50,0),vector(1,1)),
        ];
        let fn = function () {
            return new Flatten.Multiline(shapes);
        };
        expect(fn).to.throw(Errors.ILLEGAL_PARAMETERS.message);

    });
    it ('May get array of edges of multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        let other_shapes = ml.edges.map(edge => edge.shape);
        expect(other_shapes[0]).to.be.deep.equal(shapes[0]);
        expect(other_shapes[1]).to.be.deep.equal(shapes[1]);
    });
    it ('May get array of vertices of multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        let points = ml.vertices;
        expect(points[0]).to.be.deep.equal(point(0,0));
        expect(points[1]).to.be.deep.equal(point(50,100));
        expect(points[2]).to.be.deep.equal(point(100,75));
    });
    it ('May get box of multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        expect(ml.box).to.deep.equal({xmin:0, ymin:0, xmax:100, ymax:100});
    });
    it ('May get length of multiline', function() {
        let shapes = [
            segment([0, 0, 50, 100]),
            segment([50, 100, 100, 75])
        ];
        let ml = new Flatten.Multiline(shapes);
        expect(ml.length).to.be.closeTo(167.705098, 0.001);
    });
    it ('May create infinite multiline', function() {
        let shapes = [line(point(0, 0), point(50, 100))]
        let ml = new Flatten.Multiline(shapes);
        expect(ml.isInfinite).to.be.true;
    });
    it ('May get length of infinite multiline', function() {
        let shapes = [line(point(0, 0), point(50, 100))]
        let ml = new Flatten.Multiline(shapes);
        expect(ml.length).to.be.equal(Infinity);
    });
    it('May calculate pointAtLength in multiline', function() {
        const shapes = [
            segment(point(0,0), point(50,0)),
            segment(point(50,0), point(50,50)),
            segment(point(50,50), point(100,50))
        ];
        const ml = new Flatten.Multiline(shapes);
        const p1 = ml.pointAtLength(0);
        const p2 = ml.pointAtLength(75);
        const p3 = ml.pointAtLength(120);

        expect(p1).to.be.deep.equal(point(0,0));
        expect(p2).to.be.deep.equal(point(50,25));
        expect(p3).to.be.deep.equal(point(70,50));
    });
    it('May calculate distance between a point and a multiline', function() {
        const shapes = [
            segment(point(0,0), point(50,0)),
            segment(point(50,0), point(50,50)),
            segment(point(50,50), point(100,50))
        ];
        const ml = new Flatten.Multiline(shapes);
        const d1 = point(25,25).distanceTo(ml);
        const d2 = point(-25,0).distanceTo(ml);
        expect(d1[0]).to.be.equal(25);
        expect(d2[0]).to.be.equal(25);
    });
    it('May transform multiline to an array of shapes', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        let other_shapes = ml.toShapes();
        expect(other_shapes[0]).to.be.deep.equal(shapes[0]);
        expect(other_shapes[1]).to.be.deep.equal(shapes[1]);
    });
    it('May delete first edge from multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75)),
            segment(point(100,75), point(150,50))
        ];
        let ml = new Flatten.Multiline(shapes);
        let edge = ml.first;

        expect(ml.size).to.equal(3);

        ml = ml.remove(edge);
        expect(ml.size).to.equal(2);

        expect(ml.first.shape).to.be.deep.equal(shapes[1]);
        expect(ml.last.shape).to.be.deep.equal(shapes[2]);
    });
    it('May delete middle edge from multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75)),
            segment(point(100,75), point(150,50))
        ];
        let ml = new Flatten.Multiline(shapes);
        let edge = ml.first.next;

        expect(ml.size).to.equal(3);

        ml = ml.remove(edge);
        expect(ml.size).to.equal(2);

        expect(ml.first.shape).to.be.deep.equal(shapes[0]);
        expect(ml.last.shape).to.be.deep.equal(shapes[2]);
    });
    it('May delete last edge from multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75)),
            segment(point(100,75), point(150,50))
        ];
        let ml = new Flatten.Multiline(shapes);
        let edge = ml.last;

        expect(ml.size).to.equal(3);

        ml = ml.remove(edge);
        expect(ml.size).to.equal(2);

        expect(ml.first.shape).to.be.deep.equal(shapes[0]);
        expect(ml.last.shape).to.be.deep.equal(shapes[1]);
    });
    it('May delete all edges from multiline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75)),
            segment(point(100,75), point(150,50))
        ];
        let ml = new Flatten.Multiline(shapes);

        expect(ml.size).to.equal(3);

        ml = ml.remove(ml.first);
        ml = ml.remove(ml.first);
        ml = ml.remove(ml.first);

        expect(ml.size).to.equal(0);
        expect(ml.isEmpty()).to.be.true;
    });
    it('May add vertex to polyline', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        let pt = point(25,50);
        let edge = ml.findEdgeByPoint(pt);
        ml.addVertex(pt, edge);
        expect(ml.size).to.equal(3);
    });
    it('May split polyline with intersections', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,75))
        ];
        let ml = new Flatten.Multiline(shapes);
        let pt = point(25,50);
        let edge = ml.findEdgeByPoint(pt);
        ml.addVertex(pt, edge);
        expect(ml.size).to.equal(3);
    });
    it('May split polyline with array of points', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,0))
        ];
        let ml = new Flatten.Multiline(shapes);
        let pts = [
            point(25,50),
            point(75,50)
            ];
        ml = ml.split(pts);

        expect(ml.size).to.equal(4);
    });
    it('May stringify using toJSON transformation', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,0))
        ];
        let ml = new Flatten.Multiline(shapes);
        let str = JSON.stringify(ml);

        expect(str).not.to.be.empty;
    });
    it('Can measure distance between multiline and box', function () {
        const ml = new Flatten.Multiline([segment(point(3, 0.5), point(4, 0.5))]);
        const [dist, shortest_segment] = ml.distanceTo(new Box(0, 0, 1, 1));

        expect(dist).to.equal(2);
        expect(shortest_segment).to.deep.equal({ps: {x: 3, y: 0.5}, pe: {x: 1, y: 0.5}});
    });
    it('Can measure distance between multiline and point', function () {
        const ml = new Flatten.Multiline([segment(point(3, 0.5), point(4, 0.5))]);
        const [dist, shortest_segment] = ml.distanceTo(point(0, 0.5));

        expect(dist).to.equal(3);
        expect(shortest_segment).to.deep.equal({ps: {x: 3, y: 0.5}, pe: {x: 0, y: 0.5}});
    });
    it('May create svg path', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,0))
        ];
        let ml = new Flatten.Multiline(shapes);
        let str = ml.svg();

        expect(str).not.to.be.empty;
    })
    it('May create svg path for multiline with rays clipped by box (issue #198)', function() {
        const ml = new Flatten.Multiline([
            ray(point(20, 50), vector(0, -1)),        // points left, path comes from infinity to (20,50)
            segment(point(20, 50), point(60, 50)),
            ray(point(60, 50), vector(0, 1))          // points right, from (60,50) to infinity
        ]);
        const box = new Box(0, 0, 100, 100);

        expect(ml.dpath(box)).to.equal("M0,50 L20,50 L60,50 L100,50");
        const str = ml.svg(box, {stroke: "red"});
        expect(str).to.contain('d="\nM0,50 L20,50 L60,50 L100,50"');
        expect(str).to.contain('stroke="red"');
        expect(str).not.to.contain('undefined');
        expect(str).not.to.contain('xmin');
    });
    it('May create svg path for multiline with rays without box, skipping infinite parts', function() {
        const ml = new Flatten.Multiline([
            ray(point(20, 50), vector(0, -1)),
            segment(point(20, 50), point(60, 50)),
            ray(point(60, 50), vector(0, 1))
        ]);
        expect(ml.dpath()).to.equal("M20,50 L60,50");
        expect(ml.svg({stroke: "red"})).to.contain('stroke="red"');
        expect(ml.svg()).not.to.contain('undefined');
    });
    it('Does not draw infinite part of ray that does not reach the box', function() {
        const ml = new Flatten.Multiline([
            segment(point(20, 50), point(60, 50)),
            ray(point(60, 50), vector(0, -1))        // points left, back across the box
        ]);
        expect(ml.dpath(new Box(0, 0, 100, 100))).to.equal("M20,50 L60,50 L0,50");
        expect(ml.dpath(new Box(200, 200, 300, 300))).to.equal("M20,50 L60,50");
    });
    it('May create svg path for infinite multiline built from a line clipped by box', function() {
        const ml = new Flatten.Multiline([line(point(10, 10), vector(1, 1))]);   // x + y = 20
        const d = ml.dpath(new Box(0, 0, 100, 100));
        expect(d).to.match(/^M\S+ L\S+$/);
        expect(ml.svg(new Box(0, 0, 100, 100))).not.to.contain('undefined');
        expect(ml.dpath()).to.equal("");
        expect(ml.dpath(new Box(50, 50, 100, 100))).to.equal("");
    });
    it('May create dpath string to be inserted into "d" atrtibute', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,0))
        ];
        let ml = new Flatten.Multiline(shapes);
        let str = ml.dpath();

        expect(str).not.to.be.empty;
    })
    it('May create points string to be inserted into "points" atrtibute', function() {
        let shapes = [
            segment(point(0,0), point(50,100)),
            segment(point(50,100), point(100,0))
        ];
        let ml = new Flatten.Multiline(shapes);
        let str = ml.svgPoints();

        expect(str).not.to.be.empty;
    })

    describe('#Flatten.Multiline.clip (issue #91)', function() {
        const {arc} = Flatten;
        const square = () => new Flatten.Polygon([[0,0],[100,0],[100,100],[0,100]]);
        const EQ = Flatten.Utils.EQ;

        it('Returns the part of a zigzag multiline inside a polygon', function () {
            // goes in and out of the square: (-50,50) -> (50,50) -> (50,150) -> (150,150)
            const ml = new Flatten.Multiline([
                segment(point(-50,50), point(50,50)),
                segment(point(50,50), point(50,150)),
                segment(point(50,150), point(150,150))
            ]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(1);
            expect(parts[0]).to.be.an.instanceof(Flatten.Multiline);
            expect(parts[0].size).to.equal(2);
            expect(parts[0].first.start.equalTo(point(0,50))).to.be.true;
            expect(parts[0].last.end.equalTo(point(50,100))).to.be.true;
            expect(EQ(parts[0].length, 100)).to.be.true;
        });
        it('Returns several parts in the order of the multiline when it enters the polygon several times', function () {
            const ml = new Flatten.Multiline([
                segment(point(-10,20), point(110,20)),
                segment(point(110,20), point(110,80)),
                segment(point(110,80), point(-10,80))
            ]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(2);
            expect(parts[0].size).to.equal(1);
            expect(parts[1].size).to.equal(1);
            expect(parts[0].first.start.equalTo(point(0,20))).to.be.true;
            expect(parts[0].last.end.equalTo(point(100,20))).to.be.true;
            expect(parts[1].first.start.equalTo(point(100,80))).to.be.true;
            expect(parts[1].last.end.equalTo(point(0,80))).to.be.true;
        });
        it('Returns whole multiline when it is fully inside, and does not mutate the original', function () {
            const ml = new Flatten.Multiline([
                segment(point(10,10), point(50,50)),
                segment(point(50,50), point(90,10))
            ]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(2);
            expect(EQ(parts[0].length, ml.length)).to.be.true;
            expect(ml.size).to.equal(2);
        });
        it('Returns empty array when multiline is outside or polygon is empty', function () {
            const ml = new Flatten.Multiline([
                segment(point(200,200), point(300,300))
            ]);
            expect(ml.clip(square())).to.deep.equal([]);
            expect(ml.clip(new Flatten.Polygon())).to.deep.equal([]);
            expect(new Flatten.Multiline().clip(square())).to.deep.equal([]);
        });
        it('Does not return parts lying on the polygon boundary', function () {
            const ml = new Flatten.Multiline([
                segment(point(-10,0), point(110,0))
            ]);
            expect(ml.clip(square())).to.deep.equal([]);
        });
        it('Respects holes of the polygon', function () {
            const poly = square();
            poly.addFace([[40,40],[40,60],[60,60],[60,40]]);   // hole, opposite orientation
            const ml = new Flatten.Multiline([
                segment(point(-10,50), point(110,50))
            ]);
            const parts = ml.clip(poly);
            expect(parts.length).to.equal(2);
            expect(parts[0].size).to.equal(1);
            expect(parts[1].size).to.equal(1);
            expect(EQ(parts[0].length, 40)).to.be.true;
            expect(EQ(parts[1].length, 40)).to.be.true;
        });
        it('Clips multiline by polygon with several islands', function () {
            // two separate islands (faces with the same orientation) side by side
            const poly = new Flatten.Polygon();
            poly.addFace([[0,0],[40,0],[40,40],[0,40]]);
            poly.addFace([[60,0],[100,0],[100,40],[60,40]]);
            // runs through the first island, crosses the gap, turns up inside the second island
            const ml = new Flatten.Multiline([
                segment(point(-10,20), point(50,20)),
                segment(point(50,20), point(70,20)),
                segment(point(70,20), point(70,50))
            ]);
            const parts = ml.clip(poly);
            expect(parts.length).to.equal(2);
            // part inside the first island
            expect(parts[0].size).to.equal(1);
            expect(parts[0].first.start.equalTo(point(0,20))).to.be.true;
            expect(parts[0].last.end.equalTo(point(40,20))).to.be.true;
            // part inside the second island keeps the turn at (70,20)
            expect(parts[1].size).to.equal(2);
            expect(parts[1].first.start.equalTo(point(60,20))).to.be.true;
            expect(parts[1].first.end.equalTo(point(70,20))).to.be.true;
            expect(parts[1].last.end.equalTo(point(70,40))).to.be.true;
            expect(EQ(parts[1].length, 30)).to.be.true;
            expect(ml.size).to.equal(3);     // original multiline is not mutated
        });
        it('Clips multiline with arcs', function () {
            // half circle of radius 50 centered at (50,0), going above the x axis
            const ml = new Flatten.Multiline([
                segment(point(-20,0), point(0,0)),
                arc(point(50,0), 50, Math.PI, 0, false),
                segment(point(100,0), point(120,0))
            ]);
            const poly = new Flatten.Polygon([[0,25],[100,25],[100,100],[0,100]]);
            const parts = ml.clip(poly);
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(1);
            expect(parts[0].first.shape).to.be.an.instanceof(Flatten.Arc);
            expect(EQ(parts[0].first.start.y, 25)).to.be.true;
            expect(EQ(parts[0].last.end.y, 25)).to.be.true;
        });
        it('Clips infinite multiline (rays) by polygon', function () {
            const ml = new Flatten.Multiline([
                segment(point(-50,50), point(50,50)),
                ray(point(50,50), vector(-1,0))     // normal (-1,0) => ray goes up, along +y
            ]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(2);      // finite part of the segment + finite part of the ray
            expect(parts[0].first.start.equalTo(point(0,50))).to.be.true;
            expect(parts[0].last.end.equalTo(point(50,100))).to.be.true;
        });
        it('Returns empty array for a ray starting on the boundary and going outside', function () {
            // normal (0,-1) => ray goes left, along -x, from the left side of the square
            const ml = new Flatten.Multiline([ray(point(0,50), vector(0,-1))]);
            expect(ml.clip(square())).to.deep.equal([]);
        });
        it('Clips infinite line whose direction is opposite to the order of intersections', function () {
            // normal (0,-1) => line goes along -x, so it enters the square at (100,50)
            const ml = new Flatten.Multiline([line(point(0,50), vector(0,-1))]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(1);
            expect(parts[0].first.start.equalTo(point(100,50))).to.be.true;
            expect(parts[0].last.end.equalTo(point(0,50))).to.be.true;
        });
        it('Keeps every part when the multiline crosses the same boundary point twice', function () {
            // goes right and comes back along the same path
            const ml = new Flatten.Multiline([
                segment(point(-10,50), point(110,50)),
                segment(point(110,50), point(-10,50))
            ]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(2);
            expect(parts[0].size).to.equal(1);
            expect(parts[1].size).to.equal(1);
            expect(parts[0].first.start.equalTo(point(0,50))).to.be.true;
            expect(parts[0].last.end.equalTo(point(100,50))).to.be.true;
            expect(parts[1].first.start.equalTo(point(100,50))).to.be.true;
            expect(parts[1].last.end.equalTo(point(0,50))).to.be.true;
        });
        it('Clips arc that crosses the zero angle', function () {
            // counterclockwise arc from -90 to 90 degrees, crosses angle 0 at (50,0)
            const ml = new Flatten.Multiline([
                arc(point(0,0), 50, -Math.PI/2, Math.PI/2, true)
            ]);
            const poly = new Flatten.Polygon([[20,-100],[100,-100],[100,100],[20,100]]);
            const parts = ml.clip(poly);
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(1);
            expect(EQ(parts[0].first.start.x, 20)).to.be.true;
            expect(parts[0].first.start.y < 0).to.be.true;
            expect(EQ(parts[0].last.end.x, 20)).to.be.true;
            expect(parts[0].last.end.y > 0).to.be.true;
        });
        it('Clips infinite line by polygon', function () {
            const ml = new Flatten.Multiline([line(point(0,50), point(100,50))]);
            const parts = ml.clip(square());
            expect(parts.length).to.equal(1);
            expect(parts[0].size).to.equal(1);
            expect(parts[0].first.shape).to.be.an.instanceof(Flatten.Segment);
            expect(EQ(parts[0].length, 100)).to.be.true;
        });
    });
});

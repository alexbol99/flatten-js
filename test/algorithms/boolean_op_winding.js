import {expect} from 'chai';
import {BooleanOperations, Box, Point, Polygon} from '../../index';

describe('Boolean operations with same or mixed winding', function() {
    const cwSquare = (xmin = 0, ymin = 0, xmax = 10, ymax = 10) => {
        const polygon = new Polygon();
        polygon.addFace([
            new Point(xmin, ymin),
            new Point(xmin, ymax),
            new Point(xmax, ymax),
            new Point(xmax, ymin)
        ]);
        return polygon;
    };

    const ccwSquare = (xmin, ymin, xmax, ymax) => new Polygon(new Box(xmin, ymin, xmax, ymax));

    it('finds the correct results for opposite windings regardless of operand order', function() {
        const makers = [
            {a: () => cwSquare(), b: () => ccwSquare(5, 5, 15, 15)},
            {a: () => ccwSquare(5, 5, 15, 15), b: () => cwSquare()}
        ];

        for (const make of makers) {
            let a = make.a();
            let b = make.b();
            const before = [JSON.stringify(a), JSON.stringify(b)];

            expect(BooleanOperations.unify(make.a(), make.b()).area()).to.be.closeTo(175, 1e-9);
            expect(BooleanOperations.subtract(make.a(), make.b()).area()).to.be.closeTo(75, 1e-9);
            expect(BooleanOperations.intersect(make.a(), make.b()).area()).to.be.closeTo(25, 1e-9);

            expect(JSON.stringify(a)).to.equal(before[0]);
            expect(JSON.stringify(b)).to.equal(before[1]);
        }
    });

    it('handles shared edges when the operands have opposite windings', function() {
        expect(BooleanOperations.unify(cwSquare(), ccwSquare(10, 0, 20, 10)).area()).to.be.closeTo(200, 1e-9);
        expect(BooleanOperations.subtract(cwSquare(), ccwSquare(10, 0, 20, 10)).area()).to.be.closeTo(100, 1e-9);
        expect(BooleanOperations.intersect(cwSquare(), ccwSquare(10, 0, 20, 10)).area()).to.be.closeTo(0, 1e-9);
    });

    it('preserves a hole in a clockwise polygon when the other operand is counterclockwise', function() {
        const withHole = cwSquare(0, 0, 20, 20);
        const hole = [...ccwSquare(5, 5, 15, 15).faces][0];
        withHole.addFace(hole.shapes);
        const result = BooleanOperations.unify(withHole, ccwSquare(30, 0, 40, 10));

        expect(result.faces.size).to.equal(3);
        expect(result.area()).to.be.closeTo(400, 1e-9);
    });
});

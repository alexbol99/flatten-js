const {BooleanOperations, Circle, Point, Polygon, Rect} = require('@flatten-js/core');

// A 200 x 150 rectangle and a circle over its right side
const rect = new Polygon(new Rect(50, 50, 200, 150));
const circle = new Polygon(new Circle(new Point(250, 125), 60));

const difference = BooleanOperations.subtract(rect, circle);

console.log('area:', difference.area().toFixed(2));
console.log('edges:', difference.edges.size);
console.log(
    'outlines cross at:',
    rect
        .intersect(circle)
        .map(({x, y}) => `${x},${y}`)
        .join(' ')
);

import {BooleanOperations, Circle, Point, Polygon} from '@flatten-js/core';
import {useState, type PointerEvent} from 'react';

// Both polygons go the same way round: boolean operations throw when they do not
const corners: [number, number][] = [
    [60, 60],
    [60, 300],
    [340, 300],
    [340, 200],
    [180, 200],
    [180, 60]
];
const disk = new Polygon(new Circle(new Point(0, 0), 70));
const base = new Polygon(corners);
if (base.orientation() !== disk.orientation()) base.reverse();

const operations = {
    unify: BooleanOperations.unify,
    subtract: BooleanOperations.subtract,
    intersect: BooleanOperations.intersect
};
type Operation = keyof typeof operations;

export function App() {
    const [operation, setOperation] = useState<Operation>('subtract');
    const [center, setCenter] = useState({x: 200, y: 180});

    const moved = disk.translate(center.x, center.y);
    const result = operations[operation](base, moved);
    const crossings = base.intersect(moved);

    function drag(event: PointerEvent<SVGCircleElement>) {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const {movementX, movementY} = event;
        setCenter(({x, y}) => ({x: x + movementX, y: y + movementY}));
    }

    return (
        <main style={{fontFamily: 'system-ui, sans-serif', margin: 24}}>
            <h1>Drag the circle</h1>
            {(Object.keys(operations) as Operation[]).map(name => (
                <label key={name} style={{marginRight: 16}}>
                    <input
                        type="radio"
                        name="operation"
                        checked={name === operation}
                        onChange={() => setOperation(name)}
                    />{' '}
                    {name}
                </label>
            ))}
            <p>
                Area: <output>{result.area().toFixed(0)}</output>, outlines cross at {crossings.length} points
            </p>
            <svg width={480} height={380} style={{border: '1px solid lightgray', touchAction: 'none'}}>
                <path d={base.dpath()} fill="none" stroke="gray" strokeDasharray="4" />
                <path d={result.dpath()} fill="lightskyblue" stroke="steelblue" strokeWidth={2} fillRule="evenodd" />
                {crossings.map((point, i) => (
                    <circle key={i} cx={point.x} cy={point.y} r={4} fill="tomato" />
                ))}
                <circle
                    cx={center.x}
                    cy={center.y}
                    r={70}
                    fill="transparent"
                    stroke="gray"
                    strokeDasharray="4"
                    style={{cursor: 'grab'}}
                    onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
                    onPointerMove={drag}
                />
            </svg>
        </main>
    );
}

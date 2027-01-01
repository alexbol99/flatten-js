import type {Handle} from './story';

export type Vertex = [x: number, y: number];

/** One handle for each vertex of a list */
export function vertexHandles<A>(vertices: Vertex[], change: (vertices: Vertex[]) => Partial<A>): Handle<A>[] {
    return vertices.map(([x, y], i) => ({
        name: `Vertex ${i + 1}`,
        x,
        y,
        set: (x, y) => change(vertices.map((v, k): Vertex => (k === i ? [x, y] : v)))
    }));
}

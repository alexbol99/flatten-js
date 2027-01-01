import {Scene, VIEW, coords, describeError} from './scene';
import type {Handle, StoryDefinition} from './story';

const SVG = 'http://www.w3.org/2000/svg';
const GRID = 50;
/** Dragging snaps to this step, so that shapes can be made to touch exactly */
const SNAP = 5;
/** Args that come back from Storybook this soon (ms) after a local change are older than the picture */
const ECHO = 250;

type Update<A> = (args: Partial<A>) => void;

function grid(): string {
    let lines = '';
    for (let x = VIEW.xmin; x <= VIEW.xmax; x += GRID) {
        lines += `<line class="${x === 0 ? 'axis' : 'grid'}" x1="${x}" y1="${VIEW.ymin}" x2="${x}" y2="${VIEW.ymax}" />`;
    }
    for (let y = VIEW.ymin; y <= VIEW.ymax; y += GRID) {
        lines += `<line class="${y === 0 ? 'axis' : 'grid'}" x1="${VIEW.xmin}" y1="${y}" x2="${VIEW.xmax}" y2="${y}" />`;
    }
    return lines;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The picture of a story with its draggable handles, the values and the code under it */
export class Stage<A extends object> {
    readonly element = document.createElement('div');
    private readonly plane: SVGGElement;
    private readonly shapes: SVGGElement;
    private readonly handles: SVGGElement;
    private readonly labels: SVGGElement;
    private readonly values: HTMLElement;
    private readonly code: HTMLElement;
    private args!: A;
    private updateArgs: Update<A> = () => {};
    private dragging = false;
    private changedAt = -Infinity;
    private frame = 0;

    constructor(private readonly definition: StoryDefinition<A>) {
        this.element.className = 'stage';
        this.element.innerHTML = `
            <p data-part="about"></p>
            <svg viewBox="${VIEW.xmin} ${-VIEW.ymax} ${VIEW.width} ${VIEW.height}">
                <g data-part="plane" transform="scale(1,-1)">
                    <g aria-hidden="true">${grid()}</g>
                    <g data-part="shapes"></g>
                    <g data-part="handles"></g>
                </g>
                <g data-part="labels"></g>
            </svg>
            <dl data-part="values"></dl>
            <pre><code data-part="code"></code></pre>`;
        const part = <E extends Element>(name: string) => this.element.querySelector<E>(`[data-part="${name}"]`)!;
        this.plane = part('plane');
        this.shapes = part('shapes');
        this.handles = part('handles');
        this.labels = part('labels');
        this.values = part('values');
        this.code = part('code');
        // Every other piece is between backquotes
        definition.about.split('`').forEach((text, i) => {
            const node = document.createElement(i % 2 === 1 ? 'code' : 'span');
            node.textContent = text;
            part('about').append(node);
        });
    }

    /** Called by Storybook at every change of the args */
    update(args: A, updateArgs: Update<A>): void {
        this.updateArgs = updateArgs;
        if (this.args !== undefined && (this.dragging || performance.now() - this.changedAt < ECHO)) return;
        this.args = {...args};
        this.paint();
    }

    private change(patch: Partial<A>): void {
        this.args = {...this.args, ...patch};
        this.changedAt = performance.now();
        this.paint();
        // The controls follow, at most once per frame
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.updateArgs(this.args));
    }

    private paint(): void {
        const scene = new Scene();
        try {
            this.definition.draw(scene, this.args);
        } catch (error) {
            scene.value('throws', describeError(error));
        }
        this.shapes.innerHTML = scene.shapes;
        this.labels.innerHTML = scene.labels;
        this.code.textContent = this.definition.code(this.args);
        this.values.replaceChildren(
            ...scene.values.map(([name, value]) => {
                const row = document.createElement('div');
                const dt = document.createElement('dt');
                const dd = document.createElement('dd');
                dt.textContent = name;
                dd.textContent = value;
                row.append(dt, dd);
                return row;
            })
        );
        this.paintHandles(this.definition.handles?.(this.args) ?? []);
    }

    private paintHandles(handles: Handle<A>[]): void {
        // Elements are reused: the one being dragged or focused must not be replaced
        while (this.handles.childElementCount > handles.length) this.handles.lastElementChild!.remove();
        while (this.handles.childElementCount < handles.length) {
            this.handles.append(this.createHandle(this.handles.childElementCount));
        }
        handles.forEach((handle, i) => {
            const circle = this.handles.children[i];
            circle.setAttribute('cx', String(handle.x));
            circle.setAttribute('cy', String(handle.y));
            circle.setAttribute('aria-label', `${handle.name} at ${coords(handle)}. Move it with the arrow keys`);
        });
    }

    private createHandle(index: number): SVGCircleElement {
        const circle = document.createElementNS(SVG, 'circle');
        circle.setAttribute('class', 'handle');
        circle.setAttribute('r', '8');
        circle.setAttribute('tabindex', '0');
        circle.setAttribute('role', 'button');

        const moveTo = (x: number, y: number) => {
            const handle = this.definition.handles!(this.args)[index];
            this.change(handle.set(clamp(x, VIEW.xmin, VIEW.xmax), clamp(y, VIEW.ymin, VIEW.ymax)));
        };
        circle.addEventListener('pointerdown', event => {
            circle.setPointerCapture(event.pointerId);
            this.dragging = true;
        });
        circle.addEventListener('pointermove', event => {
            if (!circle.hasPointerCapture(event.pointerId)) return;
            const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(this.plane.getScreenCTM()!.inverse());
            moveTo(Math.round(p.x / SNAP) * SNAP, Math.round(p.y / SNAP) * SNAP);
        });
        circle.addEventListener('lostpointercapture', () => {
            this.dragging = false;
        });
        circle.addEventListener('keydown', event => {
            const step = event.shiftKey ? 1 : SNAP;
            const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
            const dy = event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0;
            if (dx === 0 && dy === 0) return;
            // Neither scroll the page nor trigger a Storybook shortcut
            event.preventDefault();
            event.stopPropagation();
            const {x, y} = this.definition.handles!(this.args)[index];
            moveTo(x + dx, y + dy);
        });
        return circle;
    }
}

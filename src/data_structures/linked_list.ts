import {Errors} from '../utils/errors';

/**
 * Element of a linked list: an object of any type that has properties next and prev.
 */
export interface LinkedListElement<T> {
    /** Next element; undefined for the last one of a non-circular list */
    next?: T;
    /** Previous element; undefined for the first one of a non-circular list */
    prev?: T;
}

/** Element type of a list whose element type is not given */
export type AnyLinkedListElement = {next?: AnyLinkedListElement; prev?: AnyLinkedListElement};

/**
 * Class implements bidirectional non-circular linked list. <br/>
 * LinkedListElement - object of any type that has properties next and prev.
 */
class LinkedList<T extends LinkedListElement<T> = AnyLinkedListElement> {
    /** First element; undefined if the list is empty */
    declare first: T | undefined;
    /** Last element; undefined if the list is empty */
    declare last: T | undefined;

    /**
     * Creates a list of the elements already linked from <code>first</code> to <code>last</code>; an empty one without arguments
     * @param first - first element
     * @param last - last element, by default the first one
     */
    constructor(first?: T, last?: T) {
        this.first = first;
        this.last = last || this.first;
    }

    /** Iterates over the elements from the first to the last */
    [Symbol.iterator](): Iterator<T> {
        let value: T | undefined = undefined;
        return {
            next: () => {
                value = value ? value.next : this.first;
                return {value: value, done: value === undefined} as IteratorResult<T>;
            }
        };
    }

    /**
     * Return number of elements in the list
     */
    get size(): number {
        let counter = 0;
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        for (const edge of this) {
            counter++;
        }
        return counter;
    }

    /**
     * Return array of elements from start to end,
     * If start or end not defined, take first as start, last as end
     */
    toArray(start: T | undefined = undefined, end: T | undefined = undefined): T[] {
        const elements: T[] = [];
        const from = start || this.first;
        const to = (end || this.last) as T;
        let element = from;
        if (element === undefined) return elements;
        do {
            elements.push(element);
            element = element.next as T;
        } while (element !== to.next);
        return elements;
    }

    /**
     * Append new element to the end of the list
     * @param element
     */
    append(element: T): this {
        if (this.isEmpty()) {
            this.first = element;
        } else {
            element.prev = this.last;
            this.last!.next = element;
        }

        // update edge to be last
        this.last = element;

        // nullify non-circular links
        this.last.next = undefined;
        this.first!.prev = undefined;
        return this;
    }

    /**
     * Insert new element to the list after elementBefore
     * @param newElement
     * @param elementBefore
     */
    insert(newElement: T, elementBefore?: T | null): this {
        if (this.isEmpty()) {
            this.first = newElement;
            this.last = newElement;
        } else if (elementBefore === null || elementBefore === undefined) {
            newElement.next = this.first;
            this.first!.prev = newElement;
            this.first = newElement;
        } else {
            /* set links to new element */
            const elementAfter = elementBefore.next;
            elementBefore.next = newElement;
            if (elementAfter) elementAfter.prev = newElement;

            /* set links from new element */
            newElement.prev = elementBefore;
            newElement.next = elementAfter;

            /* extend list if new element added after the last element */
            if (this.last === elementBefore) this.last = newElement;
        }
        // nullify non-circular links
        this.last!.next = undefined;
        this.first!.prev = undefined;
        return this;
    }

    /**
     * Remove element from the list
     * @param element
     */
    remove(element: T): this {
        // special case if last edge removed
        if (element === this.first && element === this.last) {
            this.first = undefined;
            this.last = undefined;
        } else {
            // update linked list
            if (element.prev) element.prev.next = element.next;
            if (element.next) element.next.prev = element.prev;
            // update first if need
            if (element === this.first) {
                this.first = element.next;
            }
            // update last if need
            if (element === this.last) {
                this.last = element.prev;
            }
        }
        return this;
    }

    /**
     * Return true if list is empty
     */
    isEmpty(): boolean {
        return this.first === undefined;
    }

    /**
     * Throw an error if circular loop detected in the linked list
     * @param first element to start iteration
     * @throws {Errors.INFINITE_LOOP}
     */
    static testInfiniteLoop<T extends LinkedListElement<T>>(first: T): void {
        let edge = first;
        let controlEdge = first;
        do {
            if (edge != first && edge === controlEdge) {
                throw Errors.INFINITE_LOOP; // new Error("Infinite loop")
            }
            edge = edge.next!;
            controlEdge = controlEdge.next!.next!;
        } while (edge != first);
    }
}

export default LinkedList;

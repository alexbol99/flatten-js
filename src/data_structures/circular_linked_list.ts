import LinkedList from './linked_list';
import type {AnyLinkedListElement, LinkedListElement} from './linked_list';

/**
 * Class implements circular bidirectional linked list <br/>
 * LinkedListElement - object of any type that has properties next and prev.
 */
class CircularLinkedList<T extends LinkedListElement<T> = AnyLinkedListElement> extends LinkedList<T> {
    /**
     * Creates a ring of the elements already linked from <code>first</code> to <code>last</code>; an empty one without arguments
     * @param first - first element
     * @param last - last element, by default the first one
     */
    constructor(first?: T, last?: T) {
        super(first, last);
        this.setCircularLinks();
    }

    /**
     * Links the last element to the first, closing the list into a ring
     * @internal Hidden from the public typings (ADR 0002, list A)
     */
    setCircularLinks(): void {
        if (this.isEmpty()) return;
        this.last!.next = this.first;
        this.first!.prev = this.last;
    }

    /** Iterates over the elements once around the ring, from the first to the last */
    [Symbol.iterator](): Iterator<T> {
        let element: T | undefined = undefined;
        return {
            next: () => {
                const value = element ? element : this.first;
                const done = this.first ? (element ? element === this.first : false) : true;
                element = value ? value.next : undefined;
                return {value: value, done: done} as IteratorResult<T>;
            }
        };
    }

    /**
     * Append new element to the end of the list
     * @param element - new element to be appended
     */
    append(element: T): this {
        super.append(element);
        this.setCircularLinks();
        return this;
    }

    /**
     * Insert new element to the list after elementBefore
     * @param newElement - new element to be inserted
     * @param elementBefore - element in the list to insert after it
     */
    insert(newElement: T, elementBefore?: T | null): this {
        super.insert(newElement, elementBefore);
        this.setCircularLinks();
        return this;
    }

    /**
     * Remove element from the list
     * @param element - element to be removed from the list
     */
    remove(element: T): this {
        super.remove(element);
        // this.setCircularLinks();
        return this;
    }
}

export default CircularLinkedList;

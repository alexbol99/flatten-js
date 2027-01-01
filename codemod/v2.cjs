'use strict';

/**
 * jscodeshift transform that moves code from flatten-js 1.x to 2.0:
 *
 *     npx jscodeshift -t node_modules/@flatten-js/core/codemod/v2.cjs \
 *         --extensions=js,jsx,mjs,cjs,ts,tsx,mts,cts src
 *
 * - `point(1, 2)` and `Flatten.point(1, 2)` become `new Point(1, 2)` and `new Flatten.Point(1, 2)`,
 *   and the same for every other factory;
 * - `import Flatten from '@flatten-js/core'` becomes `import * as Flatten from '@flatten-js/core'`;
 * - reading `Flatten.DP_TOL` becomes `Flatten.Utils.getTolerance()`.
 *
 * What the main entry of 2.0 cannot do is not guessed at: the import is pointed to
 * `@flatten-js/core/compat`, which keeps the 1.x behavior, and the place is reported.
 *
 * The changes are made in the source text, not by printing the syntax tree again, so that the diff has
 * nothing in it but the migration. Plain CommonJS with no imports: jscodeshift loads it as is.
 */

const MAIN = '@flatten-js/core';
const COMPAT = '@flatten-js/core/compat';

/** 1.x factory -> class */
const FACTORIES = {
    point: 'Point',
    vector: 'Vector',
    segment: 'Segment',
    line: 'Line',
    ray: 'Ray',
    circle: 'Circle',
    arc: 'Arc',
    box: 'Box',
    matrix: 'Matrix',
    multiline: 'Multiline',
    polygon: 'Polygon'
};

/** Everything the main entry exports, types included. test/codemod/v2.js checks it against index.ts. */
const MAIN_EXPORTS = new Set(
    `Utils Errors isFlattenError isPoint isVector isSegment isLine isRay isCircle isArc isBox isRect isEdge isFace isMultiline
    isPolygon isPlanarSet isMatrix Matrix PlanarSet Point Vector Segment Line Circle Arc Box Rect Edge Face Ray
    ray_shoot Multiline Polygon Distance BooleanOperations Relations SmartIntersections parseWKT
    isWktString CCW CW ORIENTATION PIx2 INSIDE OUTSIDE BOUNDARY CONTAINS INTERLACE OVERLAP_SAME OVERLAP_OPPOSITE
    NOT_VERTEX START_VERTEX END_VERTEX AnyShape DistanceResult PointLike Shape ShapeJSON AffineMatrix2D
    AffineMatrix3x3 SVGAttributes Orientation Inclusion Overlap LinkedList LinkedListElement CircularLinkedList
    DE9IM DE9IMElement DE9IMMatrix PlanarSetShape PlanarSetKeyedEntry EdgeShape PolygonEdge MultilineEdgeShape
    MultilineEdge NumericPair LoopOfShapes MultiLoopOfShapes WKTResult ToleranceOptions IntersectionPoint
    Intersections VectorJSON BoxLike FlattenError FlattenErrorCode`.split(/\s+/)
);

/** In neither entry of 2.0: reported and left as they are, because no import path in core would work */
const MOVED = new Set(['Inversion', 'inversion']);

const GUIDE = 'see "Box and Rect" in MIGRATION.md';

// ---------------------------------------------------------------------------------------------
// Tree walking and scopes. Written here and not taken from ast-types, whose scopes ignore blocks
// and most TypeScript nodes: a missed shadowing would turn a local function call into `new`.

const SKIPPED_KEYS = new Set(['type', 'loc', 'original', 'comments', 'tokens', 'extra', 'errors', 'range']);

const isNode = value => value !== null && typeof value === 'object' && typeof value.type === 'string';

/** Calls visit(place) for every node; a place is {node, parent: place, key, index}. visit returns false to stop. */
function walk(place, visit) {
    if (visit(place) === false) return;
    for (const key of Object.keys(place.node)) {
        if (SKIPPED_KEYS.has(key)) continue;
        const value = place.node[key];
        if (Array.isArray(value)) {
            value.forEach((node, index) => isNode(node) && walk({node, parent: place, key, index}, visit));
        } else if (isNode(value)) {
            walk({node: value, parent: place, key}, visit);
        }
    }
}

const isFunction = node =>
    /Function|Method|^TS(Call|Construct)|^TSIndexSignature$|^TSConstructorType$/.test(node.type) &&
    node.type !== 'MethodDefinition';

/** Names bound by a declaration target or a parameter */
function patternNames(node, names = []) {
    if (!node) return names;
    switch (node.type) {
        case 'Identifier':
            names.push(node.name);
            break;
        case 'ObjectPattern':
            node.properties.forEach(property => patternNames(property.value || property.argument, names));
            break;
        case 'ArrayPattern':
            node.elements.forEach(element => patternNames(element, names));
            break;
        case 'AssignmentPattern':
            patternNames(node.left, names);
            break;
        case 'TSParameterProperty':
            patternNames(node.parameter, names);
            break;
        default:
            if (/^Rest/.test(node.type)) patternNames(node.argument, names);
    }
    return names;
}

function statementNames(statements, names) {
    for (const statement of statements) {
        const node = /^Export/.test(statement.type) && statement.declaration ? statement.declaration : statement;
        if (node.type === 'VariableDeclaration') {
            node.declarations.forEach(declarator => patternNames(declarator.id, names));
        } else if (node.type === 'ImportDeclaration') {
            (node.specifiers || []).forEach(specifier => names.push((specifier.local || specifier.imported).name));
        } else if (/Declaration$|^TSDeclareFunction$/.test(node.type) && node.id) {
            patternNames(node.id, names);
        }
    }
}

function varNames(root, names) {
    walk({node: root}, ({node}) => {
        if (node !== root && isFunction(node)) return false;
        if (node.type === 'VariableDeclaration' && node.kind === 'var') {
            node.declarations.forEach(declarator => patternNames(declarator.id, names));
        }
    });
}

class Scopes {
    constructor() {
        this.names = new Map();
    }

    /** Names that the node itself brings into scope for the nodes inside it */
    declared(node) {
        let set = this.names.get(node);
        if (set) return set;
        const names = [];
        if (isFunction(node)) {
            (node.params || node.parameters || []).forEach(param => patternNames(param, names));
            if (node.type === 'FunctionExpression') patternNames(node.id, names);
            if (node.body) varNames(node.body, names);
        } else if (node.type === 'Program') {
            statementNames(node.body, names);
            varNames(node, names);
        } else if (/^(BlockStatement|StaticBlock|TSModuleBlock)$/.test(node.type)) {
            statementNames(node.body, names);
        } else if (node.type === 'SwitchStatement') {
            node.cases.forEach(({consequent}) => statementNames(consequent, names));
        } else if (/^For/.test(node.type)) {
            statementNames([node.init || node.left].filter(Boolean), names);
        } else if (node.type === 'CatchClause') {
            patternNames(node.param, names);
        } else if (node.type === 'ClassExpression') {
            patternNames(node.id, names);
        }
        if (node.typeParameters && Array.isArray(node.typeParameters.params)) {
            node.typeParameters.params.forEach(({type, name}) => {
                if (type === 'TSTypeParameter') names.push(typeof name === 'string' ? name : name.name);
            });
        }
        set = new Set(names);
        this.names.set(node, set);
        return set;
    }

    /** The node whose scope declares the name as seen from the place, or null */
    resolve(place, name) {
        for (let at = place.parent; at; at = at.parent) {
            if (this.declared(at.node).has(name)) return at.node;
        }
        return null;
    }
}

const isInside = (place, node) => {
    for (let at = place; at; at = at.parent) if (at.node === node) return true;
    return false;
};

const isWritten = ({key, parent}) =>
    /^(AssignmentExpression|UpdateExpression|AssignmentPattern|ArrayPattern|RestElement)$/.test(parent.node.type)
        ? key !== 'right'
        : key === 'value' && parent.parent.node.type === 'ObjectPattern';

/** False for an identifier that is only a name: a property, an object key, a label... */
function isReference({key, parent}) {
    const node = parent.node;
    if (/^(Optional)?MemberExpression$/.test(node.type)) return key !== 'property' || node.computed;
    if (/^Import(Default|Namespace)?Specifier$|^ExportNamespaceSpecifier$/.test(node.type)) return false;
    if (node.type === 'ExportSpecifier') return key === 'local' && !parent.parent.node.source;
    if (node.type === 'TSQualifiedName') return key !== 'right';
    if (/^(TSEnumMember|TSTypeParameter|MetaProperty|ImportAttribute)$/.test(node.type)) return key === 'initializer';
    return !(key === 'label' || (key === 'key' && !node.computed));
}

// ---------------------------------------------------------------------------------------------

// Recast joins lines with the host line ending before parsing. On Windows each inserted
// CR moves every subsequent offset by one. Map back to the original text before editing.
function restoreOffsets(program, source) {
    if (program.end <= source.length) return;
    const offsets = new Uint32Array(program.end + 1);
    let at = 0;
    for (let i = 0; i < source.length; i++) {
        if (/[\r\n\u2028\u2029]/.test(source[i])) offsets[at++] = i;
        offsets[at++] = i;
    }
    if (at !== program.end) throw new Error('Unexpected parser offsets; the file is left as it was');
    offsets[at] = source.length;

    const seen = new WeakSet();
    walk({node: program}, ({node}) => {
        if (seen.has(node)) return false;
        seen.add(node);
        node.start = offsets[node.start];
        node.end = offsets[node.end];
    });
}

function parse(file, api, options) {
    // <T>value is a type assertion in .ts and a tag in .tsx, so the two need different parsers.
    // jscodeshift always passes a parser, "babel" unless the command line names another one.
    const [, extension] = /\.([^.]+)$/.exec(file.path) || [];
    let parsers = ['babel', 'tsx'];
    if (options.parser && options.parser !== 'babel') parsers = [options.parser];
    else if (/^[mc]?ts$/.test(extension)) parsers = ['ts'];
    else if (extension === 'tsx') parsers = ['tsx'];

    // jscodeshift expands tabs and drops \r before it parses. Spaces of the same length keep the
    // positions in the tree equal to the positions in the file.
    const source = file.source.replace(/\t|\r(?=\n)/g, ' ');
    let error;
    for (const parser of parsers) {
        try {
            const j = api.jscodeshift.withParser(parser);
            const program = j(source).find(j.Program).get().node;
            restoreOffsets(program, source);
            return program;
        } catch (e) {
            error = error || e;
        }
    }
    throw error;
}

/** From the position, because recast leaves some nodes without loc */
const lineOf = (source, {start}) => source.slice(0, start).split('\n').length;

/** Changes of the source text, applied together at the end */
class Edits {
    constructor(source) {
        this.source = source;
        this.list = [];
    }

    replace(start, end, text) {
        this.list.push({start, end, text});
    }

    /** Replaces a node after checking that it is where the tree says it is */
    replaceNode(node, expected, text) {
        if (this.source.slice(node.start, node.end) !== expected) {
            throw new Error(`Cannot find ${expected} at line ${lineOf(this.source, node)}; the file is left as it was`);
        }
        this.replace(node.start, node.end, text);
    }

    /** Removes a statement, with its line when nothing else is on it */
    removeStatement({start, end}) {
        const before = /(^|\n)[ \t]*$/.exec(this.source.slice(0, start));
        const after = /^[ \t]*(\r?\n|$)/.exec(this.source.slice(end));
        if (before && after) {
            this.replace(before.index + before[1].length, end + after[0].length, '');
        } else this.replace(start, end, '');
    }

    /**
     * Replaces the items of a comma-separated list; textsOf(item) gives the new texts of an item,
     * [] to remove it or null to leave it. At least one item has to stay.
     */
    replaceItems(items, textsOf) {
        const texts = items.map(textsOf);
        const isRemoved = i => texts[i] !== null && !texts[i].length;
        let last = items.length - 1;
        while (isRemoved(last)) last--;
        items.forEach((item, i) => {
            if (i > last || texts[i] === null) return;
            if (isRemoved(i)) this.replace(item.start, items[i + 1].start, '');
            else this.replace(item.start, item.end, texts[i].join(', '));
        });
        if (last < items.length - 1) this.replace(items[last].end, items[items.length - 1].end, '');
    }

    /** The new text of a part of the source */
    apply(from = 0, to = this.source.length) {
        const isInsertion = ({start, end}) => Number(start === end);
        const inside = this.list
            .filter(({start, end}) => start >= from && end <= to)
            .sort((a, b) => a.start - b.start || isInsertion(b) - isInsertion(a) || b.end - a.end);
        let text = '';
        let at = from;
        for (const edit of inside) {
            if (edit.start < at) continue; // inside of a part that is already replaced
            text += this.source.slice(at, edit.start) + edit.text;
            at = edit.end;
        }
        return text + this.source.slice(at, to);
    }
}

const isCoreLiteral = node =>
    isNode(node) && /^(String)?Literal$/.test(node.type) && (node.value === MAIN || node.value === COMPAT);

/** The module name node of require('@flatten-js/core') or await import('@flatten-js/core') */
function moduleLiteral(node) {
    if (!node) return null;
    if (node.type === 'AwaitExpression') {
        const call = node.argument;
        if (call.type === 'ImportExpression') return isCoreLiteral(call.source) ? call.source : null;
        return call.type === 'CallExpression' && call.callee.type === 'Import' && isCoreLiteral(call.arguments[0])
            ? call.arguments[0]
            : null;
    }
    return node.type === 'CallExpression' && node.callee.name === 'require' && isCoreLiteral(node.arguments[0])
        ? node.arguments[0]
        : null;
}

const nameOf = node => (node.type === 'Identifier' ? node.name : node.value);

module.exports = function transform(file, api, options = {}) {
    if (!file.source.includes(MAIN)) return undefined;

    const program = parse(file, api, options);
    const scopes = new Scopes();
    const edits = new Edits(file.source);
    const lineEnd = file.source.includes('\r\n') ? '\r\n' : '\n';

    /** message -> lines */
    const reports = new Map();
    const report = (node, message) => {
        if (!reports.has(message)) reports.set(message, new Set());
        reports.get(message).add(lineOf(file.source, node));
    };

    /** Every identifier that refers to a variable or a type, by name */
    const references = new Map();
    const declarators = [];
    const coreLiterals = [];
    const importEquals = [];
    walk({node: program}, place => {
        const {node} = place;
        if (node.type === 'Identifier' && isReference(place)) {
            if (!references.has(node.name)) references.set(node.name, []);
            references.get(node.name).push(place);
        } else if (node.type === 'VariableDeclarator') {
            declarators.push(place);
        } else if (node.type === 'TSImportEqualsDeclaration') {
            importEquals.push(place);
        } else if (isCoreLiteral(node)) {
            coreLiterals.push(place);
        }
    });

    const handledLiterals = new Set();

    /** The places that use the variable, without the declaration itself */
    const usesOf = (name, scope, declaration) =>
        (references.get(name) || []).filter(
            place => scopes.resolve(place, name) === scope && !(declaration && isInside(place, declaration))
        );

    // A library object is what a whole-module import gives: the default Flatten object ("default")
    // or the module namespace. `pinned` is set when 2.0 has what the code needs on the compat entry only.
    const objects = [];
    // A group is a list of names taken from the library in one scope: all the named imports of the
    // file, or one destructuring pattern.
    const groups = [];
    /** Declarations with several variables, some of which are no longer needed */
    const emptied = new Map();
    const importGroup = {scope: program, entries: []};
    groups.push(importGroup);

    // ---- find the imports

    const importPlaces = program.body.filter(node => node.type === 'ImportDeclaration' && isCoreLiteral(node.source));
    for (const declaration of importPlaces) {
        handledLiterals.add(declaration.source);
        for (const specifier of declaration.specifiers || []) {
            const local = (specifier.local || specifier.imported).name;
            const imported = specifier.type === 'ImportSpecifier' ? nameOf(specifier.imported) : null;
            if (specifier.type === 'ImportNamespaceSpecifier' || specifier.type === 'ImportDefaultSpecifier') {
                const isDefault = specifier.type === 'ImportDefaultSpecifier';
                objects.push({
                    isDefault,
                    local,
                    scope: program,
                    node: declaration,
                    specifier,
                    literal: declaration.source
                });
            } else if (imported === 'default') {
                objects.push({
                    isDefault: true,
                    local,
                    scope: program,
                    node: declaration,
                    specifier,
                    literal: declaration.source
                });
            } else {
                const typeOnly = declaration.importKind === 'type' || specifier.importKind === 'type';
                importGroup.entries.push({imported, local, specifier, typeOnly, literal: declaration.source});
            }
        }
    }

    for (const {node} of importEquals) {
        const literal = node.moduleReference.expression;
        if (!isCoreLiteral(literal)) continue;
        handledLiterals.add(literal);
        objects.push({isDefault: false, local: node.id.name, scope: program, node, literal, assigned: true});
    }

    const addPattern = (place, object) => {
        const {node, parent} = place;
        const exported = /^Export/.test(parent.parent.node.type);
        const group = {scope: null, entries: [], place, object};
        for (const property of node.id.properties) {
            const value =
                property.value && property.value.type === 'AssignmentPattern' ? property.value.left : property.value;
            if (!property.key || property.computed || value.type !== 'Identifier') {
                pin(object, property, 'this destructuring takes more than single names from the library');
                continue;
            }
            group.scope = group.scope || scopes.resolve(place, value.name);
            group.entries.push({
                imported: nameOf(property.key),
                local: value.name,
                specifier: property,
                exported,
                hasDefault: value !== property.value
            });
        }
        if (group.scope) groups.push(group);
    };

    const pin = (object, node, reason) => {
        object.pinned = true;
        report(node, `${reason}. The import now uses ${COMPAT}`);
    };

    for (const place of declarators) {
        const {id, init} = place.node;
        const isDefault =
            !!init && init.type === 'MemberExpression' && !init.computed && init.property.name === 'default';
        const literal = moduleLiteral(isDefault ? init.object : init);
        if (!literal) continue;
        handledLiterals.add(literal);
        const object = {isDefault, literal, node: place.node, declarator: place.node};
        objects.push(object);
        if (id.type === 'Identifier') {
            object.local = id.name;
            object.scope = scopes.resolve(place, id.name);
            if (/^Export/.test(place.parent.parent.node.type)) {
                pin(object, id, `${id.name} is exported as a whole object`);
            }
        } else if (id.type === 'ObjectPattern') {
            addPattern(place, object);
        }
    }

    // ---- look at how the library objects are used

    const boxNote = node =>
        report(node, `Box is only a bounding box in 2.0; use Rect where the code needs a shape, ${GUIDE}`);

    const movedNote = node =>
        report(
            node,
            'Inversion is no longer in this package, use @flatten-js/inversion; see "Inversion" in MIGRATION.md'
        );

    /** Calls to turn into `new`: {call, name, className}, name is the identifier to replace */
    const calls = [];

    for (const object of objects) {
        if (!object.local) continue;
        const was1x = object.literal.value === MAIN;
        for (const place of usesOf(object.local, object.scope, object.node)) {
            const {parent, key, node} = place;
            if (parent.node.type === 'TSQualifiedName') {
                const name = parent.node.right.name;
                if (MOVED.has(name)) movedNote(node);
                else if (!MAIN_EXPORTS.has(name))
                    pin(object, node, `${object.local}.${name} is not in the main entry of 2.0`);
                continue;
            }
            if (
                parent.node.type === 'VariableDeclarator' &&
                key === 'init' &&
                parent.node.id.type === 'ObjectPattern'
            ) {
                addPattern(parent, object);
                continue;
            }
            if (!/^(Optional)?MemberExpression$/.test(parent.node.type) || key !== 'object' || parent.node.computed) {
                pin(object, node, `${object.local} is used as a whole object`);
                continue;
            }
            const name = parent.node.property.name;
            if (MOVED.has(name)) {
                movedNote(node);
                continue;
            }
            const isFactory = Object.hasOwn(FACTORIES, name);
            if (name === 'DP_TOL' && !isWritten(parent)) {
                edits.replaceNode(parent.node.property, name, 'Utils.getTolerance()');
                continue;
            }
            if (isFactory && parent.key === 'callee' && parent.parent.node.type === 'CallExpression') {
                calls.push({call: parent.parent.node, name: parent.node.property, className: FACTORIES[name]});
            } else if (isFactory) {
                pin(object, node, `${object.local}.${name} is used as a value, not called`);
            } else if (!MAIN_EXPORTS.has(name)) {
                pin(object, node, `${object.local}.${name} is not in the main entry of 2.0`);
            }
            if (name === 'Box' || name === 'box') {
                // The default object of the compat entry has the 1.x Box, a shape; the main entry does not
                if (object.isDefault)
                    pin(object, node, `${object.local}.Box is the 1.x box, which is also a shape; ${GUIDE}`);
                else if (was1x) boxNote(node);
            }
        }
    }

    // ---- choose the names of the classes and the calls to convert

    /** Can the group declare the name, so that every place in `places` sees it and nothing else changes? */
    const isFree = (name, group, places) => {
        if (scopes.declared(group.scope).has(name)) return false;
        const outside = place => {
            const found = scopes.resolve(place, name);
            return found === null || (found !== group.scope && !isInsideScope(place, found, group.scope));
        };
        const captured = (references.get(name) || []).some(place => isInside(place, group.scope) && outside(place));
        return !captured && places.every(outside);
    };
    /** Is the scope `inner` met before `outer` on the way up from the place? */
    const isInsideScope = (place, inner, outer) => {
        for (let at = place.parent; at; at = at.parent) {
            if (at.node === inner) return true;
            if (at.node === outer) return false;
        }
        return false;
    };

    const className = (group, entry, places) => {
        const wanted = FACTORIES[entry.imported];
        // Another `const {Point} = Flatten` above in the same scope serves too. Not for Box, which is
        // the 1.x class or the 2.0 class depending on where it is taken from.
        const same = groups
            .filter(
                other =>
                    other === group ||
                    (wanted !== 'Box' &&
                        other.scope === group.scope &&
                        (!other.place || (group.place && other.place.node.end < group.place.node.start)))
            )
            .flatMap(({entries}) => entries)
            .map(other => other.added || other)
            .filter(({imported, hasDefault}) => imported === wanted && !hasDefault);
        const usable = same.find(
            ({typeOnly, local}) => !typeOnly && places.every(place => scopes.resolve(place, local) === group.scope)
        );
        if (usable) return {local: usable.local, isNew: false};

        // `import type {Point}` next to `import {point}`: one value import serves both
        const type = same.find(
            ({typeOnly, local}) => typeOnly && places.every(place => scopes.resolve(place, local) === group.scope)
        );
        if (type) {
            type.removed = true;
            return {local: type.local, isNew: true};
        }

        const candidates = [wanted];
        if (entry.local !== entry.imported) candidates.push(entry.local[0].toUpperCase() + entry.local.slice(1));
        candidates.push(`Flatten${wanted}`);
        let local = candidates.find(name => isFree(name, group, places));
        for (let i = 2; !local; i++) if (isFree(`Flatten${wanted}${i}`, group, places)) local = `Flatten${wanted}${i}`;
        scopes.declared(group.scope).add(local);
        return {local, isNew: true};
    };

    for (const group of groups) {
        const {object} = group;
        const declaration = group.place && group.place.node.id;
        for (const entry of [...group.entries]) {
            const {imported, local, specifier, exported} = entry;
            const was1x = (entry.literal || object.literal).value === MAIN;
            if (MOVED.has(imported)) {
                movedNote(specifier);
                continue;
            }
            const uses = usesOf(local, group.scope, declaration || specifier);
            const toCompat = reason => {
                if (object) pin(object, specifier, reason);
                else {
                    entry.toCompat = true;
                    report(specifier, `${reason}. It is now imported from ${COMPAT}`);
                }
            };

            if (imported === 'Box' && (uses.length || exported)) {
                if (object && object.isDefault) {
                    pin(object, specifier, `${local} is the 1.x box, which is also a shape; ${GUIDE}`);
                } else if (was1x) {
                    const created = uses.find(
                        ({key, parent}) => key === 'callee' && parent.node.type === 'NewExpression'
                    );
                    if (created) boxNote(created.node);
                }
            }
            if (!Object.hasOwn(FACTORIES, imported)) {
                if (!MAIN_EXPORTS.has(imported)) toCompat(`${imported} is not in the main entry of 2.0`);
                continue;
            }

            const called = uses.filter(({key, parent}) => key === 'callee' && parent.node.type === 'CallExpression');
            const other = uses.find(place => !called.includes(place));
            const kept = exported || entry.hasDefault || !!other;
            if (kept) {
                const at = other ? other.node : specifier;
                if (object) pin(object, at, `${local} is used as a value, not called`);
                else {
                    entry.toCompat = true;
                    report(at, `${local} is used as a value, not called. It is now imported from ${COMPAT}`);
                }
            }
            if (called.length && imported === 'box') {
                if (object && object.isDefault) {
                    pin(object, called[0].node, `${local}() creates the 1.x box, which is also a shape; ${GUIDE}`);
                } else if (was1x) boxNote(called[0].node);
            }

            if (called.length) {
                const {local: name, isNew} = className(group, entry, called);
                called.forEach(({node, parent}) => calls.push({call: parent.node, name: node, className: name}));
                // The class takes the place of the factory in the list of names
                if (isNew) entry.added = {imported: FACTORIES[imported], local: name};
            }
            if (!kept) entry.removed = true;
        }
    }

    // ---- rewrite the calls

    for (const {call, name, className} of calls) {
        edits.replace(call.start, call.start, 'new ');
        edits.replaceNode(name, name.name, className);
    }

    // ---- rewrite the imports

    const quoted = (literal, source) => {
        const quote = file.source[literal.start];
        return quote + source + quote;
    };
    const setSource = (literal, source) => {
        if (literal.value !== source)
            edits.replaceNode(literal, quoted(literal, literal.value), quoted(literal, source));
    };
    const textOf = ({start, end}) => file.source.slice(start, end);
    /** `{a, b}` in the style of the list the names come from */
    const braces = (names, [first]) => {
        const space =
            /\{\s*$/.test(file.source.slice(0, first.start)) && file.source[first.start - 1] !== '{' ? ' ' : '';
        return `{${space}${names.join(', ')}${space}}`;
    };
    const nameText = ({imported, local}, separator) => (imported === local ? local : `${imported}${separator}${local}`);

    for (const declaration of importPlaces) {
        const entries = importGroup.entries.filter(({literal}) => literal === declaration.source);
        const own = objects.filter(({node}) => node === declaration);
        if (!entries.length && !own.length) continue;

        const named = declaration.specifiers.filter(({type}) => type === 'ImportSpecifier');
        const entryOf = new Map(entries.map(entry => [entry.specifier, entry]));
        /** What the main entry provides of one name; a `{default as Flatten}` has no entry and moves out */
        const mainTexts = specifier => {
            const entry = entryOf.get(specifier);
            if (!entry) return [];
            const texts = entry.added ? [nameText(entry.added, ' as ')] : [];
            if (!entry.removed && !entry.toCompat) texts.push(textOf(specifier));
            return texts;
        };
        const compatTexts = entries.filter(({toCompat, removed}) => toCompat && !removed).map(e => textOf(e.specifier));
        const inMain = named.some(specifier => mainTexts(specifier).length);
        const isUntouched = specifier => {
            const texts = mainTexts(specifier);
            return texts.length === 1 && texts[0] === textOf(specifier);
        };

        if (!own.length && !compatTexts.length && inMain) {
            // The common case: only names inside the braces change
            edits.replaceItems(named, specifier => (isUntouched(specifier) ? null : mainTexts(specifier)));
            setSource(declaration.source, MAIN);
            continue;
        }

        const statements = [];
        const start =
            declaration.importKind && declaration.importKind !== 'value'
                ? `import ${declaration.importKind}`
                : 'import';
        const end = /;$/.test(textOf(declaration)) ? ';' : '';
        const add = (names, source) =>
            statements.push(`${start} ${names} from ${quoted(declaration.source, source)}${end}`);
        for (const {isDefault, pinned, local} of own) {
            add(isDefault && pinned ? local : `* as ${local}`, pinned ? COMPAT : MAIN);
        }
        if (inMain) {
            const list = new Edits(file.source);
            list.replaceItems(named, specifier => (isUntouched(specifier) ? null : mainTexts(specifier)));
            const open = file.source.lastIndexOf('{', named[0].start);
            const close = file.source.indexOf('}', named[named.length - 1].end) + 1;
            add(list.apply(open, close), MAIN);
        }
        if (compatTexts.length) add(braces(compatTexts, named), COMPAT);

        if (statements.length) edits.replace(declaration.start, declaration.end, statements.join(lineEnd));
        else edits.removeStatement(declaration);
    }

    for (const {place, entries, object} of groups) {
        if (!object || !entries.some(({removed, added}) => removed || added)) continue;
        const {properties} = place.node.id;
        const entryOf = new Map(entries.map(entry => [entry.specifier, entry]));
        const texts = property => {
            const {added, removed} = entryOf.get(property) || {};
            if (!added && !removed) return null;
            return [...(added ? [nameText(added, ': ')] : []), ...(removed ? [] : [textOf(property)])];
        };
        const stays = property => texts(property) === null || texts(property).length > 0;
        const {declarations} = place.parent.node;
        if (properties.some(stays)) edits.replaceItems(properties, texts);
        else if (declarations.length > 1) {
            const {node} = place.parent;
            emptied.set(node, [...(emptied.get(node) || []), place.node]);
        } else edits.removeStatement(place.parent.node);
    }
    for (const [statement, unused] of emptied) {
        const isEmpty = node => unused.includes(node);
        if (statement.declarations.every(isEmpty)) edits.removeStatement(statement);
        else edits.replaceItems(statement.declarations, node => (isEmpty(node) ? [] : null));
    }

    for (const {isDefault, pinned, literal, declarator, assigned} of objects) {
        if (!declarator && !assigned) continue;
        setSource(literal, pinned ? COMPAT : MAIN);
        // The main entry has no default export
        if (isDefault && !pinned) edits.replace(declarator.init.object.end, declarator.init.end, '');
    }

    // ---- re-exports, and what is left

    for (const place of coreLiterals) {
        const {node: literal, parent} = place;
        if (handledLiterals.has(literal) || literal.value === COMPAT) continue;
        const {node} = parent;
        if (node.type === 'ExportNamedDeclaration') {
            const isMoved = ({type, local}) => type === 'ExportSpecifier' && MOVED.has(nameOf(local));
            const isMain = specifier =>
                specifier.type !== 'ExportSpecifier' || isMoved(specifier) || MAIN_EXPORTS.has(nameOf(specifier.local));
            node.specifiers.filter(isMoved).forEach(movedNote);
            const moved = node.specifiers.filter(specifier => !isMain(specifier));
            if (!moved.length) continue;
            const names = moved.map(({local}) => nameOf(local)).join(', ');
            report(node, `${names}: not in the main entry of 2.0. Now exported from ${COMPAT}`);
            if (moved.length === node.specifiers.length) {
                setSource(literal, COMPAT);
                continue;
            }
            edits.replaceItems(node.specifiers, specifier => (isMain(specifier) ? null : []));
            const start = node.exportKind === 'type' ? 'export type' : 'export';
            const end = /;$/.test(textOf(node)) ? ';' : '';
            const text = `${start} ${braces(moved.map(textOf), node.specifiers)} from ${quoted(literal, COMPAT)}${end}`;
            edits.replace(node.end, node.end, lineEnd + text);
        } else if (node.type === 'ExportAllDeclaration') {
            report(node, `export * no longer includes the factories (point()...); they are in ${COMPAT}`);
        } else if (/^(Call|New|Import)Expression$/.test(node.type)) {
            report(node, `check this use of ${MAIN} by hand`);
        }
    }

    for (const [message, lines] of reports) {
        api.report(`${lines.size > 1 ? 'lines' : 'line'} ${[...lines].sort((a, b) => a - b).join(', ')}: ${message}`);
    }
    return edits.list.length ? edits.apply() : undefined;
};

module.exports.FACTORIES = FACTORIES;
module.exports.MAIN_EXPORTS = MAIN_EXPORTS;

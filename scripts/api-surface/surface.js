#!/usr/bin/env node
/**
 * Public API surface snapshot (P1.3 of the 2.0 plan).
 *
 * Loads the built entry point and lists every export, and for every class: its base class,
 * static members, prototype methods/getters/setters (own and inherited from non-exported
 * library base classes) and the own fields of a default-constructed instance.
 *
 *   npm run api:surface                          # write api/surface-<version>.json from dist/main.cjs
 *   npm run api:surface -- --check               # exit 1 if the current build differs from the snapshot
 *   npm run api:surface -- --entry <file> --out <file> --check <snapshot>
 *
 * The 1.7.1 snapshot (api/surface-1.7.1.json) is the baseline that phase 4 diffs the 2.0
 * surface against. Run `npm run build` first: the script reads dist/, not src/.
 *
 * Conventions:
 *   - members whose names start with "_" are listed under "internal", not "methods"/"fields":
 *     they are reachable but not public API, so removing them is not a breaking change.
 *   - `length` is Function.prototype.length (declared parameters before the first default).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');

function parseArgs(argv) {
    const opts = {entry: path.join(ROOT, 'dist/main.cjs'), out: null, check: null};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--entry') opts.entry = path.resolve(argv[++i]);
        else if (a === '--out') opts.out = path.resolve(argv[++i]);
        else if (a === '--check') {
            opts.check = true;
            if (argv[i + 1] && !argv[i + 1].startsWith('--')) opts.check = path.resolve(argv[++i]);
        } else {
            console.error(`Unknown argument "${a}"`);
            process.exit(2);
        }
    }
    return opts;
}

const BUILTIN_BASES = new Set([Object, Function, Set, Map, Array, Error]);

const sortObject = obj => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

function isClass(fn) {
    return typeof fn === 'function' && /^class\b/.test(Function.prototype.toString.call(fn));
}

/** Kind of a property descriptor on a prototype or constructor. */
function describeMember(desc) {
    if ('value' in desc) {
        if (typeof desc.value === 'function') {
            return {kind: isClass(desc.value) ? 'class' : 'method', length: desc.value.length};
        }
        return {kind: 'value', type: valueType(desc.value)};
    }
    if (desc.get && desc.set) return {kind: 'accessor'};
    if (desc.get) return {kind: 'getter'};
    return {kind: 'setter'};
}

function valueType(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    if (typeof v === 'function') return isClass(v) ? 'class' : 'function';
    if (typeof v === 'object') return v.constructor && v.constructor !== Object ? v.constructor.name : 'object';
    return typeof v;
}

/** Split own property names of `target` into public and internal member maps. */
function members(target, skip) {
    const pub = {};
    const internal = [];
    for (const name of Object.getOwnPropertyNames(target)) {
        if (skip.includes(name)) continue;
        if (name.startsWith('_')) internal.push(name);
        else pub[name] = describeMember(Object.getOwnPropertyDescriptor(target, name));
    }
    for (const sym of Object.getOwnPropertySymbols(target)) {
        pub[sym.toString()] = describeMember(Object.getOwnPropertyDescriptor(target, sym));
    }
    return {pub: sortObject(pub), internal: internal.sort()};
}

function instanceFields(Cls) {
    let inst;
    try {
        inst = new Cls();
    } catch (e) {
        return null; // constructor requires arguments
    }
    const fields = {};
    const internal = [];
    for (const name of Object.keys(inst)) {
        if (name.startsWith('_')) internal.push(name);
        else fields[name] = valueType(inst[name]);
    }
    return {fields: sortObject(fields), internal: internal.sort()};
}

function describeClass(Cls, bases) {
    const parent = Object.getPrototypeOf(Cls);
    const out = {kind: 'class', length: Cls.length};
    if (parent && parent !== Function.prototype) {
        out.extends = parent.name;
        if (!BUILTIN_BASES.has(parent) && !bases.has(parent.name)) {
            bases.set(parent.name, null); // reserve to stop recursion
            bases.set(parent.name, describeClass(parent, bases));
        }
    }
    const statics = members(Cls, ['length', 'name', 'prototype']);
    const proto = members(Cls.prototype, ['constructor']);
    out.static = statics.pub;
    out.methods = proto.pub;
    const inst = instanceFields(Cls);
    if (inst) out.fields = inst.fields;
    else out.fields = 'n/a: constructor throws without arguments';
    const internal = {
        static: statics.internal,
        methods: proto.internal,
        fields: inst ? inst.internal : []
    };
    if (internal.static.length || internal.methods.length || internal.fields.length) out.internal = internal;
    return out;
}

function describeValue(v, bases, depth = 0) {
    if (isClass(v)) return describeClass(v, bases);
    if (typeof v === 'function') return {kind: 'function', length: v.length};
    if (v !== null && typeof v === 'object' && depth === 0) {
        const entries = {};
        for (const k of Object.keys(v)) entries[k] = describeValue(v[k], bases, depth + 1);
        return {kind: 'object', members: sortObject(entries)};
    }
    if (v !== null && typeof v === 'object') return {kind: 'object', type: valueType(v), keys: Object.keys(v).sort()};
    return {kind: 'constant', type: valueType(v), value: v};
}

function describeExports(mod, bases) {
    const exports = {};
    for (const k of Object.keys(mod)) {
        if (k === 'default' || k === '__esModule') continue;
        exports[k] = describeValue(mod[k], bases);
    }
    return sortObject(exports);
}

/** Default export: record each key and whether it is the same value as the named export. */
function describeDefault(def, mod, bases) {
    if (def === undefined) return null;
    const out = {};
    for (const k of Object.keys(def)) {
        if (k in mod && mod[k] === def[k]) out[k] = 'named export';
        else out[k] = describeValue(def[k], bases, 1);
    }
    return sortObject(out);
}

async function snapshot(entry) {
    const cjs = require(entry);
    const bases = new Map();
    const result = {
        package: null,
        entry: path.relative(ROOT, entry),
        exports: describeExports(cjs, bases),
        default: describeDefault(cjs.default, cjs, bases),
        baseClasses: null
    };
    // The ESM build must expose the same names as the CJS build.
    const mjsPath = entry.replace(/\.cjs$/, '.mjs');
    if (mjsPath !== entry && fs.existsSync(mjsPath)) {
        const esm = await import(require('url').pathToFileURL(mjsPath).href);
        const cjsNames = Object.keys(cjs)
            .filter(k => k !== '__esModule')
            .sort();
        const esmNames = Object.keys(esm).sort();
        result.esmMatchesCjs = JSON.stringify(cjsNames) === JSON.stringify(esmNames);
        if (!result.esmMatchesCjs) {
            result.esmOnly = esmNames.filter(n => !cjsNames.includes(n));
            result.cjsOnly = cjsNames.filter(n => !esmNames.includes(n));
        }
    }
    result.baseClasses = sortObject(Object.fromEntries(bases));
    return result;
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const surface = await snapshot(opts.entry);
    surface.package = `${pkg.name}@${pkg.version}`;
    const text = JSON.stringify(surface, null, 2) + '\n';

    if (opts.check) {
        const file = opts.check === true ? path.join(ROOT, `api/surface-${pkg.version}.json`) : opts.check;
        const expected = fs.readFileSync(file, 'utf8');
        if (expected === text) {
            console.log(`API surface matches ${path.relative(ROOT, file)}`);
            return;
        }
        const tmp = path.join(require('os').tmpdir(), 'flatten-js-surface-current.json');
        fs.writeFileSync(tmp, text);
        console.error(`API surface differs from ${path.relative(ROOT, file)}. Current surface written to ${tmp};`);
        console.error(`compare with: diff ${path.relative(ROOT, file)} ${tmp}`);
        process.exit(1);
    }

    const out = opts.out || path.join(ROOT, `api/surface-${pkg.version}.json`);
    fs.mkdirSync(path.dirname(out), {recursive: true});
    fs.writeFileSync(out, text);
    const classes = Object.values(surface.exports).filter(e => e.kind === 'class').length;
    console.log(
        `Wrote ${path.relative(ROOT, out)}: ${Object.keys(surface.exports).length} exports, ${classes} classes`
    );
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});

/**
 * Golden snapshot comparison (milestone P1.2 of the 2.0 plan).
 *
 * compare(expected, actual) returns a list of differences between a recorded result and a
 * recomputed one. Comparison is exact: same numbers, same order, same keys. The one exception
 * follows the snapshot conventions: a crash inside the library ({"$error", "type"} with a type
 * other than "Error") matches any crash of the same type, because its message is engine wording.
 */

/** Make a recomputed result look exactly like one read back from a snapshot file (-0 becomes 0). */
export function normalize(value) {
    return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

const isObject = v => v !== null && typeof v === 'object';
const isCrash = v => isObject(v) && '$error' in v && v.type !== 'Error';

function show(v) {
    const s = v === undefined ? 'missing' : JSON.stringify(v);
    return s.length > 200 ? s.slice(0, 200) + `… (${s.length} chars)` : s;
}

/**
 * @param expected recorded value
 * @param actual recomputed value, already normalized
 * @param {string} path where the values sit, for messages
 * @returns {{path: string, expected: string, actual: string}[]}
 */
export function compare(expected, actual, path = '') {
    const diffs = [];
    const walk = (e, a, p) => {
        if (isCrash(e) && isObject(a) && '$error' in a && a.type === e.type) return;
        if (Array.isArray(e) && Array.isArray(a)) {
            if (e.length !== a.length) {
                diffs.push({path: `${p}.length`, expected: show(e.length), actual: show(a.length)});
            }
            for (let i = 0; i < Math.min(e.length, a.length); i++) walk(e[i], a[i], `${p}[${i}]`);
            return;
        }
        if (isObject(e) && isObject(a) && !Array.isArray(e) && !Array.isArray(a)) {
            const keys = Object.keys(e);
            const actualKeys = Object.keys(a);
            if (keys.join('\u0000') !== actualKeys.join('\u0000')) {
                const missing = keys.filter(k => !(k in a));
                const extra = actualKeys.filter(k => !(k in e));
                if (missing.length || extra.length) {
                    diffs.push({
                        path: p || '(root)',
                        expected: `keys ${show(keys)}`,
                        actual: `keys ${show(actualKeys)}`
                    });
                } else {
                    diffs.push({
                        path: p || '(root)',
                        expected: `key order ${show(keys)}`,
                        actual: `key order ${show(actualKeys)}`
                    });
                }
            }
            for (const k of keys) if (k in a) walk(e[k], a[k], `${p}.${k}`);
            return;
        }
        if (!Object.is(e, a) || isObject(e) || isObject(a)) {
            diffs.push({path: p || '(root)', expected: show(e), actual: show(a)});
        }
    };
    walk(expected, actual, path);
    return diffs;
}

/** Human-readable failure message for a list of differences. */
export function formatDiffs(diffs, max = 10) {
    const lines = diffs.slice(0, max).map(d => `  ${d.path}\n    expected ${d.expected}\n    actual   ${d.actual}`);
    if (diffs.length > max) lines.push(`  … and ${diffs.length - max} more`);
    return `${diffs.length} difference(s) from the 1.7.1 snapshot:\n${lines.join('\n')}`;
}

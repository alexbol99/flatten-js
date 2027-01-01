/**
 * Runs every @example of the public API comments (P5.1), so that the examples of the docs site keep working.
 *
 * An example is a complete script: it imports what it uses from '@flatten-js/core'. A line written as
 * `expression; // => value` is checked: the expression must equal the value.
 */
import {readFileSync, readdirSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {expect} from 'chai';
import * as core from '../../index';

const SRC = fileURLToPath(new URL('../../src', import.meta.url));

/** The @example blocks of a source file: the code and the line it starts at */
function examplesOf(file) {
    const lines = readFileSync(file, 'utf8').split('\n');
    const examples = [];
    let code;
    lines.forEach((line, index) => {
        if (/^\s*\* @example\s*$/.test(line)) {
            code = [];
            examples.push({line: index + 1, code});
        } else if (code && /^\s*(\*\/|\* @\w)/.test(line)) {
            code = undefined;
        } else if (code) {
            code.push(line.replace(/^\s*\* ?/, ''));
        }
    });
    return examples.map(({line, code}) => ({line, code: code.join('\n')}));
}

/** The example as a function body: the import reads from `core`, and the `// =>` lines call `check` */
function toScript(code) {
    return code
        .replace(/^import (\{[^}]*\}) from '@flatten-js\/core';$/gm, 'const $1 = core;')
        .replace(/^(\s*)(.+); \/\/ => (.+)$/gm, (_, indent, expression, value) => {
            return `${indent}check(${expression}, ${value});`;
        });
}

const examples = readdirSync(SRC, {recursive: true})
    .filter(name => name.endsWith('.ts'))
    .sort()
    .flatMap(name => examplesOf(join(SRC, name)).map(example => ({file: join(SRC, name), ...example})));

describe('#Examples of the API docs', function () {
    it('finds the examples', function () {
        expect(examples.length).to.be.above(20);
    });

    for (const {file, line, code} of examples) {
        it(`${relative(SRC, file)}:${line}`, function () {
            let checks = 0;
            const check = (actual, expected) => {
                checks++;
                if (typeof expected === 'number') expect(actual).to.be.closeTo(expected, 1e-9);
                else expect(actual).to.deep.equal(expected);
            };
            expect(code, 'imports from @flatten-js/core').to.match(/^import \{.*\} from '@flatten-js\/core';$/m);
            new Function('core', 'check', toScript(code))(core, check);
            expect(checks, 'number of "// =>" lines').to.be.above(0);
        });
    }
});

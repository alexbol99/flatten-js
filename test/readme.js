'use strict';

// Runs every js example of README.md: what it logs must match the comment after each console.log

import {readFileSync} from 'node:fs';
import {format} from 'node:util';
import {expect} from 'chai';
import * as main from '../index';
import * as compat from '../src/compat/index';

const ENTRIES = {'@flatten-js/core': main, '@flatten-js/core/compat': compat};
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const EXAMPLES = [...README.matchAll(/^```js\n([\s\S]*?)^```$/gm)].map(match => match[1]);

// `import Default, {a, b} from 'entry';` -> const declarations
const importsToConst = code =>
    code.replace(
        /^import (?:(\w+), )?\{([^}]*)\} from '([^']+)';$/gm,
        (_, defaultName, names, entry) =>
            `const {${defaultName ? `default: ${defaultName}, ` : ''}${names}} = ENTRIES['${entry}'];`
    );

describe('#README', function () {
    it('has examples', function () {
        expect(EXAMPLES).to.have.length.above(5);
    });
    EXAMPLES.forEach((code, i) => {
        it(`example ${i + 1} prints what its comments say`, function () {
            const expected = [...code.matchAll(/console\.log\(.*\); \/\/ (.*)$/gm)].map(match => match[1]);
            const printed = [];
            const log = (...args) => printed.push(format(...args).replace(/^\[ (.*) \]$/, '[$1]'));
            new Function('ENTRIES', 'console', importsToConst(code))(ENTRIES, {log});
            expect(printed).to.deep.equal(expected);
        });
    });
});

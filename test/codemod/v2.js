'use strict';

// The codemod of MIGRATION.md, "Codemod": codemod/v2.cjs, run through the parsers of jscodeshift.

import fs from 'node:fs';
import {expect} from 'chai';
import jscodeshift from 'jscodeshift';
import transform from '../../codemod/v2.cjs';
import * as Main from '../../index';
import * as Compat from '../../src/compat/index';

/** Runs the codemod; returns the new source (the same source if nothing changed) and the reports */
function run(source, path = 'file.js') {
    const reports = [];
    // jscodeshift passes parser: 'babel' when the command line names none
    const api = {jscodeshift, j: jscodeshift, stats: () => {}, report: message => reports.push(message)};
    const output = transform({source, path}, api, {parser: 'babel'});
    return {output: output === undefined ? source : output, reports};
}

function check(before, after, path) {
    const {output, reports} = run(before, path);
    expect(output).to.equal(after);
    // A second run has nothing to do
    expect(run(output, path).output).to.equal(after);
    return reports;
}

describe('#Codemod v2', function () {
    describe('named factories', function () {
        it('turns calls into new and imports the classes', function () {
            const reports = check(
                `import {point, segment} from '@flatten-js/core';\nconst s = segment(point(0, 0), point(4, 0));\n`,
                `import {Point, Segment} from '@flatten-js/core';\nconst s = new Segment(new Point(0, 0), new Point(4, 0));\n`
            );
            expect(reports).to.deep.equal([]);
        });
        it('uses a class that is already imported, under its local name', function () {
            check(
                `import { Point as P, point, Polygon } from "@flatten-js/core"\nP; point(1, 2).translate(3, 4)\n`,
                `import { Point as P, Polygon } from "@flatten-js/core"\nP; new P(1, 2).translate(3, 4)\n`
            );
            check(
                `import {Point} from '@flatten-js/core';\nimport {point as p} from '@flatten-js/core';\np(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nnew Point(1, 2);\n`
            );
        });
        it('makes one value import of a type import and a factory', function () {
            check(
                `import type {Point} from '@flatten-js/core';\nimport {point} from '@flatten-js/core';\nconst p: Point = point(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nconst p: Point = new Point(1, 2);\n`,
                'file.ts'
            );
            check(
                `import {type Point, point} from '@flatten-js/core';\nconst p: Point = point(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nconst p: Point = new Point(1, 2);\n`,
                'file.ts'
            );
        });
        it('picks another name when the class name is taken', function () {
            check(
                `import {point} from '@flatten-js/core';\nimport {Point} from './my-point';\npoint(1, 2);\n`,
                `import {Point as FlattenPoint} from '@flatten-js/core';\nimport {Point} from './my-point';\nnew FlattenPoint(1, 2);\n`
            );
            check(
                `import {point} from '@flatten-js/core';\nconst f = Point => point(Point, 2);\n`,
                `import {Point as FlattenPoint} from '@flatten-js/core';\nconst f = Point => new FlattenPoint(Point, 2);\n`
            );
            check(
                `import {segment as seg} from '@flatten-js/core';\ninterface Segment { a: number }\nseg(1, 2, 3, 4);\n`,
                `import {Segment as Seg} from '@flatten-js/core';\ninterface Segment { a: number }\nnew Seg(1, 2, 3, 4);\n`,
                'file.ts'
            );
        });
        it('leaves other variables and properties of the same name alone', function () {
            const rest = [
                `{ const point = x => x; point(3); }`,
                `[1].map(point => point(1));`,
                `for (const point of []) point(1);`,
                `try {} catch (point) { point(1); }`,
                `function f(a) { point(1); if (a) { var point = a; } }`,
                `switch (1) { case 1: let point = String; point(1); }`,
                `const o = {point: 1, m() { return this.point(1); }};`,
                `o.point(1, 2);`
            ].join('\n');
            check(
                `import {point} from '@flatten-js/core';\npoint(1, 2);\n${rest}\n`,
                `import {Point} from '@flatten-js/core';\nnew Point(1, 2);\n${rest}\n`
            );
        });
        it('keeps a factory that is used as a value on the compat entry, and reports it', function () {
            const reports = check(
                `import {point, vector} from '@flatten-js/core';\nps.map(point);\nvector(1, 2);\n`,
                `import {Vector} from '@flatten-js/core';\nimport {point} from '@flatten-js/core/compat';\nps.map(point);\nnew Vector(1, 2);\n`
            );
            expect(reports).to.have.length(1);
            expect(reports[0]).to.match(/^line 2: point is used as a value, not called/);
            check(
                `import {point} from '@flatten-js/core';\nexport {point};\n`,
                `import {point} from '@flatten-js/core/compat';\nexport {point};\n`
            );
            check(
                `import {point} from '@flatten-js/core';\nuse({point});\npoint(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nimport {point} from '@flatten-js/core/compat';\nuse({point});\nnew Point(1, 2);\n`
            );
        });
        it('removes an unused factory, with the import when nothing is left', function () {
            check(
                `import {point, Polygon, segment} from '@flatten-js/core';\nnew Polygon();\n`,
                `import {Polygon} from '@flatten-js/core';\nnew Polygon();\n`
            );
            check(`// top\nimport {point} from '@flatten-js/core';\nf();\n`, `// top\nf();\n`);
        });
        it('takes the code off the compat entry too', function () {
            check(
                `import {point} from '@flatten-js/core/compat';\npoint(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nnew Point(1, 2);\n`
            );
        });
        it('moves the 1.x type names to the compat entry', function () {
            const reports = check(
                `import type {Point, DE9IM_matrix} from '@flatten-js/core';\n`,
                `import type {Point} from '@flatten-js/core';\nimport type {DE9IM_matrix} from '@flatten-js/core/compat';\n`,
                'file.ts'
            );
            expect(reports).to.have.length(1);
        });
        it('reports a Box that the code creates', function () {
            const reports = check(
                `import {box, Point} from '@flatten-js/core';\nbox(0, 0, 1, 1);\n`,
                `import {Box, Point} from '@flatten-js/core';\nnew Box(0, 0, 1, 1);\n`
            );
            expect(reports).to.have.length(1);
            expect(reports[0]).to.match(/^line 2: Box is only a bounding box/);
        });
    });

    describe('the Flatten object', function () {
        it('becomes a namespace import, for values and types', function () {
            const reports = check(
                `import Flatten from '@flatten-js/core';\nconst f = (p: Flatten.Polygon): Flatten.Box => p.box;\nf(new Flatten.Polygon([Flatten.point(1, 2)]));\n`,
                `import * as Flatten from '@flatten-js/core';\nconst f = (p: Flatten.Polygon): Flatten.Box => p.box;\nf(new Flatten.Polygon([new Flatten.Point(1, 2)]));\n`,
                'file.ts'
            );
            expect(reports).to.deep.equal([]);
        });
        it('is split from the named imports', function () {
            check(
                `import Flatten, {point} from '@flatten-js/core';\nFlatten.Utils; point(1, 2);\n`,
                `import * as Flatten from '@flatten-js/core';\nimport {Point} from '@flatten-js/core';\nFlatten.Utils; new Point(1, 2);\n`
            );
            check(
                `import {default as Flatten, Point} from '@flatten-js/core';\nFlatten.point(1, 2);\n`,
                `import * as Flatten from '@flatten-js/core';\nimport {Point} from '@flatten-js/core';\nnew Flatten.Point(1, 2);\n`
            );
        });
        it('is converted in a namespace import', function () {
            check(
                `import * as F from '@flatten-js/core';\nF.arc(F.point(1, 2), 3);\n`,
                `import * as F from '@flatten-js/core';\nnew F.Arc(new F.Point(1, 2), 3);\n`
            );
        });
        it('is converted in destructuring', function () {
            check(
                `import Flatten from '@flatten-js/core';\nlet {Polygon} = Flatten;\nlet {point, circle, Ray} = Flatten;\ncircle(point(1, 2), 3);\n`,
                `import * as Flatten from '@flatten-js/core';\nlet {Polygon} = Flatten;\nlet {Point, Circle, Ray} = Flatten;\nnew Circle(new Point(1, 2), 3);\n`
            );
            // The class comes from an earlier destructuring of the same scope
            check(
                `import * as Flatten from '@flatten-js/core';\nlet {Point} = Flatten;\nlet {point} = Flatten;\nfunction f() { const {Point, point: p} = Flatten; p(1, 2); }\npoint(1, 2);\n`,
                `import * as Flatten from '@flatten-js/core';\nlet {Point} = Flatten;\nfunction f() { const {Point} = Flatten; new Point(1, 2); }\nnew Point(1, 2);\n`
            );
        });
        it('is converted in CommonJS', function () {
            check(
                `const Flatten = require('@flatten-js/core').default;\nFlatten.point(1, 2);\n`,
                `const Flatten = require('@flatten-js/core');\nnew Flatten.Point(1, 2);\n`
            );
            check(
                `const {point} = require('@flatten-js/core');\npoint(1, 2);\n`,
                `const {Point} = require('@flatten-js/core');\nnew Point(1, 2);\n`
            );
            check(
                `import F = require('@flatten-js/core');\nF.point(1, 2);\n`,
                `import F = require('@flatten-js/core');\nnew F.Point(1, 2);\n`,
                'file.ts'
            );
            check(
                `const {point} = await import('@flatten-js/core');\npoint(1, 2);\n`,
                `const {Point} = await import('@flatten-js/core');\nnew Point(1, 2);\n`,
                'file.mjs'
            );
        });
        it('replaces reading of DP_TOL', function () {
            check(
                `import Flatten from '@flatten-js/core';\nconst a = 2 * Flatten.DP_TOL;\n`,
                `import * as Flatten from '@flatten-js/core';\nconst a = 2 * Flatten.Utils.getTolerance();\n`
            );
        });
        it('stays on the compat entry for what only 1.x has', function () {
            for (const code of [
                `Flatten.DP_TOL = 1e-3;`,
                `use(Flatten);`,
                `Flatten[name](1, 2);`,
                `ps.map(Flatten.point);`,
                `const b = new Flatten.Box(0, 0, 1, 1);`,
                `const {Point, ...rest} = Flatten;`
            ]) {
                const reports = check(
                    `import Flatten from '@flatten-js/core';\n${code}\n`,
                    `import Flatten from '@flatten-js/core/compat';\n${code}\n`
                );
                expect(reports, code).to.have.length(1);
                expect(reports[0], code).to.match(/^line 2: /);
            }
            check(
                `const Flatten = require('@flatten-js/core').default;\nconst {box} = Flatten;\nbox(0, 0, 1, 1);\n`,
                `const Flatten = require('@flatten-js/core/compat').default;\nconst {Box} = Flatten;\nnew Box(0, 0, 1, 1);\n`
            );
        });
    });

    describe('the rest of the file', function () {
        it('moves re-exported factories to the compat entry', function () {
            const reports = check(
                `export {point, Point} from '@flatten-js/core';\n`,
                `export {Point} from '@flatten-js/core';\nexport {point} from '@flatten-js/core/compat';\n`
            );
            expect(reports).to.have.length(1);
        });
        it('keeps edits aligned after mixed line endings on Windows', function () {
            check(
                "// header\r\nimport {point} from '@flatten-js/core';\n\nconst p = point(2, 3);\r\n",
                "// header\r\nimport {Point} from '@flatten-js/core';\n\nconst p = new Point(2, 3);\r\n"
            );
        });
        it('keeps formatting, comments, tabs and line ends', function () {
            check(
                `// header\r\nimport {\r\n\tpoint, // a point\r\n\tPolygon\r\n} from '@flatten-js/core';\r\n\r\nif (a) {\r\n\t/* one */ point( 1,\t// x\r\n\t\t2 );\r\n\tconst s = [...(b ?? [])]\r\n}\r\n`,
                `// header\r\nimport {\r\n\tPoint, // a point\r\n\tPolygon\r\n} from '@flatten-js/core';\r\n\r\nif (a) {\r\n\t/* one */ new Point( 1,\t// x\r\n\t\t2 );\r\n\tconst s = [...(b ?? [])]\r\n}\r\n`
            );
        });
        it('reads type assertions in .ts and JSX in .tsx and .js', function () {
            const lines = code => [
                `import {point} from '@flatten-js/core';\n${code('point')}\n`,
                `import {Point} from '@flatten-js/core';\n${code('new Point')}\n`
            ];
            check(...lines(f => `const p = <any>${f}(1, 2);`), 'file.ts');
            check(...lines(f => `const p = <A p={${f}(1, 2) satisfies B} />;`), 'file.tsx');
            check(...lines(f => `const p = <A p={${f}(1, 2)} />;`), 'file.js');
        });
        it('does not touch files that do not use the library, or already use 2.0', function () {
            for (const source of [
                `import {point} from './point';\npoint(1, 2);\n`,
                `import {Point} from '@flatten-js/core';\nnew Point(1, 2);\n`,
                `const dependencies = {'@flatten-js/core': '1.7.1'};\n`
            ]) {
                expect(check(source, source)).to.deep.equal([]);
            }
        });
    });

    it('reports Inversion, which is in neither entry, and leaves it as it is', function () {
        for (const [before, after] of [
            [
                `import {Inversion, point} from '@flatten-js/core';\nnew Inversion(c).inverse(point(1, 2));\n`,
                `import {Inversion, Point} from '@flatten-js/core';\nnew Inversion(c).inverse(new Point(1, 2));\n`
            ],
            [`import {inversion} from '@flatten-js/core';\ninversion(c);\n`],
            [`export {Inversion} from '@flatten-js/core';\n`],
            [
                `import Flatten from '@flatten-js/core';\nFlatten.inversion(c);\n`,
                `import * as Flatten from '@flatten-js/core';\nFlatten.inversion(c);\n`
            ]
        ]) {
            const reports = check(before, after || before);
            expect(reports).to.have.length(1);
            expect(reports[0]).to.include('@flatten-js/inversion');
        }
        const typed = `import * as Flatten from '@flatten-js/core';\nlet i: Flatten.Inversion;\n`;
        expect(check(typed, typed, 'file.ts')).to.have.length(1);
    });

    it('knows the exports of both entries', function () {
        const source = fs.readFileSync(new URL('../../index.ts', import.meta.url), 'utf8');
        const types = [...source.matchAll(/^export type \{([^}]*)\}/gm)].flatMap(([, names]) =>
            names.split(',').map(name => name.replace(/.* as /, '').trim())
        );
        expect(types).to.include('AnyShape');
        expect([...transform.MAIN_EXPORTS].sort()).to.deep.equal([...Object.keys(Main), ...types].sort());

        const compatOnly = Object.keys(Compat).filter(name => !(name in Main) && name !== 'default');
        expect(Object.keys(transform.FACTORIES).sort()).to.deep.equal(compatOnly.sort());
        for (const [factory, className] of Object.entries(transform.FACTORIES)) {
            expect(Compat[factory], factory).to.be.a('function');
            expect(Main[className], className).to.be.a('function');
        }
    });
});

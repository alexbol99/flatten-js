'use strict';

import {expect} from 'chai';
import {convertToString} from '../../src/utils/attributes';

describe('#SVG attributes', function () {
    it('Writes the default stroke when called without attributes', function () {
        expect(convertToString()).to.equal(`stroke="black" `);
        expect(convertToString({})).to.equal(`stroke="black" `);
        expect(convertToString(null)).to.equal(`stroke="black" `);
    });
    it('Overrides the default stroke in place', function () {
        expect(convertToString({stroke: 'green', id: 'a'})).to.equal(`stroke="green" id="a" `);
    });
    it('Uses the default stroke when stroke is undefined', function () {
        expect(convertToString({id: 'a', stroke: undefined})).to.equal(`id="a" stroke="black" `);
    });
    it('Leaves stroke out when stroke is null', function () {
        expect(convertToString({stroke: null, fill: 'red'})).to.equal(`fill="red" `);
    });
    it('Converts camelCase keys to kebab-case and className to class', function () {
        const str = convertToString({id: 'test', className: 'test', strokeWidth: 5});
        expect(str).to.equal(`id="test" class="test" stroke-width="5" stroke="black" `);
    });
    it('Writes null values as valueless attributes and skips undefined', function () {
        const str = convertToString({id: 'test', strokeWidth: 5, disabled: null, hidden: undefined});
        expect(str).to.equal(`id="test" stroke-width="5" disabled stroke="black" `);
    });
    it('Keeps SVG camelCase attribute names', function () {
        const str = convertToString({
            viewBox: '0 0 10 10',
            preserveAspectRatio: 'none',
            gradientUnits: 'userSpaceOnUse'
        });
        expect(str).to.equal(
            `viewBox="0 0 10 10" preserveAspectRatio="none" gradientUnits="userSpaceOnUse" stroke="black" `
        );
    });
    it('Maps xlink, xml and xmlns names to namespaced attributes', function () {
        const str = convertToString({
            xlinkHref: '#a',
            xmlSpace: 'preserve',
            xmlnsXlink: 'http://www.w3.org/1999/xlink'
        });
        expect(str).to.equal(
            `xlink:href="#a" xml:space="preserve" xmlns:xlink="http://www.w3.org/1999/xlink" stroke="black" `
        );
    });
    it('Writes keys that are not plain camelCase words as given', function () {
        const str = convertToString({'data-id': 'a', 'xlink:href': '#b', my_attr: 1, _: 2});
        expect(str).to.equal(`data-id="a" xlink:href="#b" my_attr="1" _="2" stroke="black" `);
    });
    it('Escapes values', function () {
        expect(convertToString({id: `a"b<c>&d`})).to.equal(`id="a&quot;b&lt;c&gt;&amp;d" stroke="black" `);
    });
    it('Reads only own keys', function () {
        const attrs = Object.assign(Object.create({inherited: 'x'}), {id: 'a'});
        expect(convertToString(attrs)).to.equal(`id="a" stroke="black" `);
    });
    it('Accepts keys that used to clash with helper method names', function () {
        expect(convertToString({toAttrString: 1})).to.equal(`to-attr-string="1" stroke="black" `);
    });
});

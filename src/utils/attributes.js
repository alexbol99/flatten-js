/**
 * Builds the attribute string of an SVG element from a plain object.
 *
 * - Keys are written in kebab-case (`strokeWidth` -> `stroke-width`), except
 *   `className` (-> `class`), SVG's own camelCase attributes (`viewBox`,
 *   `preserveAspectRatio`, ...), and `xlink`/`xml`/`xmlns` names
 *   (`xlinkHref` -> `xlink:href`). Keys that are not plain camelCase words
 *   (`data-id`, `xlink:href`, `my_attr`) are written as given.
 * - Values are escaped for a double-quoted attribute (`& < > "`).
 * - `undefined` skips the attribute; `null` writes it without a value.
 * - `stroke` defaults to `"black"`. Pass `stroke: null` to leave it out.
 * - Only the object's own enumerable keys are read.
 */

const DEFAULT_STROKE = 'black';

// SVG attributes whose names are camelCase in the spec and must not be converted.
const SVG_CAMEL_CASE = new Set([
    'attributeName',
    'attributeType',
    'baseFrequency',
    'calcMode',
    'clipPathUnits',
    'diffuseConstant',
    'edgeMode',
    'filterUnits',
    'gradientTransform',
    'gradientUnits',
    'kernelMatrix',
    'kernelUnitLength',
    'keyPoints',
    'keySplines',
    'keyTimes',
    'lengthAdjust',
    'limitingConeAngle',
    'markerHeight',
    'markerUnits',
    'markerWidth',
    'maskContentUnits',
    'maskUnits',
    'numOctaves',
    'pathLength',
    'patternContentUnits',
    'patternTransform',
    'patternUnits',
    'pointsAtX',
    'pointsAtY',
    'pointsAtZ',
    'preserveAlpha',
    'preserveAspectRatio',
    'primitiveUnits',
    'refX',
    'refY',
    'repeatCount',
    'repeatDur',
    'requiredExtensions',
    'specularConstant',
    'specularExponent',
    'spreadMethod',
    'startOffset',
    'stdDeviation',
    'stitchTiles',
    'surfaceScale',
    'systemLanguage',
    'tableValues',
    'targetX',
    'targetY',
    'textLength',
    'viewBox',
    'xChannelSelector',
    'yChannelSelector',
    'zoomAndPan'
]);

const CAMEL_WORD = /^[A-Za-z][A-Za-z0-9]*$/;
const NAMESPACED = /^(xmlns|xlink|xml)([A-Z].*)$/;
const KEBAB_PARTS = /[A-Z]{2,}(?=[A-Z][a-z]+[0-9]*|\b)|[A-Z]?[a-z]+[0-9]*|[A-Z]|[0-9]+/g;

const ESCAPES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'};

function escapeValue(value) {
    return String(value).replace(/[&<>"]/g, ch => ESCAPES[ch]);
}

function kebabCase(str) {
    return str.match(KEBAB_PARTS).join('-').toLowerCase();
}

function toSVGName(key) {
    if (key === 'className') return 'class';
    if (!CAMEL_WORD.test(key) || SVG_CAMEL_CASE.has(key)) return key;
    const ns = key.match(NAMESPACED);
    if (ns) return `${ns[1]}:${ns[2][0].toLowerCase()}${ns[2].slice(1)}`;
    return kebabCase(key);
}

function attrString(key, value) {
    const name = toSVGName(key);
    return value === null ? `${name} ` : `${name}="${escapeValue(value)}" `;
}

/**
 * Converts an object of attributes into an SVG attribute string.
 * @param {Object} [attrs] - attributes, e.g. {stroke: "red", strokeWidth: 2}
 * @returns {string}
 */
export function convertToString(attrs) {
    let str = '';
    let hasStroke = false;
    if (attrs != null) {
        for (const key of Object.keys(attrs)) {
            let value = attrs[key];
            if (key === 'stroke') {
                hasStroke = true;
                if (value === null) continue;
                value ??= DEFAULT_STROKE;
            }
            if (value !== undefined) str += attrString(key, value);
        }
    }
    if (!hasStroke) str += attrString('stroke', DEFAULT_STROKE);
    return str;
}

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

const ESCAPES: Record<string, string> = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'};

function escapeValue(value: unknown): string {
    return String(value).replace(/[&<>"]/g, ch => ESCAPES[ch]);
}

function kebabCase(str: string): string {
    // toSVGName passes only CAMEL_WORD keys, which always match
    return str.match(KEBAB_PARTS)!.join('-').toLowerCase();
}

function toSVGName(key: string): string {
    if (key === 'className') return 'class';
    if (!CAMEL_WORD.test(key) || SVG_CAMEL_CASE.has(key)) return key;
    const ns = key.match(NAMESPACED);
    if (ns) return `${ns[1]}:${ns[2][0].toLowerCase()}${ns[2].slice(1)}`;
    return kebabCase(key);
}

function attrString(key: string, value: unknown): string {
    const name = toSVGName(key);
    return value === null ? `${name} ` : `${name}="${escapeValue(value)}" `;
}

/**
 * Attributes of an SVG element, as accepted by the <code>svg()</code> methods. Any other attribute may be given
 * too: a camelCase name is written in kebab-case, for example <code>strokeDasharray</code> as
 * <code>stroke-dasharray</code>, and values are escaped.
 */
export interface SVGAttributes {
    /** Radius of the circle that draws a point, 3 by default */
    r?: number;
    /** Stroke color, "black" by default; <code>null</code> leaves the attribute out */
    stroke?: string | number | null;
    /** Stroke width */
    strokeWidth?: number;
    /** Fill color */
    fill?: string | number;
    /** Fill rule of a path */
    fillRule?: 'nonzero' | 'evenodd';
    /** Fill opacity, from 0 to 1 */
    fillOpacity?: number;
    /** id of the element */
    id?: string;
    /** Written as the <code>class</code> attribute */
    className?: string;
    [attribute: string]: string | number | null | undefined;
}

/**
 * Converts an object of attributes into an SVG attribute string.
 * @param [attrs] - attributes, e.g. {stroke: "red", strokeWidth: 2}
 */
export function convertToString(attrs?: SVGAttributes | null): string {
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

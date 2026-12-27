/*! markupeditor-plugin {"name":"HTMLFrontMatter","type":"codeview"} */
import { MU, Selection, TextSelection, NodeSelection, __parseFromClipboard, Plugin } from './markup-editor.js';

const sheet = new CSSStyleSheet();sheet.replaceSync("/* Allow the PDF exporter to hide the tabs and outline when the\n   rendered block is selected. */\n\n#editor.Markup-exporting .htmlfrontmatter-mode-toggle {\n  display: none;\n}\n#editor.Markup-exporting pre:has(.htmlfrontmatter-rendered-selected) {\n  outline: none;\n}\n\n/* Rendered mode: only the <code> content collapses; the <pre> stays a\n   normal, visible box since it hosts the rendered box and tabs as real DOM\n   children.\n   Unlike Mermaid's equivalent rule, this is NOT keyed off a static\n   language-html class present in the schema's own toDOM output -- language\n   alone doesn't distinguish a position-0 preamble block from any other\n   html-language code_block elsewhere in the document, and only the former\n   should ever render live. Hiding is opt-in, driven entirely by JS toggling\n   .htmlfrontmatter-hidden-code once a HTMLFrontMatterView instance confirms both\n   the language AND the position-0 constraint. */\npre > code.htmlfrontmatter-hidden-code {\n  font-size: 0;\n  line-height: 0;\n}\n\n.htmlfrontmatter-hidden-code::selection {\n  background: transparent;\n}\n\n.htmlfrontmatter-hide-caret {\n  caret-color: transparent;\n}\n\n.htmlfrontmatter-mode-toggle {\n  position: absolute;\n  bottom: 100%;\n  font-size: 0.75rem;\n  padding: 2px 6px;\n  border: none;\n  border-radius: 4px 4px 0 0;\n  cursor: pointer;\n  opacity: 0.6;\n  color: white;\n  background: var(--Markup-accent-color, blue);\n}\n\n.htmlfrontmatter-mode-toggle:hover {\n  opacity: 0.9;\n}\n\n.htmlfrontmatter-mode-toggle-active {\n  opacity: 0.9;\n}\n\n/* Applied when the code_block is too close to the top of the view for a tab to fit above */\n.htmlfrontmatter-mode-toggle-below {\n  bottom: auto;\n  top: 100%;\n  border-radius: 0 0 4px 4px;\n}\n\n/* Matches markupeditor-base's .Markup-menuitem-active (toolbar.css) */\n@media (prefers-color-scheme: dark) {\n  .htmlfrontmatter-mode-toggle {\n    background: var(--Markup-accent-color, lightblue);\n    color: black;\n  }\n}\n\n/* Dashed outline for the rendered block when selected, on pre itself (the\n   visible box, padded by the app's own markupeditor-app.css) rather than on\n   renderedContainer directly -- renderedContainer sits inside that padding,\n   so an outline on it draws inset from pre's edge instead of flush with it.\n   pre:has(...) mirrors markup.css's own pre:has(.Markup-code-language-tab)\n   convention for reaching the box from a state tracked on a child. */\npre:has(.htmlfrontmatter-rendered-selected) {\n  outline: 1px var(--Markup-accent-color, blue) dashed;\n  outline-offset: 0;\n}\n\n@media (prefers-color-scheme: dark) {\n  pre:has(.htmlfrontmatter-rendered-selected) {\n    outline: 1px var(--Markup-accent-color, lightblue) dashed;\n  }\n}\n\n/* dom (the <pre>, inherited from MU.CodeView) sets white-space: pre via\n   the browser's UA stylesheet. renderedContainer lives inside dom as a DOM\n   sibling of contentDOM, and white-space is an inherited property -- left\n   unreset, the pretty-printed source's newlines between inline elements\n   (e.g. the <img> tags in a centered badge row) render as literal forced\n   line breaks instead of collapsing to a single space the way a browser\n   normally treats whitespace between inline elements. Mermaid has no\n   equivalent because its rendered content is a single <svg> string with no\n   comparable inter-element whitespace to preserve. */\n.htmlfrontmatter-rendered {\n  white-space: normal;\n}\n\n/* The last element's bottom margin (a <p>'s 15px) would otherwise sit inside pre's padding as dead space\n   under the content, and a baseline-aligned inline image leaves a descender gap below it. */\n.htmlfrontmatter-rendered > :last-child {\n  margin-bottom: 0;\n}\n\n.htmlfrontmatter-rendered img {\n  vertical-align: bottom;\n}\n\n/* No margin-bottom on either: pre's own margin (markup.css, margin: 0 0\n   15px) already spaces this code_block from the next one. A margin on this\n   child would land inside pre's own content box instead, showing as dead\n   space at the bottom of its visible background/outline rather than real\n   spacing after it. */\n.htmlfrontmatter-placeholder {\n  border: 1px dashed #888;\n  padding: 8px;\n}\n");

/*! @license DOMPurify 3.5.2 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.2/LICENSE */
function _arrayLikeToArray(r, a) {
	(null == a || a > r.length) && (a = r.length);
	for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
	return n;
}
function _iterableToArrayLimit(r, l) {
	var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
	if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r;
	if (null != t) {
		var e, n, i, a, o = [], u = true, f = false;
		try {
			if (i = (t = t.call(r)).next, 0 === l) ; else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0);
		} catch (r) {
			f = true, n = r;
		} finally {
			try {
				if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return;
			} finally {
				if (f) throw n;
			}
		}
		return o;
	}
}
function _nonIterableRest() {
	throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
/*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */
function _slicedToArray(r, e) {
	return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
}
function _unsupportedIterableToArray(r, a) {
	if (r) {
		if ("string" == typeof r) return _arrayLikeToArray(r, a);
		var t = {}.toString.call(r).slice(8, -1);
		return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
	}
}
const entries = Object.entries;
const objectKeys = Object.keys;
const setPrototypeOf = Object.setPrototypeOf;
const getPrototypeOf = Object.getPrototypeOf;
const getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
const freeze = Object.freeze;
const seal = Object.seal;
const create = Object.create;
const apply = Reflect.apply;
const construct = Reflect.construct;
const NODE_TYPE = {
	element: 1,
	text: 3,
	processingInstruction: 7,
	comment: 8,
	document: 9,
	documentFragment: 11
};
const arrayForEach = unapply(Array.prototype.forEach);
const arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
const arrayPop = unapply(Array.prototype.pop);
const arrayPush = unapply(Array.prototype.push);
const arraySlice = unapply(Array.prototype.slice);
const arraySplice = unapply(Array.prototype.splice);
const arrayIsArray = Array.isArray;
const setCreate = unconstruct(Set);
const setAdd = unapply(Set.prototype.add);
const setHas = unapply(Set.prototype.has);
const setDelete = unapply(Set.prototype.delete);
const mapCreate = unconstruct(Map);
const mapGet = unapply(Map.prototype.get);
const mapSet = unapply(Map.prototype.set);
const stringToLowerCase = unapply(String.prototype.toLowerCase);
const stringToString = unapply(String.prototype.toString);
const stringMatch = unapply(String.prototype.match);
const stringReplace = unapply(String.prototype.replace);
const stringIndexOf = unapply(String.prototype.indexOf);
const stringTrim = unapply(String.prototype.trim);
const numberToString = unapply(Number.prototype.toString);
const booleanToString = unapply(Boolean.prototype.toString);
const bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
const symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
const objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
const objectToString = unapply(Object.prototype.toString);
const regExpTestRaw = RegExp.prototype.test;
const regExpTest = function regExpTest(regExp, value) {
	if (regExp instanceof RegExp) regExp.lastIndex = 0;
	return apply(regExpTestRaw, regExp, [value]);
};
const typeErrorCreate = unconstruct(TypeError);
/**
* Creates a new function that calls the given function with a specified thisArg and arguments.
*
* @param func - The function to be wrapped and called.
* @returns A new function that calls the given function with a specified thisArg and arguments.
*/
function unapply(func) {
	return function(thisArg) {
		for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) args[_key - 1] = arguments[_key];
		return apply(func, thisArg, args);
	};
}
/**
* Creates a new function that constructs an instance of the given constructor function with the provided arguments.
*
* @param func - The constructor function to be wrapped and called.
* @returns A new function that constructs an instance of the given constructor function with the provided arguments.
*/
function unconstruct(Func) {
	return function() {
		for (var _len2 = arguments.length, args = new Array(_len2), _key2 = 0; _key2 < _len2; _key2++) args[_key2] = arguments[_key2];
		return construct(Func, args);
	};
}
/**
* Add properties to a lookup table
*
* @param set - The set to which elements will be added.
* @param array - The array containing elements to be added to the set.
* @param transformCaseFunc - An optional function to transform the case of each element before adding to the set.
* @returns The modified set with added elements.
*/
function addToSet(set, array) {
	let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
	setPrototypeOf(set, null);
	if (!arrayIsArray(array)) return set;
	let l = array.length;
	while (l--) {
		const element = array[l];
		set[typeof element === "string" ? transformCaseFunc(element) : element] = true;
	}
	return set;
}
/**
* Copy an array to harden against CSPP: holes are filled with null, so a
* polluted Array.prototype index cannot show through. The caller's array is
* left untouched.
*
* @param array - The array to be copied.
* @returns The cleaned copy of the array
*/
function cleanArray(array) {
	const copy = [];
	for (let index = 0; index < array.length; index++) copy[index] = objectHasOwnProperty(array, index) ? array[index] : null;
	return copy;
}
/**
* Shallow clone an object
*
* @param object - The object to be cloned.
* @returns A new object that copies the original.
*/
function clone(object) {
	const newObject = create(null);
	for (const _ref of entries(object)) {
		var _ref2 = _slicedToArray(_ref, 2);
		const property = _ref2[0];
		const value = _ref2[1];
		if (arrayIsArray(value)) newObject[property] = cleanArray(value);
		else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
		else newObject[property] = value;
	}
	return newObject;
}
/**
* Copy a flat lookup table
*
* @param set - The set to copy.
* @returns A new prototype-free set with the same entries.
*/
function cloneSet(set) {
	const newSet = create(null);
	const keys = objectKeys(set);
	let l = keys.length;
	while (l--) newSet[keys[l]] = set[keys[l]];
	return newSet;
}
/**
* Convert non-node values into strings without depending on direct property access.
*
* @param value - The value to stringify.
* @returns A string representation of the provided value.
*/
function stringifyValue(value) {
	switch (typeof value) {
		case "string": return value;
		case "number": return numberToString(value);
		case "boolean": return booleanToString(value);
		case "bigint": return bigintToString ? bigintToString(value) : "0";
		case "symbol": return symbolToString ? symbolToString(value) : "Symbol()";
		case "undefined": return objectToString(value);
		case "function":
		case "object": {
			if (value === null) return objectToString(value);
			const valueAsRecord = value;
			const valueToString = lookupGetter(valueAsRecord, "toString");
			if (typeof valueToString === "function") {
				const stringified = valueToString(valueAsRecord);
				return typeof stringified === "string" ? stringified : objectToString(stringified);
			}
			return objectToString(value);
		}
		default: return objectToString(value);
	}
}
/**
* This method automatically checks if the prop is function or getter and behaves accordingly.
*
* @param object - The object to look up the getter function in its prototype chain.
* @param prop - The property name for which to find the getter function.
* @returns The getter function found in the prototype chain or a fallback function.
*/
function lookupGetter(object, prop) {
	while (object !== null) {
		const desc = getOwnPropertyDescriptor(object, prop);
		if (desc) {
			if (desc.get) return unapply(desc.get);
			if (typeof desc.value === "function") return unapply(desc.value);
		}
		object = getPrototypeOf(object);
	}
	function fallbackValue() {
		return null;
	}
	return fallbackValue;
}
/**
* Like lookupGetter, but for accessor properties only, and returns null
* instead of a null-returning fallback when no getter exists on the chain.
* Lets a caller fall back to a direct property read in environments that
* lack the getter, where a fallback returning null would be indistinguishable
* from a legitimate null value (e.g. namespaceURI of a no-namespace element).
*
* @param object - The object (usually a prototype) to start the lookup at.
* @param prop - The accessor property name.
* @returns The unapplied getter, or null if none was found.
*/
function lookupAccessor(object, prop) {
	while (object !== null) {
		const desc = getOwnPropertyDescriptor(object, prop);
		if (desc) return desc.get ? unapply(desc.get) : null;
		object = getPrototypeOf(object);
	}
	return null;
}
function isRegex(value) {
	if (!value) return false;
	try {
		regExpTest(value, "");
		return true;
	} catch (_unused) {
		return false;
	}
}
const html$1 = freeze([
	"a",
	"abbr",
	"acronym",
	"address",
	"area",
	"article",
	"aside",
	"audio",
	"b",
	"bdi",
	"bdo",
	"big",
	"blink",
	"blockquote",
	"body",
	"br",
	"button",
	"canvas",
	"caption",
	"center",
	"cite",
	"code",
	"col",
	"colgroup",
	"content",
	"data",
	"datalist",
	"dd",
	"decorator",
	"del",
	"details",
	"dfn",
	"dialog",
	"dir",
	"div",
	"dl",
	"dt",
	"element",
	"em",
	"fieldset",
	"figcaption",
	"figure",
	"font",
	"footer",
	"form",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"head",
	"header",
	"hgroup",
	"hr",
	"html",
	"i",
	"img",
	"input",
	"ins",
	"kbd",
	"label",
	"legend",
	"li",
	"main",
	"map",
	"mark",
	"marquee",
	"menu",
	"menuitem",
	"meter",
	"nav",
	"nobr",
	"ol",
	"optgroup",
	"option",
	"output",
	"p",
	"picture",
	"pre",
	"progress",
	"q",
	"rp",
	"rt",
	"ruby",
	"s",
	"samp",
	"search",
	"section",
	"select",
	"shadow",
	"slot",
	"small",
	"source",
	"spacer",
	"span",
	"strike",
	"strong",
	"style",
	"sub",
	"summary",
	"sup",
	"table",
	"tbody",
	"td",
	"template",
	"textarea",
	"tfoot",
	"th",
	"thead",
	"time",
	"tr",
	"track",
	"tt",
	"u",
	"ul",
	"var",
	"video",
	"wbr"
]);
const svg$1 = freeze([
	"svg",
	"a",
	"altglyph",
	"altglyphdef",
	"altglyphitem",
	"animatecolor",
	"animatemotion",
	"animatetransform",
	"circle",
	"clippath",
	"defs",
	"desc",
	"ellipse",
	"filter",
	"font",
	"g",
	"glyph",
	"glyphref",
	"hkern",
	"image",
	"line",
	"lineargradient",
	"marker",
	"mask",
	"metadata",
	"mpath",
	"path",
	"pattern",
	"polygon",
	"polyline",
	"radialgradient",
	"rect",
	"stop",
	"style",
	"switch",
	"symbol",
	"text",
	"textpath",
	"title",
	"tref",
	"tspan",
	"view",
	"vkern"
]);
const svgFilters = freeze([
	"feBlend",
	"feColorMatrix",
	"feComponentTransfer",
	"feComposite",
	"feConvolveMatrix",
	"feDiffuseLighting",
	"feDisplacementMap",
	"feDistantLight",
	"feDropShadow",
	"feFlood",
	"feFuncA",
	"feFuncB",
	"feFuncG",
	"feFuncR",
	"feGaussianBlur",
	"feImage",
	"feMerge",
	"feMergeNode",
	"feMorphology",
	"feOffset",
	"fePointLight",
	"feSpecularLighting",
	"feSpotLight",
	"feTile",
	"feTurbulence"
]);
const svgDisallowed = freeze([
	"animate",
	"color-profile",
	"cursor",
	"discard",
	"font-face",
	"font-face-format",
	"font-face-name",
	"font-face-src",
	"font-face-uri",
	"foreignobject",
	"hatch",
	"hatchpath",
	"mesh",
	"meshgradient",
	"meshpatch",
	"meshrow",
	"missing-glyph",
	"script",
	"set",
	"solidcolor",
	"unknown",
	"use"
]);
const mathMl$1 = freeze([
	"math",
	"menclose",
	"merror",
	"mfenced",
	"mfrac",
	"mglyph",
	"mi",
	"mlabeledtr",
	"mmultiscripts",
	"mn",
	"mo",
	"mover",
	"mpadded",
	"mphantom",
	"mroot",
	"mrow",
	"ms",
	"mspace",
	"msqrt",
	"mstyle",
	"msub",
	"msup",
	"msubsup",
	"mtable",
	"mtd",
	"mtext",
	"mtr",
	"munder",
	"munderover",
	"mprescripts"
]);
const mathMlDisallowed = freeze([
	"maction",
	"maligngroup",
	"malignmark",
	"mlongdiv",
	"mscarries",
	"mscarry",
	"msgroup",
	"mstack",
	"msline",
	"msrow",
	"semantics",
	"annotation",
	"annotation-xml",
	"none"
]);
const text = freeze(["#text"]);
const html = freeze([
	"accept",
	"action",
	"align",
	"alt",
	"autocapitalize",
	"autocomplete",
	"autopictureinpicture",
	"autoplay",
	"background",
	"bgcolor",
	"border",
	"capture",
	"cellpadding",
	"cellspacing",
	"checked",
	"cite",
	"class",
	"clear",
	"color",
	"cols",
	"colspan",
	"command",
	"commandfor",
	"controls",
	"controlslist",
	"coords",
	"crossorigin",
	"datetime",
	"decoding",
	"default",
	"dir",
	"disabled",
	"disablepictureinpicture",
	"disableremoteplayback",
	"download",
	"draggable",
	"enctype",
	"enterkeyhint",
	"exportparts",
	"face",
	"for",
	"headers",
	"height",
	"hidden",
	"high",
	"href",
	"hreflang",
	"id",
	"inert",
	"inputmode",
	"integrity",
	"ismap",
	"kind",
	"label",
	"lang",
	"list",
	"loading",
	"loop",
	"low",
	"max",
	"maxlength",
	"media",
	"method",
	"min",
	"minlength",
	"multiple",
	"muted",
	"name",
	"nonce",
	"noshade",
	"novalidate",
	"nowrap",
	"open",
	"optimum",
	"part",
	"pattern",
	"placeholder",
	"playsinline",
	"popover",
	"popovertarget",
	"popovertargetaction",
	"poster",
	"preload",
	"pubdate",
	"radiogroup",
	"readonly",
	"rel",
	"required",
	"rev",
	"reversed",
	"role",
	"rows",
	"rowspan",
	"spellcheck",
	"scope",
	"selected",
	"shape",
	"size",
	"sizes",
	"slot",
	"span",
	"srclang",
	"start",
	"src",
	"srcset",
	"step",
	"style",
	"summary",
	"tabindex",
	"title",
	"translate",
	"type",
	"usemap",
	"valign",
	"value",
	"width",
	"wrap",
	"xmlns"
]);
const svg = freeze([
	"accent-height",
	"accumulate",
	"additive",
	"alignment-baseline",
	"amplitude",
	"ascent",
	"attributename",
	"attributetype",
	"azimuth",
	"basefrequency",
	"baseline-shift",
	"begin",
	"bias",
	"by",
	"class",
	"clip",
	"clippathunits",
	"clip-path",
	"clip-rule",
	"color",
	"color-interpolation",
	"color-interpolation-filters",
	"color-profile",
	"color-rendering",
	"cx",
	"cy",
	"d",
	"dx",
	"dy",
	"diffuseconstant",
	"direction",
	"display",
	"divisor",
	"dominant-baseline",
	"dur",
	"edgemode",
	"elevation",
	"end",
	"exponent",
	"fill",
	"fill-opacity",
	"fill-rule",
	"filter",
	"filterunits",
	"flood-color",
	"flood-opacity",
	"font-family",
	"font-size",
	"font-size-adjust",
	"font-stretch",
	"font-style",
	"font-variant",
	"font-weight",
	"fx",
	"fy",
	"g1",
	"g2",
	"glyph-name",
	"glyphref",
	"gradientunits",
	"gradienttransform",
	"height",
	"href",
	"id",
	"image-rendering",
	"in",
	"in2",
	"intercept",
	"k",
	"k1",
	"k2",
	"k3",
	"k4",
	"kerning",
	"keypoints",
	"keysplines",
	"keytimes",
	"lang",
	"lengthadjust",
	"letter-spacing",
	"kernelmatrix",
	"kernelunitlength",
	"lighting-color",
	"local",
	"marker-end",
	"marker-mid",
	"marker-start",
	"markerheight",
	"markerunits",
	"markerwidth",
	"maskcontentunits",
	"maskunits",
	"max",
	"mask",
	"mask-type",
	"media",
	"method",
	"mode",
	"min",
	"name",
	"numoctaves",
	"offset",
	"operator",
	"opacity",
	"order",
	"orient",
	"orientation",
	"origin",
	"overflow",
	"paint-order",
	"path",
	"pathlength",
	"patterncontentunits",
	"patterntransform",
	"patternunits",
	"pointer-events",
	"points",
	"preservealpha",
	"preserveaspectratio",
	"primitiveunits",
	"r",
	"rx",
	"ry",
	"radius",
	"refx",
	"refy",
	"repeatcount",
	"repeatdur",
	"restart",
	"result",
	"rotate",
	"scale",
	"seed",
	"shape-rendering",
	"slope",
	"specularconstant",
	"specularexponent",
	"spreadmethod",
	"startoffset",
	"stddeviation",
	"stitchtiles",
	"stop-color",
	"stop-opacity",
	"stroke-dasharray",
	"stroke-dashoffset",
	"stroke-linecap",
	"stroke-linejoin",
	"stroke-miterlimit",
	"stroke-opacity",
	"stroke",
	"stroke-width",
	"style",
	"surfacescale",
	"systemlanguage",
	"tabindex",
	"tablevalues",
	"targetx",
	"targety",
	"transform",
	"transform-origin",
	"text-anchor",
	"text-decoration",
	"text-orientation",
	"text-rendering",
	"textlength",
	"type",
	"u1",
	"u2",
	"unicode",
	"values",
	"vector-effect",
	"viewbox",
	"visibility",
	"version",
	"vert-adv-y",
	"vert-origin-x",
	"vert-origin-y",
	"width",
	"word-spacing",
	"wrap",
	"writing-mode",
	"xchannelselector",
	"ychannelselector",
	"x",
	"x1",
	"x2",
	"xmlns",
	"y",
	"y1",
	"y2",
	"z",
	"zoomandpan"
]);
const mathMl = freeze([
	"accent",
	"accentunder",
	"align",
	"bevelled",
	"close",
	"columnalign",
	"columnlines",
	"columnspacing",
	"columnspan",
	"denomalign",
	"depth",
	"dir",
	"display",
	"displaystyle",
	"encoding",
	"fence",
	"frame",
	"height",
	"href",
	"id",
	"largeop",
	"length",
	"linethickness",
	"lquote",
	"lspace",
	"mathbackground",
	"mathcolor",
	"mathsize",
	"mathvariant",
	"maxsize",
	"minsize",
	"movablelimits",
	"notation",
	"numalign",
	"open",
	"rowalign",
	"rowlines",
	"rowspacing",
	"rowspan",
	"rspace",
	"rquote",
	"scriptlevel",
	"scriptminsize",
	"scriptsizemultiplier",
	"selection",
	"separator",
	"separators",
	"stretchy",
	"subscriptshift",
	"supscriptshift",
	"symmetric",
	"voffset",
	"width",
	"xmlns"
]);
const xml = freeze([
	"xlink:href",
	"xml:id",
	"xlink:title",
	"xml:space",
	"xmlns:xlink"
]);
const MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
const ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
const TMPLIT_EXPR = seal(/\${[\w\W]*/g);
const TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
const TMPL_MARKER_TRAILING = seal(/[{}%$<]+$/g);
const NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
const NUL = seal(/\u0000/g);
const DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
const ARIA_ATTR = seal(/^aria-[\-\w]+$/);
const IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
const IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
const ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
const DOCTYPE_NAME = seal(/^html$/i);
const CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
const ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
const COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
const COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
const FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
const SELF_CLOSING_TAG = seal(/\/>/i);
const ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
const LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
/**
* What the in-place machinery needs from the DOMPurify instance it serves.
* The DOM accessors are the instance's cached, clobber-safe ones. The
* functions below them read state that changes with every sanitize() call,
* or reach back into the walk.
*/
/**
* Everything IN_PLACE needs beyond the normal walk: the caller's tree is
* live, so nodes that leave it have to be disarmed, nodes the walk missed
* have to be caught up on, and a tree that cannot be returned has to be
* emptied.
*
* @param env the owning instance's accessors and callbacks
* @returns the in-place helpers
*/
function createInPlaceSanitizer(env) {
	const getAttributes = env.getAttributes, getChildNodes = env.getChildNodes, getParentNode = env.getParentNode, getShadowRoot = env.getShadowRoot, removeChild = env.removeChild, MutationObserver = env.MutationObserver, readNodeType = env.readNodeType, readNodeName = env.readNodeName, isDocumentFragment = env.isDocumentFragment, stripAttributeNode = env.stripAttributeNode, isPatchLinkageAttribute = env.isPatchLinkageAttribute, transformCase = env.transformCase, isAllowedAttribute = env.isAllowedAttribute, isSafeForXml = env.isSafeForXml, getRemoved = env.getRemoved, createNodeIterator = env.createNodeIterator, sanitizeNode = env.sanitizeNode, runShadowNodeHooks = env.runShadowNodeHooks;
	let visitedNodes = null;
	let returnCounts = null;
	const saveTracking = function saveTracking() {
		return {
			visitedNodes,
			returnCounts
		};
	};
	const startTracking = function startTracking() {
		visitedNodes = setCreate();
		returnCounts = mapCreate();
	};
	const restoreTracking = function restoreTracking(saved) {
		visitedNodes = saved.visitedNodes;
		returnCounts = saved.returnCounts;
	};
	/**
	* Iterative depth-first walk, so deep trees cannot overflow the call stack,
	* reading through the cached getters, so clobbering cannot hide children.
	* When `visit` returns false, the node's children are skipped. With
	* `intoShadow`, open shadow roots are walked after their host's children.
	*
	* @param root where to start
	* @param visit called for every node
	* @param intoShadow whether to enter open shadow roots
	*/
	const walkTree = function walkTree(root, visit) {
		let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
		const stack = [root];
		while (stack.length > 0) {
			const node = stack.pop();
			if (visit(node) === false) continue;
			if (intoShadow && readNodeType(node) === NODE_TYPE.element) {
				const shadowRoot = getShadowRoot(node);
				if (isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
			}
			const childNodes = getChildNodes(node);
			if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
		}
	};
	/**
	* Removes an element's attributes without book-keeping. Used to neutralize
	* nodes discarded from an in-place tree.
	*
	* @param element the element to strip
	* @param keepAllowed whether attributes on the allowlist stay
	*/
	const stripAttributes = function stripAttributes(element, keepAllowed) {
		const attributes = getAttributes(element);
		if (!attributes) return;
		for (let i = attributes.length - 1; i >= 0; --i) {
			const attribute = attributes[i];
			const name = attribute && attribute.name;
			if (typeof name === "string" && !(keepAllowed && isAllowedAttribute(name))) stripAttributeNode(element, attribute, name);
		}
	};
	/**
	* Strips disallowed attributes from every element of a discarded subtree,
	* so a handler that is already queued (a loading image) cannot fire.
	*
	* @param root the root of a removed subtree
	*/
	const neutralizeSubtree = function neutralizeSubtree(root) {
		walkTree(root, (node) => {
			if (readNodeType(node) === NODE_TYPE.element) stripAttributes(node, true);
		});
	};
	/**
	* Fail-closed teardown of an in-place root: strip every disallowed attribute
	* in the subtree first, so nothing armed is left behind, then remove all
	* children and the root's own attributes.
	*
	* @param root the in-place root to empty
	*/
	const neutralizeRoot = function neutralizeRoot(root) {
		neutralizeSubtree(root);
		const childNodes = getChildNodes(root);
		if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
			try {
				removeChild(root, child);
			} catch (_) {}
		});
		if (readNodeType(root) === NODE_TYPE.element) stripAttributes(root, false);
	};
	/**
	* All nodes under `root`, root first, including open shadow roots. Template
	* content is not entered, it is inert.
	*
	* @param root the in-place root
	* @return the nodes
	*/
	const collectLiveNodes = function collectLiveNodes(root) {
		const nodes = [];
		walkTree(root, (node) => {
			nodes.push(node);
		}, true);
		return nodes;
	};
	/**
	* Watches every <selectedcontent> under the in-place root. The engine
	* re-mirrors the selected <option> into it whenever the walk changes the
	* selection, and drops the previous copy armed and otherwise out of reach.
	*
	* @param before the root's nodes, collected before the walk
	* @return the observer, or null if there is nothing to watch
	*/
	const observeMirrorTargets = function observeMirrorTargets(before) {
		let observer = null;
		if (!MutationObserver) return observer;
		arrayForEach(before, (node) => {
			if (readNodeType(node) === NODE_TYPE.element && transformCase(readNodeName(node)) === "selectedcontent") {
				observer = observer || new MutationObserver(() => void 0);
				observer.observe(node, { childList: true });
			}
		});
		return observer;
	};
	/**
	* Neutralizes every mirror copy that entered or left a watched
	* <selectedcontent>, wherever it is now.
	*
	* @param observer the observer from observeMirrorTargets
	*/
	const neutralizeMirrorCopies = function neutralizeMirrorCopies(observer) {
		arrayForEach(observer.takeRecords(), (record) => {
			arrayForEach(record.addedNodes, neutralizeSubtree);
			arrayForEach(record.removedNodes, neutralizeSubtree);
		});
		observer.disconnect();
	};
	/**
	* Strips disallowed attributes from every element that was under the
	* in-place root when the call started and no longer is, whatever removed
	* or moved it.
	*
	* @param root the in-place root
	* @param before the root's nodes, collected before the walk
	*/
	const neutralizeEscapedElements = function neutralizeEscapedElements(root, before) {
		const reachable = setCreate();
		arrayForEach(collectLiveNodes(root), (node) => {
			if (readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
		});
		arrayForEach(before, (node) => {
			if (readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) stripAttributes(node, true);
		});
	};
	/**
	* Neutralizes everything that left the in-place tree during the call: what
	* DOMPurify removed, and what hooks or custom elements removed or moved out.
	*
	* @param root the in-place root
	* @param before the root's nodes, collected before the walk
	* @return true if the root itself was removed
	*/
	const neutralizeDiscarded = function neutralizeDiscarded(root, before) {
		let rootRemoved = false;
		arrayForEach(getRemoved(), (entry) => {
			if (entry.element) {
				rootRemoved = rootRemoved || entry.element === root;
				neutralizeSubtree(entry.element);
			}
		});
		neutralizeEscapedElements(root, before);
		return rootRemoved;
	};
	/**
	* Fail-closed teardown of an in-place tree that cannot be returned: empties
	* the root and neutralizes everything that was under it, open shadow roots
	* included.
	*
	* @param root the in-place root
	* @param before the root's nodes, collected before the walk
	*/
	const failClosed = function failClosed(root, before) {
		neutralizeRoot(root);
		neutralizeDiscarded(root, before);
	};
	const MAX_UNVISITED_ROUNDS = 8;
	const TREE_KEPT_CHANGING = "the tree kept changing during in-place sanitization; refusing to return it";
	/**
	* Records that _sanitizeElements processed `node`. No-op outside IN_PLACE.
	* Fails closed when a node that left the tree comes back too often.
	*
	* @param node the node being processed
	*/
	const markVisited = function markVisited(node) {
		if (!visitedNodes) return;
		setAdd(visitedNodes, node);
		const returns = mapGet(returnCounts, node);
		if (returns === void 0) return;
		if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate(TREE_KEPT_CHANGING);
		mapSet(returnCounts, node, returns + 1);
	};
	/**
	* Forgets that `node` was processed: it was removed or detached. If a hook
	* or custom element puts it back, sanitizeUnvisitedNodes handles it again.
	*
	* @param node the node that left the tree
	*/
	const unmarkVisited = function unmarkVisited(node) {
		if (!visitedNodes) return;
		setDelete(visitedNodes, node);
		if (mapGet(returnCounts, node) === void 0) mapSet(returnCounts, node, 0);
	};
	/**
	* One sanitizeUnvisitedNodes pass over the root or an open shadow root.
	*
	* @param container the root or an open shadow root
	* @param inShadow whether container is a shadow root
	* @param root the in-place root
	* @param original the root's nodes collected before the walk, as a set
	*/
	const sanitizeUnvisitedIn = function sanitizeUnvisitedIn(container, inShadow, root, original) {
		const iterator = createNodeIterator(container);
		let node;
		while (node = iterator.nextNode()) {
			if (!setHas(original, node) || setHas(visitedNodes, node)) continue;
			if (inShadow) runShadowNodeHooks(node);
			sanitizeNode(node, root);
		}
	};
	return {
		saveTracking,
		startTracking,
		restoreTracking,
		markVisited,
		unmarkVisited,
		neutralizeSubtree,
		neutralizePatchLinkage: function neutralizePatchLinkage(root) {
			if (!isSafeForXml()) return;
			walkTree(root, (node) => {
				const nodeType = readNodeType(node);
				if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
					const parentNode = node === root ? null : getParentNode(node);
					if (parentNode) {
						arrayPush(getRemoved(), { element: node });
						removeChild(parentNode, node);
					}
					return false;
				}
				if (nodeType === NODE_TYPE.element) {
					const element = node;
					const lcTag = transformCase(readNodeName(node));
					try {
						if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
						if (element.hasAttribute && element.hasAttribute("for") && isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
					} catch (_) {}
				}
				return true;
			});
		},
		collectLiveNodes,
		observeMirrorTargets,
		neutralizeMirrorCopies,
		sanitizeUnvisitedNodes: function sanitizeUnvisitedNodes(root, before) {
			const visited = visitedNodes;
			let original = null;
			const getOriginal = () => {
				if (!original) {
					original = setCreate();
					arrayForEach(before, (beforeNode) => {
						setAdd(original, beforeNode);
					});
				}
				return original;
			};
			for (let round = 0;; round++) {
				const live = collectLiveNodes(root);
				const containers = [root];
				let pending = false;
				arrayForEach(live, (node) => {
					if (readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
					else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
				});
				if (!pending) return;
				if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate(TREE_KEPT_CHANGING);
				arrayForEach(containers, (container, index) => {
					sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
				});
			}
		},
		neutralizeDiscarded,
		failClosed
	};
}
const LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
	"style",
	"script",
	"xmp",
	"iframe",
	"noembed",
	"noframes",
	"plaintext",
	"noscript"
]));
const ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
const VOID_ELEMENTS = freeze(addToSet({}, [
	"area",
	"base",
	"basefont",
	"bgsound",
	"br",
	"col",
	"embed",
	"frame",
	"hr",
	"img",
	"input",
	"keygen",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr"
]));
const getGlobal = function getGlobal() {
	return typeof window === "undefined" ? null : window;
};
/**
* Creates a no-op policy for internal use only.
* Don't export this function outside this module!
* @param trustedTypes The policy factory.
* @param purifyHostElement The Script element used to load DOMPurify (to determine policy name suffix).
* @return The policy created (or null, if Trusted Types
* are not supported or creating the policy failed).
*/
const _createTrustedTypesPolicy = function _createTrustedTypesPolicy(trustedTypes, purifyHostElement) {
	if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
	let suffix = null;
	const ATTR_NAME = "data-tt-policy-suffix";
	if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
	const policyName = "dompurify" + (suffix ? "#" + suffix : "");
	try {
		return trustedTypes.createPolicy(policyName, {
			createHTML(html) {
				return html;
			},
			createScriptURL(scriptUrl) {
				return scriptUrl;
			}
		});
	} catch (_) {
		console.warn("TrustedTypes policy " + policyName + " could not be created.");
		return null;
	}
};
const _createHooksMap = function _createHooksMap() {
	return {
		afterSanitizeAttributes: [],
		afterSanitizeElements: [],
		afterSanitizeShadowDOM: [],
		beforeSanitizeAttributes: [],
		beforeSanitizeElements: [],
		beforeSanitizeShadowDOM: [],
		uponSanitizeAttribute: [],
		uponSanitizeElement: [],
		uponSanitizeShadowNode: []
	};
};
/**
* Resolve a set-valued configuration option.
*
* @param cfg the cloned, prototype-free configuration object
* @param key the configuration property to read
* @param fallback the set to use when the option is absent or not an array
* @param options case transform, and an optional base set to extend a copy of
* @returns a fresh set built from cfg[key], or the fallback
*/
const _resolveSetOption = function _resolveSetOption(cfg, key, fallback, options) {
	return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
};
/**
* Resolve an object-valued configuration option.
*
* @param cfg the cloned, prototype-free configuration object
* @param key the configuration property to read
* @param fallback the read-only value to use when the option is absent
* @returns a prototype-free clone of cfg[key], or the fallback
*/
const _resolveObjectOption = function _resolveObjectOption(cfg, key, fallback) {
	const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
	return value && typeof value === "object" ? clone(value) : fallback;
};
function createDOMPurify() {
	let window = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
	const DOMPurify = (root) => createDOMPurify(root);
	DOMPurify.version = "3.5.2";
	DOMPurify.removed = [];
	if (!window || !window.document || window.document.nodeType !== NODE_TYPE.document || !window.Element) {
		DOMPurify.isSupported = false;
		return DOMPurify;
	}
	let document = window.document;
	const originalDocument = document;
	const HTMLTemplateElement = window.HTMLTemplateElement, Node = window.Node, Element = window.Element, NodeFilter = window.NodeFilter, DOMParser = window.DOMParser, MutationObserver = window.MutationObserver, trustedTypes = window.trustedTypes;
	const ElementPrototype = Element.prototype;
	const removeChild = lookupGetter(ElementPrototype, "removeChild");
	const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
	const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
	const closest = lookupGetter(ElementPrototype, "closest");
	const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
	const getParentNode = lookupGetter(ElementPrototype, "parentNode");
	const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
	const getAttributes = lookupGetter(ElementPrototype, "attributes");
	const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
	const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
	const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
	const _readNodeType = function _readNodeType(node) {
		return getNodeType ? getNodeType(node) : node.nodeType;
	};
	const _readNodeName = function _readNodeName(node) {
		return getNodeName ? getNodeName(node) : node.nodeName;
	};
	const hostScript = originalDocument.currentScript;
	const currentScript = hostScript && getNodeName && stringToLowerCase(getNodeName(hostScript)) === "script" ? hostScript : null;
	const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
	const _readNamespaceURI = function _readNamespaceURI(element) {
		return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
	};
	const _readAttributes = function _readAttributes(node) {
		return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
	};
	if (typeof HTMLTemplateElement === "function") {
		const template = document.createElement("template");
		if (template.content && template.content.ownerDocument) document = template.content.ownerDocument;
	}
	let trustedTypesPolicy;
	let emptyHTML = "";
	let defaultTrustedTypesPolicy;
	let defaultTrustedTypesPolicyResolved = false;
	let IN_TRUSTED_TYPES_POLICY = 0;
	const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy() {
		if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate("A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the \"DOMPurify and Trusted Types\" section of the README.");
	};
	const _callTrustedTypesPolicy = function _callTrustedTypesPolicy(method, value) {
		_assertNotInTrustedTypesPolicy();
		IN_TRUSTED_TYPES_POLICY++;
		try {
			return trustedTypesPolicy[method](value);
		} finally {
			IN_TRUSTED_TYPES_POLICY--;
		}
	};
	const _createTrustedHTML = function _createTrustedHTML(html) {
		return _callTrustedTypesPolicy("createHTML", html);
	};
	const _createTrustedScriptURL = function _createTrustedScriptURL(scriptUrl) {
		return _callTrustedTypesPolicy("createScriptURL", scriptUrl);
	};
	const _signOutput = function _signOutput(html) {
		return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html) : html;
	};
	const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy() {
		if (!defaultTrustedTypesPolicyResolved) {
			defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
			defaultTrustedTypesPolicyResolved = true;
		}
		return defaultTrustedTypesPolicy;
	};
	const _document = document, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
	const importNode = originalDocument.importNode;
	let hooks = _createHooksMap();
	/**
	* Expose whether this browser supports running the full DOMPurify.
	*/
	DOMPurify.isSupported = Boolean(implementation) && typeof implementation.createDocument === "function";
	const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
	let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
	/**
	* We consider the elements and attributes below to be safe. Ideally
	* don't add any new ones but feel free to remove unwanted ones.
	*/
	let ALLOWED_TAGS = null;
	const DEFAULT_ALLOWED_TAGS = addToSet({}, [
		...html$1,
		...svg$1,
		...svgFilters,
		...mathMl$1,
		...text
	]);
	let ALLOWED_ATTR = null;
	const DEFAULT_ALLOWED_ATTR = addToSet({}, [
		...html,
		...svg,
		...mathMl,
		...xml
	]);
	let CUSTOM_ELEMENT_HANDLING = null;
	let FORBID_TAGS = null;
	let FORBID_ATTR = null;
	let extraTagCheck = null;
	let extraAttrCheck = null;
	let ALLOW_ARIA_ATTR = true;
	let ALLOW_DATA_ATTR = true;
	let ALLOW_UNKNOWN_PROTOCOLS = false;
	let ALLOW_SELF_CLOSE_IN_ATTR = true;
	let SAFE_FOR_TEMPLATES = false;
	let SAFE_FOR_XML = true;
	let WHOLE_DOCUMENT = false;
	let SET_CONFIG = false;
	let SET_CONFIG_ALLOWED_TAGS = null;
	let SET_CONFIG_ALLOWED_ATTR = null;
	let FORCE_BODY = false;
	let RETURN_DOM = false;
	let RETURN_DOM_FRAGMENT = false;
	let RETURN_TRUSTED_TYPE = false;
	let SANITIZE_DOM = true;
	let SANITIZE_NAMED_PROPS = false;
	const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
	let KEEP_CONTENT = true;
	let IN_PLACE = false;
	let SANITIZED_SHADOW_ROOTS = null;
	let USE_PROFILES = false;
	let FORBID_CONTENTS = null;
	const DEFAULT_FORBID_CONTENTS = addToSet({}, [
		"annotation-xml",
		"audio",
		"colgroup",
		"desc",
		"foreignobject",
		"head",
		"iframe",
		"math",
		"mi",
		"mn",
		"mo",
		"ms",
		"mtext",
		"noembed",
		"noframes",
		"noscript",
		"plaintext",
		"script",
		"selectedcontent",
		"style",
		"svg",
		"template",
		"thead",
		"title",
		"video",
		"xmp"
	]);
	let DATA_URI_TAGS = null;
	const DEFAULT_DATA_URI_TAGS = addToSet({}, [
		"audio",
		"video",
		"img",
		"source",
		"image",
		"track"
	]);
	let URI_SAFE_ATTRIBUTES = null;
	const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
		"alt",
		"class",
		"for",
		"id",
		"label",
		"name",
		"pattern",
		"placeholder",
		"role",
		"summary",
		"title",
		"value",
		"style",
		"xmlns"
	]);
	const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
	const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
	const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
	let NAMESPACE = HTML_NAMESPACE;
	let ALLOWED_NAMESPACES = null;
	const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
		MATHML_NAMESPACE,
		SVG_NAMESPACE,
		HTML_NAMESPACE
	], stringToString);
	const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
		"mi",
		"mo",
		"mn",
		"ms",
		"mtext"
	]));
	let MATHML_TEXT_INTEGRATION_POINTS = null;
	const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
	let HTML_INTEGRATION_POINTS = null;
	const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
	const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
		"title",
		"style",
		"font",
		"a",
		"script"
	]);
	let PARSER_MEDIA_TYPE = null;
	const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
	const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
	let transformCaseFunc = null;
	let CONFIG = null;
	let ACTIVE_CONFIG = null;
	const formElement = document.createElement("form");
	const isRegexOrFunction = function isRegexOrFunction(testValue) {
		return testValue instanceof RegExp || testValue instanceof Function;
	};
	/**
	* _parseConfig
	*
	* @param cfg optional config literal
	*/
	const _parseConfig = function _parseConfig() {
		let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
		if (!cfg || typeof cfg !== "object") cfg = {};
		cfg = clone(cfg);
		PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
		transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
		ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
		ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
		ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
		URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
			transform: transformCaseFunc,
			base: DEFAULT_URI_SAFE_ATTRIBUTES
		});
		DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
			transform: transformCaseFunc,
			base: DEFAULT_DATA_URI_TAGS
		});
		FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
		FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
		FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
		USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
		ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
		ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
		ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
		ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
		SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
		SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
		WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
		RETURN_DOM = cfg.RETURN_DOM || false;
		RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
		RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
		FORCE_BODY = cfg.FORCE_BODY || false;
		SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
		SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
		KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
		IN_PLACE = cfg.IN_PLACE || false;
		IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
		NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
		MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
		HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
		const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
		CUSTOM_ELEMENT_HANDLING = create(null);
		if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
		if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
		if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
		seal(CUSTOM_ELEMENT_HANDLING);
		if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
		if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
		if (USE_PROFILES) {
			if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
			ALLOWED_TAGS = addToSet({}, text);
			ALLOWED_ATTR = create(null);
			if (USE_PROFILES.html === true) {
				addToSet(ALLOWED_TAGS, html$1);
				addToSet(ALLOWED_ATTR, html);
			}
			if (USE_PROFILES.svg === true) {
				addToSet(ALLOWED_TAGS, svg$1);
				addToSet(ALLOWED_ATTR, svg);
				addToSet(ALLOWED_ATTR, xml);
			}
			if (USE_PROFILES.svgFilters === true) {
				addToSet(ALLOWED_TAGS, svgFilters);
				addToSet(ALLOWED_ATTR, svg);
				addToSet(ALLOWED_ATTR, xml);
			}
			if (USE_PROFILES.mathMl === true) {
				addToSet(ALLOWED_TAGS, mathMl$1);
				addToSet(ALLOWED_ATTR, mathMl);
				addToSet(ALLOWED_ATTR, xml);
			}
		}
		extraTagCheck = null;
		extraAttrCheck = null;
		if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
			if (typeof cfg.ADD_TAGS === "function") extraTagCheck = cfg.ADD_TAGS;
			else if (arrayIsArray(cfg.ADD_TAGS)) {
				if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
				addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
			}
		}
		if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
			if (typeof cfg.ADD_ATTR === "function") extraAttrCheck = cfg.ADD_ATTR;
			else if (arrayIsArray(cfg.ADD_ATTR)) {
				if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
				addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
			}
		}
		if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
			if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
			addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
		}
		if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
		if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
			"html",
			"head",
			"body"
		]);
		if (ALLOWED_TAGS.table) {
			ALLOWED_TAGS.tbody = true;
			delete FORBID_TAGS.tbody;
		}
		if (cfg.TRUSTED_TYPES_POLICY) {
			if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate("TRUSTED_TYPES_POLICY configuration option must provide a \"createHTML\" hook.");
			if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate("TRUSTED_TYPES_POLICY configuration option must provide a \"createScriptURL\" hook.");
			const previousTrustedTypesPolicy = trustedTypesPolicy;
			trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
			try {
				emptyHTML = _createTrustedHTML("");
			} catch (error) {
				trustedTypesPolicy = previousTrustedTypesPolicy;
				throw error;
			}
		} else if (cfg.TRUSTED_TYPES_POLICY === null) {
			trustedTypesPolicy = void 0;
			emptyHTML = "";
		} else {
			if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
			if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
		}
		CONFIG = freeze(cfg);
	};
	const ALL_SVG_TAGS = addToSet({}, [
		...svg$1,
		...svgFilters,
		...svgDisallowed
	]);
	const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
	/**
	* Namespace rules for an element in the SVG namespace.
	*
	* @param tagName the element's lowercase tag name
	* @param parentNamespace the (possibly simulated) parent's namespace
	* @param parentTagName the parent's lowercase tag name
	* @returns true if a spec-compliant parser could produce this element
	*/
	const _checkSvgNamespace = function _checkSvgNamespace(tagName, parentNamespace, parentTagName) {
		if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
		if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
		return Boolean(ALL_SVG_TAGS[tagName]);
	};
	/**
	* Namespace rules for an element in the MathML namespace.
	*
	* @param tagName the element's lowercase tag name
	* @param parentNamespace the (possibly simulated) parent's namespace
	* @param parentTagName the parent's lowercase tag name
	* @returns true if a spec-compliant parser could produce this element
	*/
	const _checkMathMlNamespace = function _checkMathMlNamespace(tagName, parentNamespace, parentTagName) {
		if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
		if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
		return Boolean(ALL_MATHML_TAGS[tagName]);
	};
	/**
	* Namespace rules for an element in the HTML namespace.
	*
	* @param tagName the element's lowercase tag name
	* @param parentNamespace the (possibly simulated) parent's namespace
	* @param parentTagName the parent's lowercase tag name
	* @returns true if a spec-compliant parser could produce this element
	*/
	const _checkHtmlNamespace = function _checkHtmlNamespace(tagName, parentNamespace, parentTagName) {
		if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
		if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
		return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
	};
	/**
	* @param element a DOM element whose namespace is being checked
	* @returns Return false if the element has a
	*  namespace that a spec-compliant parser would never
	*  return. Return true otherwise.
	*/
	const _checkValidNamespace = function _checkValidNamespace(element) {
		const elementNamespace = _readNamespaceURI(element);
		const tagName = stringToLowerCase(_readNodeName(element));
		const parentNode = getParentNode(element);
		let parentNamespace = NAMESPACE;
		let parentTagName = "template";
		if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
			parentNamespace = _readNamespaceURI(parentNode);
			parentTagName = stringToLowerCase(_readNodeName(parentNode));
		}
		if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
		if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
		if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
		if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
		return PARSER_MEDIA_TYPE === "application/xhtml+xml";
	};
	/**
	* _forceRemove
	*
	* @param node a DOM node
	*/
	const _forceRemove = function _forceRemove(node) {
		arrayPush(DOMPurify.removed, { element: node });
		inPlaceTree.unmarkVisited(node);
		const parentNode = node ? getParentNode(node) : null;
		if (!parentNode) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
		removeChild(parentNode, node);
	};
	/**
	* Removes an Attr node as that exact node, without book-keeping. Name-based
	* removal lowercases the name in HTML documents and would miss a
	* case-preserved one such as `ONERROR`, so it is only the fallback for
	* clobbered or detached nodes.
	*
	* @param element the element to strip the attribute from
	* @param attribute the Attr node to remove
	* @param name the attribute's name, for the fallback path
	*/
	const _stripAttributeNode = function _stripAttributeNode(element, attribute, name) {
		try {
			removeAttributeNode(element, attribute);
		} catch (_) {
			try {
				element.removeAttribute(name);
			} catch (_) {}
		}
	};
	/**
	* Removes an attribute, preferably as its exact Attr node: name-based
	* removal lowercases the name in HTML documents and misses case-preserved
	* names, e.g. from imported XHTML.
	*
	* @param name an Attribute name
	* @param element a DOM node
	* @param attr the exact Attr node to remove, when the caller has it
	*/
	const _removeAttribute = function _removeAttribute(name, element, attr) {
		if (!attr) try {
			attr = element.getAttributeNode(name);
		} catch (_) {
			attr = null;
		}
		arrayPush(DOMPurify.removed, {
			attribute: attr || null,
			from: element
		});
		if (attr) _stripAttributeNode(element, attr, name);
		else try {
			element.removeAttribute(name);
		} catch (_) {}
		if (name === "is") {
			if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
				_forceRemove(element);
			} catch (_) {}
			else try {
				element.setAttribute(name, "");
			} catch (_) {}
		}
	};
	/**
	* Patch-linkage attributes (declarative partial updates): `patchsrc`
	* always, `for` everywhere except on <label> and <output>. Gated on
	* SAFE_FOR_XML. Shared by the IN_PLACE pre-pass and _isValidAttribute.
	*
	* @param lcName the transformCaseFunc'd attribute name
	* @param lcTag the transformCaseFunc'd tag name of the carrying element
	* @return true if the attribute is patch linkage and must be dropped
	*/
	const _isPatchLinkageAttribute = function _isPatchLinkageAttribute(lcName, lcTag) {
		if (!SAFE_FOR_XML) return false;
		if (lcName === "patchsrc") return true;
		return lcName === "for" && lcTag !== "label" && lcTag !== "output";
	};
	const inPlaceTree = createInPlaceSanitizer({
		getAttributes,
		getChildNodes,
		getParentNode,
		getShadowRoot,
		removeChild,
		MutationObserver,
		readNodeType: _readNodeType,
		readNodeName: _readNodeName,
		isDocumentFragment: (value) => _isDocumentFragment(value),
		stripAttributeNode: _stripAttributeNode,
		isPatchLinkageAttribute: _isPatchLinkageAttribute,
		transformCase: (name) => transformCaseFunc(name),
		isAllowedAttribute: (name) => Boolean(ALLOWED_ATTR[transformCaseFunc(name)]),
		isSafeForXml: () => SAFE_FOR_XML,
		getRemoved: () => DOMPurify.removed,
		createNodeIterator: (root) => _createNodeIterator(root),
		sanitizeNode(node, root) {
			_sanitizeNode(node, root);
		},
		runShadowNodeHooks(node) {
			_executeHooks(hooks.uponSanitizeShadowNode, node, null);
		}
	});
	/**
	* Takes the FORCE_BODY marker out again. Works on the real body: the walk
	* root is <html> under WHOLE_DOCUMENT, and for DOM input the body may be
	* replaced by the caller's own.
	*
	* @param body the body of the freshly parsed document
	*/
	const _removeForceBodyMarker = function _removeForceBodyMarker(body) {
		const marker = getChildNodes(body)[0];
		if (marker && stringToLowerCase(_readNodeName(marker)) === "remove") _forceRemove(marker);
	};
	/**
	* _initDocument
	*
	* @param dirty - a string of dirty markup
	* @return a DOM, filled with the dirty markup
	*/
	const _initDocument = function _initDocument(dirty) {
		let doc = null;
		let leadingWhitespace = null;
		if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
		else {
			const matches = stringMatch(dirty, LEADING_WHITESPACE);
			leadingWhitespace = matches && matches[0];
		}
		if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = "<html xmlns=\"http://www.w3.org/1999/xhtml\"><head></head><body>" + dirty + "</body></html>";
		const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
		if (NAMESPACE === HTML_NAMESPACE) try {
			doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
		} catch (_) {}
		if (!doc || !doc.documentElement) {
			doc = implementation.createDocument(NAMESPACE, "template", null);
			try {
				doc.documentElement.innerHTML = dirtyPayload;
			} catch (_) {}
		}
		const body = doc.body || doc.documentElement;
		if (FORCE_BODY) _removeForceBodyMarker(body);
		if (dirty && leadingWhitespace) body.insertBefore(document.createTextNode(leadingWhitespace), body.childNodes[0] || null);
		if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
		return WHOLE_DOCUMENT ? doc.documentElement : body;
	};
	/**
	* Creates a NodeIterator over `root`. ownerDocument is read through the
	* cached getter: a form child named "ownerDocument" shadows the direct
	* read and would make createNodeIterator throw.
	*
	* @param root The node to start traversing on.
	* @param characterDataOnly whether to skip elements
	* @return The created NodeIterator
	*/
	const _createNodeIterator = function _createNodeIterator(root) {
		let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
		const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
		return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
	};
	/**
	* Replace template expression syntax (mustache, ERB, template
	* literal) with a space; shared by all SAFE_FOR_TEMPLATES scrub
	* sites. Order matters: mustache, then ERB, then template literal.
	*
	* @param value the string to scrub
	* @returns the scrubbed string
	*/
	const _stripTemplateExpressions = function _stripTemplateExpressions(value) {
		value = stringReplace(value, MUSTACHE_EXPR$1, " ");
		value = stringReplace(value, ERB_EXPR$1, " ");
		value = stringReplace(value, TMPLIT_EXPR$1, " ");
		return value;
	};
	/**
	* Strips template expressions from the character data under `node`,
	* template contents included. Runs after the walk, since an expression can
	* also form when a removed element leaves two text nodes adjacent. Works on
	* the nodes rather than on markup, which keeps node references intact and
	* sees `<%` unescaped. Attribute values are handled in _sanitizeAttributes.
	*
	* @param node The root element whose character data should be scrubbed.
	*/
	const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
		var _node$querySelectorAl;
		_scrubOwnCharacterData(node);
		const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
		if (templates) arrayForEach(templates, (tmpl) => {
			if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
		});
	};
	const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
	const TABLE_REORDERING_PARTS = "caption caption,caption col,caption colgroup,caption tbody,caption td,caption tfoot,caption th,caption thead,caption tr,td caption,td col,td colgroup,td tbody,td td,td tfoot,td th,td thead,td tr,th caption,th col,th colgroup,th tbody,th td,th tfoot,th th,th thead,th tr";
	const TABLE_CONTENT = addToSet({}, [
		"caption",
		"colgroup",
		"col",
		"thead",
		"tbody",
		"tfoot",
		"tr",
		"td",
		"th",
		"style",
		"script",
		"template"
	]);
	/**
	* Moves content the HTML parser would foster-parent to where it would put
	* it: in front of the table. Only a tree the parser did not build, or one
	* changed after the parse, holds such content. Without this, a reparse
	* reorders the text and can join fragments that were not neighbours.
	*
	* @param root The root whose tables should be checked.
	*/
	const _fosterTableContent = function _fosterTableContent(root) {
		var _root$querySelectorAl;
		if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
		const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
		if (!structures || structures.length === 0) return;
		arrayForEach(structures, (structure) => {
			arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
				const nodeType = _readNodeType(child);
				if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
				let table = structure;
				while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
				const tableParent = table && table !== root ? getParentNode(table) : null;
				if (tableParent) try {
					tableParent.insertBefore(child, table);
				} catch (_) {}
			});
		});
	};
	/**
	* Whether a table part sits inside a cell or caption with no table between,
	* a shape the parser repairs by closing the cell or caption and moving the
	* text that follows.
	*
	* @param root The root whose table nesting should be checked.
	* @return true if the parser would reorder table content on a reparse
	*/
	const _tablePartReorders = function _tablePartReorders(root) {
		var _root$querySelectorAl2;
		if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return false;
		const parts = (_root$querySelectorAl2 = root.querySelectorAll) === null || _root$querySelectorAl2 === void 0 ? void 0 : _root$querySelectorAl2.call(root, TABLE_REORDERING_PARTS);
		if (!parts || parts.length === 0) return false;
		let reorders = false;
		arrayForEach(parts, (part) => {
			if (reorders) return;
			const parent = getParentNode(part);
			const nearest = parent && _readNodeType(parent) === NODE_TYPE.element ? closest(parent, "table,caption,td,th") : null;
			if (nearest && stringToLowerCase(_readNodeName(nearest)) !== "table") reorders = true;
		});
		return reorders;
	};
	const MARKER_TAIL_CHARS = "{}%$<";
	const MARKER_HEAD_CHARS = "{}%>";
	/**
	* Whether any two text nodes could complete a marker if reordering brought
	* them together.
	*
	* @param trailing characters ending text nodes
	* @param leading characters starting text nodes
	* @return true if a marker pair is possible
	*/
	const _mayFormMarker = function _mayFormMarker(trailing, leading) {
		return stringIndexOf(trailing, "{") !== -1 && stringIndexOf(leading, "{") !== -1 || stringIndexOf(trailing, "}") !== -1 && stringIndexOf(leading, "}") !== -1 || stringIndexOf(trailing, "$") !== -1 && stringIndexOf(leading, "{") !== -1 || stringIndexOf(trailing, "<") !== -1 && stringIndexOf(leading, "%") !== -1 || stringIndexOf(trailing, "%") !== -1 && stringIndexOf(leading, ">") !== -1;
	};
	/**
	* Normalizes `node` and strips template expressions from its own character
	* data. Template contents and shadow roots are not entered, their own
	* _sanitizeShadowDOM call scrubs them.
	*
	* @param node The root whose own character data should be scrubbed.
	*/
	const _scrubOwnCharacterData = function _scrubOwnCharacterData(node) {
		_fosterTableContent(node);
		node.normalize();
		const walker = _createNodeIterator(node, true);
		let previousText = null;
		const trailingHalfNodes = [];
		let trailingChars = "";
		let leadingChars = "";
		let currentNode = walker.nextNode();
		while (currentNode) {
			let data = currentNode.data;
			if (regExpTest(NUL, data)) {
				data = stringReplace(data, NUL, "");
				currentNode.data = data;
			}
			if (regExpTest(TMPL_MARKER, data)) {
				data = _stripTemplateExpressions(data);
				currentNode.data = data;
			}
			if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
				const first = data[0];
				const last = data.slice(-1);
				if (stringIndexOf(MARKER_TAIL_CHARS, last) !== -1) {
					trailingChars += last;
					arrayPush(trailingHalfNodes, currentNode);
				}
				if (stringIndexOf(MARKER_HEAD_CHARS, first) !== -1) leadingChars += first;
				if (previousText) {
					const tail = previousText.data;
					const boundary = tail[tail.length - 1] + data[0];
					if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
				}
				previousText = currentNode;
			}
			currentNode = walker.nextNode();
		}
		if (_mayFormMarker(trailingChars, leadingChars) && _tablePartReorders(node)) arrayForEach(trailingHalfNodes, (textNode) => {
			textNode.data = stringReplace(textNode.data, TMPL_MARKER_TRAILING, "");
		});
	};
	/**
	* Detects DOM clobbering on a form, the only element whose named children
	* shadow its own properties. Each probe compares a direct read with what
	* the property has to be.
	*
	* @param element element to check for clobbering attacks
	* @return true if clobbered, false if safe
	*/
	const _isClobbered = function _isClobbered(element) {
		const realTagName = getNodeName ? getNodeName(element) : null;
		if (typeof realTagName !== "string") return false;
		if (transformCaseFunc(realTagName) !== "form") return false;
		return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
	};
	/**
	* Reads nodeType through the cached getter, so the result holds for nodes
	* from any realm (GHSA-4w3q-35jp-p934) and cannot be clobbered.
	*
	* @param value anything
	* @return the node type, or null if value is not a DOM node
	*/
	const _nodeTypeOf = function _nodeTypeOf(value) {
		if (!getNodeType || typeof value !== "object" || value === null) return null;
		try {
			const nodeType = getNodeType(value);
			return typeof nodeType === "number" ? nodeType : null;
		} catch (_) {
			return null;
		}
	};
	const _isDocumentFragment = function _isDocumentFragment(value) {
		return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
	};
	const _isNode = function _isNode(value) {
		return _nodeTypeOf(value) !== null;
	};
	function _executeHooks(hooks, currentNode, data) {
		if (hooks.length === 0) return;
		arrayForEach(hooks, (hook) => {
			hook.call(DOMPurify, currentNode, data, CONFIG);
		});
	}
	/**
	* Elements in a state the HTML parser never produces: a void element with
	* children, a text-only element with an element child or, for literal-text
	* elements, with markup-like text. See VOID_ELEMENTS, LITERAL_TEXT_ELEMENTS
	* and ESCAPABLE_TEXT_ELEMENTS. Reads textContent, as an XML document
	* escapes innerHTML. Elements only: a processing instruction's nodeName is
	* its target and can collide with these names.
	*
	* @param currentNode the element to inspect
	* @param tagName the element's transformCaseFunc'd tag name
	* @return true if the element must be removed
	*/
	const _isMalformedElement = function _isMalformedElement(currentNode, tagName) {
		const isVoid = Boolean(VOID_ELEMENTS[tagName]);
		const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
		if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
		if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
		if (isVoid) return currentNode.hasChildNodes();
		if (_isNode(currentNode.firstElementChild)) return true;
		return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
	};
	/**
	* Structural-threat checks that condemn a node regardless of the
	* allowlists: mXSS via namespace confusion, risky CSS construction,
	* processing instructions, markup-bearing comments. Pure predicate;
	* the caller removes. Check order is load-bearing.
	*
	* @param currentNode the node to inspect
	* @param tagName the node's transformCaseFunc'd tag name
	* @param nodeType the node's type, read through the cached getter
	* @param root the current walk root
	* @return true if the node must be removed
	*/
	const _isUnsafeNode = function _isUnsafeNode(currentNode, tagName, nodeType, root) {
		if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
		if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
		if (nodeType === NODE_TYPE.processingInstruction) return true;
		if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
		return false;
	};
	/**
	* Evaluate a CUSTOM_ELEMENT_HANDLING check (a RegExp or a predicate
	* function, per the validation in _parseConfig) against a name.
	* Additional arguments are forwarded to predicate functions - the
	* attributeNameCheck predicate receives the tag name as its second
	* argument. A null/absent check never matches.
	*
	* @param check the configured tagNameCheck / attributeNameCheck value
	* @param name the name to test
	* @param args extra arguments forwarded to a predicate function
	* @return true if the check matches the name
	*/
	const _matchesNameCheck = function _matchesNameCheck(check, name) {
		if (check instanceof RegExp) return regExpTest(check, name);
		if (check instanceof Function) {
			for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
			return Boolean(check(name, ...args));
		}
		return false;
	};
	/**
	* Handles a node whose tag is forbidden or not allowlisted: hoists its
	* content per KEEP_CONTENT and removes it. The one exception is a custom
	* element allowed via CUSTOM_ELEMENT_HANDLING, which is kept.
	*
	* @param currentNode the disallowed node
	* @param tagName the node's transformCaseFunc'd tag name
	* @return true if the node was removed, false if kept
	*/
	const _sanitizeDisallowedNode = function _sanitizeDisallowedNode(currentNode, tagName, root) {
		if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
		if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
			const parentNode = getParentNode(currentNode);
			const childNodes = getChildNodes(currentNode);
			if (childNodes && parentNode && currentNode !== root) {
				const childCount = childNodes.length;
				for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
			}
		}
		_forceRemove(currentNode);
		return true;
	};
	/**
	* Forks an allowlist off its shared binding (the instance default or the
	* setConfig() capture) before a hook sees it, so a hook's widening stays
	* within the call. A set that is already call-local is returned as is.
	*
	* @param hookList the uponSanitize* hook array for this event
	* @param set the current ALLOWED_TAGS / ALLOWED_ATTR binding
	* @param defaultSet the per-instance DEFAULT_ALLOWED_* constant
	* @param setConfigSet the captured setConfig() binding, or null
	* @return a call-local clone if a hook is present and set is still shared,
	*   else set unchanged
	*/
	const _forkSharedAllowlist = function _forkSharedAllowlist(hookList, set, defaultSet, setConfigSet) {
		if (hookList.length === 0) return set;
		return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
	};
	/**
	* A hook may have detached the node it was called for. If so, treat it as
	* removed and stop processing it; the walk root is exempt. On the IN_PLACE
	* path the detached subtree is neutralized right away.
	*
	* @param currentNode the node a hook may have detached
	* @param root the current walk root
	* @return true if the node was detached
	*/
	const _handleHookDetachedNode = function _handleHookDetachedNode(currentNode, root) {
		if (currentNode === root || getParentNode(currentNode) !== null) return false;
		if (IN_PLACE) inPlaceTree.neutralizeSubtree(currentNode);
		inPlaceTree.unmarkVisited(currentNode);
		return true;
	};
	/**
	* _sanitizeElements
	*
	* @protect nodeName
	* @protect textContent
	* @protect removeChild
	* @param currentNode to check for permission to exist
	* @return true if node was killed, false if left alive
	*/
	const _sanitizeElements = function _sanitizeElements(currentNode, root) {
		inPlaceTree.markVisited(currentNode);
		_executeHooks(hooks.beforeSanitizeElements, currentNode, null);
		if (_handleHookDetachedNode(currentNode, root)) return true;
		if (_isClobbered(currentNode)) {
			_forceRemove(currentNode);
			return true;
		}
		const tagName = transformCaseFunc(_readNodeName(currentNode));
		const nodeType = _readNodeType(currentNode);
		ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
		_executeHooks(hooks.uponSanitizeElement, currentNode, {
			tagName,
			allowedTags: ALLOWED_TAGS
		});
		if (_handleHookDetachedNode(currentNode, root)) return true;
		if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
			_forceRemove(currentNode);
			return true;
		}
		if ((FORBID_TAGS[tagName] || !ALLOWED_TAGS[tagName] && !(extraTagCheck && extraTagCheck(tagName))) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
		if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
			_forceRemove(currentNode);
			return true;
		}
		if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
			_forceRemove(currentNode);
			return true;
		}
		if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
			const text = currentNode.textContent;
			const content = _stripTemplateExpressions(text);
			if (text !== content) {
				arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
				currentNode.textContent = content;
			}
		}
		_executeHooks(hooks.afterSanitizeElements, currentNode, null);
		return _handleHookDetachedNode(currentNode, root);
	};
	/**
	* _isValidAttribute
	*
	* @param lcTag Lowercase tag name of containing element.
	* @param lcName Lowercase attribute name.
	* @param value Attribute value.
	* @return Returns true if `value` is valid, otherwise false.
	*/
	const _isValidAttribute = function _isValidAttribute(lcTag, lcName, value) {
		if (FORBID_ATTR[lcName]) return false;
		if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
		if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document || value in formElement)) return false;
		if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
		if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
		if (!(ALLOWED_ATTR[lcName] || extraAttrCheck && extraAttrCheck(lcName, lcTag))) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
		if (URI_SAFE_ATTRIBUTES[lcName]) return true;
		const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
		if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
		if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
		if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
		return !value;
	};
	const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
		"annotation-xml",
		"color-profile",
		"font-face",
		"font-face-format",
		"font-face-name",
		"font-face-src",
		"font-face-uri",
		"missing-glyph"
	]);
	/**
	* _isBasicCustomElement
	* checks if at least one dash is included in tagName, and it's not the first char
	* for more sophisticated checking see https://github.com/sindresorhus/validate-element-name
	*
	* @param tagName name of the tag of the node to sanitize
	* @returns Returns true if the tag name meets the basic criteria for a custom element, otherwise false.
	*/
	const _isBasicCustomElement = function _isBasicCustomElement(tagName) {
		return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
	};
	/**
	* Wrap an attribute value in the matching Trusted Types object when
	* the active policy requires it. Namespaced attributes pass through
	* unchanged (no TT support yet, see
	* https://bugs.chromium.org/p/chromium/issues/detail?id=1305293).
	*
	* @param lcTag lowercase tag name of the containing element
	* @param lcName lowercase attribute name
	* @param namespaceURI the attribute's namespace, if any
	* @param value the attribute value to wrap
	* @return the value, wrapped when Trusted Types demand it
	*/
	const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value) {
		if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
			case "TrustedHTML": return _createTrustedHTML(value);
			case "TrustedScriptURL": return _createTrustedScriptURL(value);
		}
		return value;
	};
	/**
	* Writes a changed attribute value back. If the new value clobbers, the
	* element is removed; if the write fails, the attribute is.
	*
	* @param currentNode the element carrying the attribute
	* @param name the attribute name as present on the element
	* @param namespaceURI the attribute's namespace, if any
	* @param value the new attribute value
	* @return true if the value was written without introducing clobbering
	*/
	const _setAttributeValue = function _setAttributeValue(currentNode, name, namespaceURI, value) {
		try {
			if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
			else currentNode.setAttribute(name, value);
			if (_isClobbered(currentNode)) {
				_forceRemove(currentNode);
				return false;
			}
			return true;
		} catch (_) {
			_removeAttribute(name, currentNode);
			return false;
		}
	};
	/**
	* Value checks that apply before a hook can force-keep an attribute. Also
	* used by isValidAttribute(), so it never approves a value that sanitize()
	* would strip.
	*
	* @param name the attribute name as found on the node (case preserved)
	* @param value the attribute value
	* @returns true if the attribute must be removed because of its value
	*/
	const _isUnsafeAttributeValue = function _isUnsafeAttributeValue(name, value) {
		if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
		return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
	};
	/**
	* _sanitizeAttributes
	*
	* @protect attributes
	* @protect nodeName
	* @protect removeAttribute
	* @protect setAttribute
	*
	* @param currentNode to sanitize
	* @param root the current walk root
	*/
	const _sanitizeAttributes = function _sanitizeAttributes(currentNode, root) {
		_executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
		if (_handleHookDetachedNode(currentNode, root)) return;
		const attributes = _readAttributes(currentNode);
		if (!attributes || _isClobbered(currentNode)) return;
		ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
		const hookEvent = {
			attrName: "",
			attrValue: "",
			keepAttr: true,
			allowedAttributes: ALLOWED_ATTR,
			forceKeepAttr: void 0
		};
		let l = attributes.length;
		const lcTag = transformCaseFunc(_readNodeName(currentNode));
		while (l--) {
			const attr = attributes[l];
			if (!attr) continue;
			const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
			const lcName = transformCaseFunc(name);
			const initValue = attrValue;
			let value = name === "value" ? initValue : stringTrim(initValue);
			let recreatedNamedProp = false;
			hookEvent.attrName = lcName;
			hookEvent.attrValue = value;
			hookEvent.keepAttr = true;
			hookEvent.forceKeepAttr = void 0;
			_executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
			value = hookEvent.attrValue;
			if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
				_removeAttribute(name, currentNode, attr);
				value = SANITIZE_NAMED_PROPS_PREFIX + value;
				recreatedNamedProp = true;
			}
			if (_isUnsafeAttributeValue(name, value)) {
				_removeAttribute(name, currentNode, attr);
				continue;
			}
			if (hookEvent.forceKeepAttr) continue;
			if (!hookEvent.keepAttr) {
				_removeAttribute(name, currentNode, attr);
				continue;
			}
			if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
				_removeAttribute(name, currentNode, attr);
				continue;
			}
			if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
			if (!_isValidAttribute(lcTag, lcName, value)) {
				_removeAttribute(name, currentNode, attr);
				continue;
			}
			value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
			if (value !== initValue) {
				if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
			}
		}
		_executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
		_handleHookDetachedNode(currentNode, root);
	};
	/**
	* Sanitizes one node: the node itself, its attributes and, for a
	* template, its content.
	*
	* @param node the node to sanitize
	* @param root the current walk root
	*/
	const _sanitizeNode = function _sanitizeNode(node, root) {
		_sanitizeElements(node, root);
		_sanitizeAttributes(node, root);
		if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
	};
	/**
	* The engine copies the selected <option> into <selectedcontent>, and
	* copies it again whenever the walk changes the selection, e.g. by removing
	* a wrapper around the option. A copy made after the walk passed
	* <selectedcontent> holds whatever the option held at that moment, so
	* every surviving copy gets a pass of its own once the walk is done.
	* Nothing to do unless a configuration allows the element; IN_PLACE has
	* its own handling, see in-place.ts.
	*
	* @param root the walk root or a template's content
	*/
	const _sanitizeMirrorCopies = function _sanitizeMirrorCopies(root) {
		var _root$querySelectorAl3;
		if (!ALLOWED_TAGS.selectedcontent && !extraTagCheck) return;
		const mirrors = (_root$querySelectorAl3 = root.querySelectorAll) === null || _root$querySelectorAl3 === void 0 ? void 0 : _root$querySelectorAl3.call(root, "selectedcontent");
		if (!mirrors || mirrors.length === 0) return;
		arrayForEach(arraySlice(mirrors), (mirror) => {
			const iterator = _createNodeIterator(mirror);
			let node = iterator.nextNode();
			while (node = iterator.nextNode()) _sanitizeNode(node, mirror);
		});
	};
	const _isSanitizedShadowRoot = function _isSanitizedShadowRoot(shadowRoot) {
		return SANITIZED_SHADOW_ROOTS !== null && setHas(SANITIZED_SHADOW_ROOTS, shadowRoot);
	};
	/**
	* _sanitizeShadowDOM
	*
	* @param fragment to iterate over recursively
	*/
	const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
		if (SANITIZED_SHADOW_ROOTS) setAdd(SANITIZED_SHADOW_ROOTS, fragment);
		let shadowNode = null;
		const shadowIterator = _createNodeIterator(fragment);
		_executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
		while (shadowNode = shadowIterator.nextNode()) {
			_executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
			_sanitizeNode(shadowNode, fragment);
			if (_readNodeType(shadowNode) === NODE_TYPE.element) {
				const innerSr = getShadowRoot(shadowNode);
				if (_isDocumentFragment(innerSr) && !_isSanitizedShadowRoot(innerSr)) {
					_sanitizeAttachedShadowRoots(innerSr);
					_sanitizeShadowDOM2(innerSr);
				}
			}
		}
		_sanitizeMirrorCopies(fragment);
		if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
		_executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
	};
	/**
	* Sanitizes every attached shadow root under `root`, since the node
	* iterator does not enter shadow trees. Needed for IN_PLACE input and for
	* DOM input whose clonable shadow roots were copied by importNode().
	*
	* @param root the subtree root to walk for attached shadow roots
	*/
	const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots(root) {
		const stack = [{
			node: root,
			shadow: null
		}];
		while (stack.length > 0) {
			const item = stack.pop();
			if (item.shadow) {
				if (!_isSanitizedShadowRoot(item.shadow)) _sanitizeShadowDOM2(item.shadow);
				continue;
			}
			const node = item.node;
			const isElement = _readNodeType(node) === NODE_TYPE.element;
			const childNodes = getChildNodes(node);
			if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
				node: childNodes[i],
				shadow: null
			});
			if (isElement) {
				const rootName = getNodeName ? getNodeName(node) : null;
				if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
					const content = node.content;
					if (_isDocumentFragment(content)) stack.push({
						node: content,
						shadow: null
					});
				}
			}
			if (isElement) {
				const sr = getShadowRoot(node);
				if (_isDocumentFragment(sr)) stack.push({
					node: null,
					shadow: sr
				}, {
					node: sr,
					shadow: null
				});
			}
		}
	};
	const _sanitize = function _sanitize(dirty) {
		let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
		let body = null;
		let importedNode = null;
		let currentNode = null;
		let returnNode = null;
		if (!dirty) dirty = "";
		if (typeof dirty !== "string" && !_isNode(dirty)) {
			dirty = stringifyValue(dirty);
			if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
		}
		if (!DOMPurify.isSupported) return dirty;
		if (SET_CONFIG) {
			ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
			ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
		} else _parseConfig(cfg);
		ACTIVE_CONFIG = CONFIG;
		DOMPurify.removed = [];
		const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
		let inPlaceNodes = [];
		const outerTracking = inPlaceTree.saveTracking();
		SANITIZED_SHADOW_ROOTS = _isNode(dirty) ? setCreate() : null;
		if (inPlace) {
			inPlaceTree.neutralizePatchLinkage(dirty);
			inPlaceNodes = inPlaceTree.collectLiveNodes(dirty);
			const nn = _readNodeName(dirty);
			if (typeof nn === "string") {
				const tagName = transformCaseFunc(nn);
				if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
					inPlaceTree.failClosed(dirty, inPlaceNodes);
					throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
				}
			}
			if (_isClobbered(dirty)) {
				inPlaceTree.failClosed(dirty, inPlaceNodes);
				throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
			}
			inPlaceTree.startTracking();
		} else if (_isNode(dirty)) {
			body = _initDocument("<!---->");
			const scratchDocument = body.ownerDocument;
			importedNode = scratchDocument.importNode(dirty, true);
			const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
			if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
				scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
				body = importedNode;
			} else if (isHtmlElement && importedNode.nodeName === "HTML") {
				scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
				body = importedNode;
			} else body.appendChild(importedNode);
			_sanitizeAttachedShadowRoots(body);
		} else {
			if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
			body = _initDocument(dirty);
			if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
		}
		const walkRoot = inPlace ? dirty : body;
		let mirrorObserver = null;
		try {
			if (inPlace) {
				mirrorObserver = inPlaceTree.observeMirrorTargets(inPlaceNodes);
				_sanitizeAttachedShadowRoots(dirty);
			}
			const nodeIterator = _createNodeIterator(walkRoot);
			while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
			if (inPlace) inPlaceTree.sanitizeUnvisitedNodes(dirty, inPlaceNodes);
			else _sanitizeMirrorCopies(body);
		} catch (error) {
			if (inPlace) inPlaceTree.failClosed(dirty, inPlaceNodes);
			throw error;
		} finally {
			if (mirrorObserver) inPlaceTree.neutralizeMirrorCopies(mirrorObserver);
			inPlaceTree.restoreTracking(outerTracking);
		}
		if (inPlace) {
			if (inPlaceTree.neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
			if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
			return dirty;
		}
		if (RETURN_DOM) {
			if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
			if (RETURN_DOM_FRAGMENT) {
				returnNode = createDocumentFragment.call(body.ownerDocument);
				while (body.firstChild) returnNode.appendChild(body.firstChild);
			} else returnNode = body;
			if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
			return returnNode;
		}
		if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
		let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
		if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
		return _signOutput(serializedHTML);
	};
	DOMPurify.sanitize = function(dirty) {
		let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
		const outerConfig = ACTIVE_CONFIG;
		const outerTags = ALLOWED_TAGS;
		const outerAttr = ALLOWED_ATTR;
		const outerRemoved = DOMPurify.removed;
		const outerShadowRoots = SANITIZED_SHADOW_ROOTS;
		ACTIVE_CONFIG = null;
		try {
			return _sanitize(dirty, cfg);
		} finally {
			ACTIVE_CONFIG = outerConfig;
			SANITIZED_SHADOW_ROOTS = outerShadowRoots;
			if (outerConfig) {
				if (!SET_CONFIG) _parseConfig(outerConfig);
				ALLOWED_TAGS = outerTags;
				ALLOWED_ATTR = outerAttr;
				DOMPurify.removed = outerRemoved;
			}
		}
	};
	DOMPurify.setConfig = function() {
		let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
		_parseConfig(cfg);
		SET_CONFIG = true;
		SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
		SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
	};
	DOMPurify.clearConfig = function() {
		CONFIG = null;
		SET_CONFIG = false;
		SET_CONFIG_ALLOWED_TAGS = null;
		SET_CONFIG_ALLOWED_ATTR = null;
		trustedTypesPolicy = defaultTrustedTypesPolicy;
		emptyHTML = "";
	};
	DOMPurify.isValidAttribute = function(tag, attr, value) {
		if (!CONFIG) _parseConfig({});
		const lcTag = transformCaseFunc(tag);
		const lcName = transformCaseFunc(attr);
		if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
		return _isValidAttribute(lcTag, lcName, value);
	};
	DOMPurify.addHook = function(entryPoint, hookFunction) {
		if (typeof hookFunction !== "function") return;
		if (!objectHasOwnProperty(hooks, entryPoint)) return;
		arrayPush(hooks[entryPoint], hookFunction);
	};
	DOMPurify.removeHook = function(entryPoint, hookFunction) {
		if (!objectHasOwnProperty(hooks, entryPoint)) return;
		if (hookFunction !== void 0) {
			const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
			return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
		}
		return arrayPop(hooks[entryPoint]);
	};
	DOMPurify.removeHooks = function(entryPoint) {
		if (!objectHasOwnProperty(hooks, entryPoint)) return;
		hooks[entryPoint] = [];
	};
	DOMPurify.removeAllHooks = function() {
		hooks = _createHooksMap();
	};
	return DOMPurify;
}
var purify_default = createDOMPurify();

const METADATA_LANGUAGE = 'metadata';

const TAB_CLASS = 'htmlfrontmatter-mode-toggle';
const TAB_ACTIVE_CLASS = 'htmlfrontmatter-mode-toggle-active';
const TAB_BELOW_CLASS = 'htmlfrontmatter-mode-toggle-below';
const RENDERED_SELECTED_CLASS = 'htmlfrontmatter-rendered-selected';
const HIDDEN_CODE_CLASS = 'htmlfrontmatter-hidden-code';
const RENDERED_CLASS = 'htmlfrontmatter-rendered';
const PLACEHOLDER_CLASS = 'htmlfrontmatter-placeholder';

function isHTMLFrontMatterLanguage(language) {
    return (language ?? '').trim().toLowerCase() === 'html'
}

// A metadata code_block (a sibling plugin) is also a leading-position
// block and takes position 0 when present, shifting the HTML preamble's
// own valid position to right after it. A plain inline string check
// rather than a package dependency, matching isHTMLFrontMatterLanguage's own
// "html" check.
//
// Returns a ProseMirror position, not a child index: the block after
// metadata is at position `first.nodeSize`, not position 1.
function expectedPreamblePosition(doc) {
    const first = doc.firstChild;
    return (first?.type.name === 'code_block' && first.attrs.language === METADATA_LANGUAGE) ? first.nodeSize : 0
}

// Instances add themselves in the constructor, remove themselves in
// destroy(). Needed because ProseMirror does NOT call a NodeView's own
// update() for a PURE position shift (a preceding sibling inserted, this
// node's own attrs/content unchanged): getPos() correctly returns the new
// position (it's a live closure), the same instance survives (not
// destroyed/recreated), but update() is never invoked. That means
// update()'s own position-0 check below can never fire for exactly the
// case it exists to catch. checkAllPositions(), called from
// HTMLFrontMatterPlugin's Plugin view-update hook (which DOES fire on every
// transaction, unlike a NodeView's own update()), is the actual
// enforcement mechanism; update()'s check is defense in depth for the
// (currently unobserved, but not provably impossible) case where a
// content-changing edit happens to co-occur with a position change.
const liveInstances = new Set();

/**
 * NodeView for a code_block whose language is html AND which sits at the
 * expected leading position -- position 0 normally, or right after it when a
 * metadata code_block (codeview-metadata) occupies position 0
 * (see expectedPreamblePosition) -- the shape markupeditor-app's markdown import
 * rewrites a leading raw-HTML block into (see markdown.js), and the shape
 * MarkupDocument.extractHTMLPreamble unwraps back to raw HTML on export.
 * Extends MU.CodeView: inherits dom (<pre>), contentDOM (<code>), the
 * Language tab, and the this.dom.codeView = this backreference
 * codeLanguageTabPlugin uses to find and activate the current NodeView.
 *
 * Unlike Mermaid (which applies to every mermaid-language block,
 * regardless of position, and renders trusted SVG from an async render
 * call), this view is position-dependent and renders untrusted content
 * synchronously through DOMPurify. Position enforcement is NOT solely
 * update()-based (see liveInstances comment above) -- once
 * checkAllPositions() (or update()) observes getPos() !== expectedPreamblePosition(...), this instance
 * permanently falls back to Source-only display via forceSourceOnly()
 * rather than ProseMirror discarding/reconstructing it as a plain CodeView
 * (there is no public API to force that rebuild from outside the NodeView
 * lifecycle). Functionally equivalent for the one thing that matters --
 * it stops rendering live HTML the moment it's no longer the leading
 * block -- even though the instance's own class identity doesn't change.
 *
 * Adds two tabs (Source, Rendered) and a rendered-HTML box, all DOM
 * siblings of contentDOM inside dom, matching MermaidView's tab pattern.
 * Mode ('source' | 'rendered') is plain instance state.
 */
class HTMLFrontMatterView extends MU.CodeView {
    constructor(node, view, getPos, languageDialog, { sanitize = purify_default.sanitize, purifyConfig = {} } = {}) {
        super(node, view, getPos, languageDialog);
        this.getPos = getPos;
        this.sanitize = sanitize;
        this.purifyConfig = purifyConfig;
        this.node = node;

        this.mode = 'source';
        this.isActive = false;
        this.lastRenderedText = null;
        this.cachedSanitized = null; // the SANITIZED OUTPUT, cached alongside the input text -- see paintRendered()
        // Set false, permanently, by forceSourceOnly() -- see class doc
        // comment. The factory only ever constructs this class when
        // getPos() === 0 already holds, so true is the correct initial
        // value here.
        this.positionValid = true;

        liveInstances.add(this);

        this.renderedContainer = document.createElement('div');
        this.renderedContainer.contentEditable = 'false';
        // Clicking the rendered box moves the ProseMirror selection into the
        // block's (invisible-while-collapsed, but still real) content --
        // same pattern as MermaidView's diagram click handling.
        this.renderedContainer.addEventListener('mousedown', (e) => {
            if (e.button > 0 || e.ctrlKey) return // a click for the context menu
            e.preventDefault();
            this.selectRenderedBlock();
        });

        this.sourceTab = this.buildModeTab('Source', 'source', () => this.setMode(true));
        this.renderedTab = this.buildModeTab('Rendered', 'rendered', () => this.setMode(false));

        // Defaults to attempting Rendered; setMode's empty-content guard
        // (in ensureRendered) falls back to Source for a block with no
        // content yet.
        this.setMode(false);
    }

    // Selects the block while something stands in for its source, and says whether it did. A click there
    // uses this, as does a host showing a context menu for it.
    selectRenderedBlock() {
        if (this.mode !== 'rendered') return false
        const pos = this.getPos();
        if (pos === undefined) return false
        this.view.dispatch(this.view.state.tr.setSelection(Selection.near(this.view.state.doc.resolve(pos + 1))));
        return true
    }

    update(node) {
        const handled = super.update(node); // syncs language class + Language tab label
        if (!handled) return false
        // Language dialog can change node.attrs.language on this SAME node
        // identity without ProseMirror rebuilding the NodeView -- returning
        // false tells it to discard this instance and ask the factory
        // again, which (language no longer html) builds a plain CodeView.
        if (!isHTMLFrontMatterLanguage(node.attrs.language)) return false
        // Defense in depth, not the primary enforcement -- see the class
        // doc comment and liveInstances' comment. A pure position shift
        // (no attrs/content change) never reaches this method at all;
        // checkAllPositions() is what actually catches that case. This
        // check only matters for the (unobserved) case of a
        // content-changing edit that also happens to shift position.
        // expectedPreamblePosition, not a bare 0 -- a metadata block at
        // position 0 shifts the HTML preamble's own valid position.
        if (this.getPos() !== expectedPreamblePosition(this.view.state.doc)) {
            this.forceSourceOnly();
            return true
        }
        // The base update replaced the code element's class with just the language class.
        this.contentDOM.classList.toggle(HIDDEN_CODE_CLASS, this.mode === 'rendered');
        this.node = node;
        const text = node.textContent;
        if (text !== this.lastRenderedText) {
            // Content actually changed since the cache was last populated.
            // If Rendered is currently showing, re-render immediately; if
            // Source is showing, leave it be (editing while Source is
            // showing must never re-render on every keystroke) and let a
            // later, explicit switch to Rendered pick up the fresh text.
            this.lastRenderedText = null;
            this.cachedSanitized = null;
            this.contentDOM.classList.toggle(HIDDEN_CODE_CLASS, this.mode === 'rendered');
            if (this.mode === 'rendered') this.ensureRendered();
        }
        return true
    }

    setActive(isActive) {
        super.setActive(isActive); // Language tab, via MU.CodeView
        this.isActive = isActive;
        if (isActive) {
            const shouldBeBelow = !this.hasRoomAbove();
            if (!this.dom.contains(this.sourceTab)) this.dom.appendChild(this.sourceTab);
            // Once forceSourceOnly() has run, the Rendered tab is never
            // re-offered -- there is nothing left to toggle back to.
            if (this.positionValid && !this.dom.contains(this.renderedTab)) this.dom.appendChild(this.renderedTab);
            this.sourceTab.classList.toggle(TAB_BELOW_CLASS, shouldBeBelow);
            this.renderedTab.classList.toggle(TAB_BELOW_CLASS, shouldBeBelow);
            this.positionTabs();
        } else {
            if (this.dom.contains(this.sourceTab)) this.dom.removeChild(this.sourceTab);
            if (this.dom.contains(this.renderedTab)) this.dom.removeChild(this.renderedTab);
        }
        this.syncSelectedClass();
    }

    // codeLanguageTabPlugin (markupeditor-base) only calls setActive when the
    // SELECTED instance itself changes -- matches MermaidView's reasoning
    // for why setMode must also re-sync the border, not just setActive.
    syncSelectedClass() {
        this.renderedContainer.classList.toggle(RENDERED_SELECTED_CLASS, this.isActive && this.mode === 'rendered');
    }

    destroy() {
        liveInstances.delete(this);
        super.destroy();
    }

    // The actual position-0 enforcement mechanism -- see the class doc
    // comment and liveInstances' comment for why this exists instead of
    // relying on update(). Called from HTMLFrontMatterPlugin's Plugin
    // view-update hook on every transaction.
    static checkAllPositions() {
        for (const instance of liveInstances) {
            if (instance.getPos() !== expectedPreamblePosition(instance.view.state.doc)) instance.forceSourceOnly();
        }
    }

    // Idempotent, one-way: once a block is no longer at position 0, it
    // never renders live HTML again for the lifetime of this instance
    // (undo back to position 0 constructs a fresh instance via the
    // factory, which re-evaluates the position check from scratch).
    forceSourceOnly() {
        if (!this.positionValid) return
        this.positionValid = false;
        if (this.dom.contains(this.renderedTab)) this.dom.removeChild(this.renderedTab);
        this.setMode(true);
    }

    buildModeTab(label, tabType, onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = TAB_CLASS;
        button.dataset.tab = tabType;
        // Without this, the button is ambiguous to the browser's native
        // cursor placement as part of the code_block's editable text flow.
        button.contentEditable = 'false';
        button.textContent = label;
        button.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation(); // don't also trigger renderedContainer's select-on-click handler
            onClick();
        });
        return button
    }

    // Explicit SET, not a toggle: clicking the already-active tab is a
    // harmless no-op rather than flipping away from it. Belt-and-suspenders
    // guard against 'rendered' once positionValid is false -- the
    // renderedTab is removed by forceSourceOnly()/setActive() so this
    // shouldn't be reachable via a click, but a queued event or a stray
    // call is a silent no-op rather than a violation of the invariant.
    setMode(isSource) {
        if (!isSource && !this.positionValid) return
        const nextMode = isSource ? 'source' : 'rendered';
        if (nextMode === this.mode) return
        this.mode = nextMode;
        this.syncModeClasses();
        if (this.mode === 'rendered') this.ensureRendered();
    }

    // domObserver.stop()/start() bracketing: called from a tab click and
    // from update(), both outside a ProseMirror-initiated dispatch/update
    // cycle in the tab-click case -- same reasoning as MermaidView's
    // syncModeClasses, which this mirrors directly.
    syncModeClasses() {
        this.view.domObserver?.stop();
        try {
            const isSource = this.mode === 'source';
            this.sourceTab.classList.toggle(TAB_ACTIVE_CLASS, isSource);
            this.renderedTab.classList.toggle(TAB_ACTIVE_CLASS, !isSource);
            this.contentDOM.classList.toggle(HIDDEN_CODE_CLASS, !isSource);
            if (isSource && this.dom.contains(this.renderedContainer)) this.dom.removeChild(this.renderedContainer);
            if (!isSource && !this.dom.contains(this.renderedContainer)) this.dom.appendChild(this.renderedContainer);
        } finally {
            this.view.domObserver?.start();
        }
        this.syncSelectedClass();
    }

    // Deferred to a frame, matching MU.CodeView's Language-tab positioning.
    positionTabs() {
        requestAnimationFrame(() => {
            if (!this.dom.isConnected) return
            const gap = 4;
            let right = gap;
            if (this.tab && this.dom.contains(this.tab)) right = this.tab.offsetWidth + gap;
            if (this.dom.contains(this.renderedTab)) {
                this.renderedTab.style.right = `${right}px`;
                right += this.renderedTab.offsetWidth + gap;
            }
            if (this.dom.contains(this.sourceTab)) this.sourceTab.style.right = `${right}px`;
        });
    }

    ensureRendered() {
        const text = this.node.textContent;
        if (text.trim() === '') {
            // Nothing to render -- fall back to Source. setMode is a no-op
            // if already there (can't happen on the very first call, since
            // this is only reached via setMode(false) having just set
            // mode = 'rendered').
            this.setMode(true);
            return
        }
        // Cache the SANITIZED OUTPUT, not just the input text -- matches
        // MermaidView caching the resolved SVG (this.cached.svg), not
        // re-invoking render() on every paint. Caching input text alone
        // and re-sanitizing on every call was a real bug caught by
        // htmlfrontmatterview.test.js's caching test (sanitize was called
        // twice for one genuine content change, since switching modes
        // back and forth re-ran it on the unchanged cache hit too).
        if (this.lastRenderedText !== text) {
            this.lastRenderedText = text;
            this.cachedSanitized = this.sanitize(text, this.purifyConfig);
        }
        this.paintRendered();
    }

    // DOMPurify.sanitize is synchronous, unlike MermaidView's async
    // render() -- no pending/error state, no render-token staleness guard
    // needed. Default DOMPurify config already strips <script>, event
    // handler attributes, and javascript: URLs while permitting the safe
    // HTML a README preamble actually uses (p, img, a, span, br, div, ...).
    paintRendered() {
        if (this.cachedSanitized === null) {
            this.renderedContainer.classList.add(PLACEHOLDER_CLASS);
            this.renderedContainer.textContent = '';
            return
        }
        this.renderedContainer.classList.remove(PLACEHOLDER_CLASS);
        this.renderedContainer.classList.add(RENDERED_CLASS);
        this.renderedContainer.innerHTML = this.cachedSanitized;
    }
}

const HIDE_CARET_CLASS = 'htmlfrontmatter-hide-caret';

class HTMLFrontMatterPlugin {

    // Add the htmlfrontmatter css to the root node
    adoptHTMLFrontMatterStyles(view) {
        const root = view.dom.getRootNode();
        if (!root.adoptedStyleSheets?.includes(sheet)) {
            root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        }
    }

    // Return the HTMLFrontMatterView at the pos in the view
    htmlFrontMatterViewAt(view, pos) {
        const instance = view.nodeDOM(pos)?.codeView;
        return instance instanceof HTMLFrontMatterView ? instance : null
    }

    // If we are looking at rendered HTML as opposed to source, return the HTMLFrontMatterView
    renderedBlockAt(view, pos) {
        const instance = this.htmlFrontMatterViewAt(view, pos);
        return instance?.mode === 'rendered' ? instance : null
    }

    // Plain ArrowLeft/ArrowRight treats a Rendered-mode code_block as a single
    // atomic hop, like an image: arrowing in lands on the canonical position.
    // Mirrors MermaidPlugin.handleDiagramArrowKey.
    handleHTMLFrontMatterArrowKey(view, event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false
        if (event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return false
        const { state } = view;
        const sel = state.selection;
        if (!(sel instanceof TextSelection) || !sel.empty) return false
        const dir = event.key === 'ArrowLeft' ? -1 : 1;

        if (sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
            const blockPos = sel.$from.before(sel.$from.depth);
            if (this.renderedBlockAt(view, blockPos)) {
                const node = state.doc.nodeAt(blockPos);
                const targetPos = dir < 0 ? blockPos : blockPos + node.nodeSize;
                if (targetPos < 0 || targetPos > state.doc.content.size) return false
                const newSel = Selection.near(state.doc.resolve(targetPos), dir);
                view.dispatch(state.tr.setSelection(newSel).scrollIntoView());
                return true
            }
        }

        const targetPos = sel.from + dir;
        if (targetPos < 0 || targetPos > state.doc.content.size) return false
        let blockPos = null;
        if (dir > 0) {
            const node = state.doc.nodeAt(targetPos);
            if (node && node.type.name === 'code_block') blockPos = targetPos;
        } else {
            const $target = state.doc.resolve(targetPos);
            if ($target.depth === 0) {
                const before = $target.nodeBefore;
                if (before && before.type.name === 'code_block') blockPos = targetPos - before.nodeSize;
            }
        }
        if (blockPos === null || !this.renderedBlockAt(view, blockPos)) return false
        const newSel = Selection.near(state.doc.resolve(blockPos + 1));
        view.dispatch(state.tr.setSelection(newSel).scrollIntoView());
        return true
    }

    // Delete/Backspace on (or adjacent to) a Rendered-mode block removes the
    // WHOLE block atomically. Mirrors MermaidPlugin.handleDiagramDeleteKey.
    handleHTMLFrontMatterDeleteKey(view, event) {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return false
        if (event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return false
        const { state } = view;
        const sel = state.selection;
        if (!(sel instanceof TextSelection) || !sel.empty) return false
        const dir = event.key === 'Backspace' ? -1 : 1;

        if (sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
            const blockPos = sel.$from.before(sel.$from.depth);
            const node = this.renderedBlockAt(view, blockPos) && state.doc.nodeAt(blockPos);
            if (node) {
                view.dispatch(state.tr.delete(blockPos, blockPos + node.nodeSize).scrollIntoView());
                return true
            }
        }

        if (sel.$from.parent.type.name === 'code_block') return false

        const targetPos = sel.from + dir;
        if (targetPos < 0 || targetPos > state.doc.content.size) return false
        if (dir < 0) {
            const $target = state.doc.resolve(targetPos);
            if ($target.depth !== 0) return false
            const before = $target.nodeBefore;
            if (!before || before.type.name !== 'code_block') return false
            const blockPos = targetPos - before.nodeSize;
            if (!this.renderedBlockAt(view, blockPos)) return false
            view.dispatch(state.tr.delete(blockPos, targetPos).scrollIntoView());
            return true
        } else {
            const node = state.doc.nodeAt(targetPos);
            if (!node || node.type.name !== 'code_block') return false
            if (!this.renderedBlockAt(view, targetPos)) return false
            view.dispatch(state.tr.delete(targetPos, targetPos + node.nodeSize).scrollIntoView());
            return true
        }
    }

    selectedRenderedBlockPos(view) {
        const sel = view.state.selection;
        if (!(sel instanceof TextSelection) || !sel.empty) return null
        if (sel.$from.depth === 0 || sel.$from.parent.type.name !== 'code_block') return null
        const blockPos = sel.$from.before(sel.$from.depth);
        return this.renderedBlockAt(view, blockPos) ? blockPos : null
    }

    // Writes the whole node to the clipboard, matching MermaidPlugin.handleDiagramCopy.
    handleHTMLFrontMatterCopy(view, event) {
        const blockPos = this.selectedRenderedBlockPos(view);
        if (blockPos === null) return false
        const node = view.state.doc.nodeAt(blockPos);
        if (!node) return false
        const slice = NodeSelection.create(view.state.doc, blockPos).content();
        const { dom, text } = view.serializeForClipboard(slice);
        event.clipboardData?.clearData();
        event.clipboardData?.setData('text/html', dom.innerHTML);
        event.clipboardData?.setData('text/plain', text);
        event.preventDefault();
        return false
    }

    handleHTMLFrontMatterCut(view, event) {
        const blockPos = this.selectedRenderedBlockPos(view);
        if (blockPos === null) return false
        this.handleHTMLFrontMatterCopy(view, event);
        const node = view.state.doc.nodeAt(blockPos);
        if (node) view.dispatch(view.state.tr.delete(blockPos, blockPos + node.nodeSize).scrollIntoView().setMeta('uiEvent', 'cut'));
        return false
    }

    // Registered via handleDOMEvents.paste, not the handlePaste prop -- same
    // reasoning as MermaidPlugin.handleDiagramPaste.
    handleHTMLFrontMatterPaste(view, event) {
        const blockPos = this.selectedRenderedBlockPos(view);
        if (blockPos === null) return false
        const node = view.state.doc.nodeAt(blockPos);
        if (!node) return false
        const data = event.clipboardData;
        if (!data) return false
        const text = data.getData('text/plain') || data.getData('Text');
        const html = data.getData('text/html');
        const contentSel = TextSelection.create(view.state.doc, blockPos + 1, blockPos + node.nodeSize - 1);
        const slice = __parseFromClipboard(view, text, html, false, contentSel.$from);
        if (!slice) return false
        const tr = view.state.tr.setSelection(contentSel).replaceSelection(slice);
        view.dispatch(tr.scrollIntoView());
        event.preventDefault();
        return false
    }

    createPlugin() {
        return new Plugin({
            props: {
                handleKeyDown: (view, event) => this.handleHTMLFrontMatterArrowKey(view, event) || this.handleHTMLFrontMatterDeleteKey(view, event),
                handleDOMEvents: {
                    copy: (view, event) => this.handleHTMLFrontMatterCopy(view, event),
                    cut: (view, event) => this.handleHTMLFrontMatterCut(view, event),
                    paste: (view, event) => this.handleHTMLFrontMatterPaste(view, event)
                }
            },
            view: (editorView) => {
                const syncCaretClass = (v) => {
                    const sel = v.state.selection;
                    let hideCaret = false;
                    if (sel instanceof TextSelection && sel.$from.depth > 0 && sel.$from.parent.type.name === 'code_block') {
                        hideCaret = !!this.renderedBlockAt(v, sel.$from.before(sel.$from.depth));
                    }
                    v.dom.classList.toggle(HIDE_CARET_CLASS, hideCaret);
                };
                // Runs on EVERY transaction, unlike a NodeView's own
                // update() -- the actual position-0 enforcement mechanism.
                // See HTMLFrontMatterView's class doc comment: a pure position
                // shift (no attrs/content change on the code_block itself)
                // never triggers a NodeView-level update() call at all, so
                // enforcement has to live here instead.
                const onUpdate = (v) => {
                    syncCaretClass(v);
                    HTMLFrontMatterView.checkAllPositions();
                };
                syncCaretClass(editorView);
                return { update: onUpdate }
            }
        })
    }

    // A non-htmlfrontmatter instance can still see a language change TO html
    // later (the Language dialog mutates node.attrs.language on the same
    // node identity, so ProseMirror calls update() on the EXISTING
    // instance rather than reconsulting the factory) -- mirrors
    // MermaidPlugin.wrapForMermaidUpgrade, plus the leading-position check this
    // plugin additionally needs. getPos is captured from
    // makeCodeBlockFactory's own closure (not read off instance) since a
    // plain CodeView is not guaranteed to expose it as a property the way
    // HTMLFrontMatterView does. update() returning false is what tells
    // ProseMirror to discard this one instance and ask the factory again.
    wrapForHTMLFrontMatterUpgrade(instance, view, getPos) {
        const delegateUpdate = instance.update.bind(instance);
        instance.update = (node) => (isHTMLFrontMatterLanguage(node.attrs.language) && getPos() === expectedPreamblePosition(view.state.doc)) ? false : delegateUpdate(node);
        return instance
    }

    // Delegates to whatever's already installed for code_block, not assumed
    // to be CodeView specifically -- the same capture-wrap-delegate
    // composability contract MermaidPlugin follows, so independently
    // authored language-specific plugins can layer factories regardless of
    // load order.
    // The leading-position check (expectedPreamblePosition -- 0 normally, or right
    // after it when a metadata block occupies position 0) happens here, at factory time; ongoing
    // enforcement as the document is edited is HTMLFrontMatterView.
    // checkAllPositions(), not this factory (see that class's doc comment
    // for why a NodeView's own update() can't be relied on for a pure
    // position shift).
    makeCodeBlockFactory(originalFactory, languageDialog, htmlFrontMatterViewOptions = {}) {
        return (node, view, getPos) => {
            if (isHTMLFrontMatterLanguage(node.attrs.language) && getPos() === expectedPreamblePosition(view.state.doc)) {
                return new HTMLFrontMatterView(node, view, getPos, languageDialog, htmlFrontMatterViewOptions)
            }
            return this.wrapForHTMLFrontMatterUpgrade(originalFactory(node, view, getPos), view, getPos)
        }
    }

    // On macOS, Cmd+V never reaches the DOM as a paste event at all: NSResponder's
    // paste(_:) (MarkupWKWebView.swift) reads NSPasteboard directly and, whenever
    // the selection is inside a <pre>, calls MU.pasteCode(text) via
    // executeJavaScript -- bypassing handleDOMEvents.paste (and
    // handleHTMLFrontMatterPaste) entirely. MU.pasteCode itself is a plain
    // view.dispatch(view.state.tr.insertText(text)) at the current (collapsed)
    // selection, with no notion of "this code_block is atomically selected and
    // should have its whole content replaced" -- landing the pasted text at the
    // very start of a Rendered-mode block's content instead of replacing it.
    // Wrapping MU.pasteCode itself (not modifying it in markupeditor-base, which
    // has no reason to know about front matter) catches this regardless of which
    // path (native Swift injection or a real DOM paste event, wherever one does
    // still fire) invoked it. Mirrors MermaidPlugin.wrapPasteCodeForDiagram.
    wrapPasteCodeForHTMLFrontMatter(view) {
        const originalPasteCode = MU.pasteCode;
        MU.pasteCode = (text) => {
            const blockPos = this.selectedRenderedBlockPos(view);
            if (blockPos === null) return originalPasteCode(text)
            const node = view.state.doc.nodeAt(blockPos);
            const from = blockPos + 1;
            const to = blockPos + node.nodeSize - 1;
            const tr = text ? view.state.tr.replaceWith(from, to, view.state.schema.text(text)) : view.state.tr.delete(from, to);
            view.dispatch(tr.scrollIntoView());
        };
    }

    // Wires this plugin into the currently active editor view: adopts the
    // htmlfrontmatter stylesheet, installs the code_block NodeView factory
    // override, wraps MU.pasteCode, and adds the keyboard/clipboard Plugin
    // to the editor state. Deliberately does not call MU.registerPlugin, as
    // an internal plugin -- but unlike codeview-metadata's own
    // 'metadata' tag, this doesn't hide the leading block from the Code
    // Language submenu: 'html' is one of highlight.js's built-in recognized
    // languages (isRecognizedLanguage in markupeditor-base falls back to
    // hljs.getLanguage independent of any plugin registration), and the
    // submenu's item label is the raw language string, not a registered
    // plugin's display name. So an 'html'-language leading block still
    // shows as "html" there, same as any ordinary HTML code sample would.
    // Registering under this plugin's own display name never controlled
    // that -- it only avoided an "unrecognized language" warning if someone
    // typed the literal string "FrontMatter" into the free-text Language
    // dialog, which is not a path that ever mattered.
    install() {
        const view = MU.activeView();
        if (!view) return

        this.adoptHTMLFrontMatterStyles(view);

        const codeBlockFactory = this.makeCodeBlockFactory(view.props.nodeViews.code_block, MU.languageDialog);
        view.setProps({ nodeViews: { ...view.props.nodeViews, code_block: codeBlockFactory } });
        this.wrapPasteCodeForHTMLFrontMatter(view);

        const plugin = this.createPlugin();
        view.updateState(view.state.reconfigure({ plugins: [plugin, ...view.state.plugins] }));
    }
}

const htmlFrontMatterPlugin = new HTMLFrontMatterPlugin();

htmlFrontMatterPlugin.install();

export { HTMLFrontMatterPlugin, htmlFrontMatterPlugin, isHTMLFrontMatterLanguage };

import sax, { type QualifiedAttribute, type QualifiedTag } from 'sax'

import { SVG_MAX_FILE_SIZE } from './media-types'

/**
 * Upload check for SVG project and job logos.
 *
 * SVG is a text format that can carry scripts, links and embedded web pages. Only plain vector
 * drawings are accepted: anything else is refused with a message saying how to fix the file.
 * The file is never cleaned or changed, only accepted or refused.
 *
 * The check is an allow-list. The file must be well-formed UTF-8 XML whose root is an SVG
 * <svg> element with a size. It may contain only ordinary drawing elements, plus metadata from
 * drawing tools that browsers ignore. Links may only point inside the file (#id). There may be
 * no DOCTYPE, no processing instructions and no event-handler attributes.
 *
 * Payload runs its own, looser SVG check as well. This one runs first, so the admin sees a specific
 * message. See the Media collection for where it runs and how SVG files are served.
 */

export type SvgCheckResult = { ok: true } | { ok: false; reason: string }

/** Messages shown in the admin when an SVG logo is refused. */
export const SVG_MESSAGES = {
  tooLarge:
    'This SVG is larger than 256 KB. Logos are usually much smaller: export it again as a plain or optimized SVG.',
  invalid:
    'This file isn’t a valid SVG drawing. Export it again from your design tool as a plain SVG (UTF-8).',
  notSvgRoot:
    'This file isn’t an SVG drawing: its main element must be <svg> with the standard SVG namespace. Export it again as a plain SVG.',
  noSize:
    'This SVG has no size (a viewBox, or a width and height). Export it again from your design tool.',
  doctype:
    'This SVG has a DOCTYPE or ENTITY line, which isn’t allowed. Export it again without it (in Inkscape: File > Save As > Plain SVG), or delete the line that starts with <!DOCTYPE.',
  instruction:
    'This SVG contains a processing instruction (such as xml-stylesheet), which isn’t allowed. Export it again as a plain SVG.',
  code: 'This SVG contains code (a script, or an event handler such as onload), which isn’t allowed. Export it again as a plain SVG.',
  external:
    'This SVG points to something outside the file (a web address, a data: link or another file), which isn’t allowed. Export it again as a plain SVG.',
  css: 'This SVG’s styles load something from outside the file, which isn’t allowed. Export it again as a plain SVG.',
  nestedUse:
    'This SVG reuses shapes inside reused shapes (nested <use>), which isn’t allowed. Export it again as a plain SVG.',
  tooComplex:
    'This SVG is too complex for a logo (too many elements, or nested too deeply). Export it again as a simplified or optimized SVG.',
  element: (name: string) =>
    `This SVG contains a <${name}> element, which isn’t allowed in a logo. Export it again as a plain SVG, or upload the PNG version.`,
} as const

/** Generous for a logo; stops deeply nested or huge element trees. */
export const SVG_MAX_DEPTH = 64
export const SVG_MAX_ELEMENTS = 10_000

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace'

/** Editor metadata that browsers ignore: Inkscape, Sodipodi, and RDF / Creative Commons / Dublin Core. */
const METADATA_NAMESPACES = new Set([
  'http://www.inkscape.org/namespaces/inkscape',
  'http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd',
  'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  'http://creativecommons.org/ns#',
  'http://web.resource.org/cc/',
  'http://purl.org/dc/elements/1.1/',
])

/**
 * Drawing elements a logo may use (SVG element names are case-sensitive). Left out on purpose:
 * script, foreignObject, image and feImage (pictures or web content), a (links), animation
 * (animate, set, animateMotion, animateTransform, mpath), and everything else.
 */
const ALLOWED_SVG_ELEMENTS = new Set([
  'svg',
  'g',
  'defs',
  'symbol',
  'use',
  'title',
  'desc',
  'metadata',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'textPath',
  'clipPath',
  'mask',
  'pattern',
  'marker',
  'linearGradient',
  'radialGradient',
  'stop',
  'style',
  'filter',
  'feBlend',
  'feColorMatrix',
  'feComponentTransfer',
  'feComposite',
  'feConvolveMatrix',
  'feDiffuseLighting',
  'feDisplacementMap',
  'feDistantLight',
  'feDropShadow',
  'feFlood',
  'feFuncA',
  'feFuncB',
  'feFuncG',
  'feFuncR',
  'feGaussianBlur',
  'feMerge',
  'feMergeNode',
  'feMorphology',
  'feOffset',
  'fePointLight',
  'feSpecularLighting',
  'feSpotLight',
  'feTile',
  'feTurbulence',
])

/** Attributes whose value is CSS, or may hold url(...) references. */
const CSS_ATTRIBUTES = new Set([
  'style',
  'fill',
  'stroke',
  'clip-path',
  'mask',
  'filter',
  'marker',
  'marker-start',
  'marker-mid',
  'marker-end',
  'cursor',
])

/** A reference to an element in the same file, e.g. "#clip0". */
const FRAGMENT_REFERENCE = /^#[A-Za-z_][\w.:-]*$/

/** CSS that loads or runs something, checked after comments, escapes and whitespace are removed. */
const BLOCKED_CSS = [
  '@import',
  'image-set(',
  'image(',
  'cross-fade(',
  'expression(',
  '-moz-binding',
  'behavior:',
  'javascript:',
  'vbscript:',
  'data:',
  'http:',
  'https:',
  'ftp:',
  'file:',
]

class SvgRejection extends Error {}

const reject = (reason: string): never => {
  throw new SvgRejection(reason)
}

/** Removes whitespace and control characters, then lower-cases: "java\tscript:" → "javascript:". */
const compact = (value: string) => value.replace(/[\u0000- \u007f]+/g, '').toLowerCase()

const hasScriptURL = (value: string) => {
  const normalized = compact(value)
  return normalized.includes('javascript:') || normalized.includes('vbscript:')
}

/** Removes CSS comments and decodes CSS escapes, so "\75 rl(" can't hide "url(". */
const decodeCSS = (value: string) =>
  value
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\\\r\n|\\[\n\r\f]/g, '')
    .replace(/\\([\da-f]{1,6})\s?|\\(.)/gi, (_match, hex: string | undefined, char?: string) => {
      if (hex) {
        const codePoint = Number.parseInt(hex, 16)
        return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : ''
      }
      return char ?? ''
    })

function checkCSS(value: string): void {
  const css = compact(decodeCSS(value))
  if (BLOCKED_CSS.some((token) => css.includes(token))) reject(SVG_MESSAGES.css)
  for (const match of css.matchAll(/url\((['"]?)([^'")]*)/g)) {
    if (!FRAGMENT_REFERENCE.test(match[2])) reject(SVG_MESSAGES.css)
  }
}

/** A positive pixel length; percentages and other relative values give no size. */
function readLength(value: string | undefined): number | null {
  if (!value || /%\s*$/.test(value)) return null
  const length = Number.parseFloat(value)
  return Number.isFinite(length) && length > 0 ? length : null
}

/** The value of an unprefixed attribute, from the list sax reported for an element. */
const valueOf = (attributes: QualifiedAttribute[], name: string) =>
  attributes.find((attribute) => attribute.name === name)?.value

function hasSize(attributes: QualifiedAttribute[]): boolean {
  const attribute = (name: string) => valueOf(attributes, name)
  const viewBox = attribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (viewBox?.length === 4 && viewBox.every(Number.isFinite) && viewBox[2] > 0 && viewBox[3] > 0) {
    return true
  }
  return readLength(attribute('width')) !== null && readLength(attribute('height')) !== null
}

function checkAttribute(attribute: QualifiedAttribute): void {
  // Namespace declarations hold namespace names (URLs that are never fetched).
  if (attribute.prefix === 'xmlns' || attribute.name === 'xmlns') return
  // sax looks prefixes up in a plain object, so "constructor:x" would resolve to a function.
  if (typeof attribute.uri !== 'string') reject(SVG_MESSAGES.invalid)

  const local = attribute.local.toLowerCase()
  if (/^on[a-z]/.test(local)) reject(SVG_MESSAGES.code)
  if (hasScriptURL(attribute.value)) reject(SVG_MESSAGES.code)
  if (attribute.uri === XML_NAMESPACE && local === 'base') reject(SVG_MESSAGES.external)
  if ((local === 'href' || local === 'src') && !FRAGMENT_REFERENCE.test(attribute.value.trim())) {
    reject(SVG_MESSAGES.external)
  }
  if ((attribute.uri === '' || attribute.uri === SVG_NAMESPACE) && CSS_ATTRIBUTES.has(local)) {
    checkCSS(attribute.value)
  }
}

function checkElement(tag: QualifiedTag, attributes: QualifiedAttribute[]): void {
  const shownName = tag.name.slice(0, 40)
  if (tag.local.toLowerCase() === 'script') reject(SVG_MESSAGES.code)
  if (typeof tag.uri !== 'string') reject(SVG_MESSAGES.invalid)
  if (tag.uri === SVG_NAMESPACE) {
    if (!ALLOWED_SVG_ELEMENTS.has(tag.local)) reject(SVG_MESSAGES.element(shownName))
  } else if (!METADATA_NAMESPACES.has(tag.uri)) {
    reject(SVG_MESSAGES.element(shownName))
  }

  if (tag.local === 'style' && tag.uri === SVG_NAMESPACE) {
    const type = valueOf(attributes, 'type')?.trim().toLowerCase()
    if (type && type !== 'text/css') reject(SVG_MESSAGES.css)
  }
}

/** Checks the bytes of an uploaded SVG logo. Anything unexpected is refused. */
export function checkSvgLogo(bytes: Uint8Array): SvgCheckResult {
  if (bytes.length > SVG_MAX_FILE_SIZE) return { ok: false, reason: SVG_MESSAGES.tooLarge }
  if (bytes.includes(0)) return { ok: false, reason: SVG_MESSAGES.invalid }

  let text: string
  try {
    // fatal: refuse invalid UTF-8 instead of guessing. The decoder drops a leading UTF-8 BOM.
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return { ok: false, reason: SVG_MESSAGES.invalid }
  }

  // position: false also turns off sax's 64 KB limit per attribute, so long logo paths parse.
  // Memory stays bounded by the 256 KB file limit above.
  const parser = sax.parser(true, { xmlns: true, strictEntities: true, position: false })

  let root: QualifiedTag | null = null
  let depth = 0
  let elementCount = 0
  // The CSS inside the open <style> element, and the depth it opened at.
  let styleText: string | null = null
  let styleDepth = 0
  // For nested <use> detection: ids of the open elements, the ids that are or contain a <use>,
  // and every id a <use> points at.
  const openIds: Array<string | null> = []
  const idsWithUse = new Set<string>()
  const useTargets: string[] = []
  // Every attribute of the element about to open, as sax reports them one by one. sax's
  // tag.attributes object would hide a repeated attribute (only the last copy is kept) and
  // misbehaves with names such as "__proto__", so the checks use this list instead.
  let tagAttributes: QualifiedAttribute[] = []

  parser.onerror = (error) => {
    throw error
  }
  parser.ondoctype = () => reject(SVG_MESSAGES.doctype)
  // <!ENTITY ...> and other declarations outside a DOCTYPE.
  parser.onsgmldeclaration = () => reject(SVG_MESSAGES.doctype)
  parser.onprocessinginstruction = ({ name, body }) => {
    if (name.toLowerCase() !== 'xml') reject(SVG_MESSAGES.instruction)
    // Browsers would decode another encoding differently from this check.
    const encoding = /encoding\s*=\s*["']([^"']*)["']/i.exec(body)?.[1]
    if (encoding && !/^utf-?8$/i.test(encoding.trim())) reject(SVG_MESSAGES.invalid)
  }
  parser.onattribute = (attribute) => {
    tagAttributes.push(attribute)
  }
  parser.onopentag = (tag) => {
    const attributes = tagAttributes
    tagAttributes = []
    // A repeated attribute makes the file malformed XML, which browsers refuse to draw.
    if (new Set(attributes.map(({ name }) => name)).size !== attributes.length) {
      reject(SVG_MESSAGES.invalid)
    }

    depth += 1
    elementCount += 1
    if (depth > SVG_MAX_DEPTH || elementCount > SVG_MAX_ELEMENTS) reject(SVG_MESSAGES.tooComplex)

    if (!root) {
      if (tag.local !== 'svg' || tag.uri !== SVG_NAMESPACE) reject(SVG_MESSAGES.notSvgRoot)
      if (!hasSize(attributes)) reject(SVG_MESSAGES.noSize)
      root = tag
    }

    checkElement(tag, attributes)
    attributes.forEach(checkAttribute)

    const id = valueOf(attributes, 'id') ?? null
    if (tag.local === 'use') {
      // checkAttribute has already made sure any href is "#id".
      const href = attributes.find((attribute) => attribute.local === 'href')
      if (href) useTargets.push(href.value.trim().slice(1))
      for (const ancestorId of openIds) if (ancestorId) idsWithUse.add(ancestorId)
      if (id) idsWithUse.add(id)
    }
    openIds.push(id)
    if (tag.local === 'style' && styleText === null) {
      styleText = ''
      styleDepth = depth
    }
  }
  parser.onclosetag = () => {
    openIds.pop()
    if (styleText !== null && depth === styleDepth) {
      checkCSS(styleText)
      styleText = null
    }
    depth -= 1
  }
  const collectStyle = (value: string) => {
    if (styleText !== null) styleText += value
  }
  parser.ontext = collectStyle
  parser.oncdata = collectStyle

  try {
    parser.write(text).close()
  } catch (error) {
    if (error instanceof SvgRejection) return { ok: false, reason: error.message }
    return { ok: false, reason: SVG_MESSAGES.invalid }
  }

  if (!root) return { ok: false, reason: SVG_MESSAGES.invalid }
  // A <use> pointing at something that itself contains a <use> can multiply into millions of
  // shapes and freeze a visitor's browser. Also catches a <use> pointing at its own ancestor.
  if (useTargets.some((id) => idsWithUse.has(id))) {
    return { ok: false, reason: SVG_MESSAGES.nestedUse }
  }
  return { ok: true }
}

/**
 * True when the start of a file looks like XML (and so possibly SVG), whatever its name says:
 * "<" after an optional UTF-8 byte-order mark and whitespace, or a UTF-16 file.
 */
export function looksLikeXml(start: Uint8Array): boolean {
  if ((start[0] === 0xff && start[1] === 0xfe) || (start[0] === 0xfe && start[1] === 0xff)) {
    return true
  }
  if ((start[0] === 0x3c && start[1] === 0x00) || (start[0] === 0x00 && start[1] === 0x3c)) {
    return true
  }
  let index = start[0] === 0xef && start[1] === 0xbb && start[2] === 0xbf ? 3 : 0
  while (index < start.length && [0x20, 0x09, 0x0a, 0x0d].includes(start[index])) index += 1
  return start[index] === 0x3c
}

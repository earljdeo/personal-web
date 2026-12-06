import { SVG_MAX_FILE_SIZE } from '../../src/lib/media-types'
import { SVG_MESSAGES } from '../../src/lib/svg-logo-check'

/**
 * Made-up SVG files for the logo upload tests. CLEAN_LOGO has the same structure as a logo saved
 * by Inkscape (paths, groups, a clip path, defs, editor metadata); everything else must be refused.
 */

export const CLEAN_LOGO = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with Inkscape (http://www.inkscape.org/) -->
<svg
   width="120"
   height="24"
   viewBox="0 0 120 24"
   fill="none"
   version="1.1"
   id="svg1"
   sodipodi:docname="example-logo.svg"
   inkscape:version="1.3"
   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"
   xmlns="http://www.w3.org/2000/svg"
   xmlns:svg="http://www.w3.org/2000/svg"
   xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
   xmlns:cc="http://creativecommons.org/ns#"
   xmlns:dc="http://purl.org/dc/elements/1.1/">
  <sodipodi:namedview
     id="namedview1"
     pagecolor="#ffffff"
     bordercolor="#000000"
     inkscape:pageopacity="0.0"
     inkscape:deskcolor="#d1d1d1" />
  <metadata id="metadata1">
    <rdf:RDF>
      <cc:Work rdf:about="">
        <dc:format>image/svg+xml</dc:format>
        <dc:type rdf:resource="http://purl.org/dc/dcmitype/StillImage" />
      </cc:Work>
    </rdf:RDF>
  </metadata>
  <defs id="defs1">
    <clipPath id="clip0_1_2">
      <rect width="120" height="24" fill="white" id="rect1" />
    </clipPath>
    <linearGradient id="gradient1">
      <stop offset="0" stop-color="#72644F" />
      <stop offset="1" stop-color="#1A1A1A" />
    </linearGradient>
  </defs>
  <style>.mark { fill: url(#gradient1); }</style>
  <g clip-path="url(#clip0_1_2)" id="g1">
    <path class="mark" d="M2 2h20v20H2z" id="path1" />
    <path d="M30 4h80v16H30z" fill="#1A1A1A" opacity="0.9" id="path2" />
    <use href="#path1" transform="translate(96 0)" />
  </g>
</svg>
`

/** A clean logo whose single path is longer than 64 KB (sax's default limit per attribute). */
export function cleanLogoWithLongPath(): string {
  const path = `M0 0${' L1 1'.repeat(14_000)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="${path}" fill="#000"/></svg>`
}

const svg = (inner: string, rootAttributes = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"${rootAttributes}>${inner}</svg>`

/** [description, file content, the message the admin must show]. */
export const MALICIOUS_SVGS: Array<[string, string, string]> = [
  ['a <script> element', svg('<script>alert(1)</script>'), SVG_MESSAGES.code],
  [
    'an onload attribute',
    svg('<rect width="1" height="1"/>', ' onload="alert(1)"'),
    SVG_MESSAGES.code,
  ],
  [
    'an upper-case ONCLICK attribute',
    svg('<rect width="1" height="1" ONCLICK="alert(1)"/>'),
    SVG_MESSAGES.code,
  ],
  ['a javascript: link', svg('<use href="javascript:alert(1)"/>'), SVG_MESSAGES.code],
  [
    'an encoded javascript: link',
    svg('<use xlink:href="&#106;ava&#x09;script:alert(1)"/>'),
    SVG_MESSAGES.code,
  ],
  [
    'a <foreignObject> with web content',
    svg(
      '<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">Hi</div></foreignObject>',
    ),
    SVG_MESSAGES.element('foreignObject'),
  ],
  [
    'an external <use>',
    svg('<use href="https://example.com/logo.svg#shape"/>'),
    SVG_MESSAGES.external,
  ],
  [
    'an external xlink:href',
    svg('<linearGradient id="g" xlink:href="https://example.com/g.svg#x"/>'),
    SVG_MESSAGES.external,
  ],
  ['a data: link', svg('<use href="data:image/svg+xml;base64,PHN2Zz4="/>'), SVG_MESSAGES.external],
  ['a relative file link', svg('<use href="other.svg#shape"/>'), SVG_MESSAGES.external],
  [
    'an xml:base',
    svg('<g xml:base="https://example.com/"><rect width="1" height="1"/></g>'),
    SVG_MESSAGES.external,
  ],
  [
    'an embedded picture',
    svg('<image href="data:image/png;base64,iVBORw0KGgo=" width="10" height="10"/>'),
    SVG_MESSAGES.element('image'),
  ],
  [
    'an external url() in fill',
    svg('<rect width="1" height="1" fill="url(https://example.com/p.svg#x)"/>'),
    SVG_MESSAGES.css,
  ],
  [
    'an escaped url() in a style',
    svg('<rect width="1" height="1" style="fill: \\75 rl(other.svg#x)"/>'),
    SVG_MESSAGES.css,
  ],
  [
    '@import in a <style>',
    svg('<style>@import url("https://example.com/x.css");</style>'),
    SVG_MESSAGES.css,
  ],
  [
    'a DOCTYPE with entities (billion laughs)',
    `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;&a;">]>${svg('<text>&b;</text>')}`,
    SVG_MESSAGES.doctype,
  ],
  [
    'a plain DOCTYPE',
    `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">${svg('<rect width="1" height="1"/>')}`,
    SVG_MESSAGES.doctype,
  ],
  [
    'an xml-stylesheet instruction',
    `<?xml-stylesheet href="https://example.com/x.css"?>${svg('<rect width="1" height="1"/>')}`,
    SVG_MESSAGES.instruction,
  ],
  [
    'an XHTML <iframe>',
    svg('<x:iframe xmlns:x="http://www.w3.org/1999/xhtml" src="https://example.com/"/>'),
    SVG_MESSAGES.element('x:iframe'),
  ],
  [
    'an XHTML meta refresh',
    svg(
      '<h:meta xmlns:h="http://www.w3.org/1999/xhtml" http-equiv="refresh" content="0;url=https://example.com/"/>',
    ),
    SVG_MESSAGES.element('h:meta'),
  ],
  [
    'an animation',
    svg('<rect width="1" height="1"><set attributeName="fill" to="red"/></rect>'),
    SVG_MESSAGES.element('set'),
  ],
  [
    'a link',
    svg('<a href="#r"><rect id="r" width="1" height="1"/></a>'),
    SVG_MESSAGES.element('a'),
  ],
  [
    'nested <use> (a render bomb)',
    svg(
      '<defs><g id="a"><rect width="1" height="1"/></g><g id="b"><use href="#a"/><use href="#a"/></g></defs><use href="#b"/>',
    ),
    SVG_MESSAGES.nestedUse,
  ],
  ['an unknown entity', svg('<text>&nbsp;</text>'), SVG_MESSAGES.invalid],
  [
    'a repeated attribute hiding a web address',
    svg('<use href="https://example.com/logo.svg#shape" href="#shape"/>'),
    SVG_MESSAGES.invalid,
  ],
  [
    'an undeclared prefix that sax resolves to a built-in name',
    svg('<rect width="1" height="1" constructor:fill="url(https://example.com/p.svg#x)"/>'),
    SVG_MESSAGES.invalid,
  ],
  [
    'a non-UTF-8 encoding',
    `<?xml version="1.0" encoding="ISO-8859-1"?>${svg('<rect width="1" height="1"/>')}`,
    SVG_MESSAGES.invalid,
  ],
  ['text that is not XML', 'This is not an SVG file.', SVG_MESSAGES.invalid],
  [
    'a root that is not <svg>',
    '<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>',
    SVG_MESSAGES.notSvgRoot,
  ],
  [
    '<svg> without the SVG namespace',
    '<svg viewBox="0 0 10 10"><rect width="1" height="1"/></svg>',
    SVG_MESSAGES.notSvgRoot,
  ],
  [
    'no viewBox, width or height',
    '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>',
    SVG_MESSAGES.noSize,
  ],
  ['a file over 256 KB', svg(`<!--${'x'.repeat(SVG_MAX_FILE_SIZE)}-->`), SVG_MESSAGES.tooLarge],
]

/** A 1 × 1 transparent PNG, for the "photos still work" checks. */
export const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

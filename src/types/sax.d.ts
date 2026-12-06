// Types for the parts of `sax` used by src/lib/svg-logo-check.ts. The package ships no types of
// its own; these follow its README for the strict parser in namespace (xmlns) mode.
declare module 'sax' {
  export interface QualifiedAttribute {
    name: string
    value: string
    prefix: string
    local: string
    uri: string
  }

  export interface QualifiedTag {
    name: string
    prefix: string
    local: string
    uri: string
    attributes: Record<string, QualifiedAttribute>
    isSelfClosing: boolean
  }

  export interface ProcessingInstruction {
    name: string
    body: string
  }

  export interface SAXOptions {
    /** Resolve namespaces and report each element's and attribute's namespace URI. */
    xmlns?: boolean
    /** Only the five predefined XML entities are recognized; any other `&name;` is an error. */
    strictEntities?: boolean
    /** Track line and column numbers (also turns on the parser's buffer-length checks). */
    position?: boolean
  }

  export interface SAXParser {
    onerror: (error: Error) => void
    /** In xmlns mode, called for each attribute of an element just before its onopentag. */
    onattribute: (attribute: QualifiedAttribute) => void
    onopentag: (tag: QualifiedTag) => void
    onclosetag: (tagName: string) => void
    ontext: (text: string) => void
    oncdata: (cdata: string) => void
    ondoctype: (doctype: string) => void
    onsgmldeclaration: (declaration: string) => void
    onprocessinginstruction: (instruction: ProcessingInstruction) => void
    write(chunk: string): SAXParser
    close(): SAXParser
  }

  export function parser(strict: boolean, options?: SAXOptions): SAXParser

  const sax: { parser: typeof parser }
  export default sax
}

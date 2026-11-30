/** Small, dependency-free helpers for putting untrusted text into an email safely. */

// CR, LF and the other Unicode line breaks. A line break in a header value could start a new
// header (header injection), for example an extra "Bcc:".
const LINE_BREAKS = /[\r\n\u0085\u2028\u2029]+/g

/** Replaces line breaks with spaces, so a value is safe in an email header (subject, reply-to). */
export function stripLineBreaks(value: string): string {
  return value.replace(LINE_BREAKS, ' ').trim()
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escapes text for HTML, so a visitor's message can never add markup, links or scripts. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character])
}

import sanitizeHtml from 'sanitize-html';
import { KB_IMAGE_PATH } from '../constants/knowledge.constants';

const IMAGE_SRC = new RegExp(
  `^${KB_IMAGE_PATH.replace(/\//g, '\\/')}[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`,
);

/**
 * Keeps only what the editor makes: paragraphs, h2/h3, bold, italic, underline, strike, quotes,
 * code blocks, lists, links (http, https, mailto) and our own article pictures. Everything else,
 * scripts and event attributes included, is dropped. Returns the clean HTML and its plain text.
 */
export function cleanArticleHtml(html: string): { html: string; text: string } {
  const clean = sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'h2',
      'h3',
      'b',
      'strong',
      'i',
      'em',
      'u',
      's',
      'strike',
      'blockquote',
      'pre',
      'code',
      'ul',
      'ol',
      'li',
      'a',
      'img',
      'div',
    ],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' },
      }),
      // The editor wraps lines in divs; they read as paragraphs.
      div: 'p',
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !IMAGE_SRC.test(frame.attribs.src ?? ''),
  });
  const text = sanitizeHtml(clean.replace(/<\/(p|h2|h3|li|pre|blockquote)>|<br\s*\/?>/g, '$& '), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return { html: clean, text };
}

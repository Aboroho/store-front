import 'server-only';
import sanitizeHtml from 'sanitize-html';

/**
 * Defence-in-depth HTML sanitisation.
 *
 * BMS documents CMS `content` and product `descriptionHtml` as server-sanitised, but
 * the storefront still runs every HTML string through a strict allow-list before
 * rendering with `dangerouslySetInnerHTML`. Nothing that can execute script, load
 * remote styles or rewrite the page is permitted.
 */

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'a',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'figure',
  'figcaption',
  'img',
  'hr',
  'dl',
  'dt',
  'dd',
  'span',
  'div',
];

const ALLOWED_SCHEMES = ['http', 'https', 'mailto', 'tel'];

export function sanitizeRichHtml(html?: string | null): string {
  if (!html) return '';
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      '*': ['class'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
    },
    allowedSchemes: ALLOWED_SCHEMES,
    allowedSchemesByTag: { img: ['https'] },
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          ...(attribs.href?.startsWith('http')
            ? { rel: 'nofollow noopener noreferrer', target: '_blank' }
            : {}),
        },
      }),
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: 'lazy' },
      }),
    },
    disallowedTagsMode: 'discard',
    allowProtocolRelative: false,
  });
}

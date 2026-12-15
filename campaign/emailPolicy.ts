// Only rich text enters an HTML parser. Images, cards, buttons, layout and
// locked branding are typed blocks rendered separately by the host.
export const tags = [
  'p',
  'br',
  'strong',
  'em',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'code',
  'pre',
  'hr',
  'a',
];
export const linkAttributes = ['href', 'target', 'rel'];
export const linkKeys = [
  'donationLink',
  'familyShareLink',
  'parentDashboardLink',
  'logActivityLink',
  'studentProgressLink',
  'receiptLink',
] as const;
export function safeLink(href: string, allowToken = true) {
  if (
    allowToken &&
    linkKeys.some((key) => href === '{{' + key + '}}' || href === '{{ ' + key + ' }}')
  )
    return true;
  if (!/^(https:\/\/|mailto:)/i.test(href) || /[\s<>"{}\\\p{Cc}]/u.test(href)) return false;
  try {
    const url = new URL(href);
    return ['https:', 'mailto:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function allowedAttribute(tag: string, name: string, value: string) {
  return (
    tag === 'a' &&
    ((name === 'href' && safeLink(value)) ||
      (name === 'target' && value === '_blank') ||
      (name === 'rel' && value === 'noopener noreferrer'))
  );
}

// Reject lossy imports rather than silently saving a partial draft. Ignore
// serialization differences in text entities and void elements.
export function intact(input: string, clean: string) {
  const original = input.match(/<[^<>]*>|</g) ?? [];
  const result = clean.match(/<[^<>]*>|</g) ?? [];
  if (original.length !== result.length) return false;
  let depth = 0;
  return (
    result.every((tag, i) => {
      if (
        tag !==
        original[i]
          .replace(/&(quot|#39);/g, (s) => (s === '&#39;' ? "'" : s))
          .replace(/&(?!(?:amp|lt|gt);)/g, '&amp;')
      )
        return false;
      if (tag === '<br>' || tag === '<hr>') return true;
      if (tag.startsWith('<a') && !tag.includes(' href="')) return false;
      depth += tag.startsWith('</') ? -1 : 1;
      return depth >= 0 && depth <= 32;
    }) && depth === 0
  );
}

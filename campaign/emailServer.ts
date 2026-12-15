import sanitizeHtml from 'sanitize-html';
import { tags, linkAttributes, allowedAttribute, intact } from './emailPolicy';
export { safeLink, linkKeys } from './emailPolicy';

export function sanitizeRich(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: tags,
    allowedAttributes: { a: linkAttributes },
    allowedSchemes: ['https', 'mailto'],
    allowProtocolRelative: false,
    nestingLimit: 32,
    transformTags: {
      a: (tagName, attrs) => ({
        tagName,
        attribs: Object.fromEntries(
          Object.entries(attrs).filter(([name, value]) => allowedAttribute(tagName, name, value)),
        ),
      }),
    },
  }).replace(/<(br|hr) \/>/g, '<$1>');
}
export function editorMarkup(html: string) {
  return intact(html, sanitizeRich(html));
}
export {
  operators,
  operatorsFor,
  condition,
  validCondition,
  mergeText,
  blockRule,
  visible,
} from './conditions';

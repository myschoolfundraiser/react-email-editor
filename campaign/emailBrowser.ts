import createDOMPurify from 'dompurify';
import { tags, linkAttributes, allowedAttribute, intact } from './emailPolicy';
export { safeLink, linkKeys } from './emailPolicy';

// A private instance keeps these hooks local to campaign content.
const purifier = createDOMPurify(window);
purifier.addHook('uponSanitizeAttribute', (node, attr) => {
  attr.keepAttr = allowedAttribute(node.nodeName.toLowerCase(), attr.attrName, attr.attrValue);
});
export function sanitizeRich(html: string): string {
  return purifier.sanitize(html, {
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: linkAttributes,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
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

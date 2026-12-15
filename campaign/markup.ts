import { condition } from './conditions';
import { sanitizeRich } from './emailBrowser';
import type { Variable } from '../src/types';
import { resolve } from './model';

// Keep editor-only nodes out of the persisted template. Leave href tokens
// alone when building chips and never interpolate preview data as markup.
export function serialize(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const node of template.content.querySelectorAll('[data-variable-key]')) {
    node.replaceWith('{{' + node.getAttribute('data-variable-key') + '}}');
  }
  return template.innerHTML;
}
export function displayMarkup(html: string, preview?: Variable[]) {
  const template = document.createElement('template');
  template.innerHTML = sanitizeRich(html);
  if (preview) {
    for (const link of template.content.querySelectorAll('a[href]')) {
      link.setAttribute('title', resolve(link.getAttribute('href')!, preview));
      link.removeAttribute('href');
    }
  }
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  const nodes: Node[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.textContent ?? '';
    if (preview) {
      node.textContent = resolve(text, preview);
      continue;
    }
    const fragment = document.createDocumentFragment();
    let index = 0;
    for (const match of text.matchAll(
      new RegExp(condition.source + '|' + /\{\{\s*\w+\s*\}\}/.source, 'g'),
    )) {
      fragment.append(text.slice(index, match.index));
      const chip = document.createElement('span');
      chip.dataset.variableKey = match[0].slice(2, -2).trim();
      chip.textContent = match[0];
      fragment.append(chip);
      index = match.index! + match[0].length;
    }
    if (index) {
      fragment.append(text.slice(index));
      node.parentNode!.replaceChild(fragment, node);
    }
  }
  return template.innerHTML;
}

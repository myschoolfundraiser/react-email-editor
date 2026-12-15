// Inline rules have two text branches, optionally containing merge fields.
// No evaluation of code, nesting, HTML interpolation or recursive expansion.
export const operators = {
  present: 'has a value',
  empty: 'is empty',
  eq: 'equals',
  neq: 'does not equal',
  gt: 'is greater than',
  gte: 'is at least',
  lt: 'is less than',
  lte: 'is at most',
};
export type Operator = keyof typeof operators;
const branch = String.raw`((?:[^{}<>\r\n]|\{\{\s*\w+\s*\}\})*)`;
export const condition = new RegExp(
  String.raw`\{\{#if (\w+) (\w+)(?: ([^{}<>\r\n]{1,100}))?\}\}` +
    branch +
    String.raw`\{\{else\}\}` +
    branch +
    String.raw`\{\{/if\}\}`,
  'g',
);
const number = (v: string) => {
  const raw = v.replace(/[$,%]/g, '').trim();
  return /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN;
};
export function matches(input: string, op: Operator, value = '') {
  if (op === 'present') return !!input.trim();
  if (op === 'empty') return !input.trim();
  if (!input.trim()) return false;
  if (op === 'eq' || op === 'neq') {
    const equal = input.trim().toLowerCase() === value.trim().toLowerCase();
    return op === 'eq' ? equal : !equal;
  }
  const a = number(input),
    b = number(value);
  return op === 'gt' ? a > b : op === 'gte' ? a >= b : op === 'lt' ? a < b : op === 'lte' && a <= b;
}
export function validCondition(op: string, value = '') {
  if (!Object.hasOwn(operators, op)) return false;
  if (op === 'present' || op === 'empty') return !value;
  if (!value.trim() || /[{}<>\r\n]/.test(value)) return false;
  return op === 'eq' || op === 'neq' || Number.isFinite(number(value));
}
export function mergeText(text: string, lookup: (key: string) => string | undefined) {
  return text
    .replace(condition, (_, key, op, value, yes, no) =>
      matches(lookup(key) ?? '', op, value) ? yes : no,
    )
    .replace(
      /\{\{\s*(\w+)\s*\}\}|\{(\w+)\}/g,
      (token, key, legacy) => lookup(key || legacy) ?? token,
    );
}

export function blockRule(rule: string) {
  const parts = /^(!?)(\w+) (\w+)(?: ([^{}<>\r\n]{1,100}))?$/.exec(rule);
  if (!parts || !validCondition(parts[3], parts[4])) return;
  return { inverted: !!parts[1], key: parts[2], op: parts[3] as Operator, value: parts[4] ?? '' };
}
export function visible(when: string | undefined, lookup: (key: string) => string | undefined) {
  if (when === undefined) return true;
  const rule = blockRule(when);
  return !!rule && matches(lookup(rule.key) ?? '', rule.op, rule.value) !== rule.inverted;
}

export function describeRule(when: string) {
  const rule = blockRule(when);
  if (!rule) return 'Conditional';
  const label = rule.key.replace(/([A-Z])/g, ' $1').toLowerCase();
  return (
    (rule.inverted ? 'Otherwise · ' : 'If ') +
    label +
    ' ' +
    operators[rule.op] +
    (rule.value ? ' ' + rule.value : '')
  );
}

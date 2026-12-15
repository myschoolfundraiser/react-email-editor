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
  contains: 'contains',
  notContains: 'does not contain',
  startsWith: 'starts with',
  endsWith: 'ends with',
  between: 'is between',
  outside: 'is outside',
  before: 'is before',
  after: 'is after',
  oneOf: 'is one of',
  notOneOf: 'is not one of',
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
export type ConditionField = Pick<import('../src/types').Variable, 'conditionType' | 'choices'>;
type Fields = (key: string) => ConditionField | undefined;
const common = ['present', 'empty', 'eq', 'neq'] as const;
const byType: Record<NonNullable<ConditionField['conditionType']>, readonly Operator[]> = {
  text: [...common, 'contains', 'notContains', 'startsWith', 'endsWith'],
  number: [...common, 'gt', 'gte', 'lt', 'lte', 'between', 'outside'],
  date: [...common, 'before', 'after', 'between'],
  enum: [...common, 'oneOf', 'notOneOf'],
};
export function operatorsFor(field: ConditionField) {
  return byType[field.conditionType ?? 'text'];
}
export const isRange = (op: Operator) => op === 'between' || op === 'outside';
export const isList = (op: Operator) => op === 'oneOf' || op === 'notOneOf';
const fold = (v: string) => v.trim().toLowerCase();

// Values in the campaign catalog are already formatted for the recipient.
export function numeric(v: string) {
  const raw = v.trim();
  if (!/^-?\$?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)%?$/.test(raw)) return NaN;
  return Number(raw.replace(/[$,%]/g, ''));
}
const months =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
// Compare calendar days only. Do not reinterpret an event-local day as an instant.
export function calendarDay(value: string) {
  const long = /^(\w+) (\d{1,2}), (\d{4})$/.exec(value.trim());
  const iso = long
    ? [
        long[3],
        String(months.indexOf(long[1]) + 1).padStart(2, '0'),
        long[2].padStart(2, '0'),
      ].join('-')
    : value.trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return '';
  const time = Date.parse(iso + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(iso) ? iso : '';
}
function measure(value: string, date: boolean) {
  return date ? Date.parse(calendarDay(value)) : numeric(value);
}
export function validCondition(op: string, value = '', field?: ConditionField) {
  if (!Object.hasOwn(operators, op)) return false;
  const operator = op as Operator;
  if (field && !operatorsFor(field).includes(operator)) return false;
  if (op === 'present' || op === 'empty') return !value;
  if (!value.trim() || value.length > 100 || /[{}<>\r\n]/.test(value)) return false;
  if (isList(operator) || field?.conditionType === 'enum') {
    const items = isList(operator) ? value.split('|') : [value];
    return items.every(
      (item) =>
        item.trim() && (!field || field.choices?.some((choice) => fold(item) === fold(choice))),
    );
  }
  if (isRange(operator)) {
    const bounds = value.split('..');
    if (bounds.length !== 2) return false;
    const date = field
      ? field.conditionType === 'date'
      : op === 'between' && !!calendarDay(bounds[0]);
    const [low, high] = bounds.map((v) => measure(v, date));
    return Number.isFinite(low) && Number.isFinite(high) && low <= high;
  }
  if (op === 'before' || op === 'after' || field?.conditionType === 'date')
    return !!calendarDay(value);
  if (field?.conditionType === 'number' || ['gt', 'gte', 'lt', 'lte'].includes(op))
    return Number.isFinite(numeric(value));
  return true;
}
export function matches(input: string, op: Operator, value = '', field?: ConditionField) {
  const a = fold(input),
    b = fold(value);
  if (op === 'present') return !!a;
  if (op === 'empty') return !a;
  if (!a) return false;
  switch (op) {
    case 'contains':
      return a.includes(b);
    case 'notContains':
      return !a.includes(b);
    case 'startsWith':
      return a.startsWith(b);
    case 'endsWith':
      return a.endsWith(b);
    case 'oneOf':
    case 'notOneOf':
      return value.split('|').some((item) => fold(item) === a) === (op === 'oneOf');
    case 'eq':
    case 'neq':
      if (field?.conditionType !== 'number' && field?.conditionType !== 'date')
        return (a === b) === (op === 'eq');
  }
  const date =
    field?.conditionType === 'date' ||
    op === 'before' ||
    op === 'after' ||
    (!field && op === 'between' && !!calendarDay(value.split('..')[0]));
  const x = measure(input, date);
  const [start, end] = isRange(op) ? value.split('..') : [value];
  const y = measure(start, date);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  switch (op) {
    case 'eq':
      return x === y;
    case 'neq':
      return x !== y;
    case 'gt':
    case 'after':
      return x > y;
    case 'gte':
      return x >= y;
    case 'lt':
    case 'before':
      return x < y;
    case 'lte':
      return x <= y;
    case 'between':
    case 'outside': {
      const high = measure(end ?? '', date);
      return Number.isFinite(high) && y <= high && (x >= y && x <= high) === (op === 'between');
    }
  }
}
export function mergeText(
  text: string,
  lookup: (key: string) => string | undefined,
  fields?: Fields,
) {
  return text
    .replace(condition, (_, key, op, value, yes, no) =>
      matches(lookup(key) ?? '', op, value, fields?.(key)) ? yes : no,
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
export function visible(
  when: string | undefined,
  lookup: (key: string) => string | undefined,
  fields?: Fields,
) {
  if (when === undefined) return true;
  const rule = blockRule(when);
  return (
    !!rule &&
    matches(lookup(rule.key) ?? '', rule.op, rule.value, fields?.(rule.key)) !== rule.inverted
  );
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
    (rule.value
      ? ' ' +
        (isRange(rule.op)
          ? rule.value.replace('..', ' – ')
          : isList(rule.op)
            ? rule.value.replaceAll('|', ', ')
            : rule.value)
      : '')
  );
}

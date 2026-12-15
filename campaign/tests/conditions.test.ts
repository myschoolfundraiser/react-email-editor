import { expect, it } from 'vitest';
import {
  calendarDay,
  matches,
  mergeText,
  operatorsFor,
  validCondition,
  visible,
  type Operator,
} from '../conditions';

it('offers comparisons for the chosen field only', () => {
  expect(operatorsFor({ conditionType: 'text' })).toContain('contains');
  expect(operatorsFor({ conditionType: 'text' })).not.toContain('gt');
  expect(operatorsFor({ conditionType: 'enum' })).not.toContain('contains');
  expect(operatorsFor({ conditionType: 'number' })).not.toContain('before');
  expect(operatorsFor({ conditionType: 'date' })).not.toContain('outside');
});

it('uses the same comparison for inline and whole block visibility', () => {
  const cases: [string, Operator, string, boolean][] = [
    ['Maya Chen', 'contains', 'YA c', true],
    ['Maya Chen', 'notContains', 'ya', false],
    ['Maya', 'startsWith', 'ma', true],
    ['Chen', 'endsWith', 'EN', true],
    ['$1,200.50', 'between', '1200.5..1300', true],
    ['$0.75', 'gt', '.5', true],
    ['65%', 'outside', '10..65', false],
    ['0', 'outside', '1..2', true],
    ['March 1, 2028', 'after', '2028-02-29', true],
    ['2028-03-01', 'before', '2028-03-01', false],
    ['March 1, 2028', 'between', '2028-02-29..2028-03-01', true],
    ['Needs review', 'oneOf', 'Paid|Needs review', true],
    ['Paid', 'notOneOf', 'Failed|Held', true],
    ['', 'notOneOf', 'Paid', false],
    ['', 'notContains', 'a', false],
    ['', 'outside', '1..2', false],
  ];
  for (const [input, op, value, expected] of cases) {
    const rule = 'field ' + op + ' ' + value;
    expect(
      visible(rule, () => input),
      rule,
    ).toBe(expected);
    expect(
      visible('!' + rule, () => input),
      rule,
    ).toBe(!expected);
    expect(
      mergeText('{{#if ' + rule + '}}Yes{{else}}No{{/if}}', () => input),
      rule,
    ).toBe(expected ? 'Yes' : 'No');
  }
});

it('supports formatted amounts and calendar dates without converting to local time', () => {
  expect(matches('$1,250.50', 'eq', '1250.5', { conditionType: 'number' })).toBe(true);
  expect(matches('March 1, 2027', 'eq', '2027-03-01', { conditionType: 'date' })).toBe(true);
  expect(calendarDay('February 29, 2027')).toBe('');
  expect(validCondition('between', '2027-02-30..2027-03-05', { conditionType: 'date' })).toBe(
    false,
  );
  expect(validCondition('before', '2027-03-01', { conditionType: 'text' })).toBe(false);
  expect(validCondition('oneOf', 'Paid|', { conditionType: 'enum', choices: ['Paid'] })).toBe(
    false,
  );
  expect(validCondition('between', '30..10', { conditionType: 'number' })).toBe(false);
});
